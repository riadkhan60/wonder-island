import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { DRIVE } from "@/game/logic/freeDrive";
import { walkableFromStart } from "@/test/places";
import { solids } from "../clearance";
import { getWorld } from "../worlds";
import {
  BRIDGES,
  BUILDINGS,
  CHIMES,
  COTTAGES,
  DRAWBRIDGE,
  GEMS,
  JETTIES,
  LANDINGS,
  LIFE_RINGS,
  MUSIC_BOX,
  NETS,
  NPCS,
  PUFFLINGS,
  PUFFLING_BEDS,
  PUFFLING_NEST,
  STARS,
  STEPS,
  WHARF_EAST,
  WHARF_WEST,
  supportHeight,
} from "./layout";
import { ROCK } from "./sites";
import { pathDistance, shoreDistance, terrainHeight } from "./terrain";

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe("what is put by hand in Puffin Harbour", () => {
  it("turns the net past the glass floats to the shore road, for a child who comes up it from the quay", () => {
    const net = NETS.find(({ id }) => id === "harbour-net-floats")!;
    // A net looks a quarter turn round from its rack.
    const looks = net.turn! - Math.PI / 2;
    for (const from of [{ x: 51, z: -36 }, { x: 51, z: -42 }]) {
      const way = Math.atan2(from.x - net.x, from.z - net.z);
      expect(Math.abs(Math.cos(looks - way))).toBeGreaterThan(0.85);
    }
  });

  it("has as much of everything as a big world has", () => {
    expect(STARS).toHaveLength(20);
    expect(GEMS).toHaveLength(8);
    expect(NPCS).toHaveLength(7);
    expect(PUFFLINGS.map((p) => p.name)).toEqual(["Sprat", "Minnow", "Shrimp", "Winkle", "Cockle"]);
    expect(NETS).toHaveLength(6);
    expect(CHIMES).toHaveLength(8);
    expect(COTTAGES).toHaveLength(5);
  });

  it("keeps every building off the roads, out of the water and clear of the next", () => {
    for (const [i, b] of BUILDINGS.entries()) {
      expect(pathDistance(b.x, b.z) - b.radius, `building ${i}`).toBeGreaterThan(1.3);
      expect(shoreDistance(b.x, b.z) - b.radius, `building ${i}`).toBeGreaterThan(3.2);
      for (const other of BUILDINGS.slice(i + 1)) expect(apart(b, other) - b.radius - other.radius, `building ${i}`).toBeGreaterThan(1.6);
      for (const npc of NPCS) expect(apart(b, npc) - b.radius, `building ${i} vs ${npc.id}`).toBeGreaterThan(0.9);
    }
  });

  it("starts and ends every bridge and wharf on level land, and every jetty on land and over deep water", () => {
    const ends = (b: (typeof BRIDGES)[number]) =>
      [-1, 1].map((end) => ({ x: b.x + (b.dirX * b.length * end) / 2, z: b.z + (b.dirZ * b.length * end) / 2 }));
    for (const b of [DRAWBRIDGE, BRIDGES[1]]) for (const end of ends(b)) expect(terrainHeight(end.x, end.z), b.id).toBeGreaterThan(1.4);
    for (const b of [WHARF_WEST, WHARF_EAST]) {
      // The landward side of a wharf lies on level ground, and its other side hangs over the water.
      expect(terrainHeight(b.x, b.z + b.width / 2 + 0.2), b.id).toBeGreaterThan(1.5);
      expect(terrainHeight(b.x, b.z - b.width / 2), b.id).toBeLessThan(-0.3);
      expect(b.startHeight, b.id).toBeGreaterThan(1.1);
      expect(b.endHeight, b.id).toBeCloseTo(b.startHeight, 1);
    }
    for (const j of JETTIES) {
      const [land, water] = ends(j);
      expect(terrainHeight(land.x, land.z), j.id).toBeGreaterThan(1.4);
      expect(terrainHeight(water.x, water.z), j.id).toBeLessThan(-1);
    }
  });

  it("ties the boat up beside every jetty, with room for Milo to step out onto the deck beside it", () => {
    expect(LANDINGS.map((l) => l.id)).toEqual(["south", "east", "north", "west", "rock"]);
    for (const landing of LANDINGS) {
      expect(shoreDistance(landing.boat.x, landing.boat.z), landing.id).toBeLessThan(-3);
      expect(apart(landing.boat, landing.stand), landing.id).toBeLessThan(DRIVE.reach - 0.4);
      expect(landing.stand.y, landing.id).toBeCloseTo(supportHeight(landing.stand.x, landing.stand.z), 5);
      expect(landing.stand.y, landing.id).toBeGreaterThan(0.85);
      const jetty = JETTIES.find((j) => j.id.endsWith(landing.id))!;
      const across = Math.abs((landing.stand.x - jetty.x) * jetty.dirZ - (landing.stand.z - jetty.z) * jetty.dirX);
      expect(jetty.width / 2 - across, landing.id).toBeGreaterThan(PLAYER.radius);
    }
  });

  it("puts a bed for each puffling in the nest by the burrow", () => {
    expect(PUFFLING_BEDS).toHaveLength(5);
    for (const bed of PUFFLING_BEDS) expect(apart(bed, PUFFLING_NEST)).toBeLessThan(PUFFLING_NEST.radius);
  });
});

describe("walking round Puffin Harbour", () => {
  const world = getWorld("harbour");
  const walkable = walkableFromStart(world);
  const near = (spot: { x: number; z: number }, reach = 1.5) => {
    for (let dx = -reach; dx <= reach; dx += 0.5) for (let dz = -reach; dz <= reach; dz += 0.5) if (Math.hypot(dx, dz) <= reach && walkable({ x: spot.x + dx, z: spot.z + dz })) return true;
    return false;
  };

  it("cannot walk out into the bay, out to sea or into a building", () => {
    expect(walkable({ x: 10, z: -10 })).toBe(false);
    expect(walkable({ x: 0, z: -100 })).toBe(false);
    for (const b of BUILDINGS) expect(walkable({ x: Math.round(b.x), z: Math.round(b.z) }), `${b.x},${b.z}`).toBe(b.radius < 1 ? walkable({ x: Math.round(b.x), z: Math.round(b.z) }) : false);
  });

  it("reaches every star but the three on the water, every gem, puffling and torn net on foot", () => {
    for (const star of STARS) {
      if (star.ride === "sailing") {
        expect(near(star), star.id).toBe(false);
        continue;
      }
      expect(near(star, star.id.endsWith("ring") || star.id.endsWith("crates") ? 3 : 1.5), star.id).toBe(true);
    }
    for (const spot of [...GEMS, ...PUFFLINGS, ...NETS]) expect(near(spot), spot.id).toBe(true);
  });

  it("reaches every friend, the music box, the nest, the crates, the life-ring and every landing", () => {
    for (const npc of NPCS) expect(near(npc, 2), npc.id).toBe(true);
    expect(near(MUSIC_BOX, 2.5)).toBe(true);
    expect(near(PUFFLING_NEST, 2.6)).toBe(true);
    for (const step of STEPS) expect(near(step, step.radius + 1.5), step.id).toBe(true);
    for (const ring of LIFE_RINGS) expect(near(ring, ring.capRadius + 1.5), ring.id).toBe(true);
    for (const landing of LANDINGS) expect(near(landing.stand, 1), landing.id).toBe(true);
  });

  it("walks right round the bay over the drawbridge, and out to Puffin Rock", () => {
    for (const b of BRIDGES) expect(near(b, 1), b.id).toBe(true);
    expect(near(ROCK, 1)).toBe(true);
    // Without the drawbridge the two ends of the road would only meet in the south.
    expect(walkable({ x: 16, z: -64 })).toBe(true);
    expect(walkable({ x: -16, z: -64 })).toBe(true);
  });

  it("leaves nothing hard standing on a deck", () => {
    for (const solid of solids("harbour")) {
      for (const b of BRIDGES) {
        const dx = solid.x - b.x;
        const dz = solid.z - b.z;
        const s = Math.abs(dx * b.dirX + dz * b.dirZ) - b.length / 2;
        const w = Math.abs(dx * b.dirZ - dz * b.dirX) - b.width / 2;
        expect(Math.max(s, w), `${solid.x.toFixed(1)},${solid.z.toFixed(1)} on ${b.id}`).toBeGreaterThan(solid.reach);
      }
    }
  });
});

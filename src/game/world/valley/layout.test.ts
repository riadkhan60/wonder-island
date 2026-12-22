import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { bridgeDeckHeight } from "../props";
import type { BridgeSpec } from "../types";
import { WORLD } from "./config";
import {
  ARCH,
  BOULDERS,
  BRIDGES,
  buildClearZones,
  CHIMES,
  EAST_PILLARS,
  FOUNTAINS,
  GEMS,
  GIANT_EGGS,
  GIANT_FERNS,
  GROVE,
  HOME,
  LAKE_STONES,
  NEST,
  NPCS,
  STARS,
  STEPS,
  supportHeight,
  TRIKES,
  WEST_PILLARS,
} from "./layout";
import { LAKE, MOUNTAIN, RIVER, SPAWN, STATIONS } from "./sites";
import {
  coastRadius,
  lakeDistance,
  mountainDistance,
  pathDistance,
  riverDistance,
  terrainHeight,
  terrainSlopeDegrees,
} from "./terrain";

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const star = (id: string) => STARS.find((s) => s.id === id)!;
const gem = (id: string) => GEMS.find((g) => g.id === id)!;
const friend = (id: string) => NPCS.find((n) => n.id === id)!;
const trike = (id: string) => TRIKES.find((t) => t.id === id)!;
/** 0 in the middle of the island, 1 where the land ends. */
const towardsCoast = (p: Spot) => Math.hypot(p.x, p.z) / coastRadius(Math.atan2(p.z, p.x));
const jumpHeight = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);

/** A point `s` units along a bridge from its middle. */
function onBridge(bridge: BridgeSpec, s: number): Spot {
  return { x: bridge.x + bridge.dirX * s, z: bridge.z + bridge.dirZ * s };
}

/** True when the things stand on more than one side of a point, so it really is among them. */
function surrounds(things: readonly Spot[], middle: Spot): boolean {
  return (
    things.some((t) => t.x < middle.x) &&
    things.some((t) => t.x > middle.x) &&
    things.some((t) => t.z < middle.z) &&
    things.some((t) => t.z > middle.z)
  );
}

describe("the two bridges", () => {
  it("builds one on the main trail and one in the east, on the way to Annie", () => {
    expect(BRIDGES.map((b) => b.id)).toEqual(["river-bridge", "east-bridge"]);
    expect(Math.abs(BRIDGES[0].x - SPAWN.x)).toBeLessThan(5);
    expect(BRIDGES[1].x).toBeGreaterThan(BRIDGES[0].x + 20);
  });

  it.each(BRIDGES.map((bridge) => [bridge.id, bridge] as const))("%s crosses the river: water under its middle, dry ground at both ends", (_id, bridge) => {
    const south = onBridge(bridge, bridge.length / 2);
    const north = onBridge(bridge, -bridge.length / 2);
    expect(riverDistance(bridge.x, bridge.z)).toBeLessThan(0.5);
    expect(terrainHeight(bridge.x, bridge.z)).toBeLessThan(-0.2);
    expect(terrainHeight(south.x, south.z)).toBeGreaterThan(0.8);
    expect(terrainHeight(north.x, north.z)).toBeGreaterThan(0.8);
    // Its +z end is the south one, nearer to where Milo starts.
    expect(south.z).toBeGreaterThan(north.z);
  });

  it.each(BRIDGES.map((bridge) => [bridge.id, bridge] as const))("%s meets the ground at both ends and arches over the water", (_id, bridge) => {
    const south = onBridge(bridge, bridge.length / 2);
    const north = onBridge(bridge, -bridge.length / 2);
    expect(Math.abs(bridgeDeckHeight(bridge, bridge.length / 2) - terrainHeight(south.x, south.z))).toBeLessThan(0.25);
    expect(Math.abs(bridgeDeckHeight(bridge, -bridge.length / 2) - terrainHeight(north.x, north.z))).toBeLessThan(0.25);
    expect(bridgeDeckHeight(bridge, 0)).toBeGreaterThan(bridgeDeckHeight(bridge, bridge.length / 2) + 0.5);
    expect(bridgeDeckHeight(bridge, 0)).toBeGreaterThan(WORLD.seaLevel + 1.5);
  });

  it.each(BRIDGES.map((bridge) => [bridge.id, bridge] as const))("%s carries a trail from one bank to the other", (_id, bridge) => {
    for (const s of [-bridge.length / 2, 0, bridge.length / 2]) {
      const p = onBridge(bridge, s);
      expect(pathDistance(p.x, p.z), `${s} along the deck`).toBeLessThan(1.2);
    }
  });

  it("holds a star above the middle of each deck", () => {
    for (const [bridge, id] of [[BRIDGES[0], "valley-star-bridge"], [BRIDGES[1], "valley-star-east-bridge"]] as const) {
      const s = star(id);
      expect(apart(s, bridge), id).toBeLessThan(0.5);
      expect(supportHeight(s.x, s.z), id).toBeCloseTo(bridgeDeckHeight(bridge, 0), 1);
      expect(s.y - bridgeDeckHeight(bridge, 0), id).toBeGreaterThan(1);
    }
  });
});

describe("stone steps and stepping stones", () => {
  it("builds two flights of stone pillars, each pillar one hop higher than the last", () => {
    expect(WEST_PILLARS).toHaveLength(4);
    expect(EAST_PILLARS).toHaveLength(3);
    for (const flight of [WEST_PILLARS, EAST_PILLARS]) {
      let previousTop = terrainHeight(flight[0].x, flight[0].z);
      for (const [i, pillar] of flight.entries()) {
        expect(pillar.y, pillar.id).toBeCloseTo(terrainHeight(pillar.x, pillar.z), 5);
        const rise = pillar.y + pillar.height - previousTop;
        expect(rise, pillar.id).toBeGreaterThan(0.5);
        expect(rise, pillar.id).toBeLessThan(jumpHeight * 0.6);
        previousTop = pillar.y + pillar.height;
        if (i === 0) continue;
        // Close enough to hop across, far enough apart to be steps of their own.
        const gap = apart(pillar, flight[i - 1]) - pillar.radius - flight[i - 1].radius;
        expect(gap, pillar.id).toBeGreaterThan(0.1);
        expect(gap, pillar.id).toBeLessThan(0.7);
      }
    }
  });

  it("stands the pillars on dry, level ground, well away from the water and the play mats", () => {
    for (const pillar of [...WEST_PILLARS, ...EAST_PILLARS]) {
      expect(pillar.y, pillar.id).toBeGreaterThan(1);
      expect(terrainSlopeDegrees(pillar.x, pillar.z), pillar.id).toBeLessThan(8);
      expect(riverDistance(pillar.x, pillar.z), pillar.id).toBeGreaterThan(RIVER.halfWidth + RIVER.bank + 1);
      expect(lakeDistance(pillar.x, pillar.z), pillar.id).toBeGreaterThan(LAKE.radius + LAKE.bank + 1);
      for (const station of Object.values(STATIONS)) {
        expect(apart(pillar, station), `${pillar.id} vs ${station.id}`).toBeGreaterThan(station.outer + pillar.radius);
      }
    }
  });

  it("holds a star above the tallest western pillar and a gem on top of the tallest eastern one", () => {
    const west = WEST_PILLARS[WEST_PILLARS.length - 1];
    const s = star("valley-star-pillars");
    expect(apart(s, west)).toBeLessThan(0.3);
    expect(s.y - (west.y + west.height)).toBeGreaterThan(1);
    const east = EAST_PILLARS[EAST_PILLARS.length - 1];
    const g = gem("valley-gem-pillars");
    expect(apart(g, east)).toBeLessThan(0.3);
    expect(supportHeight(g.x, g.z)).toBeCloseTo(east.y + east.height, 5);
    expect(east.x).toBeGreaterThan(30);
    expect(east.z).toBeLessThan(-20);
  });

  it("lays stepping stones from the shore of the lake to its middle, just above the water", () => {
    expect(LAKE_STONES).toHaveLength(5);
    const first = LAKE_STONES[0];
    const last = LAKE_STONES[LAKE_STONES.length - 1];
    // The first one is a hop from the dry bank; the last one is in the middle of the lake.
    expect(lakeDistance(first.x, first.z)).toBeGreaterThan(LAKE.radius - 2);
    expect(lakeDistance(last.x, last.z)).toBeLessThan(0.5);
    let dryNearby = false;
    for (let a = 0; a < 16; a++) {
      const x = first.x + Math.cos((a * Math.PI) / 8) * 2.2;
      const z = first.z + Math.sin((a * Math.PI) / 8) * 2.2;
      if (terrainHeight(x, z) > 0.3) dryNearby = true;
    }
    expect(dryNearby).toBe(true);
    for (const [i, stone] of LAKE_STONES.entries()) {
      const top = stone.y + stone.height;
      // The ground under every stone is under water; its top is dry.
      expect(stone.y, stone.id).toBeCloseTo(terrainHeight(stone.x, stone.z), 5);
      expect(stone.y, stone.id).toBeLessThan(WORLD.seaLevel);
      expect(top, stone.id).toBeGreaterThan(WORLD.seaLevel + 0.2);
      expect(top, stone.id).toBeLessThan(WORLD.seaLevel + 0.5);
      expect(top, stone.id).toBeCloseTo(LAKE_STONES[0].y + LAKE_STONES[0].height, 5);
      if (i === 0) continue;
      const gap = apart(stone, LAKE_STONES[i - 1]) - stone.radius - LAKE_STONES[i - 1].radius;
      expect(gap, stone.id).toBeGreaterThan(0.05);
      expect(gap, stone.id).toBeLessThan(0.6);
    }
  });

  it("floats a star over the last stepping stone, in the middle of the lake", () => {
    const last = LAKE_STONES[LAKE_STONES.length - 1];
    const s = star("valley-star-lake");
    expect(apart(s, last)).toBeLessThan(0.3);
    expect(apart(s, LAKE)).toBeLessThan(1);
    expect(s.y - (last.y + last.height)).toBeGreaterThan(1);
  });

  it("lists the tall pillars before the low stepping stones, so no step ever asks for more than one hop", () => {
    expect(STEPS.map((s) => s.id)).toEqual([...WEST_PILLARS, ...EAST_PILLARS, ...LAKE_STONES].map((s) => s.id));
    expect(new Set(STEPS.map((s) => s.id)).size).toBe(STEPS.length);
  });
});

describe("bubble fountains", () => {
  it("has four, on level ground away from the river and the lake", () => {
    expect(FOUNTAINS.map((f) => f.id)).toEqual(["fountain-home", "fountain-lake", "fountain-east", "fountain-crater"]);
    for (const fountain of FOUNTAINS) {
      expect(fountain.y, fountain.id).toBeCloseTo(terrainHeight(fountain.x, fountain.z), 5);
      expect(fountain.y, fountain.id).toBeGreaterThan(1);
      expect(terrainSlopeDegrees(fountain.x, fountain.z), fountain.id).toBeLessThan(6);
      expect(riverDistance(fountain.x, fountain.z), fountain.id).toBeGreaterThan(RIVER.halfWidth + RIVER.bank + 1);
      expect(lakeDistance(fountain.x, fountain.z), fountain.id).toBeGreaterThan(LAKE.radius + LAKE.bank + 1);
    }
  });

  it("puts one near the egg house, where Milo learns to bounce", () => {
    const home = FOUNTAINS[0];
    expect(apart(home, SPAWN)).toBeLessThan(14);
    expect(apart(home, SPAWN)).toBeGreaterThan(6);
    expect(apart(home, HOME)).toBeGreaterThan(HOME.radius + home.capRadius + 4);
  });

  it("puts one on the flat floor of the bowl on top of Bubble Mountain", () => {
    const crater = FOUNTAINS[3];
    expect(mountainDistance(crater.x, crater.z)).toBeLessThan(0.2);
    expect(crater.capRadius).toBeLessThan(MOUNTAIN.crater.floorRadius);
    expect(crater.y).toBeGreaterThan(7.5);
  });

  it("hangs a star high above every fountain: too high for a jump, just right for a bounce", () => {
    const ids = ["valley-star-fountain", "valley-star-fountain-lake", "valley-star-fountain-east", "valley-star-mountain"];
    for (const [i, fountain] of FOUNTAINS.entries()) {
      const s = star(ids[i]);
      expect(apart(s, fountain), ids[i]).toBeLessThan(0.3);
      const jumpApex = fountain.y + PLAYER.centerHeight + jumpHeight;
      const bounceApex =
        fountain.y + fountain.capHeight + PLAYER.centerHeight + (fountain.bounceSpeed * fountain.bounceSpeed) / (2 * PLAYER.gravity);
      expect(s.y - jumpApex, ids[i]).toBeGreaterThan(PLAYER.collectRadius);
      expect(bounceApex, ids[i]).toBeGreaterThan(s.y);
    }
  });
});

describe("singing stones", () => {
  const clearing = STATIONS.chimes;

  it("lays eight stones in an arc, their notes rising from west to east", () => {
    expect(CHIMES).toHaveLength(8);
    expect(CHIMES.map((c) => c.note)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    for (let i = 1; i < CHIMES.length; i++) expect(CHIMES[i].x, CHIMES[i].id).toBeGreaterThan(CHIMES[i - 1].x);
    // An arc, not a row: the middle stones are further north than the ends.
    expect(CHIMES[3].z).toBeLessThan(CHIMES[0].z - 2);
    expect(CHIMES[4].z).toBeLessThan(CHIMES[7].z - 2);
  });

  it("spaces them one step apart, so walking along the arc plays them one by one", () => {
    for (let i = 1; i < CHIMES.length; i++) {
      const gap = apart(CHIMES[i], CHIMES[i - 1]) - CHIMES[i].radius - CHIMES[i - 1].radius;
      expect(gap, CHIMES[i].id).toBeGreaterThan(0.2);
      expect(gap, CHIMES[i].id).toBeLessThan(0.9);
    }
  });

  it("keeps every stone on the flat ground of the clearing", () => {
    for (const chime of CHIMES) {
      expect(apart(chime, clearing) + chime.radius, chime.id).toBeLessThan(clearing.inner);
      expect(chime.y, chime.id).toBeCloseTo(clearing.height, 1);
    }
  });

  it("floats a star in the middle of the arc, clear of every stone", () => {
    const s = star("valley-star-chimes");
    expect(apart(s, clearing)).toBeLessThan(3);
    for (const chime of CHIMES) expect(apart(s, chime), chime.id).toBeGreaterThan(3);
    expect(surrounds(CHIMES, { x: s.x, z: s.z - 1 })).toBe(true);
  });
});

describe("landmarks", () => {
  it("has the five valley friends, each standing in their own clearing", () => {
    expect(NPCS.map((n) => n.id)).toEqual(["tessa", "stella", "rory", "benny", "annie"]);
    for (const npc of NPCS) {
      const station = STATIONS[npc.id as keyof typeof STATIONS];
      expect(apart(npc, station), npc.id).toBeLessThan(station.inner);
    }
  });

  it("builds Tessa's nest beside her, on the flat ground of her clearing", () => {
    const tessa = friend("tessa");
    expect(apart(NEST, tessa)).toBeGreaterThan(NEST.radius + 1);
    expect(apart(NEST, tessa)).toBeLessThan(5);
    expect(apart(NEST, STATIONS.tessa) + NEST.radius).toBeLessThan(STATIONS.tessa.inner);
    expect(NEST.y).toBeCloseTo(terrainHeight(NEST.x, NEST.z), 5);
    // The trail arrives at Tessa, not in the nest.
    expect(pathDistance(NEST.x, NEST.z)).toBeGreaterThan(NEST.radius + 1);
  });

  it("stands the egg house on dry ground beside the start, off the trail", () => {
    expect(apart(HOME, SPAWN)).toBeGreaterThan(HOME.radius + 2);
    expect(pathDistance(HOME.x, HOME.z)).toBeGreaterThan(HOME.radius + 1);
    expect(terrainSlopeDegrees(HOME.x, HOME.z)).toBeLessThan(5);
  });

  it("raises a stone arch over the trail to Benny, with a star under it", () => {
    expect(pathDistance(ARCH.x, ARCH.z)).toBeLessThan(0.4);
    expect(ARCH.y).toBeCloseTo(terrainHeight(ARCH.x, ARCH.z), 5);
    // Its two legs stand either side of the trail, on ground about as high as the trail.
    for (const side of [-1, 1]) {
      const x = ARCH.x + Math.cos(ARCH.yaw) * (ARCH.span / 2) * side;
      const z = ARCH.z - Math.sin(ARCH.yaw) * (ARCH.span / 2) * side;
      expect(pathDistance(x, z), `leg ${side}`).toBeGreaterThan(ARCH.span / 2 - 0.4);
      expect(Math.abs(terrainHeight(x, z) - ARCH.y), `leg ${side}`).toBeLessThan(0.5);
    }
    // Wide and tall enough for a bunny to hop through without bumping his ears.
    expect(ARCH.span).toBeGreaterThan(4);
    expect(ARCH.height).toBeGreaterThan(PLAYER.centerHeight * 2 + jumpHeight + 0.3);
    const s = star("valley-star-arch");
    expect(apart(s, ARCH)).toBeLessThan(0.3);
    expect(s.y).toBeLessThan(ARCH.y + ARCH.height - 0.8);
    // On the way from the first bridge to Benny.
    expect(ARCH.z).toBeLessThan(BRIDGES[0].z - 8);
    expect(ARCH.z).toBeGreaterThan(friend("benny").z + 8);
  });

  it("lays giant spotted eggs around a gem, beside Stella's clearing", () => {
    const g = gem("valley-gem-eggs");
    expect(GIANT_EGGS.length).toBeGreaterThanOrEqual(4);
    expect(surrounds(GIANT_EGGS, g)).toBe(true);
    for (const egg of GIANT_EGGS) {
      expect(apart(egg, g), egg.id).toBeLessThan(6);
      expect(apart(egg, g), egg.id).toBeGreaterThan(egg.radius + 1.2);
      // Off Stella's play mat, with room to walk round.
      expect(apart(egg, STATIONS.stella), egg.id).toBeGreaterThan(STATIONS.stella.inner + egg.radius + 1.5);
      expect(apart(egg, STATIONS.stella), egg.id).toBeLessThan(18);
    }
  });

  it("rolls big round rocks around a gem, east of Annie", () => {
    const g = gem("valley-gem-rocks");
    expect(BOULDERS.length).toBeGreaterThanOrEqual(4);
    expect(surrounds(BOULDERS, g)).toBe(true);
    for (const rock of BOULDERS) {
      expect(apart(rock, g), rock.id).toBeLessThan(6);
      expect(apart(rock, g), rock.id).toBeGreaterThan(rock.radius + 1.2);
      expect(rock.x, rock.id).toBeGreaterThan(STATIONS.annie.x + STATIONS.annie.inner);
      expect(apart(rock, STATIONS.annie), rock.id).toBeLessThan(18);
    }
  });

  it("rests every giant egg and big rock on dry, gentle ground with room of its own", () => {
    for (const group of [GIANT_EGGS, BOULDERS]) {
      for (const thing of group) {
        expect(thing.y, thing.id).toBeCloseTo(terrainHeight(thing.x, thing.z), 5);
        expect(thing.y, thing.id).toBeGreaterThan(0.8);
        expect(terrainSlopeDegrees(thing.x, thing.z), thing.id).toBeLessThan(12);
      }
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          // Wide enough for a bunny to walk between them.
          expect(apart(group[i], group[j])).toBeGreaterThan(group[i].radius + group[j].radius + 1.6);
        }
      }
    }
  });

  it("plants a ring of tall trees behind Benny, around a gem", () => {
    const g = gem("valley-gem-trees");
    const benny = friend("benny");
    expect(apart(g, GROVE)).toBeLessThan(0.5);
    expect(GROVE.trees).toBeGreaterThanOrEqual(5);
    // Behind him: further north than Benny, who looks south across his play mat.
    expect(GROVE.z).toBeLessThan(benny.z - 5);
    expect(apart(GROVE, STATIONS.benny)).toBeGreaterThan(STATIONS.benny.inner + GROVE.radius + 1);
    expect(apart(GROVE, STATIONS.benny)).toBeLessThan(18);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = GROVE.x + Math.cos(a) * GROVE.radius;
      const z = GROVE.z + Math.sin(a) * GROVE.radius;
      expect(terrainHeight(x, z), `angle ${i}`).toBeGreaterThan(0.95);
      expect(terrainSlopeDegrees(x, z), `angle ${i}`).toBeLessThan(15);
    }
  });

  it("grows giant ferns in the north-east, around the star that hides there", () => {
    const s = star("valley-star-ferns");
    expect(GIANT_FERNS.length).toBeGreaterThanOrEqual(5);
    expect(surrounds(GIANT_FERNS, s)).toBe(true);
    for (const fern of GIANT_FERNS) {
      expect(fern.x, fern.id).toBeGreaterThan(30);
      expect(fern.z, fern.id).toBeLessThan(-15);
      expect(fern.y, fern.id).toBeCloseTo(terrainHeight(fern.x, fern.z), 5);
      expect(fern.y, fern.id).toBeGreaterThan(0.8);
      expect(apart(fern, s), fern.id).toBeLessThan(7);
      // The star hangs over open ground, not inside a fern.
      expect(apart(fern, s), fern.id).toBeGreaterThan(2.4);
    }
    for (let i = 0; i < GIANT_FERNS.length; i++) {
      for (let j = i + 1; j < GIANT_FERNS.length; j++) expect(apart(GIANT_FERNS[i], GIANT_FERNS[j])).toBeGreaterThan(3);
    }
  });
});

describe("stars all over the valley", () => {
  it("puts one on top of each little hill and two on Bubble Mountain", () => {
    const lookout = star("valley-star-lookout");
    const sunrise = star("valley-star-sunrise");
    expect(lookout.y).toBeGreaterThan(5);
    expect(sunrise.y).toBeGreaterThan(5);
    expect(lookout.x).toBeLessThan(-10);
    expect(sunrise.x).toBeGreaterThan(35);
    const trail = star("valley-star-trail");
    const top = star("valley-star-mountain");
    // One half-way up, on the trail; one high above the bowl.
    expect(pathDistance(trail.x, trail.z)).toBeLessThan(1);
    expect(terrainHeight(trail.x, trail.z)).toBeGreaterThan(4);
    expect(terrainHeight(trail.x, trail.z)).toBeLessThan(7);
    expect(top.y).toBeGreaterThan(11);
  });

  it("puts one on each of the four shores", () => {
    const shores: [string, (s: Spot) => boolean][] = [
      ["valley-star-south-shore", (s) => s.z > 50],
      ["valley-star-west-shore", (s) => s.x < -45],
      ["valley-star-north-shore", (s) => s.z < -45],
      ["valley-star-east-shore", (s) => s.x > 48],
    ];
    for (const [id, onItsSide] of shores) {
      const s = star(id);
      expect(onItsSide(s), id).toBe(true);
      // Near the edge of the land, and still on dry sand.
      expect(towardsCoast(s), id).toBeGreaterThan(0.8);
      expect(terrainHeight(s.x, s.z), id).toBeGreaterThan(0.6);
    }
  });

  it("puts one on the beach in the south-east, beyond Rory's play mat", () => {
    const s = star("valley-star-beach");
    const rory = friend("rory");
    expect(s.z).toBeGreaterThan(rory.z + 6);
    expect(apart(s, STATIONS.rory)).toBeGreaterThan(STATIONS.rory.inner + 3);
    expect(terrainHeight(s.x, s.z)).toBeGreaterThan(0.6);
  });
});

describe("the gem hunt", () => {
  it("hides eight gems, each in a place with a name", () => {
    expect(GEMS.map((g) => g.id)).toEqual([
      "valley-gem-house",
      "valley-gem-eggs",
      "valley-gem-lake",
      "valley-gem-pillars",
      "valley-gem-river",
      "valley-gem-mountain",
      "valley-gem-trees",
      "valley-gem-rocks",
    ]);
  });

  it("hangs every gem low enough to pick up by walking into it", () => {
    for (const g of GEMS) {
      const above = g.y - supportHeight(g.x, g.z);
      expect(above, g.id).toBeGreaterThan(0.6);
      expect(above, g.id).toBeLessThan(PLAYER.centerHeight + PLAYER.collectRadius * 0.7);
    }
  });

  it("tucks one behind the egg house, out of sight from the start", () => {
    const g = gem("valley-gem-house");
    expect(apart(g, HOME)).toBeGreaterThan(HOME.radius + 1);
    expect(apart(g, HOME)).toBeLessThan(HOME.radius + 3);
    // The house stands between Milo and the gem.
    expect(apart(g, SPAWN)).toBeGreaterThan(apart(HOME, SPAWN) + HOME.radius);
    const toHome = { x: HOME.x - SPAWN.x, z: HOME.z - SPAWN.z };
    const toGem = { x: g.x - SPAWN.x, z: g.z - SPAWN.z };
    const cos = (toHome.x * toGem.x + toHome.z * toGem.z) / (Math.hypot(toHome.x, toHome.z) * Math.hypot(toGem.x, toGem.z));
    expect(cos).toBeGreaterThan(0.97);
  });

  it("leaves one on the far side of the lake", () => {
    const g = gem("valley-gem-lake");
    expect(g.x).toBeLessThan(LAKE.x - LAKE.radius);
    expect(lakeDistance(g.x, g.z)).toBeGreaterThan(LAKE.radius + LAKE.bank - 1);
    expect(lakeDistance(g.x, g.z)).toBeLessThan(LAKE.radius + LAKE.bank + 4);
    expect(terrainHeight(g.x, g.z)).toBeGreaterThan(0.8);
  });

  it("drops one in the shallows where the river runs into the sea", () => {
    const g = gem("valley-gem-river");
    expect(riverDistance(g.x, g.z)).toBeLessThan(RIVER.halfWidth);
    expect(towardsCoast(g)).toBeGreaterThan(0.85);
    expect(towardsCoast(g)).toBeLessThan(0.97);
    // Under water, but only knee-deep for a bunny, and the gem itself sparkles above the surface.
    expect(terrainHeight(g.x, g.z)).toBeLessThan(WORLD.seaLevel);
    expect(terrainHeight(g.x, g.z)).toBeGreaterThan(WORLD.deepWaterLimit + 0.1);
    expect(g.y).toBeGreaterThan(WORLD.seaLevel + 0.25);
  });

  it("hides one on the little beach behind Bubble Mountain", () => {
    const g = gem("valley-gem-mountain");
    // Behind: on the far side of the mountain from where Milo starts.
    expect(g.z).toBeLessThan(MOUNTAIN.z - MOUNTAIN.radius + 4);
    expect(Math.abs(g.x - MOUNTAIN.x)).toBeLessThan(8);
    expect(terrainHeight(g.x, g.z)).toBeGreaterThan(0.2);
    expect(terrainSlopeDegrees(g.x, g.z)).toBeLessThan(25);
  });
});

describe("the places Tessa sends Milo to", () => {
  const tessa = friend("tessa");

  it("names her five little ones", () => {
    expect(TRIKES.map((t) => t.name)).toEqual(["Zig", "Zag", "Zip", "Zap", "Zoom"]);
    expect(TRIKES.map((t) => t.id)).toEqual(["zig", "zag", "zip", "zap", "zoom"]);
  });

  it("keeps them all out of the water, with nothing standing on top of them", () => {
    for (const little of TRIKES) {
      expect(little.y, little.id).toBeCloseTo(terrainHeight(little.x, little.z), 5);
      expect(terrainHeight(little.x, little.z), little.id).toBeGreaterThan(0.8);
      expect(riverDistance(little.x, little.z), little.id).toBeGreaterThan(RIVER.halfWidth + RIVER.bank);
      expect(lakeDistance(little.x, little.z), little.id).toBeGreaterThan(LAKE.radius + 2.5);
      for (const thing of [...STEPS, ...GIANT_EGGS, ...BOULDERS]) {
        expect(apart(little, thing), `${little.id} vs ${thing.id}`).toBeGreaterThan(thing.radius + 1);
      }
      for (const fountain of FOUNTAINS) expect(apart(little, fountain), little.id).toBeGreaterThan(fountain.capRadius + 1.5);
    }
  });

  it("lets Zig play by the stone steps, just north-west of her", () => {
    const zig = trike("zig");
    const nearest = Math.min(...WEST_PILLARS.map((pillar) => apart(zig, pillar)));
    expect(nearest).toBeLessThan(5);
    expect(nearest).toBeGreaterThan(2);
    expect(zig.x).toBeLessThan(tessa.x - 6);
    expect(zig.z).toBeLessThan(tessa.z - 6);
  });

  it("lets Zag listen at the singing stones, in the east", () => {
    const zag = trike("zag");
    const nearest = Math.min(...CHIMES.map((chime) => apart(zag, chime)));
    expect(nearest).toBeLessThan(6);
    expect(nearest).toBeGreaterThan(2);
    expect(zag.x).toBeGreaterThan(tessa.x + 20);
  });

  it("lets Zip splash at the edge of the lake, in the north-west", () => {
    const zip = trike("zip");
    expect(lakeDistance(zip.x, zip.z)).toBeLessThan(LAKE.radius + LAKE.bank + 3);
    expect(zip.x).toBeLessThan(tessa.x - 15);
    expect(zip.z).toBeLessThan(tessa.z - 10);
    // Not where the gem is: each is a find of its own.
    expect(apart(zip, gem("valley-gem-lake"))).toBeGreaterThan(8);
  });

  it("hides Zap in the giant ferns, far in the north-east", () => {
    const zap = trike("zap");
    const nearest = Math.min(...GIANT_FERNS.map((fern) => apart(zap, fern)));
    expect(nearest).toBeLessThan(4.5);
    expect(nearest).toBeGreaterThan(1.8);
    expect(apart(zap, star("valley-star-ferns"))).toBeGreaterThan(4);
    expect(zap.x).toBeGreaterThan(tessa.x + 35);
    expect(zap.z).toBeLessThan(tessa.z - 30);
  });

  it("lets Zoom run on the beach in the south-east, past Rory", () => {
    const zoom = trike("zoom");
    const rory = friend("rory");
    expect(zoom.z).toBeGreaterThan(rory.z + 8);
    expect(zoom.x).toBeGreaterThan(tessa.x + 25);
    expect(apart(zoom, STATIONS.rory)).toBeGreaterThan(STATIONS.rory.inner + 3);
    expect(apart(zoom, star("valley-star-beach"))).toBeGreaterThan(5);
  });
});

describe("keep-clear zones", () => {
  const zones = buildClearZones();
  /** True when some zone covers the whole circle. */
  const covered = (x: number, z: number, radius: number) =>
    zones.some((zone) => Math.hypot(zone.x - x, zone.z - z) + radius <= zone.radius);

  it("keep trees and rocks off the nest, the arch, the giant eggs, the big rocks and the giant ferns", () => {
    expect(covered(NEST.x, NEST.z, NEST.radius + 0.5)).toBe(true);
    expect(covered(ARCH.x, ARCH.z, ARCH.span / 2 + 1)).toBe(true);
    for (const egg of GIANT_EGGS) expect(covered(egg.x, egg.z, egg.radius + 0.5), egg.id).toBe(true);
    for (const rock of BOULDERS) expect(covered(rock.x, rock.z, rock.radius + 0.5), rock.id).toBe(true);
    for (const fern of GIANT_FERNS) expect(covered(fern.x, fern.z, 1.2), fern.id).toBe(true);
  });

  it("keep the singing stones, the ring of tall trees and both ends of each bridge open", () => {
    for (const chime of CHIMES) expect(covered(chime.x, chime.z, chime.radius + 0.5), chime.id).toBe(true);
    expect(covered(GROVE.x, GROVE.z, GROVE.radius + 1.5)).toBe(true);
    for (const bridge of BRIDGES) {
      for (const end of [-1, 1]) {
        const p = onBridge(bridge, (bridge.length / 2 + 2) * end);
        expect(covered(p.x, p.z, 2), `${bridge.id} ${end}`).toBe(true);
      }
    }
  });

  it("leave open ground around everything Milo climbs, bounces on or collects", () => {
    for (const step of [...WEST_PILLARS, ...EAST_PILLARS]) expect(covered(step.x, step.z, 3), step.id).toBe(true);
    for (const fountain of FOUNTAINS) expect(covered(fountain.x, fountain.z, 3), fountain.id).toBe(true);
    for (const s of STARS) expect(covered(s.x, s.z, 1.5), s.id).toBe(true);
    for (const g of GEMS) expect(covered(g.x, g.z, 1.2), g.id).toBe(true);
    for (const little of TRIKES) expect(covered(little.x, little.z, 1.5), little.id).toBe(true);
  });
});

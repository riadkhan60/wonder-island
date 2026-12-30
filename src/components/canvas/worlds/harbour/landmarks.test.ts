import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BRIDGES, BURROW, CARGO_CRANE, CHART_ROOM, COTTAGES, HOME, JETTIES, LANDINGS, LIFE_RINGS, NPCS, OFFICE, STARS, GEMS, STEPS, WHARF_EAST, WHARF_WEST, supportHeight } from "@/game/world/harbour/layout";
import { getScenery } from "@/game/world/harbour/scenery";
import { bayDistance, coastRadius, terrainHeight } from "@/game/world/harbour/terrain";
import { bridgeDeckHeight } from "@/game/world/props";
import { WORLD_IDS } from "@/game/world/types";
import { MUSIC_BOX_COLOURS } from "../../lib/palette";
import type { Solid } from "../../lib/solids";
import { buildDeck, buildDecks, deckBoxes, railsOf } from "./decks";
import {
  AT_SEA,
  BEACON,
  buildBeacon,
  buildBoatyard,
  buildBounceRing,
  buildBurrow,
  buildChartRoom,
  buildClockTower,
  buildCottage,
  buildCrane,
  buildCrateStep,
  buildFloatLine,
  buildHome,
  buildLandmarks,
  buildLightship,
  buildMarket,
  buildNest,
  buildOffice,
  buildShop,
  FLOAT_LINE,
  SIZES,
} from "./landmarks";
import { HARBOUR_LOOK, quayShare } from "./look";
import { buildBush, buildCargo, buildPebble, buildRock, buildTree, buildTuft, CARGO_TOP } from "./models";
import { COTTAGE_PAINTS } from "./palette";
import { groupScenery } from "./placing";
import { buildRoads, ROAD_LIFT } from "./roads";
import { buildScenerySolids, buildSolids } from "./solids";

const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
function bounds(g: THREE.BufferGeometry): THREE.Box3 {
  g.computeBoundingBox();
  return g.boundingBox!;
}
function corners(g: THREE.BufferGeometry): THREE.Vector3[] {
  return Array.from({ length: g.attributes.position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, i));
}

const BUILDINGS: [string, () => THREE.BufferGeometry, number][] = [
  ["clock tower", buildClockTower, 2.2],
  ["shop", buildShop, 4.2],
  ["market", buildMarket, 4.6],
  ["office", () => buildOffice(0), 3.9],
  ["boatyard", buildBoatyard, 5.7],
  ["chart room", buildChartRoom, 3.6],
  ["burrow", buildBurrow, 3.8],
  ["nest", buildNest, 1.75],
  ["crane", buildCrane, 3.6],
  ["cottage", () => buildCottage(0), 2.6],
  ["Milo's boat house", buildHome, 3.1],
  ["beacon", buildBeacon, 1.1],
];

describe("the harbour's buildings", () => {
  it.each(BUILDINGS)("makes the %s painted, standing in the ground, inside its patch and not too costly", (_, build, reach) => {
    const g = build();
    for (const name of ["color", "traits", "normal"]) expect(g.attributes[name]).toBeDefined();
    for (const value of g.attributes.position.array) expect(Number.isFinite(value)).toBe(true);
    expect(bounds(g).min.y).toBeLessThanOrEqual(0);
    expect(bounds(g).min.y).toBeGreaterThan(-0.7);
    for (const p of corners(g)) expect(Math.hypot(p.x, p.z)).toBeLessThan(reach);
    expect(triangles(g)).toBeLessThan(5000);
  });

  it("paints every cottage a colour of its own", () => {
    expect(new Set(COTTAGE_PAINTS).size).toBe(COTTAGES.length);
  });

  it("turns the letters of the weather vane the way the compass does, whichever way the office looks", () => {
    const vane = corners(buildOffice(OFFICE.yaw)).filter((p) => p.y > SIZES.office.wall + 1.9);
    // Turned with the house, the furthest corners lie north and south, east and west of its middle.
    const placed = vane.map((p) => p.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), OFFICE.yaw));
    const north = placed.filter((p) => p.z < -0.75);
    expect(north.length).toBeGreaterThan(0);
    for (const p of north) expect(Math.abs(p.x)).toBeLessThan(0.15);
  });

  it("hangs the crane's crate well over Milo's head", () => {
    const low = Math.min(...corners(buildCrane()).filter((p) => p.z > 1.5).map((p) => p.y));
    expect(low).toBeGreaterThan(2.2);
  });

  it("keeps all of it to a cost a phone can draw", () => {
    expect(triangles(buildLandmarks())).toBeLessThan(45000);
    expect(triangles(buildDecks())).toBeLessThan(30000);
    expect(triangles(buildRoads())).toBeLessThan(6000);
  });

  it("lays the float line right across the mouth, on the water", () => {
    const box = bounds(buildFloatLine());
    expect(box.min.y).toBeLessThan(0);
    expect(terrainHeight(FLOAT_LINE.half, FLOAT_LINE.z)).toBeGreaterThan(-1);
    expect(terrainHeight(-FLOAT_LINE.half, FLOAT_LINE.z)).toBeGreaterThan(-1);
  });

  it("leaves the lightship and the far sails out at sea", () => {
    expect(bounds(buildLightship()).min.y).toBeLessThan(0);
    for (const { x, z } of [AT_SEA.lightship, ...AT_SEA.sails]) expect(Math.hypot(x, z)).toBeGreaterThan(coastRadius(Math.atan2(z, x)) + 8);
  });

  it("makes the crates to hop up and the big life-ring as high as what holds Milo up", () => {
    for (const step of STEPS) expect(bounds(buildCrateStep(step)).max.y).toBeCloseTo(step.height, 1);
    for (const ring of LIFE_RINGS) {
      const box = bounds(buildBounceRing(ring));
      expect(box.max.y).toBeCloseTo(ring.capHeight, 1);
      expect(box.max.x).toBeLessThan(ring.capRadius + 0.06);
    }
  });

  it("gives the music box a colour no other world's could be taken for", () => {
    const lab = (hex: string) => new THREE.Color(hex);
    const mine = lab(MUSIC_BOX_COLOURS.harbour[1]);
    for (const id of WORLD_IDS) {
      if (id === "harbour") continue;
      const other = lab(MUSIC_BOX_COLOURS[id][1]);
      expect(Math.hypot(mine.r - other.r, mine.g - other.g, mine.b - other.b), id).toBeGreaterThan(0.12);
    }
  });
});

/** True where a point on the map is inside a solid, with a little room round it. */
function hits(solid: Solid, x: number, z: number, room: number): boolean {
  const dx = x - solid.x;
  const dz = z - solid.z;
  if (solid.shape === "drum") return Math.hypot(dx, dz) < solid.radius + room;
  const across = dx * Math.cos(solid.yaw) - dz * Math.sin(solid.yaw);
  const out = dx * Math.sin(solid.yaw) + dz * Math.cos(solid.yaw);
  return Math.hypot(Math.max(0, Math.abs(across) - solid.halfWide), Math.max(0, Math.abs(out) - solid.halfDeep)) < room;
}

describe("what stops Milo in the harbour", () => {
  const solids = [...buildSolids(), ...buildScenerySolids()];

  it("puts nothing solid on a friend, a star or a gem, with room for Milo beside each", () => {
    for (const thing of [...NPCS, ...STARS.filter((s) => s.y < supportHeight(s.x, s.z) + 2), ...GEMS]) {
      for (const solid of solids) expect(hits(solid, thing.x, thing.z, 0.45), `${thing.id} in ${solid.of}`).toBe(false);
    }
  });

  it("stands every solid in the ground, with no gap under it", () => {
    for (const solid of solids) expect(solid.y - solid.half, solid.of).toBeLessThan(terrainHeight(solid.x, solid.z) - 0.05);
  });

  it("stops him at every building, and lets him in under the market's roof and into the boatyard", () => {
    for (const place of [BURROW, CARGO_CRANE, CHART_ROOM, HOME, BEACON, ...COTTAGES]) {
      expect(buildSolids().some((s) => hits(s, place.x, place.z, 0.01))).toBe(true);
    }
    expect(buildSolids().some((s) => hits(s, 40, 39, 0.4))).toBe(false);
  });
});

describe("the decks", () => {
  it.each(BRIDGES.map((deck) => [deck.id, deck] as const))("holds Milo up all along %s, just at the top of its planks", (_, deck) => {
    const g = buildDeck(deck);
    expect(g.attributes.color).toBeDefined();
    const floors = deckBoxes(deck).slice(0, deck.arch ? 12 : 1);
    for (let s = -deck.length / 2 + 0.2; s <= deck.length / 2 - 0.2; s += 0.5) {
      const under = floors.some((b) => {
        // Into the box's own space, tipped along the deck.
        const dy = bridgeDeckHeight(deck, s) - b.middle[1];
        const dz = s - b.middle[2];
        const up = dy * Math.cos(b.pitch) + dz * Math.sin(b.pitch);
        const along = dz * Math.cos(b.pitch) - dy * Math.sin(b.pitch);
        return Math.abs(along) <= b.half[2] + 0.02 && Math.abs(up - b.half[1]) < 0.06;
      });
      expect(under, `${s}`).toBe(true);
    }
  });

  it("opens the wharves to the land and shuts them to the water", () => {
    for (const wharf of [WHARF_WEST, WHARF_EAST]) {
      const { sides } = railsOf(wharf);
      expect(sides).toHaveLength(1);
      // The rail's side, on the map: nearer the bay than the middle of the wharf.
      const z = wharf.z - Math.sin(wharf.yaw) * sides[0].across;
      expect(bayDistance(wharf.x, z)).toBeLessThan(bayDistance(wharf.x, wharf.z));
    }
  });

  it("rails every jetty wherever the water beside it is too deep to wade, and round its end", () => {
    for (const jetty of JETTIES) {
      const rails = railsOf(jetty);
      expect(rails.end).toBe(true);
      expect(new Set(rails.sides.map((run) => run.across)).size).toBe(2);
      for (const across of new Set(rails.sides.map((run) => run.across))) {
        // Where the rail on this side begins. (Beside the boat there is a way through it: see deckBoxes.test.ts.)
        const s = Math.min(...rails.sides.filter((run) => run.across === across).map((run) => run.from));
        const x = jetty.x + jetty.dirX * s;
        const z = jetty.z + jetty.dirZ * s;
        expect(terrainHeight(x, z)).toBeGreaterThan(-0.4);
      }
    }
    expect(LANDINGS).toHaveLength(JETTIES.length);
  });
});

describe("what grows and lies about", () => {
  it("makes each kind painted and cheap", () => {
    const all = { pine: buildTree("pine"), round: buildTree("round"), bush: buildBush(false), thrift: buildBush(true), rock: buildRock(), pebble: buildPebble(), tuft: buildTuft(), barrel: buildCargo("barrel"), crate: buildCargo("crate"), rope: buildCargo("rope") };
    for (const [name, g] of Object.entries(all)) {
      expect(g.attributes.traits, name).toBeDefined();
      expect(triangles(g), name).toBeLessThan(620);
    }
    for (const kind of ["barrel", "crate", "rope"] as const) expect(bounds(all[kind]).max.y).toBeCloseTo(CARGO_TOP[kind], 1);
  });

  it("sorts every tree, bush, stone and piece of cargo into one pile and only one", () => {
    const groups = groupScenery();
    const s = getScenery();
    const total = Object.values(groups).reduce((sum, list) => sum + list.length, 0);
    expect(total).toBe(s.trees.length + s.bushes.length + s.rocks.length + s.cargo.length);
  });
});

describe("the ground", () => {
  it("is quay by the south shore, grass inland, and bed under the water", () => {
    expect(quayShare(20, 28)).toBeGreaterThan(0.9);
    expect(quayShare(20, 45)).toBe(0);
    expect(quayShare(-55, -20)).toBe(0);
    const c = new THREE.Color();
    HARBOUR_LOOK.paintGround(c, { x: 0, z: -15, height: -2, steepness: 0, shade: 0 });
    expect(c.b).toBeGreaterThan(c.r);
    HARBOUR_LOOK.paintGround(c, { x: -60, z: -20, height: 1.6, steepness: 0, shade: 0 });
    expect(c.g).toBeGreaterThan(c.r);
    expect(c.g).toBeGreaterThan(c.b);
  });

  it("lays the setts just over the ground and never out over the water", () => {
    for (const p of corners(buildRoads()).filter((_, i) => i % 7 === 0)) {
      const over = p.y - terrainHeight(p.x, p.z);
      expect(over).toBeGreaterThan(0);
      expect(over).toBeLessThan(ROAD_LIFT + 0.06);
      expect(p.y).toBeGreaterThan(1);
    }
  });
});

import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { keepOnLand } from "@/game/logic/locomotion";
import { openings, type Side4 } from "@/game/logic/pipeTunnels";
import { CONTROL_SPOTS, TOWN_REST } from "@/game/logic/townSite";
import { FENCE_REACH } from "@/game/world/clearance";
import {
  BALLOON,
  BRIDGES,
  CHIMES,
  CRANE,
  DIGGER_SHED,
  DOORS,
  FOUNTAIN,
  GEMS,
  HOME,
  HOUSES,
  KIT_NEST,
  KIT_PLACES,
  KITS,
  LODGE,
  MUSIC_BOX,
  NPCS,
  RAMP,
  ROAD_BOLLARDS,
  ROAD_FENCES,
  SAND_PILE,
  SCALE,
  SIGNPOST,
  STARS,
  STEPS,
  TRUCK,
  YARD_PIPES,
} from "@/game/world/town/layout";
import { getScenery, TREE_SIZE } from "@/game/world/town/scenery";
import { CRANE_PLOT, DIGGER_BAY_GROUND, NEW_ROAD_GROUND, PAVED, PIPE_YARD, QUARRY, RAMP_RUN, SCALE_YARD, SPAWN, SQUARE, STREET, STREETS, type LevelRect } from "@/game/world/town/sites";
import { terrainHeight } from "@/game/world/town/terrain";
import { getWorld } from "@/game/world/worlds";
import { bounds, corners } from "@/test/models";
import { topAt } from "../../lib/geometry";
import type { Solid } from "../../lib/solids";
import { CABIN_SIZE, DAM_PLACE, DAM_SIZE, FOUNTAIN_SIZE, HOUSE_SIZE, LODGE_SIZE, SHED_SIZE } from "./landmarks";
import { buildBrickStack, buildCone, buildPallet, buildPipeStack, PALLET_HEIGHT } from "./models";
import { buildSandPile, CRATE, OUTLET, PIPE_TILE, TAP, TRUCK_SIZE } from "./pieces";
import { tileSpot } from "./playKit";
import { buildScenerySolids, buildSolids, FOOT } from "./solids";
import { RAMP_FRAME, SCALE_FRAME } from "./works";

const solids = buildSolids();
const scenery = buildScenerySolids();
const everything = [...solids, ...scenery];
const top = (solid: Solid) => solid.y + solid.half;
const bottom = (solid: Solid) => solid.y - solid.half;

/** How high Milo's head gets when he jumps from the ground: nothing above a step he climbs may come lower than this over it. */
const HEAD = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity) + 2 * (PLAYER.halfHeight + PLAYER.radius);
/** How high Milo's middle is over what he stands on. */
const MIDDLE = PLAYER.radius + PLAYER.halfHeight;
/** How much room Milo takes up round his middle. */
const ROOM = PLAYER.radius + 0.05;

/** Whether a point of the world is inside a solid. */
function inside(solid: Solid, x: number, y: number, z: number): boolean {
  if (Math.abs(y - solid.y) > solid.half) return false;
  if (solid.shape === "drum") return Math.hypot(x - solid.x, z - solid.z) <= solid.radius;
  const dx = x - solid.x;
  const dz = z - solid.z;
  const across = dx * Math.cos(solid.yaw) - dz * Math.sin(solid.yaw);
  const along = dx * Math.sin(solid.yaw) + dz * Math.cos(solid.yaw);
  return Math.abs(across) <= solid.halfWide && Math.abs(along) <= solid.halfDeep;
}

const stops = (x: number, y: number, z: number) => everything.some((solid) => inside(solid, x, y, z));

interface Place {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** A point given in a landmark's own frame (across it, up, and out the way it looks), as a point of the world. */
function from(place: Place, across: number, up: number, out: number): [number, number, number] {
  const sin = Math.sin(place.yaw);
  const cos = Math.cos(place.yaw);
  return [place.x + across * cos + out * sin, place.y + up, place.z - across * sin + out * cos];
}

/** Points round the edge of a solid's patch of ground, and its middle. */
function patch(solid: Solid): { x: number; z: number }[] {
  const points = [{ x: solid.x, z: solid.z }];
  if (solid.shape === "drum") {
    for (let k = 0; k < 12; k++) points.push({ x: solid.x + Math.cos((k / 12) * Math.PI * 2) * solid.radius, z: solid.z + Math.sin((k / 12) * Math.PI * 2) * solid.radius });
  } else {
    for (const [across, out] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const [x, , z] = from(solid, across * solid.halfWide, 0, out * solid.halfDeep);
      points.push({ x, z });
    }
  }
  return points;
}

/** Where Milo can stand on the ground: free at the height of his middle, and all round him. */
function free(x: number, z: number, room = ROOM): boolean {
  const y = terrainHeight(x, z) + MIDDLE;
  if (stops(x, y, z)) return false;
  for (let k = 0; k < 8; k++) if (stops(x + Math.cos((k / 8) * Math.PI * 2) * room, y, z + Math.sin((k / 8) * Math.PI * 2) * room)) return false;
  return true;
}

/** Whether Milo's middle is stopped at a point given in a landmark's own frame, at the height of his middle over its ground. */
const stoppedAt = (place: Place, across: number, out: number, up = MIDDLE) => stops(...from(place, across, up, out));
const freeAt = (place: Place, across: number, out: number) => {
  const [x, , z] = from(place, across, 0, out);
  return free(x, z);
};

/** How far a point is from a fence's run. */
function fromRun(run: { ax: number; az: number; bx: number; bz: number }, p: { x: number; z: number }): number {
  const dx = run.bx - run.ax;
  const dz = run.bz - run.az;
  const t = Math.max(0, Math.min(1, ((p.x - run.ax) * dx + (p.z - run.az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p.x - (run.ax + dx * t), p.z - (run.az + dz * t));
}

/** The round of ground the map gives each thing that stands on it, by the name its solids carry; and Bea's dam, which lies across the stream rather than on the map, the round its own length makes. */
const ROUNDS: Record<string, { x: number; z: number; radius: number }> = {
  dam: { x: DAM_PLACE.x, z: DAM_PLACE.z, radius: Math.hypot(DAM_SIZE.half, DAM_SIZE.spread) },
  ...Object.fromEntries(HOUSES.map((house) => [house.id, house])),
  hut: HOME,
  "digger-shed": DIGGER_SHED,
  lodge: LODGE,
  fountain: FOUNTAIN,
  crane: CRANE,
  weighbridge: SCALE,
  ramp: RAMP,
  truck: TRUCK,
  "sand-pile": SAND_PILE,
  pipes: YARD_PIPES,
  ...Object.fromEntries(ROAD_BOLLARDS.map((bollard, i) => [`bollard-${i}`, bollard])),
};

/** What stands on each paved ground and belongs there: Milo walks round it, not through it. */
const BELONGS: { ground: LevelRect; what: { x: number; z: number; radius: number }[] }[] = [
  { ground: SQUARE, what: [FOUNTAIN, YARD_PIPES] },
  { ground: QUARRY.ground, what: [TRUCK, SAND_PILE] },
  { ground: CRANE_PLOT.ground, what: [CRANE] },
  { ground: NEW_ROAD_GROUND, what: [...ROAD_BOLLARDS] },
  { ground: SCALE_YARD.ground, what: [SCALE] },
  { ground: RAMP_RUN.ground, what: [RAMP] },
  { ground: DIGGER_BAY_GROUND, what: [] },
];

describe("what stops Milo among the landmarks of Builder's Town", () => {
  it("makes something solid of every landmark that stands on the map, and of nothing else", () => {
    const names = [...new Set(solids.map((solid) => solid.of))].sort();
    expect(names).toEqual([...Object.keys(ROUNDS), ...ROAD_FENCES.map((_, i) => `fence-${i}`)].sort());
  });

  it("keeps every solid on the round of ground the map gives its landmark, and every fence on its run", () => {
    for (const solid of solids) {
      const fence = /^fence-(\d+)$/.exec(solid.of);
      if (fence) {
        const run = ROAD_FENCES[Number(fence[1])];
        for (const p of patch(solid)) expect(fromRun(run, p), solid.of).toBeLessThanOrEqual(FENCE_REACH + 0.01);
        continue;
      }
      const round = ROUNDS[solid.of];
      for (const p of patch(solid)) expect(Math.hypot(p.x - round.x, p.z - round.z), solid.of).toBeLessThanOrEqual(round.radius + 0.01);
    }
  });

  it("sets every solid into the ground all round, and up out of it", () => {
    expect(FOOT).toBeGreaterThanOrEqual(0.2);
    for (const solid of everything) {
      for (const p of patch(solid)) {
        const ground = terrainHeight(p.x, p.z);
        expect(bottom(solid), solid.of).toBeLessThanOrEqual(ground - 0.1);
        expect(top(solid), solid.of).toBeGreaterThan(ground + 0.05);
      }
    }
  });

  it("matches every solid to a landmark's footprint, and leaves every street, square, game ground and door clear", () => {
    // The footprints: just inside each landmark's walls Milo is stopped, and a step out from them he is free.
    const { half, scaffold } = HOUSE_SIZE;
    for (const house of HOUSES) {
      for (const [across, out] of [[0, half - 0.1], [0, -(half - 0.1)], [half - 0.1, 0], [-(half - 0.1), 0], [(half + scaffold.outer) / 2, 0]]) {
        expect(stoppedAt(house, across, out), `${house.id} at ${across}, ${out}`).toBe(true);
      }
      expect(stoppedAt(house, (half + scaffold.outer) / 2, 0, scaffold.top - 0.1), `${house.id}: up the scaffolding`).toBe(true);
      for (const [across, out] of [[0, half + ROOM + 0.05], [-(half + ROOM + 0.05), 0], [scaffold.outer + ROOM + 0.05, 0], [0, -(half + ROOM + 0.05)]]) {
        expect(freeAt(house, across, out), `${house.id} at ${across}, ${out}`).toBe(true);
      }
    }
    const hut = CABIN_SIZE;
    for (const [across, out] of [[0, 0], [hut.halfLength - 0.1, 0], [-(hut.halfLength - 0.1), 0], [0, hut.halfWidth - 0.1], [0, -(hut.halfWidth - 0.1)]]) {
      expect(stoppedAt(HOME, across, out), `the hut at ${across}, ${out}`).toBe(true);
    }
    expect(freeAt(HOME, hut.door.across, hut.halfWidth + 2 * hut.step.halfDeep + ROOM + 0.05), "in front of the hut's door").toBe(true);
    for (const [across, out] of [[0, SHED_SIZE.halfDepth - 0.1], [SHED_SIZE.halfWidth - 0.1, 0], [-(SHED_SIZE.halfWidth - 0.1), 0], [0, -(SHED_SIZE.halfDepth - 0.1)]]) {
      expect(stoppedAt(DIGGER_SHED, across, out), `the shed at ${across}, ${out}`).toBe(true);
    }
    expect(freeAt(DIGGER_SHED, 0, SHED_SIZE.halfDepth + ROOM + 0.05), "in the shed's doorway").toBe(true);
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * Math.PI * 2;
      const at = (r: number) => from(LODGE, Math.cos(angle) * r, 0, Math.sin(angle) * r);
      expect(stops(at(LODGE_SIZE.solid - 0.1)[0], LODGE.y + MIDDLE, at(LODGE_SIZE.solid - 0.1)[2]), "inside the lodge").toBe(true);
      expect(free(at(LODGE_SIZE.radius + ROOM)[0], at(LODGE_SIZE.radius + ROOM)[2]), "by the lodge").toBe(true);
    }
    // Bea's dam, wherever its top stands out of the ground: Milo is stopped under its top from its middle line out past its crest, but not past
    // where its mud meets the water, so he neither wades into its mud nor stands out over the water; and he stands on its top, not over it.
    const atWater = DAM_SIZE.crest + ((DAM_SIZE.spread - DAM_SIZE.crest) * DAM_SIZE.top) / (DAM_SIZE.top - DAM_SIZE.base);
    let along = 0;
    for (let across = -DAM_SIZE.half + 0.1; across <= DAM_SIZE.half - 0.1; across += 0.25) {
      const [x, , z] = from(DAM_PLACE, across, 0, 0);
      if (terrainHeight(x, z) > DAM_SIZE.top - 0.15) continue;
      along++;
      for (const out of [0, DAM_SIZE.crest - 0.02, -(DAM_SIZE.crest - 0.02)]) {
        expect(stoppedAt(DAM_PLACE, across, out, DAM_SIZE.top - 0.05), `the dam at ${across.toFixed(2)}, ${out}`).toBe(true);
      }
      expect(stoppedAt(DAM_PLACE, across, 0, DAM_SIZE.top + 0.05), `over the dam at ${across.toFixed(2)}`).toBe(false);
      for (const out of [atWater + 0.02, -(atWater + 0.02)]) {
        expect(stoppedAt(DAM_PLACE, across, out, DAM_SIZE.top - 0.05), `past the dam's mud at ${across.toFixed(2)}, ${out}`).toBe(false);
      }
    }
    expect(along, "the dam stands out of the ground along most of its length").toBeGreaterThan(20);
    for (const height of [1, CRANE.height / 2, CRANE.height - 0.2]) expect(stoppedAt(CRANE, 0, 0, height), `the crane's mast at ${height}`).toBe(true);
    expect(freeAt(CRANE, 0, CRANE.radius + ROOM)).toBe(true);
    for (const across of [0, -SCALE_FRAME.beamHalf, SCALE_FRAME.beamHalf]) expect(stoppedAt(SCALE, across, 0), `the weighbridge at ${across}`).toBe(true);
    for (const side of [-1, 1]) expect(stoppedAt(RAMP, side * RAMP_FRAME.across, -RAMP_RUN.foot / 2), "a post of the ramp").toBe(true);
    // The fountain's rim stops him all round; over it, he hops in and wades, and hops out again.
    for (let k = 0; k < 24; k++) {
      const angle = (k / 24) * Math.PI * 2;
      const rim = FOUNTAIN_SIZE.rim - FOUNTAIN_SIZE.wall / 2;
      expect(stops(FOUNTAIN.x + Math.cos(angle) * rim, FOUNTAIN.y + FOUNTAIN_SIZE.coping - 0.1, FOUNTAIN.z + Math.sin(angle) * rim), `the rim at ${k}`).toBe(true);
      expect(stops(FOUNTAIN.x + Math.cos(angle) * rim, FOUNTAIN.y + FOUNTAIN_SIZE.coping + 0.02, FOUNTAIN.z + Math.sin(angle) * rim), `over the rim at ${k}`).toBe(false);
      const water = (FOUNTAIN_SIZE.bowl + FOUNTAIN_SIZE.rim - FOUNTAIN_SIZE.wall) / 2;
      expect(stops(FOUNTAIN.x + Math.cos(angle) * water, FOUNTAIN.y + FOUNTAIN_SIZE.floor + MIDDLE, FOUNTAIN.z + Math.sin(angle) * water), `in the water at ${k}`).toBe(false);
      // He wades on the floor under the water, not on top of it; and if he hops up onto the bowl, he stands at its lip, not over it.
      const at = (r: number, up: number) => stops(FOUNTAIN.x + Math.cos(angle) * r, FOUNTAIN.y + up, FOUNTAIN.z + Math.sin(angle) * r);
      expect(at(water, FOUNTAIN_SIZE.floor - 0.05), `the floor at ${k}`).toBe(true);
      expect(at(water, FOUNTAIN_SIZE.floor + 0.05), `over the floor at ${k}`).toBe(false);
      expect(at(FOUNTAIN_SIZE.bowl - 0.1, FOUNTAIN_SIZE.lip - 0.05), `the bowl at ${k}`).toBe(true);
      expect(at(FOUNTAIN_SIZE.bowl - 0.1, FOUNTAIN_SIZE.lip + 0.05), `over the bowl at ${k}`).toBe(false);
    }
    expect((FOUNTAIN_SIZE.rim - FOUNTAIN_SIZE.wall - FOUNTAIN_SIZE.bowl) / 2).toBeGreaterThan(ROOM);
    expect(FOUNTAIN_SIZE.coping - FOUNTAIN_SIZE.floor).toBeLessThan(1);

    // Every street, along its middle and near both its edges.
    for (const street of STREETS) {
      for (let i = 0; i < street.length - 1; i++) {
        const a = street[i];
        const b = street[i + 1];
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        const along = { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
        for (let s = 0; s <= length; s += 0.5) {
          for (const w of [-(STREET.halfWidth - ROOM), 0, STREET.halfWidth - ROOM]) {
            const x = a.x + along.x * s - along.z * w;
            const z = a.z + along.z * s + along.x * w;
            expect(free(x, z), `the street at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
          }
        }
      }
    }
    // The square and every game's ground, but for the very thing that stands there and belongs there.
    expect(BELONGS.map(({ ground }) => ground)).toEqual([...PAVED]);
    for (const { ground, what } of BELONGS) {
      for (let x = ground.west + ROOM; x <= ground.east - ROOM; x += 1) {
        for (let z = ground.north + ROOM; z <= ground.south - ROOM; z += 1) {
          if (what.some((thing) => Math.hypot(x - thing.x, z - thing.z) < thing.radius + ROOM)) continue;
          expect(free(x, z), `the ground at ${x}, ${z}`).toBe(true);
        }
      }
    }
    // Each door to paint, and the porch that leads to it from its house.
    DOORS.forEach((door, i) => {
      expect(free(door.x, door.z), door.id).toBe(true);
      const house = HOUSES[i];
      for (let out = half + ROOM + 0.05; out <= Math.hypot(door.x - house.x, door.z - house.z); out += 0.25) expect(freeAt(house, 0, out), `${door.id}: up its porch`).toBe(true);
    });
  });

  it("stops Milo at the truck all round, and lets him stand on its boxes and on its cab", () => {
    const { half, back, front, bed, cab, roof } = TRUCK_SIZE;
    const boxes = bed + CRATE.high;
    // Inside it, at the height of his middle: along the bed, in the cab, and just inside each edge.
    for (const [across, out] of [[0, 0], [0, back + 0.1], [0, front - 0.1], [half - 0.1, 0], [-(half - 0.1), 0], [half - 0.1, back + 0.1], [-(half - 0.1), front - 0.1]]) {
      expect(stoppedAt(TRUCK, across, out), `the truck at ${across}, ${out}`).toBe(true);
    }
    // A step out from it he is free, on every side.
    for (const [across, out] of [[half + ROOM + 0.05, 0], [-(half + ROOM + 0.05), 0], [0, front + ROOM + 0.05], [0, back - ROOM - 0.05], [half + ROOM + 0.05, front + ROOM + 0.05]]) {
      expect(freeAt(TRUCK, across, out), `beside the truck at ${across}, ${out}`).toBe(true);
    }
    // Up on it, he stands on the rims of its boxes and on the roof of its cab, not over them and not down among them.
    for (const out of [back + 0.2, -0.5, cab - 0.2]) {
      expect(stoppedAt(TRUCK, 0, out, boxes - 0.03), `the boxes at ${out}`).toBe(true);
      expect(stoppedAt(TRUCK, 0, out, boxes + 0.03), `over the boxes at ${out}`).toBe(false);
    }
    for (const out of [cab + 0.2, front - 0.2]) {
      expect(stoppedAt(TRUCK, 0, out, roof - 0.03), `the cab at ${out}`).toBe(true);
      expect(stoppedAt(TRUCK, 0, out, roof + 0.03), `over the cab at ${out}`).toBe(false);
    }
    // He can jump that high.
    expect(roof).toBeLessThan((PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity) - 0.2);
  });

  it("lets Milo walk up the sand pile, never over the sand and never deep in it", () => {
    const pile = buildSandPile();
    /** The step Milo takes in his stride without jumping (the player's own step height). */
    const STRIDE = 0.4;
    /** What he stands on at a point of the pile: the top of the highest of its solids there, or the ground. */
    const standsOn = (x: number, z: number) => Math.max(SAND_PILE.y, ...solids.filter((solid) => solid.of === "sand-pile" && inside(solid, x, solid.y, z)).map(top));
    let walked = 0;
    for (let k = 0; k < 16; k++) {
      const angle = (k / 16) * Math.PI * 2 + 0.1;
      let before = SAND_PILE.y;
      let highest = SAND_PILE.y;
      // In from the edge of its round to its middle, a little way at a time.
      for (let out = SAND_PILE.radius; out >= 0; out -= 0.05) {
        const [dx, dz] = [Math.sin(angle) * out, Math.cos(angle) * out];
        const on = standsOn(SAND_PILE.x + dx, SAND_PILE.z + dz);
        const sand = SAND_PILE.y + Math.max(0, topAt(pile, dx, dz) ?? 0);
        const where = `at ${out.toFixed(2)} round ${k}`;
        // Never standing in the air over the sand, and never deeper in it than his ankles... or, on the lumpiest bit, his shins.
        expect(on - sand, `over the sand ${where}`).toBeLessThanOrEqual(0.06);
        expect(sand - on, `in the sand ${where}`).toBeLessThanOrEqual(0.3);
        // Each step up is one he takes in his stride, and he never steps down on the way to the top.
        expect(on - before, `the step up ${where}`).toBeLessThanOrEqual(STRIDE - 0.1);
        expect(on, `the way up ${where}`).toBeGreaterThanOrEqual(before - 1e-9);
        before = on;
        highest = Math.max(highest, on);
        walked++;
      }
      // He comes out on top of the heap, more than a metre up.
      expect(highest - SAND_PILE.y, `the top round ${k}`).toBeGreaterThan(1);
    }
    expect(walked).toBeGreaterThan(700);
    // At its foot he is on the ground: the pile's lip is too low to stop him.
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * Math.PI * 2;
      expect(free(SAND_PILE.x + Math.cos(angle) * (SAND_PILE.radius + ROOM), SAND_PILE.z + Math.sin(angle) * (SAND_PILE.radius + ROOM)), `round the pile at ${k}`).toBe(true);
    }
  });

  it("lets Milo walk over the pipes that lie in the square, stepping up onto each, and round their tap", () => {
    const { board } = TOWN_REST.piping;
    const ground = YARD_PIPES.y;
    const { half, high, pipe, reach } = PIPE_TILE;
    const crown = high + pipe;
    /** Which way each side of a tile is: north, east, south, west. */
    const OUT: Record<Side4, readonly [x: number, z: number]> = { 0: [0, -1], 1: [1, 0], 2: [0, 1], 3: [-1, 0] };
    const at = { x: 0, z: 0 };
    let arms = 0;
    board.tiles.forEach((tile, cell) => {
      tileSpot(board, cell, at);
      const what = `tile ${cell}`;
      // The slab is a floor under his feet, right out to its corners, where no pipe runs.
      for (const [across, out] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const [x, z] = [at.x + across * (half - 0.08), at.z + out * (half - 0.08)];
        expect(stops(x, ground + high - 0.02, z), `${what}: its slab`).toBe(true);
        expect(stops(x, ground + high + 0.02, z), `${what}: over its slab`).toBe(false);
      }
      // Every pipe is a ridge as high as its crown all along its arm, from the middle of the tile out to its edge.
      for (const side of openings(tile)) {
        arms++;
        const [dx, dz] = OUT[side];
        for (const along of [0.1, reach / 2, reach - 0.05]) {
          const [x, z] = [at.x + dx * along, at.z + dz * along];
          expect(stops(x, ground + crown - 0.02, z), `${what}: its pipe to side ${side} at ${along}`).toBe(true);
          expect(stops(x, ground + crown + 0.02, z), `${what}: over its pipe to side ${side} at ${along}`).toBe(false);
        }
        // The ridge is narrower than the pipe, so that he never stands in the air beside it.
        const [x, z] = [at.x + dx * (reach / 2) + dz * (pipe + 0.02), at.z + dz * (reach / 2) + dx * (pipe + 0.02)];
        expect(stops(x, ground + crown - 0.02, z), `${what}: beside its pipe to side ${side}`).toBe(false);
      }
    });
    expect(arms).toBeGreaterThanOrEqual(board.path.length * 2);
    // Nothing of the pipes on the ground is more than a step he takes in his stride (0.4 m: see Player), with room to spare.
    const pipes = solids.filter((solid) => solid.of === "pipes");
    const low = pipes.filter((solid) => solid.shape === "block");
    expect(low.length).toBe(arms + 2);
    for (const solid of low) expect(top(solid) - ground).toBeLessThanOrEqual(crown + 1e-9);
    expect(crown).toBeLessThan(0.3);
    // The outlet's short pipe, off the east edge, is a ridge like the others.
    tileSpot(board, board.to.cell, at);
    const mouth = at.x + PIPE_YARD.cell / 2 + OUTLET.bend / 2;
    expect(stops(mouth, ground + crown - 0.02, at.z), "the outlet").toBe(true);
    expect(stops(mouth, ground + crown + 0.02, at.z), "over the outlet").toBe(false);
    // The tap is the one thing that stands in his way: a post as thick as its wheel, up to the wheel's top, and nothing over it.
    tileSpot(board, board.from.cell, at);
    const post = at.x - PIPE_YARD.cell / 2 + TAP.stand;
    const taps = pipes.filter((solid) => solid.shape === "drum");
    expect(taps).toHaveLength(1);
    expect([taps[0].x, taps[0].z]).toEqual([post, at.z]);
    expect(stops(post, ground + TAP.high, at.z), "the tap").toBe(true);
    expect(stops(post + TAP.wheel - 0.01, ground + MIDDLE, at.z), "the tap's wheel").toBe(true);
    expect(stops(post, ground + TAP.high + 0.25, at.z), "over the tap").toBe(false);
    expect(free(post - TAP.wheel - ROOM - 0.02, at.z), "beside the tap").toBe(true);
    // And all of it keeps inside the trench the pipes lie in.
    for (const solid of pipes) for (const p of patch(solid)) expect(Math.abs(p.x - PIPE_YARD.x) <= PIPE_YARD.ground.east && p.z >= PIPE_YARD.ground.north && p.z <= PIPE_YARD.ground.south).toBe(true);
  });

  it("leaves free every other place a child must be able to stand", () => {
    const places: { x: number; z: number; what: string }[] = [
      { ...SPAWN, what: "where Milo starts" },
      ...STARS.map((star) => ({ ...star, what: star.id })),
      ...GEMS.map((gem) => ({ ...gem, what: gem.id })),
      ...KITS.map((kit) => ({ ...kit, what: kit.id })),
      ...NPCS.map((npc) => ({ ...npc, what: npc.id })),
      ...CHIMES.map((chime, i) => ({ ...chime, what: `chime ${i}` })),
      ...KIT_PLACES.map((spot, i) => ({ ...spot, what: `kit's bed ${i}` })),
      { ...KIT_NEST, what: "the kits' nest" },
      { ...MUSIC_BOX, what: "the music box" },
      { ...SIGNPOST, what: "the signpost" },
      { ...BALLOON, what: "the balloon" },
      ...Object.entries(CONTROL_SPOTS).map(([game, spot]) => ({ ...spot, what: `the controls for ${game}` })),
    ];
    for (const { x, z, what } of places) expect(free(x, z), what).toBe(true);
  });

  it("stops Milo at every bollard and at every step along both fences, and lets him walk out between the bollards", () => {
    for (const run of ROAD_FENCES) {
      const length = Math.hypot(run.bx - run.ax, run.bz - run.az);
      for (let s = 0; s <= length; s += 0.25) {
        const x = run.ax + ((run.bx - run.ax) * s) / length;
        const z = run.az + ((run.bz - run.az) * s) / length;
        expect(stops(x, terrainHeight(x, z) + MIDDLE, z), `the fence at ${x}, ${z.toFixed(2)}`).toBe(true);
      }
    }
    const row = [...ROAD_BOLLARDS].sort((a, b) => a.x - b.x);
    for (const bollard of row) expect(stops(bollard.x, terrainHeight(bollard.x, bollard.z) + MIDDLE, bollard.z)).toBe(true);
    for (let i = 0; i < row.length - 1; i++) expect(free((row[i].x + row[i + 1].x) / 2, row[i].z), `between bollards ${i} and ${i + 1}`).toBe(true);
  });

  it("lets Milo climb every brick step without passing through anything", () => {
    for (const step of STEPS) {
      // Nothing over the step, from its foot to as high as his head gets in a jump from its top.
      for (let up = 0; up <= step.height + HEAD; up += 0.25) {
        for (let k = 0; k <= 8; k++) {
          const angle = (k / 8) * Math.PI * 2;
          const r = k === 8 ? 0 : step.radius;
          expect(stops(step.x + Math.cos(angle) * r, step.y + up, step.z + Math.sin(angle) * r), `${step.id} at ${up}`).toBe(false);
        }
      }
    }
    // The way up, from the street, onto the lowest stack and from each stack to the next.
    const first = STEPS[0];
    const line = STEPS.map((step) => step.z);
    const start = first.z + Math.sign(first.z - line[line.length - 1]) * (first.radius + 2);
    for (let z = start; Math.sign(z - line[line.length - 1]) === Math.sign(start - line[line.length - 1]); z -= Math.sign(start - line[line.length - 1]) * 0.25) {
      const under = Math.max(terrainHeight(first.x, z), ...STEPS.filter((step) => Math.abs(step.z - z) <= step.radius).map((step) => step.y + step.height));
      for (const side of [-ROOM, 0, ROOM]) expect(stops(first.x + side, under + MIDDLE, z), `on the way up at ${z}`).toBe(false);
    }
  });

  it("keeps Milo out of the deep stream but lets him over both bridges, judging by what he stands on rather than the ground alone", () => {
    const town = getWorld("town");
    const cross = (heightAt: (x: number, z: number) => number, bridge: (typeof BRIDGES)[number]) => {
      let x = bridge.x;
      let z = bridge.z + bridge.length / 2 + 1;
      const goal = bridge.z - bridge.length / 2 - 1;
      for (let i = 0; i < 4000 && z > goal; i++) {
        const move = keepOnLand(x, z, 0, -0.05, heightAt, town.config.deepWaterLimit);
        if (move.dz === 0) break;
        x += move.dx;
        z += move.dz;
      }
      return z <= goal;
    };
    for (const bridge of BRIDGES) {
      expect(cross(town.supportHeight, bridge), `${bridge.id}, by what he stands on`).toBe(true);
      // By the ground alone, the deep water under the bridge would stop him halfway over.
      expect(cross(town.groundHeight, bridge), `${bridge.id}, by the ground alone`).toBe(false);
    }
  });
});

describe("what stops Milo among the town's scattered things", () => {
  const { trees, bushes, cones, pallets, bricks, pipes } = getScenery();
  const named = (name: string) => scenery.find((solid) => solid.of === name);
  /** How far a model reaches either way along its length and across it, and how high it is. */
  const sizeOf = (model: THREE.BufferGeometry) => {
    const box = bounds(corners(model));
    return { long: Math.max(-box.min.x, box.max.x), wide: Math.max(-box.min.z, box.max.z), high: box.max.y - box.min.y };
  };

  it("stands a post in every tree, as thick as its trunk and as tall as the tree is drawn", () => {
    trees.forEach((tree, i) => {
      const post = named(`tree-${i}`);
      expect(post?.shape).toBe("drum");
      if (post?.shape !== "drum") return;
      expect(Math.hypot(post.x - tree.x, post.z - tree.z)).toBeLessThan(1e-9);
      expect(post.radius).toBeCloseTo(TREE_SIZE[tree.kind].trunk * tree.scale, 6);
      expect(top(post)).toBeCloseTo(tree.y + TREE_SIZE[tree.kind].height * tree.scale, 6);
    });
  });

  it("makes every cone, stack of pallets, stack of bricks and stack of pipes solid, each as big as it is drawn and turned its way", () => {
    const cone = sizeOf(buildCone());
    cones.forEach((thing, i) => {
      const post = named(`cone-${i}`);
      expect(post?.shape).toBe("drum");
      if (post?.shape !== "drum") return;
      expect(post.radius).toBeCloseTo(cone.long * thing.scale, 2);
      expect(top(post)).toBeCloseTo(thing.y + cone.high * thing.scale, 2);
    });
    /** A block as long, as wide and as high as the model drawn there, turned the way the thing lies. */
    const matches = (name: string, thing: { x: number; y: number; z: number; yaw: number; scale: number }, size: { long: number; wide: number }, high: number) => {
      const solid = named(name);
      expect(solid?.shape, name).toBe("block");
      if (solid?.shape !== "block") return;
      expect(Math.hypot(solid.x - thing.x, solid.z - thing.z), name).toBeLessThan(1e-9);
      expect(solid.yaw, name).toBe(thing.yaw);
      expect(solid.halfWide, name).toBeCloseTo(size.long * thing.scale, 1);
      expect(solid.halfDeep, name).toBeCloseTo(size.wide * thing.scale, 1);
      expect(top(solid), name).toBeCloseTo(thing.y + high * thing.scale, 1);
    };
    const pallet = sizeOf(buildPallet());
    const brick = sizeOf(buildBrickStack());
    const pipe = sizeOf(buildPipeStack());
    pallets.forEach((thing, i) => matches(`pallet-${i}`, thing, pallet, thing.layers * PALLET_HEIGHT));
    bricks.forEach((thing, i) => matches(`bricks-${i}`, thing, brick, brick.high));
    pipes.forEach((thing, i) => matches(`pipes-${i}`, thing, pipe, pipe.high));
  });

  it("leaves the bushes soft, to brush through, and makes nothing else of the scenery solid", () => {
    expect(scenery.length).toBe(trees.length + cones.length + pallets.length + bricks.length + pipes.length);
    for (const bush of bushes) expect(scenery.some((solid) => solid.x === bush.x && solid.z === bush.z)).toBe(false);
  });
});

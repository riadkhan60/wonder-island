import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { bridgeDeckHeight, BRIDGE_RAIL_INSET } from "@/game/world/props";
import { BRIDGES, CRANE, CUSHIONS, DIGGER_SHED, DOORS, FOUNTAIN, HOME, HOUSES, KIT_NEST, LODGE, RAMP, ROAD_BOLLARDS, ROAD_FENCES, SCALE, STEPS } from "@/game/world/town/layout";
import { HOUSE_RADIUS, SPAWN, STREAM } from "@/game/world/town/sites";
import { terrainHeight } from "@/game/world/town/terrain";
import { FENCE_REACH } from "@/game/world/clearance";
import { bounds, corners, facesOf, out, paintedBetween, paintedIn, reach, ready, standingAt, triangles } from "@/test/models";
import { topAt } from "../../lib/geometry";
import {
  BOLLARD_SIZE,
  buildBollards,
  buildBrickStep,
  buildCabin,
  buildCushion,
  buildDam,
  buildFences,
  buildFountain,
  buildHouse,
  buildHouses,
  buildLandmarks,
  buildLodge,
  buildRoadBridge,
  buildShed,
  CABIN_SIZE,
  DAM_PLACE,
  DAM_SIZE,
  FENCE_SIZE,
  FOOTBRIDGE_COLOURS,
  FOUNTAIN_SIZE,
  HOUSE_SIZE,
  LODGE_SIZE,
  SHED_SIZE,
  WALL_BRICK,
} from "./landmarks";
import { BARRIER, BASIN, BRICKS, BRICKWORK, CABIN, DECK, PADDING, SCAFFOLD, SHED, SITE, STICKS, TIMBER } from "./palette";
import { buildCraneMast, buildRampFrame, buildRampRun, buildScaleFrame, buildTrenchEdge } from "./works";

type Place = { x: number; y: number; z: number; yaw: number };

/** Every corner of a model once it stands at its place in the world. */
const standing = (model: THREE.BufferGeometry, place: Place) => corners(model).map(standingAt(place));
const middleOf = (points: readonly THREE.Vector3[]) => points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
/** How far a point of the world is above the ground under it. */
const aboveGround = (point: THREE.Vector3) => point.y - terrainHeight(point.x, point.z);
/** The way from one spot to another on the ground, as a unit arrow. */
const towards = (from: { x: number; z: number }, to: { x: number; z: number }) => new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
/** Where a house's door to paint stands, in front of the middle of the house. */
const DOOR_OUT = Math.hypot(DOORS[0].x - HOUSES[0].x, DOORS[0].z - HOUSES[0].z);

/** Every landmark that stands at a place of its own, and what it may cost to draw. */
const PLACED: { name: string; build: () => THREE.BufferGeometry; budget: number; places: readonly Place[] }[] = [
  { name: "a house", build: buildHouse, budget: 1150, places: HOUSES },
  { name: "the site hut", build: buildCabin, budget: 700, places: [HOME] },
  { name: "the digger's shed", build: buildShed, budget: 700, places: [DIGGER_SHED] },
  { name: "Bea's lodge", build: buildLodge, budget: 700, places: [LODGE] },
  { name: "the fountain", build: buildFountain, budget: 800, places: [FOUNTAIN] },
  { name: "the crane's mast", build: buildCraneMast, budget: 900, places: [CRANE] },
  { name: "the weighbridge's frame", build: buildScaleFrame, budget: 400, places: [SCALE] },
  { name: "the ramp's frame", build: buildRampFrame, budget: 500, places: [RAMP] },
  ...STEPS.map((step) => ({ name: step.id, build: () => buildBrickStep(step), budget: 400, places: [{ ...step, yaw: 0 }] })),
  ...CUSHIONS.map((cushion) => ({ name: cushion.id, build: () => buildCushion(cushion), budget: 500, places: [{ ...cushion, yaw: 0 }] })),
];

/** The landmarks built just where they stand in the world. */
const IN_PLACE: { name: string; build: () => THREE.BufferGeometry; budget: number }[] = [
  { name: "the road's fences", build: buildFences, budget: 1800 },
  { name: "the bollards", build: buildBollards, budget: 300 },
  { name: "the edge of the pipe yard", build: buildTrenchEdge, budget: 200 },
  { name: "the ramp's run", build: buildRampRun, budget: 200 },
];

describe("the landmarks of Builder's Town", () => {
  it("builds every landmark under its triangle budget", () => {
    for (const { name, build, budget } of [...PLACED, ...IN_PLACE]) {
      const model = build();
      ready(model);
      expect(triangles(model), name).toBeLessThan(budget);
    }
    const dam = buildDam();
    ready(dam);
    expect(triangles(dam), "Bea's dam").toBeLessThan(400);
    const road = buildRoadBridge(BRIDGES[1]);
    ready(road);
    expect(triangles(road), "the road bridge").toBeLessThan(900);
  });

  it("stands every landmark on the ground: touching it, and sunk into it no deeper than its foot", () => {
    for (const { name, build, places } of PLACED) {
      const model = build();
      for (const place of places) {
        const heights = standing(model, place).map(aboveGround);
        expect(Math.min(...heights), `${name} at ${place.x}, ${place.z}`).toBeLessThan(0.02);
        expect(Math.min(...heights), `${name} at ${place.x}, ${place.z}`).toBeGreaterThan(-0.5);
      }
    }
    for (const { name, build } of IN_PLACE) {
      const heights = corners(build()).map(aboveGround);
      expect(Math.min(...heights), name).toBeLessThan(0.02);
      expect(Math.min(...heights), name).toBeGreaterThan(-0.5);
    }
  });

  it("builds all the still landmarks as one model, each where it stands, so they cost one draw call", () => {
    const all = buildLandmarks();
    ready(all);
    const parts =
      triangles(buildHouses()) +
      triangles(buildCabin()) +
      triangles(buildShed()) +
      triangles(buildLodge()) +
      triangles(buildDam()) +
      triangles(buildFountain()) +
      triangles(buildCraneMast()) +
      triangles(buildScaleFrame()) +
      triangles(buildRampFrame()) +
      IN_PLACE.reduce((sum, { build }) => sum + triangles(build()), 0);
    expect(triangles(all)).toBe(parts);
    // The hut's yellow door is drawn at the hut, and the lodge's doorway at the lodge, each turned the way its landmark looks.
    // (Safety yellow is on the crane, the fences and the shed's doorway too, so each corner of the door is looked for where it stands.)
    const yellow = paintedIn(all, CABIN.door);
    for (const corner of paintedIn(buildCabin(), CABIN.door).map(standingAt(HOME))) {
      expect(yellow.some((p) => p.distanceTo(corner) < 1e-3), "the hut's door").toBe(true);
    }
    const dark = paintedIn(all, STICKS.door);
    for (const corner of paintedIn(buildLodge(), STICKS.door).map(standingAt(LODGE))) {
      expect(dark.some((p) => p.distanceTo(corner) < 1e-3), "the lodge's doorway").toBe(true);
    }
  });
});

describe("the half-built houses", () => {
  const house = buildHouse();
  const { half, wall, door, front, back, porch, scaffold } = HOUSE_SIZE;

  it("keeps each house inside the round of ground the map gives it, porch and all but for the porch's boards out to its door", () => {
    const boards = new Set(paintedIn(house, BRICKWORK.porch).map((p) => `${p.x},${p.y},${p.z}`));
    const rest = corners(house).filter((p) => !boards.has(`${p.x},${p.y},${p.z}`));
    expect(reach(rest)).toBeLessThanOrEqual(HOUSE_RADIUS);
    expect(HOUSES.every((h) => h.radius === HOUSE_RADIUS)).toBe(true);
  });

  it("builds its brick walls higher at the front than at the back, as a house half-built", () => {
    const bricks = paintedBetween(house, BRICKS[2], SITE.brick);
    expect(bricks.length).toBeGreaterThan(0);
    const frontWall = bricks.filter((p) => p.z > half - wall - 0.01);
    const backWall = bricks.filter((p) => p.z < -(half - wall) + 0.01);
    expect(Math.max(...frontWall.map((p) => p.y))).toBeCloseTo(front, 2);
    expect(Math.max(...backWall.map((p) => p.y))).toBeLessThanOrEqual(back + 0.01);
    expect(back).toBeLessThan(front - 0.3);
    // No brick reaches out past the walls.
    for (const p of bricks) expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeLessThanOrEqual(half + 0.01);
  });

  it("shows bricks in every wall, each a brick's size, on the wall and clear of the holes, so that brick is what it is seen to be of", () => {
    const bricks = facesOf(house).filter((face) => face.is(BRICKWORK.pale) || (face.is(BRICKS[0]) && face.corners.some((p) => Math.max(Math.abs(p.x), Math.abs(p.z)) > half)));
    for (const [side, looks] of [["front", [0, 1]], ["back", [0, -1]], ["right", [1, 0]], ["left", [-1, 0]]] as const) {
      const here = bricks.filter((face) => face.looks.x * looks[0] + face.looks.z * looks[1] > 0.99);
      // Two triangles to a brick.
      expect(here.length / 2, side).toBeGreaterThan(17);
      for (const { corners: at } of here) {
        for (const p of at) {
          const [out, along] = looks[0] ? [p.x * looks[0], p.z] : [p.z * looks[1], p.x];
          expect(out).toBeCloseTo(half + WALL_BRICK.proud, 4);
          expect(Math.abs(along)).toBeLessThan(half);
          expect(p.y).toBeLessThan(front);
          if (side === "front") expect(Math.abs(along) > door.half + 0.15 || p.y > door.height).toBe(true);
        }
      }
    }
    // Both the lighter and the darker red are among them.
    expect(bricks.some((face) => face.is(BRICKWORK.pale)) && bricks.some((face) => face.is(BRICKS[0]))).toBe(true);
  });

  it("leaves a dark door hole in the middle of the front wall, wide and tall enough for a door, boarded across", () => {
    const hole = paintedIn(house, BRICKWORK.hole).filter((p) => p.z > 0);
    const box = bounds(hole);
    expect(box.max.x - box.min.x).toBeGreaterThanOrEqual(2 * door.half - 0.02);
    expect(Math.max(Math.abs(box.max.x), Math.abs(box.min.x))).toBeLessThanOrEqual(door.half + 0.01);
    expect(box.max.y - box.min.y).toBeGreaterThanOrEqual(door.height - 0.2);
    expect(box.min.z).toBeGreaterThan(half - wall - 0.05);
    // Boards across it, in front of the dark hole.
    const boards = paintedIn(house, BRICKWORK.board).filter((p) => Math.abs(p.x) <= door.half + 0.15 && p.y < door.height);
    expect(boards.length).toBeGreaterThan(0);
    expect(Math.max(...boards.map((p) => p.z))).toBeGreaterThan(box.max.z);
  });

  it("lays a low porch from the door hole out past where the door to paint stands, wide enough to walk up", () => {
    const boards = paintedIn(house, BRICKWORK.porch);
    const box = bounds(boards);
    expect(box.max.y).toBeLessThanOrEqual(porch.height + 0.005);
    expect(box.min.z).toBeLessThanOrEqual(half + 0.05);
    expect(box.max.z).toBeGreaterThanOrEqual(DOOR_OUT + 0.5);
    expect(box.max.x).toBeGreaterThanOrEqual(porch.half - 0.01);
    expect(box.min.x).toBeLessThanOrEqual(-porch.half + 0.01);
    expect(porch.half).toBeGreaterThanOrEqual(0.7);
  });

  it("puts scaffolding up one side of each house, with planks at two heights, clear of the porch", () => {
    const poles = paintedIn(house, SCAFFOLD.pole);
    const planks = paintedIn(house, SCAFFOLD.plank);
    expect(poles.length).toBeGreaterThan(0);
    for (const p of [...poles, ...planks]) expect(p.x, "on the side").toBeGreaterThanOrEqual(half);
    expect(Math.max(...poles.map((p) => p.y))).toBeCloseTo(scaffold.top, 2);
    for (const deck of scaffold.decks) expect(planks.some((p) => Math.abs(p.y - deck) < 0.03), `a plank at ${deck}`).toBe(true);
    for (const p of [...poles, ...planks]) {
      expect(p.x).toBeLessThanOrEqual(scaffold.outer + 0.01);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(scaffold.half + 0.01);
    }
  });

  it("builds all six as one model, each on its plot and turned the way its door looks", () => {
    const all = buildHouses();
    expect(triangles(all)).toBe(HOUSES.length * triangles(house));
    const holes = paintedIn(all, BRICKWORK.hole);
    for (const plot of HOUSES) {
      const doorway = standingAt(plot)(new THREE.Vector3(0, door.height / 2, half));
      expect(
        holes.some((p) => p.distanceTo(doorway) < 0.8),
        plot.id,
      ).toBe(true);
      // In the house's own frame, every dark hole in its front half is the door hole, as tall as a door: a window is not.
      // (Turned the wrong way, a house would show its back window where its door should be.)
      const front = holes
        .filter((p) => Math.hypot(p.x - plot.x, p.z - plot.z) <= HOUSE_RADIUS)
        .map((p) => {
          const dx = p.x - plot.x;
          const dz = p.z - plot.z;
          return { y: p.y - plot.y, z: dx * Math.sin(plot.yaw) + dz * Math.cos(plot.yaw) };
        })
        .filter((p) => p.z > 0);
      expect(front.length, plot.id).toBeGreaterThan(0);
      expect(Math.max(...front.map((p) => p.y)) - Math.min(...front.map((p) => p.y)), plot.id).toBeGreaterThanOrEqual(door.height - 0.2);
      // The door to paint stands straight out from the door hole.
      const spot = DOORS[HOUSES.indexOf(plot)];
      expect(towards(plot, spot).dot(towards(plot, doorway))).toBeGreaterThan(0.999);
    }
  });
});

describe("the site hut, the digger's shed and Bea's lodge", () => {
  it("keeps the site hut inside its round, its yellow door towards where Milo starts, with a step up to it", () => {
    const hut = buildCabin();
    expect(reach(corners(hut))).toBeLessThanOrEqual(HOME.radius);
    const door = paintedIn(hut, CABIN.door);
    expect(door.length).toBeGreaterThan(0);
    // On the front of the hut, the side that looks out.
    expect(Math.min(...door.map((p) => p.z))).toBeGreaterThan(CABIN_SIZE.halfWidth - 0.05);
    const look = towards(HOME, standingAt(HOME)(middleOf(door)));
    expect(look.dot(towards(HOME, SPAWN))).toBeGreaterThan(0.5);
    // The door's foot is a little step up from the step in front of it, and that step a little step up from the ground.
    expect(Math.min(...door.map((p) => p.y))).toBeCloseTo(CABIN_SIZE.sleepers, 2);
    expect(CABIN_SIZE.step.height).toBeLessThan(0.3);
    expect(CABIN_SIZE.sleepers - CABIN_SIZE.step.height).toBeLessThan(0.3);
    expect(Math.max(...door.map((p) => p.y))).toBeGreaterThanOrEqual(CABIN_SIZE.door.height);
    // Windows to look in by.
    expect(paintedIn(hut, CABIN.window).length).toBeGreaterThan(0);
  });

  it("opens the digger's shed onto its bay, its doorway wide and tall enough for the digger, with a room behind it under a rolled-up shutter", () => {
    const shed = buildShed();
    expect(reach(corners(shed))).toBeLessThanOrEqual(DIGGER_SHED.radius);
    const inside = paintedIn(shed, SHED.inside).filter((p) => Math.abs(p.x) <= SHED_SIZE.door.half + 0.01 && p.y <= SHED_SIZE.door.height + 0.01);
    const box = bounds(inside);
    expect(box.max.x - box.min.x).toBeGreaterThanOrEqual(2 * SHED_SIZE.door.half - 0.05);
    expect(box.max.y).toBeGreaterThanOrEqual(SHED_SIZE.door.height - 0.05);
    expect(SHED_SIZE.door.half).toBeGreaterThanOrEqual(1.6);
    expect(SHED_SIZE.door.height).toBeGreaterThanOrEqual(2.6);
    // The doorway is in the front of the shed, which looks out over the bay where the digger waits.
    expect(box.max.z).toBeGreaterThan(SHED_SIZE.halfDepth - 0.1);
    // It is a room and not a black hole: it goes back a long way, and there is something in it, clear of the walls.
    expect(box.max.z - box.min.z).toBeGreaterThan(3);
    for (const thing of [SHED.shelf, SHED.bucket]) {
      const there = paintedIn(shed, thing).filter((p) => p.y < SHED_SIZE.door.height && Math.abs(p.x) < SHED_SIZE.door.half && p.z < SHED_SIZE.halfDepth - 0.1);
      expect(there.length, thing).toBeGreaterThan(0);
    }
    // The shutter is rolled up over the doorway.
    const shutter = paintedIn(shed, SHED.shutter);
    expect(Math.min(...shutter.map((p) => p.y))).toBeGreaterThanOrEqual(SHED_SIZE.door.height - 0.05);
    // An orange roof up to its ridge.
    const roof = paintedIn(shed, SHED.roof);
    expect(Math.max(...roof.map((p) => p.y))).toBeCloseTo(SHED_SIZE.ridge, 1);
  });

  it("heaps Bea's lodge of mud and sticks inside its round, too tall to climb, its doorway towards the kits' nest", () => {
    const lodge = buildLodge();
    const all = corners(lodge);
    expect(reach(all)).toBeLessThanOrEqual(LODGE.radius);
    expect(bounds(all).max.y).toBeGreaterThanOrEqual(LODGE_SIZE.height);
    expect(paintedIn(lodge, STICKS.light, STICKS.dark).length).toBeGreaterThan(0);
    const door = paintedIn(lodge, STICKS.door);
    expect(door.length).toBeGreaterThan(0);
    const look = towards(LODGE, standingAt(LODGE)(middleOf(door)));
    expect(look.dot(towards(LODGE, KIT_NEST))).toBeGreaterThan(0.95);
  });

  it("lays Bea's dam right across the stream below her pond: its foot under the bed, its top out of the water, its ends in the banks", () => {
    const dam = buildDam();
    const all = standing(dam, DAM_PLACE);
    expect(Math.min(...all.map((p) => p.y))).toBeLessThan(STREAM.bed);
    expect(Math.max(...all.map((p) => p.y))).toBeGreaterThan(0.15);
    expect(Math.max(...all.map((p) => p.y))).toBeLessThan(0.8);
    // Across the stream, from bank to bank: its two ends are on ground above the water.
    const across = new THREE.Vector3(Math.cos(DAM_PLACE.yaw), 0, -Math.sin(DAM_PLACE.yaw));
    const along = (p: THREE.Vector3) => new THREE.Vector3(p.x - DAM_PLACE.x, 0, p.z - DAM_PLACE.z).dot(across);
    for (const end of [-1, 1]) {
      const tip = end * DAM_SIZE.half;
      const bank = terrainHeight(DAM_PLACE.x + across.x * tip, DAM_PLACE.z + across.z * tip);
      expect(bank, `the end at ${tip}`).toBeGreaterThan(0.1);
      // And no further into them than its top is still to be seen.
      expect(bank, `the end at ${tip}`).toBeLessThan(DAM_SIZE.top - 0.05);
    }
    expect(Math.max(...all.map(along))).toBeCloseTo(DAM_SIZE.half, 1);
    expect(Math.min(...all.map(along))).toBeCloseTo(-DAM_SIZE.half, 1);
    // Its mud reaches its crest either side of its middle line at its top, and spreads wider at its foot, as the solid that stops Milo takes it.
    const mud = paintedIn(dam, STICKS.mud);
    const reachAt = (y: number) => Math.max(...mud.filter((p) => Math.abs(p.y - y) < 0.01).map((p) => Math.abs(p.z)));
    expect(reachAt(DAM_SIZE.top)).toBeCloseTo(DAM_SIZE.crest, 2);
    expect(reachAt(DAM_SIZE.base)).toBeCloseTo(DAM_SIZE.spread, 2);
    expect(DAM_SIZE.spread).toBeGreaterThan(DAM_SIZE.crest);
    // Below the pond, where the stream leaves it.
    expect(Math.hypot(DAM_PLACE.x - STREAM.points[0].x, DAM_PLACE.z - STREAM.points[0].z)).toBeLessThan(6);
  });
});

describe("the fountain, the brick steps and the cushion", () => {
  it("walls the fountain in brick under a coping, round still water below the coping, with a column and bowl in its middle", () => {
    const fountain = buildFountain();
    expect(reach(corners(fountain))).toBeLessThanOrEqual(FOUNTAIN.radius);
    const coping = paintedIn(fountain, BASIN.coping);
    expect(Math.max(...coping.map((p) => p.y))).toBeCloseTo(FOUNTAIN_SIZE.coping, 2);
    expect(paintedBetween(fountain, BASIN.foot, BASIN.wall).length).toBeGreaterThan(0);
    const water = paintedIn(fountain, BASIN.water);
    for (const p of water) {
      expect(p.y).toBeCloseTo(FOUNTAIN_SIZE.water, 2);
      expect(out(p)).toBeLessThanOrEqual(FOUNTAIN_SIZE.rim - FOUNTAIN_SIZE.wall + 0.01);
    }
    expect(FOUNTAIN_SIZE.water).toBeLessThan(FOUNTAIN_SIZE.coping - 0.08);
    // The bowl's lip, all round, at the height Milo stands on it (see the solids).
    const lip = paintedIn(fountain, BASIN.column).filter((p) => out(p) > FOUNTAIN_SIZE.bowl - 0.15);
    expect(Math.max(...lip.map((p) => p.y))).toBeCloseTo(FOUNTAIN_SIZE.lip, 2);
    expect(Math.min(...lip.map((p) => out(p)))).toBeLessThan(FOUNTAIN_SIZE.bowl - 0.05);
    expect(Math.max(...lip.map((p) => out(p)))).toBeCloseTo(FOUNTAIN_SIZE.bowl, 2);
    expect(bounds(corners(fountain)).max.y).toBeCloseTo(FOUNTAIN_SIZE.top, 1);
  });

  it("stacks each brick step on a pallet, its flat top at exactly its height, inside its round", () => {
    for (const step of STEPS) {
      const stack = buildBrickStep(step);
      const all = corners(stack);
      expect(bounds(all).max.y, step.id).toBeCloseTo(step.height, 3);
      expect(bounds(all).min.y, step.id).toBeCloseTo(0, 3);
      expect(reach(all), step.id).toBeLessThanOrEqual(step.radius);
      expect(topAt(stack, 0, 0), step.id).toBeCloseTo(step.height, 3);
      expect(topAt(stack, 0.4, -0.4), step.id).toBeCloseTo(step.height, 3);
      expect(paintedBetween(stack, BRICKS[2], BRICKS[0]).length, step.id).toBeGreaterThan(0);
      expect(paintedIn(stack, TIMBER.light, TIMBER.dark).length, step.id).toBeGreaterThan(0);
    }
  });

  it("gives the cushion a pale top at the height it bounces from, over an orange side, inside its round", () => {
    for (const spec of CUSHIONS) {
      const cushion = buildCushion(spec);
      expect(reach(corners(cushion))).toBeLessThanOrEqual(spec.capRadius + 0.02);
      const top = paintedIn(cushion, PADDING.top);
      expect(Math.max(...top.map((p) => p.y))).toBeCloseTo(spec.capHeight, 2);
      expect(paintedIn(cushion, PADDING.side).length).toBeGreaterThan(0);
      expect(topAt(cushion, 0, 0)).toBeCloseTo(spec.capHeight, 2);
    }
  });
});

describe("the fences, the bollards and the bridges", () => {
  it("fences both sides of the new road with posts all along each run and two rails between them, no wider than the fence's round", () => {
    const fences = buildFences();
    const posts = paintedIn(fences, BARRIER.post);
    const rails = paintedIn(fences, BARRIER.rail, BARRIER.band);
    for (const run of ROAD_FENCES) {
      const length = Math.hypot(run.bx - run.ax, run.bz - run.az);
      for (let s = 0; s <= length; s += FENCE_SIZE.span) {
        const x = run.ax + ((run.bx - run.ax) * s) / length;
        const z = run.az + ((run.bz - run.az) * s) / length;
        expect(posts.some((p) => Math.hypot(p.x - x, p.z - z) < 0.2), `a post at ${x}, ${z}`).toBe(true);
      }
      for (const lift of FENCE_SIZE.rails) {
        const z = (run.az + run.bz) / 2;
        expect(rails.some((p) => Math.abs(p.x - run.ax) < 0.2 && Math.abs(p.z - z) < FENCE_SIZE.span && Math.abs(p.y - terrainHeight(run.ax, z) - lift) < 0.1), `a rail at ${lift}`).toBe(true);
      }
    }
    // Everything of the fences is on one of the runs.
    for (const p of corners(fences)) {
      const near = ROAD_FENCES.some((run) => Math.abs(p.x - run.ax) <= FENCE_REACH && p.z <= Math.max(run.az, run.bz) + FENCE_REACH && p.z >= Math.min(run.az, run.bz) - FENCE_REACH);
      expect(near, `${p.x}, ${p.z}`).toBe(true);
    }
    expect(bounds(posts).max.y - terrainHeight(ROAD_FENCES[0].ax, ROAD_FENCES[0].az)).toBeCloseTo(FENCE_SIZE.height, 1);
  });

  it("stands a yellow bollard with a dark band on each of its spots across the end of the road, each inside its round", () => {
    const bollards = buildBollards();
    const all = corners(bollards);
    for (const spot of ROAD_BOLLARDS) {
      const mine = all.filter((p) => Math.hypot(p.x - spot.x, p.z - spot.z) <= spot.radius + 0.01);
      expect(mine.length, `${spot.x}`).toBeGreaterThan(0);
      expect(Math.max(...mine.map((p) => p.y)) - terrainHeight(spot.x, spot.z)).toBeCloseTo(BOLLARD_SIZE.height, 1);
    }
    for (const p of all) expect(ROAD_BOLLARDS.some((spot) => Math.hypot(p.x - spot.x, p.z - spot.z) <= spot.radius + 0.01)).toBe(true);
    expect(paintedIn(bollards, BARRIER.post).length).toBeGreaterThan(0);
    expect(paintedIn(bollards, BARRIER.foot).length).toBeGreaterThan(0);
  });

  it("decks the road bridge at the height Milo walks at, over the whole stream, with railings where his rails stop him", () => {
    const bridge = BRIDGES[1];
    const deck = buildRoadBridge(bridge);
    for (let s = -bridge.length / 2 + 0.3; s <= bridge.length / 2 - 0.3; s += 0.5) {
      expect(topAt(deck, 0, s), `${s}`).toBeCloseTo(bridgeDeckHeight(bridge, s), 1);
    }
    const rails = paintedIn(deck, DECK.rail, DECK.handrail);
    expect(rails.length).toBeGreaterThan(0);
    const line = bridge.width / 2 - BRIDGE_RAIL_INSET;
    for (const p of rails) expect(Math.abs(Math.abs(p.x) - line), `${p.x}`).toBeLessThan(0.12);
    for (const side of [-1, 1]) expect(rails.some((p) => Math.sign(p.x) === side)).toBe(true);
    const tops = paintedIn(deck, DECK.handrail);
    for (const p of tops) {
      const lift = p.y - bridgeDeckHeight(bridge, p.z);
      expect(lift).toBeGreaterThan(0.85);
      expect(lift).toBeLessThan(1.2);
    }
    // Nothing of it reaches out past the deck's edges.
    for (const p of corners(deck)) expect(Math.abs(p.x)).toBeLessThanOrEqual(bridge.width / 2 + 0.05);
    // Tarmac on top, with a white line down each edge.
    expect(paintedIn(deck, DECK.top).length).toBeGreaterThan(0);
    expect(paintedIn(deck, DECK.line).length).toBeGreaterThan(0);
  });

  it("paints the footbridge's planks in two timbers, by turns, with safety-yellow knobs on its posts", () => {
    expect(FOOTBRIDGE_COLOURS.plank(0)).not.toBe(FOOTBRIDGE_COLOURS.plank(1));
    expect(FOOTBRIDGE_COLOURS.plank(0)).toBe(FOOTBRIDGE_COLOURS.plank(2));
    for (let i = 0; i < 4; i++) expect([TIMBER.light, TIMBER.dark]).toContain(FOOTBRIDGE_COLOURS.plank(i));
    for (let i = 0; i < 6; i++) expect(FOOTBRIDGE_COLOURS.knob(i)).toBe(SITE.yellow);
  });
});

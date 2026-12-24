/**
 * The houses and towers of Skylark Airfield: the control tower, the terminal
 * with its terrace, the old windmill, the lighthouse, the tallest pine with
 * the gliders' house in it, and Milo's own home, an old plane that has done
 * with flying. Each is modelled on the origin, its front along +z, and stands
 * on the ground it is set down on. No React in here: only shapes.
 */
import * as THREE from "three";
import { lerp } from "@/game/core/math";
import { GLIDER_NESTS, HAT_BOXES, NEST_TREE, PARASOLS, TERMINAL, TERMINAL_HOUSE } from "@/game/world/airfield/layout";
import type { StepSpec } from "@/game/world/types";
import {
  archShape,
  at,
  ball,
  box,
  capsule,
  cylinder,
  dome,
  extrude,
  faceted,
  heartShape,
  merge,
  paintFaces,
  paintGradient,
  part,
  sheet,
  softBox,
  torus,
  turned,
  type Vec3,
} from "../../lib/geometry";
import { bar, door, type Geo, glazed, porthole, lid, put, railing, roundedRect, sign, slab, wall, windowBand, type Writing } from "./kit";
import { HAT_BOX_PAINTS, NEST, PAINT, STONE, WOOD } from "./palette";

const { sin, cos, PI } = Math;
const QUARTER = PI / 2;

/** Something that looks along +z, on a round wall: so far round it from the front (to the right), at a height, so far from the middle. */
const onWall = (parts: Geo[], turn: number, up: number, out: number): Geo[] => put(parts, sin(turn) * out, up, cos(turn) * out, turn);

/** Eight flat sides, one of them to the front. */
const eightSided = (geometry: Geo): Geo => faceted(geometry.rotateY(PI / 8));

// ---------------------------------------------------------------------------
// The control tower
// ---------------------------------------------------------------------------

/** The glass room at the top of the tower: its floor, and the edge of its roof. */
export const CAB = { floor: 8.7, eaves: 10.7 } as const;

/** How far out the wall of the tower is at a height. */
const shaftAt = (up: number): number => lerp(2, 1.55, (up - 0.4) / 7);

/** The name over its door. */
export const TOWER_SIGN: Writing = { text: "TOWER", size: 0.38, weight: 0.05 };

/** A skylark as a weathervane, a flat shape that looks along +x: its beak, its crest, one wing up, its tail. */
const SKYLARK: readonly (readonly [number, number])[] = [
  [0.56, 0.17], [0.4, 0.27], [0.27, 0.38], [0.24, 0.27], [0.1, 0.22], [-0.24, 0.6], [-0.2, 0.17], [-0.56, 0.21], [-0.5, 0.03], [-0.16, -0.07], [0.18, -0.03], [0.4, 0.1],
];

const flat = (outline: readonly (readonly [number, number])[], thick: number): Geo => extrude(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), thick, 0);

export function buildTower(): Geo {
  const { floor, eaves } = CAB;
  const sill = floor + 0.5;
  const corner = (i: number, out: number, up: number): Vec3 => [sin((i + 0.5) * (PI / 4)) * out, up, cos((i + 0.5) * (PI / 4)) * out];
  return merge([
    part(turned([[2.32, -0.3], [2.28, 0.34], [2, 0.44]], 20), STONE.mid),
    part(turned([[shaftAt(0.4), 0.4], [shaftAt(4.6), 4.6]], 20), PAINT.cream),
    part(turned([[shaftAt(4.6), 4.55], [shaftAt(4.6) + 0.05, 4.6], [shaftAt(5.8) + 0.05, 5.8], [shaftAt(5.8), 5.85]], 20), PAINT.red),
    part(turned([[shaftAt(5.8), 5.8], [shaftAt(7.4), 7.4]], 20), PAINT.cream),
    part(turned([[shaftAt(7.4), 7.35], [1.72, 7.75], [2.55, 8.5]], 20), PAINT.creamDeep),
    // The balcony, and the glass room on it, which leans outwards so that nobody is dazzled.
    part(cylinder(2.92, 2.72, 0.24, 24), PAINT.white, { p: [0, floor - 0.12, 0] }),
    ...put(railing(2.8, 16, 0.8, PAINT.red), 0, floor, 0),
    part(eightSided(cylinder(2.08, 2, sill - floor, 8, true)), PAINT.sky, { p: [0, (floor + sill) / 2, 0] }),
    glazed(at(eightSided(cylinder(2.42, 2.08, eaves - sill, 8, true)), { p: [0, (sill + eaves) / 2, 0] })),
    ...Array.from({ length: 8 }, (_, i) => bar(corner(i, 2.1, sill), corner(i, 2.44, eaves), 0.065, PAINT.navy)),
    part(eightSided(cylinder(2.16, 2.12, 0.1, 8)), PAINT.navy, { p: [0, sill, 0] }),
    part(eightSided(cylinder(2.82, 2.7, 0.18, 8)), PAINT.white, { p: [0, eaves + 0.09, 0] }),
    part(eightSided(cylinder(0.7, 2.74, 0.72, 8)), PAINT.red, { p: [0, eaves + 0.54, 0] }),
    // A little lamp, and a skylark that shows where the wind comes from.
    part(cylinder(0.32, 0.36, 0.34, 10), PAINT.lamp, { p: [0, eaves + 1.06, 0] }),
    part(dome(0.38, 10, 3), PAINT.navy, { p: [0, eaves + 1.22, 0], s: [1, 0.7, 1] }),
    bar([0, eaves + 1.4, 0], [0, 12.55, 0], 0.045, PAINT.navy),
    part(flat(SKYLARK, 0.08), PAINT.navy, { p: [0, 12.42, 0] }),
    // The way in, with a stone step, the tower's name over it, and windows that go round with the stairs inside.
    part(box(1.7, 0.4, 0.8), STONE.light, { p: [0, -0.03, 2.3] }),
    ...put(door(1.1, 1.75, PAINT.navy, PAINT.red, 0.5), 0, 0.16, 1.99),
    ...put(sign(TOWER_SIGN, { ink: PAINT.ink, face: PAINT.white, edge: PAINT.navy }, 0.1), 0, 2.52, 2.04),
    ...([[0.95, 1.9], [1.75, 2.7], [2.55, 3.5], [3.6, 4.05], [4.7, 3.7], [5.5, 6.6], [0.25, 6.6], [1.3, 6.6], [2.35, 6.6], [3.4, 6.6], [4.45, 6.6]] as const).flatMap(([turn, up]) =>
      onWall(porthole(0.25, PAINT.navy), turn, up, shaftAt(up) - 0.02),
    ),
  ]);
}

// ---------------------------------------------------------------------------
// The terminal, its terrace and the hat boxes
// ---------------------------------------------------------------------------

export const TERMINAL_SIGN: Writing = { text: "SKYLARK", size: 0.82, weight: 0.1 };

/** A parasol over a round table with three stools and something on it, in two colours. */
function parasol(colours: readonly [string, string], turn: number): Geo[] {
  const parts: Geo[] = [];
  const [edge, tip, out] = [2.02, 2.56, 1.7];
  const folds = 10;
  for (let i = 0; i < folds; i++) {
    const [a, b] = [(i / folds) * PI * 2, ((i + 1) / folds) * PI * 2];
    const rim = (angle: number, up: number): Vec3 => [sin(angle) * out, up, cos(angle) * out];
    const middle = (a + b) / 2;
    parts.push(part(sheet([[[0, tip, 0], [0, tip, 0], [0, tip, 0]], [rim(a, edge), rim(middle, edge + 0.02), rim(b, edge)], [rim(a, edge - 0.08), rim(middle, edge - 0.2), rim(b, edge - 0.08)]]), colours[i % 2]));
  }
  parts.push(
    bar([0, 0, 0], [0, tip, 0], 0.045, PAINT.white),
    part(ball(0.08, 1), colours[0], { p: [0, tip + 0.02, 0] }),
    part(cylinder(0.5, 0.48, 0.07, 16), PAINT.white, { p: [0, 0.74, 0] }),
    part(cylinder(0.1, 0.3, 0.7, 8), PAINT.navy, { p: [0, 0.35, 0] }),
  );
  for (let i = 0; i < 3; i++) {
    const angle = turn + (i / 3) * PI * 2;
    const [x, z] = [sin(angle) * 0.7, cos(angle) * 0.7];
    parts.push(part(cylinder(0.18, 0.16, 0.09, 10), colours[0], { p: [x, 0.42, z] }), part(cylinder(0.05, 0.13, 0.4, 6), PAINT.navy, { p: [x, 0.2, z] }));
  }
  // A cup of cocoa, and a little cake with a berry on it.
  parts.push(
    part(cylinder(0.09, 0.07, 0.14, 8), PAINT.sky, { p: [0.34, 0.84, 0.2] }),
    part(cylinder(0.15, 0.15, 0.03, 10), PAINT.creamDeep, { p: [-0.3, 0.79, 0.16] }),
    part(cylinder(0.1, 0.11, 0.12, 8), WOOD.light, { p: [-0.3, 0.86, 0.16] }),
    part(ball(0.05, 1), PAINT.red, { p: [-0.3, 0.95, 0.16] }),
  );
  return parts;
}

/** A round hat box to hop up: stripes round its side, a lid with a ribbon across it, and a bow at the front. */
function hatBox({ radius, height }: StepSpec, { box: colour, stripe, ribbon }: (typeof HAT_BOX_PAINTS)[number], turn: number): Geo[] {
  const [sides, brim] = [24, 0.26];
  const body = cylinder(radius - 0.07, radius - 0.07, height - brim + 0.3, sides, true).toNonIndexed();
  return [
    at(paintFaces(body, ({ x, z }) => (Math.floor((Math.atan2(x, z) / (PI * 2) + 1) * (sides / 2)) % 2 ? stripe : colour)), { p: [0, (height - brim - 0.3) / 2, 0] }),
    part(cylinder(radius, radius, brim, sides), colour, { p: [0, height - brim / 2, 0] }),
    part(cylinder(radius + 0.02, radius + 0.02, 0.07, sides, true), ribbon, { p: [0, height - brim + 0.04, 0] }),
    ...[0, QUARTER].map((r) => part(box(radius * 2 - 0.04, 0.02, 0.2), ribbon, { p: [0, height + 0.006, 0], r: [0, turn + r, 0] })),
    // The bow lies flat against the brim.
    ...onWall(
      [
        ...[-1, 1].map((side) => part(ball(0.17, 1), ribbon, { p: [side * 0.19, 0, 0], s: [1.15, 0.75, 0.3], r: [0, 0, side * 0.35] })),
        part(ball(0.09, 1), ribbon, { s: [1, 1, 0.7] }),
        ...[-1, 1].map((side) => part(box(0.1, 0.26, 0.03), ribbon, { p: [side * 0.1, -0.19, 0], r: [0, 0, side * 0.4] })),
      ],
      turn,
      height - brim + 0.02,
      radius + 0.02,
    ),
  ];
}

/** A box of flowers under a window: so wide, its back against the wall. */
function flowerBox(wide: number, flowers: readonly string[]): Geo[] {
  const many = Math.round(wide / 0.28);
  return [
    part(box(wide, 0.26, 0.32), WOOD.mid, { p: [0, 0, 0.16] }),
    part(box(wide - 0.08, 0.14, 0.28), NEST.needlesHigh, { p: [0, 0.16, 0.16] }),
    ...Array.from({ length: many }, (_, i) => part(ball(0.09, 1), flowers[i % flowers.length], { p: [((i + 0.5) / many - 0.5) * (wide - 0.1), 0.27 + (i % 2) * 0.05, 0.13 + (i % 2) * 0.09] })),
  ];
}

/** A striped awning that hangs out along +z from a wall, its edge in soft points. */
function awning(wide: number, out: number, drop: number, colours: readonly [string, string], stripes: number): Geo[] {
  const step = wide / stripes;
  return Array.from({ length: stripes }, (_, i) => {
    const [a, b] = [-wide / 2 + i * step, -wide / 2 + (i + 1) * step];
    const middle = (a + b) / 2;
    return part(sheet([[[a, 0, 0], [middle, 0, 0], [b, 0, 0]], [[a, -drop, out], [middle, -drop, out], [b, -drop, out]], [[a, -drop - 0.12, out + 0.02], [middle, -drop - 0.27, out + 0.02], [b, -drop - 0.12, out + 0.02]]]), colours[i % 2]);
  });
}

export function buildTerminal(): Geo {
  const { halfLength, halfWidth } = TERMINAL_HOUSE;
  const house = roundedRect(halfLength, halfWidth, 1.6, 5);
  const upstairs = roundedRect(3.5, 1.9, 1.1, 4);
  const front = halfWidth;
  /** The house stands a little behind the middle of its terrace. */
  const [hx, hz] = [TERMINAL_HOUSE.x - TERMINAL.x, TERMINAL_HOUSE.z - TERMINAL.z];
  const flowers = [PAINT.red, PAINT.white, "#ff9fc4"];
  return merge([
    ...put(
      [
        part(wall(house, -0.3, 0.32, 0.05), STONE.mid),
        part(lid(house, 0.32, 0.05), STONE.mid),
        part(wall(house, 0.32, 1), PAINT.cream),
        ...windowBand(house, 1, 2.25, 1.15, PAINT.navy),
        part(wall(house, 2.25, 2.95), PAINT.cream),
        // The roof runs out over the wall all round: a blue edge with a white line in it.
        ...slab(house, 2.9, 3.02, 0.42, PAINT.white),
        ...slab(house, 3.02, 3.3, 0.36, PAINT.sky, PAINT.creamDeep),
        part(wall(upstairs, 3.28, 4.72), PAINT.cream),
        ...slab(upstairs, 4.7, 4.8, 0.3, PAINT.white),
        ...slab(upstairs, 4.8, 5.02, 0.25, PAINT.sky, PAINT.creamDeep),
        glazed(at(dome(0.62, 14, 4), { p: [0, 5, 0], s: [1.5, 0.58, 1] })),
        ...[-1, 1].flatMap((side) => put([glazed(box(0.95, 0.75, 0.1)), part(box(1.09, 0.89, 0.06), PAINT.navy)], side * 1.9, 4.05, -1.92)),
        // The way in: two doors of glass in a red frame.
        part(extrude(archShape(1.2, 2.5), 0.4, 0, 8), PAINT.red, { p: [0, 0.1, front - 0.08] }),
        glazed(at(extrude(archShape(1, 2.3), 0.06, 0, 8), { p: [0, 0.1, front + 0.13] })),
        part(box(0.09, 2.3, 0.1), PAINT.red, { p: [0, 1.25, front + 0.14] }),
        ...[-1, 1].map((side) => part(box(0.05, 0.5, 0.08), PAINT.white, { p: [side * 0.18, 1.15, front + 0.18] })),
        ...put(awning(8.4, 1.75, 0.42, [PAINT.red, PAINT.cream], 12), 0, 2.84, front + 0.02),
        ...[-4.1, -1.4, 1.4, 4.1].map((x) => bar([x, 2.36, front], [x, 2.46, front + 1.62], 0.03, PAINT.navy)),
        ...[-1, 1].flatMap((side) => put(flowerBox(2.3, flowers), side * 2.75, 0.62, front)),
        ...put(sign(TERMINAL_SIGN, { ink: PAINT.ink, face: PAINT.white, edge: PAINT.red }, 0.16), 0, 4, 1.9 + 0.12),
      ],
      hx,
      0,
      hz,
    ),
    ...PARASOLS.flatMap(({ x, z }, i) => put(parasol(i ? [PAINT.sky, PAINT.white] : [PAINT.red, PAINT.white], i), x - TERMINAL.x, 0, z - TERMINAL.z)),
    ...HAT_BOXES.flatMap((step, i) => put(hatBox(step, HAT_BOX_PAINTS[i], [0.5, 1.2, 0.2][i]), step.x - TERMINAL.x, step.y - TERMINAL.y, step.z - TERMINAL.z)),
  ]);
}

// ---------------------------------------------------------------------------
// The old windmill
// ---------------------------------------------------------------------------

/** Where the sails turn: how high their hub is, how far in front of the middle, and how long one sail is. */
export const SAILS = { up: 5.6, out: 2.25, long: 3 } as const;

const millAt = (up: number): number => lerp(2.12, 1.42, (up - 0.7) / 4.4);

export function buildWindmill(): Geo {
  const { up, out } = SAILS;
  return merge([
    part(turned([[2.42, -0.4], [2.32, 0.6], [2.1, 0.74]], 16), STONE.mid),
    ...Array.from({ length: 9 }, (_, i) => part(box(0.62, 0.3, 0.16), i % 2 ? STONE.light : STONE.dark, { p: [sin(i * 0.7) * 2.3, 0.2 + (i % 3) * 0.12, cos(i * 0.7) * 2.3], r: [0, i * 0.7, 0] })),
    part(turned([[millAt(0.7), 0.7], [millAt(5), 5]], 16), PAINT.cream),
    ...[1.9, 3.4].map((y) => part(turned([[millAt(y), y - 0.07], [millAt(y) + 0.05, y - 0.05], [millAt(y) + 0.05, y + 0.05], [millAt(y), y + 0.07]], 16), WOOD.mid)),
    part(cylinder(1.62, 1.55, 0.2, 16), WOOD.dark, { p: [0, 5, 0] }),
    // The cap turns the sails into the wind.
    part(dome(1, 16, 5), PAINT.red, { p: [0, 5.08, 0.1], s: [1.5, 1.62, 1.66] }),
    part(torus(1, 0.05, 16, 4), PAINT.redDeep, { p: [0, 5.12, 0.1], r: [QUARTER, 0, 0], s: [1.52, 1.7, 1] }),
    part(ball(0.12, 1), PAINT.white, { p: [0, 6.74, 0.1] }),
    bar([0, up, 1.2], [0, up, out], 0.15, WOOD.dark, 8),
    part(box(1.3, 0.34, 0.7), STONE.light, { p: [0, 0.02, 2.36] }),
    ...put(door(1.05, 1.7, WOOD.dark, PAINT.red, 0.5), 0, 0.18, 2.2),
    ...([[0, 2.7], [1.35, 1.5], [1.8, 3], [-1.5, 2.4], [2.9, 3.9], [3.3, 1.6]] as const).flatMap(([turn, y]) => onWall(porthole(0.24, WOOD.dark), turn, y, millAt(y) + 0.02)),
  ]);
}

/** The four sails, round their hub, which is at the origin; they look along +z. */
export function buildSails(): Geo {
  const { long } = SAILS;
  const arms: Geo[] = [];
  for (let i = 0; i < 4; i++) {
    const sail: Geo[] = [
      part(box(0.13, long, 0.1), WOOD.dark, { p: [0, long / 2, 0] }),
      part(box(0.07, long - 0.65, 0.06), WOOD.light, { p: [0.72, (long + 0.6) / 2, 0.02] }),
      ...[0.65, 1.1, 1.55, 2, 2.45, 2.92].map((y) => part(box(0.74, 0.06, 0.06), WOOD.light, { p: [0.36, y, 0.02] })),
      part(box(0.6, 1.72, 0.02), PAINT.white, { p: [0.36, 1.52, 0.06] }),
      part(box(0.6, 0.42, 0.02), PAINT.red, { p: [0.36, 2.66, 0.06] }),
    ];
    arms.push(...sail.map((g) => at(g, { r: [0, 0, i * QUARTER] })));
  }
  return merge([...arms, part(cylinder(0.26, 0.26, 0.24, 12), WOOD.dark, { r: [QUARTER, 0, 0], p: [0, 0, 0.04] }), part(cylinder(0.14, 0.18, 0.12, 12), PAINT.red, { r: [QUARTER, 0, 0], p: [0, 0, 0.2] })]);
}

// ---------------------------------------------------------------------------
// The lighthouse
// ---------------------------------------------------------------------------

/** The gallery that goes round the top of the lighthouse, and the height of its lamp. */
export const LANTERN = { gallery: 8.6, lamp: 9.72 } as const;

const beaconAt = (up: number): number => lerp(2.1, 1.38, (up - 0.8) / 7.6);

export function buildLighthouse(): Geo {
  const { gallery, lamp } = LANTERN;
  const bands = 5;
  const [foot, top] = [0.8, 8.3];
  const edge = (i: number) => lerp(foot, top, i / bands);
  return merge([
    part(turned([[2.62, -0.4], [2.52, 0.66], [2.1, 0.84]], 20), STONE.mid),
    ...Array.from({ length: bands }, (_, i) => part(turned([[beaconAt(edge(i)), edge(i)], [beaconAt(edge(i + 1)), edge(i + 1)]], 20), i % 2 ? PAINT.white : PAINT.red)),
    part(turned([[beaconAt(top), top - 0.05], [2.02, gallery - 0.14], [2.1, gallery - 0.12], [2.1, gallery], [0, gallery]], 20), PAINT.white),
    ...put(railing(2, 14, 0.7, PAINT.red), 0, gallery, 0),
    // The lamp room is open all round, so that the lamp shows from everywhere.
    part(cylinder(1.16, 1.2, 0.42, 16), PAINT.white, { p: [0, gallery + 0.21, 0] }),
    part(capsule(0.62, 0.42, 12, 3), PAINT.lamp, { p: [0, lamp, 0] }),
    ...[-0.24, 0.24].map((y) => part(torus(0.63, 0.04, 14, 4), PAINT.white, { p: [0, lamp + y, 0], r: [QUARTER, 0, 0] })),
    ...Array.from({ length: 8 }, (_, i) => {
      const turn = ((i + 0.5) / 8) * PI * 2;
      return bar([sin(turn) * 1.08, gallery + 0.4, cos(turn) * 1.08], [sin(turn) * 1.08, 10.52, cos(turn) * 1.08], 0.05, PAINT.navy);
    }),
    part(cylinder(1.4, 1.34, 0.16, 16), PAINT.white, { p: [0, 10.56, 0] }),
    part(dome(1.32, 16, 4), PAINT.red, { p: [0, 10.62, 0], s: [1, 0.68, 1] }),
    part(ball(0.17, 1), PAINT.white, { p: [0, 11.56, 0] }),
    bar([0, 11.5, 0], [0, 12, 0], 0.03, PAINT.navy),
    // The way in, on a round step, where the footbridge ends.
    part(cylinder(0.92, 0.95, 0.5, 14), STONE.light, { p: [0, 0.02, 1.96] }),
    ...put(door(1.15, 1.8, PAINT.white, PAINT.sky, 0.6), 0, 0.27, 2.4),
    ...([[0, 3.9], [0, 6.7], [1.6, 2.6], [1.75, 5.5], [-1.6, 4], [-1.7, 7]] as const).flatMap(([turn, y]) => onWall(porthole(0.27, PAINT.navy), turn, y, beaconAt(y) + 0.02)),
  ]);
}

// ---------------------------------------------------------------------------
// The tallest pine, and the house in it
// ---------------------------------------------------------------------------

/** The gliders' house: how high its middle is, how far out from the middle of the trunk, and how round it is. */
export const NEST_HOUSE = { up: 5.1, out: 1.4, radius: 1.3 } as const;

/** One tier of a pine: branches that end in points and hang down a little, darker below. */
export function pineTier(radius: number, height: number, points: number, turn: number): Geo {
  const [positions, indices]: number[][] = [[], []];
  const many = points * 2;
  positions.push(0, height, 0);
  for (let i = 0; i < many; i++) {
    const angle = turn + (i / many) * PI * 2;
    const far = i % 2 ? radius * 0.8 : radius;
    positions.push(sin(angle) * far, i % 2 ? height * 0.06 : -height * 0.1, cos(angle) * far);
  }
  positions.push(0, height * 0.3, 0);
  for (let i = 0; i < many; i++) {
    const [a, b] = [1 + i, 1 + ((i + 1) % many)];
    indices.push(0, a, b, many + 1, b, a);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return paintGradient(faceted(geometry), NEST.needles, NEST.needlesHigh);
}

/** A nest of woven straw with a cushion in it, for one small glider to sleep in. */
const nest = (cushion: string): Geo[] => [
  part(torus(0.42, 0.13, 14, 5), NEST.straw, { p: [0, 0.12, 0], r: [QUARTER, 0, 0], s: [1, 1, 1.1] }),
  part(torus(0.47, 0.07, 14, 4), NEST.strawDeep, { p: [0, 0.07, 0], r: [QUARTER, 0, 0] }),
  part(ball(0.4, 1), cushion, { p: [0, 0.03, 0], s: [1, 0.2, 1] }),
];

export function buildNestTree(): Geo {
  const { up, out, radius } = NEST_HOUSE;
  const roots = 6;
  const [turnSin, turnCos] = [sin(NEST_TREE.yaw), cos(NEST_TREE.yaw)];
  return merge([
    part(turned([[1.24, -0.35], [1.12, 0.25], [0.92, 1.1], [0.8, 3], [0.68, 6.5], [0.3, 12]], 12), NEST.bark),
    ...Array.from({ length: roots }, (_, i) => {
      const angle = ((i + 0.5) / roots) * PI * 2;
      return part(ball(0.42, 1), NEST.bark, { p: [sin(angle) * 0.86, 0.06, cos(angle) * 0.86], s: [0.62, 0.8, 0.95], r: [0, angle, 0] });
    }),
    ...([[3.18, 6.9, 2.9, 9], [2.75, 8.3, 2.7, 8], [2.25, 9.7, 2.4, 8], [1.68, 11, 2, 7], [1.05, 12.15, 1.83, 6]] as const).map(([wide, from, high, points], i) => at(pineTier(wide, high, points, i * 0.5), { p: [0, from, 0] })),
    // The house, woven of straw, on two beams, with a roof of straw and a perch at its door.
    ...put(
      [
        part(ball(radius, 2), NEST.straw),
        ...[-0.72, -0.25, 0.3].map((y) => part(torus(Math.sqrt(radius ** 2 - y ** 2), 0.055, 20, 4), NEST.strawDeep, { p: [0, y, 0], r: [QUARTER, 0, 0] })),
        part(turned([[1.62, 0.42], [1.68, 0.5], [1.1, 1.02], [0.4, 1.5], [0, 1.62]], 14), NEST.strawDeep),
        part(cylinder(0.55, 0.55, 0.2, 16), PAINT.dark, { p: [0, 0, radius - 0.06], r: [QUARTER, 0, 0] }),
        part(torus(0.56, 0.1, 18, 5), WOOD.light, { p: [0, 0, radius + 0.03] }),
        part(cylinder(0.62, 0.55, 0.1, 14), WOOD.mid, { p: [0, -0.72, radius + 0.02] }),
        ...[-1, 1].flatMap((side) => put([...porthole(0.24, WOOD.light)], sin(side * 1.15) * (radius - 0.02), 0.02, cos(side * 1.15) * (radius - 0.02), side * 1.15)),
        ...[-1, 1].map((side) => bar([side * 0.55, -1.02, radius - 0.75], [side * 0.3, -2.3, -out + 0.55], 0.09, WOOD.dark, 6)),
      ],
      0,
      up,
      out,
    ),
    ...GLIDER_NESTS.flatMap(({ x, z }, i) => {
      const [dx, dz] = [x - NEST_TREE.x, z - NEST_TREE.z];
      return put(nest(NEST.cushions[i]), dx * turnCos - dz * turnSin, 0, dx * turnSin + dz * turnCos);
    }),
  ]);
}

// ---------------------------------------------------------------------------
// Milo's home
// ---------------------------------------------------------------------------

/** Where the door is along the old plane's side, how high its wing is over it, and where the round windows are. */
export const CABIN = {
  door: 0.3,
  wing: { up: 2.36, wide: 2.5 },
  windows: [{ x: -1.52, y: 1.72 }, { x: 2.02, y: 1.6 }],
} as const;

/** The middle line of the old plane's body: how high it is over the ground, and how far behind the middle of its patch. */
const BODY = { up: 1.44, back: -0.38 } as const;
/** How thick the body is along its length, from the tail to the nose. */
const HULL: readonly (readonly [radius: number, x: number])[] = [
  [0, -2.72], [0.3, -2.68], [0.5, -2.3], [0.86, -1.5], [1.16, -0.6], [1.27, 0.3], [1.27, 1.2], [1.15, 2], [0.98, 2.42], [0.94, 2.55], [0, 2.56],
];
/** The tail is held higher than the nose. */
const tailLift = (x: number): number => (x < 0.4 ? 0.055 * (0.4 - x) ** 2 : 0);

/** Lifts every corner of the old plane as far as its middle line is lifted there. */
function lifted(geometry: Geo): Geo {
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) position.setY(i, position.getY(i) + tailLift(position.getX(i)));
  return geometry;
}

const girthAt = (x: number): number => {
  const i = HULL.findIndex(([, to]) => to >= x);
  const [[r0, x0], [r1, x1]] = [HULL[i - 1], HULL[i]];
  return lerp(r0, r1, (x - x0) / (x1 - x0));
};

export function buildCabin(): Geo {
  const { door: doorAt, wing, windows } = CABIN;
  const { up, back } = BODY;
  const front = 1.02;
  const sides = 24;
  // Turned on its side: what was up is now to the front of the plane, +x, and one line of corners runs along the middle of either side.
  const hull = lifted(turned(HULL, sides).rotateZ(-QUARTER));
  /** How far the side of the body is from its middle line at a height over the ground, at one place along it. */
  const sideAt = (x: number, y: number): number => Math.sqrt(Math.max(0, girthAt(x) ** 2 - (y - up - tailLift(x)) ** 2));
  return merge([
    ...put(
      [
        paintFaces(hull, ({ x, y }) => {
          const share = (y - tailLift(x)) / Math.max(0.05, girthAt(Math.min(2.5, Math.max(-2.7, x))));
          return share < 0 ? PAINT.sky : share < 0.26 ? PAINT.red : PAINT.cream;
        }),
        part(turned([[0.98, 2.3], [1.06, 2.34], [1.05, 2.6], [0.9, 2.66], [0.86, 2.56]], 20).rotateZ(-QUARTER), PAINT.red),
        // The propeller, which only turns when the wind is in the mood.
        ...[
          part(box(0.09, 1.72, 0.26), WOOD.light),
          ...[-1, 1].map((side) => part(box(0.1, 0.24, 0.28), PAINT.red, { p: [0, side * 0.7, 0] })),
          part(ball(0.2, 1), PAINT.metal, { p: [0.05, 0, 0], s: [0.8, 1, 1] }),
        ].map((g) => at(g, { p: [2.76, 0, 0], r: [0.5, 0, 0] })),
        // A round glass over the seat, to look at the stars from bed.
        glazed(at(dome(0.66, 14, 4), { p: [1.25, 1.12, 0], s: [1.15, 0.85, 1] })),
        part(torus(0.68, 0.06, 16, 4), PAINT.navy, { p: [1.25, 1.14, 0], r: [QUARTER, 0, 0], s: [1.15, 1, 1] }),
        // A stove-pipe with a flat hat on three legs, so that it never rains into the soup.
        part(cylinder(0.12, 0.14, 1, 8), PAINT.metal, { p: [-0.62, 1.55, -0.2] }),
        part(cylinder(0.16, 0.16, 0.1, 8), PAINT.red, { p: [-0.62, 1.98, -0.2] }),
        ...[0, 1, 2].map((i) => bar([-0.62 + sin(i * 2.09) * 0.1, 2, -0.2 + cos(i * 2.09) * 0.1], [-0.62 + sin(i * 2.09) * 0.1, 2.2, -0.2 + cos(i * 2.09) * 0.1], 0.02, PAINT.metal, 3)),
        part(cylinder(0.12, 0.27, 0.09, 10), PAINT.metal, { p: [-0.62, 2.23, -0.2] }),
      ],
      0,
      up,
      back,
    ),
    // The fin, with a heart on either side, and the two small wings of the tail.
    part(extrude(finShape(), 0.14, 0.03, 4), PAINT.red, { p: [0, 0, back] }),
    ...[-1, 1].map((side) => part(extrude(heartShape(0.24), 0.02, 0, 6), PAINT.white, { p: [-2.52, 3.12, back + side * 0.12] })),
    part(box(0.62, 0.1, 2.1), PAINT.sky, { p: [-2.45, up + tailLift(-2.45) + 0.1, back] }),
    // What it stands on now that it has no wheels.
    ...[-1.15, 1.6].map((x) => part(box(0.34, 0.85, 1.7), WOOD.dark, { p: [x, 0.12, back] })),
    // The way in: a doorway let into its side, under what is left of a wing.
    part(extrude(archShape(0.72, 2.1), 0.75, 0.03, 8), PAINT.cream, { p: [doorAt, 0.1, front - 0.4] }),
    ...put(door(1, 1.72, PAINT.navy, PAINT.red, 0.2), doorAt, 0.16, front + 0.08),
    part(softBox(wing.wide, 0.17, 1.5, 0.08, 1), PAINT.cream, { p: [doorAt, wing.up, 1.35] }),
    part(softBox(wing.wide + 0.02, 0.19, 0.42, 0.09, 1), PAINT.red, { p: [doorAt, wing.up, 2.2] }),
    ...[-1, 1].map((side) => bar([doorAt + side * 1.05, -0.1, 2.12], [doorAt + side * 1.05, wing.up, 2.12], 0.06, PAINT.navy, 6)),
    part(box(2.36, 0.4, 1.36), WOOD.mid, { p: [doorAt, -0.03, 1.68] }),
    part(box(0.9, 0.05, 0.5), PAINT.red, { p: [doorAt, 0.19, 1.72] }),
    ...windows.flatMap(({ x, y }) => put(porthole(0.29, PAINT.navy), x, y, back + sideAt(x, y) + 0.01)),
    // Two old tyres, planted with flowers.
    ...([[-1.75, 1.5], [2.05, 1.62]] as const).flatMap(([x, z], i) => [
      part(torus(0.34, 0.13, 12, 5), PAINT.dark, { p: [x, 0.12, z], r: [QUARTER, 0, 0] }),
      part(ball(0.33, 1), NEST.needlesHigh, { p: [x, 0.16, z], s: [1, 0.45, 1] }),
      ...Array.from({ length: 5 }, (_, k) => part(ball(0.075, 1), [PAINT.red, PAINT.white, "#ff9fc4"][(i + k) % 3], { p: [x + sin(k * 1.257) * 0.19, 0.32, z + cos(k * 1.257) * 0.19] })),
    ]),
  ]);
}

/** The old plane's fin, seen from its side: it leans back, and its top is round. */
function finShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-1.55, 2.3);
  shape.quadraticCurveTo(-1.95, 2.75, -2.12, 3.35);
  shape.quadraticCurveTo(-2.26, 3.86, -2.62, 3.86);
  shape.quadraticCurveTo(-2.98, 3.84, -2.94, 3.4);
  shape.lineTo(-2.72, 1.9);
  shape.closePath();
  return shape;
}

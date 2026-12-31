import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { BlockColour, BlockShape } from "@/game/logic/craneStack";
import { openings, type PipeKind, type Side4 } from "@/game/logic/pipeTunnels";
import { rollDistance } from "@/game/logic/rampRoll";
import { PIPE_YARD, RAMP_RUN } from "@/game/world/town/sites";
import { at, box, clipBelow, cylinder, disc, dome, extrude, merge, paint, paintFaces, paintGradient, part, rod, skin, softBox, torus, tube, turned, type Transform, type Triangle, type Vec3 } from "../../lib/geometry";
import { flatGlyph } from "../../minigames/glyphs";
import { PROUD, turnedBy, upright, type SignSize } from "../canyon/landmarks";
import { solid } from "../canyon/models";
import { SCOOP, SIDE_ON } from "./digger";
import { FOUNTAIN_SIZE } from "./landmarks";
import { lidless } from "./models";
import { BLOCKS, BRICKS, DITCHES, LORRY, MACHINE, PIPEWORK, PLAN, PLANKS, ROD, ROLL, SANDS, SIGNS, WEIGH } from "./palette";
import { CRANE_CAB, RAMP_FRAME, SCALE_FRAME } from "./works";

/**
 * The pieces of the town's six building games: what is scooped, lifted,
 * laid, weighed, rolled and joined. Each is built once, as painted geometry
 * for the material the props share, and costs no more triangles than
 * `PIECE_BUDGET` says. A piece with a place stands on the ground at the
 * origin, looking out along +z, unless its builder says where its origin is.
 */

// ---------------------------------------------------------------------------
// Shared
// ---------------------------------------------------------------------------

/** How high above the ground a flat piece lies: over the paint on the ground, so neither flickers against the other. */
export const FLAT = 0.045;

/** A four-sided face from its corners, going round anticlockwise as seen from the side it is looked at from. */
function face(a: Vec3, b: Vec3, c: Vec3, d: Vec3): Triangle[] {
  return [
    [a, b, c],
    [a, c, d],
  ];
}

/** A flat four-sided patch at one height, seen from above. */
function patch(x0: number, x1: number, z0: number, z1: number, y: number): Triangle[] {
  return face([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]);
}

/**
 * A wheel standing on its rim: its axle lies along x, or along z if asked
 * for, and a corner of its rim is straight under its middle, so it stands on
 * the ground. `open` leaves its two flat sides off.
 */
function wheel(radius: number, width: number, sides: number, axle: "x" | "z" = "x", open = false): THREE.BufferGeometry {
  const lying = cylinder(radius, radius, width, sides, open).rotateX(Math.PI / 2);
  return axle === "x" ? lying.rotateY(Math.PI / 2) : lying;
}

/** A piece moved so that the middle of it is at a point. */
function centredAt(geometry: THREE.BufferGeometry, middle: Vec3): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const centre = geometry.boundingBox!.getCenter(new THREE.Vector3());
  return geometry.translate(middle[0] - centre.x, middle[1] - centre.y, middle[2] - centre.z);
}

/** Writing laid flat, turned by `yaw` about the upright line, with the middle of it at a point. Not painted yet. */
function written(text: string, sign: SignSize, yaw: number, middle: Vec3): THREE.BufferGeometry {
  return centredAt(at(flatGlyph(text, sign.size, sign.weight), { r: [0, yaw, 0] }), middle);
}

// ---------------------------------------------------------------------------
// Digger Dig
// ---------------------------------------------------------------------------

/** The sand pile's shape, from its foot under the ground up to its top: how far out from its middle, and how high. */
export const SAND_HEAP: readonly (readonly [out: number, high: number])[] = [
  [2.49, -0.12],
  [2.48, 0.06],
  [2.2, 0.2],
  [1.75, 0.5],
  [1.2, 0.86],
  [0.6, 1.16],
  [0, 1.3],
];

/** How high the sand pile's smooth shape is, `out` from its middle: nothing beyond its foot. Its lumps lie a little over and under this. */
export function heapHeight(out: number): number {
  for (let i = SAND_HEAP.length - 1; i > 0; i--) {
    const [near, high] = SAND_HEAP[i];
    const [far, low] = SAND_HEAP[i - 1];
    if (out <= far) return high + ((low - high) * (out - near)) / (far - near);
  }
  return 0;
}

/**
 * The sand pile: one heap the digger scoops from, lumpy above its foot and
 * paler at its top. Its foot is under the ground all round, and its lip is
 * deep enough for the bucket to dig into from anywhere the digger may stand.
 */
export function buildSandPile(): THREE.BufferGeometry {
  const pile = turned(SAND_HEAP.map(([out, high]) => [out, high]), 16);
  // Lumps, on the three rings between the lip and the top: none is steeper than sand lies.
  const positions = pile.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const out = Math.hypot(positions.getX(i), positions.getZ(i));
    if (out < 0.3 || out > 2) continue;
    const round = Math.atan2(positions.getX(i), positions.getZ(i));
    const lump = 0.04 * Math.sin(2 * round + 0.6 + out) + 0.025 * Math.sin(3 * round + 2.1 - 2 * out);
    positions.setY(i, positions.getY(i) + lump * (out < 1 ? 0.6 : 1));
  }
  return paintGradient(pile, SANDS.shade, SANDS.light);
}

/**
 * The truck, from the ground under its middle, its cab towards +z: half its
 * width; how far back its bed and forward its bumper reach; the height of the
 * bed its boxes stand on; where the cab begins, and how high its roof is; and
 * the size of its wheels. It is short and low, to stay under the digger's
 * arm from whichever side the digger comes up to it.
 */
export const TRUCK_SIZE = { half: 0.85, back: -1.75, front: 1.55, bed: 0.62, cab: 0.74, roof: 1.15, wheel: 0.3 } as const;

/**
 * A box on the truck: how wide (across the truck), long and high it is, and
 * how thick its boards are; how far it is from one box to the next along the
 * truck, and from one row to the other across it; and how far ahead of the
 * truck's middle the first box of a row stands.
 */
export const CRATE = { wide: 0.62, long: 0.4, high: 0.34, wall: 0.03, pitch: 0.47, rows: 0.7, first: 0.42 } as const;

/** How many boxes stand in a row along the truck. */
const ROW = 5;

/** Where a box stands on a truck of `boxes`: the middle of its foot. Five to a row from the cab back, a second row beside the first. */
export function truckBoxSpot(boxes: number, index: number): Vec3 {
  const row = Math.floor(index / ROW);
  return [boxes > ROW ? (row - 0.5) * CRATE.rows : 0, TRUCK_SIZE.bed, CRATE.first - (index % ROW) * CRATE.pitch];
}

/** The faces of one open-topped box with the middle of its foot at a point: its boards seen from outside and from inside, and the rim round its top. */
function crateFaces([x, y, z]: Vec3): { boards: Triangle[]; rim: Triangle[] } {
  const { wide, long, high, wall } = CRATE;
  const ring = (inset: number, height: number): Vec3[] => {
    const [across, along] = [wide / 2 - inset, long / 2 - inset];
    return [
      [x - across, height, z - along],
      [x + across, height, z - along],
      [x + across, height, z + along],
      [x - across, height, z + along],
    ];
  };
  const [top, floor] = [y + high, y + wall];
  const outerLow = ring(0, y);
  const outerHigh = ring(0, top);
  const innerLow = ring(wall, floor);
  const innerHigh = ring(wall, top);
  const boards: Triangle[] = [...face(innerLow[0], innerLow[3], innerLow[2], innerLow[1])];
  const rim: Triangle[] = [];
  for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4;
    boards.push(...face(outerLow[k], outerHigh[k], outerHigh[next], outerLow[next]));
    boards.push(...face(innerLow[k], innerLow[next], innerHigh[next], innerHigh[k]));
    rim.push(...face(outerHigh[k], innerHigh[k], innerHigh[next], outerHigh[next]));
  }
  return { boards, rim };
}

/** The truck with `boxes` empty boxes on its bed: a blue cab-over flatbed on six wheels. */
export function buildTruck(boxes: number): THREE.BufferGeometry {
  const { half, back, front, bed, cab, roof, wheel: tyre } = TRUCK_SIZE;
  // The bed stops short of the cab, and the cab's own front is behind its bumper and lamps.
  const [deck, bedFront, cabBack, nose, sill, floor] = [0.12, cab - 0.04, cab + 0.04, front - 0.02, 0.86, 0.32];
  const parts: THREE.BufferGeometry[] = [
    part(box(2 * half, deck, bedFront - back), LORRY.bed, { p: [0, bed - deck / 2, (back + bedFront) / 2] }),
    part(box(0.6, 0.2, 3), LORRY.shade, { p: [0, 0.4, -0.15] }),
    part(box(1.6, sill - floor, nose - cabBack), LORRY.body, { p: [0, (sill + floor) / 2, (cabBack + nose) / 2] }),
    part(box(1.64, 0.14, 0.08), LORRY.hub, { p: [0, 0.39, front - 0.04] }),
  ];
  // The top of the cab: a roof, a back and two sides, and a windscreen sloping down to the sill.
  const [x, brow, foot] = [0.76, 1.2, 1.5];
  parts.push(
    paint(
      solid([
        ...patch(-x, x, cabBack, brow, roof),
        ...face([-x, sill, cabBack], [-x, roof, cabBack], [x, roof, cabBack], [x, sill, cabBack]),
        ...face([-x, sill, cabBack], [-x, sill, foot], [-x, roof, brow], [-x, roof, cabBack]),
        ...face([x, sill, cabBack], [x, roof, cabBack], [x, roof, brow], [x, sill, foot]),
      ]),
      LORRY.body,
    ),
  );
  const glass = x + 0.004;
  parts.push(
    paint(
      solid([
        ...face([-x, roof, brow], [-x, sill, foot], [x, sill, foot], [x, roof, brow]),
        ...face([glass, 0.9, 0.86], [glass, 1.1, 0.86], [glass, 1.1, 1.16], [glass, 0.9, 1.16]),
        ...face([-glass, 0.9, 0.86], [-glass, 0.9, 1.16], [-glass, 1.1, 1.16], [-glass, 1.1, 0.86]),
      ]),
      LORRY.glass,
    ),
  );
  for (const side of [-1, 1]) {
    parts.push(part(box(0.2, 0.12, 0.04), LORRY.lamp, { p: [side * 0.52, 0.64, front - 0.02] }));
    for (const z of [1.05, -0.6, -1.3]) {
      parts.push(part(wheel(tyre, 0.2, 10), LORRY.tyre, { p: [side * 0.72, tyre, z] }));
      parts.push(part(disc(0.14, 8), LORRY.hub, { r: [0, 0, (-side * Math.PI) / 2], p: [side * 0.823, tyre, z] }));
    }
  }
  const boards: Triangle[] = [];
  const rims: Triangle[] = [];
  for (let i = 0; i < boxes; i++) {
    const crate = crateFaces(truckBoxSpot(boxes, i));
    boards.push(...crate.boards);
    rims.push(...crate.rim);
  }
  if (boxes > 0) parts.push(paint(solid(boards), LORRY.crate), paint(solid(rims), LORRY.rim));
  return merge(parts);
}

/** How far the sand in a full box is heaped over its rim in the middle, and how far under the rim it meets the boards. */
const HEAP = { over: 0.08, under: 0.04 } as const;

/** The sand in a truck's boxes when the first `load` of them are full: a heap in each, to be drawn over the truck. Nothing for an empty truck. */
export function buildTruckLoad(boxes: number, load: number): THREE.BufferGeometry {
  const { wide, long, high, wall } = CRATE;
  const [across, along] = [wide / 2 - wall, long / 2 - wall];
  const steps = [-1, -0.4, 0.4, 1];
  const heaps: THREE.BufferGeometry[] = [];
  for (let i = 0; i < Math.min(load, boxes); i++) {
    const [x, y, z] = truckBoxSpot(boxes, i);
    const rows = steps.map((v) => steps.map((u): Vec3 => [x + u * across, y + high + (Math.abs(u) === 1 || Math.abs(v) === 1 ? -HEAP.under : HEAP.over), z + v * along]));
    heaps.push(paintGradient(skin(rows), SANDS.shade, SANDS.light));
  }
  return heaps.length > 0 ? merge(heaps) : new THREE.BufferGeometry();
}

/**
 * The board that says how many boxes a truck has to fill: where its mast
 * stands on the bed, between the boxes; how high over the mast's foot the
 * board's face begins, and how wide and tall that face is; how thick the
 * board is, how wide the rim round it, and how thick the mast.
 */
export const TRUCK_BOARD = { x: 0, z: 0.185, bottom: 0.58, width: 0.9, height: 0.66, thick: 0.05, rim: 0.04, mast: 0.02 } as const;

/** The number on a truck's board. */
export const TRUCK_NUMBER: SignSize = { size: 0.46, weight: 0.06 };

/** How far a board's face stands out of its rim. */
const FACE_PROUD = 0.01;

/** A truck's number on its board, read from in front and from behind: built from the foot of its mast, which stands on the truck's bed. */
export function buildTruckBoard(text: string): THREE.BufferGeometry {
  const { bottom, width, height, thick, rim, mast } = TRUCK_BOARD;
  const middle = bottom + height / 2;
  const out = thick / 2 + FACE_PROUD + PROUD;
  return merge([
    paint(rod([0, 0, 0], [0, bottom - rim + 0.01, 0], mast, 6), SIGNS.mast),
    part(box(width + 2 * rim, height + 2 * rim, thick), SIGNS.rim, { p: [0, middle, 0] }),
    part(box(width, height, thick + 2 * FACE_PROUD), SIGNS.board, { p: [0, middle, 0] }),
    part(upright(text, TRUCK_NUMBER), SIGNS.ink, { p: [0, middle, out] }),
    part(turnedBy(upright(text, TRUCK_NUMBER), Math.PI), SIGNS.ink, { p: [0, middle, -out] }),
  ]);
}

/** How the sand lies in the digger's bucket: how far short of the mouth's two edges and of the side plates it stops, how deep inside the mouth its edge is, and how far out of the mouth it is heaped. */
const SCOOPED = { inset: 0.008, clear: 0.01, sunk: 0.01, heaped: 0.14, steps: 4 } as const;

/** The sand in the digger's bucket when it is full: a heap over its mouth, in the bucket's own frame, to be drawn with the bucket. */
export function buildBucketSand(): THREE.BufferGeometry {
  const [cu, cv] = SCOOP.centre;
  const lip = (angle: number): [number, number] => [cu + Math.cos(angle) * SCOOP.inner, cv + Math.sin(angle) * SCOOP.inner];
  const [fu, fv] = lip(SCOOP.from);
  const [tu, tv] = lip(SCOOP.to);
  const chord = Math.hypot(tu - fu, tv - fv);
  // Along the mouth from one edge to the other, and out of it, away from the middle of the bucket's curve.
  const along = [(tu - fu) / chord, (tv - fv) / chord];
  const away = (fu - cu) * -along[1] + (fv - cv) * along[0] > 0 ? 1 : -1;
  const out = [-along[1] * away, along[0] * away];
  const across = SCOOP.half - (3 * SCOOP.side) / 4 - SCOOPED.clear;
  const { inset, sunk, heaped, steps } = SCOOPED;
  // Drawn as the bucket is, from its side, with the plates either side of it; then set in the bucket's frame.
  const rows = Array.from({ length: steps + 1 }, (_, i) =>
    Array.from({ length: steps + 1 }, (_, j): Vec3 => {
      const [a, b] = [(2 * i) / steps - 1, (2 * j) / steps - 1];
      const far = inset + ((chord - 2 * inset) * j) / steps;
      const high = -sunk + (heaped + sunk) * (1 - a * a) * (1 - b * b);
      return [fu + along[0] * far + out[0] * high, fv + along[1] * far + out[1] * high, a * across];
    }),
  );
  return paintGradient(skin(rows), SANDS.shade, SANDS.light).applyMatrix4(SIDE_ON);
}

// ---------------------------------------------------------------------------
// Crane Stack
// ---------------------------------------------------------------------------

/** Triangles turned, where they need it, to be seen from the side `towards` points to. */
function seenFrom(triangles: readonly Triangle[], towards: Vec3): Triangle[] {
  return triangles.map(([a, b, c]): Triangle => {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const facing = (uy * vz - uz * vy) * towards[0] + (uz * vx - ux * vz) * towards[1] + (ux * vy - uy * vx) * towards[2];
    return facing < 0 ? [a, c, b] : [a, b, c];
  });
}

const UPRIGHT = new THREE.Vector3(0, 1, 0);

/** A thin bar of a lattice from one point to another: three-sided and open-ended, for its ends are inside what it joins. */
function strut(from: Vec3, to: Vec3, radius: number): THREE.BufferGeometry {
  const along = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const length = along.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(UPRIGHT, along.normalize());
  const middle = new THREE.Vector3((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  return cylinder(radius, radius, length, 3, true).applyMatrix4(new THREE.Matrix4().compose(middle, turn, new THREE.Vector3(1, 1, 1)));
}

/**
 * The crane's jib, measured from the top of the mast with +z along the jib:
 * the height of the rail the trolley runs on, which is the middle line of the
 * jib's two lower chords; how far either side of the middle those chords are;
 * how far above them the top chord is; half the thickness of a chord; where
 * the jib begins, in front of the cab; between where and where the trolley
 * runs; where the jib ends; and how far back the counter-jib reaches.
 */
export const JIB = { rail: 0.6, half: 0.3, deep: 0.62, chord: 0.05, root: 0.95, near: 5.5, far: 21.2, tip: 21.7, back: 5.2 } as const;

/** The jib's lattice: how many bays of bracing it has, how thick a brace and a tie are, and where along the jib its two ties from the point over the cab take hold. */
const LACING = { bays: 20, brace: 0.025, tie: 0.03, holds: [8, 15] } as const;

/**
 * The crane's jib and counter-jib, to stand on the cab's turning ring: three
 * chords braced into a lattice the sky shows through, hung by ties from the
 * point over the cab, with a dark counterweight out behind the mast.
 */
export function buildJib(): THREE.BufferGeometry {
  const { rail, half, deep, chord, root, tip, back } = JIB;
  const { bays, brace, tie, holds } = LACING;
  const top = rail + deep;
  const thick = 2 * chord;
  const parts: THREE.BufferGeometry[] = [];
  // The chords: two below, which are the trolley's rails, and one above.
  for (const side of [-1, 1]) parts.push(part(box(thick, thick, tip - root), MACHINE.steel, { p: [side * half, rail, (root + tip) / 2] }));
  parts.push(part(box(thick, thick, tip - root), MACHINE.steel, { p: [0, top, (root + tip) / 2] }));
  // The bracing: up each side to the top chord and down again, bay by bay, and a tie across the foot of every bay.
  const first = root + chord;
  const bay = (tip - chord - first) / bays;
  for (let i = 0; i <= bays; i++) {
    const z = first + i * bay;
    parts.push(paint(strut([-half, rail, z], [half, rail, z], brace), MACHINE.shade));
    if (i === bays) break;
    const [low, high] = i % 2 === 0 ? [z, z + bay] : [z + bay, z];
    for (const side of [-1, 1]) parts.push(paint(strut([side * half, rail, low], [0, top, high], brace), MACHINE.steel));
  }
  for (const side of [-1, 1]) parts.push(paint(strut([side * half, rail, first], [0, top, first], brace), MACHINE.steel));
  parts.push(part(box(2 * half + thick, thick, thick), MACHINE.steel, { p: [0, rail, first] }));
  // The machinery deck beside the cab carries the jib's foot and the counter-jib's.
  const cab = CRANE_CAB.box;
  const inner = cab.x + cab.wide / 2 + 0.1;
  const deckBack = -0.4;
  const deckTop = rail + chord - 0.01;
  parts.push(part(box(half + 0.15 - inner, deckTop - CRANE_CAB.ring, first + chord - deckBack), MACHINE.shade, { p: [(inner + half + 0.15) / 2, (CRANE_CAB.ring + deckTop) / 2, (deckBack + first + chord) / 2] }));
  // The counter-jib: two chords out behind the cab, tied across, and the counterweight at their end.
  const behind = deckBack + chord;
  for (const side of [-1, 1]) parts.push(part(box(thick, thick, back + behind), MACHINE.steel, { p: [side * half, rail, (behind - back) / 2] }));
  parts.push(part(box(2 * half + thick, thick, thick), MACHINE.steel, { p: [0, rail, deckBack] }));
  for (const z of [-1.2, -2.1, -3]) parts.push(paint(strut([-half, rail, z], [half, rail, z], brace), MACHINE.shade));
  const weight = { wide: 0.8, high: 0.6, long: 1.2 };
  parts.push(part(box(weight.wide, weight.high, weight.long), MACHINE.weight, { p: [0, rail, -back + weight.long / 2] }));
  // The ties: from the point over the cab down to the top chord, and back to the counterweight.
  const apex: Vec3 = [0, CRANE_CAB.apex, 0];
  for (const z of holds) parts.push(paint(rod(apex, [0, top, z], tie, 4), MACHINE.steel));
  parts.push(paint(rod(apex, [0, rail + weight.high / 2, -back + weight.long], tie, 4), MACHINE.steel));
  return merge(parts);
}

/** The trolley: how far under the rail's line its sheave hangs, which is where the cable begins. */
export const TROLLEY = { drop: 0.3 } as const;

/** The trolley that runs along the jib: built round a point on the rail's line, gripping both chords, with the cable's sheave under it. */
export function buildTrolley(): THREE.BufferGeometry {
  const { half, chord } = JIB;
  const [out, plate, long] = [half + chord + 0.02, 0.04, 0.5];
  const sheave = 0.08;
  return merge([
    part(box(2 * (out + plate), 0.08, long), MACHINE.shade, { p: [0, -chord - 0.05, 0] }),
    ...[-1, 1].map((side) => part(box(plate, chord + 0.14, long), MACHINE.steel, { p: [side * (out + plate / 2), (chord - 0.14) / 2, 0] })),
    part(wheel(sheave, 0.16, 8), MACHINE.weight, { p: [0, -TROLLEY.drop + sheave, 0] }),
  ]);
}

/** One metre of the crane's cable, hanging straight down from its origin: stretched to as much as is let out. */
export function buildCable(): THREE.BufferGeometry {
  return paint(rod([0, 0, 0], [0, -1, 0], 0.015, 4), MACHINE.weight);
}

/** The hook: how far under the cable's end the top of what it lifts hangs. */
export const HOOK = { drop: 0.5 } as const;

/** The crane's hook, hanging from the end of the cable: a yellow block, a dark hook, and a yellow lifting plate on two chains that sits on the block it carries. Far bigger than a real one, for it is what the arrows move, and is seen from across the yard. */
export function buildHook(): THREE.BufferGeometry {
  const plate = { round: 0.46, thick: 0.1 };
  const eye = { round: 0.07, thick: 0.022, at: -0.27 };
  const top = -HOOK.drop + plate.thick;
  return merge([
    part(box(0.44, 0.2, 0.3), MACHINE.steel, { p: [0, -0.1, 0] }),
    part(torus(eye.round, eye.thick, 10, 4, Math.PI * 1.5), MACHINE.weight, { r: [0, 0, Math.PI / 2], p: [0, eye.at, 0] }),
    ...[-1, 1].map((side) => paint(rod([0, eye.at - eye.round, 0], [side * 0.36, top, 0], 0.025, 4), MACHINE.weight)),
    part(cylinder(plate.round, plate.round, plate.thick, 12), MACHINE.steel, { p: [0, -HOOK.drop + plate.thick / 2, 0] }),
  ]);
}

/**
 * A building block: how wide and deep every shape is, how high each is, and
 * the size of an arch's doorway. A cube is as high as it is wide and a brick
 * half that, so two bricks stand as high as a cube.
 */
export const BLOCK_SIZE = { wide: 1.2, deep: 1.2, high: { cube: 1.2, brick: 0.6, drum: 1.2, arch: 1.2, roof: 0.8 }, door: { wide: 0.6, high: 0.75 } } as const;

/** How round a block's edges are, and how high up its sides its darker foot goes: the line that shows where one block ends and the next begins. */
const BLOCK_EDGE = { round: 0.08, foot: 0.07, bevel: 0.06 } as const;

/** The little window in a roof block's gable: half its width, and from what height to what height it goes. */
const ATTIC = { half: 0.15, low: 0.16, high: 0.42 } as const;

/** How high a tower of blocks stands. */
export function stackHeight(shapes: readonly BlockShape[]): number {
  return shapes.reduce((sum, shape) => sum + BLOCK_SIZE.high[shape], 0);
}

/** A roof block: a gable with a little dark window in each end. */
function roofBlock(main: string, shade: string): THREE.BufferGeometry {
  const [x, z, h] = [BLOCK_SIZE.wide / 2, BLOCK_SIZE.deep / 2, BLOCK_SIZE.high.roof];
  const light: Triangle[] = [
    ...seenFrom(face([-x, 0, -z], [-x, 0, z], [0, h, z], [0, h, -z]), [-1, 1, 0]),
    ...seenFrom(face([x, 0, -z], [x, 0, z], [0, h, z], [0, h, -z]), [1, 1, 0]),
    ...seenFrom(face([-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]), [0, -1, 0]),
  ];
  const dark: Triangle[] = [];
  for (const end of [-1, 1]) {
    const at = end * z;
    const [left, right, ridge]: Vec3[] = [
      [-x, 0, at],
      [x, 0, at],
      [0, h, at],
    ];
    const [a, b, c, d]: Vec3[] = [
      [-ATTIC.half, ATTIC.low, at],
      [ATTIC.half, ATTIC.low, at],
      [ATTIC.half, ATTIC.high, at],
      [-ATTIC.half, ATTIC.high, at],
    ];
    // The gable, round its window: under it, to its right, to its left and over it.
    const gable: Triangle[] = [
      [left, right, b],
      [left, b, a],
      [right, ridge, c],
      [right, c, b],
      [ridge, left, d],
      [left, a, d],
      [ridge, d, c],
    ];
    light.push(...seenFrom(gable, [0, 0, end]));
    dark.push(...seenFrom(face(a, b, c, d), [0, 0, end]));
  }
  return merge([paint(solid(light), main), paint(solid(dark), shade)]);
}

/** An arch block: a doorway with a round top right through it from front to back, darker inside. */
function archBlock(main: string, shade: string): THREE.BufferGeometry {
  const [x, h, deep] = [BLOCK_SIZE.wide / 2, BLOCK_SIZE.high.arch, BLOCK_SIZE.deep];
  const door = BLOCK_SIZE.door;
  const round = door.wide / 2;
  const spring = door.high - round;
  const outline = new THREE.Shape();
  outline.moveTo(-x, 0);
  outline.lineTo(-round, 0);
  outline.lineTo(-round, spring);
  outline.absarc(0, spring, round, Math.PI, 0, true);
  outline.lineTo(round, 0);
  outline.lineTo(x, 0);
  outline.lineTo(x, h);
  outline.lineTo(-x, h);
  outline.closePath();
  const inside = (middle: THREE.Vector3) => Math.abs(middle.x) < round + 0.001 && middle.y < door.high + 0.001 && Math.abs(middle.z) < deep / 2 - 0.001;
  return paintFaces(extrude(outline, deep, 0, 8), (middle) => (inside(middle) ? shade : main));
}

/** One building block, standing on the ground round the origin: its base flat to stand on and, but for a roof, its top flat to build on. */
export function buildBlock(shape: BlockShape, colour: BlockColour): THREE.BufferGeometry {
  const { main, shade } = BLOCKS[colour];
  const { wide, deep, high } = BLOCK_SIZE;
  const { round, foot, bevel } = BLOCK_EDGE;
  const footed = (geometry: THREE.BufferGeometry) => paintFaces(geometry, (middle) => (middle.y < foot ? shade : main));
  if (shape === "roof") return roofBlock(main, shade);
  if (shape === "arch") return archBlock(main, shade);
  if (shape === "drum") {
    const [out, top] = [wide / 2, high.drum];
    return footed(
      turned(
        [
          [0, 0],
          [out - bevel, 0],
          [out, bevel],
          [out, top - bevel],
          [out - bevel, top],
          [0, top],
        ],
        12,
      ),
    );
  }
  return footed(at(softBox(wide, high[shape], deep, round, 1), { p: [0, high[shape] / 2, 0] }));
}

/**
 * The board that shows the tower to build: how wide and high its sheet is,
 * how high the sheet's foot is off the ground, how thick the sheet is and how
 * wide its frame; how far its shelf sticks out in front; how much smaller
 * than life the little blocks on the shelf are, across, up and front to back;
 * and how far it is from one little tower to the next.
 */
export const PLAN_BOARD = { wide: 3.4, high: 2.5, foot: 0.9, thick: 0.06, frame: 0.1, shelf: 0.42, scale: [0.6, 0.6, 0.25], pitch: 0.95 } as const;

/** The plan board, facing +z: a pale sheet in a timber frame on two legs, with a shelf along its foot for the little blocks of the picture. */
export function buildPlanBoard(): THREE.BufferGeometry {
  const { wide, high, foot, thick, frame, shelf } = PLAN_BOARD;
  const top = foot + high;
  return merge([
    part(box(wide, high, thick), PLAN.sheet, { p: [0, foot + high / 2, 0] }),
    ...[-1, 1].map((side) => part(box(frame, top + frame, frame), PLAN.frame, { p: [side * (wide / 2 + frame / 2), (top + frame) / 2, 0] })),
    part(box(wide, frame, frame), PLAN.frame, { p: [0, top + frame / 2, 0] }),
    part(box(wide + 2 * frame - 0.04, 0.06, thick + shelf), PLAN.shelf, { p: [0, foot - 0.03, shelf / 2] }),
  ]);
}

/** Where a little block of the picture stands on the plan board's shelf: the middle of its foot, in a picture of `towers` towers, in tower `tower` counted from the left, on the blocks `below` it. */
export function planSpot(towers: number, tower: number, below: readonly BlockShape[]): Vec3 {
  const { foot, thick, scale, pitch } = PLAN_BOARD;
  return [(tower - (towers - 1) / 2) * pitch, foot + scale[1] * stackHeight(below), thick / 2 + 0.04 + (BLOCK_SIZE.deep * scale[2]) / 2];
}

/** The little blocks of a picture, to be drawn with the plan board: every block of every tower at the picture's size, on its own spot on the shelf. Nothing for a picture with no towers. */
export function buildPlanPicture(plan: readonly (readonly { shape: BlockShape; colour: BlockColour }[])[]): THREE.BufferGeometry {
  const little: THREE.BufferGeometry[] = [];
  plan.forEach((tower, t) => {
    tower.forEach((block, level) => {
      const below = tower.slice(0, level).map((each) => each.shape);
      little.push(at(buildBlock(block.shape, block.colour), { p: planSpot(plan.length, t, below), s: [...PLAN_BOARD.scale] }));
    });
  });
  if (little.length === 0) return new THREE.BufferGeometry();
  const picture = merge(little);
  for (const each of little) each.dispose();
  return picture;
}

/** A mark on the ground at a stop of the hook: half its width, and how wide the yellow edge of a building pad is. */
export const STOP_MARK = { half: 0.68, edge: 0.08 } as const;

/** The mark at a stop of the hook: a pale square in the yard where a block waits, or a concrete pad edged in yellow where a tower goes up. */
export function buildStopMark(kind: "yard" | "pad"): THREE.BufferGeometry {
  const { half, edge } = STOP_MARK;
  if (kind === "yard") return paint(solid(patch(-half, half, -half, half, FLAT)), PLAN.yard);
  const inner = half - edge;
  return merge([
    paint(solid(patch(-inner, inner, -inner, inner, FLAT)), PLAN.pad),
    paint(
      solid([...patch(-half, half, -half, -inner, FLAT), ...patch(-half, half, inner, half, FLAT), ...patch(-half, -inner, -inner, inner, FLAT), ...patch(inner, half, -inner, inner, FLAT)]),
      PLAN.edge,
    ),
  ]);
}

// ---------------------------------------------------------------------------
// Bridge Builder
// ---------------------------------------------------------------------------

/** How far over a plank's deck its notches and its number lie, so neither flickers against the timber. */
const LAID = 0.006;

/**
 * A ditch across the new road: half its length, from fence to fence; how wide
 * the timber board along each edge is; and how wide its dark edge and the mud
 * inside that are, before the water down its middle.
 */
export const DITCH = { half: 3.97, board: 0.14, deep: 0.15, mud: 0.4 } as const;

/**
 * A ditch `width` steps wide, drawn flat on the road from its near edge at
 * z = 0 to its far edge at z = width: the digger rolls over the place at the
 * height of the road, so the ditch is a picture of one and not a hole.
 */
export function buildDitch(width: number): THREE.BufferGeometry {
  const { half, board, deep, mud } = DITCH;
  const strip = (from: number, to: number) => patch(-half, half, from, to, FLAT);
  const shore = deep + mud;
  return merge([
    paint(solid([...strip(-board, 0), ...strip(width, width + board)]), DITCHES.edge),
    paint(solid([...strip(0, deep), ...strip(width - deep, width)]), DITCHES.deep),
    paint(solid([...strip(deep, shore), ...strip(width - shore, width - deep)]), DITCHES.mud),
    paint(solid(strip(shore, width - shore)), DITCHES.water),
  ]);
}

/**
 * A plank laid over a ditch: half its width, across the road; the height of
 * its deck; the gap between one of its boards and the next; and the notch cut
 * into each side for every step of its length: how wide it is along the
 * plank, and how deep into the plank it points.
 */
export const PLANK = { half: 3.85, top: 0.07, gap: 0.02, notch: { wide: 0.3, deep: 0.26 } } as const;

/** The number written on a plank. */
export const PLANK_NUMBER: SignSize = { size: 0.62, weight: 0.075 };

/**
 * A plank `length` steps long, from z = 0 to z = length: a deck right across
 * the road, a board to every step in two timbers by turns, a notch in each
 * side for every step, and, if asked for, its length written on its first
 * step to be read coming up the road.
 */
export function buildPlank(length: number, numbered: boolean): THREE.BufferGeometry {
  const { half, top, gap, notch } = PLANK;
  const decks: [Triangle[], Triangle[]] = [[], []];
  const sides: Triangle[] = [];
  const notches: Triangle[] = [];
  for (let step = 0; step < length; step++) {
    const from = step === 0 ? 0 : step + gap / 2;
    const to = step === length - 1 ? length : step + 1 - gap / 2;
    decks[step % 2].push(...patch(-half, half, from, to, top));
    sides.push(
      ...seenFrom(face([-half, 0, from], [-half, 0, to], [-half, top, to], [-half, top, from]), [-1, 0, 0]),
      ...seenFrom(face([half, 0, from], [half, 0, to], [half, top, to], [half, top, from]), [1, 0, 0]),
      ...seenFrom(face([-half, 0, from], [half, 0, from], [half, top, from], [-half, top, from]), [0, 0, -1]),
      ...seenFrom(face([-half, 0, to], [half, 0, to], [half, top, to], [-half, top, to]), [0, 0, 1]),
    );
    const middle = step + 0.5;
    for (const side of [-1, 1]) {
      const cut: Triangle = [
        [side * half, top + LAID, middle - notch.wide / 2],
        [side * half, top + LAID, middle + notch.wide / 2],
        [side * (half - notch.deep), top + LAID, middle],
      ];
      notches.push(...seenFrom([cut], [0, 1, 0]));
    }
  }
  const parts = [paint(solid(decks[0]), PLANKS.light), paint(solid(sides), PLANKS.side), paint(solid(notches), PLANKS.notch)];
  if (decks[1].length > 0) parts.push(paint(solid(decks[1]), PLANKS.dark));
  if (numbered) parts.push(paint(written(String(length), PLANK_NUMBER, Math.PI, [0, top + LAID, 0.5]), PLANKS.ink));
  return merge(parts);
}

/** Hazel's measuring rod: half its width, and how high it stands, which is over a plank laid beside it. */
export const RULER = { half: 0.15, top: 0.1 } as const;

/** The measuring rod, `steps` steps long from z = 0: a band to every step, red and white by turns, to count a ditch's width by. */
export function buildRuler(steps: number): THREE.BufferGeometry {
  const { half, top } = RULER;
  const bands: [Triangle[], Triangle[]] = [[], []];
  for (let step = 0; step < steps; step++) {
    const band = bands[step % 2];
    band.push(
      ...patch(-half, half, step, step + 1, top),
      ...seenFrom(face([-half, 0, step], [-half, 0, step + 1], [-half, top, step + 1], [-half, top, step]), [-1, 0, 0]),
      ...seenFrom(face([half, 0, step], [half, 0, step + 1], [half, top, step + 1], [half, top, step]), [1, 0, 0]),
    );
    if (step === 0) band.push(...seenFrom(face([-half, 0, 0], [half, 0, 0], [half, top, 0], [-half, top, 0]), [0, 0, -1]));
    if (step === steps - 1) band.push(...seenFrom(face([-half, 0, steps], [half, 0, steps], [half, top, steps], [-half, top, steps]), [0, 0, 1]));
  }
  const parts = [paint(solid(bands[0]), ROD.red)];
  if (bands[1].length > 0) parts.push(paint(solid(bands[1]), ROD.white));
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Weighbridge
// ---------------------------------------------------------------------------

/** The scale's beam: how thick and how high each of its two rails is, how far past the pans' pins they run, and the size of the boss each has round the axle. */
const BEAM = { thick: 0.06, high: 0.1, over: 0.05, boss: 0.09, pin: 0.035 } as const;

/**
 * The beam of the scale, built round its pivot: two yellow rails, one either
 * side of the frame's housing, each with a boss where the axle passes
 * through it, and a dark pin across each end for a pan to hang from.
 */
export function buildScaleBeam(): THREE.BufferGeometry {
  const { beamHalf, housing, axle } = SCALE_FRAME;
  const { thick, high, over, boss, pin } = BEAM;
  const at = (housing + axle) / 2 + 0.01;
  return merge([
    ...[-1, 1].flatMap((side) => [
      part(box(2 * (beamHalf + over), high, thick), MACHINE.steel, { p: [0, 0, side * at] }),
      part(wheel(boss, thick + 0.01, 8, "z"), MACHINE.steel, { p: [0, 0, side * at] }),
      paint(rod([side * beamHalf, 0, -axle], [side * beamHalf, 0, axle], pin, 6), MACHINE.weight),
    ]),
  ]);
}

/** A pan of the scale: how thick its plate is, how thick a hanger, and how far from the pin's middle each hanger leaves the pin and meets the plate. */
const PAN = { plate: 0.04, hanger: 0.015, top: 0.27, foot: 0.47 } as const;

/**
 * A pan of the scale, built from the pin it hangs on: a round steel plate
 * whose top is `hang` under the pin, on a hanger in front and one behind, so
 * the load between them is seen from the side.
 */
export function buildScalePan(): THREE.BufferGeometry {
  const { pan, hang } = SCALE_FRAME;
  const { plate, hanger, top, foot } = PAN;
  return merge([
    part(cylinder(pan, pan, plate, 16), WEIGH.pan, { p: [0, -hang - plate / 2, 0] }),
    ...[-1, 1].map((side) => paint(rod([0, 0, side * top], [0, -hang, side * foot], hanger, 4), WEIGH.hanger)),
  ]);
}

/**
 * The weights: a brick and a big block, each as wide (along the beam), high
 * and deep as given, a big block being two bricks high; how far it is from
 * one to the next in a row on a pan; and how far round and how high a sack is.
 */
export const WEIGHTS = { brick: { wide: 0.15, high: 0.13, deep: 0.3 }, block: { wide: 0.15, high: 0.26, deep: 0.3 }, pitch: 0.17, sack: { round: 0.2, high: 0.44 } } as const;

/** Where one of `count` weights stands in its row on a pan: the middle of its foot, measured from the pan's pin. */
export function panSpot(count: number, index: number): Vec3 {
  return [(index - (count - 1) / 2) * WEIGHTS.pitch, -SCALE_FRAME.hang, 0];
}

/** A load of `count` bricks in a row on a pan, to be counted: one for each brick the load weighs. */
export function buildPanBricks(count: number): THREE.BufferGeometry {
  const { wide, high, deep } = WEIGHTS.brick;
  return merge(
    Array.from({ length: count }, (_, i) => {
      const [x, y, z] = panSpot(count, i);
      return part(box(wide, high, deep), BRICKS[i % BRICKS.length], { p: [x, y + high / 2, z] });
    }),
  );
}

/** A load of `count` big blocks in a row on a pan: dark iron, each with a paler line round it at the height of one brick, for it weighs two. */
export function buildPanBlocks(count: number): THREE.BufferGeometry {
  const { wide, high, deep } = WEIGHTS.block;
  const line = { proud: 0.004, high: 0.02 };
  return merge(
    Array.from({ length: count }, (_, i) => {
      const [x, y, z] = panSpot(count, i);
      return [
        part(box(wide, high, deep), WEIGH.block, { p: [x, y + high / 2, z] }),
        part(box(wide + 2 * line.proud, line.high, deep + 2 * line.proud), WEIGH.line, { p: [x, y + WEIGHTS.brick.high, z] }),
      ];
    }).flat(),
  );
}

/** A sack on a pan, for a load whose weight is not told: round and full below, tied in at its neck. */
export function buildSack(): THREE.BufferGeometry {
  const { round, high } = WEIGHTS.sack;
  const floor = -SCALE_FRAME.hang;
  const neck = { round: 0.075, at: high - 0.08 };
  const cloth = turned(
    [
      [0, 0],
      [round * 0.75, 0],
      [round, 0.08],
      [round, 0.19],
      [round * 0.8, 0.28],
      [neck.round, neck.at - 0.015],
      [neck.round, neck.at + 0.015],
      [0.11, high],
      [0, high - 0.03],
    ],
    10,
  );
  return merge([part(cloth, WEIGH.sack, { p: [0, floor, 0] }), part(cylinder(neck.round + 0.008, neck.round + 0.008, 0.03, 8, true), WEIGH.tie, { p: [0, floor + neck.at, 0] })]);
}

/**
 * The little truck that stands on the scale's other pan, side on: half its
 * length and half its width; how high its bed is over the plate; where along
 * it the first column of bricks stands and how far it is to the next; and how
 * many columns and layers of bricks it holds.
 */
export const PAN_TRUCK = { half: 0.42, across: 0.17, bed: 0.13, first: -0.335, pitch: 0.155, columns: 4, layers: 3 } as const;

/** The little truck on a pan, measured from the pan's pin: a blue cab at one end and a flat open bed behind it, on four wheels. */
export function buildPanTruck(): THREE.BufferGeometry {
  const { half, across, bed } = PAN_TRUCK;
  const floor = -SCALE_FRAME.hang;
  const cab = { from: 0.215, low: 0.05, high: 0.36 };
  const tyre = { round: 0.06, wide: 0.05 };
  const parts = [
    part(box(cab.from + half, 0.04, 2 * across), LORRY.bed, { p: [(cab.from - half) / 2, floor + bed - 0.02, 0] }),
    part(box(2 * half - 0.06, 0.05, 0.16), LORRY.shade, { p: [0, floor + 0.07, 0] }),
    part(box(half - cab.from, cab.high - cab.low, 2 * across), LORRY.body, { p: [(cab.from + half) / 2, floor + (cab.high + cab.low) / 2, 0] }),
    part(box(0.01, 0.1, 2 * across - 0.08), LORRY.glass, { p: [half + 0.002, floor + 0.28, 0] }),
  ];
  for (const side of [-1, 1]) {
    parts.push(part(box(0.11, 0.09, 0.01), LORRY.glass, { p: [cab.from + 0.105, floor + 0.28, side * (across + 0.002)] }));
    for (const x of [-0.28, 0.3]) parts.push(part(wheel(tyre.round, tyre.wide, 8, "z"), LORRY.tyre, { p: [x, floor + tyre.round, side * (across - tyre.wide / 2)] }));
  }
  return merge(parts);
}

/** Where a brick stands on the little truck's bed: the middle of its foot, measured from the pan's pin. A layer fills along the bed before the next begins. */
export function truckBrickSpot(index: number): Vec3 {
  const { bed, first, pitch, columns } = PAN_TRUCK;
  return [first + (index % columns) * pitch, -SCALE_FRAME.hang + bed + Math.floor(index / columns) * WEIGHTS.brick.high, 0];
}

/** The first `count` bricks loaded on the little truck. */
export function buildTruckBricks(count: number): THREE.BufferGeometry {
  const { wide, high, deep } = WEIGHTS.brick;
  return merge(
    Array.from({ length: count }, (_, i) => {
      const [x, y, z] = truckBrickSpot(i);
      return part(box(wide, high, deep), BRICKS[(i + Math.floor(i / PAN_TRUCK.columns)) % BRICKS.length], { p: [x, y + high / 2, z] });
    }),
  );
}

// ---------------------------------------------------------------------------
// Ramp Roll
// ---------------------------------------------------------------------------

/** The ramp's board: how long it is, half its width, and how thick. */
export const RAMP_BOARD = { length: 2.75, half: 0.42, thick: 0.05 } as const;

/** The lip down each side of the ramp's board, which keeps the barrel on it: how wide it is and how high it stands. */
const LIP = { wide: 0.06, high: 0.11 } as const;

/** The ramp's board, lying flat and reaching back along -z from its hinge at the origin: tilted about that hinge, its top end rests on the pegs. */
export function buildRampBoard(): THREE.BufferGeometry {
  const { length, half, thick } = RAMP_BOARD;
  const inner = half - LIP.wide;
  return merge([
    part(box(2 * inner, thick, length), ROLL.board, { p: [0, thick / 2, -length / 2] }),
    ...[-1, 1].map((side) => part(box(LIP.wide, LIP.high, length), ROLL.lip, { p: [side * (half - LIP.wide / 2), LIP.high / 2, -length / 2] })),
  ]);
}

/** How far the ramp's board is tilted up from the ground when its top end rests on the pegs of a notch, counted from 1. */
export function rampTilt(notch: number): number {
  const height = RAMP_FRAME.notches[notch - 1];
  return Math.atan2(height, RAMP_RUN.foot) + Math.asin(RAMP_FRAME.peg / Math.hypot(RAMP_RUN.foot, height));
}

/** The barrel: how far round it is, and half its length. */
export const BARREL = { radius: 0.26, half: 0.32 } as const;

/** Where the barrel's two darker bands are, measured from its middle, and how many sides its round has. */
const HOOPS = { from: 0.16, to: 0.22, sides: 12 } as const;

/** The barrel, lying on its side round the origin with its axle across the ramp: blue, with two darker bands, and each end in quarters, light and dark by turns, so its rolling shows. */
export function buildBarrel(): THREE.BufferGeometry {
  const { radius, half } = BARREL;
  const { from, to, sides } = HOOPS;
  // Turned standing up, banded by height, then laid on its side.
  const standing = turned(
    [
      [radius, -half],
      [radius, -to],
      [radius, -from],
      [radius, from],
      [radius, to],
      [radius, half],
    ],
    sides,
  );
  const shell = paintFaces(standing, (middle) => (Math.abs(middle.y) > from && Math.abs(middle.y) < to ? ROLL.band : ROLL.drum)).rotateZ(-Math.PI / 2);
  const quarters: [Triangle[], Triangle[]] = [[], []];
  for (const side of [-1, 1]) {
    const rim = (k: number): Vec3 => [side * half, radius * Math.cos((k * 2 * Math.PI) / sides), radius * Math.sin((k * 2 * Math.PI) / sides)];
    for (let k = 0; k < sides; k++) quarters[Math.floor((4 * k) / sides) % 2].push(...seenFrom([[[side * half, 0, 0], rim(k), rim(k + 1)]], [side, 0, 0]));
  }
  return merge([shell, paint(solid(quarters[0]), ROLL.capLight), paint(solid(quarters[1]), ROLL.capDark)]);
}

/**
 * The cart at the end of the run: half the room between its sides; how thick
 * a side is; how high its floor is; how high a side stands over the floor;
 * how long it is; and how big its wheels are. Both ends are open.
 */
export const CART = { inner: 0.4, wall: 0.03, floor: 0.04, side: 0.2, long: 1, wheel: 0.12 } as const;

/** The cart, standing on the run round the origin, the run passing through it along z: a low yellow floor between two sides, open at both ends for the barrel to roll in, on four dark wheels. */
export function buildCart(): THREE.BufferGeometry {
  const { inner, wall, floor, side, long, wheel: tyre } = CART;
  const out = inner + wall;
  const top = floor + side;
  // The floor clears the ground by a finger, and a darker rail caps each side.
  const lift = 0.01;
  const rail = { wide: 0.05, high: 0.03 };
  const rim = { wide: 0.06, gap: 0.02 };
  const parts = [part(box(2 * out, floor - lift, long), ROLL.cart, { p: [0, (floor + lift) / 2, 0] })];
  for (const s of [-1, 1]) {
    const x = s * (inner + wall / 2);
    parts.push(part(box(wall, top - rail.high - lift, long), ROLL.cart, { p: [x, (top - rail.high + lift) / 2, 0] }));
    parts.push(part(box(rail.wide, rail.high, long), ROLL.cartShade, { p: [x, top - rail.high / 2, 0] }));
    for (const end of [-1, 1]) {
      parts.push(part(box(rail.wide, top - lift, rail.wide), ROLL.cartShade, { p: [x, (top + lift) / 2, end * (long / 2 - rail.wide / 2)] }));
      const hub: Vec3 = [s * (out + rim.gap + rim.wide / 2), tyre, end * 0.3];
      const outside = s * (out + rim.gap + rim.wide);
      const outwards: Vec3 = [0, 0, (-s * Math.PI) / 2];
      parts.push(part(wheel(tyre, rim.wide, 8, "x", true), ROLL.wheel, { p: hub }));
      parts.push(part(disc(tyre, 8), ROLL.wheel, { r: outwards, p: [outside, tyre, end * 0.3] }));
      parts.push(part(disc(tyre * 0.42, 6), ROLL.hub, { r: outwards, p: [outside + s * 0.003, tyre, end * 0.3] }));
    }
  }
  return merge(parts);
}

/** The marks on the run: half the length of a stop line, across the run; how wide a line is; and how far to the side of the run's middle the middle of each number lies. */
export const ROLL_MARKS = { half: 0.72, wide: 0.12, number: 1.45 } as const;

/** The numbers beside the stop lines. */
export const ROLL_NUMBER: SignSize = { size: 0.6, weight: 0.07 };

/**
 * The marks painted on the run, measured from the foot of the ramp with +z
 * down the run: a line across it where the barrel stops from each of the
 * first `notches` notches, and that notch's number beside the line, on the
 * side Milo stands. Each number is painted to be read from `reader`, a spot
 * on the ground in the same frame, with its top away from that spot; with no
 * reader named they are read square across the run from Milo's side.
 */
export function buildRollMarks(notches: number, reader?: readonly [x: number, z: number]): THREE.BufferGeometry {
  const { half, wide, number } = ROLL_MARKS;
  const lines: Triangle[] = [];
  const parts: THREE.BufferGeometry[] = [];
  for (let notch = 1; notch <= notches; notch++) {
    const stop = rollDistance(notch);
    lines.push(...patch(-half, half, stop - wide / 2, stop + wide / 2, FLAT));
    // Writing laid flat and not turned has its top towards -z; turned by `yaw` its top is towards (-sin yaw, -cos yaw).
    const yaw = reader ? Math.atan2(reader[0] + number, reader[1] - stop) : -Math.PI / 2;
    parts.push(paint(written(String(notch), ROLL_NUMBER, yaw, [-number, FLAT, stop]), ROLL.mark));
  }
  return merge([paint(solid(lines), ROLL.mark), ...parts]);
}

/** The gauge on the ramp's post: how wide and thick its board is, and from what height to what height it goes. */
export const GAUGE = { wide: 0.18, thick: 0.03, low: 0.22, high: 1.28 } as const;

/** The numbers on the gauge. */
export const GAUGE_NUMBER: SignSize = { size: 0.13, weight: 0.02 };

/**
 * The gauge that numbers the ramp's notches, in the ramp's own frame: a pale
 * board on the outside of the post nearest Milo, each notch's number beside
 * its pegs. It numbers the lowest `count` notches and leaves the board bare
 * above them, so that a round whose ramp goes no higher than its third notch
 * does not show a 4 and a 5 it cannot be set on.
 */
export function buildNotchGauge(count: number = RAMP_FRAME.notches.length): THREE.BufferGeometry {
  const { across, post, notches } = RAMP_FRAME;
  const front = -across - post - GAUGE.thick;
  const along = -RAMP_RUN.foot / 2;
  return merge([
    part(box(GAUGE.thick, GAUGE.high - GAUGE.low, GAUGE.wide), ROLL.gauge, { p: [front + GAUGE.thick / 2, (GAUGE.low + GAUGE.high) / 2, along] }),
    ...notches.slice(0, count).map((height, i) => paint(centredAt(turnedBy(upright(String(i + 1), GAUGE_NUMBER), -Math.PI / 2), [front - PROUD, height, along]), ROLL.ink)),
  ]);
}

// ---------------------------------------------------------------------------
// Pipe Tunnels
// ---------------------------------------------------------------------------

/**
 * A tile of the pipe yard: half the width of its concrete slab and how high
 * the slab is; how thick its pipes are, as a radius, lying half sunk in the
 * slab; the radius of the collar near the end of each arm and of the joint
 * where arms meet; half the width of the window along a pipe's crown and how
 * far out along an arm it runs; and how far an arm reaches, which is the edge
 * of the tile's own square.
 */
export const PIPE_TILE = { half: 0.76, high: 0.06, pipe: 0.2, collar: 0.235, hub: 0.25, window: 0.07, glass: 0.64, reach: PIPE_YARD.cell / 2 } as const;

/** Between where and where along its arm a collar lies, how many flat faces a half pipe has round its crown, and how far a window lies over the crown and the water over the window. */
const PIPE_FIT = { from: 0.66, to: 0.74, facets: 6, lift: 0.008 } as const;

/** One corner of a half pipe: where it is, and which way its skin looks there. */
interface Seam {
  p: Vec3;
  n: Vec3;
}

/**
 * The upper half of a round pipe lying along +z from `from` to `to`, its
 * middle line at height 0 and its crown smooth: flat across its far end, or
 * across both ends, if asked for. Not painted yet.
 */
function halfPipe(radius: number, from: number, to: number, ends: "open" | "far" | "both"): THREE.BufferGeometry {
  const { facets } = PIPE_FIT;
  const positions: number[] = [];
  const normals: number[] = [];
  const add = (...seams: Seam[]) => {
    for (const seam of seams) {
      positions.push(...seam.p);
      normals.push(...seam.n);
    }
  };
  const round = (k: number, z: number): Seam => {
    const angle = (k * Math.PI) / facets;
    return { p: [radius * Math.cos(angle), radius * Math.sin(angle), z], n: [Math.cos(angle), Math.sin(angle), 0] };
  };
  const flat = (k: number, z: number, facing: number): Seam => ({ p: round(k, z).p, n: [0, 0, facing] });
  for (let k = 0; k < facets; k++) {
    add(round(k, from), round(k + 1, from), round(k + 1, to), round(k, from), round(k + 1, to), round(k, to));
    if (ends !== "open") add({ p: [0, 0, to], n: [0, 0, 1] }, flat(k, to, 1), flat(k + 1, to, 1));
    if (ends === "both") add({ p: [0, 0, from], n: [0, 0, -1] }, flat(k + 1, from, -1), flat(k, from, -1));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/** The turn about the upright line that points +z out of a tile through one of its sides: north, east, south or west. */
function turnOut(side: Side4): number {
  return ((2 - side) * Math.PI) / 2;
}

/** The strips along the crowns of a tile's pipes, at one height: a square over the middle of the tile, and a strip out along every open arm. */
function crownStrips(sides: readonly Side4[], y: number): Triangle[] {
  const { window: half, glass } = PIPE_TILE;
  const strips = patch(-half, half, -half, half, y);
  for (const side of sides) {
    if (side === 0) strips.push(...patch(-half, half, -glass, -half, y));
    if (side === 1) strips.push(...patch(half, glass, -half, half, y));
    if (side === 2) strips.push(...patch(-half, half, half, glass, y));
    if (side === 3) strips.push(...patch(-glass, -half, -half, half, y));
  }
  return strips;
}

/**
 * A tile of the pipe yard before it is turned, standing on the ground round
 * the origin: a concrete slab, gold while it is the tile to turn, with an
 * orange pipe half sunk in it out to every side `openings()` gives its kind,
 * a collar near each arm's end, and a dark window along the pipes' crowns.
 */
export function buildPipeTile(kind: PipeKind, look: "plain" | "glow"): THREE.BufferGeometry {
  const { half, high, pipe, collar, hub, reach } = PIPE_TILE;
  const parts = [part(lidless(2 * half, high, 2 * half), look === "glow" ? PIPEWORK.lit : PIPEWORK.slab, { p: [0, high / 2, 0] })];
  const sides = openings({ kind, turn: 0 });
  if (sides.length === 0) return merge(parts);
  for (const side of sides) {
    const lying: Transform = { r: [0, turnOut(side), 0], p: [0, high, 0] };
    parts.push(part(halfPipe(pipe, 0, reach, "far"), PIPEWORK.pipe, lying));
    parts.push(part(halfPipe(collar, PIPE_FIT.from, PIPE_FIT.to, "both"), PIPEWORK.collar, lying));
  }
  // Where the arms do not run straight through, they meet in a round joint as high as their crowns.
  const through = sides.length === 2 && sides[1] - sides[0] === 2;
  if (!through) {
    parts.push(part(cylinder(hub, hub, pipe, 12, true), PIPEWORK.collar, { p: [0, high + pipe / 2, 0] }));
    parts.push(part(disc(hub, 12), PIPEWORK.collar, { p: [0, high + pipe, 0] }));
  }
  parts.push(paint(solid(crownStrips(sides, high + pipe + PIPE_FIT.lift)), PIPEWORK.window));
  return merge(parts);
}

/** The water in a tile's pipes, to be drawn over the tile once the water has come: it fills the windows along the pipes' crowns. */
export function buildPipeWater(kind: Exclude<PipeKind, "blank">): THREE.BufferGeometry {
  const { high, pipe } = PIPE_TILE;
  return paint(solid(crownStrips(openings({ kind, turn: 0 }), high + pipe + 2 * PIPE_FIT.lift)), PIPEWORK.water);
}

/** The frame round the tile the keys are on: white, in the gap between that tile's slab and the next, standing a little over the slabs. */
export function buildPipeCursor(): THREE.BufferGeometry {
  const { half, high, reach } = PIPE_TILE;
  const inner = half - 0.015;
  const [wide, tall, middle] = [reach - inner, high + 0.06, (reach + inner) / 2];
  return merge([
    ...[-1, 1].map((side) => part(lidless(2 * reach, tall, wide), PIPEWORK.cursor, { p: [0, tall / 2, side * middle] })),
    ...[-1, 1].map((side) => part(lidless(wide, tall, 2 * inner), PIPEWORK.cursor, { p: [side * middle, tall / 2, 0] })),
  ]);
}

/** The tap: where its standpipe stands, west of the tile it feeds; how far round and how high the standpipe is; and the size of the wheel on top. */
export const TAP = { stand: -0.17, round: 0.09, high: 0.5, wheel: 0.13 } as const;

/**
 * The tap at the yard's way in, built from the middle of the west edge of the
 * tile the water comes in at: a standpipe with a red wheel on top, and a
 * short pipe from it to the tile's own.
 */
export function buildTap(): THREE.BufferGeometry {
  const { high: slab, pipe } = PIPE_TILE;
  const { stand, round, high, wheel: hand } = TAP;
  const spin = high + 0.06;
  return merge([
    part(halfPipe(pipe, 0, -stand, "open"), PIPEWORK.pipe, { r: [0, -Math.PI / 2, 0], p: [0, slab, 0] }),
    part(cylinder(round, round, high, 10), PIPEWORK.tap, { p: [stand, high / 2, 0] }),
    part(cylinder(0.025, 0.025, 0.1, 6), PIPEWORK.tap, { p: [stand, high + 0.04, 0] }),
    part(torus(hand, 0.022, 12, 4), PIPEWORK.wheel, { r: [Math.PI / 2, 0, 0], p: [stand, spin, 0] }),
    paint(rod([stand - hand, spin, 0], [stand + hand, spin, 0], 0.014, 4), PIPEWORK.wheel),
    paint(rod([stand, spin, -hand], [stand, spin, hand], 0.014, 4), PIPEWORK.wheel),
  ]);
}

/** The outlet: how far east of the tile it drains its pipe runs before it turns down into the ground. */
export const OUTLET = { bend: 0.13 } as const;

/**
 * The outlet at the yard's way out, built from the middle of the east edge of
 * the tile the water leaves by: a short collared pipe that rounds over and
 * goes to ground, on its way to the fountain.
 */
export function buildOutlet(): THREE.BufferGeometry {
  const { high: slab, pipe, collar } = PIPE_TILE;
  const lying: Transform = { r: [0, Math.PI / 2, 0], p: [0, slab, 0] };
  // The bend is half a ball bulging east, cut off at the ground.
  const bend = clipBelow(at(dome(pipe, 12, 4), { r: [0, 0, -Math.PI / 2], p: [OUTLET.bend, slab, 0] }), 0);
  return merge([part(halfPipe(pipe, 0, OUTLET.bend, "open"), PIPEWORK.pipe, lying), part(halfPipe(collar, 0.03, 0.09, "both"), PIPEWORK.collar, lying), paint(bend, PIPEWORK.pipe)]);
}

/** The fountain's spray: how many jets it has, how far over the spout they rise, and how far out from the middle they land in the basin. */
export const SPRAY = { jets: 8, rise: 0.85, land: 1.45 } as const;

/**
 * The fountain's spray, in the fountain's own frame: jets of water all the
 * way round, each thrown up from the spout, over the bowl and down into the
 * water of the basin, thin where it leaves and thicker as it falls.
 */
export function buildSpray(): THREE.BufferGeometry {
  const { top, water } = FOUNTAIN_SIZE;
  const { jets, rise, land } = SPRAY;
  // A jet flies as thrown water does: `rise` over the spout at its highest, and down at the water `land` out.
  const spread = (land * land) / (4 * rise);
  const thrown = (land + Math.sqrt(land * land + 4 * spread * (top - water))) / (2 * spread);
  const fall = (thrown * thrown) / (4 * rise);
  const height = (out: number) => top + thrown * out - fall * out * out;
  const path: readonly (readonly [out: number, thick: number])[] = [
    [0.012, 0.02],
    [0.18, 0.035],
    [0.38, 0.05],
    [0.57, 0.058],
    [0.8, 0.062],
    [1.05, 0.066],
    [1.28, 0.07],
    [land + 0.1, 0.075],
  ];
  const strands = Array.from({ length: jets }, (_, jet) => {
    const round = ((jet + 0.5) * 2 * Math.PI) / jets;
    return tube(
      path.map(([out, thick]) => ({ p: [Math.sin(round) * out, height(out), Math.cos(round) * out], r: thick })),
      3,
      1,
    );
  });
  const flying = clipBelow(mergeGeometries(strands.map((strand) => strand.toNonIndexed()))!, water);
  return paintGradient(flying, PIPEWORK.sprayFoot, PIPEWORK.spray);
}

// ---------------------------------------------------------------------------
// What they cost to draw
// ---------------------------------------------------------------------------

/** The most triangles each piece may have, in any form it comes in: a piece that grows past its budget is caught by its test. */
export const PIECE_BUDGET = {
  sandPile: 200,
  truck: 700,
  truckLoad: 200,
  truckBoard: 600,
  bucketSand: 40,
  jib: 620,
  trolley: 80,
  cable: 20,
  hook: 200,
  block: 120,
  planBoard: 70,
  stopMark: 12,
  ditch: 16,
  plank: 380,
  ruler: 64,
  scaleBeam: 150,
  scalePan: 110,
  panLoad: 175,
  panTruck: 230,
  truckBricks: 160,
  rampBoard: 44,
  barrel: 160,
  cart: 260,
  rollMarks: 520,
  notchGauge: 520,
  pipeTile: 200,
  pipeWater: 10,
  pipeCursor: 48,
  tap: 230,
  outlet: 140,
  spray: 540,
} as const;

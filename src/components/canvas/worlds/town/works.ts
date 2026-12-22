/**
 * The still parts of the building games' machines, each built once as one
 * painted piece: the tower crane's lattice mast and the cab that turns on top
 * of it (its jib and hook move with the game), the weighbridge's frame (its
 * beam and pans swing with the game), the barrel ramp's frame with a peg for
 * every notch, the low timber kerbs along the barrel's run, and the boards
 * round the pipe yard. A model with a place stands at the origin on the
 * ground, looking out along +z; the run's kerbs and the yard's boards are
 * built where they lie.
 */
import * as THREE from "three";
import { rollDistance, ROLLING } from "@/game/logic/rampRoll";
import { CRANE } from "@/game/world/town/layout";
import { PIPE_YARD, RAMP_RUN } from "@/game/world/town/sites";
import { terrainHeight } from "@/game/world/town/terrain";
import { at, box, cylinder, merge, paint, rod, type Vec3 } from "../../lib/geometry";
import { lidless } from "./models";
import { MACHINE, TIMBER } from "./palette";

// ---------------------------------------------------------------------------
// The tower crane
// ---------------------------------------------------------------------------

/** How high the crane's concrete footing stands and how far it reaches out from its middle line each way, and how far its lattice mast does. */
export const CRANE_SIZE = { footing: 0.4, pad: 0.75, mast: 0.6 } as const;

/** How many lattice bays the mast is built of, from its footing to its top. */
const BAYS = 7;
/** How thick each of the mast's four corner posts is. */
const CORNER_POST = 0.1;

/** The crane's mast: a concrete footing, four yellow corner posts up to the crane's height, and rungs and diagonals between them, so the sky shows through. */
export function buildCraneMast(): THREE.BufferGeometry {
  const { footing, pad, mast } = CRANE_SIZE;
  const corner = mast - CORNER_POST / 2;
  const rise = CRANE.height - footing;
  const bay = rise / BAYS;
  const parts = [paint(at(lidless(2 * pad, footing, 2 * pad), { p: [0, footing / 2, 0] }), MACHINE.pad)];
  // Round the square, corner by corner.
  const square: [number, number][] = [
    [-corner, -corner],
    [corner, -corner],
    [corner, corner],
    [-corner, corner],
  ];
  for (const [x, z] of square) parts.push(paint(at(lidless(CORNER_POST, rise, CORNER_POST), { p: [x, footing + rise / 2, z] }), MACHINE.steel));
  for (let i = 0; i < BAYS; i++) {
    const low = footing + i * bay;
    const high = low + bay;
    square.forEach(([ax, az], k) => {
      const [bx, bz] = square[(k + 1) % square.length];
      // A rung across the top of the bay, and a diagonal up across it, leaning the other way in the bay above.
      parts.push(paint(rod([ax, high, az], [bx, high, bz], 0.03, 3), MACHINE.shade));
      const [from, to]: [Vec3, Vec3] = i % 2 === 0 ? [[ax, low, az], [bx, high, bz]] : [[bx, low, bz], [ax, high, az]];
      parts.push(paint(rod(from, to, 0.03, 3), MACHINE.shade));
    });
  }
  return merge(parts);
}

/**
 * The top of the crane, measured from the top of the mast: how thick and how
 * wide its turning ring is, how high the point is that the jib's ties hang
 * from, and the cab's box: where its middle is across and along the jib, and
 * how wide, tall and deep it is, standing on the ring.
 */
export const CRANE_CAB = { ring: 0.25, round: 0.75, apex: 2.3, box: { x: -0.55, z: 0.35, wide: 0.8, high: 1.2, deep: 1.1 } } as const;

/**
 * The crane's cab on its turning ring, built on the top of the mast, which is
 * its foot, and turned with the jib, which reaches out along +z: glass along
 * the cab's front to look out over the jib, and down its outer side, and
 * four struts up from the ring to the point the jib's ties hang from.
 */
export function buildCraneCab(): THREE.BufferGeometry {
  const { ring, round, apex, box: cab } = CRANE_CAB;
  const front = cab.z + cab.deep / 2;
  const side = cab.x - cab.wide / 2;
  return merge([
    paint(at(cylinder(round, round, ring, 12), { p: [0, ring / 2, 0] }), MACHINE.shade),
    paint(at(box(cab.wide, cab.high, cab.deep), { p: [cab.x, ring + cab.high / 2, cab.z] }), MACHINE.steel),
    paint(at(box(0.66, 0.5, 0.02), { p: [cab.x, ring + 0.85, front + 0.01] }), MACHINE.glass),
    paint(at(box(0.02, 0.5, 0.8), { p: [side - 0.01, ring + 0.85, cab.z] }), MACHINE.glass),
    ...[
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, z]) => paint(rod([x * 0.45, ring, z * 0.45], [0, apex, 0], 0.04, 3), MACHINE.steel)),
  ]);
}

/** Where the cab stands: on the top of the mast, turned the way the jib points. */
export const CAB_PLACE = { x: CRANE.x, y: CRANE.y + CRANE.height, z: CRANE.z, yaw: CRANE.yaw };

// ---------------------------------------------------------------------------
// The weighbridge
// ---------------------------------------------------------------------------

/**
 * The weighbridge's measures: how high its concrete pad stands; how far its
 * pillar, and the pivot on top of it, reach out each way across the beam's
 * line; how high the pivot is, and how far its housing stands over it; and
 * the beam that swings there: half its length, how far each pan reaches out
 * round its end, and how far under the beam the pans hang. The housing
 * reaches `housing` each way along the axle, which sticks out of it as far
 * as `axle` each way for the beam to swing on.
 */
export const SCALE_FRAME = { pad: 0.1, pillar: 0.3, pivot: 1.6, cap: 0.1, beamHalf: 2.0, pan: 0.5, hang: 0.9, housing: 0.2, axle: 0.3 } as const;

/** The weighbridge's stand: a concrete pad, a yellow pillar, and the housing at its top with the axle the beam swings on, across the beam's line. */
export function buildScaleFrame(): THREE.BufferGeometry {
  const { pad, pillar, pivot, cap, housing, axle } = SCALE_FRAME;
  const below = 0.1;
  const shaft = pivot - below - pad;
  return merge([
    paint(at(lidless(1.4, pad, 1.1), { p: [0, pad / 2, 0] }), MACHINE.pad),
    paint(at(lidless(pillar, shaft, pillar), { p: [0, pad + shaft / 2, 0] }), MACHINE.steel),
    paint(at(box(2 * pillar - 0.1, below + cap, 2 * housing), { p: [0, pivot - below + (below + cap) / 2, 0] }), MACHINE.shade),
    paint(rod([0, pivot, -axle], [0, pivot, axle], 0.06, 6), MACHINE.weight),
  ]);
}

// ---------------------------------------------------------------------------
// The barrel ramp
// ---------------------------------------------------------------------------

/**
 * The barrel ramp's frame: how far each of its two posts stands out from the
 * ramp's middle line, how thick and how tall they are, the height of each
 * notch the ramp's top end can rest at, from the lowest, and how far out from
 * the run's middle line its kerbs lie. A peg points in from each post at
 * every notch, `peg` thick from its middle and `reach` long from the post's
 * middle; the bar across the posts hangs `under` their tops and is `thick`
 * from its middle.
 */
export const RAMP_FRAME = {
  across: 0.55,
  post: 0.08,
  posts: 1.45,
  notches: [0.35, 0.55, 0.75, 0.95, 1.15],
  kerb: 0.8,
  peg: 0.035,
  reach: 0.2,
  bar: { under: 0.05, thick: 0.04 },
} as const;

/** The two posts that hold the ramp's top end, where the barrel waits, up the run from its foot: a peg pointing in from each post at every notch, and a bar across their tops. */
export function buildRampFrame(): THREE.BufferGeometry {
  const { across, post, posts, notches, peg, reach, bar } = RAMP_FRAME;
  const top = -RAMP_RUN.foot / 2;
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    parts.push(paint(at(cylinder(post, post, posts, 8), { p: [side * across, posts / 2, top] }), MACHINE.steel));
    parts.push(paint(at(lidless(0.3, 0.05, 0.3), { p: [side * across, 0.025, top] }), MACHINE.pad));
    for (const height of notches) parts.push(paint(rod([side * (across - 0.06), height, top], [side * (across - reach), height, top], peg, 4), MACHINE.peg));
  }
  parts.push(paint(rod([-across, posts - bar.under, top], [across, posts - bar.under, top], bar.thick, 6), MACHINE.steel));
  return merge(parts);
}

/** How many boards long each kerb of the run is. */
const KERB_BOARDS = 8;

/** The low timber kerbs either side of the barrel's run, from the ramp's foot out past the farthest cart, in boards of two timbers by turns. Built where they lie. */
export function buildRampRun(): THREE.BufferGeometry {
  const farthest = rollDistance(Math.max(...ROLLING.rounds.map((round) => round.notches)));
  const start = RAMP_RUN.foot + 0.1;
  const length = (RAMP_RUN.foot + farthest + 0.2 - start) / KERB_BOARDS;
  const along = { x: Math.sin(RAMP_RUN.yaw), z: Math.cos(RAMP_RUN.yaw) };
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < KERB_BOARDS; i++) {
      const d = start + (i + 0.5) * length;
      const x = RAMP_RUN.x + along.x * d + along.z * side * RAMP_FRAME.kerb;
      const z = RAMP_RUN.z + along.z * d - along.x * side * RAMP_FRAME.kerb;
      parts.push(paint(at(lidless(0.08, 0.08, length - 0.04), { p: [x, terrainHeight(x, z) + 0.04, z], r: [0, RAMP_RUN.yaw, 0] }), i % 2 === 0 ? TIMBER.light : TIMBER.dark));
    }
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The pipe yard
// ---------------------------------------------------------------------------

/** How high the boards round the pipe yard stand, and how far out from the yard's edge they may reach. */
export const TRENCH = { height: 0.1, board: 0.1 } as const;

/** Low boards all round the pipe yard's ground, two to each side and meeting at its corners, in two timbers by turns. Built where they lie. */
export function buildTrenchEdge(): THREE.BufferGeometry {
  const { west, east, north, south } = PIPE_YARD.ground;
  const round: [number, number][] = [
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ];
  const width = 0.08;
  const parts: THREE.BufferGeometry[] = [];
  round.forEach(([ax, az], k) => {
    const [bx, bz] = round[(k + 1) % round.length];
    const length = Math.hypot(bx - ax, bz - az);
    const along = { x: (bx - ax) / length, z: (bz - az) / length };
    // Each half of the side, from just past its corner to just short of its middle.
    for (const [from, to] of [
      [-width / 2, length / 2 - 0.01],
      [length / 2 + 0.01, length + width / 2],
    ]) {
      const middle = (from + to) / 2;
      const x = ax + along.x * middle;
      const z = az + along.z * middle;
      const colour = (k + (from < 0 ? 0 : 1)) % 2 === 0 ? TIMBER.light : TIMBER.dark;
      parts.push(paint(at(lidless(width, width, to - from), { p: [x, terrainHeight(x, z) + width / 2, z], r: [0, Math.atan2(along.x, along.z), 0] }), colour));
    }
  });
  return merge(parts);
}

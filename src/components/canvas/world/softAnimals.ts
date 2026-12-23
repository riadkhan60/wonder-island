/**
 * The soft animals of Lantern Fair: big blow-up elephants for children to
 * bounce on. Before Milo helps, one lies flat in the grass and sleeps; once
 * he has pumped it up it stands round and full, awake, with a star on its
 * back to land on. A foot pump stands beside it all along. They take the
 * colour of their place (see `jobModels`, which the helping jobs of every
 * world are in). Here is also how one gives under him, and how it lifts him
 * if he stood on it while it filled.
 */
import * as THREE from "three";
import { at, ball, box, cylinder, disc, dome, merge, paint, paintGradient, part, torus, tube, turned, twoSided, type Triangle, type Vec3 } from "../lib/geometry";
import { MILO } from "../lib/palette";

export const ANIMAL = {
  /** How high its back is once it is full: where Milo bounces. */
  back: 1.15,
  star: "#fff0a0",
  earInside: "#ffd3df",
  cheek: "#ff9db0",
  seam: "#fdf6ff",
  board: "#8a5a3a",
  bellows: "#e8434f",
  pedal: "#ffc93c",
  hose: "#4d5273",
} as const;

const BOTH = [-1, 1] as const;
/** The big round body: its middle, and how far it reaches across, up and forward, full and flat. */
const FULL = { p: [0, 0.6, -0.14] as Vec3, s: [0.72, 0.55, 0.78] as Vec3 };
const FLAT = { p: [0, 0.055, -0.14] as Vec3, s: [0.8, 0.1, 0.8] as Vec3 };

/** The height of the crumpled cloth of a flat animal, over the smooth shape it would have. */
const crumple = (x: number, z: number) => 0.028 * Math.sin(x * 8.5 + z * 2) * Math.cos(z * 7.5 - x * 1.5);

/** Lays the soft folds of an empty blow-up toy over everything of it that is above the ground. */
function crumpled(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    if (y > 0.05) positions.setY(i, Math.max(0.05, y + crumple(positions.getX(i), positions.getZ(i))));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** The star on the back: laid on the round of it, so that no point of it stands out. */
function backStar(body: { p: Vec3; s: Vec3 }, folds: boolean): THREE.BufferGeometry {
  const height = (x: number, z: number) =>
    body.p[1] + body.s[1] * Math.sqrt(Math.max(0, 1 - (x / body.s[0]) ** 2 - ((z - body.p[2]) / body.s[2]) ** 2)) + (folds ? crumple(x, z) + 0.02 : 0.014);
  const point = (i: number): Vec3 => {
    const [angle, r] = [(i / 10) * Math.PI * 2, i % 2 ? 0.15 : 0.31];
    const [x, z] = [Math.sin(angle) * r, body.p[2] + 0.05 - Math.cos(angle) * r];
    return [x, height(x, z), z];
  };
  const middle: Vec3 = [0, height(0, body.p[2] + 0.05), body.p[2] + 0.05];
  return paint(twoSided(Array.from({ length: 10 }, (_, i): Triangle => [middle, point(i), point(i + 1)])), ANIMAL.star);
}

const skin = (geometry: THREE.BufferGeometry, deep = "#d2d2d6") => paintGradient(geometry, deep, "#ffffff", 1);

/** The foot pump beside every soft animal, and the hose that goes in under it. */
export function buildPump(): THREE.BufferGeometry {
  const [x, z] = [0.76, 0.74];
  return merge([
    part(box(0.34, 0.045, 0.22), ANIMAL.board, { p: [x, 0.03, z], r: [0, 0.5, 0] }),
    part(turned([[0.09, 0], [0.12, 0.03], [0.09, 0.06], [0.12, 0.09], [0.09, 0.12], [0.12, 0.15], [0, 0.17]], 10), ANIMAL.bellows, { p: [x, 0.05, z] }),
    part(box(0.3, 0.03, 0.17), ANIMAL.pedal, { p: [x, 0.23, z], r: [0, 0.5, 0.14] }),
    paint(tube([{ p: [x - 0.08, 0.07, z - 0.08], r: 0.032 }, { p: [0.72, 0.045, 0.5], r: 0.032 }, { p: [0.76, 0.04, 0.24], r: 0.032 }, { p: [0.5, 0.045, 0.06], r: 0.032 }], 6, 3), ANIMAL.hose),
  ]);
}

/** Before Milo helps: flat in the grass, folds all over it, its eyes shut. */
export function buildFlatAnimal(): THREE.BufferGeometry {
  return merge([
    skin(crumpled(at(ball(1, 2), FLAT))),
    skin(crumpled(at(ball(1, 1), { p: [0, 0.07, 0.48], s: [0.43, 0.1, 0.38] }))),
    ...BOTH.flatMap((side) => [
      skin(at(ball(1, 1), { p: [side * 0.64, 0.045, 0.4], s: [0.32, 0.05, 0.27] })),
      part(disc(0.17, 10), ANIMAL.earInside, { p: [side * 0.68, 0.098, 0.42], s: [1.1, 1, 0.85] }),
      skin(at(ball(1, 0), { p: [side * 0.68, 0.04, -0.62], s: [0.2, 0.045, 0.17] })),
      skin(at(ball(1, 0), { p: [side * 0.76, 0.04, -0.06], s: [0.19, 0.045, 0.16] })),
      // An eye that is shut: a curved line.
      part(torus(0.075, 0.016, 6, 3, Math.PI), MILO.eye, { p: [side * 0.18, 0.165, 0.56], r: [Math.PI / 2 - 0.25, 0, 0] }),
    ]),
    skin(tube([{ p: [0, 0.07, 0.78], r: 0.085 }, { p: [0.1, 0.05, 0.9], r: 0.07 }, { p: [0.3, 0.045, 0.9], r: 0.055 }], 6, 2)),
    skin(tube([{ p: [0, 0.05, -0.86], r: 0.035 }, { p: [0.1, 0.04, -0.95], r: 0.03 }], 5, 2)),
    backStar(FLAT, true),
  ]);
}

/** Once Milo has pumped it up: round, tight and awake. */
export function buildFullAnimal(): THREE.BufferGeometry {
  return merge([
    skin(at(ball(1, 2), FULL), "#b9b9c2"),
    // The seam it was sewn along, from its forehead over its back.
    part(torus(1, 0.026, 16, 3), ANIMAL.seam, { p: FULL.p, r: [0, Math.PI / 2, 0], s: [FULL.s[2] * 1.003, FULL.s[1] * 1.003, 1] }),
    skin(at(ball(1, 1), { p: [0, 0.71, 0.44], s: [0.43, 0.39, 0.37] })),
    ...BOTH.flatMap((side) => [
      skin(at(ball(1, 1), { p: [side * 0.64, 0.78, 0.34], r: [0, side * 0.3, 0], s: [0.31, 0.33, 0.07] })),
      part(disc(0.21, 9), ANIMAL.earInside, { p: [side * 0.665, 0.78, 0.413], r: [Math.PI / 2, 0, -side * 0.3], s: [1, 1, 1.08] }),
      ...[-0.56, 0.22].map((z) => skin(cylinder(0.19, 0.22, 0.34, 8, true).translate(side * 0.42, 0.17, z), "#c4c4cc")),
      part(dome(0.064, 9, 2), MILO.eye, { p: [side * 0.17, 0.82, 0.745], r: [Math.PI / 2 - 0.2, 0, -side * 0.3], s: [1, 0.7, 1.15] }),
      part(ball(0.02, 0), "#ffffff", { p: [side * 0.17 + 0.02, 0.85, 0.785] }),
      part(ball(0.06, 0), ANIMAL.cheek, { p: [side * 0.28, 0.67, 0.7], r: [0, side * 0.7, 0], s: [1, 0.75, 0.4] }),
    ]),
    // The trunk curls up to one side.
    skin(tube([{ p: [0, 0.64, 0.74], r: 0.14 }, { p: [0, 0.4, 0.86], r: 0.105 }, { p: [0.06, 0.2, 0.87], r: 0.088 }, { p: [0.24, 0.17, 0.87], r: 0.078 }, { p: [0.33, 0.3, 0.86], r: 0.07 }], 6, 2)),
    skin(tube([{ p: [0, 0.62, -0.88], r: 0.04 }, { p: [0.05, 0.42, -0.95], r: 0.03 }], 5, 2)),
    backStar(FULL, false),
  ]);
}

// ---------------------------------------------------------------------------
// How it gives
// ---------------------------------------------------------------------------

/** How a full animal takes a landing: for how long it wobbles, how far it gives, how fast it swings back, and how soon it calms. */
export const GIVE = { seconds: 1.1, deep: 0.33, swing: 17, calm: 4.4 } as const;

/** Game time at which Milo last came down on each soft animal. */
const landedAt = new Map<string, number>();

/** Milo has come down on a soft animal. */
export function noteBounce(id: string, now: number): void {
  landedAt.set(id, now);
}

/** Squashes a soft animal's size while it wobbles, wider as it gets lower; `size` is changed and given back. */
export function giveWay(size: THREE.Vector3, id: string, now: number): THREE.Vector3 {
  const t = now - (landedAt.get(id) ?? -Infinity);
  if (!(t >= 0 && t < GIVE.seconds)) return size;
  const give = GIVE.deep * Math.min(1, t * 20) * Math.exp(-t * GIVE.calm) * Math.cos(t * GIVE.swing) * (1 - t / GIVE.seconds);
  return size.set(size.x * (1 + give * 0.5), size.y * (1 - give), size.z * (1 + give * 0.5));
}

/**
 * Milo is lifted if he stood on an animal as it filled: closer to its middle
 * than `reach`, he goes up with it for a moment, to a little over its back
 * and at most `middle` from the middle of it, and comes down for his first
 * bounce.
 */
export const LIFT = { seconds: 0.45, over: 0.3, reach: 1.35, middle: 0.5 } as const;

/** Where Milo's feet are so long after an animal began to fill under him, or null once he is let go. */
export function lifted(from: { x: number; y: number; z: number }, spot: { x: number; y: number; z: number }, back: number, age: number): { x: number; y: number; z: number } | null {
  if (age >= LIFT.seconds) return null;
  const rise = Math.sin((Math.max(0, age) / LIFT.seconds) * (Math.PI / 2));
  const out = Math.hypot(from.x - spot.x, from.z - spot.z);
  const near = 1 - (1 - Math.min(1, LIFT.middle / Math.max(out, 1e-6))) * rise;
  return { x: spot.x + (from.x - spot.x) * near, y: from.y + (spot.y + back + LIFT.over - from.y) * rise, z: spot.z + (from.z - spot.z) * near };
}

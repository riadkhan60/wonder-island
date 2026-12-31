/**
 * Shimmer the dragonfly, and Glint, Twizzle and Sunbeam who fly round the
 * pond with her: one body and one wing, drawn as often as there are flyers.
 * Each looks along +z with the middle of the body on the origin. The parts
 * painted white take the flyer's own colour.
 */
import * as THREE from "three";
import type { ShimmerState } from "@/game/logic/dragonflyFlight";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { at, ball, capsule, merge, paint, paintGradient, part, rod, torus, tube, unmarked, type Vec3 } from "../../lib/geometry";
import { seatOn, type Place } from "../peaks/rides";
import { blade } from "./models";
import { DRAGONFLY } from "./palette";

/** Where Milo sits on her back, and where his paws hold her collar, from the seat. */
export const SHIMMER_SEAT: Vec3 = [0, 0.44, -0.12];
export const SHIMMER_GRIP: Vec3 = [0.22, 0.2, 0.42];
/** Where the four wings are hinged: the front pair, then the back pair, for the wing on her +x side. */
export const HINGES: readonly Vec3[] = [
  [0.24, 0.28, 0.22],
  [0.24, 0.26, -0.2],
];

/** The body: a round head with big friendly eyes, a stout chest and a long ringed tail that curls up a little. */
export const buildDragonflyBody = (): THREE.BufferGeometry => unmarked(ringed);

function ringed(): THREE.BufferGeometry {
  const tail: { p: Vec3; r: number }[] = [
    { p: [0, 0, -0.35], r: 0.3 },
    { p: [0, 0.0, -0.95], r: 0.19 },
    { p: [0, 0.06, -1.6], r: 0.15 },
    { p: [0, 0.2, -2.25], r: 0.11 },
  ];
  return merge([
    paintGradient(at(ball(1, 3), { p: [0, 0.02, 0.05], s: [0.4, 0.4, 0.58] }), DRAGONFLY.shade, "#ffffff", 1),
    part(ball(1, 2), DRAGONFLY.belly, { p: [0, -0.09, 0.08], s: [0.32, 0.33, 0.5] }),
    paint(tube(tail, 9, 4), "#ffffff", 1),
    part(ball(0.125, 1), "#ffffff", { p: [0, 0.21, -2.27] }, 1),
    ...tail.slice(1).map(({ p, r }) => part(torus(r + 0.01, 0.035, 12, 5), DRAGONFLY.ring, { p, r: [0.12, 0, 0] })),
    // Her head.
    part(ball(1, 3), "#ffffff", { p: [0, 0.14, 0.84], s: [0.36, 0.32, 0.31] }, 1),
    part(ball(1, 1), DRAGONFLY.belly, { p: [0, 0.04, 1.0], s: [0.22, 0.17, 0.17] }),
    ...[-1, 1].flatMap((side) => [
      part(ball(0.15, 2), "#ffffff", { p: [side * 0.21, 0.27, 0.98], s: [1, 1.1, 0.9] }),
      part(ball(0.1, 1), DRAGONFLY.eye, { p: [side * 0.225, 0.28, 1.075], s: [1, 1.1, 0.7] }),
      part(ball(0.032, 0), "#ffffff", { p: [side * 0.225 + 0.04, 0.325, 1.14] }),
      part(ball(0.055, 1), "#ff9dbb", { p: [side * 0.27, 0.07, 1.035], s: [1, 0.7, 0.5] }),
      paint(tube([{ p: [side * 0.1, 0.42, 0.86], r: 0.02 }, { p: [side * 0.17, 0.6, 0.94], r: 0.02 }, { p: [side * 0.26, 0.68, 1.06], r: 0.018 }], 5, 3), DRAGONFLY.shade, 1),
      part(ball(0.05, 1), DRAGONFLY.ring, { p: [side * 0.26, 0.68, 1.06] }),
      // Feet tucked up under her.
      ...[0.28, -0.02].map((z) => part(capsule(0.045, 0.12, 6, 2), DRAGONFLY.shade, { p: [side * 0.2, -0.33, z], r: [0.6, 0, side * 0.5] }, 1)),
    ]),
    part(torus(0.085, 0.016, 10, 4, Math.PI), "#8a4f7a", { p: [0, 0.06, 1.165], r: [0.2, 0, Math.PI] }),
  ]);
}

/** Shimmer's saddle and the collar Milo holds. */
export function buildSaddle(): THREE.BufferGeometry {
  return merge([
    part(ball(1, 2), DRAGONFLY.saddle, { p: [0, 0.32, -0.12], s: [0.32, 0.13, 0.36] }),
    part(torus(0.31, 0.04, 20, 5), DRAGONFLY.saddleEdge, { p: [0, 0.35, -0.12], r: [Math.PI / 2, 0, 0], s: [1, 1.12, 0.8] }),
    part(torus(0.3, 0.045, 18, 5), DRAGONFLY.saddle, { p: [0, 0.14, 0.56], s: [1, 1.05, 1] }),
    part(rod([-0.26, 0.62, 0.32], [0.26, 0.62, 0.32], 0.035, 7), DRAGONFLY.saddleEdge),
    ...[-1, 1].map((side) => part(rod([side * 0.2, 0.62, 0.32], [side * 0.16, 0.36, 0.5], 0.03, 6), DRAGONFLY.saddle)),
  ]);
}

/** One wing, held straight out along +x from its hinge on the origin. */
export function buildWing(): THREE.BufferGeometry {
  const along = (geometry: THREE.BufferGeometry) => at(geometry, { r: [0, Math.PI / 2, 0] });
  return merge([
    along(paint(blade([[0, 0, 0.07], [0.5, 0.02, 0.2], [1.2, 0.03, 0.29], [1.75, 0.03, 0.24], [2.05, 0.02, 0.08]], 0.05), DRAGONFLY.wing)),
    part(rod([0, 0.03, 0.04], [1.9, 0.05, 0.06], 0.02, 4), DRAGONFLY.vein),
    ...[0.55, 1.0, 1.45].map((x) => part(rod([x, 0.035, -0.2], [x - 0.12, 0.035, 0.2], 0.013, 3), DRAGONFLY.vein)),
    // A spot of her own colour near each tip.
    part(ball(1, 1), "#ffffff", { p: [1.75, 0.035, -0.09], s: [0.15, 0.025, 0.07] }, 1),
  ]);
}

/** How a dragonfly's wings beat: how often in the air and how far, and how far they are held up while she rests. */
export const BEAT = { fast: 21, far: 0.42, rest: 1.4, restFar: 0.1, held: 0.1 } as const;

/** How far a wing is raised, in radians, at a time: the back pair beats against the front one. `flying` runs from 0 at rest to 1 in the air. */
export function wingLift(time: number, pair: number, flying: number): number {
  const beat = Math.sin(time * BEAT.fast + pair * Math.PI) * BEAT.far;
  const rest = Math.sin(time * BEAT.rest + pair * 0.8) * BEAT.restFar;
  return BEAT.held + rest * (1 - flying) + beat * flying;
}

/** Where Shimmer is drawn: tipped down as she goes down and up as she climbs, and leaning into her turns. */
export function shimmerPlace(s: ShimmerState, time: number, out: Place): Place {
  const airborne = s.mode !== "parked";
  out.x = s.x;
  // She breathes on her leaf, and bobs a little in the air.
  out.y = s.y + Math.sin(time * (airborne ? 2.3 : 1.4)) * (airborne ? 0.06 : 0.025);
  out.z = s.z;
  out.yaw = s.yaw;
  out.pitch = airborne ? Math.max(-0.32, Math.min(0.32, -s.climb * 0.06 + s.speed * 0.008)) : 0;
  out.roll = airborne ? s.lean : 0;
  return out;
}

/** Milo on her back, both paws on her collar. */
export function carryOnShimmer(place: Place, s: ShimmerState, out: CarryRuntime): CarryRuntime {
  const seat = seatOn(place, SHIMMER_SEAT);
  out.x = seat.x;
  out.y = seat.y;
  out.z = seat.z;
  out.yaw = seat.yaw;
  out.pitch = seat.pitch;
  out.roll = seat.roll;
  out.pose = "ride";
  out.steer = 0;
  out.speed = Math.max(0, s.speed);
  const [x, y, z] = SHIMMER_GRIP;
  out.grips[0][0] = -x;
  out.grips[1][0] = x;
  for (const grip of out.grips) {
    grip[1] = y;
    grip[2] = z;
  }
  return out;
}

/** The camera behind Shimmer: this far back and up, never lower than `clear` over what is under it, looking a little ahead of her. */
export const WINGS_SHOT = { back: 7.6, up: 2.9, clear: 1.2, ahead: 7, lookUp: 0.2 } as const;

export function wingsShot(s: Pick<ShimmerState, "x" | "y" | "z">, heading: number, support: (x: number, z: number) => number, out: ShotRuntime): ShotRuntime {
  const dirX = Math.sin(heading);
  const dirZ = Math.cos(heading);
  out.x = s.x - dirX * WINGS_SHOT.back;
  out.z = s.z - dirZ * WINGS_SHOT.back;
  out.y = Math.max(s.y + WINGS_SHOT.up, support(out.x, out.z) + WINGS_SHOT.clear);
  out.lookX = s.x + dirX * WINGS_SHOT.ahead;
  out.lookY = s.y + WINGS_SHOT.lookUp;
  out.lookZ = s.z + dirZ * WINGS_SHOT.ahead;
  return out;
}

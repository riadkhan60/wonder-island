/**
 * How the fair's two rides look while Milo is on them: how he holds himself and
 * what he holds on to, where the basket and his mat have got to, and where the
 * camera stands. It stands still outside, where it has the whole ride in view,
 * and he goes up, round and down before it. What goes on without him, when he
 * gets off in the middle, does so here: the basket comes down again, and the
 * mat slides on to the end.
 */
import * as THREE from "three";
import { lerp, smoothstep } from "@/game/core/math";
import { fairRideAt, HELTER_TIMES, SEEN_FROM, slidDown, type FairRide, type FairRideId } from "@/game/logic/fairRides";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { CAROUSEL, HELTER } from "@/game/world/funfair/layout";
import { BASKET, helterPoint, SLIDE, SLIDE_LENGTH, slideAt, slideHeading } from "@/game/world/funfair/rides";
import type { Point3 } from "@/game/world/types";
import { ARMS_UP } from "../../characters/miloRide";
import { merge, part, skin, type Vec3 } from "../../lib/geometry";
import { carryInCabin } from "../peaks/carry";
import { CREAM, PAINT } from "./palette";
import { stepsIn } from "./rolling";
import { shotTowards, type Look } from "./rooms";

/** The last time Milo rode the helter-skelter: his ride, and when he got off if he has. */
export interface LastHelter {
  ride: FairRide;
  off: number | null;
}

// ---------------------------------------------------------------------------
// The basket and the mat
// ---------------------------------------------------------------------------

/** How long the basket stays where he left it, and how quickly it comes down at the most. */
const SINKS = { after: 0.4, speed: 2 } as const;

/** How high the floor of the basket is over the foot of the tower: under his feet while he goes up, and down again by itself once he has hopped out. */
export function basketAt(last: LastHelter | null, now: number): number {
  if (!last) return BASKET.floor;
  const { ride, off } = last;
  const floorAt = (t: number) => {
    const after = t - ride.since;
    return after < HELTER_TIMES.up ? BASKET.floor : after < HELTER_TIMES.out ? fairRideAt(ride, t).y - HELTER.y : SLIDE.deck;
  };
  const left = Math.min(off ?? Infinity, ride.since + HELTER_TIMES.clear);
  if (now <= left) return floorAt(now);
  const high = floorAt(left);
  const time = (1.5 * (high - BASKET.floor)) / SINKS.speed;
  return time > 0 ? lerp(high, BASKET.floor, smoothstep(0, time, now - left - SINKS.after)) : BASKET.floor;
}

/** The mat he slides on: how wide, how long and how thick, and where his paws hold on to it. */
export const MAT = { wide: 0.72, long: 1.02, thick: 0.05, holds: [0.29, 0.1, 0.4] } as const;

/** A little striped mat, its underside on the origin and its front end, along +z, rolled up a bit. */
export function buildMat(): THREE.BufferGeometry {
  const half = MAT.wide / 2;
  const strips = 8;
  const over = (t: number) => (t > 0.86 ? (t - 0.86) * 1.1 : 0);
  const row = (t: number, up: number): Vec3[] => [[-half, over(t) + up, (t - 0.5) * MAT.long], [half, over(t) + up, (t - 0.5) * MAT.long]];
  return merge([
    ...Array.from({ length: strips }, (_, i) => part(skin([row(i / strips, MAT.thick), row((i + 1) / strips, MAT.thick)]), i % 2 ? PAINT.violet : CREAM)),
    // Its underside, and its edge all round.
    part(skin([1, 0.86, 0].map((t) => row(t, 0))), PAINT.plum),
    ...[-1, 1].map((x) => {
      const edge = (t: number): Vec3[] => [[x * half, over(t), (t - 0.5) * MAT.long], [x * half, over(t) + MAT.thick, (t - 0.5) * MAT.long]];
      const ends = [0, 0.86, 1].map(edge);
      return part(skin(x < 0 ? ends : [...ends].reverse()), PAINT.plum);
    }),
    ...[0, 1].map((t) => part(skin(t ? [[row(1, 0)[1], row(1, 0)[0]], [row(1, MAT.thick)[1], row(1, MAT.thick)[0]]] : [row(0, 0), row(0, MAT.thick)]), PAINT.plum)),
  ]);
}

/** How steeply the slide goes down there, as the mat lies on it. */
function slopeAt(along: number): number {
  const [above, below] = [slideAt(along - 0.4), slideAt(along + 0.4)];
  return Math.atan2(above.y - below.y, Math.hypot(above.x - below.x, above.z - below.z));
}

const tipped = new THREE.Euler(0, 0, 0, "YXZ");
/** Where the mat lies: ready at the top of the slide, under him on the way down, and at the end of it until the next ride. */
export function matAt(last: LastHelter | null, now: number, out: THREE.Matrix4): THREE.Matrix4 {
  const slid = last !== null && (last.off === null || last.off - last.ride.since > HELTER_TIMES.slide);
  const along = slid ? slidDown(last.ride, now) : 0;
  const { x, y, z } = slideAt(along);
  return out.makeRotationFromEuler(tipped.set(slopeAt(along), slideHeading(along), 0)).setPosition(x, y, z);
}

// ---------------------------------------------------------------------------
// Milo
// ---------------------------------------------------------------------------

/** Where his arms go up on the slide, in metres from its top and from its end, and over how many. */
const WHEE = { from: 2.5, to: 7, over: 3 } as const;
/** Both paws on the pole of his animal, one over the other. */
const POLE = [[-0.03, 0.44, 0.33], [0.03, 0.54, 0.33]] as const;
const mat = new THREE.Matrix4();
const seat = new THREE.Vector3();

/** Milo on a ride, for his controller: on his feet, sitting on his mat, or riding a pony or a goose. */
export function carryOnRide(ride: FairRide, now: number, out: CarryRuntime): CarryRuntime {
  const { x, y, z, yaw, pose, speed } = fairRideAt(ride, now);
  carryInCabin({ x, y, z, facing: yaw }, out);
  if (pose === "stand") return out;
  out.pose = pose;
  out.speed = speed;
  if (pose === "ride") {
    POLE.forEach((hold, i) => hold.forEach((value, axis) => (out.grips[i][axis] = value)));
    return out;
  }
  const along = slidDown(ride, now);
  seat.set(0, MAT.thick, 0).applyMatrix4(matAt({ ride, off: null }, now, mat));
  [out.x, out.y, out.z] = [seat.x, seat.y, seat.z];
  out.pitch = slopeAt(along);
  // He leans a little into the bend, which goes to his left all the way down.
  out.steer = -0.5 * smoothstep(0, 2, along) * smoothstep(0, 3, SLIDE_LENGTH - SLIDE.runOut - along);
  const up = smoothstep(WHEE.from, WHEE.from + WHEE.over, along) * smoothstep(WHEE.to, WHEE.to + WHEE.over, SLIDE_LENGTH - along);
  const [side, over, ahead] = MAT.holds;
  for (const i of [0, 1]) {
    const hold = [i === 0 ? -side : side, over, ahead];
    for (const axis of [0, 1, 2]) out.grips[i][axis] = lerp(hold[axis], ARMS_UP[i][axis], up);
  }
  return out;
}

/** How his legs go while he is on his feet: how fast he walks, how many steps he has taken, and whether he is in the air in a hop, going up or coming down. */
export interface Legs {
  speed: number;
  stride: number;
  grounded: boolean;
  verticalSpeed: number;
}
export const newLegs = (): Legs => ({ speed: 0, stride: 0, grounded: true, verticalSpeed: 0 });

const MOMENT = 1 / 60;
export function legsOnRide(ride: FairRide, now: number, dt: number, legs: Legs): Legs {
  const here = fairRideAt(ride, now);
  const before = fairRideAt(ride, now - MOMENT);
  legs.grounded = here.feet !== "air" || here.pose !== "stand";
  legs.verticalSpeed = legs.grounded ? 0 : (here.y - before.y) / MOMENT;
  legs.speed = here.feet === "walk" ? Math.hypot(here.x - before.x, here.z - before.z) / MOMENT : 0;
  legs.stride += stepsIn(legs.speed, dt);
  return legs;
}

// ---------------------------------------------------------------------------
// The camera
// ---------------------------------------------------------------------------

/** Points all round a place, so far out from it and so high over its foot. */
const round = (place: Point3, out: number, up: number, count = 12): Point3[] =>
  Array.from({ length: count }, (_, i) => ({ x: place.x + Math.sin((i / count) * 2 * Math.PI) * out, y: place.y + up, z: place.z + Math.cos((i / count) * 2 * Math.PI) * out }));
const before = (left: number, front: number, up: number): Point3 => ({ ...helterPoint(left, front), y: HELTER.y + up });

/** All that has to be in view of each ride: the tower from its foot to its star, and the grass before it where he walks up and comes out; and the carousel as far out as he hops on and off. */
const VIEWS: Record<FairRideId, { sight: Point3[]; wide: Look; tall: Look }> = {
  helter: {
    sight: [...round(HELTER, 3.1, 0), ...round(HELTER, 1.9, HELTER.height), ...[-2.45, 1.9].flatMap((left) => [0, 1.9].map((up) => before(left, 5.7, up)))],
    wide: { pitch: 0.1, nearest: 5, room: { left: -0.9, right: 0.9, bottom: -0.9, top: 0.9 } },
    tall: { pitch: 0.1, nearest: 5, room: { left: -0.92, right: 0.92, bottom: -0.7, top: 0.72 } },
  },
  carousel: {
    sight: [...round(CAROUSEL, 6.1, 0), ...round(CAROUSEL, 5, 3.6)],
    wide: { pitch: 0.14, nearest: 4.4, room: { left: -0.92, right: 0.92, bottom: -0.92, top: 0.9 } },
    tall: { pitch: 0.14, nearest: 4.4, room: { left: -0.94, right: 0.94, bottom: -0.7, top: 0.72 } },
  },
};

/** Where the camera stands for a ride: outside, still, and looking at the whole of it. */
export function fairRideShot(id: FairRideId, aspect: number, out: ShotRuntime): ShotRuntime {
  const { sight, wide, tall } = VIEWS[id];
  return shotTowards(SEEN_FROM[id] + Math.PI, sight, aspect < 1 ? tall : wide, aspect, out);
}

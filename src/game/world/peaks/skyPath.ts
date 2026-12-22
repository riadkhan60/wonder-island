/**
 * Where Skye flies with Milo on her back: up from her perch in the nest to
 * her loop round the mountain, round it, and home to her perch again. The
 * flight's rules time her glide home by the way she flies it, and the scene
 * draws her along the same paths, so the two always agree.
 */
import { clamp, wrapAngle } from "@/game/core/math";
import { poseAt } from "../track";
import type { Point3 } from "../types";
import { NEST, SKY_JOIN, SKY_TRACK } from "./courses";

/** How high the middle of Skye's body is above her feet as she stands. */
export const SKYE_STAND = 0.6;

/** The middle of Skye's body as she stands on her perch in the nest. */
export const PERCH: Point3 = { x: NEST.x, y: NEST.y + NEST.height + SKYE_STAND, z: NEST.z };

/** Where she is on her loop `flown` metres round it from where she joins it, `rise` above it; and which way it goes there. */
export function onLoop(flown: number, rise: number) {
  const p = poseAt(SKY_TRACK, SKY_JOIN + flown);
  const flat = 1 / Math.hypot(1, p.climb);
  return {
    point: { x: p.x, y: p.y + rise, z: p.z },
    way: { x: p.dirX * flat, y: p.climb * flat, z: p.dirZ * flat },
    pose: p,
  };
}

/** The direction the loop goes `s` metres round it, as a yaw. */
export function loopYaw(s: number): number {
  const p = poseAt(SKY_TRACK, s);
  return Math.atan2(p.dirX, p.dirZ);
}

const add = (a: Point3, b: Point3, k = 1): Point3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const UP: Point3 = { x: 0, y: 1, z: 0 };
const flatWay = (yaw: number): Point3 => ({ x: Math.sin(yaw), y: 0, z: Math.cos(yaw) });

/**
 * Which way Skye faces on her perch while Milo rides her: along the circle
 * that carries her up from the nest to where she joins her loop, flying the
 * way it goes, and back down again at the end of a lap. (Standing in the nest
 * as a friend she faces the cable car instead, and turns round to take off.)
 */
export const PERCH_YAW = (() => {
  const join = poseAt(SKY_TRACK, SKY_JOIN);
  const chord = Math.atan2(join.x - PERCH.x, join.z - PERCH.z);
  return wrapAngle(2 * chord - Math.atan2(join.dirX, join.dirZ));
})();

/** A curve through the air: where it starts and ends, and the handles that shape it. */
export type Curve = readonly [Point3, Point3, Point3, Point3];

/** A point on a cubic Bézier curve, which way it runs there, and how that is changing. */
export function bezier([p0, p1, p2, p3]: Curve, u: number): { point: Point3; slope: Point3; bend: Point3 } {
  const v = 1 - u;
  const mix = (k: keyof Point3) => v * v * v * p0[k] + 3 * v * v * u * p1[k] + 3 * v * u * u * p2[k] + u * u * u * p3[k];
  const slope = (k: keyof Point3) => 3 * v * v * (p1[k] - p0[k]) + 6 * v * u * (p2[k] - p1[k]) + 3 * u * u * (p3[k] - p2[k]);
  const bend = (k: keyof Point3) => 6 * v * (p2[k] - 2 * p1[k] + p0[k]) + 6 * u * (p3[k] - 2 * p2[k] + p1[k]);
  return {
    point: { x: mix("x"), y: mix("y"), z: mix("z") },
    slope: { x: slope("x"), y: slope("y"), z: slope("z") },
    bend: { x: bend("x"), y: bend("y"), z: bend("z") },
  };
}

/**
 * How far out the handles of a curve reach: those of a circular arc that
 * leaves going one way and arrives going the other, so she turns steadily
 * all the way rather than all at once.
 */
function arcHandle(chord: number, turn: number): number {
  const half = Math.min(Math.abs(turn), Math.PI * 0.95) / 2;
  return half < 1e-3 ? chord / 3 : ((2 / 3) * chord * Math.tan(half / 2)) / Math.sin(half);
}

/** Up from her perch, round the circle to where she joins her loop, and onto it going its way. */
export const TAKEOFF_PATH: Curve = (() => {
  const join = onLoop(0, 0);
  const handle = arcHandle(Math.hypot(join.point.x - PERCH.x, join.point.z - PERCH.z), wrapAngle(loopYaw(SKY_JOIN) - PERCH_YAW));
  return [PERCH, add(add(PERCH, flatWay(PERCH_YAW), handle), UP, 2.5), add(join.point, join.way, -handle), join.point];
})();

/**
 * A point on one of Skye's paths: where it is, which way it runs (as a yaw),
 * how fast it turns per metre over the ground (above 0 to the left), and how
 * steeply it climbs (below 0 as it comes down).
 */
export interface PathPoint {
  point: Point3;
  yaw: number;
  turn: number;
  climb: number;
}

/** A path through the air, from its start at 0 to its end at 1. */
export type PathShape = (u: number) => PathPoint;

/** Her takeoff, from her perch up to her loop. */
export const TAKEOFF_SHAPE: PathShape = (u) => {
  const { point, slope, bend } = bezier(TAKEOFF_PATH, u);
  const flat2 = slope.x * slope.x + slope.z * slope.z;
  const flat = Math.sqrt(flat2);
  return {
    point,
    yaw: Math.atan2(slope.x, slope.z),
    turn: flat2 > 1e-12 ? (bend.x * slope.z - slope.x * bend.z) / (flat2 * flat) : 0,
    climb: flat > 1e-9 ? slope.y / flat : 0,
  };
};

/** The widest she turns for home, and how much of the way to her nest the circle may take up when she is close. */
export const HOME_TURN = { radius: 9, share: 0.45 } as const;

/** How steeply she comes down onto her perch at the end of her glide home. */
const COMING_IN = -0.3;

/**
 * How high above a straight glide home she arcs: a little from nearby, and
 * from the far side of her loop enough to clear the mountain between.
 */
function homeLift(from: Point3): number {
  return clamp(0.22 * Math.hypot(from.x - PERCH.x, from.z - PERCH.z), 2.5, 13);
}

/**
 * Home from `flown` round her loop and `rise` above it, the way a bird turns
 * for home: on round a steady turn to whichever side brings her about
 * sooner, until her nest is straight ahead, and then straight in to it,
 * arcing over whatever is between and down onto her perch from above. She
 * never turns back on herself, and lands facing the way she flew in.
 */
export function homeShape(flown: number, rise: number): PathShape {
  const from = onLoop(flown, rise);
  const start = from.point;
  const yaw0 = Math.atan2(from.way.x, from.way.z);
  const radius = Math.max(0.5, Math.min(HOME_TURN.radius, HOME_TURN.share * Math.hypot(PERCH.x - start.x, PERCH.z - start.z)));
  // Each way of turning: left (1) or right (-1), round a circle beside her,
  // to the heading that points from that circle straight at the perch. (Her
  // circle is never more than half as wide as the way home, so one always does.)
  let best: { side: number; angle: number; heading: number; centerX: number; centerZ: number; ground: number } | null = null;
  for (const side of [1, -1]) {
    const centerX = start.x + side * radius * Math.cos(yaw0);
    const centerZ = start.z - side * radius * Math.sin(yaw0);
    const away = Math.hypot(PERCH.x - centerX, PERCH.z - centerZ);
    if (away < radius * (1 + 1e-9)) continue;
    const heading = Math.atan2(PERCH.x - centerX, PERCH.z - centerZ) + side * Math.asin(radius / away);
    const angle = (((side * (heading - yaw0)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const ground = radius * angle + Math.sqrt(away * away - radius * radius);
    if (!best || ground < best.ground) best = { side, angle, heading, centerX, centerZ, ground };
  }
  const straightIn = Math.atan2(PERCH.x - start.x, PERCH.z - start.z);
  const { side, angle, heading, centerX, centerZ } = best ?? { side: 1, angle: 0, heading: straightIn, centerX: start.x, centerZ: start.z };
  const ground = Math.max(1e-6, best?.ground ?? Math.hypot(PERCH.x - start.x, PERCH.z - start.z));
  const arc = radius * angle;
  const lift = homeLift(start);
  const climb0 = from.pose.climb;
  return (u) => {
    const along = clamp(u, 0, 1) * ground;
    let x: number;
    let z: number;
    let yaw: number;
    let turn: number;
    if (along < arc) {
      yaw = yaw0 + (side * along) / radius;
      x = centerX - side * radius * Math.cos(yaw);
      z = centerZ + side * radius * Math.sin(yaw);
      turn = side / radius;
    } else {
      yaw = heading;
      const left = ground - along;
      x = PERCH.x - Math.sin(heading) * left;
      z = PERCH.z - Math.cos(heading) * left;
      turn = 0;
    }
    // Her height: on from the loop's climb, down onto the perch from above,
    // and lifted over the middle of the way.
    const k = along / ground;
    const h00 = 2 * k * k * k - 3 * k * k + 1;
    const h10 = k * k * k - 2 * k * k + k;
    const h01 = -2 * k * k * k + 3 * k * k;
    const h11 = k * k * k - k * k;
    const bump = 16 * k * k * (1 - k) * (1 - k);
    const y = h00 * start.y + h10 * ground * climb0 + h01 * PERCH.y + h11 * ground * COMING_IN + lift * bump;
    const dh00 = 6 * k * k - 6 * k;
    const dh10 = 3 * k * k - 4 * k + 1;
    const dh01 = -6 * k * k + 6 * k;
    const dh11 = 3 * k * k - 2 * k;
    const dbump = 32 * k * (1 - k) * (1 - 2 * k);
    const climb = (dh00 * start.y + dh01 * PERCH.y + lift * dbump) / ground + dh10 * climb0 + dh11 * COMING_IN;
    return { point: { x, y, z }, yaw, turn, climb };
  };
}

/** How many short straight pieces a path is measured in. */
const PIECES = 64;

/** How far along a path each of its pieces ends: 0 at its start, up to its whole length at its end. */
export function pathLengths(shape: PathShape): Float64Array {
  const lengths = new Float64Array(PIECES + 1);
  let last = shape(0).point;
  for (let i = 1; i <= PIECES; i++) {
    const { point } = shape(i / PIECES);
    lengths[i] = lengths[i - 1] + Math.hypot(point.x - last.x, point.y - last.y, point.z - last.z);
    last = point;
  }
  return lengths;
}

/** Where on a path, as its shape takes it (0 to 1), a share `along` (0 to 1) of the way along its length is. */
export function pathAt(lengths: Float64Array, along: number): number {
  const whole = lengths[PIECES];
  if (!(whole > 0)) return clamp(along, 0, 1);
  const want = clamp(along, 0, 1) * whole;
  let low = 0;
  let high = PIECES;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (lengths[mid] <= want) low = mid;
    else high = mid;
  }
  const piece = lengths[high] - lengths[low];
  return (low + (piece > 0 ? (want - lengths[low]) / piece : 0)) / PIECES;
}

/** How far Skye flies to get home to her perch from `flown` round her loop, `rise` above it. */
export function homeLength(flown: number, rise: number): number {
  return pathLengths(homeShape(flown, rise))[PIECES];
}

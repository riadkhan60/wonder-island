/**
 * Esme's soap bubbles, as they are drawn: a film in each of the three hoops,
 * the big bubble that one of them becomes when Milo gets in, and the small
 * ones that rise from the suds of her pool. What each is like at a moment is
 * worked out here, with the camera that floats along behind him; the drawing
 * is in `SoapBubbles.tsx` and the rules of the ride in `bubbleRide.ts`.
 */
import { clamp, dampAngle, expDamp, lerp, smoothstep } from "@/game/core/math";
import { createRng } from "@/game/core/rng";
import { BUBBLE, bubbleAt, rideLength, type BubbleRide } from "@/game/logic/bubbleRide";
import type { ShotRuntime } from "@/game/state/runtime";
import { BUBBLE_POOL, BUBBLE_STOPS, supportHeight, tallRounds } from "@/game/world/castle/layout";
import type { Point2, Point3 } from "@/game/world/types";
import { hoopYaw } from "./landmarks";

/** One bubble or film: its middle, which way it looks, and how far it reaches from its middle to the side, up, and to the front. */
export interface Ball extends Point3 {
  yaw: number;
  wide: number;
  high: number;
  deep: number;
}

/** A film in a hoop: how wide, how far it bulges by itself and when Milo is at the hoop, how it breathes then, and from how near it is drawn. */
export const FILM = { wide: 1.39, deep: 0.15, near: 0.42, breath: 0.05, pace: 6, from: 60 } as const;
/** How far the bubble has gone from a hoop, along its way, when there may be a film in that again. */
const RISEN = 10;
/** Seconds from the film to the round bubble. */
const ROUND = 0.9;
/** How much taller and flatter the bubble goes as it floats, how quickly; and how it bobs. */
const WOBBLE = { tall: 0.03, side: 0.014, quick: 2.3 } as const;
const BOB = { far: 0.09, quick: 1.35 } as const;

/** The small bubbles over the pool: how many, how high they go, how far the wind takes them, and from how near they are drawn. */
export const SMALL = { count: 9, up: 5.4, drift: 2.2 } as const;
export const SUDS_FROM = 55;

const rng = createRng(41);
const SMALL_ONES = Array.from({ length: SMALL.count }, (_, i) => {
  const angle = ((i + rng() * 0.7) / SMALL.count) * Math.PI * 2;
  const out = (0.25 + rng() * 0.45) * BUBBLE_POOL.radius;
  return { x: BUBBLE_POOL.x + Math.cos(angle) * out, z: BUBBLE_POOL.z + Math.sin(angle) * out, size: 0.13 + rng() * 0.24, lasts: 6.5 + rng() * 4, from: (i * 0.618) % 1 };
});

/** What has to be remembered of the films from one frame to the next. */
export interface Bubbles {
  films: { size: number; bulge: number }[];
  /** Seconds since Milo got in; null when he is in none. */
  since: number | null;
  balls: Ball[];
}

export const newBubbles = (): Bubbles => ({ films: BUBBLE_STOPS.map(() => ({ size: 1, bulge: 0 })), since: null, balls: [] });

export interface BubbleView {
  ride: BubbleRide | null;
  time: number;
  dt: number;
  milo: Point2;
  /** Where the camera is. */
  eye: Point2;
  /** Whether the child's device asks for less motion. */
  still: boolean;
}

/** How far the bubble bobs up and down now: not at all in the hoops at either end. */
function bob(ride: BubbleRide, time: number, still: boolean): number {
  if (still) return 0;
  const free = smoothstep(2, 14, Math.min(ride.along, rideLength(ride.from, ride.to) - ride.along));
  return Math.sin(time * BOB.quick) * BOB.far * free;
}

/** Where Milo's feet are in the bubble, and which way he looks. */
export function floating(ride: BubbleRide, time: number, still = false): Point3 & { yaw: number } {
  const at = bubbleAt(ride);
  return { ...at, y: at.y + bob(ride, time, still) };
}

/** Everything there is of soap bubbles now: the three films in the order of the hoops, the one Milo is in, if he is in one, and the small ones. The list is used again the next time. */
export function drawBubbles(bubbles: Bubbles, { ride, time, dt, milo, eye, still }: BubbleView): readonly Ball[] {
  const { films, balls } = bubbles;
  let count = 0;
  const put = (x: number, y: number, z: number, yaw: number, wide: number, high: number, deep: number) => {
    balls[count] ??= { x: 0, y: 0, z: 0, yaw: 0, wide: 0, high: 0, deep: 0 };
    Object.assign(balls[count++], { x, y, z, yaw, wide, high, deep });
  };
  const begins = ride !== null && bubbles.since === null;
  bubbles.since = ride === null ? null : begins ? 0 : bubbles.since! + dt;

  BUBBLE_STOPS.forEach((stop, i) => {
    const film = films[i];
    let there = true;
    if (ride) {
      // The film he got into has gone with him, and where the bubble is about to come down there is none in its way.
      if (stop.id === ride.from) there = ride.along > RISEN;
      if (stop.id === ride.to) there = rideLength(ride.from, ride.to) - ride.along > RISEN;
      if (begins && stop.id === ride.from) film.size = 0;
    }
    film.size = expDamp(film.size, there ? 1 : 0, FILM.pace, dt);
    const here = Math.hypot(milo.x - stop.x, milo.z - stop.z) <= BUBBLE.reach;
    film.bulge = expDamp(film.bulge, here ? 1 : 0, FILM.pace, dt);
    const breath = still ? 0 : Math.sin(time * 2.4 + i * 2) * FILM.breath;
    // It comes up in its ring as one gets nearer.
    const size = film.size * smoothstep(FILM.from, FILM.from - 8, Math.hypot(eye.x - stop.x, eye.z - stop.z));
    put(stop.x, stop.y + BUBBLE.low + BUBBLE.middle, stop.z, hoopYaw(stop), FILM.wide * size, FILM.wide * size, size * (lerp(FILM.deep, FILM.near, film.bulge) + breath * film.bulge));
  });

  if (ride) {
    const at = floating(ride, time, still);
    const round = smoothstep(0, ROUND, bubbles.since ?? ROUND);
    const tall = still ? 1 : 1 + Math.sin(time * WOBBLE.quick) * WOBBLE.tall * round;
    const side = still ? 1 : 1 + Math.sin(time * WOBBLE.quick * 0.74 + 1) * WOBBLE.side * round;
    const wide = lerp(FILM.wide, BUBBLE.radius, round);
    put(at.x, at.y + BUBBLE.middle, at.z, at.yaw, (wide / Math.sqrt(tall)) * side, wide * tall, lerp(FILM.near, BUBBLE.radius, round) / Math.sqrt(tall) / side);
  }

  if (Math.hypot(eye.x - BUBBLE_POOL.x, eye.z - BUBBLE_POOL.z) <= SUDS_FROM)
    for (const { x, z, size, lasts, from } of SMALL_ONES) {
      const t = (from + (still ? 0 : time / lasts)) % 1;
      const r = size * smoothstep(0, 0.09, t) * (1 - smoothstep(0.94, 1, t));
      const sway = Math.sin(t * 9 + from * 6) * 0.16;
      put(x + SMALL.drift * t * t * 0.9, BUBBLE_POOL.y + 0.34 + SMALL.up * t, z + sway, 0, r, r, r);
    }
  balls.length = count;
  return balls;
}

// ---------------------------------------------------------------------------
// The camera
// ---------------------------------------------------------------------------

/**
 * Behind the bubble and over it, looking on ahead and a little down, over the
 * castle. While it is lower than `clearOf`, and a wall or a tower stands
 * behind the bubble, it looks from a little to one side, at most `aside`
 * round, where there is `room` beside whatever stands; higher than that
 * nothing is in its way.
 */
export const FLOAT_SHOT = { back: 7.4, up: 2.8, ahead: 6, lookUp: -0.1, room: 0.8, aside: 0.9, clearOf: 12.4, turn: 1.7 } as const;

/** What the camera remembers from one frame to the next: which way it looks. */
export interface FloatEye {
  heading: number | null;
}

export const newFloatEye = (): FloatEye => ({ heading: null });

let walls: ReturnType<typeof tallRounds> | null = null;

/** Whether nothing stands between the bubble and the camera behind it, when that looks this way. */
function roomBehind(at: Point2, heading: number): boolean {
  walls ??= tallRounds();
  const [ax, az] = [Math.sin(heading), Math.cos(heading)];
  return walls.every((wall) => {
    const [dx, dz] = [at.x - wall.x, at.z - wall.z];
    const along = clamp(dx * ax + dz * az, 0, FLOAT_SHOT.back);
    return Math.hypot(dx - ax * along, dz - az * along) >= wall.reach + FLOAT_SHOT.room;
  });
}

/** Which way the camera looks: the way the bubble floats or, where something stands behind it, the nearest to that which is free. */
function freeHeading(at: Point2 & { yaw: number }): number {
  for (let aside = 0; aside <= FLOAT_SHOT.aside; aside += 0.1) for (const side of [aside, -aside]) if (roomBehind(at, at.yaw + side)) return at.yaw + side;
  return at.yaw;
}

/** Where the camera is for the bubble with Milo's feet at `at`. */
export function bubbleShot(at: Point3 & { yaw: number }, eye: FloatEye, dt: number, out: ShotRuntime): ShotRuntime {
  const { back, up, ahead, lookUp, clearOf, turn } = FLOAT_SHOT;
  const wanted = at.y + up < clearOf ? freeHeading(at) : at.yaw;
  eye.heading = eye.heading === null ? wanted : dampAngle(eye.heading, wanted, turn, dt);
  const [ax, az] = [Math.sin(eye.heading), Math.cos(eye.heading)];
  out.x = at.x - ax * back;
  out.z = at.z - az * back;
  out.y = Math.max(at.y + up, supportHeight(out.x, out.z) + 2);
  out.lookX = at.x + ax * ahead;
  out.lookY = at.y + lookUp;
  out.lookZ = at.z + az * ahead;
  return out;
}

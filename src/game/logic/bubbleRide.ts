/**
 * Esme's soap bubble: big enough for Milo to stand in, and strong enough to
 * carry him over the castle's walls. A hoop with a bubble ready in it stands
 * on a post by the den, in the courtyard and in the middle of the maze. It
 * goes up out of the hoop first, and then the wind takes it.
 *
 * The three lie in a row, and the wind blows along it: from the den the
 * bubble floats over the courtyard to the maze, and from the maze over the
 * courtyard back to the den; from the courtyard it goes to the maze. There is
 * nothing to do on the way but look. A child who has seen enough asks to come
 * down, and it lands in the courtyard if that is still ahead.
 */
import { clamp, lerp } from "@/game/core/math";
import { BUBBLE_STOPS, type BubbleStop } from "@/game/world/castle/layout";

export type BubbleStopId = BubbleStop["id"];

export const BUBBLE = {
  /** Metres a second, and how quickly it gets to that and comes to rest. */
  top: 6,
  ease: 1.7,
  /** How fast it still drifts as it touches down. */
  last: 0.7,
  /** How high above the sea Milo's feet are once it is up, and the metres of its way in which it rises and in which it comes down. It drifts half as far meanwhile. */
  high: 13.6,
  climb: 22,
  /** Milo's feet above the ground at a hoop, which stands on a post, before it leaves and as it lands. */
  low: 1.6,
  /** The bubble itself: how big, and its middle above Milo's feet. */
  radius: 1.4,
  middle: 0.8,
  /** How close to a hoop Milo stands to get in, along the ground. */
  reach: 2.4,
  /** The way is rounded over this many metres where it bends over the courtyard. */
  round: 9,
  /** How far it has gone before it can be asked to come down: a finger that presses twice at the hoop asks for nothing. */
  asked: 4,
} as const;

const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

export interface BubbleRide {
  from: BubbleStopId;
  to: BubbleStopId;
  /** Metres along its way, up and down and across, and how fast it goes. */
  along: number;
  speed: number;
  time: number;
}

const placeOf = (id: BubbleStopId): number => BUBBLE_STOPS.findIndex((s) => s.id === id);
const LAST = BUBBLE_STOPS.length - 1;

/** Where the bubble from a stop goes when nobody asks it to come down sooner. */
export const bubbleTo = (from: BubbleStopId): BubbleStopId => BUBBLE_STOPS[placeOf(from) === LAST ? 0 : LAST].id;

export const startBubble = (from: BubbleStopId, now: number): BubbleRide => ({ from, to: bubbleTo(from), along: 0, speed: 0, time: now });

/** The stops from one to another, both of them and all between. */
function stopsOf(from: BubbleStopId, to: BubbleStopId): BubbleStop[] {
  const a = placeOf(from);
  const b = placeOf(to);
  return a <= b ? BUBBLE_STOPS.slice(a, b + 1) : BUBBLE_STOPS.slice(b, a + 1).reverse();
}

/** How far it is over the ground from one stop to another, by those between. */
function groundLength(from: BubbleStopId, to: BubbleStopId): number {
  const stops = stopsOf(from, to);
  return stops.slice(1).reduce((sum, s, i) => sum + Math.hypot(s.x - stops[i].x, s.z - stops[i].z), 0);
}

/** How long its way is from one stop to another, with the going up and the coming down. */
export const rideLength = (from: BubbleStopId, to: BubbleStopId): number => groundLength(from, to) + BUBBLE.climb;

/** The place so far along the straight ways between the stops. */
function straightAt(stops: readonly BubbleStop[], along: number): { x: number; z: number } {
  let left = Math.max(0, along);
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    const piece = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= piece || i === stops.length - 1) {
      const t = clamp(left / piece, 0, 1);
      return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) };
    }
    left -= piece;
  }
  return { x: stops[0].x, z: stops[0].z };
}

/** The same, with the bend over the courtyard rounded: the middle of a stretch of the way round about it. */
function roundedAt(stops: readonly BubbleStop[], length: number, along: number): { x: number; z: number } {
  const wide = Math.min(BUBBLE.round, along, length - along);
  const parts = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((part) => straightAt(stops, along + part * wide));
  return { x: parts.reduce((sum, p) => sum + p.x, 0) / parts.length, z: parts.reduce((sum, p) => sum + p.z, 0) / parts.length };
}

const smooth = (t: number): number => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

/** How far over the ground it has drifted, so far along the way up: hardly at all at first, and with all its speed at the top. */
const drifted = (up: number): number => {
  const t = clamp(up / BUBBLE.climb, 0, 1);
  return BUBBLE.climb * (t ** 3 - t ** 4 / 2) + Math.max(0, up - BUBBLE.climb);
};

/** Where Milo's feet are, and which way the bubble floats, which is the way he looks. */
export function bubbleAt(ride: BubbleRide): { x: number; y: number; z: number; yaw: number } {
  const stops = stopsOf(ride.from, ride.to);
  const ground = groundLength(ride.from, ride.to);
  const left = ground + BUBBLE.climb - ride.along;
  // Reckoned from the end that is nearer.
  const rising = ride.along < left;
  const across = rising ? drifted(ride.along) : ground - drifted(left);
  const { x, z } = roundedAt(stops, ground, across);
  const back = roundedAt(stops, ground, Math.max(0, across - 1));
  const on = roundedAt(stops, ground, Math.min(ground, across + 1));
  const y = lerp((rising ? stops[0].y : stops[stops.length - 1].y) + BUBBLE.low, BUBBLE.high, smooth((rising ? ride.along : left) / BUBBLE.climb));
  return { x, y, z, yaw: Math.atan2(on.x - back.x, on.z - back.z) };
}

/** Moves the bubble on to `now`; `over` once it has come down. */
export function tickBubble(ride: BubbleRide, now: number): { ride: BubbleRide; over: boolean } {
  const length = rideLength(ride.from, ride.to);
  let left = Math.min(MAX_GAP, now - ride.time);
  if (left <= 0) return { ride, over: ride.along >= length };
  let { along, speed } = ride;
  while (left > 1e-9 && along < length) {
    const dt = Math.min(MAX_STEP, left);
    left -= dt;
    speed = Math.min(BUBBLE.top, speed + BUBBLE.ease * dt, Math.sqrt(BUBBLE.last ** 2 + 2 * BUBBLE.ease * (length - along)));
    along = Math.min(length, along + speed * dt);
  }
  return { ride: { ...ride, along, speed, time: now }, over: along >= length };
}

/** The stop it could still come down at before the end of its way, or null; none in the first moments, while it leaves the hoop. */
export function earlyStop(ride: BubbleRide): BubbleStopId | null {
  if (ride.along < BUBBLE.asked) return null;
  const between = stopsOf(ride.from, ride.to).slice(1, -1);
  // As long as it has not begun to pass over it.
  return between.find((s) => ride.along <= rideLength(ride.from, s.id) - BUBBLE.climb)?.id ?? null;
}

/** The child asks to come down: at the next stop on the way, if there is one. */
export function comeDown(ride: BubbleRide): BubbleRide {
  const to = earlyStop(ride);
  return to === null ? ride : { ...ride, to };
}

/** Where Milo is set down at a stop, and which way he looks. */
export const bubbleStand = (id: BubbleStopId): BubbleStop["stand"] => BUBBLE_STOPS[placeOf(id)].stand;

/** The stop whose hoop Milo stands at, or null. */
export function bubbleStopNear(milo: { x: number; z: number }): BubbleStopId | null {
  return BUBBLE_STOPS.find((s) => Math.hypot(milo.x - s.x, milo.z - s.z) <= BUBBLE.reach)?.id ?? null;
}

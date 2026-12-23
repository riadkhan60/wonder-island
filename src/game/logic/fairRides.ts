/**
 * The two rides of Lantern Fair that are there for fun, with nothing to win
 * and nothing to miss.
 *
 * At the helter-skelter Milo goes in by the door, a basket takes him up inside
 * the tower past its round windows, and he slides down round it on a mat and
 * out onto the grass. On the carousel he hops onto the animal nearest to him
 * and goes round twice. Everything goes softly: no step in his place or the way
 * he looks, never quicker than he runs himself, and he can get off at once at
 * any moment. Where he is follows from the ride and the time alone.
 */
import { lerp, smoothstep, wrapAngle } from "@/game/core/math";
import { glideAt, glideTime } from "@/game/core/glide";
import { CAROUSEL, HELTER } from "@/game/world/funfair/layout";
import { CAROUSEL_RING, SLIDE, SLIDE_LENGTH, carouselTurn, helterPoint, seatAt, slideAt, slideHeading } from "@/game/world/funfair/rides";
import { terrainHeight } from "@/game/world/funfair/terrain";
import type { Point3 } from "@/game/world/types";
import { BALL } from "./ball";

export type FairRideId = "helter" | "carousel";
export const FAIR_RIDES = { helter: HELTER, carousel: CAROUSEL } as const;

export interface FairRide {
  id: FairRideId;
  /** The game clock when Milo got on, and where he stood. */
  since: number;
  from: Point3 & { yaw: number };
  /** Which of the carousel's animals he is on. */
  seat: number;
  /** The part of the way that was told last. */
  told: FairRidePart;
}

/**
 * The parts of the way: in at the door, up in the basket, out at the top and
 * down the slide; or onto the animal, round, and down from it.
 */
export type FairRidePart = "in" | "up" | "out" | "slide" | "on" | "round" | "down";

export interface FairRidePlace extends Point3 {
  yaw: number;
  /** How quickly he goes, for the wind in his ears. */
  speed: number;
  pose: "stand" | "sit" | "ride";
  part: FairRidePart;
}

export type FairRideEvent = { type: "part"; part: FairRidePart } | { type: "over" };

/** How long each part takes, and how quick the slide and the carousel get. */
const HELTERING = { in: 2.4, up: 4.2, out: 1.6, speed: 3.6, ease: 2.2, inside: 0.35, door: 2.4 } as const;
const ROUNDING = { hop: 1.3, turns: 2, speed: 0.62, ease: 4, arc: 0.5 } as const;

const SLIDE_TIME = glideTime(SLIDE_LENGTH, HELTERING.speed, HELTERING.ease);
const ROUND_ANGLE = ROUNDING.turns * 2 * Math.PI;
const ROUND_TIME = glideTime(ROUND_ANGLE, ROUNDING.speed, ROUNDING.ease);

/** How near the foot of a ride Milo has to stand, how far off the ground he may be, and how near to his ball it is the ball he is at. */
const NEAR = { door: 1.9, before: 4.7, carousel: 1.25, off: 0.7, ball: 0.6 } as const;

/**
 * The ride Milo is standing at, or null: at the helter-skelter before its
 * door, at the carousel anywhere round it. Right beside his ball, if it waits
 * there, he is at the ball; a step away from it he is at the ride again.
 */
export function fairRideNear(milo: Point3, ball: { x: number; z: number } | null = null): FairRideId | null {
  if (ball && Math.hypot(milo.x - ball.x, milo.z - ball.z) < BALL.radius + NEAR.ball) return null;
  const door = helterPoint(0, NEAR.before);
  const helter = Math.hypot(milo.x - door.x, milo.z - door.z) <= NEAR.door;
  const away = Math.hypot(milo.x - CAROUSEL.x, milo.z - CAROUSEL.z);
  if (!helter && away > CAROUSEL.radius + NEAR.carousel) return null;
  if (Math.abs(milo.y - terrainHeight(milo.x, milo.z)) > NEAR.off) return null;
  return helter ? "helter" : "carousel";
}

/** How far round the carousel is: turning slowly by itself, and twice round quicker while Milo rides. */
export function carouselAngle(ride: Pick<FairRide, "id" | "since"> | null, now: number): number {
  const ridden = ride && ride.id === "carousel" ? glideAt(now - ride.since - ROUNDING.hop, ROUND_ANGLE, ROUNDING.speed, ROUNDING.ease) : 0;
  return carouselTurn(now) - ridden;
}

export function startFairRide(id: FairRideId, from: Point3 & { yaw: number }, now: number): FairRide {
  const ride: FairRide = { id, since: now, from: { x: from.x, y: from.y, z: from.z, yaw: from.yaw }, seat: 0, told: id === "helter" ? "in" : "on" };
  if (id === "helter") return ride;
  // The animal that will be nearest to him by the time he has hopped.
  const there = now + ROUNDING.hop;
  let nearest = Infinity;
  for (let seat = 0; seat < CAROUSEL_RING.seats; seat++) {
    const at = seatAt(seat, carouselTurn(there), there);
    const away = Math.hypot(at.x - from.x, at.z - from.z);
    if (away < nearest) [nearest, ride.seat] = [away, seat];
  }
  return ride;
}

/** How long a ride takes from getting on to standing on the ground again. */
export const fairRideTime = (ride: Pick<FairRide, "id">): number =>
  ride.id === "helter" ? HELTERING.in + HELTERING.up + HELTERING.out + SLIDE_TIME : 2 * ROUNDING.hop + ROUND_TIME;

/** From one way of looking to another, the shorter way round. */
const turnTo = (from: number, to: number, t: number): number => from + wrapAngle(to - from) * t;

function inHelter(ride: FairRide, after: number): FairRidePlace {
  const { from } = ride;
  const { in: walk, up, out, inside, door } = HELTERING;
  const floor = HELTER.y + 0.12;
  const deck = HELTER.y + SLIDE.deck;
  const middle = helterPoint(0, inside);
  if (after < walk) {
    // A soft bend, so that he goes straight in through the door from wherever he stood.
    const t = smoothstep(0, walk, after);
    const before = helterPoint(0, door);
    const bend = (a: number, b: number, c: number) => (1 - t) * (1 - t) * a + 2 * t * (1 - t) * b + t * t * c;
    const x = bend(from.x, before.x, middle.x);
    const z = bend(from.z, before.z, middle.z);
    const y = lerp(from.y + terrainHeight(x, z) - terrainHeight(from.x, from.z), floor, smoothstep(0.55, 0.95, t));
    return { x, y, z, yaw: turnTo(from.yaw, HELTER.yaw + Math.PI, smoothstep(0, walk * 0.6, after)), speed: 2.2, pose: "stand", part: "in" };
  }
  if (after < walk + up) {
    const t = after - walk;
    // He turns round as the basket sets off, to look out of the windows.
    const yaw = HELTER.yaw + Math.PI * (1 - smoothstep(0, up * 0.35, t));
    return { ...middle, y: lerp(floor, deck, smoothstep(0, up, t)), yaw, speed: 1, pose: "stand", part: "up" };
  }
  if (after < walk + up + out) {
    const t = smoothstep(0, out, after - walk - up);
    const top = slideAt(0);
    // Out to the top of the slide, and round to face the way it goes.
    const yaw = turnTo(HELTER.yaw, slideHeading(0), smoothstep(0.35, 1, t));
    return { x: lerp(middle.x, top.x, t), y: deck, z: lerp(middle.z, top.z, t), yaw, speed: 1, pose: "stand", part: "out" };
  }
  const t = after - walk - up - out;
  const along = glideAt(t, SLIDE_LENGTH, HELTERING.speed, HELTERING.ease);
  const speed = (glideAt(t + 0.05, SLIDE_LENGTH, HELTERING.speed, HELTERING.ease) - along) / 0.05;
  return { ...slideAt(along), yaw: slideHeading(along), speed, pose: "sit", part: "slide" };
}

/** The way his animal heads so long after he got on: at the end of a hop it is where he will be looking, or has been. */
const headingOf = (ride: FairRide, after: number): number => seatAt(ride.seat, carouselAngle(ride, ride.since + after), 0).yaw;

/** Where he steps down from the animal: straight out from where it will be then. */
function stepDown(ride: FairRide): Point3 & { yaw: number } {
  return beside(seatAt(ride.seat, carouselAngle(ride, ride.since + fairRideTime(ride)), 0).angle);
}

/** On the ground beside the carousel, looking away from it. */
function beside(angle: number): Point3 & { yaw: number } {
  const x = CAROUSEL.x + Math.sin(angle) * CAROUSEL_RING.off;
  const z = CAROUSEL.z + Math.cos(angle) * CAROUSEL_RING.off;
  return { x, y: terrainHeight(x, z), z, yaw: wrapAngle(angle) };
}

function onCarousel(ride: FairRide, after: number): FairRidePlace {
  const now = ride.since + after;
  const seat = seatAt(ride.seat, carouselAngle(ride, now), now);
  const end = ROUNDING.hop + ROUND_TIME;
  if (after < ROUNDING.hop) {
    const t = smoothstep(0, ROUNDING.hop, after);
    const { from } = ride;
    const y = lerp(from.y, seat.y, t) + ROUNDING.arc * Math.sin(Math.PI * t);
    return { x: lerp(from.x, seat.x, t), y, z: lerp(from.z, seat.z, t), yaw: turnTo(from.yaw, headingOf(ride, ROUNDING.hop), t), speed: 1.5, pose: t < 0.7 ? "stand" : "ride", part: "on" };
  }
  if (after < end) {
    const speed = (Math.abs(carouselAngle(ride, now + 0.05) - carouselAngle(ride, now)) / 0.05) * CAROUSEL_RING.reach;
    return { x: seat.x, y: seat.y, z: seat.z, yaw: seat.yaw, speed, pose: "ride", part: "round" };
  }
  const t = smoothstep(end, end + ROUNDING.hop, after);
  const down = stepDown(ride);
  const y = lerp(seat.y, down.y, t) + ROUNDING.arc * Math.sin(Math.PI * t);
  return { x: lerp(seat.x, down.x, t), y, z: lerp(seat.z, down.z, t), yaw: turnTo(headingOf(ride, end), down.yaw, t), speed: 1.5, pose: t > 0.3 ? "stand" : "ride", part: "down" };
}

/** Where Milo is on his ride, which way he looks and how he holds himself. */
export function fairRideAt(ride: FairRide, now: number): FairRidePlace {
  const after = Math.max(0, Math.min(now - ride.since, fairRideTime(ride)));
  return ride.id === "helter" ? inHelter(ride, after) : onCarousel(ride, after);
}

/** Where he stands once he gets off, at the end or before: beside the end of the slide, or straight out from his animal. */
export function fairRideOff(ride: FairRide, now: number): { x: number; z: number; yaw: number } {
  if (ride.id === "helter") {
    const end = slideAt(SLIDE_LENGTH);
    return { x: end.x, z: end.z, yaw: slideHeading(SLIDE_LENGTH) };
  }
  const { x, z, yaw } = now - ride.since >= ROUNDING.hop + ROUND_TIME ? stepDown(ride) : beside(seatAt(ride.seat, carouselAngle(ride, now), now).angle);
  return { x, z, yaw };
}

const PARTS: Record<FairRideId, readonly FairRidePart[]> = { helter: ["in", "up", "out", "slide"], carousel: ["on", "round", "down"] };

/** Moves a ride along to `now`: what part of it has begun, and null once it is over. */
export function tickFairRide(ride: FairRide, now: number): { ride: FairRide | null; events: FairRideEvent[] } {
  const parts = PARTS[ride.id];
  const { part } = fairRideAt(ride, now);
  const events: FairRideEvent[] = parts.slice(parts.indexOf(ride.told) + 1, parts.indexOf(part) + 1).map((begun) => ({ type: "part", part: begun }));
  if (now - ride.since >= fairRideTime(ride)) return { ride: null, events: [...events, { type: "over" }] };
  return { ride: part === ride.told ? ride : { ...ride, told: part }, events };
}

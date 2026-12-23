/**
 * The two rides of Lantern Fair that are there for fun, with nothing to win
 * and nothing to miss.
 *
 * At the helter-skelter Milo goes in by the door and hops into a basket, which
 * takes him up inside the tower past its round windows; at the top he hops out
 * of it, slides down round the tower on a mat, and hops off onto the grass. On
 * the carousel he hops onto the animal nearest to him and goes round about
 * twice, until he is on the side it is looked on from. Everything goes softly:
 * no step in his place or the way he looks, never quicker than he runs himself,
 * and he can get off at once at any moment. Once off he looks back at the ride,
 * so that the camera behind him has nothing before it. Where he is follows from
 * the ride and the time alone.
 */
import { clamp, lerp, smoothstep, wrapAngle } from "@/game/core/math";
import { glideAt, glideTime } from "@/game/core/glide";
import { CAROUSEL, HELTER } from "@/game/world/funfair/layout";
import { BASKET, CAROUSEL_RING, SLIDE, SLIDE_LENGTH, carouselTurn, helterPoint, seatAt, slideAt, slideHeading } from "@/game/world/funfair/rides";
import { terrainHeight } from "@/game/world/funfair/terrain";
import type { Point3 } from "@/game/world/types";
import { BALL } from "./ball";

export type FairRideId = "helter" | "carousel";
export const FAIR_RIDES = { helter: HELTER, carousel: CAROUSEL } as const;
/** The side each of them is looked on from while Milo rides: a direction, counted from its middle. */
export const SEEN_FROM: Readonly<Record<FairRideId, number>> = { helter: HELTER.yaw - 0.24, carousel: CAROUSEL.yaw - 0.35 };

export interface FairRide {
  id: FairRideId;
  /** The game clock when Milo got on, and where he stood. */
  since: number;
  from: Point3 & { yaw: number };
  /** Which of the carousel's animals he is on, how far the carousel was ahead of its own slow turning when he got on, and how far round it takes him. */
  seat: number;
  turned: number;
  round: number;
  /** The part of the way that was told last. */
  told: FairRidePart;
}

/**
 * The parts of the way: in at the door, up in the basket, out at the top, down
 * the slide and off it; or onto the animal, round, and down from it.
 */
export type FairRidePart = "in" | "up" | "out" | "slide" | "off" | "on" | "round" | "down";

export interface FairRidePlace extends Point3 {
  yaw: number;
  /** How quickly he goes, for the wind in his ears. */
  speed: number;
  pose: "stand" | "sit" | "ride";
  /** What his feet do while he does not sit: they walk, or he is in the air in the middle of a hop. */
  feet: "stand" | "walk" | "air";
  part: FairRidePart;
}

export type FairRideEvent = { type: "part"; part: FairRidePart } | { type: "over" };

/** How long each part takes, and how quick the slide and the carousel get. */
const HELTERING = { walk: 1.9, hop: 0.9, up: 4.2, out: 1.6, speed: 3.6, ease: 2.2 } as const;
/** Where he turns towards the door and where he hops from, in front of the tower's middle, and how high he hops over the side of the basket going in and out. */
const DOORWAY = { turn: 3.3, foot: 2.25, into: 0.64, outOf: 0.72 } as const;
/** The hop off his mat at the end of the slide, over the cushion: how long, how high and how far. */
const OFF = { hop: 0.9, over: 0.35, far: 1.2 } as const;
/** On the carousel: how long and how high he hops on and off, how often he goes round, more or less, and how far round from where it is looked on from he gets down: he has just come by right in front, and the way back to the paths is open there. */
const ROUNDING = { hop: 1.3, turns: 1.7, speed: 0.62, ease: 4, arc: 0.5, down: -0.4 } as const;
/** How long the carousel takes to come down to its own slow turning, roughly, when he gets off in the middle. */
const RUNS_ON = 1.1;

const IN_TIME = HELTERING.walk + HELTERING.hop;
const TOP_TIME = IN_TIME + HELTERING.up + HELTERING.out;
/** How long after getting on he stands in the basket, how long until he is up and hops out of it, has hopped, begins to slide, and is at the end of the slide. */
export const HELTER_TIMES = {
  up: IN_TIME,
  out: IN_TIME + HELTERING.up,
  clear: IN_TIME + HELTERING.up + HELTERING.hop,
  slide: TOP_TIME,
  off: TOP_TIME + glideTime(SLIDE_LENGTH, HELTERING.speed, HELTERING.ease),
} as const;
/** Where he comes down when he hops off the mat. */
export const SLIDE_LANDING = helterPoint(-SLIDE.reach, SLIDE.runOut + OFF.far);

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

/** How far a ride has turned the carousel by itself, so long after it began. */
const riddenRound = (ride: Pick<FairRide, "round">, after: number): number => glideAt(after - ROUNDING.hop, ride.round, ROUNDING.speed, ROUNDING.ease);

/** How far round the carousel is: turning slowly by itself, and about twice round quicker while Milo rides. */
export function carouselAngle(ride: Pick<FairRide, "id" | "since" | "turned" | "round"> | null, now: number): number {
  return carouselTurn(now) - (ride && ride.id === "carousel" ? ride.turned + riddenRound(ride, now - ride.since) : 0);
}

/** How far round the carousel takes him: about twice, and just so much more or less that he gets down where he is easy to see. */
function wayRound({ since, seat, turned }: FairRide): number {
  const { hop, turns, speed, ease, down } = ROUNDING;
  const twice = turns * 2 * Math.PI;
  const landing = since + 2 * hop + glideTime(twice, speed, ease);
  const there = carouselTurn(landing) - turned - twice + (seat * 2 * Math.PI) / CAROUSEL_RING.seats;
  // A longer way takes longer, and the carousel's own slow turning goes on all the while.
  return twice + wrapAngle(there - SEEN_FROM.carousel - down) / (1 + CAROUSEL_RING.idle / speed);
}

/** How far the carousel is ahead of its own slow turning when nobody rides it any more, how quickly it still ran on, and when that was. */
export interface CarouselSpin {
  far: number;
  speed: number;
  since: number;
}

/** What the carousel is left with when Milo gets off, at the end or before it. */
export function leaveCarousel(ride: FairRide | null, now: number): CarouselSpin {
  if (!ride || ride.id !== "carousel") return { far: 0, speed: 0, since: now };
  const after = now - ride.since;
  return { far: ride.turned + riddenRound(ride, after), speed: (riddenRound(ride, after) - riddenRound(ride, after - 0.01)) / 0.01, since: now };
}

/** How far ahead of its own slow turning it is by now: it runs on a little, and more and more slowly. */
export const spinNow = ({ far, speed, since }: CarouselSpin, now: number): number => far + speed * RUNS_ON * (1 - Math.exp(-(now - since) / RUNS_ON));

export function startFairRide(id: FairRideId, from: Point3 & { yaw: number }, now: number, turned = 0): FairRide {
  const ride: FairRide = { id, since: now, from: { x: from.x, y: from.y, z: from.z, yaw: from.yaw }, seat: 0, turned, round: 0, told: id === "helter" ? "in" : "on" };
  if (id === "helter") return ride;
  // The animal that will be nearest to him by the time he has hopped.
  const there = now + ROUNDING.hop;
  let nearest = Infinity;
  for (let seat = 0; seat < CAROUSEL_RING.seats; seat++) {
    const at = seatAt(seat, carouselAngle(ride, there), there);
    const away = Math.hypot(at.x - from.x, at.z - from.z);
    if (away < nearest) [nearest, ride.seat] = [away, seat];
  }
  ride.round = wayRound(ride);
  return ride;
}

/** How long a ride takes from getting on to standing on the ground again. */
export const fairRideTime = (ride: Pick<FairRide, "id" | "round">): number =>
  ride.id === "helter" ? HELTER_TIMES.off + OFF.hop : 2 * ROUNDING.hop + glideTime(ride.round, ROUNDING.speed, ROUNDING.ease);

/** From one way of looking to another, the shorter way round. */
const turnTo = (from: number, to: number, t: number): number => from + wrapAngle(to - from) * t;

/** How far down the slide he is, in metres along it from its top. */
export const slidDown = (ride: Pick<FairRide, "since">, now: number): number => glideAt(now - ride.since - HELTER_TIMES.slide, SLIDE_LENGTH, HELTERING.speed, HELTERING.ease);

/** A hop from one place to another, so high over the straight line between them in its middle, and how far through it he is from 0 to 1. */
function hop(from: Point3, to: Point3, over: number, t: number): Point3 {
  const s = smoothstep(0, 1, t);
  return { x: lerp(from.x, to.x, s), y: lerp(from.y, to.y, s) + over * Math.sin(Math.PI * clamp(t, 0, 1)), z: lerp(from.z, to.z, s) };
}

/**
 * The way he looks when he has got off a ride beside it: back at it, and
 * turned so far that the camera behind him stands out on the grass, on the
 * side it looked on from. From the far side of a ride that is half round it.
 */
function lookingBack(id: FairRideId, x: number, z: number): number {
  const there = Math.atan2(x - FAIR_RIDES[id].x, z - FAIR_RIDES[id].z);
  return wrapAngle(SEEN_FROM[id] + wrapAngle(there - SEEN_FROM[id]) / 2 + Math.PI);
}

/** Where he stands when he is off the helter-skelter, whenever he gets off. */
const offHelter = (): { x: number; z: number; yaw: number } => ({ ...SLIDE_LANDING, yaw: lookingBack("helter", SLIDE_LANDING.x, SLIDE_LANDING.z) });

function inHelter(ride: FairRide, after: number): FairRidePlace {
  const { from } = ride;
  const { walk, hop: hopping, up, out } = HELTERING;
  const end = after - HELTER_TIMES.off;
  const deck = HELTER.y + SLIDE.deck;
  const inside = helterPoint(0, BASKET.inside);
  const basket = { ...inside, y: HELTER.y + BASKET.floor };
  const inward = turnTo(from.yaw, HELTER.yaw + Math.PI, smoothstep(0, walk * 0.7, after));
  const foot = helterPoint(0, DOORWAY.foot);
  if (after < walk) {
    // A soft bend, so that he comes straight up to the door from wherever he stood.
    const t = smoothstep(0, walk, after);
    const turn = helterPoint(0, DOORWAY.turn);
    const bend = (a: number, b: number, c: number) => (1 - t) * (1 - t) * a + 2 * t * (1 - t) * b + t * t * c;
    const [x, z] = [bend(from.x, turn.x, foot.x), bend(from.z, turn.z, foot.z)];
    return { x, y: terrainHeight(x, z) + (from.y - terrainHeight(from.x, from.z)) * (1 - t), z, yaw: inward, speed: 2.2, pose: "stand", feet: "walk", part: "in" };
  }
  if (after < IN_TIME) {
    const at = hop({ ...foot, y: terrainHeight(foot.x, foot.z) }, basket, DOORWAY.into, (after - walk) / hopping);
    return { ...at, yaw: inward, speed: 1.5, pose: "stand", feet: "air", part: "in" };
  }
  if (after < IN_TIME + up) {
    const t = after - IN_TIME;
    // He turns round as the basket sets off, to look out of the windows.
    const yaw = HELTER.yaw + Math.PI * (1 - smoothstep(0, up * 0.35, t));
    return { ...inside, y: lerp(basket.y, deck, smoothstep(0, up, t)), yaw, speed: 1, pose: "stand", feet: "stand", part: "up" };
  }
  if (after < IN_TIME + up + out) {
    const t = after - IN_TIME - up;
    // Out to the top of the slide, and round to face the way it goes.
    const yaw = turnTo(HELTER.yaw, slideHeading(0), smoothstep(out * 0.4, out, t));
    return { ...hop({ ...inside, y: deck }, slideAt(0), DOORWAY.outOf, t / hopping), yaw, speed: 1, pose: "stand", feet: t < hopping ? "air" : "stand", part: "out" };
  }
  if (end >= 0) {
    // Over the cushion with half a turn: he looks up at where he came from.
    const { x, z, yaw } = offHelter();
    const t = end / OFF.hop;
    return { ...hop(slideAt(SLIDE_LENGTH), { x, y: terrainHeight(x, z), z }, OFF.over, t), yaw: turnTo(slideHeading(SLIDE_LENGTH), yaw, smoothstep(0, 1, t)), speed: 1, pose: "stand", feet: "air", part: "off" };
  }
  const along = slidDown(ride, ride.since + after);
  const speed = (slidDown(ride, ride.since + after + 0.05) - along) / 0.05;
  return { ...slideAt(along), yaw: slideHeading(along), speed, pose: "sit", feet: "stand", part: "slide" };
}

/** The way his animal heads so long after he got on: at the end of a hop it is where he will be looking, or has been. */
const headingOf = (ride: FairRide, after: number): number => seatAt(ride.seat, carouselAngle(ride, ride.since + after), 0).yaw;

/** Where he steps down from the animal: straight out from where it will be then. */
function stepDown(ride: FairRide): Point3 & { yaw: number } {
  return beside(seatAt(ride.seat, carouselAngle(ride, ride.since + fairRideTime(ride)), 0).angle);
}

/** On the ground beside the carousel, looking back at it. */
function beside(angle: number): Point3 & { yaw: number } {
  const x = CAROUSEL.x + Math.sin(angle) * CAROUSEL_RING.off;
  const z = CAROUSEL.z + Math.cos(angle) * CAROUSEL_RING.off;
  return { x, y: terrainHeight(x, z), z, yaw: lookingBack("carousel", x, z) };
}

function onCarousel(ride: FairRide, after: number): FairRidePlace {
  const now = ride.since + after;
  const seat = seatAt(ride.seat, carouselAngle(ride, now), now);
  const end = fairRideTime(ride) - ROUNDING.hop;
  if (after < ROUNDING.hop) {
    const t = after / ROUNDING.hop;
    const yaw = turnTo(ride.from.yaw, headingOf(ride, ROUNDING.hop), smoothstep(0, 1, t));
    return { ...hop(ride.from, seat, ROUNDING.arc, t), yaw, speed: 1.5, pose: t < 0.64 ? "stand" : "ride", feet: "air", part: "on" };
  }
  if (after < end) {
    const speed = (Math.abs(carouselAngle(ride, now + 0.05) - carouselAngle(ride, now)) / 0.05) * CAROUSEL_RING.reach;
    return { x: seat.x, y: seat.y, z: seat.z, yaw: seat.yaw, speed, pose: "ride", feet: "stand", part: "round" };
  }
  const t = (after - end) / ROUNDING.hop;
  const down = stepDown(ride);
  const yaw = turnTo(headingOf(ride, end), down.yaw, smoothstep(0, 1, t));
  return { ...hop(seat, down, ROUNDING.arc, t), yaw, speed: 1.5, pose: t > 0.36 ? "stand" : "ride", feet: "air", part: "down" };
}

/** Where Milo is on his ride, which way he looks and how he holds himself. */
export function fairRideAt(ride: FairRide, now: number): FairRidePlace {
  const after = Math.max(0, Math.min(now - ride.since, fairRideTime(ride)));
  return ride.id === "helter" ? inHelter(ride, after) : onCarousel(ride, after);
}

/** Where he stands once he gets off, at the end or before: beside the end of the slide, or straight out from his animal. */
export function fairRideOff(ride: FairRide, now: number): { x: number; z: number; yaw: number } {
  if (ride.id === "helter") return offHelter();
  const { x, z, yaw } = now - ride.since >= fairRideTime(ride) - ROUNDING.hop ? stepDown(ride) : beside(seatAt(ride.seat, carouselAngle(ride, now), now).angle);
  return { x, z, yaw };
}

const PARTS: Record<FairRideId, readonly FairRidePart[]> = { helter: ["in", "up", "out", "slide", "off"], carousel: ["on", "round", "down"] };

/** Moves a ride along to `now`: what part of it has begun, and null once it is over. */
export function tickFairRide(ride: FairRide, now: number): { ride: FairRide | null; events: FairRideEvent[] } {
  const parts = PARTS[ride.id];
  const { part } = fairRideAt(ride, now);
  const events: FairRideEvent[] = parts.slice(parts.indexOf(ride.told) + 1, parts.indexOf(part) + 1).map((begun) => ({ type: "part", part: begun }));
  if (now - ride.since >= fairRideTime(ride)) return { ride: null, events: [...events, { type: "over" }] };
  return { ride: part === ride.told ? ride : { ...ride, told: part }, events };
}

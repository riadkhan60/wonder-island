/**
 * The two rides of Lantern Fair that are there for fun: the helter-skelter,
 * with a basket that goes up inside it and a slide that winds down round it,
 * and the carousel. Their shapes are worked out here once, for whoever rides,
 * draws or walks round them.
 */
import { smoothstep } from "@/game/core/math";
import type { Point3 } from "../types";
import { CAROUSEL, HELTER } from "./layout";
import { terrainHeight } from "./terrain";

/**
 * The slide: how high it starts, how far its middle is from the middle of the
 * tower, how wide it is, how often it goes round, how far it runs out straight
 * at the bottom, how high over the ground it lies there, and over how much of
 * its way it bends from level to sloping and back.
 */
export const SLIDE = { deck: 6.1, reach: 2.45, width: 1.1, turns: 1.75, runOut: 4.1, over: 0.34, bend: 3 } as const;

/**
 * The basket that goes up inside the tower: how far its middle is in front of
 * the tower's, how far out its woven side goes, how high that is over the floor
 * of it, and how high the floor is over the ground while it waits.
 */
export const BASKET = { inside: 0.35, radius: 0.79, rim: 0.52, floor: 0.12 } as const;

const ROUND = SLIDE.turns * 2 * Math.PI * SLIDE.reach;
/** How long it is from top to end, measured along the ground. */
export const SLIDE_LENGTH = ROUND + SLIDE.runOut;

/** A place at the helter-skelter as it is seen from its middle looking out of its front: so far to the left, and so far to the front. */
export function helterPoint(left: number, front: number): { x: number; z: number } {
  const [c, s] = [Math.cos(HELTER.yaw), Math.sin(HELTER.yaw)];
  return { x: HELTER.x + left * c + front * s, z: HELTER.z - left * s + front * c };
}

const EXIT = helterPoint(-SLIDE.reach, SLIDE.runOut);
const EXIT_Y = terrainHeight(EXIT.x, EXIT.z) + 0.04;
/** How far down it goes on its way round, and how much for each metre where it is steepest. */
const DROP = HELTER.y + SLIDE.deck - EXIT_Y - SLIDE.over;
const STEEP = DROP / (ROUND - SLIDE.bend);

/** The cushion at the foot of the slide. Milo steps over it, and a ball as big as his stays off, so that it never waits just where he comes down. */
export const SLIDE_CUSHION = { x: EXIT.x, z: EXIT.z, radius: 0.6 } as const;

/** Where the slide's floor is, so many metres along it from the top: it winds down round the tower and runs out to the front beside the door. */
export function slideAt(along: number): Point3 {
  const s = Math.max(0, Math.min(along, SLIDE_LENGTH));
  if (s > ROUND) {
    const out = s - ROUND;
    const down = smoothstep(0, SLIDE.runOut * 0.8, out);
    return { ...helterPoint(-SLIDE.reach, out), y: EXIT_Y + SLIDE.over * (1 - down) };
  }
  // It ends its way round at the tower's right side, seen from the front, with the front behind it.
  const angle = Math.PI + (ROUND - s) / SLIDE.reach;
  const { bend } = SLIDE;
  const fallen = s < bend ? (s * s) / (2 * bend) : s > ROUND - bend ? ROUND - bend - (ROUND - s) ** 2 / (2 * bend) : s - bend / 2;
  return { ...helterPoint(Math.cos(angle) * SLIDE.reach, Math.sin(angle) * SLIDE.reach), y: HELTER.y + SLIDE.deck - STEEP * fallen };
}

/** The way the slide goes there. */
export function slideHeading(along: number): number {
  const left = Math.max(0, ROUND - Math.max(0, along));
  return HELTER.yaw - left / SLIDE.reach;
}

/**
 * The carousel's ring of animals: how many, how far from the middle, how high
 * their backs are, how far and how often they go up and down, and how far out
 * whoever gets off is set down. It turns by itself all the time, the way a
 * clock goes when it is seen from above, so many radians a second.
 */
export const CAROUSEL_RING = { seats: 8, reach: 3.25, back: 1.25, bob: 0.16, bobTime: 3.6, off: 6.1, idle: 0.11 } as const;

/** How far out the low kerb round the carousel lies, which keeps balls off the ground where Milo gets down. */
export const CAROUSEL_KERB = 6.55;

/** How far round the carousel is when nobody rides it. */
export const carouselTurn = (now: number): number => -CAROUSEL_RING.idle * now;

/** Where the back of one of its animals is, and which way it heads, with the carousel turned so far. */
export function seatAt(seat: number, turn: number, now: number): Point3 & { yaw: number; angle: number } {
  const { seats, reach, back, bob, bobTime } = CAROUSEL_RING;
  const angle = turn + (seat * 2 * Math.PI) / seats;
  return {
    x: CAROUSEL.x + Math.sin(angle) * reach,
    y: CAROUSEL.y + back + bob * Math.sin((now / bobTime + seat / 2) * 2 * Math.PI),
    z: CAROUSEL.z + Math.cos(angle) * reach,
    yaw: angle - Math.PI / 2,
    angle,
  };
}

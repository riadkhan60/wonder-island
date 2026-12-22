/**
 * The snow the sleds throw up as they race: puffs kicked up behind each
 * runner, more the faster a sled goes and more again as it slides across the
 * run, flung out to the side away from the slide. A puff arcs up, slows in
 * the air and falls back, growing in quickly and shrinking away to nothing.
 */
import { clamp } from "@/game/core/math";
import { SLED } from "@/game/logic/sledRace";
import { RUNNER_X } from "./creatures";
import { placePoint, type Place } from "./rides";

export const SPRAY = {
  /** Puffs a second from a sled at cruising speed, and the most extra while it slides across at a full steer. */
  rate: 20,
  slideRate: 14,
  /** How long a puff lasts, in seconds, and how wide it is at its biggest, in metres. */
  life: 0.5,
  size: 0.1,
  /**
   * How fast a puff is flung, in metres a second: up; back, and faster back
   * by `trail` for each metre a second of the sled's speed; out from its
   * runner; and out away from a slide, by `away` for each metre a second of it.
   */
  up: 1.3,
  back: 0.2,
  trail: 0.15,
  outward: 0.35,
  away: 0.45,
  /** The most a puff's flight is scattered either way on each axis, in metres a second. */
  spread: 0.5,
  /** How hard a puff falls, and how quickly the air slows it. */
  gravity: 2.4,
  drag: 2.2,
  /** How soon a puff grows in to its full size, in seconds. */
  grow: 0.08,
  /** Extra puffs from Milo's sled as a whoosh carries him on. */
  whoosh: 16,
} as const;

export interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Seconds since it was thrown, and how long it lasts: 0 until it is thrown. */
  age: number;
  life: number;
}

export function newPuff(): Puff {
  return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0 };
}

/** How many puffs a second a sled throws up: none standing still, more the faster it goes and the harder it slides across. */
export function sprayRate(speed: number, slide: number): number {
  return SPRAY.rate * clamp(speed / SLED.cruise, 0, 2) + SPRAY.slideRate * clamp(Math.abs(slide) / SLED.steer, 0, 1);
}

/**
 * One puff thrown from the back of a sled's runner on `side` (+1 its +x side,
 * which is its left), as the sled is drawn at `place` going `speed` and
 * sliding `slide` across the run. `jitter` scatters its flight, each part
 * from -1 to 1. Fills in and returns `out`.
 */
export function sprayPuff(place: Place, speed: number, slide: number, side: -1 | 1, jitter: readonly [number, number, number], out: Puff): Puff {
  const from = placePoint(place, [side * RUNNER_X, 0.04, -SLED.halfLength]);
  // In the sled's own frame, +x is its left: a slide to the right flings the snow out to the left.
  const flung = placePoint(place, [side * SPRAY.outward + SPRAY.away * slide, SPRAY.up, -(SPRAY.back + SPRAY.trail * speed)]);
  const origin = placePoint(place, [0, 0, 0]);
  out.x = from.x;
  out.y = from.y;
  out.z = from.z;
  out.vx = flung.x - origin.x + jitter[0] * SPRAY.spread;
  out.vy = flung.y - origin.y + jitter[1] * SPRAY.spread;
  out.vz = flung.z - origin.z + jitter[2] * SPRAY.spread;
  out.age = 0;
  out.life = SPRAY.life;
  return out;
}

/** Moves a puff on by `dt` seconds: slowed by the air and pulled down. Nothing moves while the game is paused. */
export function stepPuff(puff: Puff, dt: number): void {
  if (dt <= 0 || puff.age >= puff.life) return;
  const slow = Math.exp(-SPRAY.drag * dt);
  puff.vx *= slow;
  puff.vz *= slow;
  puff.vy = puff.vy * slow - SPRAY.gravity * dt;
  puff.x += puff.vx * dt;
  puff.y += puff.vy * dt;
  puff.z += puff.vz * dt;
  puff.age += dt;
}

/** How wide a puff is drawn: growing in quickly, then shrinking away to nothing at the end of its life. */
export function puffSize(puff: Puff): number {
  if (puff.life <= 0 || puff.age >= puff.life) return 0;
  const t = puff.age / puff.life;
  return SPRAY.size * Math.min(1, puff.age / SPRAY.grow) * (1 - t * t);
}

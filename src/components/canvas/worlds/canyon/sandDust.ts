/**
 * The dust a kart leaves on open sand: a puff now and then from behind each
 * back wheel once it goes at a good pace, more of them the faster it goes.
 * None on the road, in the water or in the air.
 */
import * as THREE from "three";
import { clamp } from "@/game/core/math";
import { topSpeedOn, type KartWorld } from "@/game/logic/kart";
import type { PuffKind, Puffs } from "../../effects/puffs";
import { placePoint, type Place } from "../peaks/rides";
import { KART_WHEELS } from "./karts";
import { GROUND } from "./palette";

export const DUST = {
  /** How many puffs there are at most, and how one goes: it hangs in the air for a moment and settles. */
  most: 40,
  kind: { life: 0.85, size: 0.5, grow: 0.16, gravity: 0.5, drag: 1.8 } satisfies PuffKind,
  /** No dust slower than this, in metres a second; and how many puffs a second there are at that and at the most a kart does on sand. */
  from: 4,
  rate: [14, 40],
  /** How fast one is flung, in metres a second: up, out from its wheel, and after the kart, as a share of the kart's speed; and how much each way it is scattered. */
  up: 0.9,
  out: 0.5,
  after: 0.12,
  spread: 0.45,
  /** How far off the ground a kart's wheels may be and still throw any. */
  off: 0.12,
} as const;

const COLOURS = [GROUND.sandLight, GROUND.trail, GROUND.shore].map((color) => new THREE.Color(color));

/** How many puffs a second a kart leaves, drawn at `place` and going at `speed`. */
export function dustRate(place: Place, speed: number, world: Pick<KartWorld, "surface" | "support">): number {
  const pace = Math.abs(speed);
  if (pace <= DUST.from || world.surface(place.x, place.z) !== "sand" || place.y - world.support(place.x, place.z) > DUST.off) return 0;
  const [least, most] = DUST.rate;
  return least + (most - least) * clamp((pace - DUST.from) / (topSpeedOn("sand") - DUST.from), 0, 1);
}

/** Throws one puff of it from behind the back wheel on `side`. `random` gives numbers from 0 to 1. */
export function throwDust(puffs: Puffs, place: Place, speed: number, side: -1 | 1, random: () => number): void {
  const { x, radius, z } = KART_WHEELS.rear;
  const from = placePoint(place, [side * x, 0.08, z - Math.sign(speed) * radius]);
  const [sin, cos] = [Math.sin(place.yaw), Math.cos(place.yaw)];
  const scatter = () => (random() * 2 - 1) * DUST.spread;
  const [along, across] = [speed * DUST.after, side * DUST.out];
  // The kart's own +x is its left.
  puffs.throw(from.x, from.y, from.z, sin * along + cos * across + scatter(), DUST.up + scatter(), cos * along - sin * across + scatter(), COLOURS[Math.min(COLOURS.length - 1, Math.floor(random() * COLOURS.length))]);
}

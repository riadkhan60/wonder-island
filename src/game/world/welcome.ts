/**
 * Flowers beside the way where Milo comes down on an island. The first picture
 * of it is half ground, and without something small to look at that half is
 * bare. They stand in drifts of one colour, close by on both sides.
 */
import { createRng, randRange, type Rng } from "../core/rng";
import type { Point2, Spawn } from "./types";

/** Where the drifts lie from where Milo lands: so far to his right, and so far ahead of him. */
const DRIFTS: readonly (readonly [aside: number, ahead: number])[] = [
  [-3.9, 3.6],
  [3.7, 5.2],
  [-3.6, 9.6],
  [4.2, 11.4],
  [3.9, -2.6],
  [-4.3, -3.4],
];
/** How wide a drift is, how many flowers it has at most, and how near two of them may stand. */
const DRIFT = { reach: 1.9, most: 9, gap: 0.5 } as const;

export interface WelcomeFlower extends Point2 {
  y: number;
  yaw: number;
  scale: number;
  tint: number;
}

/** The flowers round a landing place, where there is `room` for each. */
export function growWelcome(spawn: Spawn, seed: number, tints: number, height: (x: number, z: number) => number, room: (x: number, z: number) => boolean): WelcomeFlower[] {
  // Of its own seed, so that whatever else grows on the island stays where it is.
  const rng: Rng = createRng(seed + 77);
  const [ahead, aside] = [
    { x: Math.sin(spawn.yaw), z: Math.cos(spawn.yaw) },
    { x: -Math.cos(spawn.yaw), z: Math.sin(spawn.yaw) },
  ];
  return DRIFTS.flatMap(([right, on], k) => {
    const middle = { x: spawn.x + aside.x * right + ahead.x * on, z: spawn.z + aside.z * right + ahead.z * on };
    const drift: WelcomeFlower[] = [];
    for (let attempt = 0; attempt < 90 && drift.length < DRIFT.most; attempt++) {
      const [angle, out] = [rng() * Math.PI * 2, Math.sqrt(rng()) * DRIFT.reach];
      const [x, z] = [middle.x + Math.cos(angle) * out, middle.z + Math.sin(angle) * out];
      if (!room(x, z) || drift.some((one) => Math.hypot(one.x - x, one.z - z) < DRIFT.gap)) continue;
      drift.push({ x, y: height(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 1, 1.4), tint: k % tints });
    }
    return drift;
  });
}

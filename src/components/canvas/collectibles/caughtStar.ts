/**
 * How a star goes once Milo has it. One that he touches whirls up and away.
 * One that he catches from afar, up in the sky, flies over to him first, so
 * that a child sees whose it is.
 */
import { lerp, smoothstep } from "@/game/core/math";
import type { Point3 } from "@/game/world/types";

/** Further from him than this, it has not been touched: his plane's wings reach not quite so far. In metres. */
const TOUCHED = 2.8;
/** How high a star whirls up as it goes: metres. */
const UP = 2.2;

/** Whether it has to come to him from where it hangs. `milo` is the middle of him as he catches it. */
export const comesToHim = (star: Point3, milo: Point3): boolean => Math.hypot(star.x - milo.x, star.y - milo.y, star.z - milo.z) > TOUCHED;

/** How long it is on its way, in seconds. */
export const catchSeconds = (comes: boolean): number => (comes ? 1 : 0.55);

/** Where it is when `share` of that has gone by, written into `out`. `milo` is where he is now. */
export function caughtStar(star: Point3, milo: Point3, share: number, comes: boolean, out: Point3): Point3 {
  const on = comes ? smoothstep(0, 1, share) : 0;
  out.x = lerp(star.x, milo.x, on);
  out.y = comes ? lerp(star.y, milo.y, on) : star.y + share * share * UP;
  out.z = lerp(star.z, milo.z, on);
  return out;
}

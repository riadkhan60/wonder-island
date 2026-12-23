/** The warm pools the lanterns' light lies in on the ground: painted, not lit. */
import { smoothstep } from "@/game/core/math";
import { LANTERN_POLES } from "@/game/world/funfair/layout";

/** How far the light of a lantern pole reaches over the ground. */
const POOL = 4.6;

/** How much lantern light lies on a spot, from none to 1 right under a pole. */
export function lanternLight(x: number, z: number): number {
  let dark = 1;
  for (const post of LANTERN_POLES) {
    const away = Math.hypot(x - post.x, z - post.z);
    if (away < POOL) dark *= 1 - smoothstep(POOL, POOL * 0.18, away) * 0.92;
  }
  return 1 - dark;
}

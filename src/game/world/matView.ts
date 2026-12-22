/**
 * What would spoil the view of a play mat. A mini-game is played on a round
 * mat that the camera looks down on from the south. Nothing tall may lie over
 * the mat in that view, and nothing may throw its shadow on the pieces.
 */
import { MAT_RADIUS } from "@/game/logic/minigames";
import { STAGE_PITCH } from "@/game/logic/stageShot";
import { SUN } from "./light";

export interface TallThing {
  x: number;
  z: number;
  /** How far it spreads from its foot: the reach of a tree's crown. */
  reach: number;
  /** How high its top is above the ground. */
  height: number;
}

/** How far behind its foot (towards -z) the camera sees the top of something, for each unit of its height. The flattest look is the worst. */
const VIEW_SLANT = 1 / Math.tan(Math.min(STAGE_PITCH.wide, STAGE_PITCH.upright));
/** Where the shadow of a point falls, for each unit of its height. */
const SHADE = { x: -SUN.x / SUN.y, z: -SUN.z / SUN.y };

/** How far the origin is from the stretch that runs from (x, z) to (x + alongX, z + alongZ). */
function distanceToStretch(x: number, z: number, alongX: number, alongZ: number): number {
  const length = alongX * alongX + alongZ * alongZ;
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, -(x * alongX + z * alongZ) / length));
  return Math.hypot(x + alongX * t, z + alongZ * t);
}

/**
 * True when a tall thing would lie over a play mat as the mini-game's camera
 * sees it, or would throw its shadow on the mat. `mat` is the middle of the mat.
 */
export function coversMat(mat: { x: number; z: number }, thing: TallThing): boolean {
  const x = thing.x - mat.x;
  const z = thing.z - mat.z;
  const keep = MAT_RADIUS + thing.reach;
  // From the camera, everything between its foot and its top hides the ground behind it.
  if (distanceToStretch(x, z, 0, -thing.height * VIEW_SLANT) < keep) return true;
  // Its shadow runs from its foot to where the shadow of its top falls.
  return distanceToStretch(x, z, SHADE.x * thing.height, SHADE.z * thing.height) < keep;
}

/**
 * Which shape to draw a model with, from how far off it is: as it is made
 * close up, and simpler shapes of it further off (see `simplified`), from
 * where what they leave out is too small to see.
 */
import * as THREE from "three";
import type { QualityTier } from "@/game/config/quality";

/** How a screen shows things. */
export interface Sight {
  /** How many pixels a metre covers one metre in front of the camera (see `sightScale`). */
  scale: number;
  /** How many pixels a simpler shape may be out by before it shows. */
  tolerance: number;
}

/** How many of the screen's own pixels a simpler shape may be out by, on each graphics quality. */
export const DETAIL_TOLERANCE: Record<QualityTier, number> = { low: 2, medium: 1.5, high: 1 };

/**
 * The same for a crowd, such as the hundred racers of the Canyon Cup, which
 * takes up most of what there is to draw: so many of the page's pixels, on
 * every setting, however many of the screen's own go to each. A finer screen
 * shows no child more of somebody far off among a hundred others, and must
 * not have several times as much to draw for it. Give it a `sightScale` of the
 * page's height, not of the screen's.
 */
export const CROWD_TOLERANCE = 2.5;

/** How much further off than it need be a model goes before it is drawn simpler, so it never flickers between two shapes. */
const LEEWAY = 1.1;

/** How many pixels a metre covers one metre in front of a camera: the picture's height in pixels over twice the tangent of half the camera's view angle (top to bottom, in degrees). */
export function sightScale(height: number, fov: number): number {
  return height / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
}

/** How high a window gets, in pixels, before a crowd with no other limit to what it costs is drawn no finer in it: a higher one shows the same view bigger, not more of it. */
const CROWD_HEIGHT = 540;

/** How a page `height` pixels high shows such a crowd, through a camera whose view is `fov` degrees high. */
export function sightOfCrowd(height: number, fov: number): Sight {
  return { scale: sightScale(Math.min(height, CROWD_HEIGHT), fov), tolerance: CROWD_TOLERANCE };
}

/**
 * Which of a model's shapes to draw it with, `distance` metres from the
 * camera: the simplest whose surface, moved by up to twice its error, is out
 * by no more than the tolerance on screen. `errors` are how far each shape
 * moves from the model as made, finest first, the first 0 for the model
 * itself; `current` is the shape it is drawn with now. A model goes simpler
 * only a tenth further off than it could, so one hanging about there never
 * flickers between two shapes, and comes back to more detail as soon as the
 * shape it has would show.
 */
export function detailFor(errors: readonly number[], distance: number, sight: Sight, current: number): number {
  for (let level = errors.length - 1; level > 0; level--) {
    const from = (2 * errors[level] * sight.scale) / sight.tolerance;
    if (distance >= from * (level > current ? LEEWAY : 1)) return level;
  }
  return 0;
}

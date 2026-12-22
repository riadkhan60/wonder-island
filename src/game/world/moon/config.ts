import type { WorldConfig } from "../types";

/**
 * Measurements of the Stardust Moon, in world units (about 1 unit = 1 bunny
 * hop on the ground at home; up here a hop goes twice as high). It is as wide
 * as Jungle Falls, with a ground grid just as fine: with no trees to draw, a
 * world this size stays light for phones.
 */
export const WORLD = {
  size: 220,
  segments: 190,
  seaLevel: 0,
  islandRadius: 80,
  deepWaterLimit: -0.75,
  // The day people first walked on the moon.
  seed: 19690720,
} as const satisfies WorldConfig;

/** Things fall half as fast here: the same jump carries Milo twice as high, and he floats back down. */
export const GRAVITY = 0.5;

/**
 * The camera looks up more than on the islands, so the starry sky fills the
 * top of the picture and the whole Earth is in it when Milo lands.
 */
export const CAMERA_PITCH = 0.24;

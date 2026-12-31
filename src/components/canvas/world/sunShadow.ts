/**
 * The measures of the shadows the sun throws (see Lights.tsx). They are drawn
 * from a picture of the ground as the sun sees it, whose dots are as wide as
 * `shadowDot` says.
 */
export const SUN_SHADOW = {
  /** Half the width of the square patch of world that receives real shadows, in metres. */
  extent: 38,
  bias: -0.0005,
  /** So far from its own surface a spot asks for shadow, in metres: any less, and walls the sun only grazes are covered in fine dots. */
  normalBias: 0.2,
  /** How soft the edge of a shadow is: so many dots of the picture. */
  radius: 3,
  /** The eye the picture is seen with stands so many metres before the middle of it, and sees as far again behind it... */
  distance: 80,
  /** ...from this near on. */
  near: 1,
} as const;

/** How many metres lie between the nearest and the farthest the picture shows: all of its depth, which goes from 0 to 1. */
export const SHADOW_DEPTH = SUN_SHADOW.distance * 2 - SUN_SHADOW.near;

/** How wide one dot of the picture is on the ground, in metres, for a picture of so many dots each way. */
export const shadowDot = (mapSize: number): number => (SUN_SHADOW.extent * 2) / mapSize;

/**
 * Trees that grew in a bad place: before the camera where Milo lands, before
 * the basket of the balloon, or right before a star or a little one as a
 * child comes to it. They are taken out of the finished list, so that every
 * other tree stays exactly where it always was. A test looks at all the
 * islands and tells which tree is in the way.
 */
import type { WorldId } from "./types";

type Spot = readonly [x: number, z: number];

export const TAKEN_OUT: Partial<Record<WorldId, readonly Spot[]>> = {
  // Their crowns filled a quarter of the first picture, and one hid Dottie; the star at the west shore; Pop; the gem by the stumps; the star in the north woods; Puddle.
  forest: [[3.7, 32.7], [7.26, 27.4], [12.06, 6.39], [-29.4, -3.7], [-28.2, -9.8], [-26.8, -6.2], [-1.5, -24], [-10.4, 12.8], [3.2, -28.64], [-27.35, 14.05]],
  // Over the igloo and beside it as Milo lands; the stars on the knoll, at the east and north shores and among the pines; the gem in the north; Flip, Flap and Flop.
  snow: [[-2.6, 34.1], [5.6, 31.5], [5.97, 24.92], [2.73, 35.37], [-22, 0.7], [30, 14.6], [-6.3, -29.7], [-19.9, 20.3], [0.9, -20.9], [12.4, 20.54], [-0.5, -18.26], [-23.85, -5.03]],
  // Right before the balloon.
  beach: [[5, 22.7]],
  // The two sides of the orchard one comes from; the star at the west shore.
  meadow: [[26.6, -7.6], [28, -4.7], [-32, 5.6]],
  // Zap.
  valley: [[37.7, -17.8]],
  // The star at the north shore.
  savanna: [[13.52, -53.81]],
  // The star in the north-east.
  peaks: [[44.3, -37.5]],
  // The star in the east by the sea.
  town: [[68.65, 3.52]],
  // The star at the south-east shore; Dapple.
  railway: [[47.7, 50.7], [-64.3, 27.2]],
  // Shrimp; the star by the crates.
  harbour: [[-60.1, 19], [51.31, 41.51]],
  // The star round the side of the workshop.
  city: [[-49, -42.7], [-45.1, -43.6]],
  // The star at the north-west shore; the gem in the orchard.
  castle: [[-57.9, -50.5], [-1.1, -82.8]],
  // The star in the wood.
  airfield: [[77.9, 19.3], [77.1, 22.1]],
};

/** How exactly the places above are written down, in metres. */
const NEAR = 0.12;

/** For the trees of an island: true for one that may stay. */
export function standsFree(world: WorldId): (tree: { x: number; z: number }) => boolean {
  const spots = TAKEN_OUT[world] ?? [];
  return ({ x, z }) => !spots.some(([sx, sz]) => Math.abs(sx - x) < NEAR && Math.abs(sz - z) < NEAR);
}

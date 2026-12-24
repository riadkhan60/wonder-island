/**
 * The three courses of the Ring Race and the rings that hang on them. Each
 * course is a loop in the air flown the way a clock goes: over the World
 * Garden; round the lighthouse and the windmill, high and low; and the same
 * way round with both hangars flown through. The first two begin over the
 * runway, heading east. The third begins over the sea off the south shore,
 * heading west: eight planes want a long clear straight to come up to the line
 * on, and there is none before the hangars. Heights are over the sea, and are
 * those of the wheels of a plane that flies there.
 */
import type { Point3 } from "../types";
import { poseAt, roundedSkyLoop, type RoundedCorner, type Track } from "../track";
import { HANGARS, LAGOON, RUNWAY } from "./sites";

const corner = (x: number, z: number, radius: number): RoundedCorner => ({ x, z, radius });
const height = (x: number, z: number, y: number): Point3 => ({ x, y, z });

/** The way round the south that the second and the third course share, outside the lighthouse and the windmill's hill. */
const LIGHTHOUSE_BEND = corner(96, 98, 26);
const WINDMILL_BENDS = [corner(-52, 98, 34), corner(-96, 60, 30)];

/** The course of each round. */
export const COURSES: readonly Track[] = [
  roundedSkyLoop(
    [corner(81, RUNWAY.z, 26), corner(81, LAGOON.z, 26), corner(-81, LAGOON.z, 26), corner(-81, RUNWAY.z, 26)],
    [height(0, RUNWAY.z, 6), height(81, -34, 8.5), height(0, LAGOON.z, 6.5), height(-81, -34, 8.5)],
  ),
  roundedSkyLoop(
    [corner(96, RUNWAY.z, 34), LIGHTHOUSE_BEND, ...WINDMILL_BENDS, corner(-96, RUNWAY.z, 30)],
    [height(-30, RUNWAY.z, 5.5), height(20, RUNWAY.z, 5.5), height(90, 6, 14), height(84, 92, 5), height(30, 98, 5), height(-60, 92, 15), height(-96, 40, 15)],
  ),
  roundedSkyLoop(
    [...WINDMILL_BENDS, corner(-96, HANGARS[0].z, 28), corner(HANGARS[1].x + 15, HANGARS[1].z, 20), corner(96, -8, 20), LIGHTHOUSE_BEND],
    [
      height(HANGARS[0].x - 9, HANGARS[0].z, 5),
      height(HANGARS[1].x + 9, HANGARS[1].z, 5),
      height(96, 26, 10),
      height(84, 92, 4.5),
      height(20, 98, 4.5),
      height(-60, 92, 13),
      height(-96, 48, 12),
    ],
  ),
];

/** A ring in the air, upright across the course: where it hangs, which way it is flown through, and how far round. */
export interface RingSpec extends Point3 {
  dirX: number;
  dirZ: number;
  along: number;
}

/** How far a ring reaches from its middle to its hoop. */
export const RING_REACH = 4.2;

/** How many hang on each course. */
const RING_COUNTS = [8, 11, 10];

/** The rings of each course, in the order they are flown through, at even steps: the first of them hangs over the line. */
export const RINGS: readonly (readonly RingSpec[])[] = COURSES.map((course, k) =>
  Array.from({ length: RING_COUNTS[k] }, (_, i) => {
    const along = (i * course.length) / RING_COUNTS[k];
    const { x, y, z, dirX, dirZ } = poseAt(course, along);
    return { x, y, z, dirX, dirZ, along };
  }),
);

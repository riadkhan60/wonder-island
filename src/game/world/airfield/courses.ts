/**
 * The three courses of the Ring Race, each a loop in the air flown the way a
 * clock goes, that begins heading east: over the World Garden; round the
 * lighthouse and the windmill, high and low; and through both hangars and the
 * same way round. Heights are over the sea.
 */
import type { Point3 } from "../types";
import { roundedSkyLoop, type RoundedCorner, type Track } from "../track";
import { HANGARS, LAGOON, RUNWAY } from "./sites";

const corner = (x: number, z: number, radius: number): RoundedCorner => ({ x, z, radius });
const height = (x: number, z: number, y: number): Point3 => ({ x, y, z });

/** The way round the south that the second and the third course share, outside the lighthouse and the windmill's hill. */
const SOUTH_WAY = [corner(96, 98, 26), corner(-52, 98, 34), corner(-96, 60, 30)];

/** The course of each round. */
export const COURSES: readonly Track[] = [
  roundedSkyLoop(
    [corner(81, RUNWAY.z, 26), corner(81, LAGOON.z, 26), corner(-81, LAGOON.z, 26), corner(-81, RUNWAY.z, 26)],
    [height(0, RUNWAY.z, 6), height(81, -34, 8.5), height(0, LAGOON.z, 6.5), height(-81, -34, 8.5)],
  ),
  roundedSkyLoop(
    [corner(96, RUNWAY.z, 34), ...SOUTH_WAY, corner(-96, RUNWAY.z, 30)],
    [height(-30, RUNWAY.z, 5.5), height(20, RUNWAY.z, 5.5), height(90, 6, 14), height(84, 92, 5), height(30, 98, 5), height(-60, 92, 15), height(-96, 40, 15)],
  ),
  roundedSkyLoop(
    [corner(HANGARS[1].x + 15, HANGARS[1].z, 20), corner(96, -8, 20), ...SOUTH_WAY, corner(-96, HANGARS[0].z, 28)],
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

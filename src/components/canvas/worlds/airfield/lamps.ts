/**
 * The lamps along the runway: small warm lights in two rows, for a pilot to
 * see from far off where to come down. Nothing here knows about React.
 */
import { APRON, RUNWAY } from "@/game/world/airfield/sites";
import { pathDistance, terrainHeight } from "@/game/world/airfield/terrain";
import type { Point3 } from "@/game/world/types";
import { cylinder, dome, merge, part } from "../../lib/geometry";
import type { Geo } from "./kit";
import { PAINT } from "./palette";

/** From one lamp to the next, how many there are to a side, and how far beside the paving they stand, in metres. */
const ROW = { apart: 7, count: 16, beside: 0.5 } as const;
/** No lamp stands nearer than this to the middle of a path. */
const PATH_FREE = 1.7;

export const RUNWAY_LAMPS: readonly Point3[] = [-1, 1].flatMap((side) =>
  Array.from({ length: ROW.count }, (_, i) => {
    const [x, z] = [RUNWAY.x + (i - (ROW.count - 1) / 2) * ROW.apart, RUNWAY.z + side * (RUNWAY.halfWidth + ROW.beside)];
    return { x, y: terrainHeight(x, z), z };
  }).filter(({ x, z }) => pathDistance(x, z) > PATH_FREE && !(side > 0 && Math.abs(x - APRON.x) < APRON.halfLength + 1)),
);

/** One lamp, at the origin. */
export const buildLamp = (): Geo =>
  merge([part(cylinder(0.12, 0.17, 0.16, 8, true), PAINT.navy, { p: [0, 0.03, 0] }), part(dome(0.125, 8, 3), PAINT.lamp, { p: [0, 0.105, 0] })]);

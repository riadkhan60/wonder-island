import * as THREE from "three";

/**
 * Where things are in the moon's sky. `bearing` is round from north towards
 * east and `rise` is above the edge of the sky, both in degrees; `size` is how
 * big the thing looks, from its middle to its edge, in degrees too.
 *
 * Milo faces north when he lands, so the Earth hangs a little to the right of
 * straight ahead, low enough for all of it to be in the picture.
 */
export const EARTH_PLACE = { bearing: 8, rise: 5.8, size: 4 } as const;
export const PLANET_PLACE = { bearing: 78, rise: 7, size: 1.1 } as const;

const RADIANS = Math.PI / 180;

/** A streak across the sky: where a shooting star sets off and where it burns out. */
export interface SkyStreak {
  from: { bearing: number; rise: number };
  to: { bearing: number; rise: number };
}

/**
 * The parts of the sky a shooting star keeps out of: behind the Earth and all
 * its light, or the little planet and its ring, nobody would see it. `reach`
 * is how far to each side of the middle that is, in degrees.
 */
const KEEP_CLEAR = [
  { bearing: EARTH_PLACE.bearing, reach: EARTH_PLACE.size * 1.4 + 1.5 },
  { bearing: PLANET_PLACE.bearing, reach: PLANET_PLACE.size * 2.2 + 1.5 },
] as const;

/** The shortest and the longest a shooting star's streak is from side to side, in degrees. */
const STREAK = { shortest: 6, short: 11, long: 17 } as const;

/** How many degrees to the right of `of` a bearing is; below zero, to the left. */
const toTheRightOf = (bearing: number, of: number) => ((((bearing - of + 180) % 360) + 360) % 360) - 180;

/**
 * The path of the next shooting star: across the sky ahead of the camera,
 * falling as it goes. All of it is in the picture, whatever the shape of the
 * screen: on a wide one the top of the picture is not far above the edge of
 * the sky, and an upright phone shows only a narrow strip of it. It keeps to
 * one side of the Earth and of the little planet.
 *
 * @param ahead  the bearing the camera looks along, in degrees
 * @param across half of what the picture shows from side to side, in degrees
 * @param top    how far above the edge of the sky the top of the picture is, straight ahead, in degrees
 * @param rng    gives numbers from 0 up to 1
 * @returns null when there is no room for one in this part of the sky
 */
export function shootingStarPath(ahead: number, across: number, top: number, rng: () => number): SkyStreak | null {
  // From here on, places are so many degrees to the right of straight ahead.
  // The stretches of the picture, from side to side, with nothing in the way:
  const edge = across - 5;
  let open: [number, number][] = [[-edge, edge]];
  for (const body of KEEP_CLEAR) {
    const middle = toTheRightOf(body.bearing, ahead);
    const from = middle - body.reach;
    const to = middle + body.reach;
    open = open.flatMap(([a, b]): [number, number][] => (to <= a || from >= b ? [[a, b]] : [[a, from], [to, b]]));
  }
  open = open.filter(([a, b]) => b - a >= STREAK.shortest);
  if (open.length === 0) return null;

  // One of them, the wider the likelier, and a place in it.
  let pick = rng() * open.reduce((sum, [a, b]) => sum + b - a, 0);
  let [a, b] = open[open.length - 1];
  for (const stretch of open) {
    pick -= stretch[1] - stretch[0];
    if (pick < 0) {
      [a, b] = stretch;
      break;
    }
  }
  const length = Math.min(STREAK.short + rng() * (STREAK.long - STREAK.short), b - a);
  const left = a + rng() * (b - a - length);
  const [start, finish] = rng() < 0.5 ? [left, left + length] : [left + length, left];

  // The top of the picture is lower towards its sides: it sets off under it, wherever that is.
  const ceiling = Math.atan(Math.tan(top * RADIANS) * Math.cos(start * RADIANS)) / RADIANS;
  const rise = Math.min(ceiling - 1.5, 10) - rng() * 2;
  return {
    from: { bearing: ahead + start, rise },
    to: { bearing: ahead + finish, rise: Math.max(2.5, rise - 3 - rng() * 2.5) },
  };
}

/** The way to a place in the sky, of length one. North is -z, east is +x and up is +y. */
export function skyDirection(bearing: number, rise: number, out = new THREE.Vector3()): THREE.Vector3 {
  const b = bearing * RADIANS;
  const r = rise * RADIANS;
  return out.set(Math.sin(b) * Math.cos(r), Math.sin(r), -Math.cos(b) * Math.cos(r));
}

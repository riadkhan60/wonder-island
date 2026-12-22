/**
 * How colours look to the eye, for tests that ask whether one thing shows up
 * against another: a baby seahorse on the sand, a trail beside it.
 */
import * as THREE from "three";

export type Colour = string | THREE.Color;

/** A colour as the eye weighs it (OKLab): how light, how green or red, how blue or yellow. */
export function seen(colour: Colour): [lightness: number, greenRed: number, blueYellow: number] {
  const { r, g, b } = typeof colour === "string" ? new THREE.Color(colour) : colour;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/**
 * How different two colours look: nothing for the same colour, 1 from black
 * to white. About 0.02 is the least anyone can see; at 0.1 nobody would call
 * them the same colour; at 0.2 they are plainly different from far away.
 */
export function apart(a: Colour, b: Colour): number {
  const [la, aa, ba] = seen(a);
  const [lb, ab, bb] = seen(b);
  return Math.hypot(la - lb, aa - ab, ba - bb);
}

/** How light a colour looks, from 0 for black to 1 for white. */
export const lightness = (colour: Colour) => seen(colour)[0];

/** How strong a colour is: nothing for a grey. */
export const strength = (colour: Colour) => Math.hypot(seen(colour)[1], seen(colour)[2]);

/** How blue rather than yellow a colour is: above 0 for blues, below for sand and gold. */
export const blueness = (colour: Colour) => -seen(colour)[2];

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

/**
 * What the picture shows of a colour that is drawn unlit, such as the sky's: the game's
 * tone curve (three's `NeutralToneMapping`) takes a little off the lightest ones. The
 * haze is mixed in after it, and shows as it is.
 */
export function shown(colour: Colour): THREE.Color {
  const out = new THREE.Color(colour);
  const { r, g, b } = out;
  const least = Math.min(r, g, b);
  const less = least < 0.08 ? least - 6.25 * least * least : 0.04;
  const peak = Math.max(r, g, b) - less;
  const from = 0.8 - 0.04;
  out.setRGB(r - less, g - less, b - less);
  if (peak < from) return out;
  const lower = 1 - (1 - from) ** 2 / (peak + 1 - from - from);
  const grey = 1 - 1 / (0.15 * (peak - lower) + 1);
  return out.multiplyScalar(lower / peak).lerp(new THREE.Color(lower, lower, lower), grey);
}

/** How light a colour looks, from 0 for black to 1 for white. */
export const lightness = (colour: Colour) => seen(colour)[0];

/** How strong a colour is: nothing for a grey. */
export const strength = (colour: Colour) => Math.hypot(seen(colour)[1], seen(colour)[2]);

/** How blue rather than yellow a colour is: above 0 for blues, below for sand and gold. */
export const blueness = (colour: Colour) => -seen(colour)[2];

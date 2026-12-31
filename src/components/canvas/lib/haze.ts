/**
 * The colour of the haze that far things fade into. The far sea should melt
 * into the sky, so it is the horizon's: but the sky is drawn through the
 * game's tone curve, which takes a little off light colours, and the haze is
 * mixed in after that and shows as it is. Without this a paler band with a
 * ruler-straight edge lies over the sea.
 */
import * as THREE from "three";

/** Where three's `NeutralToneMapping` begins to press bright colours together, and how fast it takes the colour out of them. */
const PRESSED_FROM = 0.8 - 0.04;
const GREYER = 0.15;

/** The horizon as the picture shows it: the same sum as three's `NeutralToneMapping`, at the usual exposure. */
export function hazeOf(horizon: string): string {
  const color = new THREE.Color(horizon);
  const least = Math.min(color.r, color.g, color.b);
  const off = least < 0.08 ? least - 6.25 * least * least : 0.04;
  color.setRGB(color.r - off, color.g - off, color.b - off);
  const peak = Math.max(color.r, color.g, color.b);
  if (peak >= PRESSED_FROM) {
    const room = 1 - PRESSED_FROM;
    const pressed = 1 - (room * room) / (peak + room - PRESSED_FROM);
    const grey = 1 - 1 / (GREYER * (peak - pressed) + 1);
    color.multiplyScalar(pressed / peak).lerp(new THREE.Color(pressed, pressed, pressed), grey);
  }
  return `#${color.getHexString()}`;
}

import type * as THREE from "three";
import { expDamp } from "@/game/core/math";
import { LENS, sharedUniforms } from "../lib/materials";

/** How quickly the lens goes over from one kind of picture to the other. */
const QUICK = 4;

/**
 * Lets things melt before the lens as the picture asks for: near it where a
 * game has made the picture, and further off where Milo is looked at,
 * wherever he goes. It goes over from one to the other by and by, so that a
 * tree beside the camera does not come and go with a blink.
 */
export function setLens(made: boolean, dt: number, lens: THREE.Vector2 = sharedUniforms.uLens.value): void {
  const [gone, whole] = made ? LENS.made : LENS.free;
  lens.set(expDamp(lens.x, gone, QUICK, dt), expDamp(lens.y, whole, QUICK, dt));
}

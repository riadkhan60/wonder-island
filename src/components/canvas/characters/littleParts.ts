/** What the little ones of several islands have in common: bright eyes, and soft legs to stand on. */
import type * as THREE from "three";
import { at, paint, part, turned } from "../lib/geometry";
import { MILO } from "../lib/palette";
import { egg, patch, type Egg } from "./eggs";

/** Two round dark eyes at (±x, y, z), each with a small white shine that makes it look at whoever looks at it. */
export function littleEyes(x: number, y: number, z: number, radius: number): THREE.BufferGeometry[] {
  return [-1, 1].flatMap((side) => {
    const eye: Egg = { centre: [side * x, y, z], radii: [radius, radius * 1.1, radius] };
    return [part(egg(eye, 1), MILO.eye), patch(eye, [0.38, 0.5], radius * 0.36, radius * 0.36, "#ffffff", { sides: 8, proud: radius * 0.05, hem: false })];
  });
}

/** A leg from the ground up into a body: round at its top, so that no flat end looks out, and soft round the sole. */
export function softLeg(x: number, z: number, high: number, radius: number, color: string, { foot = radius, sides = 8 }: { foot?: number; sides?: number } = {}): THREE.BufferGeometry {
  const outline = [[0, 0], [foot * 0.86, 0], [foot, foot * 0.24], [radius, high - radius * 0.8], [radius * 0.7, high - radius * 0.22], [0, high]] as const;
  return paint(at(turned(outline, sides), { p: [x, 0, z] }), color);
}

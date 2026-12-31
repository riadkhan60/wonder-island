/**
 * Milo the bunny, as a handful of painted geometries. He is modelled facing
 * +z with his feet on the origin. Parts that move on their own (head, ears,
 * eyes, arms, feet) are separate so they can be animated.
 */
import * as THREE from "three";
import { at, ball, capsule, extrude, merge, paintGradient, part, softBox, starShape, torus, unmarked } from "../lib/geometry";
import { MILO } from "../lib/palette";
import { blob, egg, lookingOut, lyingOn, patch, placeAt } from "./eggs";

/** Where each moving part attaches. */
export const MILO_RIG = {
  neck: [0, 0.66, 0] as const,
  eyeLine: [0, 0.3, 0] as const,
  earLeft: [-0.15, 0.55, -0.03] as const,
  earRight: [0.15, 0.55, -0.03] as const,
  shoulderLeft: [-0.29, 0.56, 0.02] as const,
  shoulderRight: [0.29, 0.56, 0.02] as const,
  hipLeft: [-0.15, 0.15, 0] as const,
  hipRight: [0.15, 0.15, 0] as const,
};

/** Under his parachute he holds on with both arms up: how far each is turned forward and out to its side from hanging down, in radians. */
export const CHUTE_ARMS = { swing: 0.2, raise: 2.45 } as const;

export interface MiloParts {
  torso: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  eyes: THREE.BufferGeometry;
  ear: THREE.BufferGeometry;
  arm: THREE.BufferGeometry;
  foot: THREE.BufferGeometry;
}

function buildTorso(): THREE.BufferGeometry {
  const trunk = blob(0.3, { p: [0, 0.4, 0], s: [1, 1.1, 0.94] });
  return merge([
    paintGradient(egg(trunk, 2), MILO.furShade, MILO.fur),
    patch(trunk, placeAt(trunk, 0, 0.36), 0.17, 0.2, MILO.belly, { sides: 16, rings: 3, proud: 0.01 }),
    // Fluffy tail.
    part(ball(0.12, 1), MILO.belly, { p: [0, 0.24, -0.29] }),
    // Scarf with a little knot.
    part(torus(0.205, 0.062, 14, 6), MILO.scarf, { p: [0, 0.635, 0], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.065, 1), MILO.scarf, { p: [0.1, 0.6, 0.2] }),
    part(softBox(0.11, 0.2, 0.05, 0.02, 1), MILO.scarfDark, { p: [0.12, 0.49, 0.225], r: [0.18, 0, -0.22] }),
    // Explorer's backpack with a star badge.
    part(softBox(0.34, 0.3, 0.17, 0.07, 2), MILO.pack, { p: [0, 0.48, -0.28] }),
    part(softBox(0.22, 0.11, 0.05, 0.02, 1), MILO.packDark, { p: [0, 0.4, -0.37] }),
    part(extrude(starShape(0.055, 0.027), 0.02, 0, 1), MILO.star, { p: [0, 0.54, -0.372] }),
  ]);
}

function buildHead(): THREE.BufferGeometry {
  const head = blob(0.37, { p: [0, 0.27, 0.02], s: [1.06, 0.94, 0.98] });
  return merge([
    paintGradient(egg(head, 3), MILO.furShade, MILO.fur),
    // Soft muzzle, pink nose and a small smile.
    ...[-1, 1].map((side) => lookingOut(head, blob(0.13, { p: [side * 0.085, 0.16, 0.3], s: [1, 0.85, 0.8] }), MILO.belly)),
    part(ball(0.045, 1), MILO.nose, { p: [0, 0.228, 0.398], s: [1.2, 0.85, 0.8] }),
    part(torus(0.038, 0.01, 8, 4, Math.PI), "#d9728c", { p: [0, 0.15, 0.392], r: [0, 0, Math.PI] }),
    // Rosy cheeks.
    ...[-1, 1].map((side) => lyingOn(head, side * 0.27, 0.165, 0.075, MILO.cheek)),
  ]);
}

/** Both eyes, centred on the eye line so they can squash shut to blink. */
function buildEyes(): THREE.BufferGeometry {
  return merge([
    part(ball(0.062, 2), MILO.eye, { p: [-0.155, 0, 0.335], s: [1, 1.3, 0.55] }),
    part(ball(0.062, 2), MILO.eye, { p: [0.155, 0, 0.335], s: [1, 1.3, 0.55] }),
    part(ball(0.023, 1), "#ffffff", { p: [-0.138, 0.036, 0.368] }),
    part(ball(0.023, 1), "#ffffff", { p: [0.172, 0.036, 0.368] }),
  ]);
}

/** One long ear, with its base at the origin. */
function buildEar(): THREE.BufferGeometry {
  return merge([
    part(capsule(0.088, 0.42, 8, 4), MILO.fur, { p: [0, 0.29, 0], s: [1, 1, 0.6] }),
    part(capsule(0.046, 0.33, 6, 3), MILO.pink, { p: [0, 0.29, 0.036], s: [1, 1, 0.45] }),
  ]);
}

/** One arm hanging from the shoulder at the origin. */
function buildArm(): THREE.BufferGeometry {
  return merge([
    part(capsule(0.07, 0.16, 8, 3), MILO.fur, { p: [0, -0.12, 0] }),
    part(ball(0.082, 1), MILO.fur, { p: [0, -0.26, 0.01] }),
  ]);
}

/** One big bunny foot, hinged at the hip at the origin. */
function buildFoot(): THREE.BufferGeometry {
  return merge([
    paintGradient(at(ball(0.12, 1), { p: [0, -0.066, 0.07], s: [0.95, 0.72, 1.7] }), MILO.furShade, MILO.fur),
  ]);
}

let parts: MiloParts | null = null;

export function getMiloParts(): MiloParts {
  if (!parts) {
    parts = unmarked(() => ({
      torso: buildTorso(),
      head: buildHead(),
      eyes: buildEyes(),
      ear: buildEar(),
      arm: buildArm(),
      foot: buildFoot(),
    }));
  }
  return parts;
}

"use client";

import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { useUpgrades } from "../lib/useUpgrades";

/** Something an upgrade does with the renderer in every picture. */
export type Step = (gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) => void;

/**
 * What the upgrades do beside drawing the picture the plain way, put here by
 * the component that keeps what the step needs, and taken away again when it
 * goes: `before` draws something the picture is going to show, such as the
 * island as the water mirrors it, and `draw` draws the picture itself and
 * puts it on the screen.
 */
export const steps: { before: Step | null; draw: Step | null } = { before: null, draw: null };

/** One picture. All that is drawn for it counts as one, so that what it costs is told as a whole. */
export function drawPicture(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
  const { info } = gl;
  info.autoReset = false;
  info.reset();
  try {
    steps.before?.(gl, scene, camera);
    if (steps.draw) steps.draw(gl, scene, camera);
    else gl.render(scene, camera);
  } finally {
    info.autoReset = true;
  }
}

/** Any number over 0: the frame loop draws nothing by itself while somebody asks for one. It is done after everything else. */
const LAST = 1;

function Drawn() {
  useFrame(({ gl, scene, camera }) => drawPicture(gl, scene, camera), LAST);
  return null;
}

/** Takes the drawing of the picture into its own hands while an upgrade needs more than one step for it, and leaves it alone otherwise. */
export function Picture() {
  const { planarReflection, emissiveBloom } = useUpgrades();
  return planarReflection === 2 || emissiveBloom === 2 ? <Drawn /> : null;
}

/** What the shaders of many things read together. They are told once for each frame, by whoever knows. */
import * as THREE from "three";

/**
 * How near the lens things melt, in metres before it: gone where the first of
 * these is, and whole from the second on. They lie close together, so that a
 * tree beside the camera has a soft rim where it is cut and is not one big
 * cloud of dots, and nearer than anything that a game is played with. In a
 * picture that is made for a game, where the camera looks at a stall or a
 * table and not at Milo, all that is there belongs to it, and only what the
 * lens would all but touch is left out.
 */
export const LENS = { free: [2.6, 3.4], made: [0.6, 1] } as const;

/** So deep down that nothing grows there. */
export const NOWHERE = -1e4;

/** How many things can be swelling at the same time (see `logic/bumping.ts`). */
export const TOUCHED = 2;

/** Uniforms shared by every animated material; updated once per frame. */
export const sharedUniforms = {
  uTime: { value: 0 },
  /** Strength of the breeze: 1 normally, 0 on the lowest graphics setting. */
  uSway: { value: 1 },
  /**
   * What the camera is watching: x, y are its place on screen in drawing-buffer
   * pixels and z is its distance in front of the camera.
   */
  uFocus: { value: new THREE.Vector3(0, 0, 1e6) },
  /** Radius, in pixels, of the window kept clear around the focus. 0 switches it off. */
  uFocusRadius: { value: 0 },
  /** Height of the ground under the focus. Anything lower never hides it, so it stays solid. */
  uFocusFloor: { value: 0 },
  /** How near the lens things are gone, and from where on they are whole (see `LENS`). */
  uLens: { value: new THREE.Vector2(...LENS.free) },
  /** Where Milo is, for the plants round him: x, the height of his feet and z, and how much they tremble as he moves, from 0 to 1. Far below everything while he is nowhere. */
  uMilo: { value: new THREE.Vector4(0, NOWHERE, 0, 0) },
  /** What Milo has just bumped into: the middle of its foot, and how far it reaches from there. */
  uTouched: { value: Array.from({ length: TOUCHED }, () => new THREE.Vector4(0, NOWHERE, 0, 0)) },
  /** By how much of its size each of them is bigger just now; nothing for most of the time. */
  uSwells: { value: new Float32Array(TOUCHED) },
};

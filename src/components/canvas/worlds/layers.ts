/**
 * The ground of an island is painted in two layers: what grows or lies on top
 * of it, and what shows where that is worn away, such as a footpath, a yard or
 * a beach. The corners of the ground are about a metre apart, too far to paint
 * a sharp edge with colours alone. How far a point is inside or outside of an
 * edge runs evenly from corner to corner, though, and tells to a hand's
 * breadth where it is: so each corner knows that as well, and the edge itself
 * is drawn pixel by pixel (see groundMaterial.ts).
 */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import type { GroundLayers, GroundSample, WorldLook } from "./types";

/** Half as wide as a footpath is, in metres. */
export const PATH_HALF = 1.25;

/** How far inside of anything worn away a point is where there is nothing like it: far outside. */
const NOWHERE = -9;
/** Where two worn places meet, one colour goes over into the other within so many metres on either side. */
const MEETS = 0.5;

/**
 * How many metres inside a shore a point is, going by how high its ground is:
 * the shore begins where the ground is as low as `level`. Beaches and banks
 * all fall by about a quarter of a metre with every step.
 */
export const low = (level: number, height: number): number => (level - height) * 4;

/** Lays one more worn place into the layer below: a point is `inside` it by so many metres, or outside it if that is less than nothing. */
export function wear(layers: GroundLayers, color: THREE.Color, inside: number): void {
  layers.under.lerp(color, smoothstep(-MEETS, MEETS, inside - layers.inside));
  layers.inside = Math.max(layers.inside, inside);
}

/**
 * Makes an island's `paintGround` of a function that paints the top and lays
 * the worn places into the layer below. Whoever asks for both gets them apart;
 * whoever asks for one colour alone gets the one that shows at that point.
 */
export function inLayers(paint: (top: THREE.Color, sample: GroundSample, layers: GroundLayers) => void): WorldLook["paintGround"] {
  const own: GroundLayers = { under: new THREE.Color(), inside: NOWHERE, grass: 0 };
  return (out, sample, layers = own) => {
    layers.inside = NOWHERE;
    layers.grass = 0;
    paint(out, sample, layers);
    if (layers === own) out.lerp(own.under, smoothstep(-MEETS, MEETS, own.inside));
  };
}

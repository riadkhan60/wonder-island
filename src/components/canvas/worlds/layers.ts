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
import { pathsOffset } from "@/game/world/curves";
import type { Point2 } from "@/game/world/types";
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

/** Another path within so many metres of the nearest one may be the nearest to the next corner of the ground; past the second it is not. */
const FORK = { from: 1.8, to: 3 } as const;

/** The way from the middle of the nearest footpath to a point: written into again and again. */
const away = { x: 0, z: 0 };

/**
 * Lays the footpaths into the layer below. They are worn away like the rest,
 * but have calmer edges and a border of their own (see
 * `WorldLook.pathBorder`), and round ends: for that each corner of the ground
 * also knows which way the path is. No point is further inside than `most`,
 * for paths that stop at a shore.
 */
export function tread(layers: GroundLayers, color: THREE.Color, paths: readonly (readonly Point2[])[], x: number, z: number, most = Infinity, half = PATH_HALF): void {
  layers.alone = smoothstep(FORK.from, FORK.to, pathsOffset(paths, x, z, away));
  layers.trail = Math.min(half - Math.hypot(away.x, away.z), most);
  // As if every path were as wide as the usual one.
  layers.across.x = (away.x * PATH_HALF) / half;
  layers.across.z = (away.z * PATH_HALF) / half;
  wear(layers, color, layers.trail);
}

/** Lays one more worn place into the layer below, with the border of the footpaths round it. */
export function wearBordered(layers: GroundLayers, color: THREE.Color, inside: number): void {
  if (inside > layers.trail) {
    layers.trail = inside;
    layers.alone = 0;
  }
  wear(layers, color, inside);
}

/**
 * Makes an island's `paintGround` of a function that paints the top and lays
 * the worn places into the layer below. Whoever asks for both gets them apart;
 * whoever asks for one colour alone gets the one that shows at that point.
 */
export function inLayers(paint: (top: THREE.Color, sample: GroundSample, layers: GroundLayers) => void): WorldLook["paintGround"] {
  const own: GroundLayers = { under: new THREE.Color(), inside: NOWHERE, trail: NOWHERE, across: { x: 0, z: 0 }, alone: 0, grass: 0 };
  return (out, sample, layers = own) => {
    layers.inside = NOWHERE;
    layers.trail = NOWHERE;
    layers.grass = 0;
    paint(out, sample, layers);
    if (layers === own) out.lerp(own.under, smoothstep(-MEETS, MEETS, own.inside));
  };
}

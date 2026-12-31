/**
 * What a sparkle looks like, and a leaf that comes down from a tree: both are
 * drawn with one shape and one material, so all of them together are a single
 * draw call. The shape has two outlines with equally many corners, a star's
 * and a leaf's, and each of them says which one it takes.
 */
import * as THREE from "three";

export const LEAF = {
  /** A leaf sinks so fast at most, in metres a second, and lets go of any push within so much of a second. */
  sinks: 0.65,
  settles: 2.2,
  /** How quickly it rocks from side to side, in radians a second, and how far, in metres and in radians. */
  rocks: 2.3,
  wide: 0.24,
  tips: 0.75,
  /** How far it turns its edge to the child. */
  turns: 0.95,
} as const;

/** The right half of either outline from its upper tip to its lower one, and the middle that both halves are laid round. The left half is the same the other way about. */
const STAR_HALF = [[0, 1], [0.32 * Math.SQRT1_2, 0.32 * Math.SQRT1_2], [1, 0], [0.32 * Math.SQRT1_2, -0.32 * Math.SQRT1_2], [0, -1]] as const;
const LEAF_HALF = [[0, 1.05], [0.3, 0.5], [0.45, -0.05], [0.31, -0.55], [0, -0.95]] as const;
/** One half of a leaf is in its own shade. */
const SHADED = 0.82;

/** Where each corner is on the star, and on the leaf with its shade as a third number. */
export function sparkGeometry(): THREE.BufferGeometry {
  const [position, leafAt, index]: number[][] = [[], [], []];
  for (const side of [1, -1]) {
    const first = position.length / 3;
    const shade = side > 0 ? 1 : SHADED;
    position.push(0, 0, 0);
    leafAt.push(0, 0, shade);
    STAR_HALF.forEach(([x, y], i) => {
      position.push(x * side, y, 0);
      leafAt.push(LEAF_HALF[i][0] * side, LEAF_HALF[i][1], shade);
    });
    for (let i = 1; i < STAR_HALF.length; i++) index.push(first, ...(side > 0 ? [first + i + 1, first + i] : [first + i, first + i + 1]));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position.map((value) => value + 0), 3));
  geometry.setAttribute("leafAt", new THREE.Float32BufferAttribute(leafAt.map((value) => value + 0), 3));
  geometry.setIndex(index);
  return geometry;
}

/** Always as bright as its colour. Each of them has a number `leaf`: 0 for a star and 1 for a leaf. */
export function sparkMaterial(): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n      attribute vec3 leafAt;\n      attribute float leaf;")
      .replace(
        "#include <color_vertex>",
        /* glsl */ `#include <color_vertex>
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix( 1.0, leafAt.z, leaf );
        #endif`,
      )
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n      transformed = mix( transformed, vec3( leafAt.xy, 0.0 ), leaf );");
  };
  material.customProgramCacheKey = () => "sparks";
  return material;
}

/** The air takes a leaf's push away, and holds it up as it sinks. */
export function leafDrift(p: { vx: number; vy: number; vz: number }, dt: number): void {
  const keeps = Math.exp(-LEAF.settles * dt);
  p.vx *= keeps;
  p.vz *= keeps;
  p.vy = -LEAF.sinks + (p.vy + LEAF.sinks) * keeps;
}

/** How much of its size a leaf has after such a share of its way. */
export function leafScale(share: number): number {
  return Math.min(1, share * 9) * (1 - share ** 8);
}

/** Turns an object that faces the camera as a sparkle turns, or as a leaf does: to and fro. */
export function drawnSpark(object: THREE.Object3D, { leaf, age, spin }: { leaf: boolean; age: number; spin: number }): void {
  if (!leaf) {
    object.rotateZ(spin * age);
    return;
  }
  // No two rock alike, for none is thrown with the same spin.
  const beat = age * LEAF.rocks + spin * 2;
  object.translateX(Math.sin(beat) * LEAF.wide);
  // It leans into the way it swings.
  object.rotateZ(spin * 0.5 + Math.cos(beat) * LEAF.tips);
  object.rotateY(Math.sin(beat * 0.7 + spin) * LEAF.turns);
}

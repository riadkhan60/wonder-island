/** The water of an island as a material: how deep it is everywhere, its colours, and whatever its upgrades add. */
import * as THREE from "three";
import type { Strengths } from "@/game/config/graphics";
import type { HeightGrid } from "@/game/world/heights";
import type { World } from "@/game/world/types";
import { sharedUniforms } from "../lib/sharedUniforms";
import { tintOf } from "../upgrades/mirror";
import { islandUniforms } from "../upgrades/mirrored/uniforms";
import { rippleUniforms } from "../upgrades/rippleTexture";
import type { WorldLook } from "../worlds/types";
import { SUN_DIRECTION } from "./Sky";
import { waterFragment, waterVertex, type WaterLook } from "./waterShader";

/** Heights between these two values are stored in the 8-bit depth map. */
const HEIGHT_MIN = -4;
const HEIGHT_MAX = 1.1;

/**
 * Packs the terrain heights into a small texture. The water shader reads it to
 * know how deep the water is at every pixel, which gives soft shallows and
 * foam along every shore from just two triangles.
 */
export function depthMapOf({ segments, heights }: HeightGrid): THREE.DataTexture {
  const n = segments + 1;
  const data = new Uint8Array(n * n);
  for (let i = 0; i < heights.length; i++) {
    const t = (heights[i] - HEIGHT_MIN) / (HEIGHT_MAX - HEIGHT_MIN);
    data[i] = Math.round(Math.min(1, Math.max(0, t)) * 255);
  }
  const texture = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.UnsignedByteType);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

/** How strong each upgrade of the water is on an island. Where its sheet is not the top of the water there is nothing to upgrade. */
export function waterLookOf({ water }: WorldLook, { animatedNormals, planarReflection }: Strengths): WaterLook {
  if (water.below) return { ripples: 0, mirror: 0 };
  return { ripples: animatedNormals, mirror: water.skyOnly && planarReflection ? 1 : planarReflection };
}

/** What water reads that mirrors the sky over an island. */
export function skyUniforms({ sky, water }: WorldLook): Record<string, THREE.IUniform> {
  return {
    uTop: { value: new THREE.Color(sky.top) },
    uMiddle: { value: new THREE.Color(sky.middle) },
    uHorizon: { value: new THREE.Color(sky.horizon) },
    uSun: { value: new THREE.Color(sky.sun) },
    uSunDirection: { value: SUN_DIRECTION },
    uTint: { value: tintOf(water.shallow) },
  };
}

export function waterMaterial(world: World, look: WorldLook, depthMap: THREE.Texture, shown: WaterLook): THREE.ShaderMaterial {
  const { size, segments } = world.config;
  const cell = size / segments;
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uDepthMap: { value: null },
      // World position -> texel centre of the depth map.
      uMapping: { value: new THREE.Vector2(size / 2 + cell / 2, size + cell) },
      uHeightRange: { value: new THREE.Vector2(HEIGHT_MIN, HEIGHT_MAX) },
      uHalf: { value: size / 2 },
      uShallow: { value: new THREE.Color(look.water.shallow) },
      uDeep: { value: new THREE.Color(look.water.deep) },
      uFoam: { value: new THREE.Color(look.water.foam) },
    },
  ]);
  uniforms.uDepthMap.value = depthMap;
  uniforms.uTime = sharedUniforms.uTime;
  uniforms.uSway = sharedUniforms.uSway;
  if (shown.ripples) Object.assign(uniforms, rippleUniforms);
  if (shown.mirror) Object.assign(uniforms, skyUniforms(look));
  if (shown.mirror === 2) Object.assign(uniforms, islandUniforms);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: waterVertex,
    fragmentShader: waterFragment(shown),
    defines: look.water.wide ? { WIDE_SEA: "" } : {},
    transparent: true,
    depthWrite: false,
    fog: true,
  });
  material.name = "water";
  return material;
}

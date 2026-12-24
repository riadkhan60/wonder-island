"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { HeightGrid } from "@/game/world/heights";
import { sharedUniforms } from "../lib/materials";
import { useSceneWorld, useWorldLook } from "../lib/sceneWorld";

/** Heights between these two values are stored in the 8-bit depth map. */
const HEIGHT_MIN = -4;
const HEIGHT_MAX = 1.1;
/** Over the last so many metres before the ground under it ends, far out from every shore, the water hides it altogether. */
const EDGE_FADE = 10;

/**
 * Packs the terrain heights into a small texture. The water shader reads it to
 * know how deep the water is at every pixel, which gives soft shallows and
 * foam along every shore from just two triangles.
 */
function buildDepthMap({ segments, heights }: HeightGrid): THREE.DataTexture {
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

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  #include <fog_pars_vertex>

  void main() {
    vec4 world = modelMatrix * vec4( position, 1.0 );
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uSway;
  uniform sampler2D uDepthMap;
  uniform vec2 uMapping;
  uniform vec2 uHeightRange;
  uniform vec2 uEdge;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uFoam;
  varying vec3 vWorld;
  #include <fog_pars_fragment>

  void main() {
    vec2 uv = ( vWorld.xz + uMapping.x ) / uMapping.y;
    float ground = texture2D( uDepthMap, uv ).r * ( uHeightRange.y - uHeightRange.x ) + uHeightRange.x;
    float depth = max( 0.0, -ground );
    float time = uTime * uSway;

    float deep = smoothstep( 0.0, 2.4, depth );
    vec3 color = mix( uShallow, uDeep, deep );

    // Slow, soft glints drifting across the surface.
    float glint = sin( vWorld.x * 0.55 + time * 0.9 ) * sin( vWorld.z * 0.62 - time * 0.7 )
                + sin( ( vWorld.x + vWorld.z ) * 0.31 + time * 0.5 );

    #ifdef WIDE_SEA
      // From high up an even pattern would show as stripes, right out to the horizon. So the glints lie in patches here,
      // as if the wind had stroked the water, and are left out where they would be too small to be seen.
      float far = distance( vWorld, cameraPosition );
      vec2 bent = vWorld.xz + 26.0 * sin( vWorld.zx * vec2( 0.019, 0.023 ) );
      float patches = sin( bent.x * 0.037 ) * sin( bent.y * 0.043 ) + 0.6 * sin( ( bent.x - bent.y ) * 0.017 );
      color += patches * 0.022 + glint * 0.02 * clamp( 0.5 + patches, 0.0, 1.0 ) * ( 1.0 - smoothstep( 30.0, 120.0, far ) );

      // One small white crest here and there, which comes and goes: it also shows how fast she is flying.
      vec2 square = vWorld.xz / 13.0;
      vec2 id = floor( square );
      vec2 chance = fract( sin( vec2( dot( id, vec2( 27.1, 61.7 ) ), dot( id, vec2( 49.5, 33.3 ) ) ) ) * 4375.85 );
      vec2 off = ( square - id - 0.22 - 0.56 * chance ) * 13.0;
      // As thin as it is, it would flicker far away: there it is drawn wider, and fainter for it.
      float thick = max( 0.09, far * 0.0016 );
      float crest = ( 1.0 - smoothstep( thick, thick * 2.2, abs( off.y + 0.16 * off.x * off.x ) ) ) * ( 1.0 - smoothstep( 0.7, 1.5 + chance.x, abs( off.x ) ) );
      float comes = max( 0.0, sin( time * 0.7 + ( chance.x + chance.y ) * 6.2832 ) );
      color = mix( color, uFoam, crest * comes * deep * 0.6 * ( 0.09 / thick ) );
    #else
      color += glint * 0.018;
    #endif

    // Foam that breathes in and out along every shore.
    float wobble = sin( time * 1.5 + vWorld.x * 1.3 + vWorld.z * 1.1 ) * 0.5 + 0.5;
    float edge = 0.09 + wobble * 0.07;
    float foam = 1.0 - smoothstep( edge, edge + 0.07, depth );
    float ring = ( 1.0 - smoothstep( 0.0, 0.035, abs( depth - ( 0.34 + wobble * 0.1 ) ) ) ) * 0.45;
    float white = clamp( foam + ring, 0.0, 1.0 );
    color = mix( color, uFoam, white * 0.92 );

    float alpha = max( mix( 0.6, 0.93, deep ), white );
    // The ground under the sea ends in a straight line. Before it gets there the water lets nothing of it through.
    alpha = mix( alpha, 1.0, smoothstep( uEdge.x, uEdge.y, max( abs( vWorld.x ), abs( vWorld.z ) ) ) );
    gl_FragColor = vec4( color, alpha );

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** One big sheet of water at sea level; rivers and ponds are simply land below it. */
export function Water() {
  const world = useSceneWorld();
  const look = useWorldLook();
  const { material, geometry, depthMap } = useMemo(() => {
    const depthMap = buildDepthMap(world.heightGrid());
    const { size, segments } = world.config;
    const cell = size / segments;
    const uniforms = THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uDepthMap: { value: null },
        // World position -> texel centre of the depth map.
        uMapping: { value: new THREE.Vector2(size / 2 + cell / 2, size + cell) },
        uHeightRange: { value: new THREE.Vector2(HEIGHT_MIN, HEIGHT_MAX) },
        uEdge: { value: new THREE.Vector2(size / 2 - EDGE_FADE, size / 2) },
        uShallow: { value: new THREE.Color(look.water.shallow) },
        uDeep: { value: new THREE.Color(look.water.deep) },
        uFoam: { value: new THREE.Color(look.water.foam) },
      },
    ]);
    uniforms.uDepthMap.value = depthMap;
    uniforms.uTime = sharedUniforms.uTime;
    uniforms.uSway = sharedUniforms.uSway;
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      defines: look.water.wide ? { WIDE_SEA: "" } : {},
      transparent: true,
      depthWrite: false,
      fog: true,
    });
    material.name = "water";
    const geometry = new THREE.PlaneGeometry(1600, 1600);
    geometry.rotateX(-Math.PI / 2);
    return { material, geometry, depthMap };
  }, [world, look]);

  useEffect(
    () => () => {
      material.dispose();
      geometry.dispose();
      depthMap.dispose();
    },
    [material, geometry, depthMap],
  );

  return <mesh geometry={geometry} material={material} position={[0, world.config.seaLevel, 0]} renderOrder={1} />;
}

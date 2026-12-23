"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { merge } from "../../lib/geometry";
import { roadMaterial, sharedUniforms } from "../../lib/materials";
import { BROOK_WATER } from "./palette";
import { buildBrooks, buildCourse, buildPaths } from "./roads";

const vertexShader = /* glsl */ `
  attribute vec2 flow;
  varying vec2 vFlow;
  #include <fog_pars_vertex>

  void main() {
    vFlow = flow;
    vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

/**
 * Clear water running over pebbles: darker in the middle, pale at the edges,
 * with long soft glints drifting down it. `vFlow.x` runs down the brook in
 * metres and `vFlow.y` across it from -1 to 1.
 */
const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uSway;
  uniform vec3 uDeep;
  uniform vec3 uEdge;
  uniform vec3 uShine;
  varying vec2 vFlow;
  #include <fog_pars_fragment>

  void main() {
    float time = uTime * uSway;
    float side = abs( vFlow.y );
    // The edge of the water wanders a little, as it does over stones.
    float edge = 0.8 + 0.09 * sin( vFlow.x * 1.7 + sign( vFlow.y ) ) + 0.05 * sin( vFlow.x * 4.1 );
    vec3 color = mix( uDeep, uEdge, smoothstep( 0.1, edge, side ) );
    float drift = vFlow.x - time * 0.9;
    float glint = smoothstep( 0.62, 1.0, sin( drift * 2.1 + sin( vFlow.y * 5.0 + drift * 0.6 ) * 1.6 ) * sin( vFlow.y * 7.0 + drift * 0.35 ) );
    color = mix( color, uShine, glint * 0.5 * ( 1.0 - side ) );
    float rim = smoothstep( edge - 0.16, edge - 0.04, side ) * ( 1.0 - smoothstep( edge, edge + 0.08, side ) );
    color = mix( color, uShine, rim * 0.55 );
    gl_FragColor = vec4( color, 0.86 * ( 1.0 - smoothstep( edge, edge + 0.12, side ) ) );

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** What brook water is drawn with. */
export function makeBrookMaterial(): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    { uDeep: { value: new THREE.Color(BROOK_WATER.deep) }, uEdge: { value: new THREE.Color(BROOK_WATER.edge) }, uShine: { value: new THREE.Color(BROOK_WATER.shine) } },
  ]);
  uniforms.uTime = sharedUniforms.uTime;
  uniforms.uSway = sharedUniforms.uSway;
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, fog: true });
  material.name = "brook";
  return material;
}

/** What lies flat on the ground of the castle and its park: the mown course, the paths and the floors, in one piece, and the water of the two brooks. */
export function Roadway() {
  const { flat, brooks, water } = useMemo(() => ({ flat: merge([buildCourse(), buildPaths()]), brooks: buildBrooks(), water: makeBrookMaterial() }), []);
  useEffect(
    () => () => {
      flat.dispose();
      brooks.dispose();
      water.dispose();
    },
    [flat, brooks, water],
  );
  return (
    <>
      <mesh geometry={flat} material={roadMaterial} receiveShadow />
      <mesh geometry={brooks} material={water} renderOrder={1} />
    </>
  );
}

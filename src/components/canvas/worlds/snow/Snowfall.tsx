"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/snow/config";
import { sharedUniforms } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";

/** The snow falls inside a box that travels with the camera. */
const BOX = new THREE.Vector3(44, 24, 44);
/** How far ahead of the camera the middle of the box is. */
const LEAD = 13;
const MOST_FLAKES = 900;

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uBox;
  uniform vec3 uCentre;
  uniform float uScale;
  uniform float uMaxSize;
  attribute float aRandom;
  varying float vFade;

  void main() {
    // Every flake drifts down at its own pace and sways a little on the way.
    vec3 flake = position * uBox;
    flake.y -= uTime * ( 1.1 + aRandom * 0.9 );
    flake.x += uTime * 0.35 + sin( uTime * 0.7 + aRandom * 40.0 ) * 0.45;
    flake.z += uTime * 0.12 + cos( uTime * 0.55 + aRandom * 31.0 ) * 0.45;

    // Wrap around the box, so the snow never runs out wherever Milo goes.
    vec3 local = mod( flake - uCentre + uBox * 0.5, uBox ) - uBox * 0.5;
    vec4 mvPosition = viewMatrix * vec4( local + uCentre, 1.0 );
    gl_Position = projectionMatrix * mvPosition;

    float depth = max( 0.1, -mvPosition.z );
    gl_PointSize = clamp( ( 0.05 + aRandom * 0.06 ) * uScale / depth, 1.0, uMaxSize );

    // Flakes fade in at the edge of the box, and melt away right in front of the lens.
    vec3 reach = abs( local ) / ( uBox * 0.5 );
    float edge = max( reach.x, max( reach.y, reach.z ) );
    vFade = smoothstep( 1.0, 0.75, edge ) * smoothstep( 0.8, 2.6, depth );
  }
`;

const fragmentShader = /* glsl */ `
  varying float vFade;

  void main() {
    float alpha = smoothstep( 0.5, 0.18, length( gl_PointCoord - 0.5 ) ) * vFade * 0.92;
    if ( alpha < 0.02 ) discard;
    gl_FragColor = vec4( 1.0, 1.0, 1.0, alpha );
  }
`;

const forward = new THREE.Vector3();

/** Where the box of snow is and how big a flake is drawn. Kept up to date every frame. */
const snowUniforms = {
  uBox: { value: BOX },
  uCentre: { value: new THREE.Vector3() },
  uScale: { value: 1000 },
  uMaxSize: { value: 12 },
};

/**
 * Gently falling snow. Every flake is a point moved by the graphics chip, so
 * the whole snowfall is one draw call and costs the game loop nothing.
 */
export function Snowfall() {
  const { decorDensity } = useQuality();
  const count = Math.round(MOST_FLAKES * decorDensity);

  const { geometry, material } = useMemo(() => {
    const rng = createRng(WORLD.seed + 77);
    const positions = new Float32Array(count * 3);
    const randoms = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = rng();
      positions[i * 3 + 1] = rng();
      positions[i * 3 + 2] = rng();
      randoms[i] = rng();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aRandom", new THREE.BufferAttribute(randoms, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: sharedUniforms.uTime, ...snowUniforms },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    material.name = "snowfall";
    return { geometry, material };
  }, [count]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((state) => {
    const camera = state.camera as THREE.PerspectiveCamera;
    camera.getWorldDirection(forward);
    snowUniforms.uCentre.value.copy(camera.position).addScaledVector(forward, LEAD);
    // Flakes are sized in world units; this turns them into pixels of the drawing buffer.
    const height = state.gl.domElement.height;
    snowUniforms.uScale.value = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    snowUniforms.uMaxSize.value = Math.max(4, height * 0.012);
  });

  if (count === 0) return null;
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={6} />;
}

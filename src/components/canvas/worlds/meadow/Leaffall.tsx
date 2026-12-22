"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/meadow/config";
import { sharedUniforms } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { LEAVES } from "./palette";

/** The leaves fall inside a box that travels with the camera. */
const BOX = new THREE.Vector3(42, 17, 42);
/** How far ahead of the camera the middle of the box is. */
const LEAD = 13;
/** Far fewer than snowflakes: a leaf now and then, not a storm. */
const MOST_LEAVES = 230;

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uBox;
  uniform vec3 uCentre;
  uniform float uScale;
  uniform float uMaxSize;
  uniform vec3 uColors[ ${LEAVES.length} ];
  attribute float aRandom;
  attribute float aColor;
  varying vec3 vColor;
  varying float vFade;
  varying vec2 vTurn;
  varying float vFlip;

  void main() {
    // Every leaf sinks at its own pace, swinging from side to side as a leaf does, and the breeze carries it along.
    vec3 leaf = position * uBox;
    float swing = uTime * ( 0.8 + aRandom * 0.7 ) + aRandom * 40.0;
    leaf.y -= uTime * ( 0.5 + aRandom * 0.45 ) + sin( swing * 2.0 ) * 0.12;
    leaf.x += uTime * 0.5 + sin( swing ) * 0.85;
    leaf.z += uTime * 0.16 + cos( swing * 0.8 ) * 0.6;

    // Wrap around the box, so the leaves never run out wherever Milo goes.
    vec3 local = mod( leaf - uCentre + uBox * 0.5, uBox ) - uBox * 0.5;
    vec4 mvPosition = viewMatrix * vec4( local + uCentre, 1.0 );
    gl_Position = projectionMatrix * mvPosition;

    float depth = max( 0.1, -mvPosition.z );
    gl_PointSize = clamp( ( 0.24 + aRandom * 0.16 ) * uScale / depth, 2.0, uMaxSize );

    // It turns over and over as it falls.
    float spin = uTime * ( 1.3 + aRandom * 1.8 ) + aRandom * 17.0;
    vTurn = vec2( cos( spin * 0.6 ), sin( spin * 0.6 ) );
    vFlip = 0.3 + 0.7 * abs( sin( spin ) );
    vColor = uColors[ int( aColor ) ];

    // Leaves fade in at the edge of the box, and melt away right in front of the lens.
    vec3 reach = abs( local ) / ( uBox * 0.5 );
    float edge = max( reach.x, max( reach.y, reach.z ) );
    vFade = smoothstep( 1.0, 0.75, edge ) * smoothstep( 0.8, 2.6, depth );
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vFade;
  varying vec2 vTurn;
  varying float vFlip;

  void main() {
    // A pointed oval, turned and seen more or less edge-on.
    vec2 p = ( gl_PointCoord - 0.5 ) * 2.0;
    p = vec2( p.x * vTurn.x - p.y * vTurn.y, p.x * vTurn.y + p.y * vTurn.x );
    float inside = 0.58 * ( 1.0 - p.x * p.x ) - abs( p.y ) / vFlip;
    float alpha = smoothstep( 0.0, 0.1, inside ) * step( abs( p.x ), 1.0 ) * vFade;
    if ( alpha < 0.02 ) discard;
    // One half is a little darker, as if the leaf were folded along its middle.
    gl_FragColor = vec4( vColor * ( p.y > 0.0 ? 1.0 : 0.86 ), alpha );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const forward = new THREE.Vector3();

/** Where the box of leaves is and how big a leaf is drawn. Kept up to date every frame. */
const leafUniforms = {
  uBox: { value: BOX },
  uCentre: { value: new THREE.Vector3() },
  uScale: { value: 1000 },
  uMaxSize: { value: 24 },
  uColors: { value: LEAVES.map((hex) => new THREE.Color(hex)) },
};

/**
 * Leaves drifting down on the breeze. Every leaf is a point moved by the
 * graphics chip, so they all cost one draw call and the game loop nothing.
 */
export function Leaffall() {
  const { decorDensity } = useQuality();
  const count = Math.round(MOST_LEAVES * decorDensity);

  const { geometry, material } = useMemo(() => {
    const rng = createRng(WORLD.seed + 77);
    const positions = new Float32Array(count * 3);
    const randoms = new Float32Array(count);
    const colors = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = rng();
      positions[i * 3 + 1] = rng();
      positions[i * 3 + 2] = rng();
      randoms[i] = rng();
      colors[i] = Math.floor(rng() * LEAVES.length);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aRandom", new THREE.BufferAttribute(randoms, 1));
    geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: sharedUniforms.uTime, ...leafUniforms },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    material.name = "leaffall";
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
    leafUniforms.uCentre.value.copy(camera.position).addScaledVector(forward, LEAD);
    // Leaves are sized in world units; this turns them into pixels of the drawing buffer.
    const height = state.gl.domElement.height;
    leafUniforms.uScale.value = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    leafUniforms.uMaxSize.value = Math.max(8, height * 0.03);
  });

  if (count === 0) return null;
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={6} />;
}

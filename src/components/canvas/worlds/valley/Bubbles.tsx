"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/valley/config";
import { FOUNTAINS } from "@/game/world/valley/layout";
import { MOUNTAIN } from "@/game/world/valley/sites";
import { sharedUniforms } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { FOUNTAIN } from "./palette";

/** How many bubbles are in the air over an ordinary fountain, and over the one on top of Bubble Mountain. */
const BUBBLES_PER_FOUNTAIN = 9;
const BUBBLES_OVER_MOUNTAIN = 44;
/** How high they float before they pop, and how many seconds that takes. */
const FLIGHT = { rise: 3.6, seconds: 5.5 } as const;
/** The mountain's bubbles float high enough to be seen from the far end of the island. */
const MOUNTAIN_FLIGHT = { rise: 15, seconds: 13 } as const;

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uScale;
  uniform float uMaxSize;
  uniform vec3 uColors[ ${FOUNTAIN.bubbles.length} ];
  attribute vec3 aRandom;
  attribute vec2 aFlight;
  attribute float aColor;
  varying vec3 vColor;
  varying float vFade;

  void main() {
    // Every bubble floats up from its spring, pops, and starts again.
    float life = fract( uTime / aFlight.y + aRandom.x );
    float turn = aRandom.y * 6.2832;
    float away = ( 0.25 + aRandom.z * 0.9 ) * sqrt( life ) * aFlight.x * 0.17;
    vec3 bubble = position;
    bubble.y += life * aFlight.x;
    bubble.x += cos( turn ) * away + sin( uTime * 0.9 + aRandom.x * 30.0 ) * 0.2 * life;
    bubble.z += sin( turn ) * away + cos( uTime * 0.7 + aRandom.y * 30.0 ) * 0.2 * life;

    vec4 mvPosition = viewMatrix * vec4( bubble, 1.0 );
    gl_Position = projectionMatrix * mvPosition;

    // It swells as it leaves the water. The mountain's bubbles are the biggest.
    float depth = max( 0.1, -mvPosition.z );
    float size = ( 0.2 + aRandom.z * 0.26 ) * ( 0.45 + 0.55 * smoothstep( 0.0, 0.25, life ) ) * ( aFlight.x > 8.0 ? 2.1 : 1.0 );
    gl_PointSize = clamp( size * uScale / depth, 2.0, uMaxSize );

    vColor = uColors[ int( aColor ) ];
    // It fades in, pops at the top, and melts away right in front of the lens.
    vFade = smoothstep( 0.0, 0.06, life ) * ( 1.0 - smoothstep( 0.9, 1.0, life ) ) * smoothstep( 0.7, 2.4, depth );
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vFade;

  void main() {
    // A soap bubble: nearly clear in the middle, a bright rim, and a little window of light on one side.
    vec2 p = ( gl_PointCoord - 0.5 ) * 2.0;
    float r = length( p );
    if ( r > 1.0 ) discard;
    float rim = smoothstep( 0.5, 0.94, r ) * smoothstep( 1.0, 0.94, r );
    float shine = smoothstep( 0.34, 0.0, length( p - vec2( -0.36, -0.4 ) ) );
    float alpha = ( 0.14 + rim * 0.6 + shine * 0.7 ) * vFade;
    if ( alpha < 0.02 ) discard;
    gl_FragColor = vec4( mix( vColor, vec3( 1.0 ), shine * 0.9 + rim * 0.3 ), alpha );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** How big a bubble is drawn. Kept up to date every frame. */
const bubbleUniforms = {
  uScale: { value: 1000 },
  uMaxSize: { value: 48 },
  uColors: { value: FOUNTAIN.bubbles.map((hex) => new THREE.Color(hex)) },
};

/**
 * Soap bubbles floating up from the warm springs, and a whole stream of them
 * from the top of Bubble Mountain. Every bubble is a point moved by the
 * graphics chip, so they all cost one draw call and the game loop nothing.
 */
export function Bubbles() {
  const { decorDensity } = useQuality();

  const { geometry, material } = useMemo(() => {
    const rng = createRng(WORLD.seed + 404);
    const positions: number[] = [];
    const randoms: number[] = [];
    const flights: number[] = [];
    const colors: number[] = [];
    for (const fountain of FOUNTAINS) {
      const onMountain = fountain.x === MOUNTAIN.x && fountain.z === MOUNTAIN.z;
      const flight = onMountain ? MOUNTAIN_FLIGHT : FLIGHT;
      const count = Math.max(3, Math.round((onMountain ? BUBBLES_OVER_MOUNTAIN : BUBBLES_PER_FOUNTAIN) * decorDensity));
      for (let i = 0; i < count; i++) {
        positions.push(fountain.x, fountain.y + fountain.capHeight * 0.85, fountain.z);
        // Spread evenly over the flight, so the stream never comes in puffs.
        randoms.push((i + rng()) / count, rng(), rng());
        flights.push(flight.rise * (0.8 + rng() * 0.4), flight.seconds * (0.85 + rng() * 0.3));
        colors.push(Math.floor(rng() * FOUNTAIN.bubbles.length));
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("aRandom", new THREE.Float32BufferAttribute(randoms, 3));
    geometry.setAttribute("aFlight", new THREE.Float32BufferAttribute(flights, 2));
    geometry.setAttribute("aColor", new THREE.Float32BufferAttribute(colors, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: sharedUniforms.uTime, ...bubbleUniforms },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    material.name = "bubbles";
    return { geometry, material };
  }, [decorDensity]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((state) => {
    const camera = state.camera as THREE.PerspectiveCamera;
    // Bubbles are sized in world units; this turns them into pixels of the drawing buffer.
    const height = state.gl.domElement.height;
    bubbleUniforms.uScale.value = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    bubbleUniforms.uMaxSize.value = Math.max(12, height * 0.09);
  });

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={6} />;
}

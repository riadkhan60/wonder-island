"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/moon/config";
import { POOL } from "@/game/world/moon/sites";
import { terrainHeight } from "@/game/world/moon/terrain";
import { ADDS_LIGHT } from "../../lib/addsLight";
import { sharedUniforms } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { MOON_LOOK } from "./look";
import { SEA_STARS } from "./palette";

const vertex = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uTwinkle;
  uniform float uBufferHeight;
  uniform vec2 uFade;
  varying vec3 vColor;

  void main() {
    vec4 seen = modelViewMatrix * vec4( position, 1.0 );
    float away = -seen.z;
    // Each little light comes and goes in its own time: now here, now there, the sea glitters.
    float pace = 0.7 + fract( aPhase * 5.3 ) * 1.3;
    float blink = pow( 0.5 + 0.5 * sin( uTime * pace + aPhase ), 2.2 );
    float shine = mix( 0.5, 0.12 + 0.88 * blink, uTwinkle );
    // Far away they melt into the glow at the edge of the sky, as the sea does.
    vColor = aColor * shine * ( 1.0 - smoothstep( uFade.x, uFade.y, away ) );
    gl_Position = projectionMatrix * seen;
    // As big as a pebble close by, and never smaller than a speck.
    float scale = uBufferHeight / 720.0;
    gl_PointSize = clamp( aSize * uBufferHeight * 0.5 * projectionMatrix[ 1 ][ 1 ] / max( away, 0.1 ), 1.6 * scale, 11.0 * scale );
  }
`;

const fragment = /* glsl */ `
  varying vec3 vColor;

  void main() {
    float r = length( gl_PointCoord * 2.0 - 1.0 );
    float light = 1.0 - smoothstep( 0.15, 1.0, r );
    gl_FragColor = vec4( vColor * light, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** What changes about the lights from frame to frame. There is one sea of stars, so one set of these. */
const seaUniforms = {
  /** 1 while the lights come and go, 0 on the lowest graphics setting, where they shine steadily. */
  uTwinkle: { value: 1 },
  /** How many pixels high the picture is. */
  uBufferHeight: { value: 720 },
};

/** How many little lights twinkle on the sea on each graphics setting. */
const COUNT = { low: 340, medium: 680, high: 1060 } as const;
/** How far out from the middle of the moon the lights reach. */
const REACH = { from: WORLD.islandRadius - 12, to: 270 } as const;
/** How deep the sea has to be for a light to float there: none lie on the wet dust of the shore. */
const DEEP_ENOUGH = -0.22;

function buildLights(count: number): THREE.BufferGeometry {
  const rng = createRng(WORLD.seed + 61);
  const palette = SEA_STARS.map((hex) => new THREE.Color(hex));
  const positions: number[] = [];
  const colors: number[] = [];
  const sizes: number[] = [];
  const phases: number[] = [];
  const add = (x: number, z: number) => {
    positions.push(x, WORLD.seaLevel + 0.06, z);
    const colour = palette[Math.floor(rng() * palette.length) % palette.length];
    colors.push(colour.r, colour.g, colour.b);
    sizes.push(0.22 + rng() * 0.3);
    phases.push(rng() * Math.PI * 2);
  };
  // All round the moon, more of them near the shore than far out. A few float on the Star Pool too.
  for (let tries = 0; positions.length < count * 3 && tries < count * 6; tries++) {
    const angle = rng() * Math.PI * 2;
    const out = REACH.from + Math.pow(rng(), 1.7) * (REACH.to - REACH.from);
    const x = Math.cos(angle) * out;
    const z = Math.sin(angle) * out;
    if (terrainHeight(x, z) < DEEP_ENOUGH) add(x, z);
  }
  for (let i = 0; i < 14; i++) {
    const angle = rng() * Math.PI * 2;
    const out = Math.sqrt(rng()) * POOL.radius * 0.8;
    const x = POOL.x + Math.cos(angle) * out;
    const z = POOL.z + Math.sin(angle) * out;
    if (terrainHeight(x, z) < DEEP_ENOUGH) add(x, z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aColor", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
  geometry.setAttribute("aPhase", new THREE.Float32BufferAttribute(phases, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * The little lights that twinkle on the sea of stars, all round the moon and
 * on the Star Pool: what makes the sea a sea of stars. One draw call, drawn
 * after the sea itself.
 */
export function SeaStars() {
  const { tier, animatedNature } = useQuality();
  const geometry = useMemo(() => buildLights(COUNT[tier]), [tier]);
  const material = useMemo(() => {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: sharedUniforms.uTime,
        ...seaUniforms,
        uFade: { value: new THREE.Vector2(MOON_LOOK.fogRange[0], MOON_LOOK.fogRange[1] * 0.8) },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      ...ADDS_LIGHT,
      depthWrite: false,
      fog: false,
    });
    material.name = "sea-stars";
    return material;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ gl }) => {
    seaUniforms.uBufferHeight.value = gl.domElement.height;
    seaUniforms.uTwinkle.value = animatedNature ? 1 : 0;
  });

  // After the sea (which is drawn at 1), so the lights lie on it.
  return <points geometry={geometry} material={material} renderOrder={2} />;
}

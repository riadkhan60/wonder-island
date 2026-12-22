"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { sharedUniforms } from "../../lib/materials";
import { AURORA } from "./palette";

/** The lights hang far out over the northern sea. */
const DISTANCE = 230;
const BOTTOM = 10;
const HEIGHT = 86;
/** How much of the horizon the curtain covers, in radians, centred on north. */
const SPAN = 2.0;

const vertexShader = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 moved = position;
    // The whole curtain ripples slowly, like cloth in a breeze.
    moved.y += sin( uv.x * 15.0 + uTime * 0.22 ) * 4.5 + sin( uv.x * 33.0 - uTime * 0.15 ) * 2.2;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( moved, 1.0 );
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColors[ 4 ];
  varying vec2 vUv;

  void main() {
    float time = uTime * 0.1;

    // Folds that drift sideways, with fine rays running up through them.
    float folds = 0.55 + 0.45 * sin( vUv.x * 46.0 + sin( vUv.x * 9.0 + time * 2.0 ) * 2.4 + time * 3.0 );
    float rays = 0.72 + 0.28 * sin( vUv.x * 170.0 + time * 5.0 );

    // Brightest near the lower edge, thinning out towards the top and the two ends.
    float rise = smoothstep( 0.0, 0.1, vUv.y ) * pow( 1.0 - vUv.y, 1.5 );
    float ends = smoothstep( 0.0, 0.2, vUv.x ) * smoothstep( 1.0, 0.8, vUv.x );

    // Mint in the west, through blue and lilac, to pink in the east.
    float band = vUv.x * 3.0 + sin( time * 1.7 ) * 0.25;
    vec3 color = mix( uColors[ 0 ], uColors[ 1 ], smoothstep( 0.0, 1.0, band ) );
    color = mix( color, uColors[ 2 ], smoothstep( 1.0, 2.0, band ) );
    color = mix( color, uColors[ 3 ], smoothstep( 2.0, 3.0, band ) );
    color = mix( color, uColors[ 3 ], vUv.y * 0.45 );

    gl_FragColor = vec4( color, rise * ends * folds * rays * 0.62 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Curtains of northern lights over the sea in the north. */
export function Aurora() {
  const { geometry, material } = useMemo(() => {
    // Part of a tall cylinder around the island, seen from the inside. North (-z) is at an angle of PI.
    const geometry = new THREE.CylinderGeometry(DISTANCE, DISTANCE, HEIGHT, 72, 1, true, Math.PI - SPAN / 2, SPAN);
    geometry.translate(0, BOTTOM + HEIGHT / 2, 0);
    geometry.deleteAttribute("normal");
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: sharedUniforms.uTime,
        uColors: { value: AURORA.map((hex) => new THREE.Color(hex)) },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.BackSide,
    });
    material.name = "aurora";
    return { geometry, material };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />;
}

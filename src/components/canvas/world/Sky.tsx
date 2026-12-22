"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { createRng, randRange } from "@/game/core/rng";
import { runtime } from "@/game/state/runtime";
import { SUN } from "@/game/world/light";
import { ball, paint } from "../lib/geometry";
import { Instanced } from "../lib/Instanced";
import { sceneryMaterial } from "../lib/materials";
import { useSceneWorld, useWorldLook } from "../lib/sceneWorld";
import { useQuality } from "../lib/useQuality";

/** Direction towards the sun, of length one. */
export const SUN_DIRECTION = new THREE.Vector3(SUN.x, SUN.y, SUN.z).normalize();

const skyVertex = /* glsl */ `
  varying vec3 vDirection;

  void main() {
    vDirection = position;
    // Follow the camera's rotation but not its position, and sit on the far plane.
    vec4 clip = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
    gl_Position = clip.xyww;
  }
`;

const skyFragment = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMiddle;
  uniform vec3 uHorizon;
  uniform vec3 uSun;
  uniform vec3 uSunDirection;
  varying vec3 vDirection;

  void main() {
    vec3 direction = normalize( vDirection );
    float height = direction.y;
    vec3 color = mix( uHorizon, uMiddle, smoothstep( -0.03, 0.2, height ) );
    color = mix( color, uTop, smoothstep( 0.15, 0.7, height ) );

    float towardsSun = max( dot( direction, uSunDirection ), 0.0 );
    color += uSun * ( pow( towardsSun, 420.0 ) * 0.9 + pow( towardsSun, 10.0 ) * 0.2 );

    gl_FragColor = vec4( color, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** A soft gradient dome with a warm glow around the sun. */
function SkyDome() {
  const { sky } = useWorldLook();
  const { geometry, material } = useMemo(() => {
    const geometry = new THREE.SphereGeometry(1, 24, 12);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color(sky.top) },
        uMiddle: { value: new THREE.Color(sky.middle) },
        uHorizon: { value: new THREE.Color(sky.horizon) },
        uSun: { value: new THREE.Color(sky.sun) },
        uSunDirection: { value: SUN_DIRECTION.clone() },
      },
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    material.name = "sky";
    return { geometry, material };
  }, [sky]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  // Drawn after everything solid, so hidden sky pixels cost nothing.
  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={1000} />;
}

interface Puff {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
}

function buildPuffs(clouds: number, seed: number): Puff[] {
  const rng = createRng(seed + 404);
  const puffs: Puff[] = [];
  for (let c = 0; c < clouds; c++) {
    const angle = (c / clouds) * Math.PI * 2 + randRange(rng, -0.25, 0.25);
    const radius = randRange(rng, 62, 120);
    const cx = Math.cos(angle) * radius;
    const cz = Math.sin(angle) * radius;
    const cy = randRange(rng, 26, 44);
    const size = randRange(rng, 4.5, 8);
    const blobs = 4 + Math.floor(rng() * 2);
    for (let b = 0; b < blobs; b++) {
      const t = blobs === 1 ? 0 : b / (blobs - 1) - 0.5;
      const s = size * randRange(rng, 0.6, 1) * (1 - Math.abs(t) * 0.7);
      puffs.push({
        x: cx + t * size * 2.6 * Math.sin(angle),
        y: cy + randRange(rng, -0.6, 0.6) + s * 0.25,
        z: cz - t * size * 2.6 * Math.cos(angle),
        sx: s * 1.25,
        sy: s * 0.72,
        sz: s,
      });
    }
  }
  return puffs;
}

function placePuff(puff: Puff, object: THREE.Object3D) {
  object.position.set(puff.x, puff.y, puff.z);
  object.scale.set(puff.sx, puff.sy, puff.sz);
}

/** Fluffy clouds that drift slowly around the island. */
function Clouds({ colour }: { colour: string }) {
  const { clouds } = useQuality();
  const world = useSceneWorld();
  const group = useRef<THREE.Group>(null);
  const puffs = useMemo(() => buildPuffs(clouds, world.config.seed), [clouds, world]);
  const puffGeometry = useMemo(() => paint(ball(1, 1), colour), [colour]);
  useEffect(() => () => puffGeometry.dispose(), [puffGeometry]);

  useFrame(() => {
    if (group.current) group.current.rotation.y = runtime.time * 0.006;
  });

  return (
    <group ref={group}>
      <Instanced geometry={puffGeometry} material={sceneryMaterial} items={puffs} place={placePuff} />
    </group>
  );
}

/** The sky every world shares: a gradient dome and, where there is air, drifting clouds. Each world adds its own wonders. */
export function Sky() {
  const { cloud } = useWorldLook();
  return (
    <>
      <SkyDome />
      {cloud !== null && <Clouds colour={cloud} />}
    </>
  );
}

"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { SUN } from "@/game/world/light";
import { ball } from "../lib/geometry";
import { Instanced } from "../lib/Instanced";
import { useSceneWorld, useWorldLook } from "../lib/sceneWorld";
import { useQuality } from "../lib/useQuality";
import { newClouds } from "./cloudLook";
import { buildPuffs, inTheWay, type CloudRing, type Puff } from "./clouds";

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

function placePuff(puff: Puff, object: THREE.Object3D) {
  object.position.set(puff.x, puff.y, puff.z);
  object.scale.set(puff.sx, puff.sy, puff.sz);
}

/** Fluffy clouds that drift slowly around the island. */
function Clouds({ colour, sky, ring }: { colour: string; sky: string; ring?: CloudRing }) {
  const { clouds } = useQuality();
  const world = useSceneWorld();
  const group = useRef<THREE.Group>(null);
  const puffs = useMemo(() => buildPuffs(clouds, world.config.seed, ring), [clouds, world, ring]);
  const puffGeometry = useMemo(() => ball(1, 1), []);
  const material = useMemo(() => newClouds(colour, sky), [colour, sky]);
  useEffect(() => () => puffGeometry.dispose(), [puffGeometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera }) => {
    if (!group.current) return;
    group.current.rotation.y = runtime.time * 0.006;
    // The third column of a camera's place in the world points back at it, so how far that rises is how far the view goes down.
    group.current.visible = !inTheWay(camera.position.y, camera.matrixWorld.elements[9], ring);
  });

  return (
    <group ref={group}>
      <Instanced geometry={puffGeometry} material={material} items={puffs} place={placePuff} />
    </group>
  );
}

/** The sky every world shares: a gradient dome and, where there is air, drifting clouds. Each world adds its own wonders. */
export function Sky() {
  const { cloud, cloudRing, sky } = useWorldLook();
  return (
    <>
      <SkyDome />
      {cloud !== null && <Clouds colour={cloud} sky={sky.middle} ring={cloudRing} />}
    </>
  );
}

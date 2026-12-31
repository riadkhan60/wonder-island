"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { FALLS, SKY_POOL_WATER } from "@/game/world/jungle/layout";
import { SKY_POOL } from "@/game/world/jungle/sites";
import { terrainHeight } from "@/game/world/jungle/terrain";
import type { Vec3 } from "../../lib/geometry";
import { getGlowTexture, sharedUniforms, stillMaterial } from "../../lib/materials";
import { useWorldLook } from "../../lib/sceneWorld";
import { useQuality } from "../../lib/useQuality";
import { useUpgrades } from "../../lib/useUpgrades";
import { RockMesh } from "../../upgrades/RockMesh";
import type { Drawn } from "../../upgrades/useRugged";
import { waterLookOf } from "../../world/waterMaterial";
import { buildFallsRock, buildFallsSheet, buildSkyPool } from "./models";
import { FALLS as FALLS_COLOURS } from "./palette";
import { asWater } from "./skyPool";

/** The falling water floats this far above the curve it follows, so that no rock at the rim ever comes up through it. */
const LIFT = 0.15;
/** Where the stream begins, in the pool on the plateau: this far before the rim, and it takes so many metres to be seen in full. */
const STREAM = { from: SKY_POOL.z + SKY_POOL.radius * 0.2 - FALLS.z, fade: 1.6 } as const;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  #include <fog_pars_vertex>

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

/**
 * Streaks of white race down the water in narrow lanes, each lane at its own
 * speed. `vUv.x` runs across the water and `vUv.y` along it, in metres from
 * the rim of the plateau (less than 0 on the stream before the rim).
 */
const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uLength;
  uniform vec3 uWater;
  uniform vec3 uDeep;
  uniform vec3 uStreak;
  uniform float uFrom;
  uniform float uFade;
  varying vec2 vUv;
  #include <fog_pars_fragment>

  float hash( float n ) { return fract( sin( n ) * 43758.5453 ); }

  void main() {
    float lanes = 16.0;
    float lane = floor( vUv.x * lanes );
    float speed = 0.55 + hash( lane ) * 0.3;
    float s = fract( vUv.y * 0.16 - uTime * speed + hash( lane + 7.0 ) );
    float streak = smoothstep( 0.55, 0.78, s ) * ( 1.0 - smoothstep( 0.78, 0.97, s ) );
    float across = fract( vUv.x * lanes );
    streak *= smoothstep( 0.0, 0.35, across ) * smoothstep( 1.0, 0.65, across );

    vec3 color = mix( uDeep, uWater, 0.6 + 0.4 * hash( lane + 3.0 ) );
    color = mix( color, uStreak, streak * 0.8 );
    // Churned white where it lands.
    float fall = clamp( vUv.y / uLength, 0.0, 1.0 );
    color = mix( color, uStreak, smoothstep( 0.8, 1.0, fall ) * 0.55 );

    float edge = smoothstep( 0.0, 0.07, vUv.x ) * smoothstep( 1.0, 0.93, vUv.x );
    gl_FragColor = vec4( color, ( 0.74 + streak * 0.22 ) * edge * smoothstep( uFrom, uFrom + uFade, vUv.y ) );

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/**
 * The stream from the pool on top of the plateau to its rim, where the
 * waterfall begins: it widens from the pool to the width of the falls, and
 * lies just on the ground. Its `uv` carries on from the falls' own, so the
 * streaks race straight from one into the other.
 */
function buildStream(): THREE.BufferGeometry {
  const start = FALLS.z + STREAM.from;
  const rows = 6;
  const columns = 7;
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    const z = start + (FALLS.z - start) * t;
    const half = SKY_POOL.radius * 0.6 + (FALLS.width / 2 - SKY_POOL.radius * 0.6) * t * t;
    for (let j = 0; j < columns; j++) {
      const u = j / (columns - 1);
      const x = FALLS.x + (u * 2 - 1) * half;
      // Just over the water of the pool where it begins, and as high as the falls where it runs into them.
      positions.push(x, Math.max(terrainHeight(x, z), SKY_POOL_WATER.y) + 0.02 + (LIFT - 0.02) * t, z);
      uvs.push(u, z - FALLS.z);
    }
  }
  const indices: number[] = [];
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < columns - 1; j++) {
      const a = i * columns + j;
      indices.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

const FOAM = 12;
const blob = new THREE.Object3D();

/**
 * The waterfall: the pool on top of the plateau, the stream that spills over
 * its rim, the great curving sheet of water that falls into the plunge pool,
 * the white foam and drifting mist where it lands, the ledges of bare rock
 * on the steep face behind it, and the stones that lie round the pool and
 * along the foot of the rock.
 */
export function Falls() {
  const { butterflies } = useQuality();
  const mists = butterflies <= 3 ? 4 : 9;
  const { cliff, rock, sheet, stream, water, pool, foam, foamMaterial, mist, mistMaterial } = useMemo(() => {
    const cliff = buildFallsRock();
    const sheet = buildFallsSheet();
    const length = sheet.attributes.uv.getY(sheet.attributes.uv.count - 1);
    const uniforms = THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uLength: { value: length },
        uWater: { value: new THREE.Color(FALLS_COLOURS.water) },
        uDeep: { value: new THREE.Color(FALLS_COLOURS.deep) },
        uStreak: { value: new THREE.Color(FALLS_COLOURS.streak) },
        uFrom: { value: STREAM.from },
        uFade: { value: STREAM.fade },
      },
    ]);
    uniforms.uTime = sharedUniforms.uTime;
    const water = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
    });
    water.name = "falls";
    const pool = buildSkyPool();
    // Round, puffy blobs of foam: rounder than a plain twenty-sided ball, so they read as froth and not as chips of ice.
    const foam = new THREE.IcosahedronGeometry(1, 1);
    // Smooth and a little aglow, so the froth looks soft and bright rather than like white stones.
    const foamMaterial = new THREE.MeshLambertMaterial({ color: FALLS_COLOURS.foam, emissive: FALLS_COLOURS.foam, emissiveIntensity: 0.45 });
    foamMaterial.name = "falls-foam";
    // Soft round glows that always face whoever looks: they have no outline, as a ball of mist would.
    const mist = new THREE.PlaneGeometry(1, 1);
    const mistMaterial = new THREE.MeshBasicMaterial({ map: getGlowTexture(), color: FALLS_COLOURS.mist, transparent: true, opacity: 0.3, depthWrite: false });
    mistMaterial.name = "falls-mist";
    const stream = buildStream();
    // The rock lies on the slope, and stays as it is wherever water runs over it.
    const wet = [sheet, stream].flatMap(({ attributes: { position } }) => Array.from({ length: position.count }, (_, i): Vec3 => [position.getX(i), position.getY(i), position.getZ(i)]));
    const rock: Drawn = { ground: terrainHeight, casts: false, still: wet };
    return { cliff, rock, sheet, stream, water, pool, foam, foamMaterial, mist, mistMaterial };
  }, []);
  useEffect(
    () => () => {
      for (const disposable of [cliff, sheet, stream, water, pool, foam, foamMaterial, mist, mistMaterial]) disposable.dispose();
    },
    [cliff, sheet, stream, water, pool, foam, foamMaterial, mist, mistMaterial],
  );
  const look = useWorldLook();
  const { ripples, mirror } = waterLookOf(look, useUpgrades());
  const poolMaterial = useMemo(() => {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false });
    material.name = "sky-pool";
    return asWater(material, { ripples, mirror }, look);
  }, [ripples, mirror, look]);
  useEffect(() => () => poolMaterial.dispose(), [poolMaterial]);

  const foamMesh = useRef<THREE.InstancedMesh>(null);
  const mistMesh = useRef<THREE.InstancedMesh>(null);

  useFrame(({ camera }) => {
    const t = runtime.time;
    const foamBlobs = foamMesh.current;
    if (foamBlobs) {
      // Foam churns all along the line where the water lands, and a little in front of it.
      for (let i = 0; i < FOAM; i++) {
        const row = i % 2;
        const across = ((i >> 1) / (FOAM / 2 - 1)) * 2 - 1;
        const churn = Math.sin(t * 5 + i * 1.9) * 0.5 + 0.5;
        blob.position.set(FALLS.x + across * FALLS.width * 0.5, 0.04, FALLS.landZ + row * 0.9 + Math.sin(t * 2 + i) * 0.15);
        const size = (row ? 0.45 : 0.62) + churn * 0.22;
        blob.scale.set(size * 1.2, size * 0.45, size);
        blob.rotation.set(0, i * 0.8 + t * 0.6, 0);
        blob.updateMatrix();
        foamBlobs.setMatrixAt(i, blob.matrix);
      }
      foamBlobs.instanceMatrix.needsUpdate = true;
    }
    const mistPuffs = mistMesh.current;
    if (mistPuffs) {
      // Mist rises from the foam and drifts away from the falls, swelling as it thins.
      for (let i = 0; i < mists; i++) {
        const age = (t / 4 + i / mists) % 1;
        const across = Math.sin(i * 2.7) * FALLS.width * 0.45;
        blob.position.set(FALLS.x + across, 0.3 + age * 2.6, FALLS.landZ + 0.4 + age * 2.2);
        blob.scale.setScalar(1.6 + Math.sin(age * Math.PI) * 3);
        blob.quaternion.copy(camera.quaternion);
        blob.updateMatrix();
        mistPuffs.setMatrixAt(i, blob.matrix);
      }
      mistPuffs.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <RockMesh geometry={cliff} drawn={rock} material={stillMaterial} receiveShadow />
      <mesh geometry={pool} material={poolMaterial} position={[SKY_POOL_WATER.x, SKY_POOL_WATER.y, SKY_POOL_WATER.z]} renderOrder={1} />
      <mesh geometry={stream} material={water} renderOrder={2} />
      <mesh geometry={sheet} material={water} position={[0, LIFT, 0]} renderOrder={2} />
      <instancedMesh ref={foamMesh} args={[foam, foamMaterial, FOAM]} frustumCulled={false} />
      <instancedMesh key={mists} ref={mistMesh} args={[mist, mistMaterial, mists]} frustumCulled={false} renderOrder={3} />
    </>
  );
}

"use client";

import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { BRIDGES, CHIMES, EAST_STUMPS, FLOWERS, HOME, HUT_STUMPS, KAPOK, MOSSY_BOULDERS, POOL_STONES, WARM_POOL } from "@/game/world/jungle/layout";
import type { BouncerSpec } from "@/game/world/types";
import { propMaterial } from "../../lib/materials";
import { standsHere } from "../../lib/standing";
import { RockMesh } from "../../upgrades/RockMesh";
import { ArchedBridge } from "../../world/ArchedBridge";
import { singingLogBox } from "../../world/chimeModels";
import { BoulderColliders } from "../../world/Colliders";
import { Bouncer, Step } from "../../world/Climbables";
import {
  buildBigFlower,
  buildHut,
  buildKapok,
  buildMossyBoulder,
  buildPoolStone,
  buildRopeBridge,
  buildStump,
  buildWarmPool,
  HUT_FRONT,
  HUT_HEIGHT,
  HUT_WALL,
  kapokRootWalls,
} from "./models";
import { WARM_POOL as WARM_POOL_COLOURS } from "./palette";

const STUMPS = [...HUT_STUMPS, ...EAST_STUMPS];

/** One builder for each giant flower, each in its own colour; made once, so a flower is never built again. */
const FLOWER_BUILDS = FLOWERS.map((_, i) => (spec: BouncerSpec) => buildBigFlower(spec, i));

function StiltHut() {
  const geometry = useMemo(() => buildHut(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[HOME.x, HOME.y, HOME.z]} rotation={[0, HOME.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CylinderCollider args={[HUT_HEIGHT / 2, HUT_WALL]} position={[0, HUT_HEIGHT / 2 - 0.3, 0]} />
      {/* The porch and the ladder, out in front of the walls. */}
      {HUT_FRONT.map((box, i) => (
        <CuboidCollider
          key={i}
          args={[box.half, (box.top + 0.3) / 2, (box.to - box.from) / 2]}
          position={[0, (box.top - 0.3) / 2, (box.from + box.to) / 2]}
        />
      ))}
    </RigidBody>
  );
}

/** The great kapok tree: Milo walks round its trunk, and in between its great roots, where a gem hides. */
function GreatKapok() {
  const geometry = useMemo(() => buildKapok(KAPOK), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const walls = useMemo(() => kapokRootWalls(KAPOK), []);
  const R = KAPOK.trunkRadius;
  return (
    <RigidBody type="fixed" colliders={false} position={[KAPOK.x, KAPOK.y - 0.05, KAPOK.z]} rotation={[0, KAPOK.yaw, 0]}>
      <mesh ref={standsHere} geometry={geometry} material={propMaterial} castShadow receiveShadow />
      {/* The wide foot of the trunk, and the trunk above it. */}
      <CylinderCollider args={[1.5, R * 0.92]} position={[0, 1.2, 0]} />
      <CylinderCollider args={[3, R * 0.68]} position={[0, 5.6, 0]} />
      {walls.map((wall, i) => (
        <CuboidCollider
          key={i}
          args={[wall.halfLength, wall.halfHeight, wall.halfThickness]}
          position={[wall.x, wall.y, wall.z]}
          rotation={[0, -wall.angle, 0]}
        />
      ))}
    </RigidBody>
  );
}

const PUFFS = 6;
/** Seconds a puff of steam takes to rise and fade. */
const PUFF_SECONDS = 3.2;
const puff = new THREE.Object3D();

/** Lulu's warm pool: clear warm water Milo can wade into, with little puffs of steam rising off it. */
function WarmPool() {
  const geometry = useMemo(() => buildWarmPool(WARM_POOL.radius), []);
  const steamGeometry = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []);
  const steamMaterial = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({ color: WARM_POOL_COLOURS.shine, transparent: true, opacity: 0.35, depthWrite: false });
    material.name = "warm-pool-steam";
    return material;
  }, []);
  useEffect(
    () => () => {
      geometry.dispose();
      steamGeometry.dispose();
      steamMaterial.dispose();
    },
    [geometry, steamGeometry, steamMaterial],
  );
  const steam = useRef<THREE.InstancedMesh>(null);

  useFrame(() => {
    const mesh = steam.current;
    if (!mesh) return;
    for (let i = 0; i < PUFFS; i++) {
      // Each puff rises from its own spot on the water, swelling and then shrinking away.
      const age = ((runtime.time / PUFF_SECONDS + i / PUFFS) % 1 + 1) % 1;
      const angle = i * 2.4;
      const from = WARM_POOL.radius * (0.25 + 0.12 * (i % 3));
      puff.position.set(Math.cos(angle) * from + Math.sin(age * 5 + i) * 0.12, 0.15 + age * 1.3, Math.sin(angle) * from);
      puff.scale.setScalar(0.16 + Math.sin(age * Math.PI) * 0.22);
      puff.updateMatrix();
      mesh.setMatrixAt(i, puff.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group position={[WARM_POOL.x, WARM_POOL.y - 0.02, WARM_POOL.z]}>
      <mesh geometry={geometry} material={propMaterial} receiveShadow />
      <instancedMesh ref={steam} args={[steamGeometry, steamMaterial, PUFFS]} frustumCulled={false} />
    </group>
  );
}

/** The four great mossy boulders, huddled round a gem. Milo can climb on them. */
function MossyBoulders() {
  const geometries = useMemo(() => MOSSY_BOULDERS.map((spec) => buildMossyBoulder(spec)), []);
  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);
  const solids = useMemo(() => MOSSY_BOULDERS.map((spec) => ({ x: spec.x, y: spec.y, z: spec.z, scale: spec.radius, squash: spec.height / spec.radius })), []);
  return (
    <>
      {MOSSY_BOULDERS.map((spec, i) => (
        <RockMesh key={spec.id} geometry={geometries[i]} material={propMaterial} position={[spec.x, spec.y - 0.04, spec.z]} castShadow receiveShadow />
      ))}
      <BoulderColliders rocks={solids} />
    </>
  );
}

/** How far each singing log's box reaches down into the ground. */
const LOG_FOOT = 0.3;

/** A box in each singing log, so Milo steps up onto the log instead of walking through it. The logs themselves are drawn with the other singing toys. */
function SingingLogs() {
  return (
    <RigidBody type="fixed" colliders={false}>
      {CHIMES.map((chime) => {
        const box = singingLogBox(chime);
        return (
          <CuboidCollider
            key={chime.id}
            args={[box.halfLength, (box.top + LOG_FOOT) / 2, box.halfWidth]}
            position={[chime.x, chime.y + (box.top - LOG_FOOT) / 2, chime.z]}
            rotation={[0, chime.yaw ?? 0, 0]}
          />
        );
      })}
    </RigidBody>
  );
}

/**
 * Everything hand-placed that only Jungle Falls has: two rope bridges over the
 * river, tree stumps to hop up, stepping stones across the plunge pool,
 * giant flowers to bounce on, the singing logs to stand on, Milo's hut on
 * stilts, the great kapok tree, Lulu's warm pool and the mossy boulders.
 */
export function JungleProps() {
  return (
    <>
      {BRIDGES.map((bridge) => (
        <ArchedBridge key={bridge.id} bridge={bridge} build={buildRopeBridge} />
      ))}
      {STUMPS.map((step) => (
        <Step key={step.id} step={step} build={buildStump} />
      ))}
      {POOL_STONES.map((step) => (
        <Step key={step.id} step={step} build={buildPoolStone} />
      ))}
      {FLOWERS.map((spec, i) => (
        <Bouncer key={spec.id} spec={spec} build={FLOWER_BUILDS[i]} />
      ))}
      <SingingLogs />
      <StiltHut />
      <GreatKapok />
      <WarmPool />
      <MossyBoulders />
    </>
  );
}

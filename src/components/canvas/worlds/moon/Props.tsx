"use client";

import { useFrame } from "@react-three/fiber";
import { CapsuleCollider, CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import {
  BUGGY,
  CHEESE_RADIUS,
  DISH,
  FLAG,
  GIANT_CRYSTALS,
  HOME,
  MOON_ROCKS,
  PICNIC,
  POOL_STONES,
  SPOON,
  STANDING_STONES,
  TELESCOPE,
  TOWERS,
  TRAMPOLINES,
} from "@/game/world/moon/layout";
import type { Point3, StepSpec } from "@/game/world/types";
import { ADDS_LIGHT } from "../../lib/addsLight";
import { getGlowTexture, propMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { RockMesh } from "../../upgrades/RockMesh";
import { Bouncer, Step, StepCollider } from "../../world/Climbables";
import {
  buildBuggy,
  buildDish,
  buildFlag,
  buildGiantCrystal,
  buildMoonRock,
  buildPicnic,
  buildPoolStone,
  buildRocketHome,
  buildSpoon,
  buildStandingStone,
  buildTelescope,
  buildTower,
  buildTrampoline,
  BUGGY_SOLID,
  CHEESE_HEIGHT,
  DISH_SOLID,
  ROCKET_HOME,
  SPOON_SOLID,
  STONE_SLAB,
  TELESCOPE_SOLID,
} from "./models";
import { GIANT_CRYSTALS as CRYSTAL_COLOURS } from "./palette";

/** How far everything solid reaches down into the dust, so nothing has a gap under it on a slope. */
const FOOT = 0.3;

const buildLunaTelescope = () => buildTelescope(TELESCOPE);

/** Something upright and round that Milo walks round: from a little under the ground up to `height`. */
function Post({ radius, height }: { radius: number; height: number }) {
  return <CylinderCollider args={[(height + FOOT) / 2, radius]} position={[0, (height - FOOT) / 2, 0]} />;
}

/** One of the moon's landmarks: its model, turned the way it faces, with whatever stops Milo walking through it. */
function Landmark({
  spec,
  build,
  sink = 0,
  children,
}: {
  spec: Point3 & { yaw?: number };
  build: () => THREE.BufferGeometry;
  /** How far the model is set down into the dust. */
  sink?: number;
  children?: ReactNode;
}) {
  const geometry = useMemo(() => build(), [build]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[spec.x, spec.y - sink, spec.z]} rotation={[0, spec.yaw ?? 0, 0]}>
      <RockMesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      {children}
    </RigidBody>
  );
}

/** Milo's rocket: he walks round its body and its three fins, and up the little ramp to its door. */
function RocketHome() {
  const { radius, height, fins, ramp } = ROCKET_HOME;
  return (
    <Landmark spec={HOME} build={buildRocketHome}>
      <Post radius={radius} height={height} />
      {fins.map((fin, i) => {
        const middle = (fin.from + fin.to) / 2;
        return (
          <CuboidCollider
            key={i}
            args={[(fin.to - fin.from) / 2, (fin.top + FOOT) / 2, fin.halfThickness]}
            position={[Math.cos(fin.angle) * middle, (fin.top - FOOT) / 2, Math.sin(fin.angle) * middle]}
            rotation={[0, -fin.angle, 0]}
          />
        );
      })}
      <CuboidCollider
        args={[ramp.half, (ramp.top + FOOT) / 2, (ramp.to - ramp.from) / 2]}
        position={[0, (ramp.top - FOOT) / 2, (ramp.from + ramp.to) / 2]}
      />
    </Landmark>
  );
}

/** The four big moon rocks, huddled round a gem. Milo can hop onto them. */
function BigRocks() {
  const geometries = useMemo(() => MOON_ROCKS.map((spec) => buildMoonRock(spec)), []);
  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);
  return (
    <>
      {MOON_ROCKS.map((spec, i) => (
        <RockMesh
          key={spec.id}
          geometry={geometries[i]}
          material={propMaterial}
          position={[spec.x, spec.y, spec.z]}
          rotation-y={spec.yaw}
          castShadow
          receiveShadow
        />
      ))}
      <RigidBody type="fixed" colliders={false}>
        {MOON_ROCKS.map((spec) => {
          // A pill a little slimmer than the rock, round on top.
          const radius = spec.radius * 0.93;
          const half = Math.max(0.05, (spec.height - radius) / 2);
          return <CapsuleCollider key={spec.id} args={[half, radius]} position={[spec.x, spec.y + half, spec.z]} />;
        })}
      </RigidBody>
    </>
  );
}

/** The ring of standing stones: tall slabs that Milo walks in between. */
function StandingStones() {
  const geometries = useMemo(() => STANDING_STONES.map((spec) => buildStandingStone(spec)), []);
  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);
  return (
    <>
      {STANDING_STONES.map((spec, i) => (
        <RockMesh
          key={spec.id}
          geometry={geometries[i]}
          material={propMaterial}
          position={[spec.x, spec.y, spec.z]}
          rotation-y={spec.yaw}
          castShadow
          receiveShadow
        />
      ))}
      <RigidBody type="fixed" colliders={false}>
        {STANDING_STONES.map((spec) => (
          <CuboidCollider
            key={spec.id}
            args={[STONE_SLAB.halfThick, (spec.height + FOOT) / 2, STONE_SLAB.halfWide]}
            position={[spec.x, spec.y + (spec.height - FOOT) / 2, spec.z]}
            rotation={[0, spec.yaw, 0]}
          />
        ))}
      </RigidBody>
    </>
  );
}

/** How thick the tallest crystal of each cluster is, for Milo to walk round. */
const CRYSTAL_TRUNK = 0.42;
/** How wide and how tall the soft light round a giant crystal is, as shares of the crystal's height. */
const GLOW = { wide: 0.95, tall: 1.25, strength: 0.34 } as const;

/** The crystal garden: five giant crystals, each in its own colour, each with a soft light of that colour round it. */
function CrystalGarden() {
  const { animatedNature } = useQuality();
  const geometries = useMemo(() => GIANT_CRYSTALS.map((spec) => buildGiantCrystal(spec)), []);
  const glows = useMemo(
    () =>
      GIANT_CRYSTALS.map((spec) => {
        const material = new THREE.SpriteMaterial({
          map: getGlowTexture(),
          color: CRYSTAL_COLOURS[spec.tint % CRYSTAL_COLOURS.length],
          opacity: GLOW.strength,
          transparent: true,
          depthWrite: false,
          ...ADDS_LIGHT,
          fog: false,
        });
        material.name = "crystal-glow";
        return material;
      }),
    [],
  );
  useEffect(
    () => () => {
      geometries.forEach((geometry) => geometry.dispose());
      glows.forEach((material) => material.dispose());
    },
    [geometries, glows],
  );

  // The light comes and goes very slowly, each crystal in its own time.
  const lights = useRef<(THREE.Sprite | null)[]>([]);
  useFrame(() => {
    if (!animatedNature) return;
    lights.current.forEach((light, i) => {
      if (light) light.material.opacity = GLOW.strength * (0.82 + 0.18 * Math.sin(runtime.time * 0.9 + i * 1.7));
    });
  });

  return (
    <>
      {GIANT_CRYSTALS.map((spec, i) => (
        <group key={spec.id} position={[spec.x, spec.y, spec.z]}>
          <mesh geometry={geometries[i]} material={propMaterial} rotation-y={spec.yaw} castShadow receiveShadow />
          <sprite
            ref={(sprite) => {
              lights.current[i] = sprite;
            }}
            material={glows[i]}
            position={[0, spec.height * 0.52, 0]}
            scale={[spec.height * GLOW.wide, spec.height * GLOW.tall, 1]}
          />
        </group>
      ))}
      <RigidBody type="fixed" colliders={false}>
        {GIANT_CRYSTALS.map((spec) => (
          <CylinderCollider
            key={spec.id}
            args={[(spec.height + FOOT) / 2, CRYSTAL_TRUNK]}
            position={[spec.x, spec.y + (spec.height - FOOT) / 2, spec.z]}
          />
        ))}
      </RigidBody>
    </>
  );
}

/** Milo hops up a tower from ledge to ledge, and has all of it within his reach. */
const CLIMBED = { climbed: true };

/**
 * A moon tower: one model for all its tiers, and a solid drum for each tier,
 * so every ledge holds Milo up and every wall stops him.
 */
function Tower({ tiers }: { tiers: readonly StepSpec[] }) {
  const geometry = useMemo(() => buildTower(tiers), [tiers]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const [base] = tiers;
  return (
    <RigidBody type="fixed" colliders={false} position={[base.x, base.y, base.z]}>
      <RockMesh geometry={geometry} drawn={CLIMBED} material={propMaterial} castShadow receiveShadow />
      {tiers.map((tier) => (
        <StepCollider key={tier.id} step={tier} />
      ))}
    </RigidBody>
  );
}

/**
 * Everything hand-placed that only the Stardust Moon has: Milo's rocket, the
 * moon towers and the stepping stones in the Star Pool, the trampolines,
 * Mimi's picnic with its big cheese, the flag on Flag Hill, Luna's telescope,
 * the buggy, the dish and the spoon, the big moon rocks, the ring of standing
 * stones and the crystal garden.
 */
export function MoonProps() {
  return (
    <>
      <RocketHome />
      {TOWERS.map((tiers) => (
        <Tower key={tiers[0].id} tiers={tiers} />
      ))}
      {POOL_STONES.map((step) => (
        <Step key={step.id} step={step} build={buildPoolStone} />
      ))}
      {TRAMPOLINES.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildTrampoline} />
      ))}
      {/* The blanket lies flat for the mice to sit on; only the cheese in its middle is in the way. */}
      <Landmark spec={PICNIC} build={buildPicnic}>
        <Post radius={CHEESE_RADIUS} height={CHEESE_HEIGHT} />
      </Landmark>
      <Landmark spec={FLAG} build={buildFlag}>
        <Post radius={0.14} height={2.4} />
      </Landmark>
      <Landmark spec={TELESCOPE} build={buildLunaTelescope}>
        <Post radius={TELESCOPE_SOLID.radius} height={TELESCOPE_SOLID.height} />
      </Landmark>
      <Landmark spec={BUGGY} build={buildBuggy} sink={0.03}>
        <CuboidCollider
          args={[BUGGY_SOLID.halfLength, (BUGGY_SOLID.height + FOOT) / 2, BUGGY_SOLID.halfWidth]}
          position={[0, (BUGGY_SOLID.height - FOOT) / 2, 0]}
        />
      </Landmark>
      <Landmark spec={DISH} build={buildDish} sink={0.03}>
        <Post radius={DISH_SOLID.radius} height={DISH_SOLID.height} />
      </Landmark>
      <Landmark spec={SPOON} build={buildSpoon}>
        <Post radius={SPOON_SOLID.radius} height={SPOON_SOLID.height} />
      </Landmark>
      <BigRocks />
      <StandingStones />
      <CrystalGarden />
    </>
  );
}

"use client";

import { useFrame } from "@react-three/fiber";
import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import type { BouncerSpec, StepSpec } from "@/game/world/types";
import { propMaterial } from "../lib/materials";
import { RockMesh } from "../upgrades/RockMesh";

/**
 * What stops Milo at a step and holds him up on top of it: a drum as wide and
 * as high as the step, reaching a little way into the ground. It belongs
 * inside a body that stands at the step's foot.
 */
export function StepCollider({ step }: { step: StepSpec }) {
  return <CylinderCollider args={[(step.height + 0.5) / 2, step.radius]} position={[0, (step.height - 0.5) / 2, 0]} />;
}

/** Milo has all of a step within his reach, from the ones beside it. */
const CLIMBED = { climbed: true };

/**
 * Something round to hop onto: a tree stump, a block of ice. Each world models
 * its own; the model stands on the origin and its top is at the step's height.
 */
export function Step({ step, build }: { step: StepSpec; build: (step: StepSpec) => THREE.BufferGeometry }) {
  const geometry = useMemo(() => build(step), [build, step]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[step.x, step.y, step.z]}>
      <RockMesh geometry={geometry} drawn={CLIMBED} material={propMaterial} castShadow receiveShadow />
      <StepCollider step={step} />
    </RigidBody>
  );
}

/**
 * Something springy that sends Milo flying (gently): a big mushroom, a snow
 * tube. It squashes down and wobbles back like jelly whenever he lands on it.
 */
export function Bouncer({ spec, build }: { spec: BouncerSpec; build: (spec: BouncerSpec) => THREE.BufferGeometry }) {
  const geometry = useMemo(() => build(spec), [build, spec]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const mesh = useRef<THREE.Mesh>(null);
  const bouncedAt = useRef(-10);

  useEffect(
    () =>
      gameEvents.on("bounce", () => {
        const { x, z } = runtime.player;
        if (Math.hypot(x - spec.x, z - spec.z) < spec.capRadius + 0.6) bouncedAt.current = runtime.time;
      }),
    [spec],
  );

  useFrame(() => {
    if (!mesh.current) return;
    const t = runtime.time - bouncedAt.current;
    const wobble = t < 1.2 ? Math.exp(-t * 4.5) * Math.cos(t * 22) * 0.28 : 0;
    const idle = Math.sin(runtime.time * 1.6 + spec.x) * 0.012;
    mesh.current.scale.set(1 + wobble * 0.5, 1 - wobble + idle, 1 + wobble * 0.5);
  });

  return (
    <RigidBody type="fixed" colliders={false} position={[spec.x, spec.y, spec.z]}>
      <mesh ref={mesh} geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CylinderCollider args={[0.25, spec.capRadius * 0.94]} position={[0, spec.capHeight - 0.25, 0]} />
    </RigidBody>
  );
}

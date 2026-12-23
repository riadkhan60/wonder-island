"use client";

import { useFrame } from "@react-three/fiber";
import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useRef, useState } from "react";
import { gameEvents } from "@/game/state/events";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime, type CarryRuntime } from "@/game/state/runtime";
import { ANIMAL_BOUNCE, SOFT_ANIMALS } from "@/game/world/funfair/layout";
import { LIFT, lifted, noteBounce } from "../../world/softAnimals";

/** How far from the middle of an animal it is solid: about as wide as its back. */
const ROUND = 0.92;

/** Milo on his way up with an animal that fills under him. */
interface Lift {
  id: string;
  since: number;
  from: { x: number; y: number; z: number };
  carry: CarryRuntime;
}

/**
 * The soft animals once they are pumped up: each is solid from then on, so
 * that Milo walks round it, or jumps up and bounces on its back. One he
 * stands on while it fills takes him up with it (see softAnimals); it is
 * made solid once he is out of its way. The animals themselves are drawn
 * with the helping jobs of every world (see Jobs).
 */
export function PumpedAnimals() {
  const done = useProgressStore((store) => store.progress.funfair.jobs);
  /** The animal that is filling under Milo, which must not be solid yet. */
  const [filling, setFilling] = useState<string | null>(null);
  const lift = useRef<Lift | null>(null);

  useEffect(() => {
    const unsubscribe = [
      gameEvents.on("job-done", ({ id }) => {
        const spot = SOFT_ANIMALS.find((animal) => animal.id === id);
        const { x, y, z, yaw } = runtime.player;
        if (!spot || Math.hypot(x - spot.x, z - spot.z) > LIFT.reach) return;
        const carry: CarryRuntime = { x, y, z, yaw, pitch: 0, roll: 0, pose: "stand", steer: 0, speed: 0, grips: [[0, 0, 0], [0, 0, 0]] };
        lift.current = { id, since: runtime.time, from: { x, y, z }, carry };
        setFilling(id);
      }),
      gameEvents.on("bounce", () => {
        const { x, z } = runtime.player;
        const spot = SOFT_ANIMALS.find((animal) => Math.hypot(x - animal.x, z - animal.z) < ANIMAL_BOUNCE.capRadius + 0.3);
        if (spot) noteBounce(spot.id, runtime.time);
      }),
    ];
    return () => {
      for (const stop of unsubscribe) stop();
      if (lift.current && runtime.carry === lift.current.carry) runtime.carry = null;
      lift.current = null;
    };
  }, []);

  useFrame(() => {
    const now = lift.current;
    if (!now) return;
    const spot = SOFT_ANIMALS.find((animal) => animal.id === now.id)!;
    const at = lifted(now.from, spot, ANIMAL_BOUNCE.capHeight, runtime.time - now.since);
    if (at) {
      Object.assign(now.carry, at);
      runtime.carry = now.carry;
      return;
    }
    if (runtime.carry === now.carry) runtime.carry = null;
    lift.current = null;
    setFilling(null);
  }, -60);

  return (
    <RigidBody type="fixed" colliders={false}>
      {SOFT_ANIMALS.filter((animal) => done.includes(animal.id) && animal.id !== filling).map((animal) => (
        <CylinderCollider key={animal.id} args={[ANIMAL_BOUNCE.capHeight / 2, ROUND]} position={[animal.x, animal.y + ANIMAL_BOUNCE.capHeight / 2, animal.z]} />
      ))}
    </RigidBody>
  );
}

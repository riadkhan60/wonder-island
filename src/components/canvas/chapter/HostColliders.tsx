"use client";

import { useFrame } from "@react-three/fiber";
import { CylinderCollider, RigidBody, type RapierCollider } from "@react-three/rapier";
import { useRef } from "react";
import { runtime } from "@/game/state/runtime";
import { getFriendModel } from "../characters/friendParts";
import { useSceneWorld } from "../lib/sceneWorld";
import { standsInTheWay } from "./partyFriends";

/** The airfield's friends at the party are solid where they stand, as on any other day, but not while they are up on the great cloud. */
export function HostColliders() {
  const { npcs } = useSceneWorld();
  const colliders = useRef<(RapierCollider | null)[]>([]);
  const solid = useRef(npcs.map(() => true));

  useFrame(() => {
    npcs.forEach((npc, i) => {
      const stands = standsInTheWay(solid.current[i], runtime.away.includes(npc.id), runtime.player, npc, getFriendModel(npc.species).radius);
      if (stands === solid.current[i]) return;
      solid.current[i] = stands;
      colliders.current[i]?.setEnabled(stands);
    });
  });

  return (
    <RigidBody type="fixed" colliders={false}>
      {npcs.map((npc, i) => {
        const { lift, height, radius } = getFriendModel(npc.species);
        const half = (lift + height) / 2;
        return (
          <CylinderCollider
            key={npc.id}
            ref={(collider) => {
              colliders.current[i] = collider;
            }}
            args={[half, radius]}
            position={[npc.x, npc.y + half, npc.z]}
          />
        );
      })}
    </RigidBody>
  );
}

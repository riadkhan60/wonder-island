"use client";

import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { World } from "@/game/world/types";
import { at, ball, cylinder, merge, paintGradient, part, softBox } from "../lib/geometry";
import { propMaterial } from "../lib/materials";
import { FRIEND_SIGNS, MILO, WOOD } from "../lib/palette";
import { useSceneWorld } from "../lib/sceneWorld";

/** One arrow per friend, in that friend's colour, pointing the way to them. */
function buildSignpost(world: World): THREE.BufferGeometry {
  const snowy = world.ground === "snow";
  const parts: THREE.BufferGeometry[] = [
    paintGradient(at(cylinder(0.08, 0.11, 2.3, 7), { p: [0, 1.05, 0] }), WOOD.trunkDark, WOOD.trunk),
    part(ball(0.14, 1), MILO.star, { p: [0, 2.25, 0] }),
  ];
  // In the snow the post wears a white cap and stands in a little drift.
  if (snowy) {
    parts.push(part(ball(0.2, 1), "#ffffff", { p: [0, 2.36, 0], s: [1, 0.55, 1] }));
    parts.push(part(ball(0.42, 1), "#ffffff", { p: [0, 0.02, 0], s: [1, 0.4, 1] }));
  }
  world.npcs.forEach((npc, i) => {
    const yaw = Math.atan2(npc.x - world.signpost.x, npc.z - world.signpost.z);
    const y = 1.9 - i * 0.36;
    const color = FRIEND_SIGNS[npc.id];
    const pieces = [
      part(softBox(0.1, 0.26, 0.9, 0.04, 1), color, { p: [0, 0, 0.42] }),
      // Arrow head: a flat triangle whose tip points along the board.
      part(at(cylinder(0.24, 0.24, 0.1, 3), { r: [0, 0, Math.PI / 2] }), color, { p: [0, 0, 0.98] }),
    ];
    if (snowy) pieces.push(part(softBox(0.14, 0.07, 0.8, 0.03, 1), "#ffffff", { p: [0, 0.15, 0.42] }));
    parts.push(at(merge(pieces), { p: [0, y, 0], r: [0, yaw, 0] }));
  });
  return merge(parts);
}

/** The signpost beside Milo's home. */
export function Signpost() {
  const world = useSceneWorld();
  const geometry = useMemo(() => buildSignpost(world), [world]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const { x, y, z } = world.signpost;
  return (
    <RigidBody type="fixed" colliders={false} position={[x, y, z]}>
      <mesh geometry={geometry} material={propMaterial} castShadow />
      <CylinderCollider args={[1.1, 0.14]} position={[0, 1.0, 0]} />
    </RigidBody>
  );
}

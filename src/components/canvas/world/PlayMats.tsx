"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { MAT_RADIUS } from "@/game/logic/minigames";
import { cylinder, merge, part } from "../lib/geometry";
import { propMaterial } from "../lib/materials";
import { PLAY_MATS } from "../lib/palette";
import { useSceneWorld } from "../lib/sceneWorld";

/** Height of the mat's surface above the ground it lies on. */
export const MAT_TOP = 0.06;

const PLAIN_MAT = ["#d9d9e6", "#fff8ee", "#ececf5"] as const;

function buildMat(colors: readonly [string, string, string]): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    part(cylinder(MAT_RADIUS, MAT_RADIUS, 0.06, 40), colors[0], { p: [0, 0, 0] }),
    part(cylinder(MAT_RADIUS - 0.4, MAT_RADIUS - 0.4, 0.08, 40), colors[1], { p: [0, 0, 0] }),
  ];
  // A ring of soft dots, like a hand-sewn rug.
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    parts.push(
      part(cylinder(0.16, 0.16, 0.09, 8), colors[2], {
        p: [Math.cos(angle) * (MAT_RADIUS - 0.95), 0, Math.sin(angle) * (MAT_RADIUS - 0.95)],
      }),
    );
  }
  return merge(parts);
}

/** The round rugs where the mini-games happen, one in front of each friend who hosts a game. */
export function PlayMats() {
  const world = useSceneWorld();
  const mats = useMemo(
    () =>
      world.npcs.flatMap((npc) =>
        npc.stage ? [{ id: npc.id, stage: npc.stage, geometry: buildMat(PLAY_MATS[npc.id] ?? PLAIN_MAT) }] : [],
      ),
    [world],
  );
  useEffect(() => () => mats.forEach((mat) => mat.geometry.dispose()), [mats]);

  return (
    <>
      {mats.map((mat) => (
        <mesh
          key={mat.id}
          geometry={mat.geometry}
          material={propMaterial}
          position={[mat.stage.x, mat.stage.y + 0.02, mat.stage.z]}
          receiveShadow
        />
      ))}
    </>
  );
}

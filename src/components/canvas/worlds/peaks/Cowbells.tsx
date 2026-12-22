"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { CHIMES } from "@/game/world/peaks/layout";
import type { ChimeSpec } from "@/game/world/types";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { GEM_RAINBOW } from "../../lib/palette";
import { useQuality } from "../../lib/useQuality";
import { BELL_HANG, buildBell, buildBellPost } from "./models";

/** How far a bell swings when it rings, and how quickly the swing dies away and goes to and fro. */
const SWING = 0.42;
const SETTLE = 2.6;
const TO_AND_FRO = 7.5;
/** How long a bell goes on swinging, after which it only stirs in the breeze. */
const SWING_SECONDS = 2.4;
/** How far each bell stirs in the breeze. */
const BREEZE = 0.035;

/** Where each bell hangs, in the world: above the back of its stone, under the arm of its post. */
const HANGS = CHIMES.map((chime) => {
  const yaw = chime.yaw ?? 0;
  return { x: chime.x + Math.sin(yaw) * BELL_HANG.z, y: chime.y + BELL_HANG.y, z: chime.z + Math.cos(yaw) * BELL_HANG.z, yaw };
});

function placePost(chime: ChimeSpec, object: THREE.Object3D) {
  object.position.set(chime.x, chime.y, chime.z);
  object.rotation.y = chime.yaw ?? 0;
}

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

/**
 * The cowbells of Breezy Peaks: a wooden post behind each singing stone, and
 * a golden bell hanging from its arm, its strap in the colour of its note.
 * A bell swings side to side when Milo steps onto its stone, or when the
 * music box plays its note, and slowly settles again.
 */
export function Cowbells() {
  const { animatedNature } = useQuality();
  const geometries = useMemo(() => ({ post: buildBellPost(), bell: buildBell() }), []);
  useEffect(
    () => () => {
      geometries.post.dispose();
      geometries.bell.dispose();
    },
    [geometries],
  );
  const bells = useRef<THREE.InstancedMesh>(null);
  /** Game time at which each bell last rang. */
  const rangAt = useRef(new Map<string, number>());

  useEffect(() => {
    const ring = ({ id }: { id: string }) => {
      rangAt.current.set(id, runtime.time);
    };
    const unsubscribe = [gameEvents.on("chime", ring), gameEvents.on("tune-note", ring)];
    return () => unsubscribe.forEach((off) => off());
  }, []);

  // Each strap takes the colour of its bell's note, as the stone under it does.
  useLayoutEffect(() => {
    const mesh = bells.current;
    if (!mesh) return;
    CHIMES.forEach((chime, i) => mesh.setColorAt(i, tint.set(GEM_RAINBOW[chime.note % GEM_RAINBOW.length])));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);

  useFrame(() => {
    const mesh = bells.current;
    if (!mesh) return;
    const t = runtime.time;
    CHIMES.forEach((chime, i) => {
      const rang = rangAt.current.get(chime.id);
      const since = rang === undefined ? Infinity : t - rang;
      const swing = since < SWING_SECONDS ? SWING * Math.exp(-since * SETTLE) * Math.sin(since * TO_AND_FRO) : 0;
      const breeze = animatedNature ? BREEZE * Math.sin(t * 1.3 + i * 0.9) : 0;
      const hang = HANGS[i];
      dummy.position.set(hang.x, hang.y, hang.z);
      // Turned the way its post faces, then swung across the arm, away from the post.
      dummy.rotation.set(0, hang.yaw, swing + breeze, "YXZ");
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <Instanced geometry={geometries.post} material={sceneryMaterial} items={CHIMES} place={placePost} castShadow receiveShadow />
      <instancedMesh ref={bells} args={[geometries.bell, sceneryMaterial, CHIMES.length]} castShadow frustumCulled={false} />
    </>
  );
}

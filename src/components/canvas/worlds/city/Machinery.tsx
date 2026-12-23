"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { propMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { batchTurning, turnAll } from "./turning";

/** Everything that turns in the city, from the water wheel to the head of the tower: one batch, turned on a little every frame. */
export function Machinery() {
  const { tier } = useQuality();
  const place = useRef<THREE.Group>(null);
  const batch = useRef<THREE.BatchedMesh | null>(null);
  // A batch that has been put away cannot be used again, so each time this is shown it is made anew.
  useEffect(() => {
    const group = place.current;
    const made = batchTurning(propMaterial);
    batch.current = made;
    group?.add(made);
    return () => {
      group?.remove(made);
      batch.current = null;
      made.dispose();
    };
  }, []);
  useFrame(({ camera }) => {
    if (batch.current) turnAll(batch.current, runtime.time, camera.position, tier);
  });
  return <group ref={place} />;
}

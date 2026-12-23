"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode } from "react";
import type * as THREE from "three";
import type { Point3 } from "@/game/world/types";

/** Something small that nobody misses from far away: it stands at its place, turned its way, and is drawn while the camera is so near. */
export function NearBy({ place, within, children }: { place: Point3 & { yaw: number }; within: number; children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    if (group.current) group.current.visible = Math.hypot(camera.position.x - place.x, camera.position.z - place.z) < within;
  });
  return (
    <group ref={group} position={[place.x, place.y, place.z]} rotation={[0, place.yaw, 0]}>
      {children}
    </group>
  );
}

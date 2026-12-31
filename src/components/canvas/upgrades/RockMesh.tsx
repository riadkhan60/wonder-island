"use client";

import type { ThreeElements } from "@react-three/fiber";
import type * as THREE from "three";
import { useRugged, type Drawn } from "./useRugged";

/** A single thing with rock in it, drawn like any other mesh; the rock is rugged where the look asks for it (see `useRugged`). */
export function RockMesh({ geometry, drawn, ...mesh }: Omit<ThreeElements["mesh"], "geometry"> & { geometry: THREE.BufferGeometry; drawn?: Drawn }) {
  return <mesh {...mesh} geometry={useRugged(geometry, drawn)} />;
}

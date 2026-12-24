"use client";

import { useLayoutEffect, useRef } from "react";
import type * as THREE from "three";
import { Instanced, type InstancedProps } from "./Instanced";
import { sceneryMaterial } from "./materials";
import { shadeNearOnly } from "./nearShade";

/** Many copies of one thing that stand still and throw shadows, but only where there are any (see nearShade). */
export function Crowd<T>(props: Omit<InstancedProps<T>, "castShadow" | "density" | "material">) {
  const group = useRef<THREE.Group>(null);
  // Whatever is drawn inside is in its places by the time this runs.
  useLayoutEffect(() => {
    if (group.current) shadeNearOnly(group.current.children[0] as THREE.InstancedMesh);
  }, []);
  return (
    <group ref={group}>
      <Instanced {...props} material={sceneryMaterial} castShadow />
    </group>
  );
}

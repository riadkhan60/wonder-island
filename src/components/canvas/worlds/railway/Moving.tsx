"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { solidMaterial } from "../../lib/materials";
import { buildPlate } from "./train";

/** Puts one more of a thing somewhere this frame: where, turned which way, how big, tipped back by how much, and in which tint. */
export type Put = (x: number, y: number, z: number, yaw?: number, size?: number, tip?: number, tint?: string) => void;

const dummy = new THREE.Object3D();
const colour = new THREE.Color();
dummy.rotation.order = "YXZ";

interface MovingProps {
  geometry: THREE.BufferGeometry;
  /** The most there can be at once. */
  most: number;
  /** Called every frame, with something to put each one down by. */
  fill: (put: Put, delta: number) => void;
  material?: THREE.Material;
  castShadow?: boolean;
}

/** Any number of the same thing, put down afresh every frame, in one draw call; none at all costs nothing. */
export function Moving({ geometry, most, fill, material = solidMaterial, castShadow = false }: MovingProps) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const latest = useRef(fill);
  useEffect(() => {
    latest.current = fill;
  }, [fill]);
  useFrame((_, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    let count = 0;
    latest.current((x, y, z, yaw = 0, size = 1, tip = 0, tint) => {
      if (count >= most) return;
      dummy.position.set(x, y, z);
      dummy.rotation.set(tip, yaw, 0);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(count, dummy.matrix);
      if (tint) mesh.setColorAt(count, colour.set(tint));
      count += 1;
    }, delta);
    mesh.count = count;
    mesh.visible = count > 0;
    if (count > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });
  return <instancedMesh ref={ref} args={[geometry, material, most]} frustumCulled={false} visible={false} castShadow={castShadow} />;
}

/** Puts a board with a number somewhere this frame. */
export type PutPlate = (text: string, x: number, y: number, z: number, yaw?: number, size?: number, tip?: number) => void;

/** Up to `most` boards with numbers on them, round or square, which may say something else every frame. Each number is painted once and kept. */
export function Plates({ most, round = false, fill }: { most: number; round?: boolean; fill: (put: PutPlate) => void }) {
  const group = useRef<THREE.Group>(null);
  const painted = useMemo(() => new Map<string, THREE.BufferGeometry>(), []);
  useEffect(
    () => () => {
      painted.forEach((geometry) => geometry.dispose());
      painted.clear();
    },
    [painted],
  );
  const latest = useRef(fill);
  useEffect(() => {
    latest.current = fill;
  }, [fill]);
  useFrame(() => {
    const meshes = group.current?.children as THREE.Mesh[] | undefined;
    if (!meshes) return;
    let count = 0;
    latest.current((text, x, y, z, yaw = 0, size = 1, tip = 0) => {
      const mesh = meshes[count];
      if (!mesh) return;
      let geometry = painted.get(text);
      if (!geometry) {
        geometry = buildPlate(text, round);
        painted.set(text, geometry);
      }
      mesh.geometry = geometry;
      mesh.position.set(x, y, z);
      mesh.rotation.set(tip, yaw, 0, "YXZ");
      mesh.scale.setScalar(size);
      mesh.visible = true;
      count += 1;
    });
    for (let i = count; i < meshes.length; i++) meshes[i].visible = false;
  });
  return (
    <group ref={group}>
      {Array.from({ length: most }, (_, i) => (
        <mesh key={i} material={solidMaterial} visible={false} />
      ))}
    </group>
  );
}

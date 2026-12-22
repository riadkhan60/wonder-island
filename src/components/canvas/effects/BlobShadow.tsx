"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { BLOB_SHADOW_LIFT, blobSize, getBlobShadowMaterial } from "../lib/materials";
import { useSceneWorld, useWorldLook } from "../lib/sceneWorld";

const UP = new THREE.Vector3(0, 1, 0);
const normal = new THREE.Vector3();
const SLOPE_STEP = 0.35;

let blobGeometry: THREE.BufferGeometry | null = null;

/** A flat square two metres across lying on the ground, its corners at (±1, 0, ±1), shared by every blob shadow. */
export function getBlobGeometry(): THREE.BufferGeometry {
  if (!blobGeometry) blobGeometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  return blobGeometry;
}

export interface BlobShadowProps {
  /** Something with a position that may change every frame (feet height in y). */
  source: { x: number; y: number; z: number };
  radius?: number;
  /** Whether the character is somewhere else just now, and its shadow with it: asked every frame. */
  away?: () => boolean;
}

/**
 * A soft dark spot on the ground under a character. It is the only shadow on
 * the lowest graphics setting, and costs almost nothing.
 */
export function BlobShadow({ source, radius = 0.6, away }: BlobShadowProps) {
  const world = useSceneWorld();
  const { blobShadow } = useWorldLook();
  const mesh = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => getBlobGeometry(), []);
  const material = useMemo(() => getBlobShadowMaterial(), []);
  // Shadows are tinted like the ground they fall on: green in the forest, blue on the snow.
  useEffect(() => {
    material.color.set(blobShadow);
  }, [material, blobShadow]);

  useFrame(() => {
    const blob = mesh.current;
    if (!blob) return;
    blob.visible = !away?.();
    if (!blob.visible) return;
    const { x, y, z } = source;
    const ground = world.groundHeight(x, z);
    const prop = world.propHeight(x, z);
    // Stand on a bridge or step only if the character is actually up there.
    const onProp = prop > ground && y > prop - 0.4;
    const floor = onProp ? prop : ground;

    if (onProp) {
      blob.quaternion.identity();
    } else {
      // Lie along the slope of the hill.
      normal
        .set(
          world.groundHeight(x - SLOPE_STEP, z) - world.groundHeight(x + SLOPE_STEP, z),
          SLOPE_STEP * 2,
          world.groundHeight(x, z - SLOPE_STEP) - world.groundHeight(x, z + SLOPE_STEP),
        )
        .normalize();
      blob.quaternion.setFromUnitVectors(UP, normal);
    }

    // Shrinks as the character leaves the ground.
    const size = radius * blobSize(y - floor);
    blob.position.set(x, floor + BLOB_SHADOW_LIFT, z);
    blob.scale.set(size, 1, size);
  });

  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={2} />;
}

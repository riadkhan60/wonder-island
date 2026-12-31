"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useRugged, type Crowd, type Drawn } from "../upgrades/useRugged";
import { mostShaded, shadeNearOnly, type Cut } from "./nearShade";
import { CHEAP_SHADOW } from "./shadows";
import { standsHere } from "./standing";

export interface InstancedProps<T> {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  items: readonly T[];
  /**
   * Positions one instance. `object` starts at the origin with no rotation
   * and scale 1; `color` starts white.
   */
  place: (item: T, object: THREE.Object3D, color: THREE.Color, index: number) => void;
  /** Fraction of the items that are drawn; lets graphics quality thin out decoration. */
  density?: number;
  /** Whether they throw shadows: only those near Milo do, where real shadows are drawn (see `nearShade`). */
  castShadow?: boolean;
  /** How the model is cut down to what throws its shadow, if it was made ready for that elsewhere than in `lib/shadows`. */
  cut?: Cut;
  receiveShadow?: boolean;
}

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

/** Stands the dummy and the tint for one of the copies. */
function stand<T>(items: readonly T[], place: InstancedProps<T>["place"], i: number): void {
  dummy.position.set(0, 0, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  tint.set(0xffffff);
  place(items[i], dummy, tint, i);
}

/** What there is of a crowd: how many are drawn, how many of those again for their shadows at the most, and how big the largest is along each axis of the model. */
export function crowdOf<T>(items: readonly T[], place: InstancedProps<T>["place"], count: number, castShadow: boolean, radius: number): Crowd {
  const largest = new THREE.Vector3();
  const crowd = items.slice(0, count).map((_, i) => {
    stand(items, place, i);
    largest.max(dummy.scale);
    const { x, y, z } = dummy.position;
    return { x, y, z, radius: radius * Math.max(dummy.scale.x, dummy.scale.y, dummy.scale.z) };
  });
  return { copies: count, shaded: castShadow ? mostShaded(crowd) : 0, scale: [largest.x, largest.y, largest.z] };
}

/** Puts each copy in its place and its colour, of which the first `count` are drawn, and with a `cut` has those of them near Milo throw shadows. */
export function putCopies<T>(mesh: THREE.InstancedMesh, items: readonly T[], place: InstancedProps<T>["place"], count: number, cut: Cut | null): void {
  for (let i = 0; i < items.length; i++) {
    stand(items, place, i);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, tint);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.count = count;
  mesh.computeBoundingSphere();
  if (cut) shadeNearOnly(mesh, cut);
}

/**
 * Draws many copies of one geometry in a single draw call. The copies stand
 * still: each is put in its place once, and stays there.
 */
export function Instanced<T>({
  geometry,
  material,
  items,
  place,
  density = 1,
  castShadow = false,
  cut = CHEAP_SHADOW,
  receiveShadow = false,
}: InstancedProps<T>) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = Math.max(0, Math.min(items.length, Math.round(items.length * density)));
  const drawn = useMemo<Drawn>(() => ({ crowd: (radius) => crowdOf(items, place, count, castShadow, radius) }), [items, place, count, castShadow]);
  const shape = useRugged(geometry, drawn);

  useLayoutEffect(() => {
    if (!ref.current) return;
    putCopies(ref.current, items, place, count, castShadow ? cut : null);
    return standsHere(ref.current);
  }, [items, place, count, castShadow, cut, shape]);

  if (items.length === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[shape, material, items.length]}
      count={count}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}

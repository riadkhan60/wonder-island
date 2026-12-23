"use client";

import { HeightfieldCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { toRapierHeights } from "@/game/world/heights";
import type { World } from "@/game/world/types";
import { solidMaterial } from "../lib/materials";
import { useSceneWorld, useWorldLook } from "../lib/sceneWorld";
import type { GroundSample, WorldLook } from "../worlds/types";
import { plainGround } from "./plainGround";

/** Builds the island mesh from the shared height grid and paints it with vertex colours. */
function buildTerrainGeometry(world: World, look: WorldLook): THREE.BufferGeometry {
  const { size, segments, heights } = world.heightGrid();
  const n = segments + 1;
  const cell = size / segments;
  const half = size / 2;

  const positions = new Float32Array(n * n * 3);
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const i = iz * n + ix;
      positions[i * 3] = -half + ix * cell;
      positions[i * 3 + 1] = heights[i];
      positions[i * 3 + 2] = -half + iz * cell;
    }
  }

  // Two triangles per cell, split along the same diagonal the height lookup and
  // the physics heightfield use, so what you see is exactly what you stand on.
  const indices = new Uint32Array(segments * segments * 6);
  let k = 0;
  for (let iz = 0; iz < segments; iz++) {
    for (let ix = 0; ix < segments; ix++) {
      const a = iz * n + ix;
      const d = a + 1;
      const b = a + n;
      const c = b + 1;
      indices[k++] = a;
      indices[k++] = b;
      indices[k++] = c;
      indices[k++] = a;
      indices[k++] = c;
      indices[k++] = d;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;

  // Soft, baked shade (under every tree, say): free at runtime.
  const shadeAmount = new Float32Array(n * n);
  for (const spot of look.shadeSpots()) {
    const { radius } = spot;
    const x0 = Math.max(0, Math.floor((spot.x - radius + half) / cell));
    const x1 = Math.min(segments, Math.ceil((spot.x + radius + half) / cell));
    const z0 = Math.max(0, Math.floor((spot.z - radius + half) / cell));
    const z1 = Math.min(segments, Math.ceil((spot.z + radius + half) / cell));
    for (let iz = z0; iz <= z1; iz++) {
      for (let ix = x0; ix <= x1; ix++) {
        const distance = Math.hypot(-half + ix * cell - spot.x, -half + iz * cell - spot.z);
        const amount = smoothstep(radius, radius * 0.25, distance) * 0.3;
        const i = iz * n + ix;
        if (amount > shadeAmount[i]) shadeAmount[i] = amount;
      }
    }
  }

  const colors = new Float32Array(n * n * 3);
  const color = new THREE.Color();
  const sample: GroundSample = { x: 0, z: 0, height: 0, steepness: 0, shade: 0 };
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const i = iz * n + ix;
      sample.x = -half + ix * cell;
      sample.z = -half + iz * cell;
      sample.height = heights[i];
      sample.steepness = 1 - normals.getY(i);
      sample.shade = shadeAmount[i];
      look.paintGround(color, sample);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  if (look.plainGround) geometry.setIndex(plainGround(geometry, segments, world.config.seaLevel));
  geometry.computeBoundingSphere();
  return geometry;
}

/** The island itself: one mesh to look at, one heightfield to walk on. */
export function Terrain() {
  const world = useSceneWorld();
  const look = useWorldLook();
  const geometry = useMemo(() => buildTerrainGeometry(world, look), [world, look]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const heightfield = useMemo(() => {
    const grid = world.heightGrid();
    return [
      grid.segments,
      grid.segments,
      toRapierHeights(grid.heights, grid.segments) as unknown as number[],
      { x: grid.size, y: 1, z: grid.size },
    ] as [number, number, number[], { x: number; y: number; z: number }];
  }, [world]);

  return (
    <RigidBody type="fixed" colliders={false}>
      <mesh geometry={geometry} material={look.groundMaterial ?? solidMaterial} receiveShadow />
      <HeightfieldCollider args={heightfield} friction={1} />
    </RigidBody>
  );
}

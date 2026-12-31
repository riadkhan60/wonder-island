/** The mesh of an island's ground, made from the one height grid the whole game shares. No React in here. */
import * as THREE from "three";
import { clamp, smoothstep } from "@/game/core/math";
import type { World } from "@/game/world/types";
import type { GroundLayers, GroundSample, WorldLook } from "../worlds/types";
import { plainGround } from "./plainGround";

/** Further than so many metres inside or outside of an edge, it does not matter how far. */
export const INSIDE_MOST = 3;
/** Further than so many metres from any footpath, it does not matter how far. */
const ACROSS_MOST = 8;

/** Builds the island's mesh and paints both layers of its ground, corner by corner. */
export function buildTerrainGeometry(world: World, look: WorldLook): THREE.BufferGeometry {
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

  const colors = new Float32Array(n * n * 4);
  const under = new Float32Array(n * n * 4);
  const trail = new Float32Array(n * n * 4);
  const color = new THREE.Color();
  const layers: GroundLayers = { under: new THREE.Color(), inside: -INSIDE_MOST, trail: -INSIDE_MOST, across: { x: 0, z: 0 }, alone: 0, grass: 0 };
  const sample: GroundSample = { x: 0, z: 0, height: 0, steepness: 0, shade: 0 };
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const i = iz * n + ix;
      sample.x = -half + ix * cell;
      sample.z = -half + iz * cell;
      sample.height = heights[i];
      sample.steepness = 1 - normals.getY(i);
      sample.shade = shadeAmount[i];
      look.paintGround(color, sample, layers);
      color.toArray(colors, i * 4);
      colors[i * 4 + 3] = clamp(layers.grass, 0, 1);
      layers.under.toArray(under, i * 4);
      under[i * 4 + 3] = clamp(layers.inside, -INSIDE_MOST, INSIDE_MOST);
      // Far from any path it does not matter which way it is, and small numbers are more exact on a phone.
      const near = ACROSS_MOST / Math.max(ACROSS_MOST, Math.hypot(layers.across.x, layers.across.z));
      trail[i * 4] = layers.across.x * near;
      trail[i * 4 + 1] = layers.across.z * near;
      trail[i * 4 + 2] = clamp(layers.trail, -INSIDE_MOST, INSIDE_MOST);
      trail[i * 4 + 3] = layers.alone;
    }
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 4));
  geometry.setAttribute("under", new THREE.BufferAttribute(under, 4));
  geometry.setAttribute("trail", new THREE.BufferAttribute(trail, 4));
  // How it is lit and painted comes from the whole sheet; it is drawn with fewer triangles wherever nobody could tell.
  geometry.setIndex(plainGround(geometry, segments, world.config.seaLevel));
  geometry.computeBoundingSphere();
  return geometry;
}

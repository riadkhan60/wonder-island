/** Whether there is water in a picture: only then is anything drawn for it. */
import * as THREE from "three";
import type { HeightGrid } from "@/game/world/heights";

/** The water is looked at in tiles so many corners of the land wide. */
const TILE = 7;

/** The flat tiles that hold the water of an island as far as its land goes, over it and under it. Further out nothing stands that could be seen in it. */
export function watersOf({ size, segments, heights }: HeightGrid, seaLevel: number): THREE.Box3[] {
  const n = segments + 1;
  const cell = size / segments;
  const at = (corner: number) => corner * cell - size / 2;
  const tiles: THREE.Box3[] = [];
  for (let z = 0; z < segments; z += TILE) {
    for (let x = 0; x < segments; x += TILE) {
      const box = new THREE.Box3();
      // With one corner more on every side, for the shore lies somewhere between two of them.
      for (let k = Math.max(0, z - 1); k <= Math.min(segments, z + TILE + 1); k++) {
        for (let i = Math.max(0, x - 1); i <= Math.min(segments, x + TILE + 1); i++) {
          if (heights[k * n + i] < seaLevel) box.expandByPoint(corner.set(at(i), seaLevel, at(k)));
        }
      }
      if (!box.isEmpty()) tiles.push(box.expandByVector(corner.set(cell, 0, cell)));
    }
  }
  return tiles;
}
const corner = new THREE.Vector3();

/** Whether any of it may lie in what is seen. Hills in front of it are not asked: then it is said to be there though it is not. */
export function waterShows(waters: readonly THREE.Box3[], sees: THREE.Frustum): boolean {
  for (let i = 0; i < waters.length; i++) if (sees.intersectsBox(waters[i])) return true;
  return false;
}

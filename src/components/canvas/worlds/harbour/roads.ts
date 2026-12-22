/**
 * The road round the bay and the lanes off it: setts of grey stone laid in
 * rows across, on a darker bed, following the ground. Flat paint, all in one
 * piece; what stops Milo or holds him up is the ground itself.
 */
import * as THREE from "three";
import { PATHS, ROAD_HALF } from "@/game/world/harbour/sites";
import { terrainHeight } from "@/game/world/harbour/terrain";
import { merge, paint, skin, type Vec3 } from "../../lib/geometry";
import { ROAD } from "./palette";

/** How far over the ground the setts lie. */
export const ROAD_LIFT = 0.05;
/** Along the road from one row of setts to the next, how many lie across, and how wide the joints are. */
const ROW = 0.95;
const ACROSS = 4;
const JOINT = 0.07;
/** No road is laid where a deck takes over: the ground there is lower than this. */
const LOWEST = 1.35;

export function buildRoads(): THREE.BufferGeometry {
  // The setts of each shade, gathered so that every shade is one long skin of separate squares.
  const shades: Vec3[][][] = ROAD.setts.map(() => []);
  let count = 0;
  PATHS.forEach((path, p) => {
    // Where two ways cross, the later one lies a hair over the earlier.
    const lift = ROAD_LIFT + p * 0.004;
    for (let i = 0; i + 1 < path.length; i++) {
      const [a, b] = [path[i], path[i + 1]];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const dirX = (b.x - a.x) / length;
      const dirZ = (b.z - a.z) / length;
      const rows = Math.max(1, Math.round(length / ROW));
      const step = length / rows;
      for (let r = 0; r < rows; r++) {
        const from = r * step + JOINT / 2;
        const to = (r + 1) * step - JOINT / 2;
        // Every other row starts half a sett across, the way setts are laid.
        const wide = (ROAD_HALF * 2) / ACROSS;
        const shift = r % 2 ? wide / 2 : 0;
        for (let k = r % 2 ? -1 : 0; k < ACROSS; k++) {
          const left = Math.max(-ROAD_HALF, -ROAD_HALF + shift + k * wide) + JOINT / 2;
          const right = Math.min(ROAD_HALF, -ROAD_HALF + shift + (k + 1) * wide) - JOINT / 2;
          if (right - left < 0.05) continue;
          const corner = (along: number, across: number): Vec3 => {
            const x = a.x + dirX * along - dirZ * across;
            const z = a.z + dirZ * along + dirX * across;
            return [x, terrainHeight(x, z) + lift, z];
          };
          const sett = [corner(from, left), corner(from, right), corner(to, left), corner(to, right)];
          count++;
          if (sett.some(([, y]) => y < LOWEST)) continue;
          shades[(count * 7 + r * 3) % shades.length].push([sett[0], sett[1]], [sett[2], sett[3]]);
        }
      }
    }
  });
  // Round every bend, a round of setts, so that the outside of the turn is not left bare.
  const bends: Vec3[][] = [];
  PATHS.forEach((path) => {
    for (const { x, z } of path.slice(1, -1)) {
      const rim = Array.from({ length: 13 }, (_, k): Vec3 => {
        const angle = -(k / 12) * Math.PI * 2;
        const [px, pz] = [x + Math.cos(angle) * ROAD_HALF, z + Math.sin(angle) * ROAD_HALF];
        return [px, terrainHeight(px, pz) + ROAD_LIFT - 0.012, pz];
      });
      bends.push(rim);
    }
  });
  return merge([
    ...shades.map((rows, i) => paint(squares(rows), ROAD.setts[i])),
    ...bends.map((rim) => paint(skin([rim, rim.map((): Vec3 => [average(rim, 0), average(rim, 1) + 0.002, average(rim, 2)])]), ROAD.setts[1])),
  ]);
}

const average = (points: readonly Vec3[], axis: 0 | 1 | 2) => points.reduce((sum, p) => sum + p[axis], 0) / points.length;

/** Separate squares lying on the ground, each given as two rows of two corners, all in one geometry lit from above. */
function squares(rows: readonly (readonly Vec3[])[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let k = 0; k + 1 < rows.length; k += 2) {
    const first = positions.length / 3;
    for (const corner of [...rows[k], ...rows[k + 1]]) positions.push(...corner);
    indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * The shadow a model casts, for tests: which squares of a sheet held square
 * to the sun it darkens. Two models with the same squares cast the same
 * shadow.
 */
import * as THREE from "three";
import { CHEAP_SHADOW } from "@/components/canvas/lib/shadows";

/** The squares, `cell` metres wide, whose middle lies behind the model as the sun sees it. The model may be turned first (`yaw`), as a tree is. */
export function shadowOf(geometry: THREE.BufferGeometry, toSun: THREE.Vector3, cell: number, yaw = 0, { start, count } = geometry.drawRange): Set<string> {
  const { position } = geometry.attributes;
  const right = new THREE.Vector3(0, 1, 0).cross(toSun).normalize();
  const up = toSun.clone().cross(right).normalize();
  const corner = new THREE.Vector3();
  const spin = new THREE.Vector3(0, 1, 0);
  const on = (i: number): [number, number] => {
    corner.fromBufferAttribute(position, geometry.index ? geometry.index.getX(i) : i).applyAxisAngle(spin, yaw);
    return [corner.dot(right) / cell, corner.dot(up) / cell];
  };
  const dark = new Set<string>();
  const end = Math.min(geometry.index ? geometry.index.count : position.count, start + count);
  for (let i = start; i < end; i += 3) {
    const [[ax, ay], [bx, by], [cx, cy]] = [on(i), on(i + 1), on(i + 2)];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = Math.ceil(Math.min(ay, by, cy) - 0.5); y + 0.5 <= Math.max(ay, by, cy); y++) {
      for (let x = Math.ceil(Math.min(ax, bx, cx) - 0.5); x + 0.5 <= Math.max(ax, bx, cx); x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        const u = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area;
        const v = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area;
        if (u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9) dark.add(`${x},${y}`);
      }
    }
  }
  return dark;
}

/** How many triangles of a model are drawn for its shadow. The renderer makes these two calls round the drawing. */
export function sentForShadow(geometry: THREE.BufferGeometry): number {
  const any = {} as never;
  CHEAP_SHADOW.onBeforeShadow(any, any, any, any, geometry, any, any);
  const { start, count } = geometry.drawRange;
  CHEAP_SHADOW.onAfterShadow(any, any, any, any, geometry, any, any);
  return Math.min(count, (geometry.index ? geometry.index.count : geometry.attributes.position.count) - start) / 3;
}

/** How much two shadows are alike: 1 where they are the same, 0 where they share nothing. */
export function alike(one: Set<string>, other: Set<string>): number {
  const both = [...one].filter((square) => other.has(square)).length;
  return both / (one.size + other.size - both);
}

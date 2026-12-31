/** What the strokes on a model look like in numbers, for the tests of "Painted surfaces". */
import * as THREE from "three";
import { finish } from "@/components/canvas/lib/background";
import type { Vec3 } from "@/components/canvas/lib/geometry";
import { PICTURES, pictureOf, type PictureName } from "@/components/canvas/upgrades/strokePictures";
import { laidOn, readStroke } from "@/components/canvas/upgrades/strokesOn";

/** A corner as its strokes see it: where it is, and what is read there. */
export interface Seen {
  p: THREE.Vector3;
  n: THREE.Vector3;
  picture: PictureName;
  firm: number;
  own: number;
  /** Across and along, in metres of the picture. */
  across: number;
  along: number;
}

/** Lays the strokes on a model, and tells what each corner of it has got. */
export function strokes(geometry: THREE.BufferGeometry, scale: Vec3 = [1, 1, 1]): Seen[] {
  finish(laidOn(geometry, scale));
  const { position, normal } = geometry.attributes;
  return Array.from({ length: position.count }, (_, i) => {
    const { layer, across, along, firm, own } = readStroke(geometry, i);
    const { wide, long } = pictureOf(PICTURES[layer]);
    return { p: new THREE.Vector3().fromBufferAttribute(position, i).multiply(new THREE.Vector3(...scale)), n: new THREE.Vector3().fromBufferAttribute(normal, i), picture: PICTURES[layer], firm, own, across: across * wide, along: along * long };
  });
}

/** For every facet, by the first of its corners, the most and the least a stretch on it is drawn out on its picture: 1 is true to size. */
export function drawnOut(geometry: THREE.BufferGeometry, seen: readonly Seen[]): { corner: number; least: number; most: number; area: number }[] {
  const { index } = geometry;
  const count = index ? index.count : seen.length;
  const all = [];
  for (let i = 0; i < count; i += 3) {
    const corners = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    const [a, b, c] = corners.map((corner) => seen[corner]);
    const [ab, ac] = [b.p.clone().sub(a.p), c.p.clone().sub(a.p)];
    const area = ab.clone().cross(ac).length() / 2;
    if (area < 1e-6) continue;
    const long = ab.length();
    const cx = ac.dot(ab) / long;
    const cy = Math.sqrt(ac.lengthSq() - cx * cx);
    const [u1, v1, u2, v2] = [b.across - a.across, b.along - a.along, c.across - a.across, c.along - a.along];
    const [xx, yx, xy, yy] = [u1 / long, v1 / long, (u2 - (u1 / long) * cx) / cy, (v2 - (v1 / long) * cx) / cy];
    const [p, q] = [Math.hypot((xx + yy) / 2, (yx - xy) / 2), Math.hypot((xx - yy) / 2, (yx + xy) / 2)];
    all.push({ corner: corners[0], least: Math.abs(p - q), most: p + q, area });
  }
  return all;
}

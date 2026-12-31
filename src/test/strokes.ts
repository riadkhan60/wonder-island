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

/** Its facets, each as its three corners with two of its sides; those squeezed into a line are left out. */
function facetsOf({ index }: THREE.BufferGeometry, seen: readonly Seen[]) {
  const all = [];
  for (let i = 0; i < (index ? index.count : seen.length); i += 3) {
    const corners = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    const [a, b, c] = corners.map((corner) => seen[corner]);
    const [ab, ac] = [b.p.clone().sub(a.p), c.p.clone().sub(a.p)];
    const area = ab.clone().cross(ac).length() / 2;
    if (area >= 1e-6) all.push({ corner: corners[0], ab, ac, area, across: [b.across - a.across, c.across - a.across], along: [b.along - a.along, c.along - a.along] });
  }
  return all;
}

/** For every facet, by the first of its corners, the most and the least a stretch on it is drawn out on its picture: 1 is true to size. */
export function drawnOut(geometry: THREE.BufferGeometry, seen: readonly Seen[]): { corner: number; least: number; most: number; area: number }[] {
  return facetsOf(geometry, seen).map(({ corner, ab, ac, area, across: [u1, u2], along: [v1, v2] }) => {
    const long = ab.length();
    const cx = ac.dot(ab) / long;
    const cy = Math.sqrt(ac.lengthSq() - cx * cx);
    const [xx, yx, xy, yy] = [u1 / long, v1 / long, (u2 - (u1 / long) * cx) / cy, (v2 - (v1 / long) * cx) / cy];
    const [p, q] = [Math.hypot((xx + yy) / 2, (yx - xy) / 2), Math.hypot((xx - yy) / 2, (yx + xy) / 2)];
    return { corner, least: Math.abs(p - q), most: p + q, area };
  });
}

/** For every facet the way its strokes run over it. */
export function running(geometry: THREE.BufferGeometry, seen: readonly Seen[]): { corner: number; way: THREE.Vector3; area: number }[] {
  return facetsOf(geometry, seen).map(({ corner, ab, ac, area, across: [u1, u2] }) => ({ corner, way: ab.clone().multiplyScalar(u2).addScaledVector(ac, -u1).normalize(), area }));
}

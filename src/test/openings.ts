/**
 * Whether a model is whole, for tests: a face is drawn from its front only,
 * so wherever the back of one is the nearest thing in sight, one looks right
 * into the model and through it.
 */
import * as THREE from "three";
import { viewAngle } from "@/game/config/player";
import type { ShotRuntime } from "@/game/state/runtime";
import type { Point3 } from "@/game/world/types";

/** How near a camera draws, and how much nearer than any front a back has to be: at an edge the two meet. */
const NEAR = 0.2;
const TOUCH = 0.002;
type Seen = readonly [x: number, y: number, far: number];

/** Draws a model as a camera sees it, `wide` dots across and as high as the screen is, and gives the places where its nearest face shows its back. */
export function openings(geometry: THREE.BufferGeometry, shot: ShotRuntime, aspect: number, wide = 320): Point3[] {
  const { array } = (geometry.index ? geometry.toNonIndexed() : geometry).attributes.position;
  const eye = new THREE.Vector3(shot.x, shot.y, shot.z);
  const ahead = new THREE.Vector3(shot.lookX, shot.lookY, shot.lookZ).sub(eye).normalize();
  const right = ahead.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
  const up = right.clone().cross(ahead);
  const tall = Math.tan((viewAngle(aspect) * Math.PI) / 360);
  const high = Math.round(wide / aspect);
  /** For every dot: one divided by how far the nearest front is, and the nearest back. */
  const [fronts, backs] = [new Float64Array(wide * high), new Float64Array(wide * high)];
  const point = new THREE.Vector3();

  const from = (i: number): Seen => {
    point.fromArray(array, i).sub(eye);
    return [point.dot(right), point.dot(up), point.dot(ahead)];
  };
  /** What is left of a face in front of the camera, on the screen. */
  const onScreen = (corners: readonly Seen[]): Seen[] =>
    corners
      .flatMap((p, k): Seen[] => {
        const q = corners[(k + 1) % corners.length];
        const kept = p[2] >= NEAR ? [p] : [];
        if (p[2] >= NEAR === q[2] >= NEAR) return kept;
        const share = (NEAR - p[2]) / (q[2] - p[2]);
        return [...kept, [p[0] + (q[0] - p[0]) * share, p[1] + (q[1] - p[1]) * share, NEAR]];
      })
      .map(([x, y, far]) => [((x / (far * tall * aspect) + 1) / 2) * wide, ((y / (far * tall) + 1) / 2) * high, 1 / far]);

  const fill = ([ax, ay, an]: Seen, [bx, by, bn]: Seen, [cx, cy, cn]: Seen): void => {
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) return;
    const nearness = area > 0 ? fronts : backs;
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)); y < Math.min(high, Math.max(ay, by, cy) + 0.5); y++) {
      for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)); x < Math.min(wide, Math.max(ax, bx, cx) + 0.5); x++) {
        const [px, py] = [x + 0.5 - ax, y + 0.5 - ay];
        const u = (px * (cy - ay) - (cx - ax) * py) / area;
        const v = ((bx - ax) * py - px * (by - ay)) / area;
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        nearness[y * wide + x] = Math.max(nearness[y * wide + x], an + u * (bn - an) + v * (cn - an));
      }
    }
  };
  for (let i = 0; i < array.length; i += 9) {
    const corners = onScreen([from(i), from(i + 3), from(i + 6)]);
    for (let k = 2; k < corners.length; k++) fill(corners[0], corners[k - 1], corners[k]);
  }

  const found: Point3[] = [];
  backs.forEach((back, i) => {
    const far = 1 / back;
    if (far + TOUCH >= 1 / fronts[i]) return;
    const [x, y] = [(((i % wide) + 0.5) / wide) * 2 - 1, ((Math.floor(i / wide) + 0.5) / high) * 2 - 1];
    point.copy(eye).addScaledVector(ahead, far).addScaledVector(right, x * far * tall * aspect).addScaledVector(up, y * far * tall);
    found.push({ x: point.x, y: point.y, z: point.z });
  });
  return found;
}

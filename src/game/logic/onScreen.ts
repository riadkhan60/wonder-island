/**
 * Where something in the world stands in the picture a camera gives of it,
 * worked out from the shot alone: for what is laid over the picture on the
 * page and has to follow something in it.
 */
import { viewAngle } from "@/game/config/player";
import type { ShotRuntime } from "@/game/state/runtime";
import type { Point3 } from "@/game/world/types";

/** From -1 to 1 across the picture from left to right, and up it; and how far it is from the camera, straight ahead. Behind the camera `far` is less than nothing, and the other two mean nothing. */
export function onScreen(point: Point3, shot: Readonly<ShotRuntime>, aspect: number): { x: number; y: number; far: number } {
  const [dx, dy, dz] = [shot.lookX - shot.x, shot.lookY - shot.y, shot.lookZ - shot.z];
  const flat = Math.hypot(dx, dz);
  const long = Math.hypot(flat, dy);
  const [px, py, pz] = [point.x - shot.x, point.y - shot.y, point.z - shot.z];
  const far = (px * dx + py * dy + pz * dz) / long;
  const right = (px * -dz + pz * dx) / flat;
  const up = (py * flat - (dy * (px * dx + pz * dz)) / flat) / long;
  const tall = Math.tan((viewAngle(aspect) * Math.PI) / 360);
  return { x: right / (far * tall * aspect), y: up / (far * tall), far };
}

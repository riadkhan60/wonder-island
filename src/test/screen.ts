/** Where things are on the screen of a player, for tests of what a camera shows. */
import { viewAngle } from "@/game/config/player";
import type { ShotRuntime } from "@/game/state/runtime";
import type { Point3 } from "@/game/world/types";

/** The screens a game is looked at on: a wide one, two phones on their side, two phones and a tablet held upright. */
export const SCREENS = [[1280, 720], [844, 390], [640, 360], [360, 640], [390, 664], [768, 1024]] as const;

/** Where a point is on the screen: from -1 to 1 across it, and up it; and how far it is from the camera, straight ahead. */
export function seen(point: Point3, shot: ShotRuntime, aspect: number): { x: number; y: number; far: number } {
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

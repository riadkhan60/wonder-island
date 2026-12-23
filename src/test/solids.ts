/** For tests that walk round what stops Milo: whether a point is inside a solid, or nearer to it than `room`, seen from above. */
import type { Solid } from "@/components/canvas/lib/solids";

export function hits(solid: Solid, x: number, z: number, room: number): boolean {
  const dx = x - solid.x;
  const dz = z - solid.z;
  if (solid.shape === "drum") return Math.hypot(dx, dz) < solid.radius + room;
  const across = dx * Math.cos(solid.yaw) - dz * Math.sin(solid.yaw);
  const out = dx * Math.sin(solid.yaw) + dz * Math.cos(solid.yaw);
  return Math.hypot(Math.max(0, Math.abs(across) - solid.halfWide), Math.max(0, Math.abs(out) - solid.halfDeep)) <= room;
}

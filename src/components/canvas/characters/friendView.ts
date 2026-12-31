/** How each friend is drawn in this picture, for whatever lies under them: which way they are turned by now, and how far up a hop has them. */
import type { NpcId } from "@/game/world/types";

export const friendView = new Map<NpcId, { yaw: number; up: number }>();

/** Says how a friend is drawn from now on. */
export function showFriend(id: NpcId, yaw: number, up: number): void {
  let drawn = friendView.get(id);
  if (!drawn) friendView.set(id, (drawn = { yaw, up }));
  drawn.yaw = yaw;
  drawn.up = up;
}

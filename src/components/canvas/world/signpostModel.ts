/** The signpost beside Milo's home, built at the origin: a post with a star on top and an arrow for every friend of the island. */
import type * as THREE from "three";
import type { World } from "@/game/world/types";
import { at, ball, cylinder, merge, paintGradient, part, softBox } from "../lib/geometry";
import { FRIEND_SIGNS, MILO, WOOD } from "../lib/palette";

/** Up to this many arrows hang at their full size, a good way apart; an island with more of them has a taller post. */
const ROOMY = 5;
/** How far over the ground the lowest of many arrows hangs: over the grass and the flowers. */
const LOWEST = 0.62;

/** How the arrows of a post hang: how high the first of them is, how far each is below the one before, and how high a board is. */
export function arrowsOf(friends: number): { top: number; step: number; high: number } {
  if (friends <= ROOMY) return { top: 1.9, step: 0.36, high: 0.26 };
  const step = 0.3;
  return { top: LOWEST + step * (friends - 1), step, high: 0.22 };
}

/** One arrow per friend, in that friend's colour, pointing the way to them. */
export function buildSignpost(world: Pick<World, "ground" | "npcs" | "signpost">): THREE.BufferGeometry {
  const snowy = world.ground === "snow";
  const { top, step, high } = arrowsOf(world.npcs.length);
  const tall = top + 0.3;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(at(cylinder(0.08, 0.11, tall + 0.1, 7), { p: [0, tall / 2 - 0.05, 0] }), WOOD.trunkDark, WOOD.trunk),
    part(ball(0.14, 1), MILO.star, { p: [0, tall + 0.05, 0] }),
  ];
  // In the snow the post wears a white cap and stands in a little drift.
  if (snowy) {
    parts.push(part(ball(0.2, 1), "#ffffff", { p: [0, tall + 0.16, 0], s: [1, 0.55, 1] }));
    parts.push(part(ball(0.42, 1), "#ffffff", { p: [0, 0.02, 0], s: [1, 0.4, 1] }));
  }
  world.npcs.forEach((npc, i) => {
    const yaw = Math.atan2(npc.x - world.signpost.x, npc.z - world.signpost.z);
    const color = FRIEND_SIGNS[npc.id];
    // The head of an arrow is as much higher than its board on a small arrow as on a big one.
    const head = high * 0.92;
    const pieces = [
      part(softBox(0.1, high, 0.9, 0.04, 1), color, { p: [0, 0, 0.42] }),
      // Arrow head: a flat triangle whose tip points along the board.
      part(at(cylinder(head, head, 0.1, 3), { r: [0, 0, Math.PI / 2] }), color, { p: [0, 0, 0.98] }),
    ];
    if (snowy) pieces.push(part(softBox(0.14, 0.07, 0.8, 0.03, 1), "#ffffff", { p: [0, high / 2 + 0.02, 0.42] }));
    parts.push(at(merge(pieces), { p: [0, top - i * step, 0], r: [0, yaw, 0] }));
  });
  return merge(parts);
}

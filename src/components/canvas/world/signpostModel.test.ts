import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { bounds, corners, paintedIn, triangles } from "@/test/models";
import { FRIEND_SIGNS } from "../lib/palette";
import { arrowsOf, buildSignpost } from "./signpostModel";

describe("the signpost beside Milo's home", () => {
  const posts = WORLD_IDS.map((id) => [id, getWorld(id)] as const).filter(([, world]) => world.npcs.length > 0);

  it.each(posts)("has an arrow for every friend of %s, over the grass, in their colour, pointing their way", (_, world) => {
    const post = buildSignpost(world);
    const { high } = arrowsOf(world.npcs.length);
    let above = Infinity;
    for (const npc of world.npcs) {
      const arrow = paintedIn(post, FRIEND_SIGNS[npc.id]);
      expect(arrow.length, npc.id).toBeGreaterThan(0);
      const box = bounds(arrow);
      // Clear of the grass and of the flowers in it.
      expect(box.min.y, npc.id).toBeGreaterThan(0.25);
      // Each hangs under the one before, and the boards leave each other a gap.
      const middle = (box.min.y + box.max.y) / 2;
      expect(middle + high / 2, npc.id).toBeLessThan(above - high / 2);
      above = middle;
      // Its tip points to where they stand.
      const way = new THREE.Vector2(npc.x - world.signpost.x, npc.z - world.signpost.z).normalize();
      const tip = Math.max(...arrow.map((p) => p.x * way.x + p.z * way.y));
      expect(tip, npc.id).toBeCloseTo(Math.max(...arrow.map((p) => Math.hypot(p.x, p.z))), 1);
      expect(tip).toBeGreaterThan(1);
    }
    // The star stays on top of it all, where a camera behind Milo still sees it.
    expect(bounds(corners(post)).max.y).toBeLessThan(3.1);
    expect(triangles(post)).toBeLessThan(1200);
  });
});

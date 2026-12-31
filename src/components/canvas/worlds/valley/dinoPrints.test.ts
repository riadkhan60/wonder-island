import { describe, expect, it } from "vitest";
import { NPCS } from "@/game/world/valley/layout";
import { SPAWN } from "@/game/world/valley/sites";
import { pathDistance } from "@/game/world/valley/terrain";
import { buildFootprints, footprints } from "./dinoPrints";

describe("the footprints on the trails of Dino Valley", () => {
  const prints = footprints();

  it("lead from Milo's house to every friend, and lie on the trails", () => {
    expect(Math.min(...prints.map((p) => Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z)))).toBeLessThan(16);
    for (const { id, x, z } of NPCS) expect(Math.min(...prints.map((p) => Math.hypot(p.x - x, p.z - z))), id).toBeLessThan(14);
    for (const print of prints) expect(pathDistance(print.x, print.z)).toBeLessThan(0.9);
  });

  it("point on along the trail: the next print lies ahead of the toes", () => {
    const next = prints.slice(1).map((to, i) => ({ from: prints[i], to })).filter(({ from, to }) => Math.hypot(to.x - from.x, to.z - from.z) < 2.2);
    expect(next.length).toBeGreaterThan(40);
    for (const { from, to } of next) expect((to.x - from.x) * Math.sin(from.yaw) + (to.z - from.z) * Math.cos(from.yaw)).toBeGreaterThan(0);
  });

  it("cost little", () => expect(buildFootprints().index!.count / 3).toBeLessThan(5000));
});

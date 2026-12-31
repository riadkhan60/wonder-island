import { describe, expect, it } from "vitest";
import { bridgeLocal } from "@/game/world/props";
import { BRIDGES, NPCS } from "@/game/world/valley/layout";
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

  it("are a left foot and a right foot by turns, as of somebody who has walked there", () => {
    /** How far the next print is to the right of this one. */
    const steps = prints.slice(1).map((to, i) => ({ from: prints[i], to })).filter(({ from, to }) => Math.hypot(to.x - from.x, to.z - from.z) < 2.2 && from.yaw === to.yaw);
    expect(steps.length).toBeGreaterThan(30);
    for (const { from, to } of steps) expect(Math.abs((to.x - from.x) * -Math.cos(from.yaw) + (to.z - from.z) * Math.sin(from.yaw))).toBeGreaterThan(0.5);
  });

  it("end before a bridge and go on behind it: none is under its boards", () => {
    for (const bridge of BRIDGES)
      for (const { x, z } of prints) {
        const { s, w } = bridgeLocal(bridge, x, z);
        expect(Math.abs(s) < bridge.length / 2 + 0.4 && Math.abs(w) < bridge.width / 2 + 0.4, `${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false);
      }
  });

  it("cost little", () => expect(buildFootprints().index!.count / 3).toBeLessThan(5000));
});

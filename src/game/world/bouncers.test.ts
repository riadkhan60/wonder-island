import { describe, expect, it } from "vitest";
import { springyThings } from "./bouncers";
import { getWorld } from "./worlds";

describe("what there is to bounce on", () => {
  const fair = getWorld("funfair");
  const [first, , third] = fair.job.spots;

  it("is what was always there, in every world whose helping job makes nothing springy", () => {
    for (const id of ["forest", "harbour", "garden"] as const) {
      const world = getWorld(id);
      expect(springyThings(world, world.job.spots.map((s) => s.id))).toBe(world.bouncers);
    }
  });

  it("is only the jumping cloth at the fair while every soft animal lies flat", () => {
    expect(springyThings(fair, []).map((b) => b.id)).toEqual(["funfair-cloth"]);
  });

  it("is every soft animal Milo has pumped up too, where it lies, and none that he has not", () => {
    const now = springyThings(fair, [third.id, first.id]);
    expect(now.map((b) => b.id)).toEqual(["funfair-cloth", first.id, third.id]);
    for (const b of now.slice(1)) {
      const spot = fair.job.spots.find((s) => s.id === b.id)!;
      expect([b.x, b.y, b.z]).toEqual([spot.x, spot.y, spot.z]);
      expect(b).toMatchObject(fair.job.bounce!);
    }
  });

  it("gives the same list back on every frame until something changes", () => {
    const done = [first.id];
    const list = springyThings(fair, done);
    expect(springyThings(fair, done)).toBe(list);
    expect(springyThings(fair, [first.id, third.id])).not.toBe(list);
    expect(springyThings(getWorld("harbour"), [])).toBe(getWorld("harbour").bouncers);
    expect(springyThings(fair, done)).toHaveLength(2);
  });
});

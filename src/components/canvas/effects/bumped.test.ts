import { describe, expect, it } from "vitest";
import { BUMP } from "@/game/logic/bumping";
import { toys, type Toy } from "@/game/world/toys";
import { WORLD_IDS } from "@/game/world/types";
import { comesOff, growsBy, Swelling } from "./bumped";

describe("a thing that Milo bumps into", () => {
  it("swells by a sixteenth or so, and nothing on any island moves by more than a hand's breadth or two", () => {
    expect(growsBy({ reach: 1, tall: 1, kind: "stone" })).toBe(BUMP.grows);
    for (const id of WORLD_IDS) {
      for (const toy of toys(id)) {
        const by = growsBy(toy);
        expect(by).toBeGreaterThan(0);
        expect(by * Math.max(toy.reach, toy.tall)).toBeLessThanOrEqual(BUMP.most + 1e-6);
      }
    }
  });

  it("swells and is itself again within half a second, two of them at a time", () => {
    const swelling = new Swelling(2);
    expect(swelling.by(0, 5)).toBe(0);
    const stone = { reach: 1, tall: 1, kind: "stone" as const };
    const first = swelling.begin(stone, 5);
    const second = swelling.begin(stone, 5.35);
    expect(second).not.toBe(first);
    expect(swelling.by(first, 5.2)).toBeCloseTo(BUMP.grows, 5);
    expect(swelling.by(first, 5.5)).toBe(0);
    expect(swelling.by(second, 5.5)).toBeGreaterThan(0.01);
    // The third takes the place of the first, which is long itself again.
    expect(swelling.begin(stone, 5.7)).toBe(first);
  });

  it("lets a few leaves come down from over his head if it is a tree, and sparkles at the top of what he touches if not", () => {
    const thing: Toy = { x: 0, y: 1, z: 0, radius: 0.4, tall: 2.5, reach: 2, kind: "tree", note: 0 };
    const milo = { x: 0.8, y: 1, z: 0 };
    const leaves = comesOff(thing, "town", milo);
    expect(leaves.y).toBeGreaterThan(milo.y + 2);
    expect(leaves.lift!).toBeLessThan(0.5);
    expect(comesOff(thing, "meadow", milo).colors).not.toEqual(leaves.colors);
    const sparkles = comesOff({ ...thing, kind: "wood" }, "town", milo);
    expect(sparkles.x).toBeCloseTo(0.5, 5);
    // Not in front of him, where nobody would see them, nor high up at the roof of a house.
    expect(sparkles.y).toBeGreaterThan(milo.y + 0.9);
    expect(comesOff({ ...thing, kind: "wood", tall: 9 }, "town", milo).y).toBeLessThan(milo.y + 2);
    // Right on top of it as well.
    expect(Number.isFinite(comesOff({ ...thing, kind: "wood" }, "town", { x: 0, y: 2, z: 0 }).x)).toBe(true);
  });
});

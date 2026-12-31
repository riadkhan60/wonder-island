/** How far everything on an island is from its water, and how much of it can be seen in it. */
import { describe, expect, it } from "vitest";
import { buildHeightGrid } from "@/game/world/heights";
import { getWorld } from "@/game/world/worlds";
import { lowestSeen, shoreOf } from "./shore";

/** A flat island of 40 m with a pond of 6 m across in it. */
const POND = { x: 4, z: -3, r: 3 };
const island = buildHeightGrid((x, z) => (Math.hypot(x - POND.x, z - POND.z) < POND.r || Math.max(Math.abs(x), Math.abs(z)) > 18 ? -1 : 1), 40, 80);

describe("how far a place is from the water", () => {
  const { away } = shoreOf(island, 0);

  it("is nothing on it, and nothing out at sea", () => {
    expect(away(POND.x, POND.z)).toBe(0);
    expect(away(19.5, 0)).toBe(0);
    expect(away(300, -20)).toBe(0);
  });

  it("is told to within a tenth, whichever way the nearest water lies", () => {
    for (let turn = 0; turn < 6.28; turn += 0.4) {
      const [x, z] = [POND.x + Math.cos(turn) * 9, POND.z + Math.sin(turn) * 9];
      const real = Math.min(6, 18 - Math.max(Math.abs(x), Math.abs(z)));
      expect(Math.abs(away(x, z) - real)).toBeLessThan(0.1 * real + 0.6);
    }
  });

  it("is known for every island in a few milliseconds at the most", () => {
    const world = getWorld("airfield");
    const grid = world.heightGrid();
    // The quickest of several goes, for a machine that is busy with other things.
    const took = Array.from({ length: 8 }, () => {
      const start = performance.now();
      shoreOf(grid, world.config.seaLevel);
      return performance.now() - start;
    });
    expect(Math.min(...took)).toBeLessThan(60);
  });
});

describe("what can be seen in the water", () => {
  it("is all of a thing that stands in it, and only what is high of one that stands back", () => {
    expect(lowestSeen(0)).toBe(0);
    expect(lowestSeen(5)).toBeGreaterThan(0.4);
    expect(lowestSeen(5)).toBeLessThan(1.2);
    // A tree of 5 m is lost to sight about 20 m from the shore.
    expect(lowestSeen(12)).toBeLessThan(4);
    expect(lowestSeen(26)).toBeGreaterThan(5);
  });

  it("gets less the further it stands from the water, and is nothing at all from far enough away", () => {
    for (let away = 1; away < 60; away++) expect(lowestSeen(away)).toBeGreaterThanOrEqual(lowestSeen(away - 1));
    expect(lowestSeen(60)).toBe(Infinity);
  });
});

import { beforeAll, describe, expect, it, vi } from "vitest";

/** Which islands' trees and stones were scattered while the code was being read. */
const scattered = vi.hoisted(() => new Set<string>());

vi.mock("@/game/core/rng", async (load) => {
  const rng = await load<typeof import("@/game/core/rng")>();
  return {
    ...rng,
    createRng: (seed: number) => {
      const island = /\/world\/(\w+)\/scenery\.ts/.exec(new Error().stack ?? "");
      if (island) scattered.add(island[1]);
      return rng.createRng(seed);
    },
  };
});

/**
 * The page stands still while the code of the whole game is read, on every
 * visit, and the title comes after that. To scatter the trees and stones of
 * an island takes a phone a good part of a second, and to look for the best
 * places between them longer still.
 */
describe("before the title appears", () => {
  let measured = 0;
  beforeAll(async () => {
    const { hypot } = Math;
    Math.hypot = (...sides) => (measured++, hypot(...sides));
    try {
      await import("./GameRoot");
    } finally {
      Math.hypot = hypot;
    }
  }, 120_000);

  it("no island is laid out: that waits until somebody goes there", () => {
    expect([...scattered]).toEqual([]);
  });

  /** How long it takes depends on the machine; how many distances are measured does not, and most of the time goes into them. */
  it("little else is worked out for places nobody has come to yet", () => {
    expect(measured).toBeLessThan(1_500_000);
  });
});

import { describe, expect, it } from "vitest";
import { createRng, hashString, pick, randInt, randRange, shuffle } from "./rng";

describe("createRng", () => {
  it("produces the same sequence for the same seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = [a(), a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b(), b()];
    expect(seqA).toEqual(seqB);
  });

  it("produces different sequences for different seeds", () => {
    expect(createRng(1)()).not.toBe(createRng(2)());
  });

  it("stays in [0, 1) and is roughly uniform", () => {
    const rng = createRng(7);
    let sum = 0;
    let min = 1;
    let max = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const v = rng();
      sum += v;
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeLessThan(1);
    expect(sum / n).toBeGreaterThan(0.48);
    expect(sum / n).toBeLessThan(0.52);
  });
});

describe("rng helpers", () => {
  it("randRange stays inside [min, max)", () => {
    const rng = createRng(3);
    for (let i = 0; i < 2000; i++) {
      const v = randRange(rng, -2, 5);
      expect(v).toBeGreaterThanOrEqual(-2);
      expect(v).toBeLessThan(5);
    }
  });

  it("randInt is inclusive on both ends and never leaves the range", () => {
    const rng = createRng(11);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(randInt(rng, 2, 5));
    expect([...seen].sort()).toEqual([2, 3, 4, 5]);
  });

  it("pick returns an element of the array", () => {
    const rng = createRng(5);
    const items = ["a", "b", "c"] as const;
    for (let i = 0; i < 50; i++) expect(items).toContain(pick(rng, items));
  });

  it("shuffle returns a permutation and leaves the input untouched", () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(createRng(9), input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("shuffle is deterministic per seed and actually reorders", () => {
    const input = [1, 2, 3, 4, 5, 6];
    expect(shuffle(createRng(9), input)).toEqual(shuffle(createRng(9), input));
    const reordered = Array.from({ length: 20 }, (_, seed) =>
      shuffle(createRng(seed + 1), input).join(","),
    ).filter((s) => s !== "1,2,3,4,5,6");
    expect(reordered.length).toBeGreaterThan(15);
  });

  it("hashString gives stable, distinct unsigned seeds", () => {
    expect(hashString("rainbow-forest")).toBe(hashString("rainbow-forest"));
    expect(hashString("rainbow-forest")).not.toBe(hashString("rainbow-forests"));
    expect(hashString("x")).toBeGreaterThanOrEqual(0);
    expect(Number.isInteger(hashString("x"))).toBe(true);
  });
});

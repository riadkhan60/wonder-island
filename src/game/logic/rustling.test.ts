import { describe, expect, it } from "vitest";
import { newRustling, rustles } from "./rustling";

const BUSHES = [
  { x: 0, z: 0, reach: 1 },
  { x: 3, z: 0, reach: 1 },
];

/** When it rustles as he goes along x from -3, at `speed` metres a second, for `seconds`. */
function walk(speed: number, seconds: number, where: (x: number) => number = (x) => x): number[] {
  const state = newRustling();
  const heard: number[] = [];
  for (let k = 0; k < seconds * 60; k++) if (rustles(state, BUSHES, where(-3 + (k / 60) * speed), 0, speed, k / 60)) heard.push(k / 60);
  return heard;
}

describe("a rustle in the bushes", () => {
  it("is heard as Milo runs into one, and in the next one again", () => {
    const heard = walk(3, 3);
    expect(heard).toHaveLength(2);
    // Two metres and a bit on, once he is in among the leaves.
    expect(heard[0]).toBeGreaterThan(0.66);
    expect(heard[0]).toBeLessThan(0.85);
  });

  it("is never heard more often than once a second, however fast he goes in and out", () => {
    const heard = walk(6, 12, (x) => Math.sin(x * 4) * 2);
    expect(heard.length).toBeGreaterThan(6);
    for (let i = 1; i < heard.length; i++) expect(heard[i] - heard[i - 1]).toBeGreaterThan(0.99);
  });

  it("goes on now and then while he runs about in one, and is over when he stands still or is out of it", () => {
    expect(walk(3, 10, () => 0.2).length).toBeGreaterThan(4);
    expect(walk(3, 10, () => 0.2).length).toBeLessThan(8);
    expect(walk(0.2, 10, () => 0.2)).toEqual([]);
    expect(walk(3, 10, () => 1.5)).toEqual([]);
  });
});

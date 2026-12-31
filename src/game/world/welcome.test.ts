import { describe, expect, it } from "vitest";
import * as airfield from "./airfield/scenery";
import { SPAWN as RUNWAY_SIDE } from "./airfield/sites";
import { pathDistance as fromRunwayPaths } from "./airfield/terrain";
import * as funfair from "./funfair/scenery";
import { SPAWN as FAIR_GATE } from "./funfair/sites";
import { pathDistance as fromFairPaths } from "./funfair/terrain";

describe("the flowers where Milo lands", () => {
  it.each([
    ["Skylark Airfield", airfield, RUNWAY_SIDE, fromRunwayPaths],
    ["Lantern Fair", funfair, FAIR_GATE, fromFairPaths],
  ] as const)("stand on both sides of the way at %s, near enough to be in the first picture, and none on it", (_, { getScenery }, spawn, pathDistance) => {
    const { flowers } = getScenery();
    // Ahead of him is north: the way he looks when he lands.
    const near = flowers.filter(({ x, z }) => Math.abs(x - spawn.x) < 7 && spawn.z - z > -6 && spawn.z - z < 14);
    expect(near.filter(({ x }) => x < spawn.x).length).toBeGreaterThan(9);
    expect(near.filter(({ x }) => x > spawn.x).length).toBeGreaterThan(9);
    expect(new Set(near.map(({ tint }) => tint)).size).toBeGreaterThan(2);
    for (const { x, z } of near) expect(pathDistance(x, z)).toBeGreaterThan(1.2);
    // First in the list, so that they are there on Low too.
    expect(near).toContain(flowers[0]);
  });
});

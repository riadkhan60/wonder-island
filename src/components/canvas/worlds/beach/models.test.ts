import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { getScenery, SHELL_KINDS } from "@/game/world/beach/scenery";
import { ROCK_POOLS } from "@/game/world/beach/layout";
import { sandShellGeometry } from "../../lib/shells";
import { buildBentPalm, buildFanPalm, buildRock, buildRockPool, buildSailboat, buildTallPalm, buildTuft } from "./models";

const triangles = (geometry: THREE.BufferGeometry) =>
  (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

describe("how much there is to draw in Seashell Bay", () => {
  it("keeps a palm under 760 triangles: dozens of them stand on the island, and each is drawn again for its shadow", () => {
    expect(triangles(buildTallPalm())).toBeLessThanOrEqual(760);
    expect(triangles(buildBentPalm())).toBeLessThanOrEqual(760);
    expect(triangles(buildFanPalm())).toBeLessThanOrEqual(760);
  });

  it("draws everything that is scattered over the island in under 100,000 triangles", () => {
    const scenery = getScenery();
    const palms = { tall: triangles(buildTallPalm()), bent: triangles(buildBentPalm()), fan: triangles(buildFanPalm()) };
    let total = 0;
    for (const palm of scenery.palms) total += palms[palm.kind];
    for (const kind of SHELL_KINDS) {
      total += triangles(sandShellGeometry(kind)) * scenery.shells.filter((shell) => shell.kind === kind).length;
    }
    total += triangles(buildRock()) * scenery.rocks.length;
    total += triangles(buildTuft()) * scenery.tufts.length;
    total += triangles(buildSailboat()) * scenery.boats.length;
    expect(total).toBeLessThan(100_000);
  });

  it("keeps a rock pool, with the shells in it, under 2,000 triangles", () => {
    expect(ROCK_POOLS.length).toBeGreaterThan(0);
    for (const pool of ROCK_POOLS) expect(triangles(buildRockPool(pool))).toBeLessThan(2000);
  });
});

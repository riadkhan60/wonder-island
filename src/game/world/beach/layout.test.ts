import { describe, expect, it } from "vitest";
import { bridgeDeckHeight } from "../props";
import { WORLD } from "./config";
import {
  BEACH_BALLS,
  buildClearZones,
  CASTLE_STEPS,
  HATCHLINGS,
  LIGHTHOUSE,
  NPCS,
  PARASOLS,
  PIER,
  ROCK_POOLS,
  ROWBOAT,
  STARS,
  supportHeight,
} from "./layout";
import { HILLS, STATIONS } from "./sites";
import { lagoonEdgeDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** A point `s` units along the pier from its middle. */
function onPier(s: number): { x: number; z: number } {
  return { x: PIER.x + PIER.dirX * s, z: PIER.z + PIER.dirZ * s };
}

describe("the pier", () => {
  const shore = onPier(-PIER.length / 2);
  const end = onPier(PIER.length / 2);

  it("starts on the dry beach and ends out over the lagoon", () => {
    expect(terrainHeight(shore.x, shore.z)).toBeGreaterThan(0.6);
    expect(terrainHeight(end.x, end.z)).toBeLessThan(-0.2);
    expect(lagoonEdgeDistance(end.x, end.z)).toBeLessThan(-2);
  });

  it("meets the sand at its shore end, so Milo walks on without a step", () => {
    expect(Math.abs(bridgeDeckHeight(PIER, -PIER.length / 2) - terrainHeight(shore.x, shore.z))).toBeLessThan(0.25);
  });

  it("is level, and well clear of the water", () => {
    for (let s = -PIER.length / 2; s <= PIER.length / 2; s += 0.5) {
      expect(bridgeDeckHeight(PIER, s)).toBeCloseTo(bridgeDeckHeight(PIER, 0), 5);
    }
    expect(bridgeDeckHeight(PIER, 0)).toBeGreaterThan(WORLD.seaLevel + 0.6);
  });

  it("stands over water shallow enough to wade in, so Milo may walk to its very end", () => {
    for (let s = -PIER.length / 2; s <= PIER.length / 2; s += 0.25) {
      for (const w of [-PIER.width / 2, 0, PIER.width / 2]) {
        const x = PIER.x + PIER.dirX * s + PIER.dirZ * w;
        const z = PIER.z + PIER.dirZ * s - PIER.dirX * w;
        expect(terrainHeight(x, z), `s=${s} w=${w}`).toBeGreaterThan(WORLD.deepWaterLimit);
      }
    }
  });

  it("holds a star near its far end, above the deck", () => {
    const star = STARS.find((s) => s.id === "beach-star-pier")!;
    const along = (star.x - PIER.x) * PIER.dirX + (star.z - PIER.z) * PIER.dirZ;
    expect(along).toBeGreaterThan(PIER.length / 2 - 2.5);
    expect(along).toBeLessThan(PIER.length / 2);
    expect(supportHeight(star.x, star.z)).toBeCloseTo(bridgeDeckHeight(PIER, along), 5);
  });
});

describe("landmarks", () => {
  it("stands the lighthouse on top of its hill, leaving room for the star beside it", () => {
    const hill = HILLS.find((h) => h.id === "lighthouse-hill")!;
    expect(Math.hypot(LIGHTHOUSE.x - hill.x, LIGHTHOUSE.z - hill.z)).toBeLessThan(hill.topRadius);
    expect(LIGHTHOUSE.y).toBeGreaterThan(4);
    const star = STARS.find((s) => s.id === "beach-star-lighthouse")!;
    expect(Math.hypot(star.x - LIGHTHOUSE.x, star.z - LIGHTHOUSE.z)).toBeGreaterThan(LIGHTHOUSE.radius + 1.6);
    expect(Math.hypot(star.x - hill.x, star.z - hill.z)).toBeLessThan(hill.topRadius + 0.5);
  });

  it("has the three beach friends, each standing in their own clearing", () => {
    expect(NPCS.map((n) => n.id).sort()).toEqual(["coral", "mango", "tilly"]);
    for (const npc of NPCS) {
      const station = STATIONS[npc.id as keyof typeof STATIONS];
      expect(Math.hypot(npc.x - station.x, npc.z - station.z), npc.id).toBeLessThan(station.inner);
    }
  });

  it("puts Tilly by the water her family swims in", () => {
    const tilly = NPCS.find((n) => n.id === "tilly")!;
    const edge = lagoonEdgeDistance(tilly.x, tilly.z);
    expect(edge).toBeGreaterThan(4);
    expect(edge).toBeLessThan(13);
  });

  it("keeps the hatchlings out of the water", () => {
    expect(HATCHLINGS.map((h) => h.name)).toEqual(["Bubble", "Pebble", "Ripple"]);
    for (const little of HATCHLINGS) expect(terrainHeight(little.x, little.z), little.id).toBeGreaterThan(0.8);
  });

  it("builds the sandcastle towers and the beach balls on dry sand, away from the lagoon", () => {
    for (const item of [...CASTLE_STEPS, ...BEACH_BALLS]) {
      expect(item.y, item.id).toBeGreaterThan(0.9);
      expect(lagoonEdgeDistance(item.x, item.z), item.id).toBeGreaterThan(6);
    }
  });
});

describe("the places Tilly sends Milo to", () => {
  const tilly = NPCS.find((n) => n.id === "tilly")!;
  const little = (id: string) => HATCHLINGS.find((h) => h.id === id)!;
  const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

  it("lets Bubble play by the sandcastles, south of Tilly", () => {
    const bubble = little("bubble");
    expect(Math.min(...CASTLE_STEPS.map((step) => apart(bubble, step)))).toBeLessThan(5);
    // South is +z.
    expect(bubble.z).toBeGreaterThan(tilly.z + 10);
  });

  it("pulls a little rowing boat up on dry, gentle sand past the lighthouse", () => {
    expect(terrainHeight(ROWBOAT.x, ROWBOAT.z)).toBeGreaterThan(0.9);
    expect(ROWBOAT.y).toBeCloseTo(terrainHeight(ROWBOAT.x, ROWBOAT.z), 5);
    expect(terrainSlopeDegrees(ROWBOAT.x, ROWBOAT.z)).toBeLessThan(8);
    // Further from Tilly than the lighthouse is, and not far beyond it.
    expect(apart(ROWBOAT, tilly)).toBeGreaterThan(apart(LIGHTHOUSE, tilly));
    expect(apart(ROWBOAT, LIGHTHOUSE)).toBeLessThan(14);
  });

  it("keeps Pebble right beside the boat, and never under it", () => {
    const pebble = little("pebble");
    expect(apart(pebble, ROWBOAT)).toBeLessThan(4);
    expect(apart(pebble, ROWBOAT)).toBeGreaterThan(ROWBOAT.length / 2 + 0.5);
  });

  it("puts Ripple in the shade of a parasol in the south-west", () => {
    const ripple = little("ripple");
    expect(Math.min(...PARASOLS.map((parasol) => apart(ripple, parasol)))).toBeLessThan(3);
    expect(ripple.x).toBeLessThan(tilly.x - 10);
    expect(ripple.z).toBeGreaterThan(tilly.z + 10);
  });
});

describe("the rock pools", () => {
  const star = STARS.find((s) => s.id === "beach-star-east-shore")!;

  it("lie on the east shore, around the star that hides there", () => {
    expect(ROCK_POOLS.length).toBeGreaterThanOrEqual(2);
    for (const pool of ROCK_POOLS) {
      expect(pool.x, pool.id).toBeGreaterThan(28);
      const away = Math.hypot(pool.x - star.x, pool.z - star.z);
      expect(away, pool.id).toBeLessThan(6.5);
      // The star hangs over open sand, not over a pool.
      expect(away, pool.id).toBeGreaterThan(pool.radius + 1);
    }
  });

  it("are puddles on dry, gentle sand, each with room of its own", () => {
    for (const pool of ROCK_POOLS) {
      expect(pool.y, pool.id).toBeCloseTo(terrainHeight(pool.x, pool.z), 5);
      expect(pool.y, pool.id).toBeGreaterThan(0.6);
      expect(terrainSlopeDegrees(pool.x, pool.z), pool.id).toBeLessThan(8);
    }
    for (let i = 0; i < ROCK_POOLS.length; i++) {
      for (let j = i + 1; j < ROCK_POOLS.length; j++) {
        const a = ROCK_POOLS[i];
        const b = ROCK_POOLS[j];
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.radius + b.radius + 0.4);
      }
    }
  });
});

describe("keep-clear zones", () => {
  const zones = buildClearZones();
  /** True when some zone covers the whole circle. */
  const covered = (x: number, z: number, radius: number) =>
    zones.some((zone) => Math.hypot(zone.x - x, zone.z - z) + radius <= zone.radius);

  it("keep palms and boulders off the rowing boat and out of the rock pools", () => {
    expect(covered(ROWBOAT.x, ROWBOAT.z, ROWBOAT.length / 2 + 0.5)).toBe(true);
    for (const pool of ROCK_POOLS) expect(covered(pool.x, pool.z, pool.radius + 0.5), pool.id).toBe(true);
  });
});

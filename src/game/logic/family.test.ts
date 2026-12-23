import { describe, expect, it } from "vitest";
import { CUB_BED } from "@/game/world/peaks/layout";
import { NEST } from "@/game/world/valley/layout";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { FLOAT_ABOVE, restingSpot, swimHeight, ridesAlong } from "./family";

/** Where every little one of a world ends up once its family is back together. */
function spotsOf(id: (typeof WORLD_IDS)[number]) {
  const world = getWorld(id);
  const grownUp = world.npc(world.mission.host);
  return { world, grownUp, spots: world.mission.littleOnes.map((_, i) => restingSpot(world.mission, grownUp, i)) };
}

describe("where the little ones settle once the family is back together", () => {
  it("gives every little one a place of its own, in every world", () => {
    for (const id of WORLD_IDS) {
      const { spots } = spotsOf(id);
      for (let a = 0; a < spots.length; a++) {
        for (let b = a + 1; b < spots.length; b++) {
          expect(Math.hypot(spots[a].x - spots[b].x, spots[a].z - spots[b].z), `${id}: ${a} and ${b}`).toBeGreaterThan(0.7);
        }
      }
    }
  });

  it("gathers them beside their grown-up, close but not underfoot, where there are no beds", () => {
    for (const id of ["forest", "snow", "beach", "meadow"] as const) {
      const { world, grownUp, spots } = spotsOf(id);
      expect(world.mission.beds, id).toBeUndefined();
      for (const spot of spots) {
        const away = Math.hypot(spot.x - grownUp.x, spot.z - grownUp.z);
        expect(away, id).toBeGreaterThan(0.9);
        expect(away, id).toBeLessThan(2);
      }
    }
  });

  it("stands the first three where they have always stood", () => {
    const { grownUp, spots } = spotsOf("forest");
    expect(spots[0]).toEqual({ x: grownUp.x - 1.25, z: grownUp.z + 0.75 });
    expect(spots[1]).toEqual({ x: grownUp.x - 0.2, z: grownUp.z + 1.5 });
    expect(spots[2]).toEqual({ x: grownUp.x + 1.05, z: grownUp.z + 1.1 });
  });

  it("tucks Tessa's five little ones into her nest", () => {
    const { spots } = spotsOf("valley");
    expect(spots).toHaveLength(5);
    for (const spot of spots) expect(Math.hypot(spot.x - NEST.x, spot.z - NEST.z)).toBeLessThan(NEST.radius - 0.4);
  });

  it("curls Ruby's five cubs up on their bed of leaves", () => {
    const { spots } = spotsOf("peaks");
    expect(spots).toHaveLength(5);
    for (const spot of spots) expect(Math.hypot(spot.x - CUB_BED.x, spot.z - CUB_BED.z)).toBeLessThan(CUB_BED.radius - 0.4);
  });
});

describe("how high a little one swims, in a world under the sea", () => {
  it("floats one that follows no one just above the floor", () => {
    expect(swimHeight(2, null, 14)).toBeCloseTo(2 + FLOAT_ABOVE);
    // Clear of the sand, but close enough to look settled.
    expect(FLOAT_ABOVE).toBeGreaterThan(0.1);
    expect(FLOAT_ABOVE).toBeLessThan(0.6);
  });

  it("swims level with whoever it follows when they swim up", () => {
    expect(swimHeight(1, 6.5, 14)).toBeCloseTo(6.5);
    expect(swimHeight(1, 12, 14)).toBeCloseTo(12);
  });

  it("never sinks into the floor when whoever it follows is lower down", () => {
    expect(swimHeight(3, 1, 14)).toBeCloseTo(3 + FLOAT_ABOVE);
    expect(swimHeight(3, 3.1, 14)).toBeCloseTo(3 + FLOAT_ABOVE);
  });

  it("never swims higher than Milo can", () => {
    expect(swimHeight(1, 20, 14)).toBeCloseTo(14);
  });
});

describe("who rides along in a race", () => {
  it("is every little one that is home, in any world where everyone races", () => {
    expect(ridesAlong("home", { racing: true, foundRide: false })).toBe(true);
    expect(ridesAlong("home", { racing: true, foundRide: true })).toBe(true);
    expect(ridesAlong("following", { racing: true, foundRide: false })).toBe(false);
  });

  it("is also one that has been found, where the race says so, and never one that still waits to be found", () => {
    expect(ridesAlong("following", { racing: true, foundRide: true })).toBe(true);
    expect(ridesAlong("hiding", { racing: true, foundRide: true })).toBe(false);
  });

  it("is nobody while there is no race", () => {
    for (const mode of ["home", "following", "hiding"] as const) expect(ridesAlong(mode, { racing: false, foundRide: true })).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { SEA_WORLD } from "@/game/chapter/sea";
import { getWorld } from "@/game/world/worlds";
import { TWINKLE_RANGE, starToTwinkle } from "./twinkles";

const { stars } = getWorld("forest");

describe("the twinkles round the stars", () => {
  it("are for stars near Milo that are still waiting, each of them now and then", () => {
    const [first] = stars;
    const seen = new Set<string>();
    for (let pick = 0; pick < 1; pick += 0.5 / stars.length) {
      const star = starToTwinkle(stars, [first.id], first, pick);
      if (!star) continue;
      expect(star.id).not.toBe(first.id);
      expect(Math.hypot(star.x - first.x, star.z - first.z)).toBeLessThan(TWINKLE_RANGE);
      seen.add(star.id);
    }
    expect([...seen].sort()).toEqual(stars.filter((star) => star !== first && Math.hypot(star.x - first.x, star.z - first.z) < TWINKLE_RANGE).map(({ id }) => id).sort());
    expect(seen.size).toBeGreaterThan(3);
  });

  it("are none at all where there are no stars, as over the wide sea", () => {
    for (const pick of [0, 0.5, 0.999]) expect(starToTwinkle(SEA_WORLD.stars, [], { x: 0, z: 0 }, pick)).toBeNull();
  });
});

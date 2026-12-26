import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PAGES } from "@/game/storybook/pages";
import { WORLD_IDS } from "@/game/world/types";
import { WORLD_VIEWS } from "../worlds";
import { lookOf } from "./looks";

const light = (color: string) => new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }).l;

describe("the light and the sky of a picture", () => {
  it("are those of its island, with the sky from the top down", () => {
    for (const world of WORLD_IDS) {
      const { sky, light: lamps } = WORLD_VIEWS[world].look;
      const look = lookOf({ world });
      expect(look.sky).toEqual([sky.top, sky.middle, sky.horizon]);
      expect([look.sun, look.strong]).toEqual([lamps.sun, lamps.sunStrength]);
    }
  });

  it("are those of the snow from below where a story is told in the snow, under the island's own sky", () => {
    const [green, white] = [lookOf({ world: "peaks" }), lookOf({ world: "peaks", snowy: true })];
    expect(white).toEqual({ ...green, below: lookOf({ world: "snow" }).below });
    expect(white.below).not.toBe(green.below);
  });

  it("are those of the night where a story is about the night: dark blue above, and light enough to see everybody", () => {
    const nights = PAGES.filter(({ night }) => night);
    expect(nights.length).toBeGreaterThan(3);
    for (const page of nights) {
      const { sky, soft, strong } = lookOf(page);
      expect(light(sky[0])).toBeLessThan(0.3);
      expect(light(sky[2])).toBeGreaterThan(light(sky[0]) + 0.2);
      expect(soft).toBeGreaterThan(1.5);
      expect(strong).toBeGreaterThan(1.5);
    }
  });
});

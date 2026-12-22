import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FRIENDS } from "../../lib/palette";
import { GROUND } from "./palette";

/** How bright a colour looks, from 0 for black to 1 for white. */
function brightness(hex: string): number {
  const colour = new THREE.Color(hex);
  return 0.2126 * colour.r + 0.7152 * colour.g + 0.0722 * colour.b;
}

/** How far apart two colours are in brightness: 1 for none at all, 21 for black on white. */
function contrast(a: string, b: string): number {
  const [darker, lighter] = [brightness(a), brightness(b)].sort((x, y) => x - y);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("the baby mice on the moon dust", () => {
  // A baby mouse is only a few pixels tall from where Milo first sees it, so
  // it has to differ from the ground in brightness, not only in colour.
  it.each(["dust", "dustPale", "dustDeep", "floor", "crest", "trail"] as const)(
    "show up clearly on the %s, from far away",
    (ground) => {
      expect(contrast(FRIENDS.mouseling.fur, GROUND[ground])).toBeGreaterThan(2);
      expect(contrast(FRIENDS.mouseling.shade, GROUND[ground])).toBeGreaterThan(2);
      expect(contrast(FRIENDS.mouseling.ear, GROUND[ground])).toBeGreaterThan(2);
    },
  );

  it("have pale muzzles and pink ears that show up on their own fur", () => {
    const mouse = FRIENDS.mouseling;
    expect(contrast(mouse.muzzle, mouse.fur)).toBeGreaterThan(2.5);
    expect(contrast(mouse.earInside, mouse.ear)).toBeGreaterThan(2);
    expect(contrast(mouse.tail, mouse.fur)).toBeGreaterThan(1.5);
  });

  it("are still lilac, like their mum", () => {
    const hue = (hex: string) => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }).h;
    expect(Math.abs(hue(FRIENDS.mouseling.fur) - hue(FRIENDS.mouse.fur))).toBeLessThan(0.04);
  });
});

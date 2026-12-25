/** Friendship Field by day: a wide green plain that no flower is lost on, a beach round it, and air so clear that all of it can be seen from high above. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GROUND, fieldCoast } from "@/game/chapter/fieldGround";
import { FIELD, FIELD_TREES, FIELD_WORLD, OBSTACLES } from "@/game/chapter/fieldPlaces";
import { PICTURES } from "@/game/chapter/flowerPictures";
import { apart, lightness, seen } from "@/test/colours";
import { groundMaterial } from "./fieldFlowers";
import { FIELD_LOOK } from "./fieldLook";
import { GRASS } from "./fieldPalette";

/** The ground at a place, painted as it is drawn there. */
function painted(x: number, z: number, shade = 0): THREE.Color {
  const color = new THREE.Color();
  FIELD_LOOK.paintGround(color, { x, z, height: FIELD_WORLD.groundHeight(x, z), steepness: 0, shade });
  return color;
}
/** Places all over the plain, as far out as flowers grow and the rainbow round them. */
const PLAIN = Array.from({ length: 1500 }, (_, i) => {
  const [far, way] = [85.4 * Math.sqrt((i + 0.5) / 1500), i * 2.399963];
  return { x: far * Math.cos(way), z: far * Math.sin(way) };
});

describe("the grass of Friendship Field", () => {
  it("is a green that nothing in any of the flower pictures is", () => {
    for (const green of Object.values(GRASS))
      for (const { name, ground, layers } of PICTURES)
        for (const colour of [ground, ...layers.map((layer) => layer.colour)]) expect(apart(green, new THREE.Color(colour)), `${name}: ${colour.toString(16)} on ${green}`).toBeGreaterThan(0.1);
  });

  it("covers the whole plain, in two soft greens, as far as flowers grow and the rainbow round them", () => {
    const tones = PLAIN.map(({ x, z }) => lightness(painted(x, z)));
    for (const { x, z } of PLAIN) {
      const [, greenRed, blueYellow] = seen(painted(x, z));
      expect(greenRed, `${x.toFixed()}, ${z.toFixed()}`).toBeLessThan(-0.08);
      expect(blueYellow).toBeGreaterThan(0.06);
    }
    // Enough that a wide lawn is not one flat green, and too little to be taken for a shadow.
    const spread = Math.max(...tones) - Math.min(...tones);
    expect(spread).toBeGreaterThan(0.03);
    expect(spread).toBeLessThan(0.1);
    // Soft: two metres further in it is hardly any different.
    for (const { x, z } of PLAIN) {
      const inwards = 1 - 2 / Math.max(3, Math.hypot(x, z));
      expect(apart(painted(x, z), painted(x * inwards, z * inwards)), `${x.toFixed()}, ${z.toFixed()}`).toBeLessThan(0.035);
    }
  });

  it("goes over into a beach of pale sand, wet where the sea comes up, and into the blue under water", () => {
    for (let i = 0; i < 24; i++) {
      const way = (i / 24) * Math.PI * 2;
      const at = (share: number) => painted(share * fieldCoast(way) * Math.cos(way), share * fieldCoast(way) * Math.sin(way));
      const [dry, wet, deep] = [at(0.948), at(0.985), at(1.2)].map((colour) => seen(colour));
      expect(dry[0]).toBeGreaterThan(0.88);
      expect(Math.abs(dry[1])).toBeLessThan(0.03);
      expect(wet[0]).toBeLessThan(dry[0]);
      expect(deep[2]).toBeLessThan(-0.05);
    }
  });

  it("has its flowers drawn into it, and no second ground painted over the first", () => {
    expect(FIELD_LOOK.groundMaterial).toBe(groundMaterial);
    expect(FIELD_LOOK.plainGround).toBe(true);
  });

  it("is shaded softly under the trees, the balloon and the signpost", () => {
    const spots = FIELD_LOOK.shadeSpots();
    for (const { x, z } of [...FIELD_TREES, ...OBSTACLES]) expect(spots.some((spot) => spot.x === x && spot.z === z && spot.radius > 1)).toBe(true);
    expect(spots).toHaveLength(FIELD_TREES.length + OBSTACLES.length);
    expect(lightness(painted(20, 20, 0.3))).toBeLessThan(lightness(painted(20, 20)) - 0.05);
  });
});

describe("the day over Friendship Field", () => {
  it("is so clear that from high above nothing of the field is lost, and the ends of the sea are not to be seen", () => {
    const [near, far] = FIELD_LOOK.fogRange;
    // An upright screen looks from the farthest away.
    expect(near).toBeGreaterThan(290);
    expect(far).toBeLessThan(860);
    expect(FIELD_LOOK.water.wide).toBe(true);
  });

  it("has its clouds beyond the shore, out of the way of the camera wherever it goes", () => {
    const { near, small, big } = FIELD_LOOK.cloudRing!;
    expect(near - Math.max(small, big)).toBeGreaterThan(GROUND.islandRadius + 60);
    expect(FIELD.flowers).toBeLessThan(near / 2);
  });
});

import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GAME_COLORS, GAME_MIXES, GAME_PAINTS } from "../lib/palette";
import { lightness } from "@/test/colours";
import { BERRY_MARKS, POT_PICTURES, markColor, pictureColor } from "./colourMarks";
import { BASKET_HEIGHT, basketGeometry, berryGeometry } from "./pieces";
import { POT_PAINT_LEVEL, paintPotGeometry, paletteGeometry } from "./valleyPieces";

const COLOURS = ["red", "yellow", "blue", "green"] as const;
const MARKED = COLOURS.filter((colour) => BERRY_MARKS[colour] !== "plain");

/** The middles of the triangles of a piece that are painted in one colour. */
function painted(geometry: THREE.BufferGeometry, color: string): THREE.Vector3[] {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position, color: paint } = flat.attributes;
  const wanted = new THREE.Color(color);
  const found: THREE.Vector3[] = [];
  for (let i = 0; i < position.count; i += 3) {
    if (Math.hypot(paint.getX(i) - wanted.r, paint.getY(i) - wanted.g, paint.getZ(i) - wanted.b) > 2e-3) continue;
    const middle = new THREE.Vector3();
    for (let k = 0; k < 3; k++) middle.add(new THREE.Vector3().fromBufferAttribute(position, i + k));
    found.push(middle.divideScalar(3));
  }
  return found;
}

describe("a mark of its own for every colour, for children who cannot tell red from green", () => {
  it("is a different one for each berry, and red goes without", () => {
    expect(new Set(COLOURS.map((colour) => BERRY_MARKS[colour])).size).toBe(4);
    expect(BERRY_MARKS.red).toBe("plain");
  });

  it.each(MARKED)("shows by light and dark alone on %s", (colour) => {
    expect(Math.abs(lightness(markColor(colour)) - lightness(GAME_COLORS[colour]))).toBeGreaterThan(0.14);
  });

  it.each(MARKED)("is on the %s berry where the camera looks at it, and on its basket inside and out", (colour) => {
    const berry = painted(berryGeometry(colour), markColor(colour));
    const seen = berry.filter((at) => at.z > 0.1 && at.y > 0.4);
    expect(seen.length).toBeGreaterThan(8);
    const basket = painted(basketGeometry(colour), markColor(colour)).filter((at) => at.y < BASKET_HEIGHT);
    const reach = basket.map((at) => Math.hypot(at.x, at.z) - (0.56 + (0.18 * at.y) / BASKET_HEIGHT));
    expect(reach.filter((out) => out > 0).length).toBeGreaterThan(8);
    expect(reach.filter((out) => out < -0.03).length).toBeGreaterThan(8);
  });

  it("does not make a berry or a basket any bigger than the plain ones", () => {
    const size = (geometry: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute).getSize(new THREE.Vector3());
    for (const colour of MARKED) {
      for (const make of [berryGeometry, basketGeometry]) {
        expect(size(make(colour)).distanceTo(size(make("red")))).toBeLessThan(0.09);
      }
    }
  });
});

describe("Annie's paints and pots without their colours", () => {
  it("has the berries' marks on the dabs of paint", () => {
    const palette = paletteGeometry("yellow", "blue");
    const spots = painted(palette, markColor("yellow", GAME_PAINTS.yellow));
    const band = painted(palette, markColor("blue", GAME_PAINTS.blue));
    expect(spots.length).toBeGreaterThan(8);
    expect(band.length).toBeGreaterThan(3);
    expect(Math.max(...spots.map((at) => at.x))).toBeLessThan(0);
    expect(Math.min(...band.map((at) => at.x))).toBeGreaterThan(0);
  });

  it("has a picture of a thing of that colour lying on the paint of every pot, a different one on each", () => {
    const kinds = Object.keys(GAME_MIXES) as (keyof typeof GAME_MIXES)[];
    expect(new Set(kinds.map((kind) => POT_PICTURES[kind])).size).toBe(kinds.length);
    for (const kind of kinds) {
      expect(Math.abs(lightness(pictureColor(kind)) - lightness(GAME_MIXES[kind])), kind).toBeGreaterThan(0.09);
      const picture = painted(paintPotGeometry(kind), pictureColor(kind));
      expect(picture.length, kind).toBeGreaterThan(8);
      for (const { x, y, z } of picture) {
        expect(y).toBeGreaterThan(POT_PAINT_LEVEL - 0.001);
        expect(y).toBeLessThan(POT_PAINT_LEVEL + 0.05);
        expect(Math.hypot(x, z)).toBeLessThan(0.5);
      }
      const across = picture.map(({ x }) => x);
      expect(Math.max(...across) - Math.min(...across), kind).toBeGreaterThan(0.24);
    }
  });
});

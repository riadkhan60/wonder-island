import { describe, expect, it } from "vitest";
import { FIELD } from "./fieldPlaces";
import { PICTURES, paintPicture, pictureOf, type FlowerPicture } from "./flowerPictures";
import { MEADOW } from "./flowers";

const red = (colour: number) => (colour >> 16) & 255;
const green = (colour: number) => (colour >> 8) & 255;
const blue = (colour: number) => colour & 255;
/** How different two colours are, from 0 to about 1.7. */
const unlike = (a: number, b: number) => Math.hypot(red(a) - red(b), green(a) - green(b), blue(a) - blue(b)) / 255;

/** Every place on the field in steps of `step`, x to the right and y up, 1 at the rim. */
function* places(step = 0.04): Generator<[number, number]> {
  for (let y = 1; y >= -1; y -= step) for (let x = -1; x <= 1; x += step) if (Math.hypot(x, y) < 1) yield [x, y];
}

/** How much of the field each colour takes. */
function shares(picture: FlowerPicture): Map<number, number> {
  const all = [...places(0.02)];
  const count = new Map<number, number>();
  for (const [x, y] of all) {
    const colour = picture.at(x, y);
    count.set(colour, (count.get(colour) ?? 0) + 1 / all.length);
  }
  return count;
}

describe("the flower pictures", () => {
  it("come in turn, Milo first, and begin again after the last", () => {
    expect(PICTURES.map((picture) => picture.name)).toEqual(["milo", "butterfly", "whale", "rainbow"]);
    expect(pictureOf(0)).toBe(PICTURES[0]);
    expect(pictureOf(3)).toBe(PICTURES[3]);
    expect(pictureOf(4)).toBe(PICTURES[0]);
    expect(pictureOf(4001)).toBe(PICTURES[1]);
  });

  it.each(PICTURES)("$name is made of a few clear colours that are not to be mistaken for grass", (picture) => {
    const count = shares(picture);
    expect(count.size).toBeGreaterThanOrEqual(5);
    expect(count.size).toBeLessThanOrEqual(12);
    for (const [colour] of count) {
      const name = `#${colour.toString(16).padStart(6, "0")}`;
      // Grass is a green: more green than red and much more than blue.
      expect(green(colour) > red(colour) * 1.1 && green(colour) > blue(colour) * 1.25, name).toBe(false);
      for (const [other] of count) if (other !== colour) expect(unlike(colour, other), `${name} beside #${other.toString(16)}`).toBeGreaterThan(0.12);
    }
  });

  it("have their dark parts in a deep violet: brown or black flowers would look like mud", () => {
    for (const { name, ground, layers } of PICTURES)
      for (const colour of [ground, ...layers.map((layer) => layer.colour)]) {
        const [r, g, b] = [red(colour), green(colour), blue(colour)];
        if (Math.max(r, g, b) < 0x90) expect(b, `${name} #${colour.toString(16)}`).toBeGreaterThan(1.4 * Math.max(r, g));
      }
  });

  it.each(PICTURES)("$name fills the field: what it shows is large, and in the middle", (picture) => {
    const rim = picture.at(0.97, 0);
    let [many, inside, sumX] = [0, 0, 0];
    for (const [x, y] of places(0.02)) {
      many++;
      if (picture.at(x, y) !== rim) {
        inside++;
        sumX += x;
      }
    }
    expect(inside / many).toBeGreaterThan(0.33);
    expect(Math.abs(sumX / inside)).toBeLessThan(0.12);
  });

  it("shows no detail that is lost between two cells of the field", () => {
    // A piece of colour narrower than a cell is only seen as a blur while the flowers open.
    const cell = MEADOW.cell / FIELD.flowers;
    for (const picture of PICTURES)
      for (const [colour, share] of shares(picture)) expect(share * Math.PI, `${picture.name} #${colour.toString(16)}`).toBeGreaterThan(4 * cell * cell);
  });

  it("Milo and the butterfly look the same from left and right", () => {
    for (const { name, at } of PICTURES.slice(0, 2)) {
      let [unequal, many] = [0, 0];
      for (const [x, y] of places(0.021)) {
        many++;
        if (at(x, y) !== at(-x, y)) unequal++;
      }
      expect(unequal / many, name).toBeLessThan(name === "milo" ? 0.06 : 0.01);
    }
  });

  it("Milo has two long ears, two dark eyes and a pink nose", () => {
    const { at } = PICTURES[0];
    const fur = at(0, 0.1);
    expect(red(fur) + green(fur) + blue(fur)).toBeGreaterThan(690);
    // Up the ears: fur, pink, fur on either side, and none between them.
    const row = (y: number) => {
      const seen: number[] = [];
      for (let x = -1; x <= 1; x += 0.005) if (Math.hypot(x, y) < 1 && at(x, y) !== seen[seen.length - 1]) seen.push(at(x, y));
      return seen;
    };
    const sky = at(-0.95, 0);
    const ears = row(0.62);
    expect(ears.filter((colour) => colour === fur)).toHaveLength(4);
    expect(ears.filter((colour) => colour === sky).length).toBeGreaterThanOrEqual(3);
    // His eyes: twice a dark place in one row, with fur between them.
    let eyes = 0;
    for (let y = 0.2; y > -0.4; y -= 0.02) {
      const dark = row(y).filter((colour) => red(colour) + green(colour) + blue(colour) < 260);
      if (dark.length === 2) eyes++;
    }
    expect(eyes).toBeGreaterThanOrEqual(5);
  });

  it("is painted with its top away from whoever comes, as the camera over the field sees it", () => {
    const size = 64;
    for (const picture of PICTURES) {
      const out = new Uint8Array(4 * size * size);
      paintPicture(picture, size, out);
      let same = 0;
      let many = 0;
      for (let row = 0; row < size; row++)
        for (let column = 0; column < size; column++) {
          const [x, y] = [((column + 0.5) / size) * 2 - 1, 1 - ((row + 0.5) / size) * 2];
          const at = 4 * (row * size + column);
          expect(out[at + 3]).toBe(255);
          if (Math.hypot(x, y) > 0.98) continue;
          many++;
          if (unlike((out[at] << 16) | (out[at + 1] << 8) | out[at + 2], picture.at(x, y)) < 0.02) same++;
        }
      // All but the soft edges between two colours.
      expect(same / many, picture.name).toBeGreaterThan(0.7);
      expect(same / many, picture.name).toBeLessThan(0.99);
    }
  });

  it("can be painted a few rows at a time", () => {
    const [whole, parts] = [new Uint8Array(4 * 40 * 40), new Uint8Array(4 * 40 * 40)];
    paintPicture(PICTURES[2], 40, whole);
    paintPicture(PICTURES[2], 40, parts, 0, 13);
    expect(parts.slice(4 * 40 * 13).every((byte) => byte === 0)).toBe(true);
    paintPicture(PICTURES[2], 40, parts, 13, 40);
    expect(parts).toEqual(whole);
  });
});

/** What the ground of Friendship Field is told of its flowers, picture after picture: where they are open and in which colours, also while a new picture is sown. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FIELD } from "@/game/chapter/fieldPlaces";
import { paintPicture, pictureOf } from "@/game/chapter/flowerPictures";
import { Meadow, MEADOW } from "@/game/chapter/flowers";
import { apart } from "@/test/colours";
import { FlowerSheets, RAINBOW, SHEET } from "./flowerSheets";

const FRAME = 1 / 60;
const bytes = (texture: THREE.DataTexture) => texture.image.data as Uint8Array;
/** A picture as it ought to be painted. */
const painting = (nth: number) => {
  const all = new Uint8Array(SHEET.pixels * SHEET.pixels * 4);
  paintPicture(pictureOf(nth), SHEET.pixels, all);
  return all;
};
/** Compares two pictures row by row: which rows of it are that picture's. */
const same = (a: Uint8Array, b: Uint8Array) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
/** A meadow with everything within so many metres of the middle in flower. */
function open(reach: number): Meadow {
  const meadow = new Meadow();
  meadow.wave({ x: 0, z: 0 }, reach);
  meadow.go(10);
  return meadow;
}

describe("what the ground is told of the flowers", () => {
  it("shows a field as it was left, in the colours of its picture, from the first moment on", () => {
    const meadow = open(30);
    const sheets = new FlowerSheets(meadow, 2);
    expect(same(bytes(sheets.bloom), meadow.bloom)).toBe(true);
    expect(same(bytes(sheets.picture), painting(2))).toBe(true);
    expect(sheets.bloom.version).toBeGreaterThan(0);
    expect(sheets.picture.version).toBeGreaterThan(0);
  });

  it("is laid out as the field is: a cell for each pixel, the far side of the field first, soft from one to the next", () => {
    const { bloom, picture } = new FlowerSheets(new Meadow(), 0);
    expect([picture.image.width, picture.image.height]).toEqual([SHEET.pixels, SHEET.pixels]);
    expect([bloom.image.width, bloom.image.height]).toEqual([MEADOW.across, MEADOW.across]);
    expect(bloom.flipY || picture.flipY).toBe(false);
    for (const texture of [bloom, picture]) {
      expect([texture.magFilter, texture.minFilter]).toEqual([THREE.LinearFilter, THREE.LinearFilter]);
      expect([texture.wrapS, texture.wrapT]).toEqual([THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping]);
    }
    // The one is a measure and the other a colour.
    expect(bloom.colorSpace).toBe(THREE.NoColorSpace);
    expect(picture.colorSpace).toBe(THREE.SRGBColorSpace);
  });

  it("follows the flowers as they open, and is sent to the graphics card only when there is something new", () => {
    const meadow = new Meadow();
    const sheets = new FlowerSheets(meadow, 0);
    const before = sheets.bloom.version;
    for (let i = 0; i < 30; i++) {
      meadow.go(FRAME);
      sheets.go(meadow, 0, FRAME);
    }
    expect(sheets.bloom.version).toBe(before);
    meadow.tread(10, 10);
    const cell = meadow.cellAt(10, 10);
    let [last, sent] = [0, 0];
    for (let i = 0; i < 60; i++) {
      const version = sheets.bloom.version;
      meadow.go(FRAME);
      sheets.go(meadow, 0, FRAME);
      expect(bytes(sheets.bloom)[cell]).toBeGreaterThanOrEqual(last);
      last = bytes(sheets.bloom)[cell];
      sent += sheets.bloom.version - version;
    }
    expect(last).toBe(255);
    // For as long as they open, and not a moment longer.
    expect(sent).toBeGreaterThan(20);
    expect(sent).toBeLessThan(MEADOW.opens * 60 + 4);
    expect(same(bytes(sheets.bloom), meadow.bloom)).toBe(true);
  });

  it.each([12, 60, 144])("closes them all when a new picture is sown, and opens them again in the new colours, never one in the wrong ones (%i pictures a second)", (fps) => {
    const old = open(60);
    const sheets = new FlowerSheets(old, 0);
    const [was, comes] = [painting(0), painting(1)];
    const meadow = new Meadow();
    let [closed, back, most] = [NaN, NaN, 0];
    let painted = Buffer.from(bytes(sheets.picture));
    for (let i = 1; i <= 3 * fps; i++) {
      // Two hundred animals stand on the new buds from the first moment on.
      meadow.wave({ x: 0, z: 0 }, 12);
      meadow.go(1 / fps);
      sheets.go(meadow, 1, 1 / fps);
      const [bloom, picture] = [bytes(sheets.bloom), bytes(sheets.picture)];
      const any = bloom.some((value) => value > 0);
      const rows = Array.from({ length: SHEET.pixels }, (_, row) => row * SHEET.pixels * 4).filter((at) => Buffer.compare(painted.subarray(at, at + SHEET.pixels * 4), Buffer.from(picture.buffer, at, SHEET.pixels * 4)) !== 0).length;
      most = Math.max(most, rows);
      painted = Buffer.from(picture);
      if (!any && Number.isNaN(closed)) closed = i / fps;
      // Whatever can be seen is of one picture, and the whole of it.
      if (any) expect(same(picture, Number.isNaN(closed) ? was : comes), `after ${(i / fps).toFixed(2)} s`).toBe(true);
      if (any && closed > 0 && Number.isNaN(back)) back = i / fps;
    }
    expect(closed).toBeGreaterThan(0.4);
    expect(closed).toBeLessThan(1.1);
    expect(back - closed).toBeLessThan(0.95);
    expect(same(bytes(sheets.bloom), meadow.bloom)).toBe(true);
    // The new picture is painted a little at a time, so that nothing is held up by it.
    expect(most).toBeGreaterThan(0);
    expect(most * fps).toBeLessThan(500 + fps);
  });

  it("does not jump as they come back: every flower takes its time, up and down", () => {
    const sheets = new FlowerSheets(open(60), 0);
    const meadow = new Meadow();
    let last = Uint8Array.from(bytes(sheets.bloom));
    for (let i = 0; i < 180; i++) {
      meadow.wave({ x: 0, z: 0 }, 12);
      meadow.go(FRAME);
      sheets.go(meadow, 1, FRAME);
      const now = bytes(sheets.bloom);
      for (let cell = 0; cell < now.length; cell++) if (Math.abs(now[cell] - last[cell]) > 26) expect.fail(`cell ${cell} goes from ${last[cell]} to ${now[cell]} in one picture`);
      last = Uint8Array.from(now);
    }
  });

  it("can be told of the next sowing while it is still at the last one", () => {
    const sheets = new FlowerSheets(open(60), 0);
    for (let i = 0; i < 50; i++) sheets.go(new Meadow(), 1, FRAME);
    const meadow = open(40);
    for (let i = 0; i < 180; i++) sheets.go(meadow, 2, FRAME);
    expect(same(bytes(sheets.picture), painting(2))).toBe(true);
    expect(same(bytes(sheets.bloom), meadow.bloom)).toBe(true);
  });
});

describe("the rainbow round a picture that is done", () => {
  it("lies just outside the flowers, on the grass, and opens within a few seconds; and it is gone when there are buds again", () => {
    expect(RAINBOW.from).toBeGreaterThan(FIELD.flowers);
    expect(RAINBOW.to).toBeLessThan(85.6);
    expect(RAINBOW.colours).toHaveLength(6);
    for (let i = 1; i < 6; i++) expect(apart(RAINBOW.colours[i], RAINBOW.colours[i - 1])).toBeGreaterThan(0.12);
    const sheets = new FlowerSheets(open(200), 0);
    // Whoever comes back to a finished picture finds it there; and as long as there is none it is not.
    expect(sheets.rainbow).toBe(1);
    const other = new FlowerSheets(open(60), 0);
    expect(other.rainbow).toBe(0);
    const meadow = open(200);
    let spent = 0;
    while (other.rainbow < 1 && spent < 20) {
      other.go(meadow, 0, FRAME);
      spent += FRAME;
    }
    expect(spent).toBeGreaterThan(1.5);
    expect(spent).toBeLessThan(5);
    for (let i = 0; i < 90; i++) other.go(new Meadow(), 1, FRAME);
    expect(other.rainbow).toBe(0);
  });
});

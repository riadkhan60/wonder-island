/** The little round map of Friendship Field: grass, and the colours of the picture wherever flowers are open. */
import { describe, expect, it } from "vitest";
import { FIELD } from "@/game/chapter/fieldPlaces";
import { paintPicture, pictureOf } from "@/game/chapter/flowerPictures";
import { MEADOW, Meadow, hasFlowers } from "@/game/chapter/flowers";
import { GRASS } from "../../canvas/chapter/fieldPalette";
import { FieldMap, MAP, onFieldMap } from "./fieldMap";

const FRAME = 1 / 60;
/** What it says in every step until it has something to show, and then that it has. */
function ready(map: FieldMap, meadow: Meadow, picture = 0): number {
  for (let steps = 1; steps < 500; steps++) if (map.step(picture, meadow, FRAME)) return steps;
  throw new Error("never");
}
const colour = ({ pixels }: FieldMap, cell: number): number[] => [...pixels.slice(4 * cell, 4 * cell + 3)];
const grass = [1, 3, 5].map((at) => parseInt(GRASS.deep.slice(at, at + 2), 16));
const far = (a: readonly number[], b: readonly number[]) => Math.max(...a.map((one, i) => Math.abs(one - b[i])));

describe("the little map of the field", () => {
  it("is all grass as long as there are only buds", () => {
    const map = new FieldMap();
    ready(map, new Meadow());
    for (let cell = 0; cell < MAP.across ** 2; cell++) if (hasFlowers(cell)) expect(colour(map, cell)).toEqual(grass);
    // There is no hole in it anywhere.
    expect([...map.pixels].filter((_, i) => i % 4 === 3).every((clear) => clear === 255)).toBe(true);
  });

  it("has the colours of the picture where flowers are open, and is on its way to them where they are just opening", () => {
    const [map, meadow] = [new FieldMap(), new Meadow()];
    const picture = new Uint8Array(4 * MEADOW.across ** 2);
    paintPicture(pictureOf(1), MEADOW.across, picture);
    meadow.wave({ x: 30, z: 0 }, 20);
    meadow.go(5);
    meadow.wave({ x: -40, z: 10 }, 12);
    meadow.go(0.2);
    ready(map, meadow, 1);
    let [open, opening, buds] = [0, 0, 0];
    for (let cell = 0; cell < MAP.across ** 2; cell++) {
      const wanted = [...picture.slice(4 * cell, 4 * cell + 3)];
      if (meadow.bloom[cell] === 255) {
        open++;
        expect(far(colour(map, cell), wanted)).toBeLessThanOrEqual(1);
      } else if (meadow.bloom[cell] > 0) {
        opening++;
        const way = meadow.bloom[cell] / 255;
        expect(far(colour(map, cell), grass.map((one, i) => one + (wanted[i] - one) * way))).toBeLessThanOrEqual(1);
      } else if (hasFlowers(cell)) {
        buds++;
        expect(colour(map, cell)).toEqual(grass);
      }
    }
    expect(Math.min(open, opening, buds)).toBeGreaterThan(40);
  });

  it("gets its colours ready a few rows at a time, so that no picture is held up by it", () => {
    const steps = ready(new FieldMap(), new Meadow());
    expect(steps).toBeGreaterThanOrEqual(MAP.across / 8);
    // And yet it is there at once.
    expect(steps * FRAME).toBeLessThan(0.5);
  });

  it("is painted anew only when something has changed, and then not more than a few times in a second", () => {
    const [map, meadow] = [new FieldMap(), new Meadow()];
    ready(map, meadow);
    let painted = 0;
    for (let i = 0; i < 120; i++) if (map.step(0, meadow, FRAME)) painted++;
    expect(painted).toBe(0);
    // Flowers open all the time as they run.
    for (let i = 0; i < 120; i++) {
      meadow.tread(i - 60, 0);
      meadow.go(FRAME);
      if (map.step(0, meadow, FRAME)) painted++;
    }
    expect(painted).toBeGreaterThanOrEqual(6);
    expect(painted).toBeLessThanOrEqual(12);
    // What opened last is on it as well.
    meadow.go(5);
    for (let i = 0; i < 60; i++) map.step(0, meadow, FRAME);
    const last = meadow.cellAt(59, 0);
    expect(meadow.bloom[last]).toBe(255);
    expect(colour(map, last)).not.toEqual(grass);
  });

  it("begins anew with the next picture, though that has as many changes behind it as the last one had", () => {
    const [map, first] = [new FieldMap(), new Meadow()];
    first.wave({ x: 0, z: 0 }, 200);
    first.go(5);
    ready(map, first);
    const middle = first.cellAt(0, 0);
    const was = colour(map, middle);
    const next = new Meadow();
    // The same field with buds again: it is seen as soon as its own colours are ready.
    ready(map, next, 1);
    expect(colour(map, middle)).toEqual(grass);
    next.wave({ x: 0, z: 0 }, 200);
    next.go(5);
    ready(map, next, 1);
    expect(colour(map, middle)).not.toEqual(grass);
    expect(colour(map, middle)).not.toEqual(was);
  });
});

describe("where Milo is on the map", () => {
  it("is where he is seen from above: the far side at the top, and his right at the right", () => {
    expect(onFieldMap({ x: 0, z: 0 })).toEqual({ x: 0.5, y: 0.5 });
    const [right, far] = [onFieldMap({ x: 40, z: 0 }), onFieldMap({ x: 0, z: -40 })];
    expect(right.x).toBeCloseTo(0.75, 6);
    expect(right.y).toBeCloseTo(0.5, 6);
    expect(far.y).toBeCloseTo(0.25, 6);
    // In the very cell in which the flowers open under his feet.
    const at = onFieldMap({ x: 21, z: -33 });
    const cell = new Meadow().cellAt(21, -33);
    expect(Math.floor(at.x * MAP.across)).toBe(cell % MAP.across);
    expect(Math.floor(at.y * MAP.across)).toBe(Math.floor(cell / MAP.across));
  });

  it("is never beyond its rim, however far out he runs", () => {
    for (let way = 0; way < 6.28; way += 0.3) {
      const { x, y } = onFieldMap({ x: FIELD.roam * Math.sin(way), z: FIELD.roam * Math.cos(way) });
      expect(Math.hypot(x - 0.5, y - 0.5)).toBeLessThan(0.44);
      expect(Math.hypot(x - 0.5, y - 0.5)).toBeGreaterThan(0.4);
    }
  });
});

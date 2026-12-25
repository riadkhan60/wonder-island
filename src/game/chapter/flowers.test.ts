import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import { FIELD } from "./fieldPlaces";
import { CELLS, MEADOW, Meadow, hasFlowers, openIn } from "./flowers";

/** So long after a cell has been trodden on its flowers are open for certain. */
const OPEN = MEADOW.opens + 0.05;

/** A meadow on which somebody has been to so many places. */
function trodden(places: number, seed = 5): Meadow {
  const meadow = new Meadow();
  const rng = createRng(seed);
  for (let i = 0; i < places; i++) {
    const [way, far] = [rng() * 2 * Math.PI, FIELD.flowers * Math.sqrt(rng())];
    meadow.tread(far * Math.sin(way), far * Math.cos(way));
  }
  return meadow;
}

/** Which cells are open. */
const opened = (meadow: Meadow) => Array.from(meadow.open).flatMap((open, i) => (open ? [i] : []));

describe("a meadow", () => {
  it("knows in which cells of its square there are flowers at all", () => {
    const cells = Array.from({ length: MEADOW.across ** 2 }, (_, cell) => cell);
    expect(cells.filter(hasFlowers)).toHaveLength(CELLS);
    expect([0, MEADOW.across - 1, MEADOW.across ** 2 - 1].some(hasFlowers)).toBe(false);
    expect(hasFlowers(new Meadow().cellAt(0, 0))).toBe(true);
  });

  it("has buds everywhere on the grass and none in the sea", () => {
    const meadow = new Meadow();
    expect(meadow.share).toBe(0);
    for (let x = -FIELD.flowers; x <= FIELD.flowers; x += 1.3)
      for (let z = -FIELD.flowers; z <= FIELD.flowers; z += 1.3) {
        const far = Math.hypot(x, z);
        if (far < FIELD.flowers) expect(meadow.cellAt(x, z), `at ${x}, ${z}`).toBeGreaterThanOrEqual(0);
        // From corner to corner of a cell that has only just some grass in it.
        else if (far > FIELD.flowers + MEADOW.cell * Math.SQRT2) expect(meadow.cellAt(x, z), `at ${x}, ${z}`).toBe(-1);
      }
    expect(meadow.cellAt(500, 0)).toBe(-1);
    expect(meadow.cellAt(NaN, 0)).toBe(-1);
    // Enough of them for a picture, and few enough for one small texture.
    expect(CELLS).toBeGreaterThan(3000);
    expect(CELLS).toBeLessThan(3500);
  });

  it("opens where somebody treads, once, and stays open", () => {
    const meadow = new Meadow();
    expect(meadow.tread(11, -21)).toBe(true);
    expect(meadow.tread(11.4, -21.6)).toBe(false);
    expect(meadow.share).toBeCloseTo(1 / CELLS, 9);
    const cell = meadow.cellAt(11, -21);
    expect(opened(meadow)).toEqual([cell]);
    let before = meadow.bloom[cell];
    expect(before).toBe(0);
    for (let t = 0; t < 2; t += 1 / 60) {
      meadow.go(1 / 60);
      expect(meadow.bloom[cell]).toBeGreaterThanOrEqual(before);
      before = meadow.bloom[cell];
      if (t > 0.1 && t < MEADOW.opens * 0.7) expect(before, `after ${t} s`).toBeLessThan(255);
    }
    expect(before).toBe(255);
    expect(meadow.bloom.reduce((sum, bloom) => sum + bloom, 0)).toBe(255);
  });

  it("does nothing where nothing grows", () => {
    const meadow = new Meadow();
    expect(meadow.tread(300, 0)).toBe(false);
    expect(meadow.tread(0, NaN)).toBe(false);
    expect(meadow.share).toBe(0);
  });

  it("opens as fast on a slow phone as on a fast one", () => {
    const after = [12, 30, 60, 144].map((rate) => {
      const meadow = new Meadow();
      meadow.tread(0, 0);
      for (let i = 0; i < rate / 2; i++) meadow.go(1 / rate);
      return meadow.bloom[meadow.cellAt(0, 0)];
    });
    for (const bloom of after) expect(Math.abs(bloom - after[0])).toBeLessThan(4);
  });

  it("tells when there is something new to be seen, and only then", () => {
    const meadow = new Meadow();
    const { changes } = meadow;
    meadow.go(1);
    expect(meadow.changes).toBe(changes);
    meadow.tread(3, 3);
    meadow.go(0.1);
    const then = meadow.changes;
    expect(then).toBeGreaterThan(changes);
    meadow.go(OPEN);
    expect(meadow.changes).toBeGreaterThan(then);
    const done = meadow.changes;
    meadow.go(1);
    expect(meadow.changes).toBe(done);
  });

  it("opens all of it in a wave", () => {
    const meadow = trodden(40);
    const from = { x: 30, z: -12 };
    let before = meadow.share;
    for (const reach of [10, 25, 60]) {
      meadow.wave(from, reach);
      expect(meadow.share).toBeGreaterThan(before);
      before = meadow.share;
      expect(meadow.open[meadow.cellAt(from.x + reach - 2, from.z)] ?? 1).toBe(1);
      for (const cell of opened(meadow)) {
        const [x, z] = meadow.placeOf(cell);
        if (Math.hypot(x - from.x, z - from.z) > reach) expect(trodden(40).open[cell], `${x}, ${z}`).toBe(1);
      }
    }
    meadow.wave(from, 2 * FIELD.flowers + 5);
    expect(meadow.share).toBe(1);
  });
});

describe("a meadow that is kept", () => {
  it("is the same again, in full flower at once", () => {
    for (const places of [1, 7, 300, 2500]) {
      const meadow = trodden(places, places);
      const again = new Meadow(meadow.pack());
      expect(opened(again)).toEqual(opened(meadow));
      expect(again.share).toBe(meadow.share);
      for (const cell of opened(again)) expect(again.bloom[cell]).toBe(255);
      expect(again.pack()).toBe(meadow.pack());
    }
    const whole = new Meadow();
    whole.wave({ x: 0, z: 0 }, 200);
    expect(new Meadow(whole.pack()).share).toBe(1);
  });

  it("needs little room, and none as long as nothing is open", () => {
    expect(new Meadow().pack()).toBe("");
    expect(new Meadow("").share).toBe(0);
    expect(trodden(2500).pack().length).toBeLessThan(600);
  });

  it("begins with buds again if what was kept is broken", () => {
    const good = trodden(900).pack();
    const broken: unknown[] = ["abc", "!!!!", "ä", good.slice(0, -5), `${good}AAAA`, good.slice(1), null, undefined, 7, {}, ["a"], " "];
    for (const kept of broken) {
      expect(new Meadow(kept).share, String(kept)).toBe(0);
      expect(openIn(kept), String(kept)).toBe(0);
    }
    expect(openIn(good)).toBe(new Meadow(good).share);
  });

  it("does not count anything that lies outside of the field", () => {
    // Somebody may have written ones into the spare bits at the end.
    const whole = new Meadow();
    whole.wave({ x: 0, z: 0 }, 200);
    const bytes = Array.from(atob(whole.pack()), (c) => c.charCodeAt(0));
    bytes[bytes.length - 1] = 255;
    const meadow = new Meadow(btoa(String.fromCharCode(...bytes)));
    expect(meadow.share).toBe(1);
    expect(opened(meadow).every((cell) => Math.hypot(...meadow.placeOf(cell)) < FIELD.flowers + MEADOW.cell)).toBe(true);
  });
});

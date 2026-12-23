import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FAMILIES, JOINED, SPELLED, STORIES, TITLES } from "@/game/logic/storyWords";
import { bounds, corners, facesOf, paintedIn, triangles } from "@/test/models";
import { CLOTH } from "./palette";
import { ALPHABET, BANNER, BOOK, FLAG, LEAF, STONE_LETTERS, TALE, buildLook, type Look } from "./wordModels";

const parts = [...new Set(SPELLED.flat().flatMap((w) => [...w.parts, ...w.others.flat()]))];
const rhymed = [...new Set(FAMILIES.flatMap((f) => [...f.words, ...f.odd.filter((o) => o.length > 1)]))];
const first = [...new Set(FAMILIES.flatMap((f) => [...f.words.map((w) => w.slice(0, w.length - f.end.length)), ...f.odd]))].filter((l) => l.length === 1);

const LOOKS: Look[] = [
  ...parts.flatMap((p): Look[] => [`stone:${p}`, `part:${p}`]),
  ...new Set(SPELLED.flat().map((w): Look => `card:${w.parts.join("")}`)),
  ...rhymed.map((w): Look => `banner:${w}`),
  ...first.map((l): Look => `flag:${l}`),
  ...STORIES.flatMap((s) => s.lines.map((_, at): Look => `tale:${s.id}:${at}`)),
  ...TITLES.map((t): Look => `book:${t}`),
  ...JOINED.flatMap(({ left, right, whole }): Look[] => [`leaf:${left}:left`, `leaf:${right}:right`, `view:${whole}`, `name:${whole}`]),
  "pointer",
  "halo:stone",
  "halo:banner",
  "halo:flag",
  "halo:tale",
  "halo:book",
  "halo:gap",
  "alphabet",
];
const built = new Map<string, THREE.BufferGeometry>();
const look = (name: Look) => {
  if (!built.has(name)) built.set(name, buildLook(name));
  return built.get(name)!;
};
const named = (kind: string) => LOOKS.filter((name) => name.startsWith(kind));
const size = (g: THREE.BufferGeometry) => bounds(corners(g)).getSize(new THREE.Vector3());
/** The corners of what is written on a thing. */
const ink = (g: THREE.BufferGeometry) => bounds(paintedIn(g, CLOTH.ink));

describe("what is read in the castle", () => {
  it("has the whole alphabet on one strip, a to z from left to right, each letter with room round it", () => {
    const strip = look("alphabet");
    const written = paintedIn(strip, CLOTH.ink);
    const each = (ALPHABET.wide - 0.12) / 26;
    for (let i = 0; i < 26; i++) {
      const middle = (i - 12.5) * each;
      const letter = bounds(written.filter((p) => Math.abs(p.x - middle) < each / 2));
      expect(letter.isEmpty(), String(i)).toBe(false);
      expect(letter.max.x - letter.min.x, String(i)).toBeLessThan(each - 0.02);
      expect(Math.abs(letter.max.x + letter.min.x - 2 * middle), String(i)).toBeLessThan(0.03);
    }
    const all = bounds(written);
    expect(all.max.y).toBeLessThan(ALPHABET.high / 2 - 0.02);
    expect(all.min.y).toBeGreaterThan(-ALPHABET.high / 2 + 0.02);
    expect(triangles(strip)).toBeLessThan(2400);
  });

  it("can all go into one batch: corners, colours and an index, and nothing else", () => {
    for (const name of LOOKS) {
      const g = look(name);
      expect(Object.keys(g.attributes).sort(), name).toEqual(["color", "position"]);
      expect(g.index, name).not.toBeNull();
      expect(g.index!.count % 3, name).toBe(0);
      expect(Math.max(...Array.from(g.index!.array)), name).toBeLessThan(g.attributes.position.count);
    }
    expect(() => buildLook("card:dungeon")).toThrow(/dungeon/);
  }, 30_000);

  it("costs little: a banner, a book, a stone and a card of a story", () => {
    const most = (kind: string) => Math.max(...named(kind).map((name) => triangles(look(name))));
    expect(most("stone:")).toBeLessThan(180);
    expect(most("part:")).toBeLessThan(150);
    expect(most("card:")).toBeLessThan(900);
    expect(most("banner:")).toBeLessThan(1000);
    expect(most("flag:")).toBeLessThan(140);
    expect(most("tale:")).toBeLessThan(1200);
    expect(most("book:")).toBeLessThan(420);
    expect(most("leaf:")).toBeLessThan(620);
    expect(most("name:")).toBeLessThan(420);
  });

  it("is written in dark ink on something pale, whole and with room round it", () => {
    for (const [kind, wide, high] of [
      ["stone:", STONE_LETTERS.radius * 1.85, STONE_LETTERS.radius * 1.85],
      ["banner:", BANNER.wide - 0.1, BANNER.high],
      ["flag:", FLAG.wide - 0.1, FLAG.high],
      ["book:", BOOK.wide - 0.1, BOOK.high],
    ] as const)
      for (const name of named(kind)) {
        // A picture has outlines of its own ink; what is written is the lowest.
        const written = ink(look(name));
        expect(written.isEmpty(), name).toBe(false);
        expect(written.max.x - written.min.x, name).toBeLessThan(wide);
        expect(written.max.y - written.min.y, name).toBeLessThan(high);
        expect(Math.abs(written.max.x + written.min.x), name).toBeLessThan(0.14);
      }
  });

  it("is big: the low letters of any word are a good hand high, or as high as a long word lets them", () => {
    // How high an "a" is drawn there, less the paint above and below it.
    const low = (name: Look, letters: string) => {
      const box = ink(look(name));
      const tall = /[bdfhklt]/.test(letters);
      const tail = /[gjpqy]/.test(letters);
      return (box.max.y - box.min.y) * (0.47 / (0.47 + (tall ? 0.28 : 0) + (tail ? 0.25 : 0)));
    };
    for (const t of TITLES) expect(low(`book:${t}`, t), t).toBeGreaterThan(t.length > 6 ? 0.12 : 0.15);
    for (const p of parts) expect(low(`stone:${p}`, p), p).toBeGreaterThan(p.length > 1 ? 0.42 : 0.5);
  });

  it("hangs from the middle of its top, stands on the middle of its foot, or has its middle at the origin", () => {
    for (const name of [...named("banner:"), ...named("flag:")]) {
      const { min, max } = bounds(corners(look(name)));
      const { wide, high } = name.startsWith("banner") ? BANNER : FLAG;
      expect(max.y, name).toBeGreaterThanOrEqual(0);
      expect(max.y, name).toBeLessThan(0.12);
      expect(min.y, name).toBeCloseTo(-high, 1);
      expect(max.x, name).toBeCloseTo(-min.x, 3);
      expect(max.x - min.x, name).toBeGreaterThanOrEqual(wide - 0.001);
    }
    for (const name of named("book:")) {
      const { min, max } = bounds(corners(look(name)));
      expect(min.y, name).toBeCloseTo(0, 3);
      expect(max.y, name).toBeCloseTo(BOOK.high, 1);
      expect(max.x - min.x, name).toBeCloseTo(BOOK.wide, 1);
    }
    for (const name of named("tale:")) {
      expect(size(look(name)).x, name).toBeCloseTo(TALE.wide, 2);
      expect(bounds(corners(look(name))).getCenter(new THREE.Vector3()).y, name).toBeCloseTo(0, 2);
    }
  });

  it("hangs a shutter's leaf by its hinge, with its word on both sides", () => {
    for (const { left, right } of JOINED)
      for (const [word, side] of [[left, "left"], [right, "right"]] as const) {
        const leaf = look(`leaf:${word}:${side}`);
        const box = bounds(corners(leaf));
        // Shut, the left leaf reaches from its hinge to the middle of the window, and the right one the other way.
        expect(side === "left" ? box.min.x : -box.max.x, word).toBeGreaterThan(-0.02);
        expect(side === "left" ? box.max.x : -box.min.x, word).toBeCloseTo(LEAF.wide, 1);
        expect(box.min.y, word).toBeCloseTo(LEAF.low, 1);
        expect(box.max.y, word).toBeCloseTo(LEAF.high, 1);
        const written = facesOf(leaf).filter((face) => face.is(CLOTH.ink));
        const front = written.filter((face) => face.looks.z > 0.9);
        const back = written.filter((face) => face.looks.z < -0.9);
        expect(front.length, word).toBeGreaterThan(10);
        expect(back.length, word).toBe(front.length);
        expect(Math.min(...front.map((face) => face.middle.z)), word).toBeGreaterThan(Math.max(...back.map((face) => face.middle.z)));
      }
  });

  it("has one colour for all the banners to choose from: only their words tell them apart", () => {
    const cloths = new Set(rhymed.map((w) => [CLOTH.plum, CLOTH.rose, CLOTH.gold, CLOTH.moss, CLOTH.sky, CLOTH.coral].filter((c) => paintedIn(look(`banner:${w}`), c).length > 0).join()));
    expect(cloths.size).toBe(1);
  });
});

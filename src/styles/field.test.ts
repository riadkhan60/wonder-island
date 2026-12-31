/**
 * The screen in Friendship Field in every window: the four calls, the little
 * map, the name, what is said, and the button for the next picture. All of it
 * keeps clear of each other, of Milo's own buttons, and of the shapes that
 * everybody makes; the measures of words are those of the game's own letters.
 */
import { describe, expect, it } from "vitest";
import { callAll, fieldShot, lookFromAbove, newField, TOGETHER, type FieldState } from "@/game/chapter/field";
import { FIELD, FIELD_START } from "@/game/chapter/fieldPlaces";
import { shapePlaces } from "@/game/chapter/formations";
import { onScreen } from "@/game/logic/onScreen";
import { roomOn } from "@/components/ui/chapter/fieldView";
import { pixels, rulesAt, rulesFor, screenOf, styleRules, toldTo, type StyleRule } from "@/test/styles";
import { PLAIN, WINDOWS, everywhere, over, whatIsAlwaysThere, type Box, type Rim } from "@/test/windows";

/** Every rule for something that is on the screen in the field. */
const SHEETS = ["controls.css", "hud.css", "gala.css", "field.css"].flatMap(styleRules).filter(({ selector }) => /\.(ui|btn|gala__|field|said|pad__actions|talk-prompt)/.test(selector));
let found: { window: string; rules: readonly StyleRule[] } = { window: "", rules: [] };
function sheetsFor(wide: number, high: number): readonly StyleRule[] {
  const window = `${wide}x${high}`;
  if (found.window !== window) found = { window, rules: rulesFor(SHEETS, wide, high) };
  return found.rules;
}

/** How long the longest are, in letters as wide as they are high: a line that is said, one that is said while the field is seen from above, one that is said of a heart or a star, a name, "from …" under it, and the word on a button. */
const LONGEST = { said: 22.7, above: 18.3, shape: 16.5, name: 6.9, from: 10.2, word: 3.3 } as const;
/** By how much the longest of several rows is longer than its share, as words do not break in the middle. */
const ROWS = [1, 1.03, 1.06, 1.12, 1.2];
/** How wide the count is with everybody there: narrower on a small phone. */
const count = (wide: number) => (wide <= 391 ? 138 : 176);
const CALLS = 4;

interface Scene {
  touch: boolean;
  /** The field is seen from high above. */
  above?: boolean;
  /** Everybody has just made a heart or a star. */
  shape?: boolean;
  rim?: Rim;
}

/** Where everything is in the field, from the stylesheets alone: worked out once for each window. */
const known = new Map<string, ReturnType<typeof workedOut>>();
function fieldOn(wide: number, high: number, { touch, above = false, shape = false, rim = PLAIN }: Scene) {
  const window = JSON.stringify([wide, high, touch, above, shape, rim]);
  let all = known.get(window);
  if (!all) known.set(window, (all = workedOut(wide, high, { touch, above, shape, rim })));
  return all;
}

function workedOut(wide: number, high: number, { touch, above, shape, rim }: Required<Scene>) {
  const sheets = sheetsFor(wide, high);
  const { isRoot, isPart } = screenOf(".field", { "[data-touch]": touch, "[data-above]": above });
  const rules = rulesAt(sheets, wide, high);
  const names: Record<string, string | number> = { "safe-left": rim.left, "safe-top": rim.top, "safe-right": rim.right, "safe-bottom": rim.bottom, "100%": wide };
  for (const [name, says] of [...Object.entries(rules[".ui"]), ...Object.entries(toldTo(sheets, wide, high, isRoot))]) if (name.startsWith("--")) names[name.slice(2)] = says;
  const px = (length: string | undefined) => pixels(length ?? "0px", wide, high, names);
  const told = (...what: string[]) => toldTo(sheets, wide, high, isPart(what));
  /** From where to where something reaches along one way: held at both edges, or at one of them and so big. */
  const reach = (says: Record<string, string>, way: "inline" | "block", size?: number): [number, number] => {
    const all = way === "inline" ? wide : high;
    const [from, to] = ["start", "end"].map((end) => says[`inset-${way}-${end}`]).map((value) => (value === undefined || value === "auto" ? null : px(value)));
    if (from !== null && to !== null) return [from, all - to];
    if (size === undefined || (from === null && to === null)) throw new Error(`${wide}x${high}: nothing says where it is`);
    return from !== null ? [from, from + size] : [all - to! - size, all - to!];
  };
  const box = ([left, right]: [number, number], [top, bottom]: [number, number]): Box => ({ left, top, right, bottom });

  // The four calls, in a row or in a column: with too little height in a column they give way, all alike.
  const tile = told(".btn", ".field__call");
  const [tileWide, wanted, drop, border, padding] = [tile["inline-size"], tile["block-size"], tile["--drop"], tile.border ?? "", tile["padding-inline-start"]].map((one) => (one === tile.border ? parseFloat(one) : px(one)));
  const letters = px(told(".field__word")["font-size"]);
  const row = told(".field__calls");
  const gap = px(row.gap);
  const inColumn = row["flex-direction"] === "column";
  const room = box(reach(row, "inline", tileWide), reach(row, "block", wanted + drop));
  const tileHigh = inColumn ? Math.min(wanted, (room.bottom - room.top - (CALLS - 1) * gap) / CALLS - drop) : wanted;
  const long = CALLS * (inColumn ? tileHigh + drop : tileWide) + (CALLS - 1) * gap;
  const middle = (room.left + room.right) / 2;
  const calls: Box = inColumn ? { ...room, top: room.bottom - long } : { ...room, left: middle - long / 2, right: middle + long / 2 };

  const next = told(".btn", ".field__again");
  const again = box(reach(next, "inline", px(next["inline-size"])), reach(next, "block", px(next["block-size"]) + px(next["--drop"])));
  const mapSays = told(".field__map");
  const mapWide = px(mapSays["inline-size"]);
  // With the edge that it stands on.
  const map = box(reach(mapSays, "inline", mapWide), reach(mapSays, "block", px(mapSays["block-size"]) + 5));

  // The plate of the party, in the room that is left for it.
  const nameSays = told(".field__name");
  const nameAt = box(reach(nameSays, "inline"), reach(nameSays, "block", 65));
  const [plate, face, who, from, island] = [".gala__plate", ".gala__plate .face", ".gala__who b", ".gala__from", ".gala__island"].map((what) => toldTo(sheets, wide, high, (selector) => selector === what || selector === `.field__name ${what}`));
  const plateGap = px(plate.gap);
  const plateWide =
    2 * px(plate["padding-inline-start"]) +
    px(face["inline-size"]) +
    plateGap +
    Math.max(LONGEST.name * px(who["font-size"]), LONGEST.from * px(from["font-size"])) +
    (island.display === "none" ? 0 : plateGap + px(island["inline-size"]) + px(island["margin-inline-end"]));

  // What is said, on as many rows as it takes.
  const saidSays = told(".said", ".field__said");
  const words = toldTo(sheets, wide, high, isPart([".said", ":is(.cheer, .said)", ".field__said"], true));
  const size = px(words["font-size"]);
  const sides = px(words["padding-inline-start"]) + px(words["padding-inline-end"]) + 2 * parseFloat(words["border-width"] ?? words.border);
  const aside = px(words["margin-inline-start"]) + px(words["margin-inline-end"]);
  const most = saidSays["max-inline-size"];
  const [saidLeft, saidRight] = reach(saidSays, "inline", most && most !== "none" ? px(most) : undefined);
  const broad = saidRight - saidLeft - sides - aside;
  const line = (above ? LONGEST.above : shape ? LONGEST.shape : LONGEST.said) * size;
  const rows = ROWS.findIndex((more, n) => (line / (n + 1)) * more <= broad) + 1 || 9;
  const tall = rows * px(`calc(${words["line-height"]} * ${size}px)`) + px(words["padding-block-start"]) + px(words["padding-block-end"]) + 2 * parseFloat(words["border-width"] ?? words.border) + px(words["margin-block-start"]) + px(words["margin-block-end"]);
  // As wide as its longest row, in the middle of its room or at its beginning.
  const taken = Math.min(broad, (line / rows) * (ROWS[rows - 1] ?? 1)) + sides + aside;
  const saidFrom = saidSays["text-align"] === "start" ? saidLeft : (saidLeft + saidRight - taken) / 2;
  const said = box([saidFrom, saidFrom + taken], reach(saidSays, "block", tall));

  // What is left for a shape, whatever else is going on: the camera is told so.
  const free = told(".field__room");
  const forShapes = box(reach(free, "inline"), reach(free, "block"));

  const prompt = high - px(rules[".ui:has(> .field) > .talk-prompt"]?.["inset-block-end"] ?? "0px");
  return {
    calls,
    inColumn,
    tile: { wide: tileWide, high: tileHigh, inside: tileWide - 2 * border - 2 * padding, letters },
    squeezed: inColumn ? 0 : long - (room.right - room.left),
    again,
    map,
    name: nameAt,
    plateWide,
    said,
    rows,
    // In a low window both have one place: what is said is read first.
    takesTurns: rules[".field__name:has(~ .field__said > span)"]?.opacity === "0",
    prompt,
    forShapes,
    ...whatIsAlwaysThere(sheets, wide, high, rim, count(wide)),
  };
}

/** What each of the things in one list stands over in another. */
const clashes = (what: string, one: Record<string, Box>, others: Record<string, Box>): string[] =>
  Object.entries(one).flatMap(([name, box]) => Object.entries(others).flatMap(([other, there]) => (name !== other && over(box, there) ? [`${what}: ${name} over ${other}`] : [])));

describe("the screen in Friendship Field", () => {
  it("has a place for each thing in every window, clear of all the others and of Milo's own buttons", () => {
    const wrong: string[] = [];
    for (const { wide, high, touch, rim, name } of everywhere()) {
      const { calls, again, map, name: plate, said, stick, jump, talk, pause, counter, squeezed, takesTurns } = fieldOn(wide, high, { touch, rim });
      if (squeezed > 0.5) wrong.push(`${name}: no room for ${squeezed.toFixed(0)} of the calls`);
      const own = { calls, again, map, plate, said };
      const his: Record<string, Box> = touch ? { pause, counter, stick, jump, talk } : { pause, counter };
      wrong.push(...clashes(name, own, his), ...clashes(name, own, own).filter((clash) => !(takesTurns && /(plate over said|said over plate)$/.test(clash))));
      for (const [what, box] of Object.entries(own)) if (box.left < rim.left - 0.5 || box.right > wide - rim.right + 0.5 || box.top < rim.top - 0.5 || box.bottom > high - rim.bottom + 0.5) wrong.push(`${name}: ${what} over the rim`);
    }
    expect(wrong).toEqual([]);
  });

  it("has buttons that a small finger finds, with a gap between them, and a word on each that can be read", () => {
    const wrong: string[] = [];
    for (const { wide, high, touch, rim, name } of everywhere()) {
      const { tile, map, calls, inColumn } = fieldOn(wide, high, { touch, rim });
      const least = wide >= 640 || high >= 640 ? 60 : 52;
      if (Math.min(tile.wide, tile.high) < least) wrong.push(`${name}: ${tile.wide.toFixed(0)}x${tile.high.toFixed(0)}`);
      if (map.right - map.left < 56) wrong.push(`${name}: the map is ${(map.right - map.left).toFixed(0)}`);
      const between = ((inColumn ? calls.bottom - calls.top : calls.right - calls.left) - CALLS * (inColumn ? tile.high : tile.wide)) / (CALLS - 1);
      if (between < 5) wrong.push(`${name}: ${between.toFixed(1)} between them`);
      if (tile.letters < 15) wrong.push(`${name}: letters of ${tile.letters.toFixed(1)}`);
      if (LONGEST.word * tile.letters > tile.inside + 0.5) wrong.push(`${name}: ${(LONGEST.word * tile.letters).toFixed(0)} of word on ${tile.inside.toFixed(0)}`);
    }
    expect(wrong).toEqual([]);
  });

  it("has them in a row at the foot, and in a column by the right thumb where they would hide everybody who runs after Milo", () => {
    for (const [wide, high] of WINDOWS) {
      const [touch, keys] = [true, false].map((is) => fieldOn(wide, high, { touch: is }));
      expect(keys.inColumn, `${wide}x${high}`).toBe(false);
      expect(touch.inColumn, `${wide}x${high}`).toBe(high > wide || (high === wide && touch.inColumn));
      if (touch.inColumn) expect(touch.calls.left, `${wide}x${high}`).toBeGreaterThan(0.76 * wide);
    }
  });

  it("has the whole of a name on its plate on one line each, wherever a phone or a tablet is held", () => {
    for (const { wide, high, touch, rim, name } of everywhere()) {
      const { name: room, plateWide } = fieldOn(wide, high, { touch, rim });
      expect(plateWide, name).toBeLessThanOrEqual(room.right - room.left + (rim === PLAIN ? 1 : 0));
    }
  });

  it("says what there is to say on a few lines", () => {
    for (const { wide, high, touch, rim, name } of everywhere()) for (const above of [false, true]) {
      expect(fieldOn(wide, high, { touch, rim, above }).rows, `${name}${above ? ", from above" : ""}`).toBeLessThanOrEqual(wide < 700 || above ? 4 : 3);
    }
  });

  it("leaves most of the picture free on a phone: a name and what is said take turns in one place, under the count or beside it", () => {
    for (const { wide, high, touch, rim, name } of everywhere()) {
      if (high > wide ? wide >= 768 : high > 496) continue;
      const { name: plate, said, takesTurns } = fieldOn(wide, high, { touch, rim });
      expect(takesTurns, name).toBe(true);
      expect(Math.abs(said.top - plate.top), name).toBeLessThan(6);
      expect(said.bottom, name).toBeLessThan(high > wide ? rim.top + 155 + (wide <= 350 ? 40 : 0) : rim.top + 78);
    }
  });

  it("has “Fly” over the calls when he stands at the balloon", () => {
    for (const { wide, high, touch, rim, name } of everywhere([false])) {
      const { prompt, calls } = fieldOn(wide, high, { touch, rim });
      // The keys on them stick out a little.
      expect(prompt, name).toBeLessThanOrEqual(calls.top - 12);
      // And it is well below the words.
      expect(prompt - 70, name).toBeGreaterThan(fieldOn(wide, high, { touch, rim }).said.bottom);
    }
  });
});

/** A visit when everybody has come, seen the same way as he came. */
const together: FieldState = { ...newField(0, 0, false), stage: "together", now: 40, since: 6, still: 2 };

describe("what everybody makes together", () => {
  it("is seen as a whole: no part of a shape is behind a button or behind what is said of it, or cut off by the rim, in any window", () => {
    const wrong: string[] = [];
    for (const { wide, high, touch, rim, name } of everywhere()) {
      const { calls, map, stick, jump, pause, counter, forShapes, said } = fieldOn(wide, high, { touch, rim, shape: true });
      const inTheWay: Record<string, Box> = touch ? { said, calls, map, stick, jump, pause, counter } : { said, calls, map, pause, counter };
      const room = roomOn({ left: 0, top: 0, width: wide, height: high }, { ...forShapes, width: forShapes.right - forShapes.left, height: forShapes.bottom - forShapes.top })!;
      let field = { ...together };
      for (let n = 0; n < 4; n++) {
        field = callAll({ ...field, now: field.now + 20 }, "shape", Math.PI).state;
        const shape = field.call!.shape!;
        // When the camera has come to rest over it.
        const shot = fieldShot({ ...field, now: field.now + 5 }, wide / high, false, room)!;
        const hidden = new Set<string>();
        let [top, bottom, left, right] = [high, 0, wide, 0];
        for (const { x, z } of shapePlaces(shape)) for (const y of [0.3, 2, 2.5]) {
          const at = onScreen({ x, y: FIELD_START.y + y, z }, shot, wide / high);
          const [across, down] = [((1 + at.x) / 2) * wide, ((1 - at.y) / 2) * high];
          for (const [what, box] of Object.entries(inTheWay)) if (across > box.left && across < box.right && down > box.top && down < box.bottom) hidden.add(what);
          if (down < rim.top) hidden.add("the rim");
          [top, bottom, left, right] = [Math.min(top, down), Math.max(bottom, down), Math.min(left, across), Math.max(right, across)];
        }
        if (hidden.size) wrong.push(`${name}: the ${shape} behind ${[...hidden].join(", ")}`);
        // More than two hundred animals: each of them has to be seen as somebody.
        const big = Math.max(right - left, bottom - top);
        if (big < 0.43 * Math.min(wide, high)) wrong.push(`${name}: the ${shape} is little: ${big.toFixed(0)}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("the big picture is seen as a whole too, beside what is said of it", () => {
    const wrong: string[] = [];
    const seen = { ...lookFromAbove(together).state, stage: "looks" as const, now: 40 + TOGETHER.rises };
    for (const { wide, high, touch, rim, name } of everywhere([true])) {
      // A round picture leaves its corners free, but not in a little window that is about as wide as it is high: there the words are over its rim until they have been read.
      const [longer, shorter] = [Math.max(wide, high), Math.min(wide, high)];
      if (longer < 1024 && longer < 1.58 * shorter) continue;
      const { said, pause } = fieldOn(wide, high, { touch, rim, above: true });
      const shot = fieldShot(seen, wide / high)!;
      for (let way = 0; way < 6.28; way += 0.01) {
        const at = onScreen({ x: FIELD.flowers * Math.sin(way), y: 0, z: FIELD.flowers * Math.cos(way) }, shot, wide / high);
        const [across, down] = [((1 + at.x) / 2) * wide, ((1 - at.y) / 2) * high];
        const box = [said, pause].findIndex(({ left, right, top, bottom }) => across > left + 2 && across < right - 2 && down > top + 2 && down < bottom - 2);
        if (box >= 0) {
          wrong.push(`${name}: ${["what is said", "Pause"][box]}`);
          break;
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});

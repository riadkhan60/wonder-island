/** The party of the last chapter on every screen: the name, what is said, the room for the arrow, Milo's own buttons, and the last card. */
import { describe, expect, it } from "vitest";
import { CAMERA } from "@/game/config/player";
import { orbit } from "@/game/logic/cameraGlide";
import { onScreen } from "@/game/logic/onScreen";
import { PARTY_ROOMS } from "@/test/partyRooms";
import { partsOf, pixels, rulesAt, rulesFor, styleRules, toldTo, type StyleRule } from "@/test/styles";

/** Every rule for something that is on the screen at the party. */
const SHEETS = ["hud.css", "chapter.css", "gala.css"].flatMap(styleRules).filter(({ selector }) => /\.(ui|gala|said|lead-|pad__actions|finale)/.test(selector));
/** Those for one window, found once for all that is looked at in it. */
let found: { window: string; rules: readonly StyleRule[] } = { window: "", rules: [] };
function sheetsFor(wide: number, high: number): readonly StyleRule[] {
  const window = `${wide}x${high}`;
  if (found.window !== window) found = { window, rules: rulesFor(SHEETS, wide, high) };
  return found.rules;
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** What the screen itself keeps free at its rim, in pixels: a notch, and the bar at its foot. */
type Rim = Readonly<Box>;
const PLAIN: Rim = { left: 12, top: 12, right: 12, bottom: 12 };
/** Without a notch, and with one: only long phones have that. */
const rims = (wide: number, high: number): Rim[] => {
  if (wide >= Math.max(780, 1.9 * high)) return [PLAIN, { left: 47, top: 12, right: 47, bottom: 21 }];
  return high >= Math.max(780, 1.9 * wide) ? [PLAIN, { left: 12, top: 47, right: 12, bottom: 21 }] : [PLAIN];
};

/** The count at its widest and Pause, with the edge they stand on, as measured. */
const COUNT = { wide: 220, high: 60 + 5 };
/** With a keyboard: how high up "Talk to ..." reaches, over the card of keys, from where the screen may be used. */
const TALK_KEYS = 155;
/** The longest line that is said there on one row, in letters as wide as they are high; and by how much the longest of several rows is longer than its share, as words do not break in the middle. */
const CALL = 24.5;
const ROWS = [1, 1.03, 1.06, 1.12, 1.2];

interface Scene {
  touch: boolean;
  /** Milo is with somebody whose name is on the plate. */
  named?: boolean;
  /** The photograph is being taken. */
  taking?: boolean;
  /** Something is being said, on as many rows as it takes. */
  saying?: boolean;
  rim?: Rim;
}

/** Where everything is at the party, from the stylesheets alone. */
function partyOn(wide: number, high: number, { touch, named = false, taking = false, saying = false, rim = PLAIN }: Scene) {
  const sheets = sheetsFor(wide, high);
  const is = { "[data-touch]": touch, "[data-taking]": taking, ":has(.gala__plate)": named };
  const isGala = (selector: string) => {
    if (!/^\.gala(?![\w-])/.test(selector)) return false;
    const more = selector.slice(5);
    const asked = more.match(/:not\((?:\[[\w-]+\]|:has\([^()]*\))\)|\[[\w-]+\]/g) ?? [];
    return asked.join("") === more && asked.every((one) => (one.startsWith(":not(") ? !is[one.slice(5, -1) as keyof typeof is] : is[one as keyof typeof is]));
  };
  /** Whether a selector is for a part of the party's screen, or for the span in it. */
  const inGala = (what: readonly string[], span = false) => (selector: string) => {
    const parts = partsOf(selector);
    if (span && !/^span(\[data-long\])?$/.test(parts.pop() ?? "")) return false;
    const last = parts.pop();
    return last !== undefined && what.includes(last) && parts.length < 2 && parts.every(isGala);
  };
  const gala = toldTo(sheets, wide, high, isGala);
  const inner = { wide: wide - rim.left - rim.right, high: high - rim.top - rim.bottom };
  const names: Record<string, string | number> = { "pause-size": 60, "100%": inner.wide };
  for (const [name, says] of [...Object.entries(rulesAt(sheets, wide, high)[".ui"]), ...Object.entries(gala)]) if (name.startsWith("--")) names[name.slice(2)] = says;
  const px = (length: string) => pixels(length, wide, high, names);

  const side = (says: Record<string, string>, name: string) => px(says[name] ?? "0px");
  /** What a thing keeps free round it, and what is between its edge and the words on it. */
  const round = (says: Record<string, string>, way: "inline" | "block") =>
    (["margin", "padding"] as const).reduce((sum, what) => sum + side(says, `${what}-${way}-start`) + side(says, `${what}-${way}-end`), 0) + 2 * parseFloat(says["border-width"] ?? says["border"] ?? "0");

  // The words on their plate, in the room that their row leaves them.
  const words = toldTo(sheets, wide, high, inGala([".said", ".gala__said"]));
  const plate = toldTo(sheets, wide, high, inGala([".said", ":is(.cheer, .said)", ".gala__said"], true));
  const letters = px(plate["font-size"]);

  const [rows, columns] = gala["grid-template"].split(/ \/ (?=[^"]*$)/);
  const lines = [...rows.matchAll(/"([^"]+)"\s*([^"]*)/g)].map(([, places, size]) => ({ places: places.split(" "), size: size.trim() }));
  /** How big each part of a grid is; those that take a share divide what is left. */
  const share = (sizes: string[], all: number, gap: number, content: (i: number) => number) => {
    const known = sizes.map((size, i) => {
      const own = size.replace(/^var\(--(gala-strip)\)$/, (_, name: string) => String(names[name]));
      const fr = /^minmax\(0, ([\d.]+)fr\)$|^minmax\(0, 1fr\)$/.exec(own);
      if (fr) return { fr: Number(fr[1] ?? 1), size: 0 };
      const least = /^minmax\((.*), auto\)$/.exec(own);
      return { fr: 0, size: least ? Math.max(px(least[1]), content(i)) : own === "auto" ? content(i) : px(own) };
    });
    const left = all - gap * (sizes.length - 1) - known.reduce((sum, { size }) => sum + size, 0);
    const parts = known.reduce((sum, { fr }) => sum + fr, 0);
    return known.map(({ fr, size }) => (fr ? (Math.max(0, left) * fr) / parts : size));
  };
  const across = share(partsOf(columns), inner.wide, px(gala["column-gap"]), () => 0);
  const placed = (place: string) => {
    const row = lines.findIndex(({ places }) => places.includes(place));
    if (row < 0) return null;
    const [first, last] = [lines[row].places.indexOf(place), lines[row].places.lastIndexOf(place)];
    const before = (n: number) => across.slice(0, n).reduce((sum, size) => sum + size + px(gala["column-gap"]), 0);
    return { row, last: lines.findLastIndex(({ places }) => places.includes(place)), left: rim.left + before(first), right: rim.left + before(last) + across[last] };
  };
  const [saidAt, roomAt] = [placed("said")!, placed("room")!];
  const free = saidAt.right - saidAt.left - round(words, "inline") - round(plate, "inline");
  const count = saying ? ROWS.findIndex((more, n) => ((CALL * letters) / (n + 1)) * more <= free) + 1 || 9 : 0;
  // Its place is always there, and the edge over it.
  const tall = round(words, "block") + (count && count * px(`calc(${plate["line-height"]} * ${letters}px)`) + round(plate, "block"));
  const down = share(lines.map(({ size }) => size), inner.high, 0, (i) => (lines[i].places.includes("said") ? tall : 0));
  const top = (row: number) => rim.top + down.slice(0, row).reduce((sum, size) => sum + size, 0);

  const margin = toldTo(sheets, wide, high, inGala([".lead-room"]));
  // Its own place in the grid, or from the row of another one down to that.
  const from = margin["grid-area"].split(" / ");
  const room: Box = {
    left: roomAt.left + side(margin, "margin-inline-start"),
    right: roomAt.right - side(margin, "margin-inline-end"),
    top: top(from.length > 1 ? placed(from[0])!.row : roomAt.row) + side(margin, "margin-block-start"),
    bottom: top(roomAt.last + 1) - side(margin, "margin-block-end"),
  };
  const said: Box = { left: saidAt.left + side(words, "margin-inline-start"), right: saidAt.right - side(words, "margin-inline-end"), top: top(saidAt.row) + side(words, "margin-block-start"), bottom: top(saidAt.row) + tall };
  // Whatever has no place of its own in the grid would make it bigger than it is.
  const nameAt = toldTo(sheets, wide, high, inGala([".gala__name"]))["grid-area"];
  const homeless = lines.some(({ places }) => places.includes(nameAt)) ? null : nameAt;
  const nameIn = placed(nameAt);
  const name: Box | null = named && nameIn ? { left: nameIn.left, right: nameIn.right, top: top(nameIn.row), bottom: top(nameIn.row) + COUNT.high } : null;

  // Milo's own buttons (see PlayControls).
  const stickSize = px("var(--stick-size)");
  const foot = high - rim.bottom - 9.6;
  const stick: Box = { left: rim.left + 12, right: rim.left + 12 + stickSize, top: foot - 8 - stickSize, bottom: foot - 8 + 4 };
  const jump: Box = { left: wide - rim.right - 9.6 - 92, right: wide - rim.right - 9.6, top: foot - 92, bottom: foot + 8 };
  const straight = rulesAt(sheets, wide, high)[".pad__actions"]["flex-direction"] === "column";
  const talk: Box = straight
    ? { left: jump.left + 10, right: jump.right - 10, top: jump.top - 9.6 - 72, bottom: jump.top - 9.6 + 8 }
    : { left: jump.left - 12.8 - 72, right: jump.left - 12.8, top: foot - 68 - 72, bottom: foot - 68 + 8 };
  const pause: Box = { left: wide - rim.right - 60, right: wide - rim.right, top: rim.top, bottom: rim.top + COUNT.high };
  const counter: Box = { left: rim.left, right: rim.left + COUNT.wide, top: rim.top, bottom: rim.top + COUNT.high };
  return { room, said, lines: count, letters, homeless, name, stick, jump, talk, pause, counter };
}

/** Every window from the smallest phone to a big desktop, a step at a time and at every edge where the layout changes. */
const WINDOWS = [320, 340, 350, 352, 360, 375, 390, 412, 430, 480, 540, 568, 600, 640, 667, 690, 700, 740, 767, 768, 800, 832, 844, 895, 896, 932, 960, 1024, 1180, 1280, 1440, 1920].flatMap((wide) =>
  [304, 320, 360, 375, 390, 414, 416, 417, 430, 496, 497, 540, 560, 568, 600, 620, 623, 624, 640, 667, 700, 720, 768, 844, 900, 932, 1024, 1080, 1180, 1366]
    // Nobody has a window that is little in both ways, nor a strip of one.
    .filter((high) => (high > wide ? high >= 560 && high <= 2.4 * wide : wide >= 568 && high >= 0.4 * wide - 60))
    .map((high) => [wide, high] as const),
);

const over = (a: Box, b: Box) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;

/** Every window, by touch and with keys, and with a notch where there may be one. */
const everywhere = function* (hands: readonly boolean[] = [true, false]) {
  for (const [wide, high] of WINDOWS) for (const touch of hands) for (const rim of rims(wide, high)) {
    yield { wide, high, touch, rim, name: `${wide}x${high} ${touch ? "by touch" : "with keys"}${rim === PLAIN ? "" : " beside a notch"}` };
  }
};

describe("the screen at the party", () => {
  it("leaves the arrow the room that was measured for it", () => {
    const wrong: string[] = [];
    for (const { wide, high, touch, when, ...box } of PARTY_ROOMS) {
      const { room, homeless } = partyOn(wide, high, { touch, taking: when === "missing", saying: when !== "waits" });
      const name = `${when} ${wide}x${high} ${touch ? "by touch" : "with keys"}`;
      for (const side of ["left", "right", "top", "bottom"] as const) if (Math.abs(room[side] - box[side]) > 1.5) wrong.push(`${name}: ${side} ${room[side].toFixed(0)}, not ${box[side]}`);
      if (homeless) wrong.push(`${name}: no place for ${homeless}`);
    }
    expect(wrong).toEqual([]);
  });

  it("the room for the arrow keeps clear of the count, Pause, the stick and the buttons, in every window and beside a notch", () => {
    const wrong: string[] = [];
    for (const { wide, high, touch, rim, name } of everywhere()) for (const now of ["free", "named", "taking"]) {
      const { room, stick, jump, talk, pause, counter, ...there } = partyOn(wide, high, { touch, taking: now === "taking", named: now === "named", rim });
      const what = `${name}, ${now}`;
      const taking = now === "taking";
      if (over(room, pause)) wrong.push(`${what}: Pause`);
      if (there.name && over(room, there.name)) wrong.push(`${what}: the name`);
      if (!taking && over(room, counter)) wrong.push(`${what}: the count`);
      if (touch) for (const [one, box] of Object.entries({ stick, jump, talk })) if (over(room, box)) wrong.push(`${what}: ${one}`);
      if (!touch && room.bottom > high - rim.bottom - TALK_KEYS) wrong.push(`${what}: "Talk to …"`);
    }
    expect(wrong).toEqual([]);
  });

  it("the arrow has the place between the count and Pause as well on a phone held sideways, as long as nobody's name stands there", () => {
    for (const [wide, high] of [[844, 390], [932, 430], [667, 375], [640, 360], [568, 320]]) {
      const [free, named] = [false, true].map((is) => partyOn(wide, high, { touch: true, named: is }).room);
      expect(free.top, `${wide}x${high}`).toBe(12);
      expect(named.top, `${wide}x${high}`).toBe(88);
      // It is as big as it was in every other way, but for what the count takes of it.
      expect(free, `${wide}x${high}`).toMatchObject({ right: named.right, bottom: named.bottom });
      expect(free.right - free.left, `${wide}x${high}`).toBeGreaterThan(100);
    }
  });

  it("what is said keeps clear of all that too, and of Milo, who stands in the middle", () => {
    const wrong: string[] = [];
    for (const { wide, high, touch, rim, name } of everywhere()) for (const now of ["free", "named", "taking"]) {
      const taking = now === "taking";
      const { said, lines, room, stick, jump, talk, pause, counter, ...there } = partyOn(wide, high, { touch, taking, named: now === "named", saying: true, rim });
      const what = `${name}, ${now}`;
      // In the lowest windows with a keyboard they are there by turns.
      if (there.name && !(high <= 416 && !touch) && over(said, there.name)) wrong.push(`${what}: the name`);
      if (lines > (wide < 640 ? 4 : 3)) wrong.push(`${what}: ${lines} lines`);
      if (over(said, room)) wrong.push(`${what}: the arrow`);
      if (over(said, pause)) wrong.push(`${what}: Pause`);
      if (!taking && over(said, counter)) wrong.push(`${what}: the count`);
      if (touch) for (const [one, box] of Object.entries({ stick, jump, talk })) if (over(said, box)) wrong.push(`${what}: ${one}`);
      const aspect = wide / high;
      const camera = orbit({ x: 0, y: CAMERA.targetHeight, z: 0 }, Math.PI, 0.22, aspect < 1 ? CAMERA.portraitDistance : CAMERA.distance, { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 });
      const at = (y: number) => ((1 - onScreen({ x: 0, y, z: 0 }, camera, aspect).y) / 2) * high;
      const milo: Box = { left: wide / 2 - 12, right: wide / 2 + 12, top: at(1.85), bottom: at(0) - 4 };
      if (over(said, milo)) wrong.push(`${what}: Milo by ${(Math.min(said.bottom, milo.bottom) - Math.max(said.top, milo.top)).toFixed(0)}`);
    }
    expect(wrong).toEqual([]);
  });

  it("all that is said is set in letters that can be read", () => {
    for (const [wide, high] of WINDOWS) {
      const rules = rulesAt(sheetsFor(wide, high), wide, high);
      for (const selector of [".gala__said span", ".gala__who b", ".gala__from"]) {
        const size = rules[selector]?.["font-size"];
        if (size) expect(pixels(size, wide, high), `${selector} on ${wide}x${high}`).toBeGreaterThanOrEqual(15);
      }
    }
  });
});

describe("the last card", () => {
  it("has a big photograph on it and room for a few names at a time, in every window", () => {
    const wrong: string[] = [];
    for (const { wide, high, rim, name } of everywhere([true])) {
      // The card is as high as the window, or as wide; a notch takes nothing from it.
      if (rim !== PLAIN) continue;
      const rules = rulesAt(sheetsFor(wide, high), wide, high);
      const [card, photo] = [rules[".finale"], rules[".finale__photo"]];
      const [padUp, padSide] = partsOf(card.padding).map((one) => pixels(one, wide, high));
      const tall = high - 2.4 * 16;
      const inside = Math.min(80 * 16, wide - 24) - 2 * padSide;
      const names = { "finale-high": tall, "finale-other": card["--finale-other"], "100%": inside };
      const columns = partsOf(card["grid-template"].split(" / ")[1]);
      const beside = columns.length === 2;
      const line = (selector: string) => 1.15 * pixels(rules[selector]["font-size"], wide, high);
      const button = pixels(rules[".finale__back .btn"]["min-block-size"], wide, high) + 16;
      const rest = 2 * padUp + line(".finale__title") + line(".finale__thanks") + button;
      const [, least] = /names" minmax\(([\w.]+), 1fr\)/.exec(card["grid-template"])!;
      const across = pixels(beside ? columns[0] : photo["inline-size"], wide, high, names);
      const print = (2 / 3) * (across - 12.8) + 12.8;
      // Beside the photograph the card is as high as that, or as what stands beside it.
      const whole = beside ? Math.min(tall, Math.max(print + 2 * padUp, rest + pixels(least, wide, high))) : tall;
      const left = whole - rest - (beside ? 0 : print + 15);
      if (left < 118) wrong.push(`${name}: ${left.toFixed(0)} for the names`);
      if (across < Math.min(270, 0.42 * wide)) wrong.push(`${name}: the photograph is ${across.toFixed(0)} wide`);
      if (print + 2 * padUp > tall) wrong.push(`${name}: the photograph is ${print.toFixed(0)} high`);
      if (beside && inside - across < 180) wrong.push(`${name}: ${(inside - across).toFixed(0)} beside the photograph`);
    }
    expect(wrong).toEqual([]);
  });

  it("shows a name that is reached with the Tab key with all of its ring, clear of where the names fade away", () => {
    const names = rulesAt(SHEETS, 640, 360)[".finale__credits"];
    const px = (length: string) => pixels(length, 640, 360);
    const [, fadesIn, fadesOut] = /transparent, #000 ([\w.]+) calc\(100% - ([\w.]+)\), transparent/.exec(names["mask-image"])!;
    // How far the ring goes round a button (see theme.css).
    const { outline, "outline-offset": off } = styleRules("theme.css").find(({ selector }) => selector.endsWith(":focus-visible"))!.says;
    const ring = parseFloat(outline) + parseFloat(off);
    expect(ring).toBeGreaterThan(5);
    const [over, under] = partsOf(names["scroll-padding-block"]).map(px);
    expect(over).toBeGreaterThanOrEqual(px(fadesIn) + ring);
    expect(under).toBeGreaterThanOrEqual(px(fadesOut) + ring);
    // Even where the list is at its lowest there is the room for one between them.
    expect(over + under + px(rulesAt(SHEETS, 640, 360)[".finale__one"]["min-block-size"])).toBeLessThan(118);
  });
});

describe("the arrow in the last chapter", () => {
  it("nods the way it points", () => {
    const nods = Object.fromEntries(
      (["left", "right", "up", "down"] as const).map((way) => {
        const says = toldTo(SHEETS, 844, 390, (selector) => selector === ".lead-arrow" || selector === `.lead-arrow[data-way="${way}"]`);
        return [way, [says["--nod-x"], says["--nod-y"]].map(Number)];
      }),
    );
    expect(nods).toEqual({ left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] });
  });
});

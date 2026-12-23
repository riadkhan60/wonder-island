import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { written } from "@/game/logic/lettering";
import { startBanners } from "@/game/logic/rhymeBanners";

const css = readFileSync("src/styles/castle.css", "utf8");

/** The number of rem after `name:` wherever it is set in some CSS. */
const rems = (name: string, from: string) => [...from.matchAll(new RegExp(`${name}:\\s*(-?[\\d.]+)rem`, "g"))].map((match) => Number(match[1]));

describe("the card of the castle's games", () => {
  it("lights the speaker with a ring that stays off the words beside it, however close they come", () => {
    const [rule] = css.match(/\.castle-card \.btn\[data-hint\] \{[^}]*\}/) ?? [""];
    const [glow] = css.match(/@keyframes card-glow \{[\s\S]*?\n {2}\}/) ?? [""];
    const wide = rems("outline-width", rule);
    // Standing still, and at the wide end of its slow glow.
    const off = [...rems("outline-offset", rule), ...rems("outline-offset", glow)];
    expect(wide).toHaveLength(1);
    expect(off).toHaveLength(2);
    expect(css).toMatch(/\.castle-card \.btn\[data-hint\] \{\s*animation-name: card-glow;/);
    const apart = rems("--apart", css);
    expect(apart.length).toBeGreaterThan(2);
    expect(wide[0] + Math.max(...off)).toBeLessThanOrEqual(Math.min(...apart));
  });

  it("puts the arrow where the friend's face was on a narrow phone, so that an order keeps its lines when help comes", () => {
    expect(at(320, 640)['.castle-card:has(> .task__way) > .castle-card__face']).toEqual({ display: "none" });
    expect(at(430, 932)[".castle-card > .task__way"]).toMatchObject({ "grid-area": "1 / 1", "margin-inline-start": "0" });
    // Wider screens have room for both.
    for (const [wide, high] of [[640, 360], [844, 390], [1280, 720]]) {
      expect(at(wide, high)['.castle-card:has(> .task__way) > .castle-card__face']).toBeUndefined();
      expect(at(wide, high)[".castle-card > .task__way"]["grid-column"]).toBe("3");
    }
  });
});

type Rules = Record<string, Record<string, string>>;

/** Every rule of the stylesheet, with the screens it is for. */
const RULES = ((): { screens: string[]; selector: string; says: Record<string, string> }[] => {
  const found: { screens: string[]; selector: string; says: Record<string, string> }[] = [];
  const open: string[] = [];
  let text = "";
  for (const piece of css.replace(/\/\*[\s\S]*?\*\//g, "").split(/([{}])/)) {
    if (piece === "{") open.push(text.trim().replace(/\s+/g, " "));
    else if (piece === "}") {
      const selector = open.pop()!;
      const lines = text.split(";").filter((line) => line.includes(":"));
      const says = Object.fromEntries(lines.map((line) => [line.slice(0, line.indexOf(":")).trim(), line.slice(line.indexOf(":") + 1).trim().replace(/\s+/g, " ")]));
      if (!selector.startsWith("@") && open.every((outer) => /^@(media|layer)/.test(outer))) found.push({ screens: open.filter((outer) => outer.startsWith("@media")), selector, says });
    }
    text = piece;
  }
  return found;
})();

/** Whether a screen so wide and high, in pixels, is one of those a rule is for. */
const isFor = (screens: string, wide: number, high: number) =>
  screens.split(",").some((one) =>
    one.split(" and ").every((part) => {
      const [, edge, side, rem] = /\((max|min)-(width|height): ([\d.]+)rem\)/.exec(part) ?? [];
      const size = side === "width" ? wide : high;
      return edge === "max" ? size <= Number(rem) * 16 : edge === "min" && size >= Number(rem) * 16;
    }),
  );

/** What the stylesheet says for each selector on such a screen. */
function at(wide: number, high: number): Rules {
  const rules: Rules = {};
  for (const { screens, selector, says } of RULES) if (screens.every((one) => isFor(one, wide, high))) rules[selector] = { ...rules[selector], ...says };
  return rules;
}

/** What a length comes to in pixels on a screen so wide and high, given what its own names stand for. */
function pixels(length: string, wide: number, high: number, names: { art?: number; picks?: number } = {}): number {
  const sum = length
    .replace(/calc/g, "")
    .replace(/var\(--(art|picks)\)/g, (_, name: "art" | "picks") => String(names[name]))
    .replace(/var\(--seen-vh\)/g, String(high / 100))
    .replace(/([\d.]+)rem/g, "($1 * 16)")
    .replace(/([\d.]+)vw/g, `($1 * ${wide / 100})`);
  const clamp = (least: number, wish: number, most: number) => Math.max(least, Math.min(wish, most));
  return new Function("min", "clamp", `return ${sum};`)(Math.min, clamp) as number;
}

/** The white edge of a button, on both sides together. */
const EDGE = 8;

describe("the banners to choose from", () => {
  const BANNER = '.castle-pad[data-kind="banners"] .castle-pad__pick';
  const broad = (word: string) => written(word).width + 0.16;
  const offers = [1, 2].flatMap((round) => Array.from({ length: 1500 }, (_, seed) => startBanners(round, seed, 0).offers));
  const longest = Math.max(...offers.flat().map(broad));
  const row = Math.max(...offers.map((four) => four.reduce((sum, word) => sum + broad(word), 0)));

  /** One banner's button on a screen: its picture, its words, and what is round them. */
  function banner(wide: number, high: number) {
    const rules = at(wide, high);
    const pick = { ...rules[".btn.castle-pad__pick"], ...rules[BANNER] };
    const px = (length: string, art?: number) => pixels(length, wide, high, { art });
    const art = px(pick["--art"] ?? rules[".castle-pad"]["--art"]);
    return {
      art,
      type: px(pick["font-size"]),
      inside: px(pick["padding"]) + px(pick["padding-inline-end"] ?? pick["padding"]) + EDGE,
      apart: px(pick["gap"]),
      size: pick["inline-size"] === "auto" ? null : px(pick["inline-size"], art),
      beside: pick["flex-direction"] === "row",
      between: px(rules[".castle-pad__picks"]["gap"]),
    };
  }

  it("have room for a picture and the longest word there is, on every phone held upright and on every tablet", () => {
    // "balloon", and four like "snake, spoon, moon, balloon".
    expect([longest, row].map(Math.floor)).toEqual([3, 11]);
    for (let wide = 320; wide <= 1280; wide += 10) for (let high = 500; high <= 1400; high += 20) {
      const { art, type, inside, apart, size, beside } = banner(wide, high);
      expect(size, `${wide}x${high}`).not.toBeNull();
      expect(longest * type + inside + (beside ? art + apart : 0), `${wide}x${high}`).toBeLessThanOrEqual(size!);
    }
  });

  it("stand side by side on every phone held sideways, whichever four there are", () => {
    for (let wide = 550; wide <= 1000; wide += 6) for (let high = 320; high <= 490; high += 10) {
      const { art, type, inside, apart, size, beside, between } = banner(wide, high);
      expect([size, beside]).toEqual([null, true]);
      expect(4 * (art + inside + apart) + row * type + 3 * between, `${wide}x${high}`).toBeLessThanOrEqual(wide - 8);
    }
  });
});

describe("a button that can do nothing yet", () => {
  it("is paler than one that can: an arrow at the end of the shelf, and the big button while no picture is picked out", () => {
    for (const name of [".castle-pad__along", ".castle-pad__go"]) {
      const rules = RULES.filter(({ selector }) => selector.includes(name) && selector.includes("[aria-disabled]"));
      expect(rules, name).toHaveLength(1);
      // On every screen, and not so pale that what is written on it cannot be read.
      expect(rules[0].screens, name).toEqual([]);
      const opacity = Number(rules[0].says["opacity"]);
      expect(opacity, name).toBeGreaterThanOrEqual(0.5);
      expect(opacity, name).toBeLessThanOrEqual(0.6);
    }
  });
});

describe("the pictures of a story", () => {
  /** How wide "Hang it up" is in two lines, as measured on the screen: by itself, and with its key beside it. */
  const GO = { touch: 130, keys: 200 };

  it("stand in one row with the big button on every phone held sideways and in every low window, up to five of them", () => {
    for (const [by, least] of [["touch", 568], ["keys", 640]] as const) for (let wide = least; wide <= 1000; wide += 6) for (let high = 320; high <= 490; high += 10) for (const picks of [3, 4, 5]) {
      const rules = at(wide, high);
      const row = { ...rules[".castle-pad__picks"], ...rules['.castle-pad[data-kind="pictures"] .castle-pad__picks'] };
      const px = (length: string) => pixels(length, wide, high, { picks });
      const one = px(row["--art"] ?? rules[".castle-pad"]["--art"]) + 2 * px(rules[".btn.castle-pad__pick"]["padding"]) + EDGE;
      expect(one, `${picks} on ${wide}x${high}`).toBeGreaterThan(60);
      // Between the two edges of the screen, each 0.75rem, and what is left free inside them.
      const room = wide - 24 - 2 * px(rules[".castle-pad"]["padding-inline"]);
      expect(picks * one + (picks - 1) * px(row["gap"]) + px(rules[".castle-pad"]["gap"]) + GO[by], `${picks} by ${by} on ${wide}x${high}`).toBeLessThanOrEqual(room);
    }
  });

  it("leave the big button its key in one piece", () => {
    expect(at(640, 420)[".castle-pad__go .kbd"]).toEqual({ flex: "none" });
  });
});

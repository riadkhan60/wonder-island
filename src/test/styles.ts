/** Reads the game's stylesheets as a browser with a screen of a given size does, for tests of how things fit on it. */
import { readFileSync } from "node:fs";

export interface StyleRule {
  /** The screens it is for: its media queries, from the outside in. */
  screens: string[];
  selector: string;
  says: Record<string, string>;
}

/** What is said for each selector. */
export type Rules = Record<string, Record<string, string>>;

/** The selector of a rule that stands inside another. */
const inside = (outer: string, inner: string) => (outer === "" ? inner : inner.includes("&") ? inner.replace(/&/g, outer) : `${outer} ${inner}`);

/** Every rule of a stylesheet, those that stand inside another with the whole of their selector. */
export function styleRules(file: string): StyleRule[] {
  const css = readFileSync(`src/styles/${file}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const found: StyleRule[] = [];
  let at = 0;
  const read = (screens: string[], selector: string) => {
    const says: Record<string, string> = {};
    if (selector !== "" && !selector.startsWith("@")) found.push({ screens, selector, says });
    let text = "";
    const keep = () => {
      const [name] = text.split(":", 1);
      if (text.includes(":")) says[name.trim()] = text.slice(name.length + 1).trim().replace(/\s+/g, " ");
      text = "";
    };
    while (at < css.length) {
      const next = css[at++];
      if (next === "{") {
        const head = text.trim().replace(/\s+/g, " ");
        text = "";
        if (head.startsWith("@media")) read([...screens, head], selector);
        else if (head.startsWith("@layer")) read(screens, selector);
        // Whatever stands in an animation, or another such thing, is no rule for an element.
        else read(screens, head.startsWith("@") || selector.startsWith("@") ? "@" : inside(selector, head));
      } else if (next === ";" || next === "}") {
        keep();
        if (next === "}") return;
      } else text += next;
    }
  };
  read([], "");
  return found.filter(({ says }) => Object.keys(says).length > 0);
}

/** Whether a screen so wide and high, in pixels, is one of those a rule is for. */
const isFor = (screens: string, wide: number, high: number) =>
  screens.split(",").some((one) =>
    one.split(" and ").every((part) => {
      const [, shape, across, down] = /\((max|min)-aspect-ratio: (\d+)\/(\d+)\)/.exec(part) ?? [];
      if (shape) return shape === "max" ? wide * Number(down) <= high * Number(across) : wide * Number(down) >= high * Number(across);
      const [, held] = /\(orientation: (portrait|landscape)\)/.exec(part) ?? [];
      if (held) return held === "portrait" ? high >= wide : high < wide;
      const [, edge, side, rem] = /\((max|min)-(width|height): ([\d.]+)rem\)/.exec(part) ?? [];
      const size = side === "width" ? wide : high;
      return edge === "max" ? size <= Number(rem) * 16 : edge === "min" && size >= Number(rem) * 16;
    }),
  );

/** The rules that are for a screen so wide and high: to be found once, by whoever asks much of them. */
export const rulesFor = (rules: readonly StyleRule[], wide: number, high: number): StyleRule[] =>
  rules.filter(({ screens }) => screens.every((one) => isFor(one, wide, high))).map((rule) => ({ ...rule, screens: [] }));

/** What the rules say for each selector on a screen so wide and high. */
export function rulesAt(rules: readonly StyleRule[], wide: number, high: number): Rules {
  const all: Rules = {};
  for (const { selector, says } of rulesFor(rules, wide, high)) all[selector] = { ...all[selector], ...says };
  return all;
}

/** The parts of a value, or of a list of selectors, that stand between spaces or commas; what stands in brackets stays together. */
export const partsOf = (value: string, between: " " | "," = " "): string[] => {
  const parts = [""];
  let depth = 0;
  for (const char of value) {
    depth += char === "(" ? 1 : char === ")" ? -1 : 0;
    if (depth === 0 && char === between) parts.push("");
    else parts[parts.length - 1] += char;
  }
  return parts.map((part) => part.trim()).filter((part) => part !== "");
};

/** Margins, paddings and how far a thing stays off the edges, with each side on its own. */
function eachSide(says: Record<string, string>): Record<string, string> {
  const all: Record<string, string> = {};
  for (const [name, value] of Object.entries(says)) {
    const [first, second = first, third = first, fourth = second] = partsOf(value);
    if (/^(margin|padding|inset)$/.test(name)) Object.assign(all, { [`${name}-block-start`]: first, [`${name}-inline-end`]: second, [`${name}-block-end`]: third, [`${name}-inline-start`]: fourth });
    else if (/^(margin|padding|inset)-(inline|block)$/.test(name)) Object.assign(all, { [`${name}-start`]: first, [`${name}-end`]: second });
    else all[name] = value;
  }
  return all;
}

/** What `of` says of a selector, or of a list of them, worked out once: there are few of them, and each is asked about for every window. */
function once<T>(of: (selector: string) => T): (selector: string) => T {
  const known = new Map<string, T>();
  return (selector) => {
    let says = known.get(selector);
    if (says === undefined) known.set(selector, (says = of(selector)));
    return says;
  };
}

const eachOf = once((selectors): readonly string[] => partsOf(selectors, ","));

/** How exact a selector is: its classes, attributes and states first, and then its elements. */
const weightOf = once((selector): number => {
  let plain = selector;
  // What stands in the brackets counts, and the brackets themselves do not.
  while (/:(?:is|not|has)\(/.test(plain)) plain = plain.replace(/:(?:is|not|has)\(([^(),]*)[^()]*\)/g, "$1");
  const count = (what: RegExp) => (plain.match(what) ?? []).length;
  return 100 * count(/\.[\w-]+|\[[^\]]*\]|(?<!:):[\w-]+/g) + count(/(^|[\s>+~])[a-z][\w-]*/g);
});

/** What one thing on the page is told by all the rules that are for it, as a browser weighs them: the more exact rule holds, and of two alike the later one. `is` says whether a selector is for it. */
export function toldTo(rules: readonly StyleRule[], wide: number, high: number, is: (selector: string) => boolean): Record<string, string> {
  const found = rulesFor(rules, wide, high)
    .map(({ selector, says }, order) => ({ says, order, weight: Math.max(-1, ...eachOf(selector).filter(is).map(weightOf)) }))
    .filter(({ weight }) => weight >= 0);
  found.sort((a, b) => a.weight - b.weight || a.order - b.order);
  return Object.assign({}, ...found.map(({ says }) => eachSide(says)));
}

/** Which selectors are for one part of the interface, such as `.gala`, while it has the attributes and the things in it that `is` says; and which are for something in it, or for the span in that. */
export function screenOf(root: string, is: Readonly<Record<string, boolean>>) {
  const isRoot = (selector: string): boolean => {
    const more = selector.slice(root.length);
    if (!selector.startsWith(root) || /^[\w-]/.test(more)) return false;
    const asked = more.match(/:not\((?:\[[\w-]+\]|:has\([^()]*\))\)|\[[\w-]+\]/g) ?? [];
    return asked.join("") === more && asked.every((one) => (one.startsWith(":not(") ? !is[one.slice(5, -1)] : is[one]));
  };
  const isPart = (what: readonly string[], span = false) => (selector: string): boolean => {
    const parts = partsOf(selector);
    if (span && !/^span(\[data-long\])?$/.test(parts.pop() ?? "")) return false;
    const last = parts.pop();
    return last !== undefined && what.includes(last) && parts.length < 2 && parts.every(isRoot);
  };
  return { isRoot, isPart };
}

/** What has been worked out already: the same few lengths are asked for again and again. */
const sums = new Map<string, number>();
const worked = (sum: string): number => {
  const known = sums.get(sum);
  if (known !== undefined) return known;
  const clamp = (least: number, wish: number, most: number) => Math.max(least, Math.min(wish, most));
  const is = new Function("min", "max", "clamp", `return ${sum};`)(Math.min, Math.max, clamp) as number;
  sums.set(sum, is);
  return is;
};

/** What a length comes to in pixels on a screen so wide and high, given what its own names stand for: so many pixels, or another length. `100%` is one of those names, and so is `rem`, for whoever has bigger letters than most. */
export function pixels(length: string, wide: number, high: number, names: Readonly<Record<string, number | string | undefined>> = {}): number {
  const known: Readonly<Record<string, number | string | undefined>> = { "seen-vh": high / 100, ...names };
  let sum = length;
  // A name may stand for a length with names in it.
  for (let i = 0; i < 4; i++) sum = sum.replace(/var\(--([\w-]+)\)/g, (_, name: string) => `(${known[name]})`);
  sum = sum
    .replace(/calc/g, "")
    .replace(/([\d.]+)rem/g, `($1 * ${known.rem ?? 16})`)
    .replace(/([\d.]+)px/g, "$1")
    .replace(/([\d.]+)%/g, `($1 / 100 * ${known["100%"]})`)
    .replace(/([\d.]+)vh/g, `($1 * ${high / 100})`)
    .replace(/([\d.]+)vw/g, `($1 * ${wide / 100})`)
    .replace(/([\d.]+)vmin/g, `($1 * ${Math.min(wide, high) / 100})`);
  return worked(sum);
}

/** How big the letters of the page are on a screen so wide and high, in pixels, for somebody who has set theirs to `wished` for all their pages (see `theme.css`). */
export function lettersAt(wide: number, high: number, wished = 16): number {
  const { says } = styleRules("theme.css").find((rule) => rule.selector === "html" && rule.says["font-size"] !== undefined)!;
  return pixels(says["font-size"].replace(/dvh/g, "vh"), wide, high, { "100%": wished });
}

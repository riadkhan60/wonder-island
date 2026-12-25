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
      const [, shape] = /\((max|min)-aspect-ratio: 1\/1\)/.exec(part) ?? [];
      if (shape) return shape === "max" ? wide <= high : wide >= high;
      const [, edge, side, rem] = /\((max|min)-(width|height): ([\d.]+)rem\)/.exec(part) ?? [];
      const size = side === "width" ? wide : high;
      return edge === "max" ? size <= Number(rem) * 16 : edge === "min" && size >= Number(rem) * 16;
    }),
  );

/** What the rules say for each selector on a screen so wide and high. */
export function rulesAt(rules: readonly StyleRule[], wide: number, high: number): Rules {
  const all: Rules = {};
  for (const { screens, selector, says } of rules) if (screens.every((one) => isFor(one, wide, high))) all[selector] = { ...all[selector], ...says };
  return all;
}

/** What a length comes to in pixels on a screen so wide and high, given what its own names stand for: so many pixels, or another length. `100%` is one of those names. */
export function pixels(length: string, wide: number, high: number, names: Readonly<Record<string, number | string | undefined>> = {}): number {
  const known: Readonly<Record<string, number | string | undefined>> = { "seen-vh": high / 100, ...names };
  let sum = length;
  // A name may stand for a length with names in it.
  for (let i = 0; i < 4; i++) sum = sum.replace(/var\(--([\w-]+)\)/g, (_, name: string) => `(${known[name]})`);
  sum = sum
    .replace(/calc/g, "")
    .replace(/([\d.]+)rem/g, "($1 * 16)")
    .replace(/([\d.]+)px/g, "$1")
    .replace(/([\d.]+)%/g, `($1 / 100 * ${known["100%"]})`)
    .replace(/([\d.]+)vh/g, `($1 * ${high / 100})`)
    .replace(/([\d.]+)vw/g, `($1 * ${wide / 100})`)
    .replace(/([\d.]+)vmin/g, `($1 * ${Math.min(wide, high) / 100})`);
  const clamp = (least: number, wish: number, most: number) => Math.max(least, Math.min(wish, most));
  return new Function("min", "max", "clamp", `return ${sum};`)(Math.min, Math.max, clamp) as number;
}

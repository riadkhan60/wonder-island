import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const HERE = join(process.cwd(), "src/styles");

/** Every rule of a stylesheet that is not nested in another rule: its selectors, and what it sets itself. */
function rules(css: string): { selectors: string[]; sets: string }[] {
  const found: { selectors: string[]; sets: string }[] = [];
  const open: { selectors: string[] | null; sets: string }[] = [];
  let text = "";
  for (const char of css.replace(/\/\*[^]*?\*\//g, "")) {
    if (char === "{") {
      const head = text.slice(text.lastIndexOf(";") + 1).trim();
      if (open.length > 0) open[open.length - 1].sets += text.slice(0, text.lastIndexOf(";") + 1);
      open.push({ selectors: head.startsWith("@") ? null : head.split(/,(?![^()]*\))/).map((one) => one.trim()), sets: "" });
      text = "";
    } else if (char === "}") {
      const rule = open.pop();
      // What a media query inside a rule sets counts for the rule too.
      if (rule) rule.sets += text;
      if (rule && rule.selectors && !open.some((outer) => outer.selectors)) found.push({ selectors: rule.selectors, sets: rule.sets });
      text = "";
    } else {
      text += char;
    }
  }
  return found;
}

/** What is wrong with the picture that a grid is drawn as, row by row: a browser takes no notice at all of one with rows of different lengths, or with a part that is not a rectangle. */
function faultsOf(rows: readonly (readonly string[])[]): string[] {
  const faults = rows.some((row) => row.length !== rows[0].length) ? ["rows of different lengths"] : [];
  for (const part of new Set(rows.flat())) {
    if (/^\.+$/.test(part)) continue;
    const cells = rows.flatMap((row, y) => row.flatMap((one, x) => (one === part ? [{ x, y }] : [])));
    const [xs, ys] = [cells.map(({ x }) => x), cells.map(({ y }) => y)];
    const box = (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1);
    if (box !== cells.length) faults.push(`${part} is no rectangle`);
  }
  return faults;
}

describe("the grids in the stylesheets", () => {
  it("are all drawn so that a browser takes them", () => {
    const [bad, seen]: [string[], string[]] = [[], []];
    for (const file of readdirSync(HERE).filter((name) => name.endsWith(".css"))) {
      const css = readFileSync(join(HERE, file), "utf8").replace(/\/\*[^]*?\*\//g, "");
      for (const [, drawn] of css.matchAll(/grid-template(?:-areas)?:([^;}]*)/g)) {
        const rows = [...drawn.matchAll(/"([^"]*)"/g)].map(([, row]) => row.trim().split(/\s+/));
        if (rows.length === 0) continue;
        seen.push(file);
        bad.push(...faultsOf(rows).map((fault) => `${file}: ${rows.map((row) => row.join(" ")).join(" / ")}: ${fault}`));
      }
    }
    expect(seen.length).toBeGreaterThan(10);
    expect(new Set(seen)).toContain("gala.css");
    expect(bad).toEqual([]);
    // What would be found.
    expect(faultsOf([["said", "room", "end"], ["room", "room", "end"]])).toEqual(["room is no rectangle"]);
    expect(faultsOf([["a", "b"], ["a"]])).toContain("rows of different lengths");
    expect(faultsOf([["a", ".", "b"], ["a", ".", "b"]])).toEqual([]);
  });
});

describe("the names in the stylesheets", () => {
  it("lays a class out in one stylesheet only, so that two parts of the interface never share a name", () => {
    const homes = new Map<string, Set<string>>();
    for (const file of readdirSync(HERE).filter((name) => name.endsWith(".css"))) {
      for (const { selectors, sets } of rules(readFileSync(join(HERE, file), "utf8"))) {
        if (!/(^|[\s;])display\s*:/.test(sets)) continue;
        for (const name of selectors) {
          if (/^\.[\w-]+$/.test(name)) homes.set(name, (homes.get(name) ?? new Set()).add(file));
        }
      }
    }
    // The sheets were read, and the card of keys is among what they lay out.
    expect(homes.size).toBeGreaterThan(100);
    expect([...(homes.get(".hints") ?? [])]).toContain("controls.css");
    expect([...homes].filter(([, files]) => files.size > 1).map(([name, files]) => `${name}: ${[...files].sort().join(", ")}`)).toEqual([]);
  });
});

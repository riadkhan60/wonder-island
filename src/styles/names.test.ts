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

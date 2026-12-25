/** Buttons that glow to help: a glow comes and goes while a finger is on them, and nothing else about them may move with it. */
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { styleRules } from "@/test/styles";

/** Every selector that has something moving on it, one by one, with the names of what moves, in the order of the list. */
const moving = readdirSync("src/styles")
  .filter((name) => name.endsWith(".css"))
  .flatMap((file) => styleRules(file))
  .filter(({ says }) => says.animation !== undefined)
  .flatMap(({ selector, says }) =>
    selector.split(/,(?![^()]*\))/).map((one) => ({
      selector: one.trim(),
      names: says.animation.split(/,(?![^()]*\))/).map((each) => each.trim().split(" ")[0]),
    })),
  );

describe("a button that glows to help", () => {
  // A browser starts whatever comes onto the list anew: a list without them would make the button vanish and pop in once more each time its glow is over.
  it("keeps on its list what it came in with", () => {
    const glowing = moving.filter(({ names }) => names.includes("help-glow"));
    expect(glowing.length).toBeGreaterThan(10);
    const cameIn = new Map(moving.filter(({ selector }) => /^\.[\w-]+$/.test(selector)).map(({ selector, names }) => [selector, names]));
    expect(cameIn.get(".steer")).toEqual(["fade-in", "pop-in"]);
    const faults = glowing.flatMap(({ selector, names }) => {
      const itself = selector.split(" ").pop()!;
      const entry = (itself.match(/\.[\w-]+/g) ?? []).flatMap((name) => cameIn.get(name) ?? []).filter((name) => name !== "help-glow");
      return entry.every((name, i) => names[i] === name) ? [] : [`${selector}: ${names.join(", ")} instead of ${[...entry, "help-glow"].join(", ")}`];
    });
    expect(faults).toEqual([]);
  });
});

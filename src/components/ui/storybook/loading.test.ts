/** The storybook's words and pictures are not part of what the game fetches at its start: they come when the book is opened. */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { describe, expect, it } from "vitest";

/** The file that an import in another file is for; null for a package. */
function fileOf(what: string, from: string): string | null {
  const path = what.startsWith("@/") ? join("src", what.slice(2)) : what.startsWith(".") ? normalize(join(dirname(from), what)) : null;
  if (path === null) return null;
  const file = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((end) => path + end).find((one) => existsSync(one) && statSync(one).isFile());
  if (!file) throw new Error(`${from} asks for ${what}, which is not there`);
  return file;
}

/** Every file of ours that comes along with one: what it imports, what that imports, and so on, but nothing it only asks for later. */
function comesWith(start: string): Set<string> {
  const all = new Set<string>();
  const add = (file: string) => {
    if (all.has(file)) return;
    all.add(file);
    if (!/\.tsx?$/.test(file)) return;
    const code = readFileSync(file, "utf8").replace(/^\s*import type [^;]*;/gm, "").replace(/^\s*export type [^;]*;/gm, "");
    for (const [, one, other] of code.matchAll(/^\s*(?:import|export)\s[^;]*?from\s*"([^"]+)"|^\s*import\s*"([^"]+)"/gm)) {
      const next = fileOf(one ?? other, file);
      if (next) add(next);
    }
  };
  add(start);
  return all;
}

const isBook = (file: string) => /^src\/(game\/storybook\/(chapters\/|pages|things|family|spoken)|components\/canvas\/storybook\/|components\/ui\/storybook\/Storybook\.tsx)/.test(file);

describe("what the game fetches at its start", () => {
  const start = comesWith("src/components/GameRoot.tsx");

  it("is the whole game", () => {
    for (const file of ["src/game/state/gameStore.ts", "src/components/ui/screens/PauseMenu.tsx", "src/components/canvas/characters/Milo.tsx"]) expect([...start], file).toContain(file);
    expect(start.size).toBeGreaterThan(300);
  });

  it("has none of the storybook's words or pictures in it, but the window in which the book opens", () => {
    expect([...start].filter(isBook)).toEqual([]);
    expect(start).toContain("src/components/ui/storybook/StorybookPanel.tsx");
  });

  it("is told apart from the book, which has all of them", () => {
    const book = [...comesWith("src/components/ui/storybook/Storybook.tsx")].filter(isBook);
    expect(book.filter((file) => file.includes("/chapters/"))).toHaveLength(19);
    expect(book).toContain("src/components/canvas/storybook/popUp.ts");
  });
});

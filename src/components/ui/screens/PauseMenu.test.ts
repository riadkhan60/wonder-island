import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PauseMenu } from "./PauseMenu";

const shown = vi.hoisted(() => ({ chapter: null as { stage: "sea" | "party" | "field" } | null, touch: false }));
vi.mock("@/game/state/gameStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/gameStore")>();
  return { ...real, useGameStore: (pick: (state: unknown) => unknown) => pick({ ...real.useGameStore.getInitialState(), chapter: shown.chapter }) };
});
vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => shown.touch }));

/** What the card says about how to play, a line each. */
function help(): string[] {
  const html = renderToStaticMarkup(createElement(PauseMenu));
  const list = html.match(/<div class="sheet__help">(.*?)<\/ul><\/div>/)![1];
  return [...list.matchAll(/<li>(.*?)<\/li>/g)].map(([, line]) => line.replace(/<\/kbd>/g, " ").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim());
}

beforeEach(() => {
  shown.chapter = null;
  shown.touch = false;
});

describe("the pause card's help", () => {
  it("is for walking about on an island and at the party", () => {
    for (const chapter of [null, { stage: "party" }] as const) {
      shown.chapter = chapter;
      shown.touch = false;
      expect(help()).toContain("W A S D Walk");
      expect(help()).toContain("E Talk");
      shown.touch = true;
      expect(help().join()).toMatch(/stick to walk/);
    }
  });

  it("is for the four calls and the little map as well in Friendship Field", () => {
    shown.chapter = { stage: "field" };
    const keys = help();
    expect(keys).toContain("W A S D Walk");
    for (const line of ["1 Hooray", "2 Line", "3 Shapes", "4 Hug", "M See it from above"]) expect(keys).toContain(line);
    // Nobody there has anything to say in a bubble.
    expect(keys.join(" ")).not.toMatch(/Talk/);
    shown.touch = true;
    const lines = help();
    expect(lines.join(" ")).toMatch(/stick/i);
    for (const what of [/Hooray.*Line.*Hug/i, /little map/i, /tap (a friend|somebody)/i]) expect(lines.join(" ")).toMatch(what);
    expect(lines.length).toBeLessThanOrEqual(5);
  });

  it("is for flying over the sea", () => {
    shown.chapter = { stage: "sea" };
    expect(help()).toEqual(["↑ Up", "↓ Down", "← → Turn", "Space Loop"]);
    shown.touch = true;
    const lines = help();
    expect(lines).toHaveLength(3);
    // Every one of the plane's buttons, and nothing that is not on the screen there.
    expect(lines.join(" ")).toMatch(/arrows.*Up.*Down.*Loop/);
    expect(lines.join(" ")).not.toMatch(/stick|walk|jump|hop|look around/i);
  });
});

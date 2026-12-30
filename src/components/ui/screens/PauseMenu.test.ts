import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGameStore } from "@/game/state/gameStore";
import { PauseMenu } from "./PauseMenu";

const shown = vi.hoisted(() => ({ chapter: null as { stage: "sea" | "party" | "field" } | null, touch: false, lastPanel: null as string | null }));
vi.mock("@/game/state/gameStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/gameStore")>();
  const { setState, getState } = real.useGameStore;
  return { ...real, useGameStore: Object.assign((pick: (state: unknown) => unknown) => pick({ ...real.useGameStore.getInitialState(), chapter: shown.chapter, lastPanel: shown.lastPanel }), { setState, getState }) };
});
vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => shown.touch }));
/** The card as it is, with what it does once a choice is made remembered. */
const card = vi.hoisted(() => ({ onClose: null as ((choice: string) => void) | null }));
vi.mock("../kit/Modal", async (importOriginal) => {
  const real = await importOriginal<typeof import("../kit/Modal")>();
  const { createElement: make } = await import("react");
  return { ...real, Modal: (props: Parameters<typeof real.Modal>[0]) => ((card.onClose = props.onClose), make(real.Modal, props)) };
});

/** What the card says about how to play, a line each. */
function help(): string[] {
  const html = renderToStaticMarkup(createElement(PauseMenu));
  const list = html.match(/<div class="sheet__help">(.*?)<\/ul><\/div>/)![1];
  return [...list.matchAll(/<li>(.*?)<\/li>/g)].map(([, line]) => line.replace(/<\/kbd>/g, " ").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim());
}

beforeEach(() => {
  shown.chapter = null;
  shown.touch = false;
  shown.lastPanel = null;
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

describe("the pause card's choices", () => {
  /** The choices from the first to the last: what each is called, and the word it hands on. */
  const choices = () =>
    [...renderToStaticMarkup(createElement(PauseMenu)).matchAll(/<button[^>]*value="([^"]*)"[^>]*>(.*?)<\/button>/g)].map(([, value, inside]) => ({
      value,
      words: inside.replace(/<svg.*?<\/svg>/g, "").replace(/<[^>]*>/g, ""),
    }));

  it("are to play on, the two books, the settings and the title screen", () => {
    expect(choices().map(({ words }) => words)).toEqual(["Keep playing", "Storybook", "Sticker book", "Settings", "Main menu"]);
  });

  it("show the child's own two in colour, and those for grown-ups as plain signs", () => {
    const html = renderToStaticMarkup(createElement(PauseMenu));
    const inside = (value: string) => {
      const from = html.indexOf(`value="${value}"`);
      return html.slice(from, html.indexOf("</button>", from));
    };
    for (const own of ["storybook", "book"]) expect(inside(own), own).toContain('class="sticker"');
    for (const other of ["resume", "settings", "menu"]) expect(inside(other), other).not.toContain('class="sticker"');
  });

  it("has the first ready for the keys, or the one whose page has just been closed", () => {
    const ready = () => renderToStaticMarkup(createElement(PauseMenu)).match(/<button[^>]*data-autofocus[^>]*>/g)!.map((button) => button.match(/value="(\w+)"/)![1]);
    expect(ready()).toEqual(["resume"]);
    for (const [panel, choice] of [["storybook", "storybook"], ["goals", "book"], ["settings", "settings"]]) {
      shown.lastPanel = panel;
      expect(ready()).toEqual([choice]);
    }
    // A page that is not on this card, such as the balloon's, leaves the keys at the first.
    shown.lastPanel = "worlds";
    expect(ready()).toEqual(["resume"]);
    // And the store knows which one that was, until the game goes on.
    useGameStore.setState({ phase: "paused", panel: "settings", lastPanel: null });
    useGameStore.getState().closePanel();
    expect(useGameStore.getState()).toMatchObject({ panel: null, lastPanel: "settings" });
    useGameStore.getState().resume();
    expect(useGameStore.getState().lastPanel).toBeNull();
  });

  it("each lead where they say, and any other way out of the card leads back to the game", () => {
    const after = (words: string | null) => {
      useGameStore.setState({ phase: "paused", panel: null });
      card.onClose!(words === null ? "" : choices().find((choice) => choice.words === words)!.value);
      const { phase, panel } = useGameStore.getState();
      return [phase, panel];
    };
    expect(after("Storybook")).toEqual(["paused", "storybook"]);
    expect(after("Sticker book")).toEqual(["paused", "goals"]);
    expect(after("Settings")).toEqual(["paused", "settings"]);
    expect(after("Main menu")).toEqual(["menu", null]);
    expect(after("Keep playing")).toEqual(["playing", null]);
    expect(after(null)).toEqual(["playing", null]);
  });
});

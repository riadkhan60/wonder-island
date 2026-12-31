/** The page for grown-ups, as it stands on the screen. */
import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { collectStar, createProgress } from "@/game/logic/progression";
import type { Adventure } from "@/game/state/progressStore";
import { NEW_BOOK, type Book } from "@/game/storybook/marks";
import { NO_NEWS } from "@/game/logic/stickerBook";
import { getWorld } from "@/game/world/worlds";
import { asideInWords, ConfirmReset, GrownUpsPanel } from "./GrownUpsPanel";

/** Rendered to text, the stores answer with the state they started with, so the child's own book is handed over here instead. */
const child = vi.hoisted(() => ({ book: { read: [], page: null } as Book, aside: null as Adventure | null }));
vi.mock("@/game/state/progressStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/progressStore")>();
  return { ...real, useProgressStore: Object.assign((pick: (state: unknown) => unknown) => pick({ ...real.useProgressStore.getInitialState(), ...child }), real.useProgressStore) };
});

/** The buttons as they are, with what each does remembered by the answer it stands for; and whether it has been quiet long enough. */
const card = vi.hoisted(() => ({ press: new Map<unknown, unknown>(), quiet: false, waits: [] as unknown[][] }));
vi.mock("../kit/Button", async (importOriginal) => {
  const real = await importOriginal<typeof import("../kit/Button")>();
  return { ...real, Button: (props: Parameters<typeof real.Button>[0]) => (card.press.set(props.value, props.onClick), createElement(real.Button, props)) };
});
vi.mock("../kit/useArmed", () => ({ useArmed: (...how: unknown[]) => (card.waits.push(how), () => card.quiet) }));

beforeEach(() => {
  child.book = NEW_BOOK;
  child.aside = null;
});

const says = (card: FunctionComponent) => renderToStaticMarkup(createElement(card)).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

/** An adventure with so many stars of the forest, and stories read. */
const adventure = (stars: number, read: string[] = []): Adventure => ({
  progress: getWorld("forest").stars.slice(0, stars).reduce((p, star) => collectStar(p, star.id), createProgress()),
  world: "forest",
  book: { read, page: null },
  news: NO_NEWS,
});

describe("starting over", () => {
  /** The tag of the button. */
  const button = () => {
    const html = renderToStaticMarkup(createElement(GrownUpsPanel));
    return html.slice(html.lastIndexOf("<button", html.indexOf("Start over")), html.indexOf("Start over"));
  };

  it("is for whoever has something to clear, and be it only what was read in the storybook", () => {
    expect(button()).toMatch(/^<button[^>]* disabled=""/);
    child.book = { read: ["olive"], page: null };
    expect(button()).toMatch(/^<button[^>]*>/);
    expect(button()).not.toContain("disabled");
  });

  it("is answered only after a second of quiet, so that a child who drums on the card starts nothing over", () => {
    card.waits.length = 0;
    says(ConfirmReset);
    expect(card.waits).toEqual([[1000, "calm"]]);
    const goesThrough = () => {
      let through = true;
      (card.press.get("reset") as (event: unknown) => void)({ preventDefault: () => (through = false) });
      return through;
    };
    card.quiet = false;
    expect(goesThrough()).toBe(false);
    card.quiet = true;
    expect(goesThrough()).toBe(true);
    // The way back is open at any time.
    expect(card.press.get("keep")).toBeUndefined();
  });
});

describe("an adventure that was put aside", () => {
  it("can be brought back from this page, and only while there is one", () => {
    expect(says(GrownUpsPanel)).not.toMatch(/bring/i);
    child.aside = adventure(3);
    expect(says(GrownUpsPanel)).toContain("Bring it back");
    expect(says(GrownUpsPanel)).toContain(asideInWords(child.aside));
  });

  it("is told by what was in it", () => {
    expect(asideInWords(adventure(7))).toMatch(/^Level \d+ with 7 stars\.$/);
    expect(asideInWords(adventure(1))).toMatch(/^Level \d+ with 1 star\.$/);
    expect(asideInWords(adventure(0, ["olive", "bruno"]))).toBe("2 stories were read in it.");
    expect(asideInWords(adventure(0, ["olive"]))).toBe("1 story was read in it.");
  });

  it("is promised before anything is cleared, so nobody has to be afraid of the button", () => {
    expect(says(ConfirmReset)).not.toContain("cannot be undone");
    expect(says(ConfirmReset)).toMatch(/put aside.*brought back/);
  });
});

describe("the storybook", () => {
  it("is something grown-ups are told of: where it is, and that what was read is kept and cleared as the stars are", () => {
    expect(says(GrownUpsPanel)).toMatch(/Storybook has a page for every animal.*title screen.*pause/);
    expect(says(GrownUpsPanel)).toMatch(/what was read in the storybook are (remembered on this device|kept only until)/);
    expect(says(ConfirmReset)).toMatch(/begins, without .* stories read/);
  });
});

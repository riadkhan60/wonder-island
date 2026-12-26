/** The page for grown-ups, as it stands on the screen. */
import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NEW_BOOK, type Book } from "@/game/storybook/marks";
import { ConfirmReset, GrownUpsPanel } from "./GrownUpsPanel";

/** Rendered to text, the stores answer with the state they started with, so the child's own book is handed over here instead. */
const child = vi.hoisted(() => ({ book: { read: [], page: null } as Book }));
vi.mock("@/game/state/progressStore", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/progressStore")>();
  return { ...real, useProgressStore: (pick: (state: unknown) => unknown) => pick({ ...real.useProgressStore.getInitialState(), book: child.book }) };
});

beforeEach(() => {
  child.book = NEW_BOOK;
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
});

describe("the storybook", () => {
  const says = (card: FunctionComponent) => renderToStaticMarkup(createElement(card)).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

  it("is something grown-ups are told of: where it is, and that what was read is kept and cleared as the stars are", () => {
    expect(says(GrownUpsPanel)).toMatch(/Storybook has a page for every animal.*title screen.*pause/);
    expect(says(GrownUpsPanel)).toMatch(/what was read in the storybook are (remembered on this device|kept only until)/);
    expect(says(ConfirmReset)).toContain("the storybook forgets what was read");
  });
});

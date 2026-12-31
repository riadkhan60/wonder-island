/**
 * The browser's Back: a button, a key, or a swipe in from the edge of a phone,
 * where two busy thumbs touch it all the time. In the middle of the game it
 * would throw a child out of it, so there it pauses the game. A second Back,
 * from the pause card or from the title, leaves the page as anywhere else. The
 * storybook is leafed through with the same swipe: Back closes a book, or any
 * other page of the menus, wherever it was opened.
 *
 * To hear of it at all a page needs an entry of its own in the browser's
 * history. The game keeps exactly one, and only while it is played or has such
 * a page open. In Chrome on Android an open card hears of Back by itself, and
 * closes, before the history does: the entry then simply stays.
 */

import { insideAnotherPage } from "./hostPage";

/** What is needed of the window. */
export type Backed = Pick<Window, "history" | "addEventListener" | "removeEventListener"> & { parent: unknown };

export interface Pausable {
  phase: () => "menu" | "playing" | "paused";
  /** Pauses the game. False where that cannot be just now: a card is up, or the balloon is in the air. */
  pause: () => boolean;
  /** Whether a book, the settings or another page of the menus is open. */
  hasPage: () => boolean;
  closePage: () => void;
  /** Calls the listener whenever one of these may have changed. Returns how to stop. */
  follow: (listener: () => void) => () => void;
}

/** Marks the game's own entry. */
const OURS = { wonderIsland: "playing" };

/** Starts keeping watch. Returns how to stop. */
export function guardBack(game: Pausable, browser: Backed = window): () => void {
  // Inside another page Back belongs to that page.
  if (insideAnotherPage(browser)) return () => {};

  const onOurs = () => (browser.history.state as Partial<typeof OURS> | null)?.wonderIsland === OURS.wonderIsland;

  /** The game has asked for its entry to be taken off again, which the browser does a moment later. */
  let leaving = false;

  const settle = () => {
    if (leaving) return;
    const phase = game.phase();
    if (phase === "playing" || game.hasPage()) {
      if (!onOurs()) browser.history.pushState(OURS, "");
    } else if (phase === "menu" && onOurs()) {
      leaving = true;
      browser.history.back();
    }
  };

  const wentBack = () => {
    const asked = leaving;
    leaving = false;
    if (!asked && !onOurs() && game.hasPage()) {
      game.closePage();
      return settle();
    }
    // Where it cannot be paused it simply goes on, ready for the next time.
    if (asked || onOurs() || game.phase() !== "playing" || !game.pause()) settle();
  };

  const unfollow = game.follow(settle);
  browser.addEventListener("popstate", wentBack);
  return () => {
    unfollow();
    browser.removeEventListener("popstate", wentBack);
  };
}

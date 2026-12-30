import { beforeEach, describe, expect, it } from "vitest";
import { collectStar, createProgress } from "@/game/logic/progression";
import { NEW_BOOK } from "@/game/storybook/marks";
import { getWorld } from "@/game/world/worlds";
import { followOtherTabs } from "./otherTabs";
import { useProgressStore } from "./progressStore";
import { DEFAULT_SETTINGS, PROGRESS_STORAGE_KEY, SAVE_VERSION, SETTINGS_STORAGE_KEY } from "./save";
import { useSettingsStore } from "./settingsStore";

/** A page that can be looked at and turned away from, and what the browser would tell it. */
function page() {
  const window = new EventTarget();
  const document = Object.assign(new EventTarget(), { visibilityState: "visible" as DocumentVisibilityState });
  return {
    window,
    document,
    turn(to: DocumentVisibilityState) {
      document.visibilityState = to;
      document.dispatchEvent(new Event("visibilitychange"));
    },
    /** What the browser says in every other copy when one has written. */
    written(key: string | null) {
      window.dispatchEvent(Object.assign(new Event("storage"), { key }));
    },
  };
}

describe("a game that is open twice", () => {
  const stars = getWorld("forest").stars.map((star) => star.id);
  /** Another copy of the game has found these stars, and is on another island. */
  const elsewhere = (found: readonly string[]) => {
    const progress = found.reduce((so, star) => collectStar(so, star), createProgress());
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ state: { progress, world: "snow", book: NEW_BOOK, aside: null }, version: SAVE_VERSION }));
  };
  const here = () => useProgressStore.getState();
  const kept = () => (JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY)!) as { state: { progress: { forest: { stars: string[] } } } }).state.progress.forest.stars;

  beforeEach(() => {
    localStorage.clear();
    useProgressStore.setState({ progress: createProgress(), world: "forest", book: NEW_BOOK, aside: null });
    useSettingsStore.getState().update(DEFAULT_SETTINGS);
  });

  it("takes over at once what another copy has saved, so that no copy wipes out the stars of the other", () => {
    const { window, document, written } = page();
    followOtherTabs(window, document);
    elsewhere(stars.slice(0, 6));
    written(PROGRESS_STORAGE_KEY);
    expect(here().progress.forest.stars).toEqual(stars.slice(0, 6));
    here().apply((progress) => collectStar(progress, stars[7]));
    expect(kept()).toEqual([...stars.slice(0, 6), stars[7]]);
  });

  it("leaves Milo on the island where he is", () => {
    const { window, document, written } = page();
    followOtherTabs(window, document);
    elsewhere(stars.slice(0, 2));
    written(PROGRESS_STORAGE_KEY);
    expect(here().world).toBe("forest");
    // That is for this one reading only: whoever opens the game anew is where it was saved.
    void useProgressStore.persist.rehydrate();
    expect(here().world).toBe("snow");
  });

  it("does not answer by saving again, or two copies would answer each other for ever", () => {
    const { window, document, written } = page();
    followOtherTabs(window, document);
    elsewhere(stars.slice(0, 2));
    const before = localStorage.getItem(PROGRESS_STORAGE_KEY);
    written(PROGRESS_STORAGE_KEY);
    expect(localStorage.getItem(PROGRESS_STORAGE_KEY)).toBe(before);
  });

  it("looks again when it is turned back to, for a copy that rested has heard nothing", () => {
    const { window, document, turn } = page();
    followOtherTabs(window, document);
    turn("hidden");
    elsewhere(stars.slice(0, 5));
    expect(here().progress.forest.stars).toEqual([]);
    turn("visible");
    expect(here().progress.forest.stars).toEqual(stars.slice(0, 5));
  });

  it("reads nothing again when nothing was saved meanwhile", () => {
    const { window, document, turn } = page();
    followOtherTabs(window, document);
    here().apply((progress) => collectStar(progress, stars[0]));
    const before = here().progress;
    turn("hidden");
    turn("visible");
    expect(here().progress, "the very same, so that nothing is drawn again").toBe(before);
  });

  it("reads nothing again when something else on the same page was written", () => {
    const { window, document, written } = page();
    followOtherTabs(window, document);
    here().apply((progress) => collectStar(progress, stars[0]));
    const before = here().progress;
    written("somebody-elses");
    written(SETTINGS_STORAGE_KEY);
    expect(here().progress, "the very same, so that nothing is drawn again").toBe(before);
  });

  it("keeps all it knows when the browser has thrown the save away", () => {
    const { window, document, turn, written } = page();
    followOtherTabs(window, document);
    here().apply((progress) => collectStar(progress, stars[0]));
    turn("hidden");
    localStorage.clear();
    written(null);
    written(PROGRESS_STORAGE_KEY);
    turn("visible");
    expect(here().progress.forest.stars).toEqual([stars[0]]);
  });

  it("keeps the settings in step as well", () => {
    const { window, document, written } = page();
    followOtherTabs(window, document);
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ state: { ...DEFAULT_SETTINGS, voice: !DEFAULT_SETTINGS.voice }, version: SAVE_VERSION }));
    written(SETTINGS_STORAGE_KEY);
    expect(useSettingsStore.getState().voice).toBe(!DEFAULT_SETTINGS.voice);
  });

  it("listens to nothing any more once it is told to stop", () => {
    const { window, document, turn, written } = page();
    const stop = followOtherTabs(window, document);
    turn("hidden");
    stop();
    elsewhere(stars.slice(0, 6));
    written(PROGRESS_STORAGE_KEY);
    turn("visible");
    expect(here().progress.forest.stars).toEqual([]);
  });
});

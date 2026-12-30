import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { KeyPress } from "@/game/input/input";
import { useGameStore } from "@/game/state/gameStore";
import { pressOnMat } from "./matPress";

const game = () => useGameStore.getState();
const press = (code: string, more: Partial<KeyPress> = {}) => pressOnMat({ code, repeat: false, modified: false, focus: "page", ...more });

describe("the keys while a game is on a play mat", () => {
  beforeEach(() => {
    game().play();
    game().startMinigame("colors");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    game().exitMinigame();
  });

  it("are for the pieces, and for nothing once the game is left", () => {
    expect(press("ArrowRight")).toBe(true);
    expect(game().minigame!.chosen).not.toBeNull();
    expect(press("Space")).toBe(true);
    expect(game().minigame!.selected).not.toBeNull();
    game().exitMinigame();
    expect(press("ArrowRight")).toBe(false);
  });

  it("leave a held key, the browser's own keys and other letters alone", () => {
    press("ArrowRight");
    const { chosen } = game().minigame!;
    expect(press("ArrowRight", { repeat: true })).toBe(true);
    expect(press("ArrowRight", { modified: true })).toBe(false);
    expect(press("KeyZ")).toBe(false);
    expect(game().minigame!.chosen).toBe(chosen);
  });

  it("press the button they are on with Space, and come back to the pieces with an arrow", () => {
    const blur = vi.fn();
    vi.stubGlobal("document", { activeElement: { blur } });
    expect(press("Space", { focus: "button" })).toBe(false);
    expect(blur).not.toHaveBeenCalled();
    expect(press("ArrowLeft", { focus: "button" })).toBe(true);
    expect(blur).toHaveBeenCalledOnce();
  });

  it("belong to a card or a field while one has the focus", () => {
    expect(press("ArrowRight", { focus: "card" })).toBe(false);
    expect(press("ArrowRight", { focus: "field" })).toBe(false);
  });
});

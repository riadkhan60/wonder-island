import { describe, expect, it } from "vitest";
import { choices, matKey, stepChoice } from "./matKeys";
import { attemptPlace, createSortState } from "./sortingGame";

const sort = createSortState({
  items: [
    { id: "a", kind: "red" },
    { id: "b", kind: "blue" },
    { id: "c", kind: "red" },
  ],
  targets: [
    { id: "R", kind: "red" },
    { id: "B", kind: "blue" },
  ],
});

describe("a play mat with the keyboard", () => {
  it("steps through the loose pieces and round again", () => {
    const seen: (string | null)[] = [];
    let chosen: string | null = null;
    for (let i = 0; i < 4; i++) seen.push((chosen = stepChoice(sort, null, chosen, "on")));
    expect(seen).toEqual(["a", "b", "c", "a"]);
    expect(stepChoice(sort, null, "a", "back")).toBe("c");
    expect(stepChoice(sort, null, null, "back")).toBe("c");
  });

  it("leaves out what is in its place", () => {
    const { state } = attemptPlace(sort, "b", "B");
    expect(choices(state, null)).toEqual(["a", "c"]);
    expect(stepChoice(state, null, "a", "on")).toBe("c");
    // A piece that has just found its place is no longer there to go on from.
    expect(stepChoice(state, null, "b", "on")).toBe("a");
  });

  it("steps through the places while a piece is held", () => {
    expect(stepChoice(sort, "a", "a", "on")).toBe("R");
    expect(stepChoice(sort, "a", "R", "on")).toBe("B");
    expect(stepChoice(sort, "a", "B", "on")).toBe("R");
  });

  it("has nothing to choose when nothing is loose", () => {
    let state = sort;
    for (const [item, target] of [["a", "R"], ["b", "B"], ["c", "R"]]) state = attemptPlace(state, item, target).state;
    expect(stepChoice(state, null, null, "on")).toBeNull();
  });

  it("knows the arrows, Space, Enter and Escape, and leaves every other key alone", () => {
    expect(["ArrowLeft", "ArrowRight", "Space", "Enter", "Escape"].map(matKey)).toEqual(["back", "on", "go", "go", "letGo"]);
    expect(["Tab", "KeyP", "ShiftLeft", "Digit1"].map(matKey)).toEqual([null, null, null, null]);
  });
});

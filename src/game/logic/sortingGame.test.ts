import { describe, expect, it } from "vitest";
import {
  attemptPlace,
  createSortState,
  hintFor,
  isRoundComplete,
  remainingItems,
  type SortRound,
} from "./sortingGame";

const round: SortRound = {
  targets: [
    { id: "basket-red", kind: "red" },
    { id: "basket-blue", kind: "blue" },
  ],
  items: [
    { id: "berry-red-1", kind: "red" },
    { id: "berry-blue-1", kind: "blue" },
    { id: "berry-red-2", kind: "red" },
  ],
};

describe("attemptPlace", () => {
  it("accepts an item dropped on the target of the same kind", () => {
    const { state, result } = attemptPlace(createSortState(round), "berry-red-1", "basket-red");
    expect(result).toBe("correct");
    expect(state.placed).toEqual({ "berry-red-1": "basket-red" });
    expect(state.mistakes).toBe(0);
  });

  it("gently rejects a mismatch and leaves the item free to try again", () => {
    const { state, result } = attemptPlace(createSortState(round), "berry-red-1", "basket-blue");
    expect(result).toBe("wrong");
    expect(state.placed).toEqual({});
    expect(state.mistakes).toBe(1);
    expect(remainingItems(state).map((i) => i.id)).toContain("berry-red-1");
  });

  it("allows unlimited attempts: fifty mistakes later the right answer still works", () => {
    let state = createSortState(round);
    for (let i = 0; i < 50; i++) state = attemptPlace(state, "berry-red-1", "basket-blue").state;
    expect(state.mistakes).toBe(50);
    const { result, state: after } = attemptPlace(state, "berry-red-1", "basket-red");
    expect(result).toBe("correct");
    expect(after.placed["berry-red-1"]).toBe("basket-red");
  });

  it("ignores items that are already placed", () => {
    const first = attemptPlace(createSortState(round), "berry-red-1", "basket-red").state;
    const { state, result } = attemptPlace(first, "berry-red-1", "basket-blue");
    expect(result).toBe("ignored");
    expect(state).toBe(first);
  });

  it("ignores unknown items and targets", () => {
    const start = createSortState(round);
    expect(attemptPlace(start, "banana", "basket-red").result).toBe("ignored");
    expect(attemptPlace(start, "berry-red-1", "bucket").result).toBe("ignored");
    expect(attemptPlace(start, "berry-red-1", "bucket").state).toBe(start);
  });

  it("does not mutate the state it was given", () => {
    const start = createSortState(round);
    attemptPlace(start, "berry-red-1", "basket-red");
    attemptPlace(start, "berry-red-1", "basket-blue");
    expect(start.placed).toEqual({});
    expect(start.mistakes).toBe(0);
  });

  it("lets several items share one target", () => {
    let state = createSortState(round);
    state = attemptPlace(state, "berry-red-1", "basket-red").state;
    state = attemptPlace(state, "berry-red-2", "basket-red").state;
    expect(Object.values(state.placed)).toEqual(["basket-red", "basket-red"]);
  });
});

describe("round completion", () => {
  it("is complete only when every item is placed", () => {
    let state = createSortState(round);
    expect(isRoundComplete(state)).toBe(false);
    state = attemptPlace(state, "berry-red-1", "basket-red").state;
    state = attemptPlace(state, "berry-blue-1", "basket-blue").state;
    expect(isRoundComplete(state)).toBe(false);
    state = attemptPlace(state, "berry-red-2", "basket-red").state;
    expect(isRoundComplete(state)).toBe(true);
    expect(remainingItems(state)).toEqual([]);
  });
});

describe("hints", () => {
  it("offers no hint before the child has struggled", () => {
    const state = attemptPlace(createSortState(round), "berry-red-1", "basket-blue").state;
    expect(hintFor(state)).toBeNull();
  });

  it("points at the right target after two misses in a row", () => {
    let state = createSortState(round);
    state = attemptPlace(state, "berry-blue-1", "basket-red").state;
    state = attemptPlace(state, "berry-blue-1", "basket-red").state;
    expect(hintFor(state)).toEqual({ itemId: "berry-blue-1", targetId: "basket-blue" });
  });

  it("clears the hint once the child gets one right", () => {
    let state = createSortState(round);
    state = attemptPlace(state, "berry-blue-1", "basket-red").state;
    state = attemptPlace(state, "berry-blue-1", "basket-red").state;
    state = attemptPlace(state, "berry-blue-1", "basket-blue").state;
    expect(hintFor(state)).toBeNull();
  });

  it("hints for a specific item when asked", () => {
    let state = createSortState(round);
    state = attemptPlace(state, "berry-blue-1", "basket-red").state;
    state = attemptPlace(state, "berry-blue-1", "basket-red").state;
    expect(hintFor(state, "berry-red-2")).toEqual({ itemId: "berry-red-2", targetId: "basket-red" });
  });
});

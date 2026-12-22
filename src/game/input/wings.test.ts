import { describe, expect, it } from "vitest";
import { flightHands } from "./wings";
import type { InputState } from "./input";

const NONE: InputState["keys"] = { up: false, down: false, left: false, right: false, run: false, cameraLeft: false, cameraRight: false };
const CENTRE = { x: 0, y: 0 };
const fly = (keys: Partial<InputState["keys"]>, stick = CENTRE, jumpHeld = false, sink = false) => flightHands({ keys: { ...NONE, ...keys }, stick, jumpHeld }, sink);

describe("the hands that fly Shimmer", () => {
  it("are still when nothing is touched, and with a thumb only resting on the stick", () => {
    expect(fly({})).toEqual({ go: 0, turn: 0, lift: 0 });
    expect(fly({}, { x: 0.08, y: -0.1 })).toEqual({ go: 0, turn: 0, lift: 0 });
  });
  it("go forward with up, turn with left and right, rise with Space and sink with down", () => {
    expect(fly({ up: true })).toEqual({ go: 1, turn: 0, lift: 0 });
    expect(fly({ left: true })).toEqual({ go: 0, turn: -1, lift: 0 });
    expect(fly({ right: true })).toEqual({ go: 0, turn: 1, lift: 0 });
    expect(fly({}, CENTRE, true)).toEqual({ go: 0, turn: 0, lift: 1 });
    expect(fly({ down: true })).toEqual({ go: 0, turn: 0, lift: -1 });
    expect(fly({ left: true, right: true, down: true }, CENTRE, true)).toEqual({ go: 0, turn: 0, lift: 0 });
  });
  it("fly with the stick and two buttons on a touch screen, back as well as forward", () => {
    expect(fly({}, { x: 0.5, y: 0.8 })).toEqual({ go: 0.8, turn: 0.5, lift: 0 });
    expect(fly({}, { x: 0, y: -0.6 })).toEqual({ go: -0.6, turn: 0, lift: 0 });
    expect(fly({}, CENTRE, false, true).lift).toBe(-1);
    // Never more than all the way, with a key and the stick together.
    expect(fly({ up: true, right: true }, { x: 1, y: 1 })).toEqual({ go: 1, turn: 1, lift: 0 });
  });
});

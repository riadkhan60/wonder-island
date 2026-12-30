import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { audio } from "./audio";
import { connectSaid, HOLD_MS } from "./said";
import { voice } from "./voice";

let speaking = false;
let steps: boolean[] = [];
let disconnect = () => {};

beforeEach(() => {
  vi.useFakeTimers();
  [speaking, steps] = [false, []];
  vi.spyOn(voice, "talking", "get").mockImplementation(() => speaking);
  vi.spyOn(audio, "setSaid").mockImplementation((said) => {
    if (steps[steps.length - 1] !== said) steps.push(said);
  });
  disconnect = connectSaid();
});
afterEach(() => {
  disconnect();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const say = (ms: number, then: number) => {
  speaking = true;
  vi.advanceTimersByTime(ms);
  speaking = false;
  vi.advanceTimersByTime(then);
};

describe("the tune while somebody speaks", () => {
  it("steps back within a fifth of a second, and comes back once nobody has spoken for a while", () => {
    vi.advanceTimersByTime(3000);
    expect(steps).toEqual([false]);
    say(200, 0);
    expect(steps).toEqual([false, true]);
    vi.advanceTimersByTime(HOLD_MS - 200);
    expect(steps).toEqual([false, true]);
    vi.advanceTimersByTime(300);
    expect(steps).toEqual([false, true, false]);
  });

  it("does not go up and down with short lines that follow each other", () => {
    for (let line = 0; line < 8; line++) say(700, 900);
    expect(steps).toEqual([true]);
  });

  it("is as loud as before when the sound is taken off the game in the middle of a line", () => {
    say(500, 0);
    disconnect();
    expect(steps).toEqual([true, false]);
  });
});

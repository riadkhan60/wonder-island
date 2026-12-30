import { describe, expect, it } from "vitest";
import { askAgain } from "./askAgain";

/** A download that breaks off a number of times before it arrives, and a clock that only notes how long it was asked to wait. */
function line(broken: number) {
  let asked = 0;
  const waited: number[] = [];
  return {
    asked: () => asked,
    waited,
    load: async () => {
      asked += 1;
      if (asked <= broken) throw new Error(`broken off ${asked}`);
      return "the game";
    },
    wait: async (seconds: number) => void waited.push(seconds),
  };
}

describe("the game's code on its way over a bad line", () => {
  it("is asked for once where the line is good", async () => {
    const { load, wait, asked, waited } = line(0);
    await expect(askAgain(load, wait)).resolves.toBe("the game");
    expect(asked()).toBe(1);
    expect(waited).toEqual([]);
  });

  it("is asked for again when it breaks off, after a little longer each time", async () => {
    const { load, wait, asked, waited } = line(3);
    await expect(askAgain(load, wait)).resolves.toBe("the game");
    expect(asked()).toBe(4);
    expect(waited).toEqual([1, 3, 6]);
  });

  it("is given up in the end, with what went wrong the last time, so that the child is told", async () => {
    const { load, wait, asked } = line(99);
    await expect(askAgain(load, wait)).rejects.toThrow("broken off 4");
    expect(asked()).toBe(4);
  });
});

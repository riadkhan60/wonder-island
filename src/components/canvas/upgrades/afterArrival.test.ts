import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useGameStore } from "@/game/state/gameStore";
import { hasWorked } from "../lib/background";
import { afterArrival } from "./afterArrival";

const arrive = (worldReady = true) => useGameStore.setState({ worldReady });

let tests = 0;
beforeEach(() => {
  vi.useFakeTimers();
  // Long after whatever the tests before have done, as the clock begins anew for each of them.
  vi.advanceTimersByTime(600_000 * ++tests);
  arrive(false);
});
afterEach(() => {
  vi.useRealTimers();
  arrive(false);
});

describe("what the new look gets ready", () => {
  it("waits until there is an island to stand on, and is then done a turn at a time", () => {
    let left = 3;
    const turn = vi.fn(() => --left === 0);
    const done = vi.fn();
    afterArrival(turn, done);
    vi.advanceTimersByTime(5000);
    expect(turn).not.toHaveBeenCalled();
    expect(hasWorked(5000)).toBe(false);
    arrive();
    expect(turn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(50);
    expect(turn).toHaveBeenCalledTimes(3);
    expect(done).toHaveBeenCalledTimes(1);
    expect(hasWorked(5000)).toBe(true);
  });

  it("is begun without waiting where there is one", () => {
    arrive();
    const done = vi.fn();
    afterArrival(() => true, done);
    vi.advanceTimersByTime(50);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("is not begun a second time on the next island", () => {
    const turn = vi.fn(() => true);
    afterArrival(turn);
    for (let island = 0; island < 3; island++) {
      arrive();
      vi.advanceTimersByTime(50);
      arrive(false);
    }
    expect(turn).toHaveBeenCalledTimes(1);
  });

  it("can be stopped while it waits and while it is being done", () => {
    const turn = vi.fn(() => false);
    afterArrival(turn)();
    arrive();
    vi.advanceTimersByTime(50);
    expect(turn).not.toHaveBeenCalled();

    arrive(false);
    const stop = afterArrival(turn);
    arrive();
    vi.advanceTimersByTime(50);
    const turns = turn.mock.calls.length;
    expect(turns).toBeGreaterThan(0);
    stop();
    vi.advanceTimersByTime(50);
    expect(turn).toHaveBeenCalledTimes(turns);
  });

  it("is upkeep where that is said of it", () => {
    afterArrival(() => true, undefined, { upkeep: true });
    arrive();
    vi.advanceTimersByTime(50);
    expect(hasWorked(5000)).toBe(false);
  });

  it("is all of it: none of the upgrades goes to work in the background by itself", () => {
    const files = readdirSync(__dirname, { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."));
    expect(files.length).toBeGreaterThan(40);
    const working = files.filter((file) => readFileSync(`${__dirname}/${file}`, "utf8").includes("inBackground"));
    expect(working).toEqual(["afterArrival.ts"]);
  });
});

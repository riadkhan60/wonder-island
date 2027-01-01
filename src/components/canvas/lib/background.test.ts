import { afterEach, describe, expect, it, vi } from "vitest";
import { finish, hasWorked, inBackground, workFor } from "./background";

/** Ten steps of work, each taking three milliseconds on `clock`, noting which it took. */
function* tenSteps(clock: { now: number }, log: number[]): Generator<void, string, void> {
  for (let i = 0; i < 10; i++) {
    clock.now += 3;
    log.push(i);
    yield;
  }
  return "built";
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("work done a step at a time", () => {
  it("takes steps until its time is up, always at least one, and says when the work is done", () => {
    const clock = { now: 0 };
    const log: number[] = [];
    const work = tenSteps(clock, log);
    expect(workFor(work, 7, () => clock.now)).toBe(false);
    expect(log).toEqual([0, 1, 2]);
    expect(workFor(work, 0, () => clock.now)).toBe(false);
    expect(log).toEqual([0, 1, 2, 3]);
    expect(workFor(work, Infinity, () => clock.now)).toBe(true);
    expect(log).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(workFor(work, 7, () => clock.now)).toBe(true);
  });

  it("can be finished all at once, giving what it makes", () => {
    const log: number[] = [];
    expect(finish(tenSteps({ now: 0 }, log))).toBe("built");
    expect(log).toHaveLength(10);
  });

  it("goes on in tasks of its own, at the priority of what is soon to be seen (never starved by a busy page), until its turns say it is done", async () => {
    const priorities: string[] = [];
    vi.stubGlobal("scheduler", {
      postTask: (task: () => void, options: { priority: string; signal: AbortSignal }) => {
        priorities.push(options.priority);
        return Promise.resolve().then(task);
      },
    });
    let turns = 0;
    await new Promise<void>((done) => inBackground(() => ++turns === 3, done));
    expect(turns).toBe(3);
    expect(priorities).toEqual(["user-visible", "user-visible", "user-visible"]);
  });

  it("goes on in timers where the browser has no scheduler, and stops when asked to", () => {
    vi.useFakeTimers();
    let turns = 0;
    let finished = false;
    const stop = inBackground(
      () => ++turns === 5,
      () => (finished = true),
    );
    expect(turns).toBe(0);
    vi.advanceTimersToNextTimer();
    vi.advanceTimersToNextTimer();
    expect(turns).toBe(2);
    stop();
    vi.runAllTimers();
    expect(turns).toBe(2);
    expect(finished).toBe(false);
  });

  it("tells whether anything has been got ready in the last few seconds", () => {
    vi.useFakeTimers();
    vi.advanceTimersByTime(60_000);
    expect(hasWorked(3000)).toBe(false);
    let turns = 0;
    const stop = inBackground(() => ++turns === 2);
    expect(hasWorked(3000)).toBe(false);
    vi.advanceTimersToNextTimer();
    vi.advanceTimersToNextTimer();
    expect(turns).toBe(2);
    vi.advanceTimersByTime(2900);
    expect(hasWorked(3000)).toBe(true);
    vi.advanceTimersByTime(200);
    expect(hasWorked(3000)).toBe(false);
    stop();
    // Nothing is being got ready any more by work that has been stopped.
    inBackground(() => false)();
    vi.runAllTimers();
    expect(hasWorked(3000)).toBe(false);
  });

  it("says nothing of upkeep, which goes on for as long as the game does: a device has to keep up with that as well", () => {
    vi.useFakeTimers();
    // Long after whatever the other tests have done.
    vi.advanceTimersByTime(600_000);
    let turns = 0;
    inBackground(() => ++turns === 3, undefined, { upkeep: true });
    vi.runAllTimers();
    expect(turns).toBe(3);
    expect(hasWorked(3000)).toBe(false);
    inBackground(() => true);
    vi.runAllTimers();
    expect(hasWorked(3000)).toBe(true);
  });

  it("lets it be known when something goes wrong in the work, as it is where there is no scheduler, and says nothing of work that was only stopped", async () => {
    const heard = vi.fn();
    vi.stubGlobal("reportError", heard);
    // As the browser does it: whatever a task throws, its promise is turned away with that.
    vi.stubGlobal("scheduler", {
      postTask: async (task: () => void, { signal }: { signal: AbortSignal }) => {
        await Promise.resolve();
        signal.throwIfAborted();
        task();
      },
    });
    const wrong = new TypeError("an odd model");
    const done = vi.fn();
    inBackground(() => {
      throw wrong;
    }, done);
    inBackground(() => false)();
    await new Promise((later) => setTimeout(later, 5));
    expect(heard.mock.calls).toEqual([[wrong]]);
    expect(done).not.toHaveBeenCalled();
  });

  it("stops a task the browser has already been given from doing anything", async () => {
    const tasks: (() => void)[] = [];
    vi.stubGlobal("scheduler", {
      postTask: (task: () => void, options: { signal: AbortSignal }) =>
        new Promise<void>((resolve, reject) => {
          tasks.push(() => (options.signal.aborted ? reject(new DOMException("Stopped", "AbortError")) : resolve(task())));
        }),
    });
    let turns = 0;
    const stop = inBackground(() => {
      turns++;
      return false;
    });
    stop();
    for (const task of tasks.splice(0)) task();
    await Promise.resolve();
    expect(turns).toBe(0);
  });
});

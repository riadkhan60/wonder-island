/**
 * Long work done a step at a time, so that the game never stops for it:
 * work written as a generator that yields after each short step, taken a few
 * steps at a time, in tasks of their own or between frames.
 */

/**
 * Takes steps of `work` until `budget` milliseconds of `clock` have gone by,
 * and at least one, however little the budget. True once the work is done.
 */
export function workFor(work: Iterator<unknown, unknown, undefined>, budget: number, clock: () => number = () => performance.now()): boolean {
  const start = clock();
  for (;;) {
    if (work.next().done) return true;
    if (clock() - start >= budget) return false;
  }
}

/** Does all of `work` at once, and gives what it makes. */
export function finish<T>(work: Iterator<unknown, T, undefined>): T {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

/** When a turn was last taken, by `performance.now()`. */
let lastTurn = -Infinity;
/** Whether anything has been got ready this way within the last so many milliseconds: then the pictures may have been slower than the device makes them. */
export const hasWorked = (within: number): boolean => performance.now() - lastTurn < within;

/** The browser's scheduler, where it has one. */
interface Scheduler {
  postTask(task: () => void, options: { priority: "user-visible"; signal: AbortSignal }): Promise<unknown>;
}

/**
 * Takes `turn` after turn, each in a task of its own that the browser fits in
 * between drawing frames and answering a child's taps (at the priority of
 * what is soon to be seen where it has a scheduler, after whatever is already
 * queued where it has not), until a turn says the work is done, then calls
 * `done`. Each turn should take a few milliseconds at most. Gives a way to
 * stop before then.
 *
 * `upkeep` is what goes on for as long as the game does, like looking round
 * every second for what has come or gone: `hasWorked` says nothing of it, as
 * pictures that are slow with it will be slow for ever.
 *
 * Not at the browser's background priority: that waits for the page to have
 * nothing else to do, which a page busy drawing every frame may never have.
 */
export function inBackground(turn: () => boolean, done?: () => void, { upkeep = false } = {}): () => void {
  const stopping = new AbortController();
  const { signal } = stopping;
  const scheduler = (globalThis as { scheduler?: Partial<Scheduler> }).scheduler;
  const next = () => {
    if (scheduler?.postTask) {
      // A task stopped before it ran is turned away by the browser: nothing to be done about that. Whatever else goes wrong is told as it is without a scheduler.
      scheduler.postTask(take, { priority: "user-visible", signal }).catch((reason) => {
        if (!signal.aborted) reportError(reason);
      });
    } else {
      setTimeout(take, 0);
    }
  };
  const take = () => {
    if (signal.aborted) return;
    if (!upkeep) lastTurn = performance.now();
    if (turn()) done?.();
    else next();
  };
  next();
  return () => stopping.abort();
}

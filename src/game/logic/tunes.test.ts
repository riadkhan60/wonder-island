import { describe, expect, it } from "vitest";
import {
  TUNE_HINT_AFTER,
  TUNE_ROUNDS,
  TUNE_TIMING,
  makeTune,
  replayTune,
  startTune,
  stepOnStone,
  tickTune,
  tuneHint,
  tuneLength,
  type TuneEvent,
  type TuneState,
} from "./tunes";

/** Plays a tune to its end: every note, then Milo's turn. */
function listenToTheEnd(state: TuneState): { state: TuneState; events: TuneEvent[] } {
  const events: TuneEvent[] = [];
  let now = state.since;
  let current: TuneState | null = state;
  while (current && current.phase === "listen") {
    now += 0.05;
    const result = tickTune(current, now, 5);
    events.push(...result.events);
    current = result.state;
  }
  return { state: current!, events };
}

/** Hops on every stone of the tune, in order. */
function copyAll(state: TuneState, now: number): { state: TuneState; events: TuneEvent[] } {
  const events: TuneEvent[] = [];
  let current = state;
  for (const note of state.notes) {
    const result = stepOnStone(current, note, now);
    events.push(...result.events);
    current = result.state;
  }
  return { state: current, events };
}

describe("the tunes of the music box", () => {
  it("grow by one note each time: two, then three, then four", () => {
    expect(TUNE_ROUNDS).toBe(3);
    expect([0, 1, 2].map(tuneLength)).toEqual([2, 3, 4]);
  });

  it("has four notes in a tune played just for fun, once all three are copied", () => {
    expect(tuneLength(TUNE_ROUNDS)).toBe(4);
  });

  it("never asks for the same stone twice in a row, so every note is a new hop", () => {
    for (let seed = 0; seed < 300; seed++) {
      const tune = makeTune(5, 4, seed);
      for (let i = 1; i < tune.length; i++) expect(tune[i]).not.toBe(tune[i - 1]);
    }
  });

  it("only uses stones there are", () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const stones of [5, 8]) {
        const tune = makeTune(stones, 4, seed);
        expect(tune).toHaveLength(4);
        for (const note of tune) {
          expect(Number.isInteger(note)).toBe(true);
          expect(note).toBeGreaterThanOrEqual(0);
          expect(note).toBeLessThan(stones);
        }
      }
    }
  });

  it("plays the same tune for the same seed, and many different tunes over many seeds", () => {
    expect(makeTune(5, 4, 42)).toEqual(makeTune(5, 4, 42));
    const different = new Set(Array.from({ length: 200 }, (_, seed) => makeTune(5, 3, seed).join(",")));
    expect(different.size).toBeGreaterThan(30);
  });

  it("uses every stone now and then", () => {
    const used = new Set<number>();
    for (let seed = 0; seed < 200; seed++) for (const note of makeTune(8, 4, seed)) used.add(note);
    expect([...used].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});

describe("listening to a tune", () => {
  it("starts with the music box playing, from the first note", () => {
    const state = startTune(0, 5, 7, 10);
    expect(state).toMatchObject({ phase: "listen", round: 0, index: 0, since: 10, plays: 1 });
    expect(state.notes).toEqual(makeTune(5, 2, state.seed));
  });

  it("gives a child a moment before the first note", () => {
    const state = startTune(0, 5, 7, 10);
    const early = tickTune(state, 10 + TUNE_TIMING.lead - 0.01, 5);
    expect(early.events).toEqual([]);
    expect(early.state).toBe(state);
  });

  it("plays each note in turn, one at a time", () => {
    const state = startTune(1, 5, 7, 0);
    const first = tickTune(state, TUNE_TIMING.lead + 0.01, 5);
    expect(first.events).toEqual([{ type: "note", note: state.notes[0], index: 0 }]);
    expect(first.state).toMatchObject({ phase: "listen", index: 1 });
    // Nothing more until the next note is due.
    expect(tickTune(first.state!, TUNE_TIMING.lead + TUNE_TIMING.gap - 0.01, 5).events).toEqual([]);
    const second = tickTune(first.state!, TUNE_TIMING.lead + TUNE_TIMING.gap + 0.01, 5);
    expect(second.events).toEqual([{ type: "note", note: state.notes[1], index: 1 }]);
  });

  it("never skips a note, even after a long pause", () => {
    const state = startTune(2, 5, 7, 0);
    const late = tickTune(state, 100, 5);
    expect(late.events.filter((e) => e.type === "note").map((e) => (e as { note: number }).note)).toEqual(state.notes);
  });

  it("hands over to Milo once the last note has rung", () => {
    const { state, events } = listenToTheEnd(startTune(0, 5, 3, 0));
    expect(events.map((e) => e.type)).toEqual(["note", "note", "turn"]);
    expect(state).toMatchObject({ phase: "copy", index: 0 });
  });

  it("does not count hops while the music box is still playing", () => {
    const state = startTune(0, 5, 3, 0);
    const hop = stepOnStone(state, state.notes[0], 1);
    expect(hop.events).toEqual([]);
    expect(hop.state).toBe(state);
  });
});

describe("copying a tune", () => {
  it("counts each right stone", () => {
    const { state } = listenToTheEnd(startTune(1, 5, 11, 0));
    const hop = stepOnStone(state, state.notes[0], 9);
    expect(hop.events).toEqual([{ type: "right", note: state.notes[0], index: 0 }]);
    expect(hop.state).toMatchObject({ phase: "copy", index: 1 });
  });

  it("cheers when the whole tune is copied", () => {
    const { state } = listenToTheEnd(startTune(0, 5, 11, 0));
    const { state: after, events } = copyAll(state, 9);
    expect(events.map((e) => e.type)).toEqual(["right", "right", "copied"]);
    expect(events.at(-1)).toEqual({ type: "copied", round: 0 });
    expect(after).toMatchObject({ phase: "cheer", since: 9 });
  });

  it("counts a right stone the moment Milo is on it, even as he runs on", () => {
    const { state } = listenToTheEnd(startTune(1, 5, 11, 0));
    const hop = stepOnStone(state, state.notes[0], 9, false);
    expect(hop.events).toEqual([{ type: "right", note: state.notes[0], index: 0 }]);
    expect(hop.state).toMatchObject({ phase: "copy", index: 1 });
    expect(hop.settled).toBe(true);
  });

  it("lets Milo pass over a wrong stone on his way to the right one: it only sings", () => {
    const { state } = listenToTheEnd(startTune(1, 5, 11, 0));
    const passed = [0, 1, 2, 3, 4].find((note) => note !== state.notes[0])!;
    const over = stepOnStone(state, passed, 9, false);
    expect(over.events).toEqual([]);
    expect(over.state).toBe(state);
    // Not settled: if he stops on it, it still counts.
    expect(over.settled).toBe(false);
    const on = stepOnStone(over.state, state.notes[0], 9.4, false);
    expect(on.events).toEqual([{ type: "right", note: state.notes[0], index: 0 }]);
  });

  it("counts a wrong stone once Milo stops on it", () => {
    const { state } = listenToTheEnd(startTune(1, 5, 11, 0));
    const wrongNote = [0, 1, 2, 3, 4].find((note) => note !== state.notes[0])!;
    const stopped = stepOnStone(stepOnStone(state, wrongNote, 9, false).state, wrongNote, 9.5, true);
    expect(stopped.events).toEqual([{ type: "wrong", note: wrongNote }]);
    expect(stopped.state).toMatchObject({ phase: "listen", index: 0, plays: 2 });
    expect(stopped.settled).toBe(true);
  });

  it("does not count going back onto the stone just hopped on: a tune never asks for the same stone twice in a row", () => {
    const { state } = listenToTheEnd(startTune(1, 5, 11, 0));
    const first = stepOnStone(state, state.notes[0], 9).state;
    // He ran a little past it and came back to stand on it.
    const back = stepOnStone(first, state.notes[0], 9.6, true);
    expect(back.events).toEqual([]);
    expect(back.state).toBe(first);
    expect(back.settled).toBe(true);
  });

  it("uses up a step taken while the music box plays or cheers: Milo steps off and on again", () => {
    const playing = startTune(1, 5, 11, 0);
    expect(stepOnStone(playing, playing.notes[0], 0.2, false).settled).toBe(true);
    const { state } = listenToTheEnd(playing);
    const cheering = copyAll(state, 9).state;
    expect(stepOnStone(cheering, 0, 9.5, false).settled).toBe(true);
  });

  it("plays the very same tune again after a wrong stone: no points lost, no tries counted down", () => {
    const { state } = listenToTheEnd(startTune(2, 5, 11, 0));
    const wrongNote = [0, 1, 2, 3, 4].find((note) => note !== state.notes[0])!;
    const hop = stepOnStone(state, wrongNote, 20);
    expect(hop.events).toEqual([{ type: "wrong", note: wrongNote }]);
    expect(hop.state).toMatchObject({ phase: "listen", index: 0, plays: 2, notes: state.notes, round: 2 });
  });

  it("waits a moment after a wrong stone before playing the tune again, so a gentle word can be said first", () => {
    const { state } = listenToTheEnd(startTune(1, 5, 11, 0));
    const wrongNote = [0, 1, 2, 3, 4].find((note) => note !== state.notes[0])!;
    const again = stepOnStone(state, wrongNote, 20).state;
    const firstNote = 20 + TUNE_TIMING.retry + TUNE_TIMING.lead;
    expect(TUNE_TIMING.retry).toBeGreaterThan(1);
    expect(tickTune(again, firstNote - 0.01, 5).events).toEqual([]);
    expect(tickTune(again, firstNote + 0.01, 5).events).toEqual([{ type: "note", note: state.notes[0], index: 0 }]);
  });

  it("lets a child get it wrong as often as they like", () => {
    let { state } = listenToTheEnd(startTune(0, 5, 5, 0));
    for (let tries = 0; tries < 20; tries++) {
      const wrongNote = [0, 1, 2, 3, 4].find((note) => note !== state.notes[0])!;
      state = listenToTheEnd(stepOnStone(state, wrongNote, state.since + 1).state).state;
    }
    expect(state.phase).toBe("copy");
    expect(copyAll(state, state.since + 1).events.at(-1)).toEqual({ type: "copied", round: 0 });
  });

  it("can be heard again from the music box, from the beginning", () => {
    const { state } = listenToTheEnd(startTune(1, 5, 5, 0));
    const halfway = stepOnStone(state, state.notes[0], 9).state;
    const again = replayTune(halfway, 12);
    expect(again).toMatchObject({ phase: "listen", index: 0, since: 12, plays: 2, notes: state.notes });
  });
});

describe("after a tune is copied", () => {
  it("starts a longer tune once the cheering is over", () => {
    const { state } = listenToTheEnd(startTune(0, 5, 5, 0));
    const cheer = copyAll(state, 10).state;
    expect(tickTune(cheer, 10 + TUNE_TIMING.cheer - 0.01, 5).state).toBe(cheer);
    const next = tickTune(cheer, 10 + TUNE_TIMING.cheer + 0.01, 5);
    expect(next.events).toEqual([{ type: "next", round: 1 }]);
    expect(next.state).toMatchObject({ phase: "listen", round: 1, index: 0, plays: 1 });
    expect(next.state!.notes).toHaveLength(3);
    expect(next.state!.notes).toEqual(makeTune(5, 3, next.state!.seed));
  });

  it("ends after the third tune", () => {
    const { state } = listenToTheEnd(startTune(TUNE_ROUNDS - 1, 5, 5, 0));
    const cheer = copyAll(state, 10).state;
    const end = tickTune(cheer, 10 + TUNE_TIMING.cheer + 0.01, 5);
    expect(end).toEqual({ state: null, events: [{ type: "end" }] });
  });

  it("ends after a tune played just for fun", () => {
    const { state } = listenToTheEnd(startTune(TUNE_ROUNDS, 5, 5, 0));
    expect(state.notes).toHaveLength(4);
    const cheer = copyAll(state, 10);
    expect(cheer.events.at(-1)).toEqual({ type: "copied", round: TUNE_ROUNDS });
    expect(tickTune(cheer.state, 10 + TUNE_TIMING.cheer + 0.01, 5).events).toEqual([{ type: "end" }]);
  });

  it("does not count hops while cheering", () => {
    const { state } = listenToTheEnd(startTune(0, 5, 5, 0));
    const cheer = copyAll(state, 10).state;
    expect(stepOnStone(cheer, cheer.notes[0], 11)).toEqual({ state: cheer, events: [], settled: true });
  });
});

describe("a helping hand", () => {
  /** Hops on a wrong stone, then listens to the tune again to its end. */
  function missOnce(state: TuneState): TuneState {
    const wrongNote = [0, 1, 2, 3, 4].find((note) => note !== state.notes[state.index])!;
    return listenToTheEnd(stepOnStone(state, wrongNote, state.since + 1).state).state;
  }

  it("gives no hint while a child is still finding the tune by ear", () => {
    let { state } = listenToTheEnd(startTune(1, 5, 5, 0));
    expect(tuneHint(state)).toBeNull();
    state = missOnce(state);
    expect(state.plays).toBe(2);
    expect(tuneHint(state)).toBeNull();
  });

  it("shows the next stone to hop on once the tune has been played three times", () => {
    const { state } = listenToTheEnd(startTune(1, 5, 5, 0));
    const third = missOnce(missOnce(state));
    expect(third.plays).toBe(TUNE_HINT_AFTER);
    expect(tuneHint(third)).toBe(third.notes[0]);
    const halfway = stepOnStone(third, third.notes[0], third.since + 1).state;
    expect(tuneHint(halfway)).toBe(third.notes[1]);
  });

  it("never gives the tune away while the music box is playing or cheering", () => {
    const { state } = listenToTheEnd(startTune(0, 5, 5, 0));
    const third = missOnce(missOnce(state));
    expect(tuneHint(replayTune(third, third.since + 1))).toBeNull();
    expect(tuneHint(copyAll(third, third.since + 1).state)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import {
  CLIMB,
  climbCue,
  climbHint,
  climbLetters,
  pickHold,
  startClimb,
  tickClimb,
  type ClimbEvent,
  type ClimbState,
} from "./abcClimb";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Lets time pass, a sixtieth of a second at a go, keeping every event. */
function wait(state: ClimbState, from: number, seconds: number) {
  const events: (ClimbEvent & { at: number })[] = [];
  let s = state;
  let now = from;
  for (; now < from + seconds; now += 1 / 60) {
    const result = tickClimb(s, now);
    s = result.state;
    for (const event of result.events) events.push({ ...event, at: now });
  }
  return { state: s, events, now };
}

/** Climbs the whole rock picking only right holds; returns every event. */
function climbRight(round: number, seed = 4) {
  let state = startClimb(round, seed, 0);
  let now = 0;
  const events: ClimbEvent[] = [];
  for (let guard = 0; guard < 200 && state.phase !== "done"; guard++) {
    const waited = wait(state, now, 0.5);
    state = waited.state;
    now = waited.now;
    events.push(...waited.events);
    if (state.phase === "choose") {
      const picked = pickHold(state, state.rows[state.row].answer, now);
      state = picked.state;
      events.push(...picked.events);
    }
  }
  return { state, events };
}

describe("the letters on the rock", () => {
  it("climbs seven letters in order each time, A to G, then H to N, then O to U, then on to Z, and round again", () => {
    expect(climbLetters(1).join("")).toBe("ABCDEFG");
    expect(climbLetters(2).join("")).toBe("HIJKLMN");
    expect(climbLetters(3).join("")).toBe("OPQRSTU");
    expect(climbLetters(4).join("")).toBe("TUVWXYZ");
    expect(climbLetters(5)).toEqual(climbLetters(1));
    const all = new Set([1, 2, 3, 4].flatMap(climbLetters));
    expect([...all].sort().join("")).toBe(ALPHABET);
    for (let round = 1; round <= 4; round++) expect(climbLetters(round)).toHaveLength(CLIMB.rows);
  });

  it("offers three different letters on each row, just one of them the next letter, the others close by in the alphabet", () => {
    for (let seed = 0; seed < 30; seed++) {
      for (const round of [1, 2, 3, 4]) {
        const state = startClimb(round, seed, 0);
        const letters = climbLetters(round);
        expect(state.rows).toHaveLength(CLIMB.rows);
        state.rows.forEach((row, r) => {
          expect(row.letters).toHaveLength(CLIMB.columns);
          expect(new Set(row.letters).size).toBe(CLIMB.columns);
          expect(row.letters[row.answer]).toBe(letters[r]);
          for (const [c, letter] of row.letters.entries()) {
            if (c === row.answer) continue;
            expect(letter).not.toBe(letters[r]);
            expect(Math.abs(ALPHABET.indexOf(letter) - ALPHABET.indexOf(letters[r]))).toBeLessThanOrEqual(4);
          }
        });
        expect(startClimb(round, seed, 0).rows).toEqual(state.rows);
      }
    }
  });

  it("moves the right letter about, never in the same place three rows running", () => {
    const places = new Set<number>();
    for (let seed = 0; seed < 30; seed++) {
      const { rows } = startClimb(1, seed, 0);
      for (let r = 2; r < rows.length; r++) {
        expect(rows[r].answer === rows[r - 1].answer && rows[r].answer === rows[r - 2].answer).toBe(false);
      }
      rows.forEach((row) => places.add(row.answer));
    }
    expect(places).toEqual(new Set([0, 1, 2]));
  });
});

describe("climbing", () => {
  it("starts at the foot of the rock and asks for the first letter", () => {
    const state = startClimb(1, 4, 0);
    expect(state.phase).toBe("ready");
    expect(state.row).toBe(0);
    const { state: ready, events } = wait(state, 0, CLIMB.startTime + 0.1);
    expect(ready.phase).toBe("choose");
    expect(events).toEqual([expect.objectContaining({ type: "ask", row: 0, letter: "A" })]);
  });

  it("climbs up to a right hold, then asks for the next letter", () => {
    const ready = wait(startClimb(1, 4, 0), 0, CLIMB.startTime + 0.1);
    const now = ready.now;
    let state = ready.state;
    const answer = state.rows[0].answer;
    const picked = pickHold(state, answer, now);
    expect(picked.events).toEqual([{ type: "reach", row: 0, column: answer, letter: "A" }]);
    state = picked.state;
    expect(state.phase).toBe("climbing");
    expect(state.column).toBe(answer);
    // Picking again while Milo is still climbing does nothing.
    expect(pickHold(state, 0, now + 0.1)).toEqual({ state, events: [] });
    const after = wait(state, now, CLIMB.climbTime + 0.1);
    expect(after.state.phase).toBe("choose");
    expect(after.state.row).toBe(1);
    expect(after.events).toEqual([expect.objectContaining({ type: "ask", row: 1, letter: "B" })]);
  });

  it("only wobbles a wrong hold, naming its letter and the one wanted, and lets the child try again as often as they like", () => {
    let { state, now } = wait(startClimb(2, 9, 0), 0, CLIMB.startTime + 0.1);
    const wrong = [0, 1, 2].find((c) => c !== state.rows[0].answer)!;
    for (let i = 0; i < 12; i++) {
      const picked = pickHold(state, wrong, now);
      expect(picked.events).toEqual([{ type: "nope", row: 0, column: wrong, letter: state.rows[0].letters[wrong], want: "H" }]);
      state = picked.state;
      expect(state.phase).toBe("choose");
      expect(state.row).toBe(0);
      now += 1;
    }
    const right = pickHold(state, state.rows[0].answer, now);
    expect(right.events[0].type).toBe("reach");
  });

  it("makes the right hold glow after two wrong picks on a row, and not on the next row until it is needed again", () => {
    let { state, now } = wait(startClimb(1, 2, 0), 0, CLIMB.startTime + 0.1);
    const wrong = [0, 1, 2].find((c) => c !== state.rows[0].answer)!;
    expect(climbHint(state)).toBeNull();
    state = pickHold(state, wrong, now).state;
    expect(climbHint(state)).toBeNull();
    state = pickHold(state, wrong, now).state;
    expect(climbHint(state)).toBe(state.rows[0].answer);
    state = pickHold(state, state.rows[0].answer, now).state;
    expect(climbHint(state)).toBeNull();
    ({ state, now } = wait(state, now, CLIMB.climbTime + 0.1));
    expect(state.row).toBe(1);
    expect(climbHint(state)).toBeNull();
  });

  it("rings the bell at the top, slides back down and is done", () => {
    const { state, events } = climbRight(1);
    expect(state.phase).toBe("done");
    const types = events.map((e) => e.type);
    expect(types.filter((t) => t === "reach")).toHaveLength(CLIMB.rows);
    expect(types.filter((t) => t === "ask")).toHaveLength(CLIMB.rows);
    expect(types.slice(-3)).toEqual(["top", "down", "done"]);
    expect(state.row).toBe(CLIMB.rows);
  });

  it("waits for a pick for as long as it takes, with no clock", () => {
    const { state } = wait(startClimb(1, 4, 0), 0, CLIMB.startTime + 0.1);
    const { state: later, events } = wait(state, CLIMB.startTime + 0.1, 600);
    // Only the right hold begins to glow, once.
    expect(events.map(({ type }) => type)).toEqual(["glow"]);
    expect(events[0].at).toBeCloseTo(CLIMB.startTime + CLIMB.hintTime, 0);
    expect(climbHint(later)).toBe(later.rows[0].answer);
    expect(climbHint(state)).toBeNull();
    expect(later.phase).toBe("choose");
    expect(later.row).toBe(0);
    // The next row starts afresh, and so does the quiet while with every pick.
    const up = pickHold(later, later.rows[0].answer, 700).state;
    expect(climbHint(wait(up, 700, 10).state)).toBeNull();
    const tried = pickHold(wait(state, 1.3, 19).state, (state.rows[0].answer + 1) % 3, 20.3).state;
    expect(climbHint(wait(tried, 20.3, 20).state)).toBeNull();
    // A long pause is not a quiet while.
    expect(climbHint(tickClimb(state, 500).state)).toBeNull();
  });

  it("asks for each letter by name", () => {
    const { events } = climbRight(3, 7);
    expect(events.filter((e) => e.type === "ask").map((e) => (e.type === "ask" ? e.letter : ""))).toEqual(climbLetters(3));
  });
});

describe("help", () => {
  it("shows the alphabet with the next letter lit in the first round, less in the second, and leaves the child to it in the third", () => {
    expect(climbCue(1)).toBe(2);
    expect(climbCue(2)).toBe(1);
    expect(climbCue(3)).toBe(0);
    expect(climbCue(4)).toBe(0);
    expect(startClimb(2, 1, 0).cue).toBe(1);
  });
});

/**
 * Beat and Rest, at Griff's leaf drum over the silk bridge: keeping a beat,
 * and leaving a rest. It is never about high notes and low ones, which the
 * music box is for.
 *
 * Griff taps a row of beats and rests while a light runs along it. Then it is
 * the child's turn: the light waits at the first beat for as long as they
 * like, and their first tap sets it going. A tap near a beat is a good one.
 * The first round's rows have four beats with a rest among them, the second's
 * eight, twice as quick. In the third round the child makes up a row, and
 * the whole band plays it.
 *
 * A row that did not come out is simply played again, a little slower and
 * with its beats lit. After three tries the light waits at every beat until
 * it is tapped, so every row comes out in the end.
 *
 * A row is there to be listened to, so nobody talks over it: before one is
 * begun, by Griff or the band, they wait until what is being said is over.
 */
import { createRng, pick } from "@/game/core/rng";

/** How the game is played, in seconds. */
export const DRUMMING = {
  /** The rows Griff taps, a beat as x and a rest as a full stop: each starts with a beat, and has a rest. */
  rows: [
    ["xx.x", "x.xx", "x.x.", "xxx.", "x..x"],
    ["x.xxx.x.", "xxx.xxx.", "x.x.xxx.", "xxx.x.x.", "x.xxx.xx"],
  ],
  /** The time from one place of the row to the next, in each of the rounds. */
  steps: [0.72, 0.42, 0.42],
  /** How far from a beat a tap may be, as a share of a step, and so much more than that in seconds. */
  window: 0.42,
  /** Beats missed, or taps in a rest, that a row may have and still be kept, in each round. */
  spare: [0, 1],
  /** How much slower each try is than the one before, and the slowest. */
  slower: 1.2,
  slowest: 1.5,
  /** Tries before the beats light up, and before the light waits at each. */
  litAfter: 1,
  waitAfter: 3,
  rowsNeeded: 3,
  /** The places of a row made up by the child, the rows made up, and how often the band plays each through. */
  places: 8,
  madeNeeded: 2,
  bandTimes: 2,
  /** The breath before Griff taps, the rest once a row is kept or not, and the cheer. */
  breath: 0.9,
  rest: 1.6,
  cheer: 2.6,
  /** The pause after somebody has been talking before a row begins, and the longest a row waits for them. */
  hush: 0.35,
  longestHush: 9,
  /** A long quiet while: on the child's turn Griff taps the row once more, and over their own row he says what comes next. */
  remind: 12,
} as const;

/** Griff taps; the child's turn; a rest after it; the child makes up a row; the band plays it; the cheer. */
export type DrumPhase = "listen" | "turn" | "rest" | "make" | "band" | "finish" | "done";

export interface DrumState {
  phase: DrumPhase;
  round: number;
  seed: number;
  time: number;
  played: number;
  /** When this phase began, or the child last pressed something. */
  since: number;
  /** The row: a beat at each place, or a rest. */
  row: readonly boolean[];
  step: number;
  /** The place the light is at, or -1 before it starts. */
  at: number;
  /** When the child's first tap set the light going, or null while it waits for that. */
  going: number | null;
  /** The places tapped on this turn, and the taps that fell in a rest. */
  tapped: readonly number[];
  extra: number;
  /** How long the row about to begin has waited for quiet. */
  held: number;
  /** Whether what a row being made up still wants is lit, after a long quiet while. */
  lit: boolean;
  /** Whether the row just played was kept. */
  good: boolean;
  tries: number;
  /** The rows played already, by their place in the list. */
  used: readonly number[];
  right: number;
  need: number;
  said: boolean;
}

export type DrumPress = "left" | "right" | "up" | "go";

/** What a row being made up still wants: a beat to hear, a rest to be one, or only to be played. */
export type DrumWant = "beat" | "rest" | "play";

export type DrumEvent =
  /** Griff is about to tap a new row, or the last one `again` after a long quiet while; or the child is to make one up. */
  | { type: "ask"; round: number; first: boolean; again: boolean }
  /** The light has come to a place in Griff's row, or in the band's. */
  | { type: "hear"; place: number; beat: boolean; band: boolean }
  /** It is the child's turn; `waits` once the light waits at every beat. */
  | { type: "turn"; waits: boolean }
  /** The child tapped: near a beat, or in a rest. */
  | { type: "tap"; place: number; good: boolean }
  | { type: "right"; right: number; need: number }
  /** The row did not come out: a beat was missed, or a rest was tapped in. It is to be heard again. */
  | { type: "other"; why: "beat" | "rest" }
  | { type: "move"; place: number }
  | { type: "set"; place: number; beat: boolean }
  | { type: "nudge"; why: "no-beat" | "no-rest" }
  /** The child has long been quiet over their own row. */
  | { type: "remind"; wants: DrumWant }
  | { type: "band" }
  | { type: "finish" }
  | { type: "done"; passed: true };

type Played = { state: DrumState; events: DrumEvent[] };

const MAX_GAP = 0.1;
const SPREAD = 7919;
const EMPTY: readonly boolean[] = Array.from({ length: DRUMMING.places }, () => false);

/** The `n`th row of a round, never one that was played already. */
function dealt(round: number, seed: number, used: readonly number[]): { row: readonly boolean[]; pickOf: number } {
  const rows = DRUMMING.rows[round - 1];
  const rng = createRng(seed + used.length * SPREAD);
  const pickOf = pick(
    rng,
    rows.map((_, i) => i).filter((i) => !used.includes(i)),
  );
  return { row: rows[pickOf].split("").map((mark) => mark === "x"), pickOf };
}

/** A round of Beat and Rest. A round there is none of is played as the nearest there is. */
export function startDrumming(round: number, seed: number, now: number): DrumState {
  const at = Math.max(1, Math.min(3, round));
  const base = {
    round: at,
    seed,
    time: now,
    played: 0,
    since: 0,
    step: DRUMMING.steps[at - 1] as number,
    at: -1,
    going: null,
    tapped: [],
    extra: 0,
    held: 0,
    lit: false,
    good: false,
    tries: 0,
    right: 0,
    said: false,
  };
  if (at === 3) return { ...base, phase: "make", row: EMPTY, at: 0, used: [], need: DRUMMING.madeNeeded };
  const { row, pickOf } = dealt(at, seed, []);
  return { ...base, phase: "listen", row, used: [pickOf], need: DRUMMING.rowsNeeded };
}

/** Whether the beats of the row are lit on the child's turn. */
export const drumLit = (s: DrumState): boolean => s.phase === "turn" && s.tries >= DRUMMING.litAfter;
/** Whether the light waits at every beat until it is tapped. */
export const drumWaits = (s: DrumState): boolean => s.tries >= DRUMMING.waitAfter;

export function drumWants(s: Pick<DrumState, "row">): DrumWant {
  if (!s.row.some(Boolean)) return "beat";
  return s.row.every(Boolean) ? "rest" : "play";
}

/** The game a moment on. The first tick tells what is to be done. `talking` is whether somebody is being heard to talk. */
export function tickDrumming(state: DrumState, now: number, talking = false): Played {
  const events: DrumEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", round: s.round, first: true, again: false });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step(hushed({ ...s, played: s.played + dt }, dt, talking), events);
  return { state: { ...s, time: now }, events };
}

/** A row about to begin is put off while somebody talks, until just after they have done. */
function hushed(s: DrumState, dt: number, talking: boolean): DrumState {
  if (!talking || s.at >= 0 || (s.phase !== "listen" && s.phase !== "band") || s.held >= DRUMMING.longestHush) return s;
  return { ...s, held: s.held + dt, since: Math.max(s.since, s.played - DRUMMING.breath + DRUMMING.hush) };
}

function step(s: DrumState, events: DrumEvent[]): DrumState {
  const waited = s.played - s.since;
  switch (s.phase) {
    case "listen":
      return played(s, waited - DRUMMING.breath, 1, false, events);
    case "band":
      return played(s, waited - DRUMMING.breath, DRUMMING.bandTimes, true, events);
    case "turn":
      return turn(s, waited, events);
    case "make":
      if (waited < DRUMMING.remind) return s;
      events.push({ type: "remind", wants: drumWants(s) });
      return { ...s, since: s.played, lit: true };
    case "rest":
      return waited < DRUMMING.rest ? s : nextRow(s, events);
    case "finish":
      if (waited < DRUMMING.cheer) return s;
      events.push({ type: "done", passed: true });
      return { ...s, phase: "done" };
    default:
      return s;
  }
}

/** The light running along the row by itself, so many times over, telling of each place as it comes to it. */
function played(s: DrumState, into: number, times: number, band: boolean, events: DrumEvent[]): DrumState {
  if (into < 0) return s;
  const count = Math.floor(into / s.step);
  if (count > s.at && s.at + 1 < s.row.length * times) {
    const at = s.at + 1;
    const place = at % s.row.length;
    events.push({ type: "hear", place, beat: s.row[place], band });
    return { ...s, at };
  }
  if (count < s.row.length * times) return s;
  if (!band) {
    events.push({ type: "turn", waits: drumWaits(s) });
    return { ...s, phase: "turn", since: s.played, at: -1, going: null, tapped: [], extra: 0 };
  }
  return kept(s, events);
}

/** The child's turn: once their first tap has set it going, the light runs on, or waits at each beat. */
function turn(s: DrumState, waited: number, events: DrumEvent[]): DrumState {
  if (s.going === null) return waited < DRUMMING.remind ? s : onceMore(s, events);
  if (drumWaits(s)) return waiting(s, waited, events);
  const into = s.played - s.going;
  const at = Math.min(s.row.length - 1, Math.floor(into / s.step + 0.5));
  if (into < (s.row.length - 1 + 0.5) * s.step) return at === s.at ? s : { ...s, at };
  const beats = s.row.filter(Boolean).length;
  const missed = beats - s.tapped.length;
  if (missed + s.extra <= DRUMMING.spare[s.round - 1]) return kept(s, events);
  events.push({ type: "other", why: s.extra > 0 && missed === 0 ? "rest" : "beat" });
  return { ...s, phase: "rest", good: false, tries: s.tries + 1, since: s.played };
}

/** The light waits at a beat until it is tapped, and goes by itself over a rest. */
function waiting(s: DrumState, waited: number, events: DrumEvent[]): DrumState {
  if (s.row[s.at] && !s.tapped.includes(s.at)) return waited < DRUMMING.remind * 2 ? s : onceMore(s, events);
  if (waited < s.step) return s;
  if (s.at + 1 >= s.row.length) return kept(s, events);
  return { ...s, at: s.at + 1, since: s.played };
}

/** Griff taps the same row again. */
const listenAgain = (s: DrumState): DrumState => ({ ...s, phase: "listen", since: s.played, at: -1, going: null, held: 0 });

/** The same row once more for a child who has long been quiet, and he says so. */
function onceMore(s: DrumState, events: DrumEvent[]): DrumState {
  events.push({ type: "ask", round: s.round, first: false, again: true });
  return listenAgain(s);
}

function kept(s: DrumState, events: DrumEvent[]): DrumState {
  const right = s.right + 1;
  events.push({ type: "right", right, need: s.need });
  if (right < s.need) return { ...s, right, good: true, phase: "rest", since: s.played };
  events.push({ type: "finish" });
  return { ...s, right, good: true, phase: "finish", since: s.played };
}

/** After the rest: the same row slower, or a new one. */
function nextRow(s: DrumState, events: DrumEvent[]): DrumState {
  if (!s.good) {
    // He said that it is to be heard again as he said how it went.
    const first = DRUMMING.steps[s.round - 1];
    return { ...listenAgain(s), step: Math.min(first * DRUMMING.slowest, s.step * DRUMMING.slower) };
  }
  events.push({ type: "ask", round: s.round, first: false, again: false });
  const fresh = { ...s, since: s.played, going: null, tapped: [], extra: 0, held: 0, good: false, tries: 0, step: DRUMMING.steps[s.round - 1] };
  if (s.round === 3) return { ...fresh, phase: "make", row: EMPTY, at: 0 };
  const { row, pickOf } = dealt(s.round, s.seed, s.used);
  return { ...fresh, phase: "listen", row, at: -1, used: [...s.used, pickOf] };
}

/** A tap on the drum on the child's turn. */
function tapped(s: DrumState): Played {
  const events: DrumEvent[] = [];
  // The first tap is the first beat, whenever it comes.
  if (s.going === null) return { state: { ...s, going: s.played, at: 0, tapped: [0], since: s.played }, events: [{ type: "tap", place: 0, good: true }] };
  if (drumWaits(s)) {
    // Between the beats a tap does nothing at all: the row comes out whatever is tapped.
    if (!s.row[s.at] || s.tapped.includes(s.at)) return { state: s, events };
    return { state: { ...s, tapped: [...s.tapped, s.at], since: s.played }, events: [{ type: "tap", place: s.at, good: true }] };
  }
  const into = (s.played - s.going) / s.step;
  // The nearest beat not tapped yet, if it is near enough.
  let best = -1;
  s.row.forEach((beat, place) => {
    if (!beat || s.tapped.includes(place) || Math.abs(into - place) > DRUMMING.window + 0.05 / s.step) return;
    if (best < 0 || Math.abs(into - place) < Math.abs(into - best)) best = place;
  });
  const place = Math.max(0, Math.min(s.row.length - 1, Math.round(into)));
  if (best < 0) return { state: { ...s, extra: s.extra + 1 }, events: [{ type: "tap", place, good: false }] };
  return { state: { ...s, tapped: [...s.tapped, best] }, events: [{ type: "tap", place: best, good: true }] };
}

/** One place of the child's own row turned from a rest to a beat, or back. */
function turned(s: DrumState, place: number): Played {
  const row = s.row.map((beat, i) => (i === place ? !beat : beat));
  return { state: { ...s, row, at: place, since: s.played, lit: false }, events: [{ type: "set", place, beat: row[place] }] };
}

/**
 * A button pressed. On the child's turn, go is the drum. While they make up a
 * row, left and right move along it, go puts a beat or a rest there, and up
 * has the band play it: a row needs a beat to hear, and a rest to be one.
 * While Griff or the band plays, a press does nothing.
 */
export function pressDrumming(state: DrumState, press: DrumPress): Played {
  if (state.phase === "turn") return press === "go" ? tapped(state) : { state, events: [] };
  if (state.phase !== "make") return { state, events: [] };
  if (press === "go") return turned(state, state.at);
  if (press === "up") {
    const wants = drumWants(state);
    if (wants !== "play") return { state: { ...state, since: state.played }, events: [{ type: "nudge", why: `no-${wants}` }] };
    return { state: { ...state, phase: "band", since: state.played, at: -1, held: 0, lit: false }, events: [{ type: "band" }] };
  }
  const at = Math.max(0, Math.min(state.row.length - 1, state.at + (press === "right" ? 1 : -1)));
  if (at === state.at) return { state, events: [] };
  return { state: { ...state, at, since: state.played, lit: false }, events: [{ type: "move", place: at }] };
}

/** A place of the child's own row touched. */
export function tapDrumming(state: DrumState, place: number): Played {
  if (state.phase !== "make" || !Number.isInteger(place) || place < 0 || place >= state.row.length) return { state, events: [] };
  return turned(state, place);
}

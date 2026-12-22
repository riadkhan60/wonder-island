/**
 * Fair Shares of Puffin Harbour, on the west wharf with Winnie.
 *
 * A pile of crates waits on the wharf, and so do some boats: two in the first
 * round, three in the second, and three or four in the last. Milo shares the
 * crates out so that every boat has the same. Then Winnie asks how many each
 * boat got; and in the last round, where they do not go round evenly, how
 * many are left over on the wharf.
 *
 * A crate can always be taken back out of a boat, and nothing is lost. When
 * the boats do not have the same, Winnie says which has most and which has
 * least; after two such tries, or a quiet while, the next move lights up.
 */
import { createRng, pick, randInt } from "@/game/core/rng";
import { TURN_SPREAD, movedPick, newQuay, numberChoices, stepDone, stirred, tickQuay, tried, turnDone, type QuayEvent, type QuayPress, type QuayState } from "./quayGame";

export const SHARING = {
  turns: 3,
  /** The most crates a boat holds. */
  most: 6,
} as const;

/** Sharing the crates out, or answering how many each boat has, or how many are left over. */
export type ShareStep = "share" | "each" | "over";

export interface ShareState extends QuayState {
  step: ShareStep;
  /** The crates there were to share, and those still on the wharf. */
  crates: number;
  left: number;
  /** The crates in each boat. */
  boats: readonly number[];
  /** The boat Milo is loading. */
  at: number;
  choices: readonly number[];
  dealt: readonly number[];
}

export type ShareEvent =
  | { type: "ask"; crates: number; boats: number; first: boolean }
  | { type: "at"; boat: number }
  | { type: "load"; boat: number; crates: number; left: number }
  | { type: "unload"; boat: number; crates: number; left: number }
  /** No crate left on the wharf, no room in the boat, or none in it to take back. */
  | { type: "nudge"; why: "wharf" | "full" | "empty" }
  /** The boats do not all have the same: one with the most, and one with the least. */
  | { type: "uneven"; most: number; least: number; boatMost: number; boatLeast: number }
  /** They have the same, but there are enough on the wharf for one more each. */
  | { type: "again"; left: number }
  | { type: "fair"; each: number; left: number }
  | { type: "question"; what: "each" | "over"; choices: readonly number[] }
  /** The answer is something else. */
  | { type: "other"; what: "each" | "over"; answer: number }
  | { type: "right"; each: number; left: number; boats: number; right: number; need: number }
  | QuayEvent;

type Played = { state: ShareState; events: ShareEvent[] };

function deal(state: ShareState): ShareState {
  const rng = createRng(state.seed + state.right * TURN_SPREAD);
  let count = 0;
  let crates = 0;
  do {
    count = state.round === 1 ? 2 : state.round === 2 ? 3 : pick(rng, [3, 4]);
    const each = state.round === 1 ? randInt(rng, 2, 5) : state.round === 2 ? randInt(rng, 2, 4) : randInt(rng, 2, 3);
    crates = each * count + (state.round === 3 ? randInt(rng, 1, count - 1) : 0);
  } while (state.dealt.includes(crates));
  return { ...state, step: "share", crates, left: crates, boats: Array.from({ length: count }, () => 0), at: 0, choices: [], dealt: [...state.dealt, crates] };
}

export function startShares(round: number, seed: number, now: number): ShareState {
  const quay = newQuay(round, seed, now, SHARING.turns);
  return deal({ ...quay, step: "share", crates: 0, left: 0, boats: [], at: 0, choices: [], dealt: [] });
}

export function tickShares(state: ShareState, now: number): Played {
  return tickQuay<ShareState, ShareEvent>(state, now, (s, first) => ({ type: "ask", crates: s.crates, boats: s.boats.length, first }), deal);
}

const sharing = (state: ShareState) => state.phase === "play" && state.step === "share";

function changed(state: ShareState, boat: number, by: 1 | -1): ShareState {
  return { ...stirred(state), at: boat, left: state.left - by, boats: state.boats.map((n, i) => (i === boat ? n + by : n)) };
}

/** A crate from the wharf into a boat. */
export function loadBoat(state: ShareState, boat: number): Played {
  if (!sharing(state) || state.boats[boat] === undefined) return { state, events: [] };
  const why = state.left === 0 ? "wharf" : state.boats[boat] >= SHARING.most ? "full" : null;
  if (why) return { state: { ...stirred(state), at: boat }, events: [{ type: "nudge", why }] };
  const on = changed(state, boat, 1);
  return { state: on, events: [{ type: "load", boat, crates: on.boats[boat], left: on.left }] };
}

/** A crate back from a boat onto the wharf. */
export function unloadBoat(state: ShareState, boat: number): Played {
  if (!sharing(state) || state.boats[boat] === undefined) return { state, events: [] };
  if (state.boats[boat] === 0) return { state: { ...stirred(state), at: boat }, events: [{ type: "nudge", why: "empty" }] };
  const on = changed(state, boat, -1);
  return { state: on, events: [{ type: "unload", boat, crates: on.boats[boat], left: on.left }] };
}

function question(state: ShareState, what: "each" | "over"): Played {
  const rng = createRng(state.seed + state.right * TURN_SPREAD + (what === "each" ? 31 : 57));
  const choices = numberChoices(rng, what === "each" ? state.boats[0] : state.left, what === "each" ? 1 : 0);
  return { state: { ...stepDone(state), step: what, choices }, events: [{ type: "question", what, choices }] };
}

/** "All fair!": the child says every boat has the same. */
export function sayFair(state: ShareState): Played {
  if (!sharing(state)) return { state, events: [] };
  const most = Math.max(...state.boats);
  const least = Math.min(...state.boats);
  const off: ShareEvent | null =
    most !== least
      ? { type: "uneven", most, least, boatMost: state.boats.indexOf(most), boatLeast: state.boats.indexOf(least) }
      : state.left >= state.boats.length
        ? { type: "again", left: state.left }
        : null;
  if (off) {
    const { state: on, events } = tried(state);
    return { state: on, events: [off, ...events] };
  }
  const asked = question(state, "each");
  return { state: asked.state, events: [{ type: "fair", each: most, left: state.left }, ...asked.events] };
}

export function answerShares(state: ShareState, answer: number): Played {
  if (state.phase !== "play" || state.step === "share" || !state.choices.includes(answer)) return { state, events: [] };
  const what = state.step;
  if (answer !== (what === "each" ? state.boats[0] : state.left)) {
    const { state: on, events } = tried(state);
    return { state: on, events: [{ type: "other", what, answer }, ...events] };
  }
  if (what === "each" && state.round === 3) return question(state, "over");
  const done = turnDone(state);
  return { state: done, events: [{ type: "right", each: state.boats[0], left: state.left, boats: state.boats.length, right: done.right, need: done.need }] };
}

/** The next move, once help is lit: which boat to put a crate in or take one from; that all is fair; or the answer. */
export function sharesHelp(state: ShareState): { do: "load" | "unload"; boat: number } | { do: "fair" } | { do: "answer"; answer: number } | null {
  if (!state.lit || state.phase !== "play") return null;
  if (state.step !== "share") return { do: "answer", answer: state.step === "each" ? state.boats[0] : state.left };
  const each = Math.floor(state.crates / state.boats.length);
  const over = state.boats.findIndex((n) => n > each);
  if (over >= 0) return { do: "unload", boat: over };
  const under = state.boats.findIndex((n) => n < each);
  return under >= 0 ? { do: "load", boat: under } : { do: "fair" };
}

/** The buttons: along the boats, a crate in, a crate out, and "All fair!"; and once Winnie asks how many, along the numbers and the answer. */
export function pressShares(state: ShareState, press: QuayPress): Played {
  if (state.phase !== "play") return { state, events: [] };
  if (state.step !== "share") {
    if (press === "left" || press === "right") return { state: movedPick(state, press, state.choices.length), events: [] };
    return press === "go" ? answerShares(state, state.choices[state.pick]) : { state, events: [] };
  }
  if (press === "up") return loadBoat(state, state.at);
  if (press === "down") return unloadBoat(state, state.at);
  if (press === "go") return sayFair(state);
  const at = Math.max(0, Math.min(state.boats.length - 1, state.at + (press === "right" ? 1 : -1)));
  return at === state.at ? { state, events: [] } : { state: { ...stirred(state), at }, events: [{ type: "at", boat: at }] };
}

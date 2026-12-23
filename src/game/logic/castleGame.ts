/**
 * What the castle's games of words have in common. They go turn by turn, by
 * the same clockwork as the games on Puffin Harbour's quay: a rest after each
 * turn for its cheer, help that lights up after two tries or a quiet while,
 * nothing hurried and nothing lost.
 *
 * Here the child is told again what there is to do as well, every twelve
 * seconds for as long as nothing comes of it. Going from one thing to the
 * next to look at them is no answer yet: it puts off what is told, and the
 * help, but only by as much again. And as there are verses and stories to
 * listen to, a rest lasts for as long as a friend is still being heard to
 * talk, unless the child wants to go on.
 */
import { randInt, shuffle, type Rng } from "@/game/core/rng";
import { QUAY, newQuay, tickQuay, turnDone, type QuayEvent, type QuayState } from "./quayGame";

/** After this many seconds in which nothing came of anything, and as often again, the child is told what there is to do. */
export const TOLD_AGAIN = 12;
/** Not so shortly before the help lights up, which says it anyway. */
const NOT_BEFORE_HELP = 6;
/** A turn's cheer lasts at least this long, however soon the child wants to go on. */
const CHEER_LEAST = 1;
/** Young fingers press twice: for this long after a press has done something, one more on the same button is still part of it. */
const STILL_DOWN = 0.4;
/** Nothing new begins until this long after a friend has done talking; and nobody is waited for any longer than `most`, in seconds. */
export const HUSH = { breath: 0.35, most: 12 } as const;

export interface CastleState extends QuayState {
  /** When something was last said: the order itself, a reminder or the help. */
  told: number;
  /** When the last turn was done. */
  doneAt: number;
  /** How long a friend who is talking has been waited for in this rest; without end once the child wants to go on, for then nobody is waited for. */
  held: number;
  /** The child's last look at something else: when anything had last come of a press by then, and what `since` was put to for it. While `since` is still that, nothing has come of anything after it. */
  look: { came: number; since: number };
}

/** The clockwork's own events: what to do is told again, the child goes on before a rest is over, and all of `QuayEvent`. */
export type CastleEvent = QuayEvent | { type: "remind" } | { type: "onward" };

export const newCastle = (round: number, seed: number, now: number, need: number): CastleState => ({ ...newQuay(round, seed, now, need), told: 0, doneAt: 0, held: 0, look: { came: 0, since: -1 } });

/** Somebody is still talking of the last turn: its rest is not over until a breath after them. */
function hushed<S extends CastleState>(state: S): S {
  const since = state.played - QUAY.rest + HUSH.breath;
  if (state.phase !== "rest" || state.since >= since || state.held >= HUSH.most) return state;
  return { ...state, since, held: state.held + since - state.since };
}

/**
 * Moves a game on to `now`. `ask` tells of the turn in front of the child
 * (`first` for the round's first), and `next` deals the turn after this one.
 * `talking` is whether somebody is being heard to talk.
 */
export function tickCastle<S extends CastleState, E>(state: S, now: number, ask: (state: S, first: boolean) => E, next: (state: S) => S, talking = false): { state: S; events: (E | CastleEvent)[] } {
  const { state: s, events } = tickQuay(talking ? hushed(state) : state, now, ask, next);
  if (events.length > 0) return { state: { ...s, told: s.played }, events };
  if (s.phase !== "play" || s.played - Math.max(s.told, s.since) < TOLD_AGAIN) return { state: s, events };
  if (!s.lit && QUAY.litTime - (s.played - s.since) < NOT_BEFORE_HELP) return { state: s, events };
  return { state: { ...s, told: s.played }, events: [{ type: "remind" }] };
}

/** This turn is done, and rests for `seconds`: longer than usual where there is a verse to hear or a story to look at. */
export const turnRests = <S extends CastleState>(state: S, seconds: number = QUAY.rest): S => ({ ...turnDone(state), doneAt: state.played, since: state.played + seconds - QUAY.rest, held: 0 });

/** The child wants to go on: a rest is over now, once its cheer has been seen. */
export const hurriedOn = <S extends CastleState>(state: S): S =>
  state.phase === "rest" && state.held !== Infinity && state.played - state.doneAt >= CHEER_LEAST ? { ...state, since: state.played - QUAY.rest, held: Infinity } : state;

/** The same as a press of the big button has it: whatever was being said of the last turn is over then. */
export function goesOn<S extends CastleState>(state: S, on: (state: S) => S = hurriedOn): { state: S; events: CastleEvent[] } {
  const next = on(state);
  return { state: next, events: next === state ? [] : [{ type: "onward" }] };
}

/**
 * The child has looked at something else. That counts for half of the time
 * since anything last came of a press: whoever is choosing is left to choose,
 * and whoever only ever goes from one thing to the next is told what there is
 * to do as well, and helped, after twice as long as one who does nothing.
 */
export function lookedOn<S extends CastleState>(state: S): S {
  const came = hasLooked(state) ? state.look.came : state.since;
  const since = (came + state.played) / 2;
  return { ...state, since, look: { came, since } };
}

/** Whether the last thing the child did was to look at something else. */
const hasLooked = ({ since, look }: CastleState): boolean => since === look.since;

/** Whether something was so short a while ago that a press now may be the second half of the one that did it. */
export const justNow = ({ played }: CastleState, at: number): boolean => played - at < STILL_DOWN;

/** Whether a press now is only the second half of the last one, which something has come of: a wrong answer is one try, and what comes next is not to be chosen unread. Whoever has looked at something else since means it. */
export const pressedTwice = (state: CastleState): boolean => !hasLooked(state) && justNow(state, state.since);

/** The same for a tap: whether the thing at a place has only just been tried, and was not the one. */
export const triedJustNow = (state: CastleState, place: number, shook: { place: number; at: number } | null): boolean => shook !== null && shook.place === place && justNow(state, shook.at);

/** What is picked out moved along to the next of the places that are `open`; it stays where it is if there is none that way. */
export function movedAmong<S extends CastleState>(state: S, press: "left" | "right", open: readonly boolean[]): S {
  const step = press === "right" ? 1 : -1;
  for (let at = state.pick + step; at >= 0 && at < open.length; at += step) if (open[at]) return { ...lookedOn(state), pick: at };
  return state;
}

/** The open place nearest to what was picked, now that it is taken: the next one along if there is one. */
export function pickedNext<S extends CastleState>(state: S, open: readonly boolean[]): S {
  const after = open.findIndex((free, at) => free && at > state.pick);
  const before = open.lastIndexOf(true);
  return { ...state, pick: after >= 0 ? after : Math.max(0, before) };
}

/**
 * So many things in a mixed order, counted from 0: never in their right order
 * already, and with the first of them as often at one place as at any other.
 */
export function mixedUp(rng: Rng, count: number): number[] {
  const inOrder = Array.from({ length: count }, (_, i) => i);
  const first = randInt(rng, 0, count - 1);
  let order: number[];
  do order = shuffle(rng, inOrder);
  while (order[first] !== 0 || order.every((thing, i) => thing === i));
  return order;
}

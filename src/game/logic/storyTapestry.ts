/**
 * The Story Tapestry of Storybook Castle, in the great hall with Walter.
 *
 * The pictures of a little story hang on the line all mixed up, three of
 * them, then four, then five. Each has its sentence, and Milo hangs them on
 * the tapestry in the order they happened: *first*, *then*, *after that* and
 * *at last*. When the last one hangs, the tapestry plays the story through.
 *
 * The sentences are there to be read: nobody says them until the child asks,
 * or the story is played. So a picture is picked out first, and that is no
 * answer yet: none is to begin with, nor after each one that is hung. One more
 * tap on it, or the big button, hangs it. A picture that comes later goes back
 * to its place; after two of those, or a quiet while, the one that comes next
 * lights up.
 */
import { createRng, pick } from "@/game/core/rng";
import { HUSH, goesOn, hurriedOn, justNow, lookedOn, mixedUp, movedAmong, newCastle, pickedNext, pressedTwice, tickCastle, turnRests, type CastleEvent, type CastleState } from "./castleGame";
import { QUAY, TURN_SPREAD, stepDone, tried, type QuayPress } from "./quayGame";
import { STORIES, storyLines, type StoryLength } from "./storyWords";

export const TAPESTRY = {
  /** Stories in a round. */
  turns: 2,
  /** Seconds before the finished tapestry begins to tell, and for each of its pictures. */
  before: 1.4,
  each: 4.4,
} as const;

export interface TapestryState extends CastleState {
  /** Which story (`STORIES`), and its sentences in their order. */
  story: string;
  lines: readonly string[];
  /** Which picture of the story hangs at each place of the line. */
  laid: readonly number[];
  /** How many hang on the tapestry: the first so many of the story. */
  hung: number;
  /** Since when a picture has been picked out, or when it was last tried; null while none is. */
  chosen: number | null;
  /** When one was last hung, and which last went back to its place. */
  moved: number;
  shook: { place: number; at: number } | null;
  /** While the tapestry tells the story: how many of its pictures have been told, and when the next one is. */
  telling: number;
  tellAt: number;
  dealt: readonly string[];
}

export type TapestryEvent =
  | { type: "ask"; story: string; count: number; first: boolean }
  | { type: "hang"; picture: number; line: string; left: number }
  /** This one comes later; `hung` of the story's `count` pictures hang already. */
  | { type: "later"; line: string; hung: number; count: number }
  | { type: "whole"; story: string; right: number; left: number }
  /** The finished tapestry tells one of its pictures. */
  | { type: "tell"; picture: number; line: string }
  | CastleEvent;

type Played = { state: TapestryState; events: TapestryEvent[] };

function deal(state: TapestryState): TapestryState {
  const rng = createRng(state.seed + state.right * TURN_SPREAD);
  const story = pick(rng, STORIES.filter((s) => !state.dealt.includes(s.id)));
  const lines = storyLines(story, (state.round + 2) as StoryLength);
  return { ...state, story: story.id, lines, laid: mixedUp(rng, lines.length), hung: 0, chosen: null, moved: state.played, shook: null, telling: 0, tellAt: 0, dealt: [...state.dealt, story.id] };
}

export function startTapestry(round: number, seed: number, now: number): TapestryState {
  return deal({ ...newCastle(round, seed, now, TAPESTRY.turns), story: "", lines: [], laid: [], hung: 0, chosen: null, moved: 0, shook: null, telling: 0, tellAt: 0, dealt: [] });
}

const ask = (state: TapestryState, first: boolean): TapestryEvent => ({ type: "ask", story: state.story, count: state.lines.length, first });

/** The game a moment on. A picture's sentence is not begun while somebody (`talking`) is still being heard to say something, and the rest goes on for as long as there is one to tell. */
export function tickTapestry(state: TapestryState, now: number, talking = false): Played {
  const untold = state.phase === "rest" && state.telling < state.lines.length;
  const resting = untold ? { ...state, since: Math.max(state.since, state.played - QUAY.rest + TAPESTRY.each) } : state;
  const { state: s, events } = tickCastle<TapestryState, TapestryEvent>(resting, now, ask, deal, talking);
  if (!untold || s.played < s.tellAt) return { state: s, events };
  if (talking && s.held < HUSH.most) {
    const tellAt = s.played + HUSH.breath;
    return { state: { ...s, tellAt, held: s.held + tellAt - s.tellAt }, events };
  }
  const told: TapestryEvent = { type: "tell", picture: s.telling, line: s.lines[s.telling] };
  return {
    state: { ...s, telling: s.telling + 1, tellAt: s.played + TAPESTRY.each, since: s.played + (s.lines.length - s.telling) * TAPESTRY.each - QUAY.rest, held: 0 },
    events: [...events, told],
  };
}

/** The places of the line that still have a picture. */
export const tapestryOpen = (state: TapestryState): boolean[] => state.laid.map((picture) => picture >= state.hung);

/** The place of the picture that comes next, or null when there is none to hang. */
export const tapestryNext = (state: TapestryState): number | null => (state.phase === "play" ? state.laid.indexOf(state.hung) : null);

/** The place of the picture that is picked out, or null while none is. */
export const tapestryPicked = (state: TapestryState): number | null => (state.chosen !== null && tapestryOpen(state)[state.pick] ? state.pick : null);

/** The sentence of the picture that is picked out; "" while none is. */
export function lineAt(state: TapestryState): string {
  const place = tapestryPicked(state);
  return place === null ? "" : state.lines[state.laid[place]];
}

/** Hangs the picture at a place, if it is the one that comes next. */
export function choosePicture(state: TapestryState, place: number): Played {
  if (state.phase !== "play" || !tapestryOpen(state)[place]) return { state, events: [] };
  const picture = state.laid[place];
  const count = state.lines.length;
  if (picture !== state.hung) {
    const step = tried({ ...state, pick: place, chosen: state.played, shook: { place, at: state.played } });
    return { state: step.state, events: [{ type: "later", line: state.lines[picture], hung: state.hung, count }, ...step.events] };
  }
  const at: TapestryState = { ...state, hung: state.hung + 1, chosen: null, moved: state.played, shook: null };
  const hang: TapestryEvent = { type: "hang", picture, line: state.lines[picture], left: count - at.hung };
  if (at.hung < count) return { state: pickedNext({ ...stepDone(at), pick: place }, tapestryOpen(at)), events: [hang] };
  const right = state.right + 1;
  const whole = turnRests({ ...at, pick: place, tellAt: state.played + TAPESTRY.before }, TAPESTRY.before + count * TAPESTRY.each);
  return { state: whole, events: [hang, { type: "whole", story: state.story, right, left: state.need - right }] };
}

const pickedOut = (state: TapestryState, place: number): Played => ({ state: { ...lookedOn(state), pick: place, chosen: state.played }, events: [] });

/** A tap picks a picture out, so that its sentence can be read; one more tap on it hangs it, but not the second of two quick ones. */
export function tapPicture(state: TapestryState, place: number): Played {
  if (state.phase !== "play" || !tapestryOpen(state)[place]) return { state, events: [] };
  if (place !== state.pick || state.chosen === null) return pickedOut(state, place);
  return justNow(state, state.chosen) ? { state, events: [] } : choosePicture(state, place);
}

/** Go on to the next picture of the telling, or on from the last. */
function toldOn(state: TapestryState): TapestryState {
  if (state.phase !== "rest" || state.telling >= state.lines.length) return hurriedOn(state);
  // The first is not skipped over before it has begun, and the two halves of a double press are one.
  const twice = state.held === Infinity || justNow(state, state.tellAt - TAPESTRY.each);
  return state.telling === 0 || twice ? state : { ...state, tellAt: state.played, held: Infinity };
}

export function pressTapestry(state: TapestryState, press: QuayPress): Played {
  if (state.phase !== "play") return press === "go" ? goesOn(state, toldOn) : { state, events: [] };
  // Up and down do nothing here, nor does the second half of the press that hung the last one.
  if (press === "up" || press === "down" || (press === "go" && pressedTwice(state))) return { state, events: [] };
  // While none is picked out, whatever is pressed picks out the one where the choice begins.
  if (state.chosen === null) return pickedOut(state, state.pick);
  if (press === "go") return justNow(state, state.chosen) ? { state, events: [] } : choosePicture(state, state.pick);
  return { state: movedAmong(state, press, tapestryOpen(state)), events: [] };
}

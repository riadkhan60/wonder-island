/**
 * Rhyme Banners of Storybook Castle, under the west tower with Percy.
 *
 * First a banner hangs on the tower with a word and its picture, and Milo
 * hangs up beside it the two from the line that rhyme with it. Then four hang
 * there, and he takes down the one that does not rhyme with the others. At
 * last he changes the first letter of the tower's word, and makes two new
 * ones: any letter that makes a word is right.
 *
 * When a turn is done Percy makes a verse of the family. A banner that does
 * not belong stays where it was; after two of those, or a quiet while, one
 * that does lights up.
 */
import { createRng, pick, shuffle } from "@/game/core/rng";
import { goesOn, movedAmong, newCastle, pickedNext, pressedTwice, tickCastle, triedJustNow, turnRests, type CastleEvent, type CastleState } from "./castleGame";
import { TURN_SPREAD, stepDone, tried, type QuayPress } from "./quayGame";
import { FAMILIES, rhymes } from "./storyWords";

export const BANNERS = {
  turns: 3,
  /** What there is to choose from. */
  offers: 4,
  /** How many are to be found, by the round. */
  find: [2, 1, 2],
  /** The time a verse takes to say. */
  verse: 6.5,
} as const;

/** Hang up what rhymes; find the one that does not; change the first letter. */
export type BannerTask = "hang" | "odd" | "change";
const TASKS: readonly BannerTask[] = ["hang", "odd", "change"];

export interface BannersState extends CastleState {
  task: BannerTask;
  /** How the words of this turn's family end (`FAMILIES`). */
  family: string;
  /** The word on the tower: none while the odd one is looked for. */
  word: string;
  /** The words that hung there before, once its letter has been changed. */
  was: readonly string[];
  /** Four words to choose from, or four letters. */
  offers: readonly string[];
  /** The places of those done with, in the order they were. */
  done: readonly number[];
  /** When a banner last moved, and which one last shook its head. */
  moved: number;
  shook: { place: number; at: number } | null;
  dealt: readonly string[];
}

export type BannersEvent =
  | { type: "ask"; task: BannerTask; word: string; offers: readonly string[]; first: boolean }
  /** Hung up beside the tower's word, or made of it. */
  | { type: "up"; word: string; with: string; left: number }
  /** The one that did not rhyme comes down from among the others. */
  | { type: "down"; word: string; others: readonly string[] }
  /**
   * It does not belong. When hanging up, `word` does not rhyme `with` the
   * tower's; when looking for the odd one, it does rhyme `with` another; and
   * when changing the letter, `word` is no word.
   */
  | { type: "apart"; task: BannerTask; word: string; with: string }
  | { type: "verse"; family: string; right: number; left: number }
  | CastleEvent;

type Played = { state: BannersState; events: BannersEvent[] };

function deal(state: BannersState): BannersState {
  const rng = createRng(state.seed + state.right * TURN_SPREAD);
  const fresh = FAMILIES.filter((f) => !state.dealt.includes(f.end));
  const home = pick(rng, state.task === "change" ? fresh.filter((f) => f.odd.length > 0) : fresh);
  const base = { ...state, family: home.end, was: [], done: [], moved: state.played, shook: null, dealt: [...state.dealt, home.end] };
  if (state.task === "change") {
    const [word, ...others] = shuffle(rng, home.words.filter((w) => w.length === home.end.length + 1));
    return { ...base, word, offers: shuffle(rng, [...others.slice(0, 2).map((w) => w[0]), ...shuffle(rng, home.odd).slice(0, 2)]) };
  }
  const [word, ...same] = shuffle(rng, home.words);
  // Those that do not belong come from families of their own, so that they do not rhyme with each other.
  const strangers = shuffle(rng, FAMILIES.filter((f) => f !== home)).slice(0, state.task === "hang" ? 2 : 1).map((f) => pick(rng, f.words));
  if (state.task === "odd") return { ...base, word: "", offers: shuffle(rng, [word, ...same.slice(0, 2), ...strangers]) };
  return { ...base, word, offers: shuffle(rng, [...same.slice(0, 2), ...strangers]) };
}

export function startBanners(round: number, seed: number, now: number): BannersState {
  const fresh = newCastle(round, seed, now, BANNERS.turns);
  return deal({ ...fresh, task: TASKS[fresh.round - 1], family: "", word: "", was: [], offers: [], done: [], moved: 0, shook: null, dealt: [] });
}

const ask = (state: BannersState, first: boolean): BannersEvent => ({ type: "ask", task: state.task, word: state.word, offers: state.offers, first });

export const tickBanners = (state: BannersState, now: number, talking = false): Played => tickCastle<BannersState, BannersEvent>(state, now, ask, deal, talking);

/** The word an offer is, or makes with the ending of the tower's. */
export const wordAt = (state: BannersState, place: number): string => (state.task === "change" ? state.offers[place] + state.family : state.offers[place]);

/** Those of the offers that are still there. */
export const bannersOpen = (state: BannersState): boolean[] => state.offers.map((_, at) => !state.done.includes(at));

/** Whether the offer at a place is one of those to be found. */
export function bannerFits(state: BannersState, place: number): boolean {
  const ofFamily = FAMILIES.find((f) => f.end === state.family)!.words.includes(wordAt(state, place));
  return state.task === "odd" ? !ofFamily : ofFamily;
}

/** The first place there is one to be found at, or null when there is nothing to do. */
export const bannersNext = (state: BannersState): number | null => (state.phase === "play" ? state.offers.findIndex((_, at) => !state.done.includes(at) && bannerFits(state, at)) : null);

export function chooseBanner(state: BannersState, place: number): Played {
  if (state.phase !== "play" || !bannersOpen(state)[place] || triedJustNow(state, place, state.shook)) return { state, events: [] };
  const word = wordAt(state, place);
  const others = state.offers.filter((_, at) => at !== place);
  if (!bannerFits(state, place)) {
    const step = tried({ ...state, shook: { place, at: state.played } });
    const beside = state.task === "odd" ? others.find((other) => rhymes(word, other))! : state.word;
    return { state: step.state, events: [{ type: "apart", task: state.task, word, with: beside }, ...step.events] };
  }
  const done = [...state.done, place];
  const left = BANNERS.find[state.round - 1] - done.length;
  const changed = state.task === "change";
  const at: BannersState = { ...state, done, moved: state.played, shook: null, word: changed ? word : state.word, was: changed ? [...state.was, state.word] : state.was };
  const found: BannersEvent = state.task === "odd" ? { type: "down", word, others } : { type: "up", word, with: state.word, left };
  if (left > 0) return { state: pickedNext({ ...stepDone(at), pick: place }, bannersOpen(at)), events: [found] };
  const right = state.right + 1;
  return { state: turnRests(at, BANNERS.verse), events: [found, { type: "verse", family: state.family, right, left: state.need - right }] };
}

export function pressBanners(state: BannersState, press: QuayPress): Played {
  if (state.phase !== "play") return press === "go" ? goesOn(state) : { state, events: [] };
  if (press === "go") return pressedTwice(state) ? { state, events: [] } : chooseBanner(state, state.pick);
  if (press === "up" || press === "down") return { state, events: [] };
  return { state: movedAmong(state, press, bannersOpen(state)), events: [] };
}

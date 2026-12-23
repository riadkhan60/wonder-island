/**
 * Pretend children who play the castle's four games of words, for the tests:
 * one who does it well, one who tries something else first each time, one who
 * waits quietly for help, one who taps in place of using the keys, and one
 * who presses anything at all.
 */
import { createRng } from "@/game/core/rng";
import { bannerFits, chooseBanner, bannersNext, bannersOpen, pressBanners, startBanners, tickBanners } from "@/game/logic/rhymeBanners";
import { chooseBook, libraryNext, libraryOpen, pressLibrary, startLibrary, tickLibrary } from "@/game/logic/castleLibrary";
import type { CastleState } from "@/game/logic/castleGame";
import { COLUMNS, chooseStone, lettersNext, lettersOpen, pressLetters, startLetters, tapStone, tickLetters } from "@/game/logic/moatLetters";
import type { QuayPress } from "@/game/logic/quayGame";
import { choosePicture, pressTapestry, startTapestry, tapPicture, tapestryNext, tapestryOpen, tickTapestry } from "@/game/logic/storyTapestry";

export interface WordStep {
  state: CastleState;
  events: readonly { type: string }[];
}

/** One of the four, seen only as places to choose from. */
export interface WordGame {
  id: "spelling" | "rhyming" | "telling" | "shelving";
  start: (round: number, seed: number, now: number) => CastleState;
  tick: (state: CastleState, now: number) => WordStep;
  press: (state: CastleState, press: QuayPress) => WordStep;
  /** Answers with the thing at a place. */
  choose: (state: CastleState, place: number) => WordStep;
  /** A tap on the thing at a place, which answers with it as well; only a picture is read first, and hung by one more tap. */
  tap: (state: CastleState, place: number) => WordStep;
  /** The place that is right now, which places there is something at, and whether what is at one of them would be right too. */
  next: (state: CastleState) => number | null;
  open: (state: CastleState) => readonly boolean[];
  fits: (state: CastleState, place: number) => boolean;
}

// Each game reads only states of its own, which is all it is ever given here.
const game = <S extends CastleState>(
  id: WordGame["id"],
  start: (round: number, seed: number, now: number) => S,
  tick: (state: S, now: number) => { state: S; events: readonly { type: string }[] },
  press: (state: S, press: QuayPress) => { state: S; events: readonly { type: string }[] },
  choose: (state: S, place: number) => { state: S; events: readonly { type: string }[] },
  next: (state: S) => number | null,
  open: (state: S) => readonly boolean[],
  fits: (state: S, place: number) => boolean = (state, place) => next(state) === place,
  tap: (state: S, place: number) => { state: S; events: readonly { type: string }[] } = choose,
): WordGame => ({
  id,
  start,
  tick: (state, now) => tick(state as S, now),
  press: (state, p) => press(state as S, p),
  choose: (state, place) => choose(state as S, place),
  tap: (state, place) => tap(state as S, place),
  next: (state) => next(state as S),
  open: (state) => open(state as S),
  fits: (state, place) => fits(state as S, place),
});

export const WORD_GAMES: readonly WordGame[] = [
  game("spelling", startLetters, tickLetters, pressLetters, chooseStone, lettersNext, lettersOpen, undefined, (state, place) => tapStone(state, state.across * COLUMNS + place)),
  game("rhyming", startBanners, tickBanners, pressBanners, chooseBanner, bannersNext, bannersOpen, bannerFits),
  game("telling", startTapestry, tickTapestry, pressTapestry, choosePicture, tapestryNext, tapestryOpen, undefined, tapPicture),
  game("shelving", startLibrary, tickLibrary, pressLibrary, chooseBook, libraryNext, libraryOpen),
];

export type WordMood = "deft" | "muddled" | "quiet" | "tapping" | "random";

export interface WordPlay {
  state: CastleState;
  /** Everything that happened: when, what, and the state it left. */
  heard: { at: number; event: { type: string }; state: CastleState }[];
  seconds: number;
}

/** Moves what is picked out one press nearer to `place`, or presses the big button there. */
const toward = (state: CastleState, place: number): QuayPress => (state.pick < place ? "right" : state.pick > place ? "left" : "go");

/** One child plays one round, until it is done or `most` seconds are over. */
export function playWords(play: WordGame, round: number, seed: number, mood: WordMood, { fps = 20, most = 400, from }: { fps?: number; most?: number; from?: CastleState } = {}): WordPlay {
  const rng = createRng(seed + 17);
  let state = from ?? play.start(round, seed, 0);
  const begun = state.time;
  const heard: WordPlay["heard"] = [];
  let seconds = 0;
  let wait = 0;
  /** Where this child has gone wrong at the step in front of them. */
  let wrong: number[] = [];
  const take = (step: WordStep) => {
    state = step.state;
    for (const event of step.events) heard.push({ at: seconds, event, state });
  };
  for (let frame = 1; frame <= most * fps && state.phase !== "done"; frame++) {
    seconds = frame / fps;
    take(play.tick(state, begun + seconds));
    if (seconds < wait) continue;
    if (mood === "random") {
      wait = seconds + 0.15;
      const presses: QuayPress[] = ["left", "right", "up", "down", "go", "go"];
      if (rng() < 0.25) take(play.choose(state, Math.floor(rng() * 7) - 1));
      else take(play.press(state, presses[Math.floor(rng() * presses.length)]));
      continue;
    }
    if (state.phase !== "play") continue;
    const right = play.next(state);
    if (right === null || (mood === "quiet" && !state.lit)) continue;
    wait = seconds + 0.45;
    const open = play.open(state);
    const other = mood === "muddled" ? open.findIndex((free, at) => free && !play.fits(state, at) && !wrong.includes(at)) : -1;
    const to = other >= 0 && wrong.length < 3 ? other : right;
    if (mood === "tapping") take(play.tap(state, to));
    else {
      const step = play.press(state, toward(state, to));
      take(step);
      // Whatever answers is heard of; a picture that is only picked out is not.
      if (step.events.length > 0) wrong = to === right ? [] : [...wrong, to];
    }
  }
  return { state, heard, seconds };
}

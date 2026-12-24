/**
 * Level Load at Skylark Airfield, with Rufus the rhino.
 *
 * A big cargo plane rests on a trestle in the middle and tips like a seesaw.
 * She has four holds on either side, numbered from the middle out, and all the
 * crates weigh the same: only where they stand makes the difference. Rufus has
 * loaded one end, and Milo loads the other until she is level. At first it is
 * one crate against one; then one has to hold up two, further out than either;
 * and at last two crates hold up one that is far out.
 *
 * A tap on a hold puts a crate in there. With none left on the ground one hops
 * over from another hold, or a crate that is tapped comes out again.
 * When all are aboard and she still tips, Rufus says which end is down and
 * whether the crates belong nearer to the middle or further out. After two of
 * those, or a quiet while, the next step lights up.
 */
import { createRng, shuffle, type Rng } from "@/game/core/rng";
import { newFair, tickFair, type FairEvent, type FairState } from "./fairGame";
import { TURN_SPREAD, movedPick, stirred, tried, turnDone, type QuayPress } from "./quayGame";

export const LOADING = {
  /** Loads to a round. */
  turns: 3,
  /** The holds on each side, one step further out each. */
  steps: 4,
  /** How long a crate is on its hop from the grass to a hold, or back: only then is it seen, and heard, what comes of it. */
  hop: 0.7,
} as const;

/** Her two ends: the nose points to the left, as the child sees her. */
export type PlaneEnd = "nose" | "tail";

/** A load: Milo's end of her, the steps Rufus's crates stand at on the other, and how many crates Milo has. */
export interface Load {
  side: PlaneEnd;
  theirs: readonly number[];
  crates: number;
}

export interface LevelLoadState extends FairState, Load {
  loads: readonly Load[];
  /** The steps Milo's crates stand at, in the order they were put in. */
  ours: readonly number[];
}

export type LevelLoadEvent =
  | ({ type: "ask"; first: boolean } & Load)
  /** A crate put in at that step, with so many left on the ground; taken out; or hopped over from one step to another. */
  | { type: "put"; at: number; left: number }
  | { type: "take"; at: number }
  | { type: "move"; from: number; at: number }
  /** There is a crate left, and she is level already, or down at Milo's end. */
  | { type: "spare"; over: boolean }
  /** All are aboard and she still tips: which end is down, and where Milo's crates belong. */
  | { type: "tips"; down: PlaneEnd; go: "nearer" | "further" }
  | { type: "level"; theirs: readonly number[]; ours: readonly number[]; left: number }
  | FairEvent;

type Played = { state: LevelLoadState; events: LevelLoadEvent[] };

/** What Rufus loads, round by round. In the second round one crate holds up two, in the third two hold up one. */
const THEIRS: readonly (readonly (readonly number[])[])[] = [
  [[1], [2], [3], [4]],
  [[1, 1], [1, 2], [1, 3], [2, 2]],
  [[2], [3], [4]],
];

const sum = (steps: readonly number[]): number => steps.reduce((all, step) => all + step, 0);

function loadsOf(rng: Rng, round: number): Load[] {
  const sides = shuffle(rng, ["nose", "tail", rng() < 0.5 ? "nose" : "tail"] as const);
  return shuffle(rng, THEIRS[round - 1]).slice(0, LOADING.turns).map((theirs, i) => ({ side: sides[i], theirs, crates: round === 3 ? 2 : 1 }));
}

export function startLevelLoad(at: number, seed: number, now: number): LevelLoadState {
  const fair = newFair(at, seed, now, LOADING.turns);
  const loads = loadsOf(createRng(seed * TURN_SPREAD + fair.round), fair.round);
  return { ...fair, ...loads[0], loads, ours: [] };
}

/** The step of a hold on Milo's end, counted from the left as the child sees her. */
export const holdStep = ({ side }: Pick<Load, "side">, hold: number): number => (side === "nose" ? LOADING.steps - hold : hold + 1);
const holdOf = ({ side }: Pick<Load, "side">, step: number): number => (side === "nose" ? LOADING.steps - step : step - 1);

/** How far she tips: more than nothing with her tail down, less with her nose down. Every crate counts for as many steps as it stands out from the middle. */
export function tipOf({ side, theirs, ours }: Pick<LevelLoadState, "side" | "theirs" | "ours">): number {
  const more = sum(ours) - sum(theirs);
  return side === "tail" ? more : 0 - more;
}

export function tickLevelLoad(state: LevelLoadState, now: number): Played {
  return tickFair<LevelLoadState, LevelLoadEvent>(
    state,
    now,
    false,
    ({ side, theirs, crates }, first) => ({ type: "ask", side, theirs, crates, first }),
    (s) => ({ ...s, ...s.loads[s.right], ours: [] }),
  );
}

/** A crate has moved: whether she is level now, and what there is to say to it. */
function settled(state: LevelLoadState, told: LevelLoadEvent): Played {
  const { ours, theirs, crates } = state;
  const more = sum(ours) - sum(theirs);
  if (ours.length < crates) {
    if (more < 0) return { state, events: [told] };
    // Wherever the last crate goes now, it is too much.
    const { state: on, events } = tried(state);
    return { state: on, events: [told, { type: "spare", over: more > 0 }, ...events] };
  }
  if (more === 0) {
    const done = turnDone(state);
    return { state: done, events: [told, { type: "level", theirs, ours, left: done.need - done.right }] };
  }
  const { state: on, events } = tried(state);
  return { state: on, events: [told, { type: "tips", down: tipOf(state) > 0 ? "tail" : "nose", go: more > 0 ? "nearer" : "further" }, ...events] };
}

/** What a tap on the hold at a step does with Milo's crates. */
function tapped({ theirs, crates }: Pick<Load, "theirs" | "crates">, ours: readonly number[], at: number): { ours: number[]; told: LevelLoadEvent } {
  const more = (steps: readonly number[]) => sum(steps) - sum(theirs);
  const here = ours.lastIndexOf(at);
  const hand = ours.length < crates;
  // One that hops over from another hold: the one that brings her nearest to level by it.
  const hops = ours.filter((from) => from !== at).map((from) => ({ from, ours: [...ours.filter((_, i) => i !== ours.indexOf(from)), at] }));
  const best = hops.reduce<(typeof hops)[number] | null>((b, hop) => (b && Math.abs(more(b.ours)) <= Math.abs(more(hop.ours)) ? b : hop), null);
  if (!hand && best && (here < 0 || more(best.ours) === 0)) return { ours: best.ours, told: { type: "move", from: best.from, at } };
  // One that stands there comes out again, unless another beside it could still be right.
  if (here >= 0 && (!hand || more(ours) >= 0)) return { ours: ours.filter((_, i) => i !== here), told: { type: "take", at } };
  return { ours: [...ours, at], told: { type: "put", at, left: crates - ours.length - 1 } };
}

/** A tap on one of the four holds at Milo's end, counted from the left. */
export function tapHold(state: LevelLoadState, hold: number): Played {
  if (state.phase !== "play" || !Number.isInteger(hold) || hold < 0 || hold >= LOADING.steps) return { state, events: [] };
  const { ours, told } = tapped(state, state.ours, holdStep(state, hold));
  const on = { ...stirred(state), pick: hold, ours };
  return told.type === "take" ? { state: on, events: [told] } : settled(on, told);
}

/** The buttons: along the holds, and the big one, which is a tap on the hold that is picked out. */
export function pressLevel(state: LevelLoadState, press: QuayPress): Played {
  if (press === "go") return tapHold(state, state.pick);
  return { state: state.phase === "play" && (press === "left" || press === "right") ? movedPick(state, press, LOADING.steps) : state, events: [] };
}

/** The step of the hold to tap next, on the shortest way to a load that is level from how things stand. Nothing on it does not come out: that would only have to be undone again. */
function nextStep(load: LevelLoadState): number {
  const steps = Array.from({ length: LOADING.steps }, (_, i) => i + 1);
  let ways = [{ taps: [] as number[], ours: load.ours }];
  // Never more than a few: every crate can be taken out and put in again.
  for (let taps = 0; taps < 2 * load.crates; taps++) {
    ways = ways.flatMap(({ taps, ours }) => steps.map((step) => ({ taps: [...taps, step], ours: tapped(load, ours, step).ours })));
    const level = ways.find(({ ours }) => ours.length === load.crates && sum(ours) === sum(load.theirs));
    if (level) return level.taps[0];
    ways = ways.filter(({ ours }) => ours.length < load.crates);
  }
  return 1;
}

/** The next step, once help is lit: along to the hold, and tap it. */
export function levelHelp(state: LevelLoadState): { press: QuayPress; hold: number } | null {
  if (!state.lit || state.phase !== "play") return null;
  const hold = holdOf(state, nextStep(state));
  return { press: state.pick < hold ? "right" : state.pick > hold ? "left" : "go", hold };
}

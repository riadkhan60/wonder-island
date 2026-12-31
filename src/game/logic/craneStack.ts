/**
 * Crane Stack of Builder's Town, with Nell the pelican.
 *
 * The crane's hook runs along a row of stops: first over the yard, where the
 * blocks wait in a line, then over the build pad, one stop for each tower in
 * the picture. Left and Right swing the hook one stop; Lower picks up the
 * block under it, or puts down the block it holds. The picture shows what to
 * build, each tower from the bottom up: one tower of three, then towers of
 * two and three, then a little house of seven with its roof on top.
 *
 * There is no clock and nothing to lose. A block that is not the one the
 * picture wants next on a tower is carried back to its spot in the yard, and
 * Nell says which block the picture wanted; what is built stays built. After
 * two blocks carried back, or a long quiet while, the next block and its
 * place light up.
 */
import { createRng, pick, shuffle, type Rng } from "@/game/core/rng";
import { WAIT } from "./waiting";

export type BlockShape = "cube" | "brick" | "drum" | "arch" | "roof";
export type BlockColour = "red" | "yellow" | "blue" | "green" | "orange";

export interface Block {
  shape: BlockShape;
  colour: BlockColour;
}

/** How the game is played, in blocks and seconds. */
export const STACKING = {
  /**
   * Each round's picture: how tall each tower is, from left to right, and how
   * many spare blocks wait in the yard besides the ones it needs. The last
   * round's towers make a little house: walls either side, and in the middle
   * a door at the bottom and the roof on top.
   */
  rounds: [{ heights: [3], spare: 1 }, { heights: [2, 3], spare: 1 }, { heights: [2, 3, 2], spare: 2, house: true }],
  /** How long the hook takes to swing one stop, to go down and come up again, and to carry a block back to the yard. */
  swing: 0.4,
  drop: 1.1,
  back: 1.4,
  /** Blocks carried back since the last one placed, and the quiet while since then, that light the way. */
  glowAfter: 2,
  glowTime: WAIT.help,
  /** How long the cheer lasts after the last block, before the game is done. */
  cheer: 2.4,
} as const;

export type StackPhase = "build" | "finish" | "done";

/** The crane's hook: the stop it is at, the block it holds and the yard spot that block came from, and when it stops moving. */
export interface Hook {
  stop: number;
  holding: Block | null;
  from: number | null;
  busy: number;
}

export interface StackState {
  phase: StackPhase;
  round: number;
  seed: number;
  /** The clock at the last tick. */
  time: number;
  /** Seconds played: the clock, less any long pause. */
  played: number;
  /** When the last block was placed, or the round began, or the last block went on: the glow and the cheer count from it. */
  since: number;
  /** The picture: each tower's blocks from the bottom up, towers from left to right. */
  plan: readonly (readonly Block[])[];
  /** The yard's spots, each with its block, or empty once its block is lifted. */
  yard: readonly (Block | null)[];
  /** What is built on the pad: each tower's blocks from the bottom up. */
  pad: readonly (readonly Block[])[];
  hook: Hook;
  /** Blocks carried back since the last one placed. */
  slips: number;
  /** Blocks placed, and the blocks in the picture. */
  right: number;
  need: number;
  /** Whether the picture has been shown. */
  said: boolean;
  /** Whether the next block and its place are lit. */
  lit: boolean;
}

export type StackPress = "left" | "right" | "down";

export type StackEvent =
  /** The picture is shown. */
  | { type: "ask"; first: true }
  | { type: "swing"; stop: number }
  | { type: "lift"; block: Block; from: number }
  /** A block went on a tower: `place` counts the towers from the left, and `height` the blocks under it. */
  | { type: "placed"; block: Block; place: number; height: number; right: number; need: number }
  /** A block that is not the one the picture wants next on that tower: the picture `wanted` another. */
  | { type: "slip"; block: Block; place: number; wanted: Block; slips: number }
  /** A block set down in the yard, on spot `to`. */
  | { type: "back"; block: Block; to: number }
  /** Lower pressed where it could do nothing: nothing to lift, a tower built already, or a yard spot with a block on it. */
  | { type: "nudge"; why: "empty" | "finished" | "taken" }
  | { type: "glow" }
  | { type: "finish" }
  | { type: "done"; passed: true };

type Played = { state: StackState; events: StackEvent[] };

/** The longest step the game takes at once, so a long pause is not played through. */
const MAX_GAP = 0.1;

/** The shapes that stack anywhere in a tower. */
const PLAIN: readonly BlockShape[] = ["cube", "brick", "drum"];
const COLOURS: readonly BlockColour[] = ["red", "yellow", "blue", "green", "orange"];

const same = (a: Block, b: Block) => a.shape === b.shape && a.colour === b.colour;
const replaced = <T>(items: readonly T[], at: number, value: T): T[] => items.map((item, i) => (i === at ? value : item));

/** The shapes a block of a tower may have: an arch only at the bottom, a roof only on top. In the little house the walls are plain, and the middle has the door and the roof. */
function shapesAt(level: number, place: number, heights: readonly number[], house: boolean): readonly BlockShape[] {
  const top = heights[place] - 1;
  if (house) {
    if (place !== (heights.length - 1) / 2) return PLAIN;
    if (level === 0) return ["arch"];
    return level === top ? ["roof"] : PLAIN;
  }
  const shapes = [...PLAIN];
  if (level === 0) shapes.push("arch");
  if (level === top && top > 0) shapes.push("roof");
  return shapes;
}

/** A block for the picture: one of `shapes`, in a colour other than the block under it, and unlike every block dealt so far. */
function dealBlock(rng: Rng, shapes: readonly BlockShape[], under: Block | undefined, dealt: readonly Block[]): Block {
  const choices: Block[] = [];
  for (const shape of shapes) {
    for (const colour of COLOURS) {
      const block = { shape, colour };
      if (colour !== under?.colour && !dealt.some((each) => same(each, block))) choices.push(block);
    }
  }
  return pick(rng, choices);
}

/**
 * A spare block for the yard: one the picture does not use but that looks
 * like one it does, the same shape in another colour or the same colour in
 * another plain shape, so that each block is worth a look.
 */
function spareBlock(rng: Rng, picture: readonly Block[], dealt: readonly Block[]): Block {
  const choices: Block[] = [];
  const add = (block: Block) => {
    if (!dealt.some((each) => same(each, block)) && !choices.some((each) => same(each, block))) choices.push(block);
  };
  for (const like of picture) {
    for (const colour of COLOURS) if (colour !== like.colour) add({ shape: like.shape, colour });
    for (const shape of PLAIN) if (shape !== like.shape) add({ shape, colour: like.colour });
  }
  return pick(rng, choices);
}

/** The round's picture, dealt from the seed. */
function picture(rng: Rng, round: number): Block[][] {
  const plan = STACKING.rounds[round - 1];
  const house = "house" in plan && plan.house;
  const dealt: Block[] = [];
  return plan.heights.map((height, place) => {
    const tower: Block[] = [];
    for (let level = 0; level < height; level++) {
      const block = dealBlock(rng, shapesAt(level, place, plan.heights, house), tower[level - 1], dealt);
      tower.push(block);
      dealt.push(block);
    }
    return tower;
  });
}

/** A round of Crane Stack: the picture and the yard dealt from the seed, the hook empty over the yard's first spot, and the pad bare. A round there is none of is played as the nearest there is. */
export function startStack(round: number, seed: number, now: number): StackState {
  const at = Math.max(1, Math.min(STACKING.rounds.length, round));
  const rng = createRng(seed);
  const plan = picture(rng, at);
  const blocks = plan.flat();
  const dealt = [...blocks];
  for (let i = 0; i < STACKING.rounds[at - 1].spare; i++) dealt.push(spareBlock(rng, blocks, dealt));
  return {
    phase: "build",
    round: at,
    seed,
    time: now,
    played: 0,
    since: 0,
    plan,
    yard: shuffle(rng, dealt),
    pad: plan.map(() => []),
    hook: { stop: 0, holding: null, from: null, busy: 0 },
    slips: 0,
    right: 0,
    need: blocks.length,
    said: false,
    lit: false,
  };
}

/** How many stops the hook has: one for each spot in the yard, then one for each tower. */
export function stopCount(state: StackState): number {
  return state.yard.length + state.plan.length;
}

/** The game a moment on. The first tick shows the picture. */
export function tickStack(state: StackState, now: number): Played {
  const events: StackEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", first: true });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step(s, dt, events);
  return { state: { ...s, time: now }, events };
}

function step(state: StackState, dt: number, events: StackEvent[]): StackState {
  if (state.phase === "done") return state;
  const played = state.played + dt;
  const on: StackState = { ...state, played };
  if (state.phase === "finish") {
    if (played - state.since < STACKING.cheer) return on;
    events.push({ type: "done", passed: true });
    return { ...on, phase: "done" };
  }
  // The last block placed, the round finishes once it has gone on.
  if (state.right >= state.need) {
    if (played < state.hook.busy) return on;
    events.push({ type: "finish" });
    return { ...on, phase: "finish", since: played, lit: false };
  }
  if (state.lit || played - state.since < STACKING.glowTime) return on;
  events.push({ type: "glow" });
  return { ...on, lit: true };
}

/**
 * A lever pressed. Left and Right swing the hook a stop, never past either
 * end. Lower lifts the block under the hook, or puts down the block it holds:
 * on an empty spot in the yard, or on a tower, if it is the block the picture
 * wants there next. While the hook is moving, and once the picture is built,
 * presses do nothing, and they are not kept for later.
 */
export function pressStack(state: StackState, press: StackPress): Played {
  if (state.phase !== "build" || state.right >= state.need || state.played < state.hook.busy) return { state, events: [] };
  const { hook } = state;
  if (press === "left" || press === "right") {
    const stop = hook.stop + (press === "left" ? -1 : 1);
    if (stop < 0 || stop >= stopCount(state)) return { state, events: [] };
    return { state: { ...state, hook: { ...hook, stop, busy: state.played + STACKING.swing } }, events: [{ type: "swing", stop }] };
  }
  return hook.stop < state.yard.length ? lowerInYard(state, hook.stop) : lowerOnPad(state, hook.stop - state.yard.length);
}

const nudged = (state: StackState, why: "empty" | "finished" | "taken"): Played => ({ state, events: [{ type: "nudge", why }] });

/** Lower over a spot in the yard: lift its block, or set the held block down on it if it is empty. */
function lowerInYard(state: StackState, spot: number): Played {
  const { hook, yard } = state;
  const there = yard[spot];
  const busy = state.played + STACKING.drop;
  if (hook.holding === null) {
    if (there === null) return nudged(state, "empty");
    return {
      state: { ...state, yard: replaced(yard, spot, null), hook: { ...hook, holding: there, from: spot, busy } },
      events: [{ type: "lift", block: there, from: spot }],
    };
  }
  if (there !== null) return nudged(state, "taken");
  return {
    state: { ...state, yard: replaced(yard, spot, hook.holding), hook: { ...hook, holding: null, from: null, busy } },
    events: [{ type: "back", block: hook.holding, to: spot }],
  };
}

/** Lower over a tower: the held block goes on if it is the one the picture wants there next, and otherwise is carried back to the yard. */
function lowerOnPad(state: StackState, place: number): Played {
  const { hook, pad, plan } = state;
  const held = hook.holding;
  // What is built stays built: there is nothing to lift from the pad.
  if (held === null) return nudged(state, "empty");
  const height = pad[place].length;
  if (height >= plan[place].length) return nudged(state, "finished");
  const wanted = plan[place][height];
  if (same(held, wanted)) {
    const right = state.right + 1;
    return {
      state: {
        ...state,
        pad: replaced(pad, place, [...pad[place], held]),
        hook: { ...hook, holding: null, from: null, busy: state.played + STACKING.drop },
        right,
        slips: 0,
        since: state.played,
        lit: false,
      },
      events: [{ type: "placed", block: held, place, height, right, need: state.need }],
    };
  }
  // Not the block the picture wants here next: the hook carries it back to the spot it came from.
  const to = hook.from ?? state.yard.indexOf(null);
  const slips = state.slips + 1;
  const events: StackEvent[] = [
    { type: "slip", block: held, place, wanted, slips },
    { type: "back", block: held, to },
  ];
  const lit = state.lit || slips >= STACKING.glowAfter;
  if (lit && !state.lit) events.push({ type: "glow" });
  return {
    state: {
      ...state,
      yard: replaced(state.yard, to, held),
      hook: { stop: to, holding: null, from: null, busy: state.played + STACKING.back },
      slips,
      lit,
    },
    events,
  };
}

/** How the round went: blocks placed, blocks in the picture, and whether that was all of them. */
export function stackResult(state: StackState): { right: number; need: number; passed: boolean } {
  return { right: state.right, need: state.need, passed: state.right >= state.need };
}

/**
 * The block to light while the way is lit, and where it goes: the tower that
 * wants the held block next, if one does, and otherwise the first tower not
 * yet built, from the left. `from` is the yard spot the block waits on, or
 * null when it is on the hook already; `height` counts the blocks under it.
 */
export function nextNeeded(state: StackState): { block: Block; from: number | null; place: number; height: number } | null {
  if (state.phase !== "build") return null;
  const open: { place: number; height: number }[] = [];
  state.plan.forEach((tower, place) => {
    const height = state.pad[place].length;
    if (height < tower.length) open.push({ place, height });
  });
  const held = state.hook.holding;
  const wanting = held === null ? undefined : open.find(({ place, height }) => same(state.plan[place][height], held));
  const next = wanting ?? open[0];
  if (next === undefined) return null;
  const block = state.plan[next.place][next.height];
  const from = held !== null && same(held, block) ? null : state.yard.findIndex((each) => each !== null && same(each, block));
  return { block, from, place: next.place, height: next.height };
}

/**
 * The lever to light while the way is lit: the one that swings the hook
 * towards the lit block, or carries the block it holds towards the tower
 * that wants it, and Lower once the hook hangs over the place. A block on
 * the hook that no tower wants yet is led back to the yard spot it was
 * lifted from, to be set down again.
 */
export function stackGlow(state: StackState): StackPress | null {
  if (!state.lit) return null;
  const next = nextNeeded(state);
  if (next === null) return null;
  const { hook, yard } = state;
  const to = next.from === null ? yard.length + next.place : hook.holding === null ? next.from : (hook.from ?? yard.indexOf(null));
  if (to < 0) return null;
  if (hook.stop === to) return "down";
  return hook.stop < to ? "right" : "left";
}

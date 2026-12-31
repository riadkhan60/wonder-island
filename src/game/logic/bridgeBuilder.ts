/**
 * Bridge Builder of Builder's Town, on the new road.
 *
 * Hazel is building a new road, and three ditches cross it. Milo drives the
 * digger up the road; at each ditch it stops at the edge, Hazel measures the
 * ditch, and three planks are offered: the child taps the one just as long as
 * the gap, the digger lays it across, and on they drive to the next ditch. The
 * first round's ditches are two to four wide, with the lengths written on the
 * planks; the second's four to seven, with no numbers to read; and in the
 * third each ditch of six to nine takes two planks. Any of the first planks
 * offered goes down, and then Hazel measures what is left and the child finds
 * the plank that fills it.
 *
 * There is no clock and nothing to lose. A plank too short or too long stays
 * off the ditch, which only says which it was; and after two of those, or a
 * long while without a plank laid, the plank that fits lights up. The digger
 * may be driven off the road and all over the town: after a long while on the
 * way to a ditch, the way there is shown, round whatever stands in it.
 *
 * Until a ditch is bridged, a row of posts stands across the road at its near
 * edge, so the digger stops there and cannot drive in. The ground under a
 * ditch is level: the ditch is drawn, not dug, and the digger rolls across
 * the planks at the height of the road.
 */
import { createRng, pick, shuffle, type Rng } from "@/game/core/rng";
import { KART, halting, parkedKart, stepKart, type Kart, type KartEvent, type KartInput, type KartWorld, type Round } from "./kart";
import { aimAlong, mapWays, wayTo, type Way, type WayArea, type WayMap } from "./kartWay";
import { onItsWay } from "./idling";
import { WAIT } from "./waiting";

/**
 * Where the game is played: ground to drive on, where the digger starts, the
 * new road (its start, the way it runs, and how far its paving reaches either
 * side of its middle), and how far along it each ditch's near edge is. Pass
 * the same course every tick: the posts, the ground with them and the ways
 * over it are made once for it and kept.
 */
export interface BridgeCourse {
  world: KartWorld;
  start: { x: number; z: number; yaw: number };
  road: { x: number; z: number; yaw: number; halfWidth: number };
  ditches: readonly number[];
  /** The ground the way to a ditch is found over: everywhere the digger may be driven to. */
  area: WayArea;
}

/** How the game is played, in metres and seconds. */
export const BRIDGING = {
  /**
   * Each round's ditches: how wide they are, from the first number to the
   * second; how many planks bridge one; and whether the planks have their
   * lengths written on them.
   */
  rounds: [
    { widths: [2, 4], planks: 1, numbers: true },
    { widths: [4, 7], planks: 1, numbers: false },
    { widths: [6, 9], planks: 2, numbers: false },
  ],
  /** Planks offered at a time. */
  choices: 3,
  /** The digger's low gear: the share of the go pedal it passes on. */
  gear: 0.6,
  /** How far short of a ditch's near edge the digger's middle may stop for Hazel to measure it. */
  edge: 1.4,
  /** How long the digger stands still at the edge before Hazel measures, and the speed below which it is standing still. */
  settle: 0.6,
  slow: 1,
  /** How long Hazel takes to measure, and the digger to lay a plank. */
  measure: 2.2,
  lay: 1.6,
  /** The share of her measuring by which Hazel has the whole gap measured, and of a plank's laying by which it lies in its place: what is drawn and what is heard both keep to them. */
  rodded: 0.8,
  lands: 0.6,
  /** Planks tried that do not fit, and seconds with the planks offered, that light the plank that fits. */
  glowAfter: 2,
  glowTime: WAIT.help,
  /** How long on the way to a ditch, or to the far side of a bridged one, before the way is shown. */
  wayTime: WAIT.help,
  /** How long the cheer lasts after the last ditch is crossed, before the game is done. */
  cheer: 2.4,
} as const;

/** Driving up to a ditch, Hazel measuring it, the child choosing a plank, the digger laying it, and the cheer. */
export type BridgePhase = "drive" | "measure" | "choose" | "lay" | "finish" | "done";

/** A ditch across the road: how far along the road its near edge is, how wide it is, and the planks laid across it so far. */
export interface Ditch {
  along: number;
  width: number;
  laid: readonly number[];
}

export interface BridgeState {
  phase: BridgePhase;
  round: number;
  seed: number;
  /** The clock at the last tick. */
  time: number;
  /** Seconds played: the clock, less any long pause. */
  played: number;
  /** When the digger set off for the ditch or over it, stopped at it, the planks were offered, a plank went down or the last ditch was crossed: the drive, measuring, choosing, laying and the cheer count from it. */
  since: number;
  kart: Kart;
  ditches: readonly Ditch[];
  /** The ditch the digger is at: the next to bridge and cross, or the last, once every one is crossed. */
  at: number;
  /** The planks offered for the gap, in the order they lie (none but while the child chooses), and those tried that did not fit. */
  choices: readonly number[];
  tried: readonly number[];
  /** Planks tried that did not fit, since the planks were offered. */
  slips: number;
  /** How long the digger has stood still. */
  still: number;
  /** Ditches crossed, and the ditches that finish the round. */
  right: number;
  need: number;
  /** Whether the first ditch has been told of. */
  said: boolean;
  /** Whether help is on: the plank that fits lit, or, on the way to a ditch, the way shown. */
  lit: boolean;
}

export type BridgeEvent =
  /** Drive up to this ditch. */
  | { type: "ask"; ditch: number; first: boolean }
  /** Hazel measures the ditch, `width` wide with `gap` of it still open. */
  | { type: "measure"; ditch: number; width: number; gap: number }
  /** The planks are offered for the gap. */
  | { type: "choose"; ditch: number; gap: number; choices: readonly number[] }
  /** A plank went down across the ditch, leaving `gap` open. */
  | { type: "laid"; ditch: number; length: number; gap: number }
  /** A plank too short or too long for the gap stays off the ditch. */
  | { type: "slip"; chosen: number; gap: number; short: boolean; slips: number }
  /** The digger is over a bridged ditch: `right` crossed of the `need`. */
  | { type: "across"; ditch: number; right: number; need: number }
  | { type: "glow" }
  /** The way is shown: to this ditch, or, once it is bridged, over it. */
  | { type: "way"; ditch: number; over: boolean }
  | { type: "kart"; event: KartEvent }
  | { type: "finish" }
  | { type: "done"; passed: true };

type Played = { state: BridgeState; events: BridgeEvent[] };

/** The longest step the game takes at once, so a long pause is not played through. */
const MAX_GAP = 0.1;

/** Spreads the seeds of a round's offers apart. */
const SPREAD = 7919;

/** How far each post of a ditch's row reaches, and how far past the paving either side the row runs, to meet the fences along the road. */
const POST = 0.5;
const BEYOND = 1;

const total = (lengths: readonly number[]) => lengths.reduce((sum, length) => sum + length, 0);

/** The part of a ditch still open. */
const gapOf = (ditch: Ditch) => ditch.width - total(ditch.laid);

/** How much of the ditch the digger has come to is still open. */
export const bridgeGap = (state: BridgeState): number => gapOf(state.ditches[state.at]);

/** How far along the road a place is from its start: less than nothing behind it. */
export function along(course: BridgeCourse, x: number, z: number): number {
  const { road } = course;
  return (x - road.x) * Math.sin(road.yaw) + (z - road.z) * Math.cos(road.yaw);
}

/** How far to the right of the road's middle a place is, looking along the road. */
function aside(course: BridgeCourse, x: number, z: number): number {
  const { road } = course;
  return -(x - road.x) * Math.cos(road.yaw) + (z - road.z) * Math.sin(road.yaw);
}

/** The place `ahead` along the road and `side` to the right of its middle. */
function spot(course: BridgeCourse, ahead: number, side: number): { x: number; z: number } {
  const { road } = course;
  return {
    x: road.x + Math.sin(road.yaw) * ahead - Math.cos(road.yaw) * side,
    z: road.z + Math.cos(road.yaw) * ahead + Math.sin(road.yaw) * side,
  };
}

/** A whole number from the first of `range` to the second, other than `not`. */
function choose(rng: Rng, range: readonly [number, number], not: number | undefined): number {
  const choices: number[] = [];
  for (let n = range[0]; n <= range[1]; n++) if (n !== not) choices.push(n);
  return pick(rng, choices);
}

/** The round's ditches, dealt from the seed so that the same seed digs the same ditches. No ditch is as wide as the one before it. */
function dug(round: number, seed: number, course: BridgeCourse): Ditch[] {
  const rng = createRng(seed);
  const { widths } = BRIDGING.rounds[round - 1];
  const ditches: Ditch[] = [];
  for (const at of course.ditches) ditches.push({ along: at, width: choose(rng, widths, ditches[ditches.length - 1]?.width), laid: [] });
  return ditches;
}

/** A round of Bridge Builder: the digger at its start, every ditch open. A round there is none of is played as the nearest there is. */
export function startBridge(round: number, seed: number, now: number, course: BridgeCourse): BridgeState {
  const at = Math.max(1, Math.min(BRIDGING.rounds.length, round));
  return {
    phase: "drive",
    round: at,
    seed,
    time: now,
    played: 0,
    since: 0,
    kart: parkedKart(course.start, course.world),
    ditches: dug(at, seed, course),
    at: 0,
    choices: [],
    tried: [],
    slips: 0,
    still: 0,
    right: 0,
    need: course.ditches.length,
    said: false,
    lit: false,
  };
}

/** A row of posts across the road at a ditch's near edge, from beyond one side of the paving to beyond the other, too close-set for the digger to pass. */
function row(course: BridgeCourse, near: number): Round[] {
  const span = course.road.halfWidth + BEYOND;
  const gaps = Math.ceil(span / POST);
  const posts: Round[] = [];
  for (let i = 0; i <= gaps; i++) posts.push({ ...spot(course, near + POST, -span + (2 * span * i) / gaps), reach: POST });
  return posts;
}

/** Which ditches are still open: one mark for each, in order. */
const openings = (state: BridgeState) => state.ditches.map((ditch) => (gapOf(ditch) > 0 ? "1" : "0")).join("");

/** Each course's rows of posts, and its ground with them, by the ditches still open: made once and kept, so the kart is handed the same list each time. */
const ROWS = new WeakMap<BridgeCourse, Map<string, readonly Round[]>>();
const GROUNDS = new WeakMap<BridgeCourse, Map<string, KartWorld>>();

function kept<T>(store: WeakMap<BridgeCourse, Map<string, T>>, course: BridgeCourse, key: string, make: () => T): T {
  let known = store.get(course);
  if (!known) {
    known = new Map();
    store.set(course, known);
  }
  let made = known.get(key);
  if (made === undefined) {
    made = make();
    known.set(key, made);
  }
  return made;
}

/** The posts standing across the road now: a row at the near edge of every ditch not yet bridged. */
export function ditchRounds(state: BridgeState, course: BridgeCourse): readonly Round[] {
  const open = openings(state);
  return kept(ROWS, course, open, () => course.ditches.flatMap((near, i) => (open[i] === "1" ? row(course, near) : [])));
}

/** The ground the digger drives on now, with the posts of the ditches still open. */
function groundOf(state: BridgeState, course: BridgeCourse): KartWorld {
  const posts = ditchRounds(state, course);
  return kept(GROUNDS, course, openings(state), () => ({ ...course.world, obstacles: [...course.world.obstacles, ...posts] }));
}

/** Whether the plank to lay now is one of a ditch's first planks, of which any shorter than the gap goes down, rather than the last, which must fill it. */
function before(state: BridgeState, ditch: Ditch): boolean {
  return ditch.laid.length < BRIDGING.rounds[state.round - 1].planks - 1;
}

/** Whether a plank goes down across the gap: one just as long, or, before the last plank, any shorter. */
function fits(state: BridgeState, length: number): boolean {
  const ditch = state.ditches[state.at];
  return before(state, ditch) ? length < gapOf(ditch) : length === gapOf(ditch);
}

/**
 * The planks offered for the gap, in a mixed order, dealt from the seed so
 * that the same seed brings the same planks. For the last plank, the one just
 * as long as the gap and two a little shorter or longer; before it, three that
 * each leave a gap of two or more for the next.
 */
function offered(state: BridgeState): number[] {
  const ditch = state.ditches[state.at];
  const gap = gapOf(ditch);
  const rng = createRng(state.seed + (1 + state.at * 2 + ditch.laid.length) * SPREAD);
  if (before(state, ditch)) {
    const leaving: number[] = [];
    for (let length = 2; length <= gap - 2; length++) leaving.push(length);
    return shuffle(rng, leaving).slice(0, BRIDGING.choices);
  }
  const near = [gap - 2, gap - 1, gap + 1, gap + 2].filter((length) => length >= 1);
  return shuffle(rng, [gap, ...shuffle(rng, near).slice(0, BRIDGING.choices - 1)]);
}

/** The game a moment on, with the digger driven as the child drives it. The first tick tells of the first ditch. */
export function tickBridge(state: BridgeState, now: number, input: KartInput, course: BridgeCourse): Played {
  const events: BridgeEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", ditch: s.at, first: true });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step(s, dt, input, course, events);
  return { state: { ...s, time: now }, events };
}

function step(state: BridgeState, dt: number, input: KartInput, course: BridgeCourse, events: BridgeEvent[]): BridgeState {
  if (state.phase === "done") return state;
  const played = state.played + dt;
  // The digger is the child's to drive, in its low gear, on the way to a ditch and across it; it stands still while a ditch is measured and bridged, and for the cheer.
  const hand = state.phase === "drive" ? { ...input, throttle: Math.min(1, input.throttle) * BRIDGING.gear } : halting(state.kart);
  // Against the posts of an open ditch it has come where Hazel measures: there its nose stays where it is.
  const moved = stepKart(state.kart, hand, dt, groundOf(state, course), state.phase === "drive" && !atDitch(state, state.kart, course));
  for (const event of moved.events) events.push({ type: "kart", event });
  // Still is how little it moves, not the speed it is set at: pushed against the posts, it keeps a crawl it cannot make.
  const pace = Math.hypot(moved.kart.x - state.kart.x, moved.kart.z - state.kart.z) / dt;
  // The way is shown to a digger that stands or turns back, not to one that is on it.
  const onward = state.phase === "drive" && onItsWay(moved.kart, wayEnd(course, gapOf(state.ditches[state.at]) > 0 ? state.at : state.at + 1));
  const since = onward ? state.since + dt : state.since;
  const on: BridgeState = { ...state, played, since, kart: moved.kart, still: pace < BRIDGING.slow ? state.still + dt : 0 };
  switch (on.phase) {
    case "measure":
      return measured(on, events);
    case "choose":
      return helped(on, events);
    case "lay":
      return bridged(on, events);
    case "finish":
      return cheered(on, events);
    default:
      readied(course);
      return led(crossed(stopped(on, course, events), course, events), events);
  }
}

/** Whether the digger is at the near edge of the ditch it is on its way to, on the road or by the posts beyond it, and the ditch is still open. */
function atDitch(state: BridgeState, kart: Kart, course: BridgeCourse): boolean {
  const ditch = state.ditches[state.at];
  if (gapOf(ditch) <= 0) return false;
  const ahead = along(course, kart.x, kart.z);
  return ahead >= ditch.along - BRIDGING.edge && ahead <= ditch.along && Math.abs(aside(course, kart.x, kart.z)) <= course.road.halfWidth + BEYOND;
}

/** The digger standing still at the edge of the ditch it has come to: Hazel measures it. */
function stopped(state: BridgeState, course: BridgeCourse, events: BridgeEvent[]): BridgeState {
  const ditch = state.ditches[state.at];
  if (state.still < BRIDGING.settle || !atDitch(state, state.kart, course)) return state;
  events.push({ type: "measure", ditch: state.at, width: ditch.width, gap: gapOf(ditch) });
  return { ...state, phase: "measure", since: state.played, lit: false };
}

/** The way shown, after a long while on the way to a ditch or over it. */
function led(state: BridgeState, events: BridgeEvent[]): BridgeState {
  if (state.phase !== "drive" || state.lit || state.played - state.since < BRIDGING.wayTime) return state;
  events.push({ type: "way", ditch: state.at, over: gapOf(state.ditches[state.at]) <= 0 });
  return { ...state, lit: true };
}

/** The ditch measured: the planks are offered, and the glow counts from now. */
function measured(state: BridgeState, events: BridgeEvent[]): BridgeState {
  if (state.played - state.since < BRIDGING.measure) return state;
  const choices = offered(state);
  events.push({ type: "choose", ditch: state.at, gap: gapOf(state.ditches[state.at]), choices });
  return { ...state, phase: "choose", since: state.played, choices };
}

/** The plank that fits lit, after a long while with the planks offered. */
function helped(state: BridgeState, events: BridgeEvent[]): BridgeState {
  if (state.lit || state.played - state.since < BRIDGING.glowTime) return state;
  events.push({ type: "glow" });
  return { ...state, lit: true };
}

/** The plank down: with part of the ditch still open Hazel measures what is left; with all of it bridged the digger may drive on. */
function bridged(state: BridgeState, events: BridgeEvent[]): BridgeState {
  if (state.played - state.since < BRIDGING.lay) return state;
  const ditch = state.ditches[state.at];
  if (gapOf(ditch) <= 0) return { ...state, phase: "drive", since: state.played };
  events.push({ type: "measure", ditch: state.at, width: ditch.width, gap: gapOf(ditch) });
  return { ...state, phase: "measure", since: state.played };
}

/** The digger clear of the far edge of a bridged ditch: on to the next ditch, or, after the last, the cheer. */
function crossed(state: BridgeState, course: BridgeCourse, events: BridgeEvent[]): BridgeState {
  if (state.phase !== "drive") return state;
  const ditch = state.ditches[state.at];
  if (gapOf(ditch) > 0 || along(course, state.kart.x, state.kart.z) < ditch.along + ditch.width + KART.radius) return state;
  const right = state.right + 1;
  events.push({ type: "across", ditch: state.at, right, need: state.need });
  if (right < state.need) {
    events.push({ type: "ask", ditch: state.at + 1, first: false });
    return { ...state, right, at: state.at + 1, since: state.played, lit: false };
  }
  events.push({ type: "finish" });
  return { ...state, right, phase: "finish", since: state.played, lit: false };
}

function cheered(state: BridgeState, events: BridgeEvent[]): BridgeState {
  if (state.played - state.since < BRIDGING.cheer) return state;
  events.push({ type: "done", passed: true });
  return { ...state, phase: "done" };
}

/**
 * A plank tapped. One that fits goes down across the ditch; one too short or
 * too long stays off it and is marked as tried, and enough of those light the
 * one that fits. A plank not on offer does nothing: none is but while the
 * child chooses, so a tap while a plank is going down is let go by.
 */
export function chooseBridge(state: BridgeState, length: number): Played {
  if (!state.choices.includes(length)) return { state, events: [] };
  const ditch = state.ditches[state.at];
  const gap = gapOf(ditch);
  if (fits(state, length)) {
    const ditches = state.ditches.map((each, i) => (i === state.at ? { ...each, laid: [...each.laid, length] } : each));
    return {
      state: { ...state, phase: "lay", since: state.played, ditches, choices: [], tried: [], slips: 0, lit: false },
      events: [{ type: "laid", ditch: state.at, length, gap: gap - length }],
    };
  }
  const slips = state.slips + 1;
  const tried = state.tried.includes(length) ? state.tried : [...state.tried, length];
  const events: BridgeEvent[] = [{ type: "slip", chosen: length, gap, short: length < gap, slips }];
  if (state.lit || slips < BRIDGING.glowAfter) return { state: { ...state, slips, tried }, events };
  events.push({ type: "glow" });
  return { state: { ...state, slips, tried, lit: true }, events };
}

/** How the round went: ditches crossed, ditches needed, and whether that was all of them. */
export function bridgeResult(state: BridgeState): { right: number; need: number; passed: boolean } {
  return { right: state.right, need: state.need, passed: state.right >= state.need };
}

/** How near its end a way leads: near enough for the digger to be on the road there, short of the ditch. */
const WAY_WITHIN = 1.5;

/** What the digger can drive over on a course, once it is worked out, or the work on it still to do; and the ways up the road found so far, to the edge of each ditch in turn and past the last. */
interface Ways {
  map: WayMap | null;
  work: Generator<void, WayMap>;
  to: Map<number, Way>;
}

const WAYS_OVER = new WeakMap<BridgeCourse, Ways>();

/** A little more of the work on a course's ways done, if there is any left: a whole town is a lot to work out at once, so it is spread over the drive to the first ditch. */
function readied(course: BridgeCourse): Ways {
  let ways = WAYS_OVER.get(course);
  if (!ways) {
    ways = { map: null, work: mapWays(course.world, course.area), to: new Map() };
    WAYS_OVER.set(course, ways);
  }
  if (!ways.map) {
    const go = ways.work.next();
    if (go.done) ways.map = go.value;
  }
  return ways;
}

/** The widest ditch there is. */
const WIDEST = Math.max(...BRIDGING.rounds.map((round) => round.widths[1]));

/** Where the way to a ditch ends: just short of it, and past the last one, clear of its far side. */
function wayEnd(course: BridgeCourse, ditch: number): { x: number; z: number } {
  return spot(course, ditch < course.ditches.length ? course.ditches[ditch] - BRIDGING.edge / 2 : course.ditches[ditch - 1] + WIDEST + KART.radius + WAY_WITHIN, 0);
}

/** The way up the road to the edge of a ditch, or, for the one after the last, to where the digger is clear of the last however wide it was dug. */
function wayUp(course: BridgeCourse, ditch: number): Way {
  let ways = readied(course);
  while (!ways.map) ways = readied(course);
  let way = ways.to.get(ditch);
  if (!way) {
    way = wayTo(ways.map, wayEnd(course, ditch), WAY_WITHIN);
    ways.to.set(ditch, way);
  }
  return way;
}

/**
 * The way on, once it is shown: which way to head to follow a way the digger
 * can drive (straight there when nothing stands in between), and how far off
 * its end is. It ends in the middle of the road: just short of the ditch while
 * that is open, and once it is bridged, on its far side, short of the next.
 */
export function bridgeGuide(state: BridgeState, course: BridgeCourse): { yaw: number; distance: number } | null {
  // Up to the first ditch of a round it shows from the start: the road there goes round a bend, and everything begins with the drive.
  const starting = state.said && state.at === 0 && state.ditches[0].laid.length === 0;
  if (state.phase !== "drive" || !(state.lit || starting)) return null;
  const way = wayUp(course, gapOf(state.ditches[state.at]) > 0 ? state.at : state.at + 1);
  const { kart } = state;
  const aim = aimAlong(way, kart.x, kart.z);
  return { yaw: Math.atan2(aim.x - kart.x, aim.z - kart.z), distance: Math.hypot(way.spot.x - kart.x, way.spot.z - kart.z) };
}

/** How a plank on offer looks: marked once tried and found not to fit, lit while the plank that fits is lit, and plain otherwise. */
export function plankLook(state: BridgeState, length: number): "plain" | "glow" | "tried" {
  if (state.tried.includes(length)) return "tried";
  if (state.lit && fits(state, length)) return "glow";
  return "plain";
}

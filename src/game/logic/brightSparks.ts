/**
 * Bright Sparks, at Greta's board in the middle of Cogwheel City. A small toy
 * battery sends a spark round the wires, and a lamp lights when the spark has
 * been through it and come all the way home.
 *
 * In the first round the wires have more gaps than there are links to close
 * them with, and the child looks for the one way round: there, through the
 * lamp, and back. In the second there is a gap for a thing out of a box, and
 * only the metal ones let a spark through. In the third there are two lamps
 * and a few switches, and only the lamps that are wished for are to light:
 * the child finds out what each switch is for.
 *
 * Everything is set first, while nothing runs; then the child throws the big
 * switch. A spark that comes to a gap stops there, and shows where it is. No
 * board has a way home that leaves the lamps out, since a real battery does
 * not like that.
 */
import { createRng, pick, shuffle, type Rng } from "@/game/core/rng";
import { BENCH_SPREAD, newBench, stirred, tickBench, tried, wellDone, type Bench, type BenchEvent, type BenchState } from "./workbench";

export const SPARKS = {
  turns: 3,
  /** The links there are in each turn of the first round, and the gaps that lead nowhere or a longer way. */
  links: [2, 3, 4],
  spare: [2, 3, 3],
  /** In each turn of the second round: the things of metal in the box, and the others. */
  metal: [1, 2, 3],
  others: [2, 3, 1],
  /** How far a spark runs in a second, and how far before the middle of a gap it stops. */
  pace: 3.4,
  gap: 0.28,
  /** The moment to look at it all before anything is said of it. */
  look: 1,
} as const;

/** The knots where wires can meet, four across and three up, from the middle of the board's lower edge. */
export const WIRE_NODES: readonly { x: number; y: number }[] = Array.from({ length: 12 }, (_, i) => ({ x: -2.55 + 1.7 * (i % 4), y: 0.65 + 1.3 * Math.floor(i / 4) }));

/** The stretches between them, by the knots at their ends: along the three rows first, and then upwards. */
export const WIRE_EDGES: readonly (readonly [number, number])[] = [
  ...Array.from({ length: 9 }, (_, i) => [Math.floor(i / 3) * 4 + (i % 3), Math.floor(i / 3) * 4 + (i % 3) + 1] as const),
  ...Array.from({ length: 8 }, (_, i) => [i, i + 4] as const),
];

export type SparkThing = "spoon" | "key" | "coin" | "clip" | "foil" | "cork" | "ribbon" | "peg" | "duck" | "marble";
/** Everything there can be in the box. */
export const SPARK_THINGS: readonly SparkThing[] = ["spoon", "key", "coin", "clip", "foil", "cork", "ribbon", "peg", "duck", "marble"];
/** Those of metal: a spark goes through them. */
export const METAL: ReadonlySet<SparkThing> = new Set<SparkThing>(["spoon", "key", "coin", "clip", "foil"]);

export type LampId = "lamp" | "star" | "moon";

export interface SparkBoard {
  /** The stretch the battery is on, and the knot the spark leaves it by. */
  battery: number;
  plus: number;
  lamps: readonly { id: LampId; edge: number }[];
  /** The stretches that are whole, and those where something is for the child to do, from left to right. */
  wires: readonly number[];
  places: readonly number[];
  /** The links there are for the gaps, in the first round. */
  links: number;
  /** What is in the box in the second round, and whether the lamp is to stay dark. */
  things: readonly SparkThing[];
  dark: boolean;
  /** The lamps that are to light in the third round, and no others; and how its switches stand to begin with. */
  wish: readonly LampId[] | null;
  start: readonly boolean[];
}

/** The way a spark takes: there, through its lamp, and home. */
interface SparkPath {
  lamp: LampId;
  /** The corners on the way, and how far along each is. */
  points: readonly { x: number; y: number; at: number }[];
  /** The places it comes through, and how far along they are. */
  passes: readonly { place: number; at: number }[];
  /** Where it stops, or null if it comes home. */
  stop: { place: number; at: number; leg: SparkLeg } | null;
  end: number;
}

/** On the way to the lamp, or on the way home from it. */
export type SparkLeg = "there" | "back";

/** The very next thing to do: a thing out of the box, or a place to touch, which puts a link or a switch there on or off, or takes a thing out. */
export type SparksHint = { kind: "place"; place: number; on: boolean } | { kind: "thing"; thing: number } | { kind: "go" };

export interface SparkState extends BenchState {
  turn: number;
  board: SparkBoard;
  /** What is picked out: a place on the board, or in the second round a thing in the box. */
  pick: number;
  /** Whether there is a link in each gap, or each switch is closed. */
  closed: readonly boolean[];
  /** The thing in each gap of the second round, by its place in the box; and what is known of each: that it lets a spark through, or not. */
  slots: readonly (number | null)[];
  known: readonly (boolean | null)[];
  /** The sparks of the last run, and how far they have come. */
  paths: readonly SparkPath[];
  gone: number;
}

export type SparkPress = "left" | "right" | "up" | "down" | "go";

export type SparkEvent =
  | { type: "ask"; round: 1 | 2 | 3; turn: number; first: boolean; links: number; slots: number; dark: boolean; wish: readonly LampId[] | null }
  /** A child who has been quiet: `plain` the first time, which tells what the game is about. */
  | { type: "remind"; plain: boolean; hint: SparksHint }
  | { type: "pick"; at: number }
  /** A link put in a gap or taken out again, and how many are left. */
  | { type: "put"; place: number; left: number }
  | { type: "take"; place: number; left: number }
  | { type: "lay"; thing: SparkThing; place: number }
  | { type: "lift"; thing: SparkThing; place: number }
  | { type: "flick"; place: number; on: boolean }
  | { type: "nudge"; why: "none-left" | "there" | "nothing" | "empty" }
  /** An arrow pressed at the last place or the last thing, where it goes no further. */
  | { type: "end" }
  /** The big switch is thrown. */
  | { type: "throw" }
  /** A spark comes through a place, stops at one, or has come home and lights its lamp. */
  | { type: "pass"; place: number }
  | { type: "stop"; place: number; leg: SparkLeg }
  | { type: "lamp"; lamp: LampId }
  | { type: "right"; right: number; need: number }
  /** The spark came to a gap. */
  | { type: "other"; why: "gap"; place: number; leg: SparkLeg }
  /** A thing did not let it through; or did, when the lamp was to stay dark. */
  | { type: "other"; why: "thing"; thing: SparkThing; leg: SparkLeg }
  | { type: "other"; why: "lit"; thing: SparkThing }
  /** These lamps lit, and others were wished for. */
  | { type: "other"; why: "lamps"; lit: readonly LampId[]; wish: readonly LampId[] }
  | BenchEvent;

type Played = { state: SparkState; events: SparkEvent[] };

const BATTERY = 1;

// ---------------------------------------------------------------------------
// The ways round
// ---------------------------------------------------------------------------

/** A way round, by its stretches from the battery to the battery, and the knots between them. */
interface Loop {
  edges: number[];
  knots: number[];
}

/** Every way from the battery through one lamp and home over these stretches, never twice through a knot. */
function loopsOver(edges: readonly number[], lamp: number, plus: number): Loop[] {
  const [a, b] = WIRE_EDGES[BATTERY];
  const home = plus === a ? b : a;
  const loops: Loop[] = [];
  const walk = (knots: number[], over: number[]) => {
    const here = knots[knots.length - 1];
    if (here === home) {
      if (over.includes(lamp)) loops.push({ edges: over, knots });
      return;
    }
    for (const e of edges) {
      const [p, q] = WIRE_EDGES[e];
      const to = p === here ? q : q === here ? p : -1;
      if (to >= 0 && !knots.includes(to)) walk([...knots, to], [...over, e]);
    }
  };
  walk([plus], []);
  return loops;
}

const known = new WeakMap<SparkBoard, Loop[][]>();
/** The ways round for each lamp of a board, with everything closed. */
function loopsOf(board: SparkBoard): Loop[][] {
  let loops = known.get(board);
  if (!loops) {
    loops = board.lamps.map((lamp) => loopsOver([...board.wires, ...board.places, lamp.edge], lamp.edge, board.plus));
    known.set(board, loops);
  }
  return loops;
}

/** The places that a way goes over, in its order. */
const placesOn = (board: SparkBoard, loop: Loop): number[] => loop.edges.map((e) => board.places.indexOf(e)).filter((i) => i >= 0);

/** Whether a spark comes through a place as it is now. */
const lets = (s: SparkState, place: number): boolean => {
  if (s.round !== 2) return s.closed[place];
  const thing = s.slots[place];
  return thing !== null && METAL.has(s.board.things[thing]);
};

/** The way a spark takes for each lamp: the one that is nearest to being whole, as far as it is whole. */
function pathsOf(s: SparkState): SparkPath[] {
  const { board } = s;
  return board.lamps.map((lamp, n) => {
    const missing = (loop: Loop) => placesOn(board, loop).filter((place) => !lets(s, place)).length;
    const [best] = [...loopsOf(board)[n]].sort((p, q) => missing(p) - missing(q) || p.edges.length - q.edges.length);
    const [a, b] = WIRE_EDGES[BATTERY].map((k) => WIRE_NODES[k]);
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const corners = [middle, ...best.knots.map((k) => WIRE_NODES[k]), middle];
    let at = 0;
    const points = corners.map((p, i) => {
      if (i > 0) at += Math.hypot(p.x - corners[i - 1].x, p.y - corners[i - 1].y);
      return { ...p, at };
    });
    const passes: { place: number; at: number }[] = [];
    let stop: SparkPath["stop"] = null;
    best.edges.forEach((e, i) => {
      const place = board.places.indexOf(e);
      if (place < 0 || stop) return;
      const half = (points[i + 1].at + points[i + 2].at) / 2;
      if (lets(s, place)) passes.push({ place, at: half });
      else stop = { place, at: half - SPARKS.gap, leg: i < best.edges.indexOf(lamp.edge) ? "there" : "back" };
    });
    return { lamp: lamp.id, points, passes, stop, end: (stop as SparkPath["stop"])?.at ?? at };
  });
}

/** The lamps that light with the places as they are. */
const litBy = (board: SparkBoard, closed: readonly boolean[]): LampId[] =>
  board.lamps.filter((_, n) => loopsOf(board)[n].some((loop) => placesOn(board, loop).every((place) => closed[place]))).map((lamp) => lamp.id);

// ---------------------------------------------------------------------------
// The boards
// ---------------------------------------------------------------------------

/** From left to right, and from the top down where two are above each other. */
function inOrder(places: readonly number[]): number[] {
  const middle = (e: number) => {
    const [a, b] = WIRE_EDGES[e].map((k) => WIRE_NODES[k]);
    return { x: a.x + b.x, y: a.y + b.y };
  };
  return [...places].sort((p, q) => middle(p).x - middle(q).x || middle(q).y - middle(p).y);
}

const EVERY = WIRE_EDGES.map((_, e) => e).filter((e) => e !== BATTERY);
/** Where the lamp of the first round can be: at the top, or high up at a side. */
const LAMP_EDGES = [6, 7, 8, 13, 16];

/** One try at a net of wires for the first round, or null if this one will not do. */
function drawnNet(rng: Rng, turn: number): SparkBoard | null {
  const [links, spare] = [SPARKS.links[turn], SPARKS.spare[turn]];
  const lamp = pick(rng, LAMP_EDGES);
  const plus = pick(rng, WIRE_EDGES[BATTERY]);
  const way = pick(
    rng,
    loopsOver(EVERY, lamp, plus).filter((loop) => loop.edges.length > links + 2),
  );
  // The gaps that count: some before the lamp, and some after it.
  const turnBack = way.edges.indexOf(lamp);
  const [there, back] = [shuffle(rng, way.edges.slice(0, turnBack)), shuffle(rng, way.edges.slice(turnBack + 1))];
  if (there.length === 0 || back.length === 0) return null;
  const need = [there[0], back[0], ...shuffle(rng, [...there.slice(1), ...back.slice(1)]).slice(0, links - 2)];
  const wires = way.edges.filter((e) => e !== lamp && !need.includes(e));
  const places = [...need];
  // Then gaps beside it that do not help, and a wire or two: they lead nowhere, or round by a way that wants more links.
  let left: number = spare;
  let ends = 2;
  for (const e of shuffle(rng, EVERY.filter((other) => !way.edges.includes(other)))) {
    if (left === 0 && ends === 0) break;
    const joined = [...wires, ...places, lamp, BATTERY].some((other) => WIRE_EDGES[other].some((k) => WIRE_EDGES[e].includes(k)));
    if (!joined) continue;
    const asGap = left > 0 && (ends === 0 || rng() < 0.7);
    const now = { wires: asGap ? wires : [...wires, e], places: asGap ? [...places, e] : places };
    const all = [...now.wires, ...now.places];
    // No way home that leaves the lamp out, and no other way to light it with as many links.
    if (homeWithout(all, plus)) continue;
    const gaps = loopsOver([...all, lamp], lamp, plus).map((loop) => loop.edges.filter((edge) => now.places.includes(edge)));
    if (gaps.some((over) => over.length <= links && need.some((edge) => !over.includes(edge)))) continue;
    if (asGap) {
      places.push(e);
      left--;
    } else {
      wires.push(e);
      ends--;
    }
  }
  if (left > 0) return null;
  const sorted = inOrder(places);
  return { battery: BATTERY, plus, lamps: [{ id: "lamp", edge: lamp }], wires, places: sorted, links, things: [], dark: false, wish: null, start: sorted.map(() => false) };
}

/** Whether there is a way from the battery home over these stretches. */
function homeWithout(edges: readonly number[], plus: number): boolean {
  const reached = new Set([plus]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const e of edges) {
      const [a, b] = WIRE_EDGES[e];
      if (reached.has(a) === reached.has(b)) continue;
      reached.add(a).add(b);
      grew = true;
    }
  }
  return WIRE_EDGES[BATTERY].every((k) => reached.has(k));
}

/** Round the outside of the board, with one gap for a thing, or one on each side. */
function drawnBox(rng: Rng, turn: number): SparkBoard {
  const lamp = 7;
  const left = pick(rng, [0, 6]);
  const right = pick(rng, [2, 8]);
  const places = turn === 1 ? [left, right] : [pick(rng, [left, right])];
  const metal = shuffle(rng, SPARK_THINGS.filter((thing) => METAL.has(thing))).slice(0, SPARKS.metal[turn]);
  const others = shuffle(rng, SPARK_THINGS.filter((thing) => !METAL.has(thing))).slice(0, SPARKS.others[turn]);
  return {
    battery: BATTERY,
    plus: pick(rng, WIRE_EDGES[BATTERY]),
    lamps: [{ id: "lamp", edge: lamp }],
    wires: [0, 2, 6, 8, 9, 12, 13, 16].filter((e) => !places.includes(e)),
    places,
    links: 0,
    things: shuffle(rng, [...metal, ...others]),
    dark: turn === 2,
    wish: null,
    start: places.map(() => false),
  };
}

/** The stretches that both lamps share in the third round, and those of the upper and the lower one. */
const SHARED = [0, 9, 2, 12];
const UPPER = [6, 8, 13, 16];
const LOWER = [3, 5];

/** Two lamps side by side, and a switch on their own stretches or on the one they share. */
function drawnSwitches(rng: Rng, turn: number): SparkBoard {
  const own = rng() < 0.5 ? [UPPER, LOWER] : [LOWER, UPPER];
  const layouts = [[own], [[SHARED, own[0]]], [[SHARED, ...own], [...own, own[0]]]][turn];
  const places: number[] = [];
  for (const stretch of pick(rng, layouts)) places.push(pick(rng, stretch.filter((e) => !places.includes(e))));
  const sorted = inOrder(places);
  const stars = rng() < 0.5;
  const bare: SparkBoard = {
    battery: BATTERY,
    plus: pick(rng, WIRE_EDGES[BATTERY]),
    lamps: [
      { id: "star", edge: stars ? 7 : 4 },
      { id: "moon", edge: stars ? 4 : 7 },
    ],
    wires: [...SHARED, ...UPPER, ...LOWER].filter((e) => !places.includes(e)),
    places: sorted,
    links: 0,
    things: [],
    dark: false,
    wish: null,
    start: [],
  };
  const settings = everySetting(sorted.length);
  const wishes = new Map(settings.map((closed) => litBy(bare, closed)).filter((lit) => lit.length > 0).map((lit) => [lit.join(), lit] as const));
  const wish = pick(rng, [...wishes.values()]);
  const start = pick(
    rng,
    settings.filter((closed) => litBy(bare, closed).join() !== wish.join()),
  );
  return { ...bare, wish, start };
}

/** Every way that so many switches can stand. */
const everySetting = (n: number): boolean[][] => Array.from({ length: 1 << n }, (_, bits) => Array.from({ length: n }, (_, i) => ((bits >> i) & 1) === 1));

/** The board of a turn of a round: the same one for the same seed. */
export function dealSparks(round: number, seed: number, turn: number): SparkBoard {
  const rng = createRng(seed + turn * BENCH_SPREAD + round * 307);
  if (round === 2) return drawnBox(rng, turn);
  if (round === 3) return drawnSwitches(rng, turn);
  for (;;) {
    const board = drawnNet(rng, turn);
    if (board) return board;
  }
}

function dealt(round: number, seed: number, turn: number) {
  const board = dealSparks(round, seed, turn);
  return { turn, board, pick: 0, closed: board.start, slots: board.places.map(() => null), known: board.things.map(() => null), paths: [], gone: 0 };
}

// ---------------------------------------------------------------------------
// A round
// ---------------------------------------------------------------------------

/** A round of Bright Sparks, ready to play. */
export function startSparks(round: number, seed: number, now: number): SparkState {
  const bench = newBench(round, seed, now, SPARKS.turns);
  return { ...bench, ...dealt(bench.round, seed, 0) };
}

/** The links that are not in a gap. */
export const linksLeft = (s: SparkState): number => s.board.links - s.closed.filter(Boolean).length;

/** Whether a thing is one that the lamp wants, or in the last turn one that keeps it dark. */
const wanted = (board: SparkBoard, thing: number): boolean => METAL.has(board.things[thing]) !== board.dark;

/** The very next thing to do for the lamps that are wished for. */
export function sparksHint(s: SparkState): SparksHint {
  const { board, closed, slots } = s;
  if (s.round === 2) {
    const full = !slots.includes(null);
    const wrong = slots.findIndex((thing) => thing !== null && !wanted(board, thing));
    // With all of them full, what is taken out of the box goes in the last gap, instead of what is there.
    if (wrong >= 0 && !(full && wrong === slots.length - 1)) return { kind: "place", place: wrong, on: false };
    if (wrong < 0 && full) return { kind: "go" };
    return { kind: "thing", thing: board.things.findIndex((_, i) => wanted(board, i) && !slots.includes(i)) };
  }
  if (s.round === 3) {
    // The setting that is the fewest switches away.
    const apart = (setting: readonly boolean[]) => setting.filter((on, i) => on !== closed[i]).length;
    const [near] = everySetting(closed.length)
      .filter((setting) => litBy(board, setting).join() === board.wish!.join())
      .sort((a, b) => apart(a) - apart(b));
    const place = near.findIndex((on, i) => on !== closed[i]);
    return place < 0 ? { kind: "go" } : { kind: "place", place, on: near[place] };
  }
  const need = loopsOf(board)[0]
    .map((loop) => placesOn(board, loop))
    .find((places) => places.length <= board.links)!;
  const missing = need.filter((place) => !closed[place]);
  if (missing.length === 0) return { kind: "go" };
  if (linksLeft(s) > 0) return { kind: "place", place: missing[0], on: true };
  return { kind: "place", place: closed.findIndex((on, i) => on && !need.includes(i)), on: false };
}

/** How the board did once the sparks are home or have stopped. */
function outcome(s: SparkState): Played {
  const { board, paths } = s;
  const lit = paths.filter((path) => path.stop === null).map((path) => path.lamp);
  const [{ stop, passes }] = paths;
  const well = (state: SparkState): Played => ({ state: wellDone(state), events: [{ type: "right", right: s.right + 1, need: s.need }] });
  if (s.round === 3) {
    const wish = board.wish!;
    return lit.join() === wish.join() ? well(s) : { state: tried(s), events: [{ type: "other", why: "lamps", lit, wish }] };
  }
  if (s.round === 1) return stop === null ? well(s) : { state: tried(s), events: [{ type: "other", why: "gap", place: stop.place, leg: stop.leg }] };
  // What the spark has come to is known from now on.
  const found = new Map([...passes.map(({ place }) => [s.slots[place], true] as const), ...(stop ? [[s.slots[stop.place], false] as const] : [])]);
  const now = { ...s, known: s.known.map((was, thing) => found.get(thing) ?? was) };
  if (board.dark !== (stop === null)) return well(now);
  const thing = board.things[s.slots[stop?.place ?? 0]!];
  return { state: tried(now), events: [stop ? { type: "other", why: "thing", thing, leg: stop.leg } : { type: "other", why: "lit", thing }] };
}

const BENCH_OF: Bench<SparkState, SparkEvent> = {
  ask: ({ round, turn, board }, first) => ({ type: "ask", round, turn, first, links: board.links, slots: round === 2 ? board.places.length : 0, dark: board.dark, wish: board.wish }),
  remind: (s) => ({ type: "remind", plain: !s.lit, hint: sparksHint(s) }),
  next: (s) => ({ ...s, ...dealt(s.round, s.seed, s.turn + 1) }),
  // Whatever the lamp did not want goes back in the box.
  again: (s) => ({ ...s, paths: [], gone: 0, slots: s.slots.map((thing) => (thing !== null && wanted(s.board, thing) ? thing : null)) }),
  run: (s) => {
    const gone = (s.played - s.since) * SPARKS.pace;
    const end = Math.max(...s.paths.map((path) => path.end));
    if (gone >= end + SPARKS.look * SPARKS.pace) return outcome({ ...s, gone });
    const events: SparkEvent[] = [];
    const once = new Set<string>();
    // Two sparks that go side by side are one until their ways part.
    const tell = (at: number, event: SparkEvent) => {
      if (at <= s.gone || at > gone || once.has(JSON.stringify(event))) return;
      once.add(JSON.stringify(event));
      events.push(event);
    };
    for (const { lamp, passes, stop, end: home } of s.paths) {
      for (const { place, at } of passes) tell(at, { type: "pass", place });
      if (stop) tell(stop.at, { type: "stop", place: stop.place, leg: stop.leg });
      else tell(home, { type: "lamp", lamp });
    }
    return { state: { ...s, gone }, events };
  },
};

/** Moves the game on to `now`. */
export function tickSparks(state: SparkState, now: number, talking = false): Played {
  return tickBench(state, now, BENCH_OF, talking);
}

const nudged = (state: SparkState, why: "none-left" | "there" | "nothing" | "empty"): Played => ({ state: stirred(state), events: [{ type: "nudge", why }] });

/** A place on the board set as it is to be: a link put in a gap or taken out, or a switch closed or opened. */
function setPlace(state: SparkState, place: number, on: boolean): Played {
  const s = { ...stirred(state), pick: place };
  if (state.closed[place] === on) return nudged(s, on ? "there" : "nothing");
  if (state.round === 1 && on && linksLeft(state) === 0) return nudged(s, "none-left");
  const now = { ...s, closed: state.closed.map((was, i) => (i === place ? on : was)) };
  if (state.round === 3) return { state: now, events: [{ type: "flick", place, on }] };
  return { state: now, events: [{ type: on ? "put" : "take", place, left: linksLeft(now) }] };
}

/** The thing in a gap taken out and put back in the box. */
function lift(state: SparkState, place: number): Played {
  const thing = state.slots[place];
  if (thing === null || thing === undefined) return nudged(state, "nothing");
  return { state: { ...stirred(state), slots: state.slots.map((was, i) => (i === place ? null : was)) }, events: [{ type: "lift", thing: state.board.things[thing], place }] };
}

/** A tap on a place of the board: a link or a switch there is put on or off, and a thing in it is taken out. */
export function touchPlace(state: SparkState, place: number): Played {
  if (state.phase !== "play" || !(place in state.board.places)) return { state, events: [] };
  return state.round === 2 ? lift(state, place) : setPlace(state, place, !state.closed[place]);
}

/** A thing out of the box put in the first gap that has none, or in the last one instead of what is there. */
export function chooseThing(state: SparkState, thing: number): Played {
  if (state.phase !== "play" || !(thing in state.board.things)) return { state, events: [] };
  const s = { ...stirred(state), pick: thing };
  if (state.slots.includes(thing)) return nudged(s, "there");
  const free = state.slots.indexOf(null);
  const place = free < 0 ? state.slots.length - 1 : free;
  return { state: { ...s, slots: state.slots.map((was, i) => (i === place ? thing : was)) }, events: [{ type: "lay", thing: state.board.things[thing], place }] };
}

/**
 * A button pressed. Left and right pick out a place on the board, or a thing
 * in the box; up puts a link, a thing or a switch on there, and down takes it
 * off; go throws the big switch. While a spark runs, no button does anything.
 */
export function pressSparks(state: SparkState, press: SparkPress): Played {
  if (state.phase !== "play") return { state, events: [] };
  const box = state.round === 2;
  if (press === "left" || press === "right") {
    const last = (box ? state.board.things : state.board.places).length - 1;
    const at = Math.max(0, Math.min(last, state.pick + (press === "right" ? 1 : -1)));
    return { state: { ...stirred(state), pick: at }, events: [at === state.pick ? { type: "end" } : { type: "pick", at }] };
  }
  if (press === "up") return box ? chooseThing(state, state.pick) : setPlace(state, state.pick, true);
  if (press === "down") {
    if (!box) return setPlace(state, state.pick, false);
    const filled = state.slots.map((thing, i) => (thing === null ? -1 : i));
    return lift(state, Math.max(...filled));
  }
  if (box && state.slots.includes(null)) return nudged(state, "empty");
  return { state: { ...stirred(state), phase: "run", paths: pathsOf(state), gone: 0 }, events: [{ type: "throw" }] };
}

// ---------------------------------------------------------------------------
// What is to be seen
// ---------------------------------------------------------------------------

/** Each lamp of the board, and whether it is lit: once its spark is home, until the child sets something anew. */
export function lampsNow(state: SparkState): { id: LampId; lit: boolean }[] {
  return state.board.lamps.map(({ id }) => ({ id, lit: state.paths.some((path) => path.lamp === id && path.stop === null && state.gone >= path.end) }));
}

export interface SparkSeen {
  x: number;
  y: number;
  lamp: LampId;
  /** Whether it has come home, or stopped at a gap. */
  home: boolean;
  stopped: boolean;
}

/** Where the sparks are at this moment: none before the big switch is thrown. */
export function sparksNow(state: SparkState): SparkSeen[] {
  return state.paths.map(({ lamp, points, stop, end }) => {
    const at = Math.min(state.gone, end);
    let i = 1;
    while (i < points.length - 1 && points[i].at < at) i++;
    const [a, b] = [points[i - 1], points[i]];
    const part = (at - a.at) / (b.at - a.at);
    const there = state.gone >= end;
    return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, lamp, home: there && stop === null, stopped: there && stop !== null };
  });
}

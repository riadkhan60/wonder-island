/**
 * Tile the Stage at Lantern Fair, with Nina.
 *
 * The stage needs a new floor. A handful of tiles covers it exactly, with no
 * gap and nothing over the edge: bars of two, three and four squares in the
 * first round, corner pieces and half squares in the second, where two halves
 * make a whole square. Then Nina asks how many squares the floor takes. In the
 * last round the very same tiles cover two floors that look quite different,
 * and it turns out that they take just as many.
 *
 * One tile is in Milo's paws at a time, over the floor. It is moved, turned and
 * laid, or a touch on the floor lays it there; a laid tile can always be taken
 * up again. When no tile that is left has room any more, Nina says so. After
 * two such times, or a quiet while, the next step lights up: the place where the
 * tile in hand belongs, or the one to take up again.
 */
import { createRng, pick, randInt } from "@/game/core/rng";
import { newFair, tickFair, type FairEvent, type FairState } from "./fairGame";
import { TURN_SPREAD, movedPick, numberChoices, stepDone, stirred, tried, turnDone, type QuayPress } from "./quayGame";
import { TURNS, coverWith, floorOf, hasRoom, placesFor, tileSquares, without, type Floor, type Lying, type TileKind } from "./stageShapes";

/** The buttons: the four ways, the big one, one that turns the tile in hand, and one that takes another. */
export type StagePress = QuayPress | "turn" | "next";

/** A touch on the tray is told apart from one on the floor by this: the first tile of the tray is just that, the next one more. */
export const FROM_TRAY = 100;

/**
 * A touch on the floor as one number: the square it is on, counted row by row
 * from the far left one, and behind the point which ninth of that square it is
 * in, from the left and from the far side. So 4.28 is square 4, well to the left
 * and nearly at its near side. Without anything behind the point it is the
 * middle of the square, the same as 4.55.
 */
export function touchOn(square: number, across?: number, deep?: number): number {
  if (across === undefined || deep === undefined) return square;
  const ninth = (part: number) => Math.min(9, Math.max(1, Math.floor(part * 9) + 1));
  return square + (ninth(across) * 10 + ninth(deep)) / 100;
}

/** Where in its square a touch is: 0 to 1 from the left, and from the far side. */
function fingerIn(spot: number): { across: number; deep: number } {
  const digits = Math.round((spot - Math.floor(spot)) * 100);
  const part = (ninth: number) => (ninth === 0 ? 0.5 : (ninth - 0.5) / 9);
  return { across: part(Math.floor(digits / 10)), deep: part(digits % 10) };
}

export const STAGING = {
  turns: 2,
  /** Every so many tries to lay a tile where it does not fit count as one that did not come out. */
  misfits: 2,
} as const;

interface FloorPlan {
  name: string;
  rows: readonly string[];
  tiles: readonly TileKind[];
}
const plan = (name: string, tiles: string, ...rows: string[]): FloorPlan => ({
  name,
  rows,
  tiles: [...tiles].map((sign) => ({ "4": "four", "3": "three", L: "corner", "2": "two", h: "half" })[sign] as TileKind),
});

/** The floors, round by round and turn by turn, each with the tiles that cover it. In the last round both turns take theirs from the one list. */
export const FLOORS: readonly (readonly (readonly FloorPlan[])[])[] = [
  [
    [
      plan("rug", "332", "####", "####"),
      plan("gate", "332", "####", "#..#", "#..#"),
      plan("boot", "332", "##..", "##..", "####"),
      plan("mushroom", "422", "####", ".##.", ".##."),
      plan("bridge", "3222", "#####", "##.##"),
      plan("window", "3222", "###", "###", "###"),
    ],
    [
      plan("frame", "3322", "####", "#..#", "####"),
      plan("steps", "3322", "###.", "####", ".###"),
      plan("flower", "33222", ".##.", "####", "####", ".##."),
      plan("tower", "3322", "##", "##", "##", "##", "##"),
    ],
  ],
  [
    [
      plan("arrow", "LLhh", "◢◣", "##", "##", "##"),
      plan("hat", "LLhh", ".##.", ".##.", "◢##◣"),
      plan("bowl", "L22hh", "###", "###", "◥#◤"),
      plan("house", "L22hh", "◢◣.", "###", "###", "#.."),
      plan("flag", "L22hh", "###◤", "###◣", "#..."),
      plan("kite", "L22hh", "◢##", "###", "##◤"),
    ],
    [
      plan("barn", "LL22hh", "◢##◣", "####", "####"),
      plan("cake", "LL22hh", ".◢◣.", ".##.", "####", "####"),
      plan("duck", "L222hh", ".◢#.", "###.", ".###", ".##◤"),
      plan("butterfly", "L" + "L32hh", "#◣.◢#", "##.##", "#####"),
      plan("whale", "LLLhh", "◢###", "####", "◥.##"),
    ],
  ],
  [
    [
      plan("umbrella", "LL2hh", "◢##◣", "####", ".##."),
      plan("leaf", "LL2hh", "◢##.", "####", ".##◤"),
      plan("cup", "LL2hh", "#..#", "####", "◥##◤"),
      plan("cat", "LL2hh", "◣..◢", "####", "####"),
      plan("pencil", "LL2hh", "◢◣", "##", "##", "##", "##"),
      plan("snail", "LL2hh", "◢#◣.", "###.", "####"),
      plan("moon", "LL2hh", "◢##", "##.", "##.", "◥##"),
      plan("mitten", "LL2hh", "◢#◣", "###", "###", "..#"),
    ],
  ],
];

const MIRROR: Record<string, string> = { "◤": "◥", "◥": "◤", "◢": "◣", "◣": "◢" };
const mirrored = (rows: readonly string[]): string[] => rows.map((line) => [...line].reverse().map((sign) => MIRROR[sign] ?? sign).join(""));

export interface StageState extends FairState {
  floor: Floor;
  tiles: readonly TileKind[];
  /** Where each tile lies, or null while it does not; and the laid ones in the order they were laid. */
  laid: readonly (Lying | null)[];
  order: readonly number[];
  /** How each tile is turned while it is not laid. */
  turns: readonly number[];
  /** The tile in Milo's paws, and the square of the floor its middle is over. */
  hand: number | null;
  at: { x: number; z: number };
  /** Laying, or saying how many squares there are. What is picked out is one of the three numbers. */
  step: "lay" | "count";
  choices: readonly number[];
  misfits: number;
  dealt: readonly string[];
}

export type StageEvent =
  | { type: "ask"; round: number; first: boolean; floor: string; again: boolean }
  /** Another tile taken in hand, the one in hand turned, laid, or a laid one taken up again. */
  | { type: "hold"; kind: TileKind }
  | { type: "turn"; kind: TileKind }
  | { type: "lay"; kind: TileKind; left: number }
  | { type: "lift"; kind: TileKind }
  /** It goes no further that way; there is no other tile; the tile would lie over the edge, or on another; it would fit there turned. */
  | { type: "nudge"; why: "end" | "last" | "edge" | "room" | "turn" }
  /** Tiles are left, and none of them has room anywhere. */
  | { type: "stuck" }
  | { type: "covered" }
  | { type: "question"; choices: readonly number[] }
  | { type: "other"; answer: number; right: "more" | "less" }
  | { type: "right"; squares: number; right: number; need: number }
  | FairEvent;

type Played = { state: StageState; events: StageEvent[] };

/** The quarters of the floor that nothing lies on, square by square. */
export function freeParts(state: Pick<StageState, "floor" | "laid">): readonly number[] {
  return state.laid.reduce<readonly number[]>((free, tile) => (tile ? without(state.floor, free, tile) : free), state.floor.parts);
}

/** The square of a tile that is held: the one in its middle. */
const middleOf = (kind: TileKind, turn: number) => {
  const squares = tileSquares(kind, turn);
  return squares[Math.floor(squares.length / 2)];
};

/** Where the tile in hand would lie if it were let go now. */
export function handLying(state: Pick<StageState, "tiles" | "hand" | "turns" | "at">): Lying | null {
  if (state.hand === null) return null;
  const kind = state.tiles[state.hand];
  const turn = state.turns[state.hand];
  const middle = middleOf(kind, turn);
  return { kind, turn, x: state.at.x - middle.x, z: state.at.z - middle.z };
}

function deal(state: StageState): StageState {
  const rng = createRng(state.seed + state.right * TURN_SPREAD);
  const plans = FLOORS[state.round - 1];
  const { name, rows, tiles } = pick(rng, plans[Math.min(state.right, plans.length - 1)].filter((floor) => !state.dealt.includes(floor.name)));
  const floor = floorOf(name, rng() < 0.5 ? rows : mirrored(rows));
  return {
    ...state,
    floor,
    tiles,
    laid: tiles.map(() => null),
    order: [],
    turns: tiles.map((kind) => randInt(rng, 0, TURNS[kind] - 1)),
    hand: 0,
    at: { x: Math.floor(floor.wide / 2), z: Math.floor(floor.deep / 2) },
    step: "lay",
    choices: [],
    misfits: 0,
    dealt: [...state.dealt, name],
  };
}

export function startStage(round: number, seed: number, now: number): StageState {
  const fair = newFair(round, seed, now, STAGING.turns);
  return deal({ ...fair, floor: floorOf("", [""]), tiles: [], laid: [], order: [], turns: [], hand: null, at: { x: 0, z: 0 }, step: "lay", choices: [], misfits: 0, dealt: [] });
}

/** Whether the game is waiting for the child. */
export const stageFree = (state: StageState): boolean => state.phase === "play";

export function tickStage(state: StageState, now: number): Played {
  return tickFair<StageState, StageEvent>(state, now, false, (s, first) => ({ type: "ask", round: s.round, first, floor: s.floor.name, again: s.round === 3 && !first }), deal);
}

const nudge = (state: StageState, why: "end" | "last"): Played => ({ state: stirred(state), events: [{ type: "nudge", why }] });

/** A tile that does not fit where it was tried: every other time that counts as a try that did not come out. */
function misfit(state: StageState, why: "edge" | "room" | "turn"): Played {
  const misfits = state.misfits + 1;
  const on = { ...stirred(state), misfits };
  if (misfits % STAGING.misfits !== 0) return { state: on, events: [{ type: "nudge", why }] };
  const { state: after, events } = tried(on);
  return { state: after, events: [{ type: "nudge", why }, ...events] };
}

/** Whether there is room for the tile in hand anywhere as things lie, or else for another of those that are left. Where there is for none, one that lies has to come up again. */
export function roomLeft(state: StageState): "hand" | "other" | null {
  const free = freeParts(state);
  const fits = state.tiles.map((kind, i) => state.laid[i] === null && placesFor(state.floor, free, kind).length > 0);
  return state.hand !== null && fits[state.hand] ? "hand" : fits.includes(true) ? "other" : null;
}

/** The tile in hand laid; and the next one taken up, or the squares asked for when it was the last. */
function lay(state: StageState, place: Lying): Played {
  const hand = state.hand!;
  const laid = state.laid.map((tile, i) => (i === hand ? place : tile));
  const next = [...laid.keys()].map((i) => (hand + 1 + i) % laid.length).find((i) => laid[i] === null) ?? null;
  const on: StageState = { ...stirred(state), laid, order: [...state.order, hand], hand: next };
  const events: StageEvent[] = [{ type: "lay", kind: place.kind, left: laid.filter((tile) => tile === null).length }];
  if (next === null) {
    const choices = numberChoices(createRng(state.seed + state.right * TURN_SPREAD + 43), state.floor.squares, 1);
    events.push({ type: "covered" }, { type: "question", choices });
    return { state: { ...stepDone(on), step: "count", choices }, events };
  }
  if (roomLeft(on) !== null) return { state: on, events };
  const again = tried(on);
  return { state: again.state, events: [...events, { type: "stuck" }, ...again.events] };
}

/** A laid tile taken up again. The one that was in hand waits in the tray. */
function lift(state: StageState, tile: number): Played {
  const place = state.laid[tile]!;
  const middle = middleOf(place.kind, place.turn);
  return {
    state: {
      ...stirred(state),
      laid: state.laid.map((other, i) => (i === tile ? null : other)),
      order: state.order.filter((i) => i !== tile),
      hand: tile,
      at: { x: place.x + middle.x, z: place.z + middle.z },
    },
    events: [{ type: "lift", kind: place.kind }],
  };
}

/** The laid tile that covers a square, or part of it, the last laid first. */
function tileOn(state: StageState, x: number, z: number): number | null {
  for (let i = state.order.length - 1; i >= 0; i--) if (liesOn(state.laid[state.order[i]]!, x, z)) return state.order[i];
  return null;
}

/** The laid tile that is lit to be taken up, if it covers a square. It comes up there, whatever else would fit in beside it. */
function litOn(state: StageState, x: number, z: number): number | null {
  const tile = stageHelp(state)?.tile ?? null;
  return tile !== null && liesOn(state.laid[tile]!, x, z) ? tile : null;
}

/** How many squares a tile takes up across and deep, as it is turned. */
function boxOf({ kind, turn }: Pick<Lying, "kind" | "turn">): { wide: number; deep: number } {
  const squares = tileSquares(kind, turn);
  return { wide: Math.max(...squares.map((s) => s.x)) + 1, deep: Math.max(...squares.map((s) => s.z)) + 1 };
}

/** Whether a square is among those, covered or not. */
function inBox(tile: Lying, x: number, z: number): boolean {
  const { wide, deep } = boxOf(tile);
  return x >= tile.x && x < tile.x + wide && z >= tile.z && z < tile.z + deep;
}

/** Whether a laid tile covers a square, or some of it. */
const liesOn = (tile: Lying, x: number, z: number): boolean => tileSquares(tile.kind, tile.turn).some((s) => tile.x + s.x === x && tile.z + s.z === z);

/** Whether every square of a tile is over the floor, whatever else lies there. */
const overFloor = (state: StageState, tile: Lying): boolean => hasRoom(state.floor, state.floor.parts, tile);

/** The laid tile that the button takes up where Milo stands: the one that is lit, or the one that lies where the tile in hand has no room. Where there is none, the button lays the tile in hand. */
export function takesUp(state: StageState): number | null {
  const { at, floor } = state;
  if (!stageFree(state) || state.step !== "lay" || state.hand === null) return null;
  return litOn(state, at.x, at.z) ?? (hasRoom(floor, freeParts(state), handLying(state)!) ? null : tileOn(state, at.x, at.z));
}

/** The buttons. While the squares are asked for they go along the three numbers. */
export function pressStage(state: StageState, press: StagePress): Played {
  if (!stageFree(state)) return { state, events: [] };
  if (state.step === "count") {
    if (press === "left" || press === "right") return { state: movedPick(state, press, state.choices.length), events: [] };
    return press === "go" ? answerStage(state, state.pick) : { state, events: [] };
  }
  const { hand, at, floor } = state;
  if (hand === null) return { state, events: [] };
  const kind = state.tiles[hand];
  if (press === "turn") {
    return { state: { ...stirred(state), turns: state.turns.map((turn, i) => (i === hand ? (turn + 1) % TURNS[kind] : turn)) }, events: [{ type: "turn", kind }] };
  }
  if (press === "next") {
    const next = state.laid.map((_, i) => (hand + 1 + i) % state.laid.length).find((i) => state.laid[i] === null)!;
    return next === hand ? nudge(state, "last") : { state: { ...stirred(state), hand: next }, events: [{ type: "hold", kind: state.tiles[next] }] };
  }
  if (press !== "go") {
    const to = { x: at.x + (press === "right" ? 1 : press === "left" ? -1 : 0), z: at.z + (press === "down" ? 1 : press === "up" ? -1 : 0) };
    return to.x < 0 || to.z < 0 || to.x >= floor.wide || to.z >= floor.deep ? nudge(state, "end") : { state: { ...stirred(state), at: to }, events: [] };
  }
  const taken = takesUp(state);
  if (taken !== null) return lift(state, taken);
  const place = handLying(state)!;
  return hasRoom(floor, freeParts(state), place) ? lay(state, place) : misfit(state, overFloor(state, place) ? "room" : "edge");
}

/**
 * A touch on the floor (see `touchOn`), or on a tile of the tray. The tile in
 * hand is laid with its middle as near to the finger as can be, and a tile that
 * covers the square is taken up; one that is touched in the tray comes to hand,
 * from the floor too.
 */
export function tapStage(state: StageState, spot: number): Played {
  if (!stageFree(state) || state.step !== "lay" || state.hand === null) return { state, events: [] };
  const { floor, hand } = state;
  if (spot >= FROM_TRAY) {
    const tile = spot - FROM_TRAY;
    if (!(tile in state.tiles) || tile === hand) return { state, events: [] };
    return state.laid[tile] ? lift(state, tile) : { state: { ...stirred(state), hand: tile }, events: [{ type: "hold", kind: state.tiles[tile] }] };
  }
  const square = Math.floor(spot);
  if (square < 0 || square >= floor.parts.length) return { state, events: [] };
  const at = { x: square % floor.wide, z: Math.floor(square / floor.wide) };
  const { across, deep } = fingerIn(spot);
  const taken = litOn(state, at.x, at.z);
  if (taken !== null) return lift(state, taken);
  const help = stageHelp(state);
  const kind = state.tiles[hand];
  const under = tileOn(state, at.x, at.z);
  const places = placesFor(floor, freeParts(state), kind);
  /** How far the middle of a place is from the finger. */
  const away = (place: Lying) => {
    const box = boxOf(place);
    return Math.hypot(place.x + box.wide / 2 - at.x - across, place.z + box.deep / 2 - at.z - deep);
  };
  const over = places.filter((place) => liesOn(place, at.x, at.z));
  // Where nothing lies yet, the square in the bend of a corner is as good as the corner itself. Where something does, whichever is
  // nearer to the finger is meant: the star of what lies there, or the middle of the place for the tile in hand.
  const star = Math.hypot(across - 0.5, deep - 0.5);
  const near = places.filter((place) => place.turn === state.turns[hand] && (over.includes(place) || (inBox(place, at.x, at.z) && (under === null || away(place) < star))));
  // Where the way is lit a touch anywhere on it means just that place; otherwise the tile's own middle goes as near to the finger as can be.
  const lit = near.find((place) => place.x === help?.place?.x && place.z === help.place.z && place.turn === help.place.turn);
  const best = lit ?? near.reduce<Lying | null>((first, place) => (first === null || away(place) < away(first) - 1e-6 ? place : first), null);
  if (best) {
    const middle = middleOf(kind, best.turn);
    return lay({ ...state, at: { x: best.x + middle.x, z: best.z + middle.z } }, best);
  }
  const there = { ...state, at };
  if (over.length > 0) return misfit(there, "turn");
  if (under !== null) return lift(state, under);
  return misfit(there, floor.parts[square] === 0 ? "edge" : "room");
}

/** One of the three numbers chosen. */
export function answerStage(state: StageState, choice: number): Played {
  if (!stageFree(state) || state.step !== "count" || !(choice in state.choices)) return { state, events: [] };
  const answer = state.choices[choice];
  const { squares } = state.floor;
  if (answer === squares) {
    const done = turnDone({ ...state, pick: choice });
    return { state: done, events: [{ type: "right", squares, right: done.right, need: done.need }] };
  }
  const { state: on, events } = tried({ ...state, pick: choice });
  return { state: on, events: [{ type: "other", answer, right: answer < squares ? "more" : "less" }, ...events] };
}

export interface StageHelp {
  press: StagePress;
  /** Where the tile in hand belongs. */
  place: Lying | null;
  /** The laid tile to take up again first. */
  tile: number | null;
}

/** The way from one square to another, one press at a time. */
const towards = (from: { x: number; z: number }, to: { x: number; z: number }): QuayPress | null =>
  from.x < to.x ? "right" : from.x > to.x ? "left" : from.z < to.z ? "down" : from.z > to.z ? "up" : null;

/** The next step, once help is lit. It is worked out from how things stand, so it is true whatever has been laid. */
export function stageHelp(state: StageState): StageHelp | null {
  if (!state.lit || !stageFree(state)) return null;
  if (state.step === "count") {
    const right = state.choices.indexOf(state.floor.squares);
    return { press: state.pick < right ? "right" : state.pick > right ? "left" : "go", place: null, tile: null };
  }
  const { hand, at, floor, tiles, laid, order } = state;
  if (hand === null) return null;
  const cover = (without: number | null) => {
    const on = without === null ? laid : laid.map((tile, i) => (i === without ? null : tile));
    return coverWith(floor, freeParts({ floor, laid: on }), tiles.filter((_, i) => !on[i]));
  };
  const all = cover(null);
  if (all) {
    const kind = tiles[hand];
    // Of the places where a tile like this belongs, the one that needs no turning.
    const places = all.filter((place) => place.kind === kind);
    const place = places.find((p) => p.turn === state.turns[hand]) ?? places[0];
    if (place.turn !== state.turns[hand]) return { press: "turn", place, tile: null };
    const middle = middleOf(kind, place.turn);
    return { press: towards(at, { x: place.x + middle.x, z: place.z + middle.z }) ?? "go", place, tile: null };
  }
  // Something lies where it cannot stay: the last tile without which it all comes out, or else the last of all.
  const last = [...order].reverse();
  const tile = last.find((i) => cover(i) !== null) ?? last[0];
  const lying = laid[tile]!;
  const [first] = tileSquares(lying.kind, lying.turn);
  return { press: liesOn(lying, at.x, at.z) ? "go" : towards(at, { x: lying.x + first.x, z: lying.z + first.z })!, place: null, tile };
}

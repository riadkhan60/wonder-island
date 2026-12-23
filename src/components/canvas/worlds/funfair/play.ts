/**
 * How Lantern Fair's five standing games are set out: where everything each
 * is played with is at this moment, worked out from the game alone; where Milo
 * stands meanwhile, and how he rides the coaster he has built; what the camera
 * looks at; and what a finger on the scene is meant for. Nothing here knows
 * about React.
 */
import type { ActivityGame } from "@/game/logic/activities";
import { wheelTurn, type RiderId, type WheelState } from "@/game/logic/bigWheel";
import { carAt, COASTER, coasterHelp, trackAt, type CoasterState } from "@/game/logic/coasterHills";
import { HOOPS, hoopHelp, PEGS, type HoopState } from "@/game/logic/hoopToss";
import { ballAt, golfHelp, GREEN, type GolfState, type Putt, type Spot } from "@/game/logic/lanternGolf";
import { TURNS, tileSquares, WHOLE, hasRoom, type Lying, type TileKind } from "@/game/logic/stageShapes";
import { freeParts, handLying, stageHelp, touchOn, type StageState } from "@/game/logic/stageTiles";
import { lerp, smoothstep } from "@/game/core/math";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { HOOP_STALL, supportHeight, WHEEL } from "@/game/world/funfair/layout";
import { COASTER_SITE, GOLF_SITE, STAGE_SITE } from "@/game/world/funfair/sites";
import type { Point3 } from "@/game/world/types";
import { ARMS_UP } from "../../characters/miloRide";
import { carryInCabin } from "../peaks/carry";
import { FELT, FLOOR, WHEEL_LEVER, WHEELWORK } from "./landmarks";
import { LAMP, PAINT, PEG_COLOURS } from "./palette";
import { CAR_SEAT, GATE, HILL_COLOURS, HOOP, NUMBER_RADIUS, PEG, ringsKind, SQUARE, TILE_HIGH, type PieceKind } from "./pieces";
import { boxOf, shotInto, type Look, type Room } from "./rooms";
import { CABIN, cabinAt } from "./turning";

export type FairGameId = "coasting" | "putting" | "tossing" | "wheeling" | "tiling";
export type FairGame = Extract<ActivityGame, { id: FairGameId }>;
const FAIR_GAMES: readonly string[] = ["coasting", "putting", "tossing", "wheeling", "tiling"] satisfies readonly FairGameId[];
export const isFairGame = (game: ActivityGame): game is FairGame => FAIR_GAMES.includes(game.id);

export interface Thing {
  /** Which one it is from one moment to the next, so that it can glide from where it was. */
  key: string;
  kind: PieceKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  /** Tipped down at its front, as the car is on its way down a hill. */
  tip?: number;
  /** Leaned over to its left. */
  lean?: number;
  size?: number;
  colour?: string;
  /** Where it comes from when it first shows, if not from where it stands. */
  from?: Point3;
  /** It moves by the game's own clock, and is drawn just here. */
  exact?: boolean;
  /** Lit up to help: how wide the soft light round it is, and how far over it that has its middle. */
  halo?: { size: number; up: number };
}

/** The shapes of screen that a game is laid out for: a wide one, a phone on its side, and one that is higher than it is wide. */
export type Screen = "wide" | "short" | "tall";

export interface Drawing {
  /** Whether the game is played with the arrow keys, and what they have picked out is pointed at. */
  keys: boolean;
  /** What kind of screen it is seen on; a wide one if left out. What has to be read is drawn bigger on a small one. */
  screen?: Screen;
  /** Where the cabins of the wheel are drawn, as it settles with one at the platform; just where the game has them if left out. */
  pinOf?: (cabin: number) => Point3;
}

const QUARTER = Math.PI / 2;

/** How much bigger the numbers over the hills and the faces on the wheel are on a small screen. */
const BIGGER = { number: { wide: 1, short: 1.3, tall: 2.3 }, badge: { wide: 1, short: 1.25, tall: 1.65 } } as const satisfies Record<string, Record<Screen, number>>;

// ---------------------------------------------------------------------------
// The coaster
// ---------------------------------------------------------------------------

const { pitch, step } = COASTER;
const DECK = { x: COASTER_SITE.from + 2, y: COASTER_SITE.deck, z: COASTER_SITE.z } as const;
/** Where along the deck a place of the track is: the start at 0, the hills from 1 on, and the station after the last. */
export const trackX = (at: number): number => DECK.x + at * pitch;
/** How far the rails are over what they are laid on. The car stands on them. */
const RAIL_TOP = 0.2;
/** How far a hill that is held is lifted, and out to the front of the row, clear of every other. */
const HELD = { up: 0.55, out: 1.55 } as const;

const railY = (state: CoasterState, at: number): number => DECK.y + trackAt(state.start, state.hills, at) * step;

/** How far behind the brink of the start the car waits, level on the flat top; it has caught up a little way down. */
const WAITING = { back: 0.6, until: 0.4 } as const;
const onTrack = (at: number): number => at - (WAITING.back / pitch) * (1 - smoothstep(0, WAITING.until, at));

/** How much the car is tipped at a place of the track, its nose down where that runs downhill. */
function tipAt(state: CoasterState, at: number): number {
  const reach = 0.09;
  return -Math.atan((railY(state, Math.max(0, at + reach)) - railY(state, Math.max(0, at - reach))) / (2 * reach * pitch));
}

/** Where the car is, and how much it is tipped by the track under it. */
function carOn(state: CoasterState): { x: number; y: number; z: number; tip: number } {
  const { car, played } = state;
  const at = onTrack(car ? carAt(car.ride, played - car.since) : 0);
  return { x: trackX(at), y: railY(state, Math.max(0, at)) + RAIL_TOP, z: DECK.z, tip: tipAt(state, at) };
}

function coasterThings(state: CoasterState, { keys, screen = "wide" }: Drawing): Thing[] {
  const { hills, start, round, held, pick, tries, phase } = state;
  const size = BIGGER.number[screen];
  const turn = state.dealt.length;
  const help = coasterHelp(state);
  const free = phase === "play" && !state.car;
  const things: Thing[] = [
    { key: "start", kind: `start-${start}`, x: trackX(0), y: DECK.y, z: DECK.z },
    { key: "start-number", kind: `number-${start}`, x: trackX(0) - GATE.back, y: DECK.y + start * step + GATE.start + 0.05, z: DECK.z, colour: PAINT.plum, size },
    { key: `station-${hills.length}`, kind: "station", x: trackX(hills.length + 1), y: DECK.y, z: DECK.z },
    // One that has rolled back is taken away, and another waits at the start.
    { key: `car-${turn}-${tries}`, kind: "car", ...carOn(state), yaw: QUARTER, exact: state.car !== null },
  ];
  hills.forEach((height, i) => {
    const place = i + 1;
    const lifted = held && pick === place;
    const at = { x: trackX(place), y: DECK.y + (lifted ? HELD.up : 0), z: DECK.z + (lifted ? HELD.out : 0) };
    // Hills that change places are all of different heights; in the last round they stay where they are.
    const key = round === 3 ? `${turn}-${i}` : `${turn}-of-${height}`;
    things.push(
      { key: `hill-${key}`, kind: `hill-${height}`, ...at },
      { key: `number-${key}`, kind: `number-${height}`, x: at.x, y: at.y + height * step + GATE.high + 0.05, z: at.z, colour: HILL_COLOURS[height - 1], size },
    );
  });
  // A golden line goes round the hill that is to be picked up, and shows where the one he holds belongs.
  if (help?.do === "lift" || help?.do === "carry") {
    const [height, place] = help.do === "lift" ? [hills[help.at - 1], help.at] : [hills[pick - 1], help.to];
    things.push({ key: `outline-${place}`, kind: `outline-${height}`, x: trackX(place), y: DECK.y, z: DECK.z, halo: { size: 7.5, up: (height * step) / 2 } });
  }
  if (keys && free && round < 3) {
    const top = pick === 0 ? { x: trackX(0) - WAITING.back + 0.3, y: DECK.y + start * step + 1.7, z: DECK.z } : { x: trackX(pick), y: DECK.y + hills[pick - 1] * step + GATE.high + NUMBER_RADIUS * 2 * size + 0.3 + (held ? HELD.up : 0), z: DECK.z + (held ? HELD.out : 0) };
    things.push({ key: "pointer", kind: "pointer", ...top, size: 1.3 });
  }
  return things;
}

/** How long Milo takes to hop into the car. */
const HOP_IN = 1.1;

/**
 * Milo in the car, once the coaster is built and everybody cheers: he hops in
 * at the start, rides along over every hill, and stays sitting there when it
 * has come into the station. Null while he only stands by.
 */
export function aboard(state: CoasterState): (Point3 & { yaw: number; pitch: number; pose: "stand" | "sit"; speed: number }) | null {
  const { car, played, riding, phase } = state;
  if (!car || phase === "play" || phase === "rest") return null;
  const after = played - car.since;
  if (!riding && after < car.ride.total) return null;
  const { x, y, z, tip } = carOn(state);
  // His seat, up from the rails and a little back along the track, however that is tipped.
  const seat = { x: x - Math.cos(tip) * CAR_SEAT.back + Math.sin(-tip) * -CAR_SEAT.up, y: y - Math.sin(-tip) * CAR_SEAT.back + Math.cos(tip) * CAR_SEAT.up, z };
  const speed = after >= car.ride.total ? 0 : (carAt(car.ride, after + 0.1) - carAt(car.ride, after)) * pitch * 10;
  const hop = Math.min(1, after / HOP_IN);
  if (hop >= 1) return { ...seat, yaw: QUARTER, pitch: tip, pose: "sit", speed };
  const from = STAND.coasting;
  const on = smoothstep(0, 1, hop);
  return { x: from.x + (seat.x - from.x) * on, y: from.y + (seat.y - from.y) * smoothstep(0, 0.8, hop) + Math.sin(hop * Math.PI) * 0.7, z: from.z + (seat.z - from.z) * on, yaw: QUARTER, pitch: 0, pose: "stand", speed: 0 };
}

/** The camera beside the coaster while Milo rides it: level, always looking due north, and following him gently up and down. */
export function rideShot(milo: Point3, aspect: number, out: ShotRuntime): ShotRuntime {
  const high = DECK.y + 2 + (milo.y - DECK.y) * 0.6;
  out.x = out.lookX = milo.x + (aspect < 1 ? 0.6 : 1.6);
  out.y = high + 1.1;
  out.z = milo.z + (aspect < 1 ? 14 : 11.5);
  out.lookY = high - 0.5;
  out.lookZ = milo.z;
  return out;
}

// ---------------------------------------------------------------------------
// The lantern golf
// ---------------------------------------------------------------------------

const FELT_Y = supportHeight(GOLF_SITE.x, GOLF_SITE.z) + FELT;
const onGreen = (spot: Spot, up = 0): Point3 => ({ x: GOLF_SITE.x + spot.x, y: FELT_Y + up, z: GOLF_SITE.z + spot.z });
/** Where the lamps stand: on the middle of the wall, which is this far from the middle of the green, and this high. */
const ON_WALL = { out: GREEN.half + 0.14, up: 0.24 - FELT } as const;
/** How the chute is turned when it looks to each of the four sides, in the order the game has them: far, right, near and left. */
const SIDE_YAW = [Math.PI, QUARTER, 0, -QUARTER] as const;
/** How far apart the dots are that show the way a ball took, how far the first is from where it lay, and how near to the mill there are none. */
const DOTS = { apart: 0.5, first: 0.55, mill: 0.3 } as const;

/** Where a ball is after so many metres of its way. */
function alongPutt({ corners }: Putt, on: number): Spot {
  let i = 1;
  while (i < corners.length - 1 && corners[i].on < on) i++;
  const [a, b] = [corners[i - 1], corners[i]];
  const share = b.on === a.on ? 1 : Math.min(1, (on - a.on) / (b.on - a.on));
  return { x: a.x + (b.x - a.x) * share, z: a.z + (b.z - a.z) * share };
}

const clearOfMill = (spot: Spot): boolean => Math.hypot(spot.x, spot.z) > GREEN.mill + DOTS.mill;

/** How far the mill has turned the chute at a moment of a putt, in quarters. */
function millTurn(putt: GolfState["putt"], played: number): number {
  const into = putt?.marks.find((mark) => mark.type === "mill")?.at;
  const out = putt?.marks.find((mark) => mark.type === "out")?.at;
  if (!putt || into === undefined || out === undefined) return 0;
  return smoothstep(into + 0.1, out - 0.1, played - putt.since);
}

function golfThings(state: GolfState): Thing[] {
  const { ball, hole, lamps, aim, round, spin, putt, trail, played } = state;
  const turn = state.dealt.length;
  const help = golfHelp(state);
  const things: Thing[] = [{ key: `hole-${turn}`, kind: "hole", ...onGreen(hole) }];
  const at = putt ? ballAt(putt, played - putt.since) : { ...ball, on: 0, inside: false };
  if (!at.inside) {
    // It drops in at the end, over the rim.
    const down = putt?.result.type === "in" ? smoothstep(putt.total - 0.12, putt.total + 0.25, played - putt.since) : 0;
    things.push({ key: `ball-${turn}`, kind: "ball", ...onGreen(at, -0.36 * down), exact: putt !== null });
  }
  // The lamp he aims at is the bright one, unless help shows him another: then that one alone is golden.
  const meant = help?.lamp ?? null;
  lamps.forEach((lamp, i) => {
    const side = Math.abs(lamp.x) > Math.abs(lamp.z);
    const at = onGreen(side ? { x: Math.sign(lamp.x) * ON_WALL.out, z: lamp.z } : { x: lamp.x, z: Math.sign(lamp.z) * ON_WALL.out }, ON_WALL.up);
    const colour = i === meant ? LAMP.gold[1] : i === aim && meant === null ? LAMP.gold[0] : "#b79be6";
    things.push({ key: `lamp-${turn}-${i}`, kind: "lamp", ...at, size: i === aim || i === meant ? 1.55 : 1.1, colour });
    if (i === meant) things.push({ key: `lit-lamp-${turn}-${i}`, kind: "lit-lamp", ...at, halo: { size: 2.6, up: 0.4 } });
  });
  if (round === 3) {
    const turned = millTurn(putt, played);
    // From above, the way a clock goes is towards smaller angles.
    things.push({ key: "chute", kind: "chute", ...onGreen({ x: 0, z: 0 }), yaw: SIDE_YAW[aim] - spin * turned * QUARTER, exact: turned > 0 });
    things.push({ key: "spin", kind: spin === 1 ? "spin-right" : "spin-left", ...onGreen({ x: 0, z: 0 }) });
  } else if (!putt) {
    const to = lamps[aim];
    things.push({ key: `aim-${turn}`, kind: "aim", ...onGreen(ball), yaw: Math.atan2(to.x - ball.x, to.z - ball.z) });
  }
  if (round === 1) things.push({ key: `rings-${turn}`, kind: ringsKind(ball.x), ...onGreen({ x: 0, z: 0 }, 0.012) });
  if (round === 3) things.push({ key: "rings", kind: "rings-mill", ...onGreen({ x: 0, z: 0 }, 0.012) });

  // The way of the ball that rolls, as far as it has come, or else of the last one; in the last round also the way into the mill.
  const way = putt ?? trail;
  if (way) {
    const end = putt ? at.on - 0.35 : ballAt(way, way.total).on;
    let k = 0;
    for (let on: number = DOTS.first; on <= end; on += DOTS.apart, k++) {
      const spot = alongPutt(way, on);
      if (clearOfMill(spot)) things.push({ key: `dot-${turn}-${k}`, kind: "dot", ...onGreen(spot), colour: "#fff6d8" });
    }
  }
  if (round === 3 && !putt) {
    let k = 0;
    for (let z = ball.z - DOTS.first; z > GREEN.mill + DOTS.mill; z -= 0.42) things.push({ key: `in-${k++}`, kind: "dot", ...onGreen({ x: ball.x, z }), colour: PAINT.sun, size: 1.25 });
  }
  return things;
}

// ---------------------------------------------------------------------------
// The hoop toss
// ---------------------------------------------------------------------------

const inTent = (x: number, y: number, z: number): Point3 => ({ x: HOOP_STALL.x + x, y: HOOP_STALL.y + y, z: HOOP_STALL.z + z });
/** Where a hoop leaves Milo's paws, counted from where he stands; how far over its peg it flies, and from when on it only drops. */
const TOSS = { from: { x: -0.15, y: 1.25, z: -0.35 }, over: 0.2, down: 0.68 } as const;

/** Where a hoop lies on a peg, with so many under it. */
const onPeg = (peg: number, under: number): Point3 => inTent(PEG.at[peg], PEG.high + 0.045 + under * HOOP.thick, PEG.z);

function hoopThings(state: HoopState, { keys, screen = "wide" }: Drawing): Thing[] {
  const { over, flying, pick, phase, played } = state;
  const turn = state.dealt.length;
  const piles = PEGS.map(() => 0);
  const things = over.map((value, i): Thing => {
    const peg = PEGS.findIndex((p) => p === value);
    return { key: `hoop-${turn}-${i}`, kind: "hoop", ...onPeg(peg, piles[peg]++), colour: PEG_COLOURS[peg] };
  });
  if (flying) {
    const peg = PEGS.findIndex((p) => p === flying.peg);
    const share = Math.min(1, (played - flying.since) / HOOPS.flight);
    const land = onPeg(peg, piles[peg]);
    const milo = standAt("tossing", screen);
    const from = { x: milo.x + TOSS.from.x, y: HOOP_STALL.y + TOSS.from.y, z: milo.z + TOSS.from.z };
    const top = HOOP_STALL.y + PEG.high + PEG.tall + TOSS.over;
    // Over to the peg first, rising all the way; then straight down it.
    const on = Math.min(1, share / TOSS.down);
    const fall = Math.max(0, (share - TOSS.down) / (1 - TOSS.down));
    const up = Math.sin(on * QUARTER);
    things.push({
      key: `hoop-${turn}-${over.length}`,
      kind: "hoop",
      x: from.x + (land.x - from.x) * on,
      y: fall > 0 ? top + (land.y - top) * fall * fall : from.y + (top - from.y) * up,
      z: from.z + (land.z - from.z) * on,
      tip: Math.sin(on * Math.PI) * 0.3,
      colour: PEG_COLOURS[peg],
      exact: true,
    });
  }
  const help = hoopHelp(state);
  if (help?.do === "throw") {
    const peg = PEGS.findIndex((p) => p === help.peg);
    things.push({ key: "lit-peg", kind: "frame", ...inTent(PEG.at[peg], PEG.high - 0.5, PEG.z + 0.5), size: 0.34, halo: { size: 3, up: 0.9 } });
  }
  if (keys && phase === "play") things.push({ key: "pointer", kind: "pointer", ...inTent(PEG.at[pick], PEG.high + PEG.tall + 0.24, PEG.z), size: 0.62 });
  return things;
}

// ---------------------------------------------------------------------------
// The big wheel
// ---------------------------------------------------------------------------

/** The badge over each cabin is before the rim; and the ring round the place that is asked about has its middle a little under the pin, round the cabin and its badge. */
const BADGE_OUT = 1.05;
const FRAME = { down: 0.42, out: 1.12 } as const;
/** How far the lever is tipped while the wheel turns. */
const LEVER = { up: 0.58, tipped: 0.6 } as const;
/** Where Wallace stands, by his lever. */
const WALLACE = { x: WHEEL.x + WHEEL_LEVER.x + 1.05, z: WHEEL.z + WHEEL_LEVER.z + 0.3, yaw: -QUARTER + 0.45 } as const;

const drawnAt = (state: WheelState, { pinOf }: Drawing) => pinOf ?? ((cabin: number) => cabinAt(cabin, wheelTurn(state)));

export interface Rider extends Point3 {
  who: RiderId | "wallace";
  place: "ball" | "cabin";
  yaw: number;
}

/** Where the friends are in the wheel's game: four of them each in a cabin, and Wallace at the lever. */
export function wheelRiders(state: WheelState, drawing: Drawing = { keys: false }): Rider[] {
  const pinOf = drawnAt(state, drawing);
  return [
    ...state.cabins.map((who, i): Rider => {
      const pin = pinOf(i);
      return { who, place: "cabin", x: pin.x, y: pin.y + CABIN.floor, z: pin.z, yaw: 0 };
    }),
    { who: "wallace", place: "ball", x: WALLACE.x, y: supportHeight(WALLACE.x, WALLACE.z), z: WALLACE.z, yaw: WALLACE.yaw },
  ];
}

function wheelThings(state: WheelState, drawing: Drawing): Thing[] {
  const size = BIGGER.badge[drawing.screen ?? "wide"];
  const { ask, turning, cabins, played } = state;
  const pinOf = drawnAt(state, drawing);
  const things = cabins.map((who, i): Thing => {
    const { x, y, z } = pinOf(i);
    return { key: `badge-${who}`, kind: `badge-${who}`, x, y, z: z + BADGE_OUT, exact: true, size };
  });
  const top = ask.kind === "tell" && ask.spot === "top";
  things.push({ key: `frame-${top}`, kind: "frame", x: WHEEL.x, y: WHEEL.y + WHEELWORK.hub + (top ? 1 : -1) * WHEELWORK.reach - FRAME.down, z: WHEEL.z + FRAME.out });
  const way = turning ? (turning.stage === "look" ? 0 : turning.stage === "back" ? -turning.turn.way : turning.turn.way) : 0;
  const pull = turning ? smoothstep(0, 0.35, played - turning.since) : 0;
  things.push({ key: "lever", kind: "lever", x: WHEEL.x + WHEEL_LEVER.x, y: WHEEL.y + LEVER.up, z: WHEEL.z + WHEEL_LEVER.z, lean: way === 0 ? 0 : -way * LEVER.tipped * pull });
  // The turn that is spoken of, drawn round the hub from the top on: a band for every quarter, and a head on the last.
  if (ask.kind === "tell" && !turning) {
    const { quarters, way: round } = ask.turn;
    const hub = { x: WHEEL.x, y: WHEEL.y + WHEELWORK.hub, z: WHEEL.z + WHEELWORK.gauge + 0.35 };
    const turn = state.dealt.length;
    // Leaning to the left is turning the other way from a clock. A band goes from its own lean on to the right; the other way round it starts a quarter further back.
    for (let k = 0; k < quarters; k++) things.push({ key: `quarter-${turn}-${k}`, kind: "quarter", ...hub, lean: round === 1 ? -k * QUARTER : (k + 1) * QUARTER });
    things.push({ key: `tip-${turn}`, kind: "tip", ...hub, lean: -quarters * QUARTER + 0.1, yaw: round === 1 ? 0 : Math.PI });
  }
  return things;
}

// ---------------------------------------------------------------------------
// The stage
// ---------------------------------------------------------------------------

const BOARDS_Y = supportHeight(STAGE_SITE.x, STAGE_SITE.z) + FLOOR + 0.004;
/** How far a tile in Milo's paws floats over the floor. */
const FLOAT = 0.6;

/** A place on the floor, by how many squares it is from the far left corner. */
const onFloor = ({ wide, deep }: { wide: number; deep: number }, x: number, z: number, up = 0): Point3 => ({ x: STAGE_SITE.x + (x - wide / 2) * SQUARE, y: BOARDS_Y + up, z: STAGE_SITE.z + (z - deep / 2) * SQUARE });

/** Where the middle of a tile is, and how it is turned. */
function lyingAt(floor: StageState["floor"], { kind, turn, x, z }: Lying, up = 0): Point3 & { yaw: number } {
  const squares = tileSquares(kind, turn);
  const [wide, deep] = [Math.max(...squares.map((s) => s.x)) + 1, Math.max(...squares.map((s) => s.z)) + 1];
  return { ...onFloor(floor, x + wide / 2, z + deep / 2, up), yaw: -turn * QUARTER };
}

/** Which way each half of a square is turned, by the quarters of it that are there. */
const HALF_TURN = new Map(Array.from({ length: TURNS.half }, (_, turn) => [tileSquares("half", turn)[0].part, turn] as const));

function stageThings(state: StageState): Thing[] {
  const { floor, tiles, laid, hand } = state;
  const turn = state.dealt.length;
  const things: Thing[] = [];
  floor.parts.forEach((part, i) => {
    if (part === 0) return;
    things.push({ key: `square-${turn}-${i}`, kind: part === WHOLE ? "square" : "half-square", ...onFloor(floor, (i % floor.wide) + 0.5, Math.floor(i / floor.wide) + 0.5), yaw: -(HALF_TURN.get(part) ?? 0) * QUARTER });
  });
  const tile = (i: number, lying: Lying, up: number): Thing => ({ key: `tile-${turn}-${i}`, kind: `tile-${lying.kind}`, ...lyingAt(floor, lying, up) });
  laid.forEach((lying, i) => {
    if (lying) things.push(tile(i, lying, 0.022));
  });
  const over = state.step === "lay" ? handLying(state) : null;
  const help = stageHelp(state);
  const lit = help?.place ?? (help && help.tile !== null ? laid[help.tile] : null);
  if (over && hand !== null) {
    const fits = hasRoom(floor, freeParts(state), over);
    const edge = (which: string, up: number): Thing => ({ key: `edge-${which}-${turn}-${hand}`, kind: `edge-${over.kind}`, ...lyingAt(floor, over, up) });
    things.push(tile(hand, over, FLOAT), edge("up", FLOAT + 0.02));
    // Where it would come to lie, as long as it fits there.
    if (fits) things.push({ key: `pad-${turn}-${hand}`, kind: `pad-${over.kind}`, ...lyingAt(floor, over, 0.004), colour: PALE[tiles[hand]] });
    // A line shows where it is over the floor, on top of the tiles if some are in its way. Where the way is lit the light is that line.
    if (!(lit && lit.kind === over.kind && lit.turn === over.turn && lit.x === over.x && lit.z === over.z)) things.push(edge("down", fits ? 0.012 : TILE_HIGH + 0.03));
  }
  if (lit) things.push({ key: `rim-${turn}-${lit.kind}-${lit.x}-${lit.z}-${lit.turn}`, kind: `rim-${lit.kind}`, ...lyingAt(floor, lit, help?.place ? 0.01 : 0.13), halo: { size: 4.2, up: 0.1 } });
  return things;
}

/** A pale tint of a tile's colour, for the place under it. */
const PALE: Readonly<Record<TileKind, string>> = { two: "#8fdfe0", three: "#ffe9a6", four: "#ffb3c8", corner: "#cdb0f7", half: "#ffcf9c" };

// ---------------------------------------------------------------------------
// All of them
// ---------------------------------------------------------------------------

/** Everything the game that is on is played with, where it belongs just now. */
export function fairThings(game: FairGame, drawing: Drawing): Thing[] {
  switch (game.id) {
    case "coasting":
      return coasterThings(game.state, drawing);
    case "putting":
      return golfThings(game.state);
    case "tossing":
      return hoopThings(game.state, drawing);
    case "wheeling":
      return wheelThings(game.state, drawing);
    case "tiling":
      return stageThings(game.state);
  }
}

const standing = (x: number, z: number, yaw: number, y = supportHeight(x, z)) => ({ x, y, z, yaw });

/** Where Milo stands while a game is played, beside what it is played with and looking at it. */
const STAND: Readonly<Record<FairGameId, Point3 & { yaw: number }>> = {
  coasting: standing(DECK.x - 2.75, DECK.z, QUARTER - 0.35, DECK.y),
  putting: standing(GOLF_SITE.x + 6.5, GOLF_SITE.z + 2.6, -QUARTER - 0.25),
  tossing: standing(HOOP_STALL.x + 1.05, HOOP_STALL.z + 4.4, Math.PI + 0.24),
  wheeling: standing(WHEEL.x + 2.5, WHEEL.z + 5.3, Math.PI + 0.3),
  tiling: standing(STAGE_SITE.x + 4.6, STAGE_SITE.z + 1.3, -QUARTER - 0.3),
};
/** On a tall screen the pegs and the floor of the stage fill the picture from side to side. There he stands further round the tent, so that his ears hide none of the numbers, and before the stage instead of beside it. */
const STAND_TALL: Partial<typeof STAND> = {
  tossing: standing(HOOP_STALL.x + 2.25, HOOP_STALL.z + 4.4, Math.PI + 0.46),
  tiling: standing(STAGE_SITE.x + 2.7, STAGE_SITE.z + 4.4, Math.PI + 0.54),
};
export const standAt = (id: FairGameId, screen: Screen): Point3 & { yaw: number } => (screen === "tall" && STAND_TALL[id]) || STAND[id];

/** Where he holds on to the sides of the car, for each paw; and how steeply it has to run downhill for his arms to go up. */
const HOLDS = [
  [-0.36, 0.26, 0.34],
  [0.36, 0.26, 0.34],
] as const;
const WHEE = { from: 0.16, all: 0.42 } as const;
/** How far up his arms are, from 0 to 1: as steep as it is from a moment ago to a moment from now, so that they rise and sink softly. */
function armsUp(state: CoasterState): number {
  const { car, played } = state;
  if (!car) return 0;
  let sum = 0;
  for (let k = -3; k <= 3; k++) sum += smoothstep(WHEE.from, WHEE.all, tipAt(state, onTrack(carAt(car.ride, Math.max(0, played - car.since + k * 0.11)))));
  return sum / 7;
}

/** Milo at a game, for his controller: standing by it, or riding along in the car of the coaster he has built. */
export function carryAtFair(game: FairGame, out: CarryRuntime, screen: Screen = "wide"): CarryRuntime {
  const ride = game.id === "coasting" ? aboard(game.state) : null;
  const { x, y, z, yaw } = ride ?? standAt(game.id, screen);
  carryInCabin({ x, y, z, facing: yaw }, out);
  if (game.id !== "coasting" || ride?.pose !== "sit") return out;
  out.pose = "sit";
  out.pitch = ride.pitch;
  out.speed = ride.speed;
  const up = armsUp(game.state);
  HOLDS.forEach((hold, i) => hold.forEach((value, axis) => (out.grips[i][axis] = lerp(value, ARMS_UP[i][axis], up))));
  return out;
}

// ---------------------------------------------------------------------------
// The camera
// ---------------------------------------------------------------------------

/** The most steps the start may have in a round, for a view that need not move as it is raised. */
const startIn = (state: CoasterState): number => (state.round === 3 ? COASTER.highest : state.start);

/** What has to be seen of a game on a kind of screen: the corners of all it is played with, whatever its turn brings. */
export function sightOf(game: FairGame, screen: Screen): Point3[] {
  const number = NUMBER_RADIUS * 2 * BIGGER.number[screen];
  switch (game.id) {
    case "coasting": {
      const { state } = game;
      const [west, east] = [standAt("coasting", screen).x - 0.4, trackX(state.hills.length + 1) + 2.1];
      const high = DECK.y + startIn(state) * step;
      return [
        ...boxOf({ west, east, low: DECK.y - 0.3, high: DECK.y + 2.8, north: DECK.z, south: DECK.z + 0.6 }),
        ...boxOf({ west: trackX(0) - 2, east: trackX(0) + 1, low: DECK.y, high: high + GATE.start + number + 0.1, north: DECK.z, south: DECK.z }),
        ...boxOf({ west: trackX(1) - 1, east: trackX(state.hills.length) + 1, low: DECK.y, high: DECK.y + COASTER.tallest * step + GATE.high + number + 0.2, north: DECK.z, south: DECK.z }),
      ];
    }
    case "putting":
      return boxOf({ west: GOLF_SITE.x - 5.7, east: GOLF_SITE.x + 5.7, low: FELT_Y, high: FELT_Y + 0.6, north: GOLF_SITE.z - 5.8, south: GOLF_SITE.z + 5.6 });
    case "tossing": {
      const milo = standAt("tossing", screen);
      return [
        ...boxOf({ west: HOOP_STALL.x - 2.75, east: HOOP_STALL.x + 2.75, low: HOOP_STALL.y + 0.1, high: HOOP_STALL.y + PEG.high + PEG.tall + 0.25, north: HOOP_STALL.z + PEG.z, south: HOOP_STALL.z + 0.4 }),
        // On a wide screen he is in the picture anyway.
        ...(screen === "tall" ? boxOf({ west: milo.x, east: milo.x + 0.3, low: milo.y + 1, high: milo.y + 1.5, north: milo.z, south: milo.z }) : []),
      ];
    }
    case "wheeling":
      return [
        ...boxOf({ west: WHEEL.x - WHEELWORK.reach - 1, east: WHEEL.x + WHEELWORK.reach + 1, low: WHEEL.y - 0.1, high: WHEEL.y + WHEELWORK.hub + WHEELWORK.reach + 1.05, north: WHEEL.z, south: WHEEL.z + 1.2 }),
        ...boxOf({ west: WHEEL.x + 2, east: WALLACE.x + 0.6, low: WHEEL.y, high: WHEEL.y + 1.6, north: WALLACE.z, south: WALLACE.z + 0.4 }),
      ];
    case "tiling": {
      const out = SQUARE * 2.5 + 0.35;
      return boxOf({ west: STAGE_SITE.x - out, east: STAGE_SITE.x + out, low: BOARDS_Y, high: BOARDS_Y + FLOAT + 0.1, north: STAGE_SITE.z - out, south: STAGE_SITE.z + out });
    }
  }
}

/** A screen this low or lower, in pixels, is a phone on its side. */
const SHORT = 496;
export const screenOf = (width: number, height: number): Screen => (width < height ? "tall" : height > SHORT ? "wide" : "short");

/** The part of the screen each game is shown in: beside the column of cards and buttons where the screen is wide, between them where it is tall; the coaster, long as it is, right across under the card, and on a phone held sideways as far as the big button in the corner. */
const BESIDE: Record<Screen, Room> = { wide: { left: -0.26, right: 0.86, bottom: -0.95, top: 0.95 }, short: { left: -0.28, right: 0.76, bottom: -0.95, top: 0.95 }, tall: { left: -0.96, right: 0.96, bottom: -0.5, top: 0.3 } };
const ACROSS: Record<Screen, Room> = { wide: { left: -0.96, right: 0.96, bottom: -0.62, top: 0.27 }, short: { left: -0.97, right: 0.8, bottom: -0.52, top: 0.5 }, tall: { left: -0.97, right: 0.97, bottom: -0.5, top: 0.3 } };

/** How far down the camera looks at each game, and how near it may come. */
const LOOK: Record<FairGameId, { pitch: number; nearest: number }> = {
  coasting: { pitch: 0.16, nearest: 8 },
  // So far down that the mill hides no hole behind it.
  putting: { pitch: 1.25, nearest: 6 },
  // So far off that the roof of the tent does not melt away in front of the lens.
  tossing: { pitch: 0.12, nearest: 8.5 },
  // From over the lake, through the gap in the lanterns.
  wheeling: { pitch: 0.08, nearest: 9 },
  tiling: { pitch: 1, nearest: 5 },
};

/** What lies over and under a game on a phone held upright, in pixels: Leave, the plate, the friend's card and two lines of what is said; and the buttons, in two rows, or the one row of the big wheel's. */
const LAID_OVER = 236;
const BUTTONS = { two: 144, one: 88 } as const;

/** The look of a game on a screen, which is so many pixels high. */
export function lookOf(id: FairGameId, screen: Screen, height: number): Look {
  const { pitch: down, nearest } = LOOK[id];
  const share = (id === "coasting" ? ACROSS : BESIDE)[screen];
  // The wheel is as high as it is wide, and its buttons are a single row.
  const lowest = id === "wheeling" && screen === "tall" ? -0.72 : share.bottom;
  const under = id === "wheeling" ? BUTTONS.one : BUTTONS.two;
  // A low phone gives the game what the cards and the buttons leave: they are no smaller there.
  const room = screen === "tall" ? { ...share, top: Math.min(share.top, 1 - (2 * LAID_OVER) / height), bottom: Math.max(lowest, (2 * under) / height - 1) } : share;
  // On a tall screen the coaster is seen from so far off that the camera has to look over the trees.
  if (id === "coasting" && screen === "tall") return { pitch: 0.42, nearest, room };
  // Milo is in the sight at the tent there, and stands nearer than anything of it.
  if (id === "tossing" && screen === "tall") return { pitch: 0.1, nearest: 4.3, room };
  return { pitch: down, nearest, room };
}

/** The camera at a game, on a screen of this size. */
export function fairShot(game: FairGame, width: number, height: number, out: ShotRuntime): ShotRuntime {
  const screen = screenOf(width, height);
  return shotInto(sightOf(game, screen), lookOf(game.id, screen, height), width / height, out);
}

// ---------------------------------------------------------------------------
// What a finger is meant for
// ---------------------------------------------------------------------------

type StateOf<Id extends FairGameId> = Extract<FairGame, { id: Id }>["state"];

/** The place of a game that a finger on the scene is meant for, or -1 for none. */
export const TAPS: { readonly [Id in FairGameId]: (state: StateOf<Id>, at: Point3) => number } = {
  coasting(state, { x }) {
    const place = Math.round((x - DECK.x) / pitch);
    return place >= 0 && place <= state.hills.length && x > DECK.x - 3 ? place : -1;
  },
  putting(state, { x, z }) {
    const [dx, dz] = [x - GOLF_SITE.x, z - GOLF_SITE.z];
    if (Math.max(Math.abs(dx), Math.abs(dz)) > GREEN.half + 1.6) return -1;
    if (state.round === 3) return Math.hypot(dx, dz) < 0.3 ? -1 : Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0;
    const away = state.lamps.map((lamp) => Math.hypot(lamp.x - dx, lamp.z - dz));
    return away.indexOf(Math.min(...away));
  },
  tossing(_, { x }) {
    const away = PEG.at.map((peg) => Math.abs(HOOP_STALL.x + peg - x));
    const near = Math.min(...away);
    return near < 0.85 ? away.indexOf(near) : -1;
  },
  wheeling(state, { x, y }) {
    if (state.ask.kind !== "tell") return -1;
    const cabin = state.cabins.findIndex((_, i) => {
      const pin = cabinAt(i, wheelTurn(state));
      return Math.hypot(pin.x - x, pin.y - 0.4 - y) < 1.9;
    });
    return cabin < 0 ? -1 : state.riders.indexOf(state.cabins[cabin]);
  },
  tiling({ floor, step: doing }, { x, z }) {
    if (doing !== "lay") return -1;
    const [across, deep] = [(x - STAGE_SITE.x) / SQUARE + floor.wide / 2, (z - STAGE_SITE.z) / SQUARE + floor.deep / 2];
    const [col, row] = [Math.floor(across), Math.floor(deep)];
    if (col < 0 || col >= floor.wide || row < 0 || row >= floor.deep) return -1;
    return touchOn(row * floor.wide + col, across - col, deep - row);
  },
};

/** Where a finger lands at each game: a flat board, standing up and facing the camera or lying down, that nobody sees. */
export const BOARDS: Readonly<Record<FairGameId, Point3 & { wide: number; high: number; lying: boolean }>> = {
  coasting: { x: trackX(2.5), y: DECK.y + 3.2, z: DECK.z + 0.5, wide: 44, high: 11, lying: false },
  putting: { ...onGreen({ x: 0, z: 0 }, 0.2), wide: 14, high: 14, lying: true },
  tossing: { ...inTent(0, 1.6, PEG.z + 0.2), wide: 7.4, high: 4, lying: false },
  wheeling: { x: WHEEL.x, y: WHEEL.y + WHEELWORK.hub, z: WHEEL.z + 1, wide: 18, high: 18, lying: false },
  tiling: { x: STAGE_SITE.x, y: BOARDS_Y + 0.15, z: STAGE_SITE.z, wide: 9, high: 9, lying: true },
};

// ---------------------------------------------------------------------------
// While nobody plays
// ---------------------------------------------------------------------------

/** What stands on the coaster's deck and on the green for everybody to see while no game is played there. */
export function restingThings(id: "coasting" | "putting"): Thing[] {
  if (id === "putting") {
    const lamps = Array.from({ length: GREEN.lamps }, (_, i): Thing => ({ key: `lamp-${i}`, kind: "lamp", ...onGreen({ x: (i - (GREEN.lamps - 1) / 2) * 1.5, z: -ON_WALL.out }, ON_WALL.up), size: 1.1, colour: i % 2 ? LAMP.lilac[0] : LAMP.gold[0] }));
    return [{ key: "hole", kind: "hole", ...onGreen({ x: 3, z: -2.6 }) }, ...lamps];
  }
  const [start, hills] = [8, [7, 5, 4, 2, 1]] as const;
  return [
    { key: "start", kind: `start-${start}`, x: trackX(0), y: DECK.y, z: DECK.z },
    ...hills.map((height, i): Thing => ({ key: `hill-${i}`, kind: `hill-${height}`, x: trackX(i + 1), y: DECK.y, z: DECK.z })),
    { key: "station", kind: "station", x: trackX(hills.length + 1), y: DECK.y, z: DECK.z },
    { key: "car", kind: "car", x: trackX(0) - WAITING.back, y: DECK.y + start * step + RAIL_TOP, z: DECK.z, yaw: QUARTER },
  ];
}

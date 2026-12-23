/**
 * Lantern Golf at Lantern Fair, with Kiri.
 *
 * A glowing ball is rolled to a hole on a square green with a little windmill
 * in the middle and low walls round it. In the first round it goes straight:
 * Milo turns the arrow from lamp to lamp along the far edge, counts the rings
 * painted round the ball and pushes just as hard. In the second the mill is in
 * the way, and the ball goes off a wall: it leaves it as steeply as it came, so
 * the lamp to roll it at is found by thinking of the way back. In the last the
 * ball goes into the mill, which makes a quarter turn before it comes out by its
 * chute: the chute has to be set a quarter turn too early.
 *
 * A ball that does not go in is brought back, its way stays to be seen, and
 * Kiri says how far it was out, or which way. After two such balls, or a quiet
 * while, the next step lights up.
 */
import { createRng, pick, randInt, type Rng } from "@/game/core/rng";
import { newFair, tickFair, type FairEvent, type FairState } from "./fairGame";
import { TURN_SPREAD, stirred, tried, turnDone, type QuayPress } from "./quayGame";

/** A place on the green, in metres from the middle of the mill: x to the right, z towards Milo. */
export interface Spot {
  x: number;
  z: number;
}

export const GREEN = {
  /** From the middle to a wall. */
  half: 5.25,
  ball: 0.2,
  mill: 1.1,
  /** From ring to ring: one step of push rolls the ball so far. */
  step: 1.1,
  /** The lamps along an edge. */
  lamps: 7,
  /** A ball that comes this near to the middle of the hole falls in, when it would not have rolled further on than this. */
  catch: 0.4,
  slow: 0.6,
} as const;

export const GOLF = {
  turns: 3,
  /** The most rings there are to a push, by round; in the second the ball rolls as far as it has to. */
  strongest: [7, 1, 3],
  /** The nearest hole of the first round, in rings. */
  nearest: 3,
  /** How the ball slows down, and how quickly it runs into the mill. */
  slowing: 1.7,
  into: 4.2,
  /** How long the mill takes for its quarter turn. */
  quarter: 1.1,
  /** How long the ball lies before it is brought back. */
  lie: 0.5,
} as const;

/** The sides of the mill, going round it to the right as seen from above: away from Milo, to his right, towards him, to his left. */
export const SIDES = ["far", "right", "near", "left"] as const;
export type Side = (typeof SIDES)[number];
const OUT: Record<Side, Spot> = { far: { x: 0, z: -1 }, right: { x: 1, z: 0 }, near: { x: 0, z: 1 }, left: { x: -1, z: 0 } };

/** Where the middle of the ball turns at a wall. */
const INNER = GREEN.half - GREEN.ball;
/** How near the middle of the ball gets to that of the mill. */
const HEDGE = GREEN.mill + GREEN.ball;
/** How much room a way past the mill leaves beside the ball. */
const CLEAR = HEDGE + 0.15;
const TEE = 4.4;

export type PuttResult =
  | { type: "in" }
  /** It stopped so many rings before the hole, or ran over it and so many rings on. */
  | { type: "short"; by: number }
  | { type: "past"; by: number }
  /** It went by beside the hole, or came to the mill: the arrow has to turn that way. */
  | { type: "wide"; turn: "left" | "right" }
  | { type: "bump"; turn: "left" | "right" }
  /** It left the wall too soon or too late: the lamp to roll at is nearer to Milo, or further off. */
  | { type: "along"; go: "nearer" | "further" }
  /** It came out of the mill on this side, and the hole is on another: the chute has to be turned on by so many quarters. */
  | { type: "side"; came: Side; turn: "left" | "right"; quarters: 1 | 2 };

/** One roll of the ball, worked out when it is pushed. */
export interface Putt {
  /** The corners of its way, with how far along the way each is. */
  corners: readonly (Spot & { on: number })[];
  result: PuttResult;
  /** How far it would roll if nothing stopped it, how far along that starts to count, and when. */
  length: number;
  from: { on: number; at: number };
  /** What it does on the way, and when. */
  marks: readonly { at: number; type: "wall" | "mill" | "out" }[];
  /** How long until it rests, or is in. */
  total: number;
}

export interface GolfState extends FairState {
  ball: Spot;
  hole: Spot;
  /** What there is to aim at in the first two rounds: along the far edge from left to right, or along a wall from far to near. */
  lamps: readonly Spot[];
  /** The lamp aimed at; in the last round the side the chute looks to, as in `SIDES`. */
  aim: number;
  strength: number;
  strongest: number;
  /** In the second round, how far the ball rolls. */
  reach: number;
  /** In the last round, which way the mill turns: 1 to the right as seen from above, -1 to the left. */
  spin: 1 | -1 | 0;
  /** What puts it in. */
  want: { aim: number; strength: number };
  /** The ball on its way, since when, and what of it has been told. */
  putt: (Putt & { since: number; told: number }) | null;
  /** The way the last ball took, until the next. */
  trail: Putt | null;
  dealt: readonly string[];
}

export type GolfEvent =
  | { type: "ask"; round: number; first: boolean; spin: 1 | -1 | 0 }
  | { type: "aim"; lamp: number }
  | { type: "turn"; side: Side }
  | { type: "strength"; strength: number }
  | { type: "nudge"; why: "end" | "soft" | "hard" }
  | { type: "putt" }
  | { type: "wall" }
  | { type: "mill" }
  | { type: "out" }
  | Exclude<PuttResult, { type: "in" }>
  | { type: "right"; right: number; need: number }
  | FairEvent;

type Played = { state: GolfState; events: GolfEvent[] };

/** How long a ball that would roll `length` takes for the first `far` of it: quick at first, and slower and slower. */
const rolledIn = (far: number, length: number): number => Math.sqrt((2 * length) / GOLF.slowing) * (1 - Math.sqrt(Math.max(0, 1 - far / length)));

/** How far along a way from `from` in direction (dx, dz) a ball comes to the mill; null when it does not. */
function toMill(from: Spot, dx: number, dz: number): number | null {
  const near = -(from.x * dx + from.z * dz);
  const off = Math.abs(from.x * dz - from.z * dx);
  if (near <= 0 || off >= HEDGE) return null;
  return near - Math.sqrt(HEDGE * HEDGE - off * off);
}

/** The ball rolled from `from` the way of `to`, off the walls and up to the mill, as far as `length`; and whether it falls in on the way. */
function rollOut(from: Spot, to: Spot, length: number, hole: Spot): { corners: (Spot & { on: number })[]; end: "rest" | "mill" | "in" } {
  const all = Math.hypot(to.x - from.x, to.z - from.z);
  let [dx, dz] = [(to.x - from.x) / all, (to.z - from.z) / all];
  const corners = [{ ...from, on: 0 }];
  for (;;) {
    const at = corners[corners.length - 1];
    const left = length - at.on;
    const toWallX = dx === 0 ? Infinity : (Math.sign(dx) * INNER - at.x) / dx;
    const toWallZ = dz === 0 ? Infinity : (Math.sign(dz) * INNER - at.z) / dz;
    const mill = toMill(at, dx, dz) ?? Infinity;
    const far = Math.min(left, toWallX, toWallZ, mill);
    // Past the hole slowly enough, it falls in.
    const beside = (hole.x - at.x) * dx + (hole.z - at.z) * dz;
    const off = Math.abs((hole.x - at.x) * dz - (hole.z - at.z) * dx);
    if (beside >= -1e-9 && beside <= far + 1e-9 && off < GREEN.catch && left - beside <= GREEN.slow) {
      corners.push({ ...hole, on: at.on + beside });
      return { corners, end: "in" };
    }
    corners.push({ x: at.x + dx * far, z: at.z + dz * far, on: at.on + far });
    if (far === left) return { corners, end: "rest" };
    if (far === mill) return { corners, end: "mill" };
    if (far === toWallX) dx = -dx;
    if (far === toWallZ) dz = -dz;
  }
}

/** Where the ball goes as things are chosen now, and what comes of it. */
export function puttOf(state: Pick<GolfState, "round" | "ball" | "hole" | "lamps" | "aim" | "strength" | "reach" | "spin" | "want">): Putt {
  const { round, ball, hole, aim, strength, want } = state;
  const turn = want.aim > aim ? "right" : "left";
  const reached: PuttResult = strength < want.strength ? { type: "short", by: want.strength - strength } : { type: "past", by: strength - want.strength };
  if (round === 3) {
    const side = SIDES[(aim + state.spin + 4) % 4];
    const length = HEDGE + strength * GREEN.step;
    const on = Math.hypot(ball.x, ball.z);
    const goesIn = on / GOLF.into;
    const at = goesIn + GOLF.quarter;
    const quarters = (want.aim - aim + 4) % 4;
    const result: PuttResult = quarters > 0 ? { type: "side", came: side, turn: quarters === 3 ? "left" : "right", quarters: quarters === 2 ? 2 : 1 } : strength === want.strength ? { type: "in" } : reached;
    return {
      corners: [
        { ...ball, on: 0 },
        { x: 0, z: 0, on },
        { x: OUT[side].x * length, z: OUT[side].z * length, on: on + length },
      ],
      result,
      length,
      from: { on, at },
      marks: [
        { at: goesIn - HEDGE / GOLF.into, type: "mill" },
        { at: at + rolledIn(HEDGE, length), type: "out" },
      ],
      total: at + rolledIn(length, length),
    };
  }
  const length = round === 2 ? state.reach : strength * GREEN.step;
  const { corners, end } = rollOut(ball, state.lamps[aim], length, hole);
  const result: PuttResult =
    end === "in"
      ? { type: "in" }
      : round === 2
        ? { type: "along", go: state.lamps[want.aim].z > state.lamps[aim].z ? "nearer" : "further" }
        : end === "mill"
          ? { type: "bump", turn }
          : aim === want.aim
            ? reached
            : { type: "wide", turn };
  return {
    corners,
    result,
    length,
    from: { on: 0, at: 0 },
    marks: corners.slice(1, -1).map((corner) => ({ at: rolledIn(corner.on, length), type: "wall" as const })),
    total: rolledIn(corners[corners.length - 1].on, length),
  };
}

/** Where the ball is so long after it was pushed, and whether it is out of sight in the mill. */
export function ballAt(putt: Putt, after: number): Spot & { on: number; inside: boolean } {
  const { corners, length, from } = putt;
  const t = Math.max(0, Math.min(after, putt.total));
  const all = Math.sqrt((2 * length) / GOLF.slowing);
  const on = t < from.at ? Math.min(from.on, t * GOLF.into) : from.on + length * (1 - (1 - Math.min(1, (t - from.at) / all)) ** 2);
  let i = 1;
  while (i < corners.length - 1 && corners[i].on < on) i++;
  const [a, b] = [corners[i - 1], corners[i]];
  const share = b.on === a.on ? 1 : Math.min(1, (on - a.on) / (b.on - a.on));
  const at = { x: a.x + (b.x - a.x) * share, z: a.z + (b.z - a.z) * share };
  return { ...at, on, inside: Math.hypot(at.x, at.z) < GREEN.mill };
}

/** The lamps along the far edge, from left to right. */
const EDGE_LAMPS: readonly Spot[] = Array.from({ length: GREEN.lamps }, (_, i) => ({ x: (i - 3) * 1.5, z: -INNER }));
/** The lamps along a wall, from the far end to the near one. */
const wallLamps = (side: 1 | -1): Spot[] => Array.from({ length: GREEN.lamps }, (_, i) => ({ x: side * INNER, z: (i - 3) * 1.25 }));

/** How near a straight way comes to the middle of the mill. */
function nearMill(a: Spot, b: Spot): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.max(0, Math.min(1, -(a.x * dx + a.z * dz) / (dx * dx + dz * dz)));
  return Math.hypot(a.x + dx * t, a.z + dz * t);
}
/** Whether there may be a hole: clear of the walls and of the mill, and not right behind it, where it could not be seen. */
const onGreen = (spot: Spot): boolean => Math.max(Math.abs(spot.x), Math.abs(spot.z)) < 4.6 && Math.hypot(spot.x, spot.z) > (spot.z < 0 ? 2.7 : 1.9);
const other = (rng: Rng, most: number, not: number, least = 0): number => pick(rng, Array.from({ length: most - least }, (_, i) => i + least).filter((n) => n !== not));

type Dealt = Pick<GolfState, "ball" | "hole" | "lamps" | "aim" | "strength" | "reach" | "spin" | "want">;

function straight(rng: Rng, first: boolean): Dealt | null {
  const want = { aim: randInt(rng, 0, GREEN.lamps - 1), strength: randInt(rng, GOLF.nearest, GOLF.strongest[0]) };
  const lamp = EDGE_LAMPS[want.aim];
  for (let i = 0; i < 24; i++) {
    const ball = { x: randInt(rng, -6, 6) * 0.6, z: TEE };
    const share = (want.strength * GREEN.step) / Math.hypot(lamp.x - ball.x, lamp.z - ball.z);
    const hole = { x: ball.x + (lamp.x - ball.x) * share, z: ball.z + (lamp.z - ball.z) * share };
    // The mill is out of the way all along the line, so that a push too hard runs over the hole and on.
    if (!onGreen(hole) || nearMill(ball, lamp) < CLEAR) continue;
    // The first time the arrow points the right way, and only the push is to be found.
    return { ball, hole, lamps: EDGE_LAMPS, want, aim: first ? want.aim : other(rng, GREEN.lamps, want.aim), strength: other(rng, GOLF.strongest[0] + 1, want.strength, 1), reach: 0, spin: 0 };
  }
  return null;
}

function offTheWall(rng: Rng): Dealt | null {
  const side = rng() < 0.5 ? 1 : -1;
  const lamps = wallLamps(side);
  const want = { aim: randInt(rng, 1, GREEN.lamps - 2), strength: 1 };
  const lamp = lamps[want.aim];
  for (let i = 0; i < 60; i++) {
    const ball = { x: randInt(rng, -6, 6) * 0.6, z: TEE };
    const x = randInt(rng, -6, 6) * 0.6;
    const hole = { x, z: lamp.z - (ball.z - lamp.z) * (Math.abs(lamp.x - x) / Math.abs(lamp.x - ball.x)) };
    // The mill is in the straight way, and not in either half of the way off the wall.
    if (!onGreen(hole) || nearMill(ball, hole) > GREEN.mill - 0.15 || nearMill(ball, lamp) < CLEAR || nearMill(lamp, hole) < CLEAR) continue;
    const reach = Math.hypot(lamp.x - ball.x, lamp.z - ball.z) + Math.hypot(lamp.x - hole.x, lamp.z - hole.z);
    return { ball, hole, lamps, want, aim: other(rng, GREEN.lamps, want.aim), strength: 1, reach, spin: 0 };
  }
  return null;
}

function throughTheMill(rng: Rng, spin: 1 | -1): Dealt {
  // Behind the mill as often as at its two sides together: so the chute is set to each of the four sides as often as to any other.
  const side = rng() < 0.5 ? 0 : pick(rng, [1, 3]);
  const want = { aim: (side - spin + 4) % 4, strength: randInt(rng, 1, GOLF.strongest[2]) };
  const out = HEDGE + want.strength * GREEN.step;
  const way = OUT[SIDES[side]];
  return { ball: { x: 0, z: TEE }, hole: { x: way.x * out, z: way.z * out }, lamps: [], want, aim: other(rng, 4, want.aim), strength: randInt(rng, 1, GOLF.strongest[2]), reach: 0, spin };
}

/** Whether just one lamp and push put the ball in. */
function onlyOneWay(state: GolfState): boolean {
  let ways = 0;
  for (let aim = 0; aim < state.lamps.length; aim++) for (let strength = 1; strength <= state.strongest; strength++) if (puttOf({ ...state, aim, strength }).result.type === "in") ways++;
  return ways === 1;
}

function deal(state: GolfState): GolfState {
  const rng = createRng(state.seed + state.right * TURN_SPREAD);
  for (;;) {
    // Through the mill one way round in the first turn and the other way in the next.
    const spin: 1 | -1 = state.right === 1 && state.spin !== 0 ? (state.spin === 1 ? -1 : 1) : rng() < 0.5 ? 1 : -1;
    const dealt = state.round === 1 ? straight(rng, state.right === 0) : state.round === 2 ? offTheWall(rng) : throughTheMill(rng, spin);
    if (!dealt) continue;
    const key = `${dealt.want.aim} ${dealt.want.strength}`;
    if (state.dealt.includes(key)) continue;
    const next = { ...state, ...dealt, putt: null, trail: null, dealt: [...state.dealt, key] };
    if (state.round === 3 || onlyOneWay(next)) return next;
  }
}

export function startGolf(round: number, seed: number, now: number): GolfState {
  const fair = newFair(round, seed, now, GOLF.turns);
  const nowhere = { x: 0, z: 0 };
  return deal({ ...fair, ball: nowhere, hole: nowhere, lamps: [], aim: 0, strength: 1, strongest: GOLF.strongest[fair.round - 1], reach: 0, spin: 0, want: { aim: 0, strength: 0 }, putt: null, trail: null, dealt: [] });
}

/** Whether the game is waiting for the child. */
export const golfFree = (state: GolfState): boolean => state.phase === "play" && !state.putt;

export function tickGolf(state: GolfState, now: number): Played {
  const step = tickFair<GolfState, GolfEvent>(state, now, state.phase === "play" && state.putt !== null, (s, first) => ({ type: "ask", round: s.round, first, spin: s.spin }), deal);
  const events: GolfEvent[] = step.events;
  let s = step.state;
  const { putt } = s;
  if (!putt || s.phase !== "play") return { state: s, events };
  const after = s.played - putt.since;
  let { told } = putt;
  while (told < putt.marks.length && after >= putt.marks[told].at) events.push({ type: putt.marks[told++].type });
  if (told !== putt.told) s = { ...s, putt: { ...putt, told } };
  if (putt.result.type === "in") {
    if (after < putt.total) return { state: s, events };
    s = turnDone(s);
    events.push({ type: "right", right: s.right, need: s.need });
    return { state: s, events };
  }
  if (after < putt.total + GOLF.lie) return { state: s, events };
  events.push(putt.result);
  const again = tried({ ...s, putt: null, trail: putt });
  return { state: again.state, events: [...events, ...again.events] };
}

/** The arrow turned to a lamp, or the chute to a side. */
function aimAt(state: GolfState, aim: number): Played {
  if (aim < 0 || aim >= GREEN.lamps) return { state: stirred(state), events: [{ type: "nudge", why: "end" }] };
  return { state: { ...stirred(state), aim }, events: [state.round === 3 ? { type: "turn", side: SIDES[aim] } : { type: "aim", lamp: aim }] };
}

function pushBy(state: GolfState, by: 1 | -1): Played {
  const strength = state.strength + by;
  if (strength < 1) return { state: stirred(state), events: [{ type: "nudge", why: "soft" }] };
  if (strength > state.strongest) return { state: stirred(state), events: [{ type: "nudge", why: "hard" }] };
  return { state: { ...stirred(state), strength }, events: [{ type: "strength", strength }] };
}

/** On which side of Milo the lamps of the second round are: turning to the left leads up the green on his right, and down it on his left. */
const wallSide = (state: Pick<GolfState, "lamps">): number => Math.sign(state.lamps[0].x);

/** The buttons: left and right turn the arrow or the chute, up and down push harder and softer, and the big one rolls the ball. In the second round up and down go along the wall as well. */
export function pressGolf(state: GolfState, press: QuayPress): Played {
  if (!golfFree(state)) return { state, events: [] };
  if (press === "go") {
    return { state: { ...stirred(state), trail: null, putt: { ...puttOf(state), since: state.played, told: 0 } }, events: [{ type: "putt" }] };
  }
  if (state.round === 2) return aimAt(state, state.aim + (press === "up" ? -1 : press === "down" ? 1 : (press === "right" ? 1 : -1) * wallSide(state)));
  if (press === "up" || press === "down") return pushBy(state, press === "up" ? 1 : -1);
  const by = press === "right" ? 1 : -1;
  return aimAt(state, state.round === 3 ? (state.aim + by + 4) % 4 : state.aim + by);
}

/** A touch on a lamp, or on a side of the mill. */
export function tapGolf(state: GolfState, place: number): Played {
  if (!golfFree(state) || place < 0 || place >= (state.round === 3 ? SIDES.length : GREEN.lamps)) return { state, events: [] };
  return aimAt(state, place);
}

/** The next button, once help is lit, and the lamp it leads to: first the way, then the push. */
export function golfHelp(state: GolfState): { press: QuayPress; lamp: number | null } | null {
  if (!state.lit || !golfFree(state)) return null;
  const { aim, strength, want, round } = state;
  if (aim !== want.aim) {
    if (round === 3) return { press: (want.aim - aim + 4) % 4 === 3 ? "left" : "right", lamp: null };
    const on = Math.sign(want.aim - aim) * (round === 2 ? wallSide(state) : 1);
    return { press: on > 0 ? "right" : "left", lamp: want.aim };
  }
  return { press: round === 2 || strength === want.strength ? "go" : strength < want.strength ? "up" : "down", lamp: null };
}

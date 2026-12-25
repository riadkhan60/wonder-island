/**
 * Flying low over something that is to be looked at from above. Three of the
 * airfield's games are played like that: puffs to be joined into a picture, the
 * World Garden with its post, and the island itself with its photographs.
 *
 * There the child looks down on Buttercup as on a toy on a map, with north at
 * the top. Steering her from inside would be the wrong way round whenever she
 * came towards the child, so she goes where the stick or the arrow keys point,
 * as Milo does when he walks. She keeps her height by herself, and she never
 * stops: with nothing pressed she flies straight on, and after a quiet while
 * she finds her own way to what is asked for. At the edge of the sky the wind
 * turns her round.
 *
 * Whoever sees a little late where she is steers her round and round a place
 * and never comes to it, however long they push the stick that way. So once she
 * has been steered all the way round what is asked for, she goes in to it. And
 * a small child who presses anything at all, or holds one way and never lets
 * go, comes to nothing either: so nothing is looked for for ever.
 */
import { TAU, angleDelta, clamp } from "@/game/core/math";
import type { Point2 } from "@/game/world/types";
import { tickFair, type FairEvent, type FairState } from "./fairGame";
import { leftAlone } from "./pilot";
import { asPlane, type Plane, type PlaneInput } from "./plane";

/** How she flies there, in metres, seconds and radians. */
export const LOW = {
  /** In the hardest bend she is this much slower. */
  bend: 0.6,
  /** How fast she turns at the most, how fast for every radian she still has to turn, and how soon she comes to it. */
  turn: 2.2,
  turnFor: 4,
  turnSoon: 9,
  /** Left alone for this long, and she finds her own way. A tap does not put that off. */
  quiet: 6,
  /** So far inside the edge of the sky the wind begins to turn her. */
  edge: 10,
  /** Steered once round what is asked for, and never further from it than this, she goes in to it till she is so near, or is steered so far away from it. */
  about: 18,
  there: 1.5,
  away: 2.3,
  /** So long after help is lit for it, what is asked for has been looked for long enough: she goes there whatever is pressed. Whoever had to be flown to a thing has only so long left of that for the next one. */
  seeks: 10,
  sooner: 12,
} as const;

/** The piece of sky a game is flown in: a rectangle, how fast she flies there and how high. */
export interface LowField extends Point2 {
  halfX: number;
  halfZ: number;
  pace: number;
  height: number;
}

export interface LowPlane extends Point2 {
  yaw: number;
  speed: number;
  /** How fast she turns, to the left. */
  turning: number;
  /** How long nobody has steered her, more or less, how long the stick has been held just now, and whether she finds her own way: whoever taps the stick then still turns her for as long as the tap lasts. */
  idle: number;
  press: number;
  led: boolean;
  /** What is asked for, and how far round it she has been steered, to one side. */
  about: Point2 | null;
  round: number;
}

const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;
/** A stick pushed less far than this points nowhere. */
const POINTS = 0.25;
/** At the very edge this much of her way has to lead back in, and so much counts the way she is going already. */
const BACK = 0.7;
const GOING = 0.4;
/** Flying straight out, or nearly, she may turn back by either side; else only by the one that does not lead further out. */
const SWING = 0.6;
/** A place nearer than so many of her smallest circles, and not in front of her, she cannot turn to: she flies on first. */
const TOO_NEAR = 2.4;

export const lowPlane = (field: LowField, at: Point2 & { yaw: number }): LowPlane => ({ x: at.x, z: at.z, yaw: at.yaw, speed: field.pace, turning: 0, idle: 0, press: 0, led: false, about: null, round: 0 });

/** Whether she goes in to what is asked for just now, because she has been steered all the way round it. */
export const goesIn = (plane: LowPlane): boolean => Math.abs(plane.round) >= TAU;

/** The way the stick points on the map, as the way she would have to face; or null if it points nowhere. */
function pointed(hands: PlaneInput | null): number | null {
  if (!hands) return null;
  const [east, north] = [hands.steer, hands.throttle - hands.brake];
  return Math.hypot(east, north) < POINTS ? null : Math.atan2(east, -north);
}

/** The way to a place, or straight on while she could only circle round it. */
function wayTo(plane: LowPlane, to: Point2, field: LowField): number {
  const [dx, dz] = [to.x - plane.x, to.z - plane.z];
  const way = Math.atan2(dx, dz);
  const circle = (field.pace * LOW.bend) / LOW.turn;
  return Math.hypot(dx, dz) < circle * TOO_NEAR && Math.abs(angleDelta(plane.yaw, way)) > 0.9 ? plane.yaw : way;
}

/** How much of a way may lead out over each edge where she is: all of it in open sky, and at the edge itself less than nothing. */
function windAt(plane: LowPlane, field: LowField): { mostX: number; mostZ: number; sideX: number; sideZ: number } {
  const most = (off: number, half: number) => 1 - (1 + BACK) * clamp((Math.abs(off) - half + LOW.edge) / LOW.edge, 0, 1);
  const [offX, offZ] = [plane.x - field.x, plane.z - field.z];
  return { mostX: most(offX, field.halfX), mostZ: most(offZ, field.halfZ), sideX: offX < 0 ? -1 : 1, sideZ: offZ < 0 ? -1 : 1 };
}

/**
 * How far she is to turn once the wind has had its say. The nearer an edge, the
 * less of her way may lead out over it: nothing at all halfway through the
 * wind, and at the edge itself she has to come back in. Of the ways that are
 * left she takes the one nearest to where she wants to go, and to where she is
 * going already; and she turns to it by the side that does not lead out.
 */
function windsTurn(plane: LowPlane, wanted: number, field: LowField): number {
  const { mostX, mostZ, sideX, sideZ } = windAt(plane, field);
  const fits = (x: number, z: number) => x * sideX <= mostX + 1e-9 && z * sideZ <= mostZ + 1e-9;
  // Straight out over the edges she is near to.
  const outs = [...(mostX < 1 ? [Math.atan2(sideX, 0)] : []), ...(mostZ < 1 ? [Math.atan2(0, sideZ)] : [])].map((out) => angleDelta(plane.yaw, out));
  /** Whether a turn to that side comes to lead straight out over an edge on its way. */
  const swings = (turn: number) => outs.some((out) => [out, out - Math.sign(out) * TAU].some((o) => o * turn > 0 && Math.abs(o) > SWING && Math.abs(o) < Math.abs(turn)));
  /** The turn to a way: by the shorter side, or by the longer if only the shorter swings out first. */
  const turnTo = (way: number) => {
    const turn = angleDelta(plane.yaw, way);
    const other = turn - Math.sign(turn) * TAU;
    return swings(turn) && !swings(other) ? other : turn;
  };
  if (fits(Math.sin(wanted), Math.cos(wanted))) return turnTo(wanted);
  const [restX, restZ] = [Math.sqrt(1 - mostX * mostX), Math.sqrt(1 - mostZ * mostZ)];
  const ways: readonly (readonly [number, number])[] = [
    [mostX * sideX, restX],
    [mostX * sideX, -restX],
    [restZ, mostZ * sideZ],
    [-restZ, mostZ * sideZ],
    [-Math.SQRT1_2 * sideX, -Math.SQRT1_2 * sideZ],
  ];
  const [wantX, wantZ] = [Math.sin(wanted) + GOING * Math.sin(plane.yaw), Math.cos(wanted) + GOING * Math.cos(plane.yaw)];
  let best = wanted;
  let good = -Infinity;
  for (const [x, z] of ways) {
    const value = x * wantX + z * wantZ;
    if (value <= good || !fits(x, z)) continue;
    good = value;
    best = Math.atan2(x, z);
  }
  return turnTo(best);
}

/** How far round what is asked for she has been steered once she has come to a place: from nothing again when it is another thing, when she is far from it or over it, and when she is steered away. */
function roundIt(plane: LowPlane, at: Point2, points: number | null, to: Point2 | null): number {
  if (!to || to.x !== plane.about?.x || to.z !== plane.about.z) return 0;
  const [x, z] = [at.x - to.x, at.z - to.z];
  const far = Math.hypot(x, z);
  if (far > LOW.about || far < LOW.there) return 0;
  if (points !== null && Math.abs(angleDelta(points, Math.atan2(-x, -z))) > LOW.away && goesIn(plane)) return 0;
  return goesIn(plane) ? plane.round : plane.round + angleDelta(Math.atan2(plane.x - to.x, plane.z - to.z), Math.atan2(x, z));
}

/** Buttercup a moment on. `to` is what is asked for just now, if anything is; and `late`, that it has been looked for long enough. */
export function stepLow(plane: LowPlane, hands: PlaneInput | null, dt: number, field: LowField, to: Point2 | null, late = false): LowPlane {
  let left = Math.min(Math.max(0, dt), MAX_GAP);
  let now = plane;
  const points = pointed(hands);
  while (left > 1e-9) {
    const step = Math.min(left, MAX_STEP);
    left -= step;
    const { idle, press } = leftAlone(now, points !== null, step, LOW.quiet);
    const led = to !== null && (late || idle >= LOW.quiet);
    const wanted = to && (late || (points === null ? led : goesIn(now))) ? wayTo(now, to, field) : (points ?? now.yaw);
    const turn = windsTurn(now, wanted, field);
    const want = clamp(turn * LOW.turnFor, -LOW.turn, LOW.turn);
    const turning = now.turning + clamp(want - now.turning, -LOW.turnSoon * step, LOW.turnSoon * step);
    const yaw = now.yaw + turning * step;
    const speed = field.pace * (1 - (1 - LOW.bend) * (Math.abs(turning) / LOW.turn));
    const at = { x: now.x + Math.sin(yaw) * speed * step, z: now.z + Math.cos(yaw) * speed * step };
    now = { ...at, yaw, speed, turning, idle, press, led, about: to, round: roundIt(now, at, points, to) };
  }
  return now;
}

/** On round the middle of the field, so far from it, the way she is going already: what she does when a picture is finished or the post is all brought. */
export function aroundField(plane: LowPlane, field: LowField, far: number): Point2 {
  const way = Math.atan2(plane.x - field.x, plane.z - field.z);
  const on = way + (Math.sin(plane.yaw - way) >= 0 ? 0.75 : -0.75);
  return { x: field.x + Math.sin(on) * far, z: field.z + Math.cos(on) * far };
}

/** She as the plane she is everywhere else, to be drawn and heard and to carry Milo: level, at the height of the field, and leaning into her bends. */
export function lowCraft({ x, z, yaw, speed, turning }: LowPlane, field: LowField): Plane {
  return { ...asPlane({ x, y: field.height, z, yaw, speed, steer: 0, lift: 0, airborne: true, leftX: x, leftZ: z, held: 0, touching: false }), turning: 0 - turning };
}

// ---------------------------------------------------------------------------
// What the games flown like that have in common
// ---------------------------------------------------------------------------

export interface LowGameState extends FairState {
  plane: LowPlane;
  /** Whether the big button was down a moment ago: only going down counts as a press. */
  pressed: boolean;
  /** Since when the thing asked for has been looked for, in seconds played, and whether that is long enough. */
  sought: number;
  late: boolean;
}

/** A thing asked for has been found: now for the next one. */
export const found = <S extends LowGameState>(s: S, litTime: number): S => ({ ...s, sought: s.late ? s.played - (litTime + LOW.seeks - LOW.sooner) : s.played, late: false });

/** For a moment nobody leads her: she goes straight on, so that a child can take over. */
export const letGo = (plane: LowPlane, seconds: number): LowPlane => ({ ...plane, idle: Math.min(plane.idle, LOW.quiet - seconds), led: false });
/** She finds her own way from now on. */
export const ledOn = (plane: LowPlane): LowPlane => ({ ...plane, idle: LOW.quiet, led: true });

/** What a game is told of as it goes on: where it is flown, what is asked for just now, how long till help comes by itself, and its words. */
export interface LowGame<S, E> {
  field: LowField;
  to: Point2 | null;
  litTime: number;
  ask: (state: S, first: boolean) => E;
  next: (state: S) => S;
}

/**
 * Moves such a game on to `now`: its rests and reminders as at the fair, its
 * plane, and the help that comes by itself after a while. `press` is whether
 * the big button has just gone down.
 */
export function tickLow<S extends LowGameState, E>(state: S, now: number, hands: PlaneInput | null, game: LowGame<S, E>): { state: S; events: (E | FairEvent)[]; press: boolean } {
  const { state: went, events } = tickFair<S, E>(state, now, false, game.ask, game.next);
  const down = hands?.hop === true;
  const late = went.played - went.sought >= game.litTime + LOW.seeks;
  let s: S = { ...went, plane: stepLow(state.plane, hands, now - state.time, game.field, game.to, late), pressed: down, late };
  if (s.phase === "play" && !s.lit && (late || s.played - s.since >= game.litTime)) {
    events.push({ type: "glow" });
    s = { ...s, lit: true };
  }
  return { state: s, events, press: s.phase === "play" && down && !state.pressed };
}

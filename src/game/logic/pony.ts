/**
 * Domino, the pony of Storybook Castle: how she goes, turns and jumps.
 *
 * She has four gaits, walk, trot, canter and gallop, and goes up through them
 * one after another, settling into each for a moment before the next, so that
 * a child can see and hear which is which. The slower she goes the tighter
 * she turns, so easing off for a bend really helps. A word stops her, and the
 * same word held on asks her to step back.
 *
 * She jumps when she is asked, once for every press. Asked in good time she
 * remembers it and leaves the ground at just the right place; asked late she
 * still leaps, a little less well; and not asked at all she slows down and
 * steps over by herself. So a jump never stops her, never throws anyone, and
 * is still worth asking for. In the open a press is a small hop.
 *
 * Nothing here can hurt or trap anyone: she stops softly at what stands in
 * her way and goes round it, deep water turns her, and she never stands on
 * top of a hedge or walks off by herself.
 *
 * These are rules only: where she is after a moment, given the reins. They
 * know nothing of the castle, of drawing or of sound. What she has in common
 * with a kart (a place, a heading, a speed) is kept as a kart's, so that
 * everything that follows a kart about can follow her.
 */
import type { HurdleSpec } from "@/game/world/castle/layout";
import { KART, comeRound, dried, heldStill, mayStand, parkedKart, tooDeep, wrapYaw, type Kart, type KartInput, type KartWorld, type Round } from "./kart";
import type { Room } from "./nosedIn";

export type Hurdle = HurdleSpec;

/** The ground a pony goes over, what stands on it, and what there is to leap. */
export interface PonyWorld extends KartWorld {
  hurdles: readonly Hurdle[];
}

/** The reins: as a kart's pedals and wheel, and the word to jump. */
export interface PonyInput extends KartInput {
  jump: boolean;
}

export const IDLE_REINS: PonyInput = { steer: 0, throttle: 0, brake: 0, jump: false };

export type Gait = "stand" | "walk" | "trot" | "canter" | "gallop";
/** Every gait, from standing to the fastest. */
export const GAITS: readonly Gait[] = ["stand", "walk", "trot", "canter", "gallop"];

/** How she goes, in metres and seconds. */
export const PONY = {
  /** The fastest of each gait. */
  tops: { walk: 2.4, trot: 5, canter: 8.5, gallop: 12.5 },
  /** How quickly she picks up speed, how long she settles into a gait before the next, and how quickly she slows when nobody asks for more. */
  pickUp: 5.5,
  settle: 0.3,
  ease: 3,
  /** How firmly a word stops her, and how quickly she slows into water or long grass. */
  whoa: 14,
  wade: 11,
  /** Stepping back: how fast, how quickly she gets there, and how long the word is held at a stand first. */
  back: 1.4,
  backUp: 4,
  backWait: 0.35,
  /** How fast she turns at a stand and at the top of each gait, in radians a second, and how quickly she answers the rein. */
  turn: { stand: 1.5, walk: 2.4, trot: 1.9, canter: 1.4, gallop: 0.62 },
  answer: 7,
  /** How much of her pace a slope takes, for every metre it rises in a metre. */
  uphill: 0.45,
  /** How low the ground at the sea may be and still be ridden on: she goes in up to her knees, and no further. */
  wadesTo: -0.4,
  /** How far she reaches from her middle, and the tallest step she walks up. */
  radius: 0.8,
  climb: 0.35,
  /** The gaits she keeps to in shallow water and in long grass. */
  inWater: "trot",
  inGrass: "canter",
  /** Every leap over something takes this long, clears the middle of it by this much, and lands at least so far past it. */
  leap: { takes: 0.95, over: 1.75, highest: 2.5, past: 1.15 },
  /** The hop she gives in the open. */
  hop: { takes: 0.45, high: 0.5 },
  /** A jump asked this many seconds before it is remembered, or this near however slowly she goes. */
  ahead: 1.8,
  close: 2.6,
  /** Below this pace she leaps from where she is, rather than wait for a better place that may never come. */
  dawdle: 1.2,
  /** How much faster a jump asked in good time leaves her, and for how long. */
  burst: { speed: 1.5, lasts: 1 },
  /** Stepping over by herself: how fast, how hard she slows for it, from how near, and how far out from the jump the climb begins. */
  over: { speed: 2.2, slow: 26, near: 0.6, least: 1.6, ramp: 1.1, lift: 0.12, side: 0.7 },
  /** Nearer than this she is stepping over already, and it is too late to leap. */
  late: 0.3,
  /** How high the middle of Milo's body is above her hooves when he sits on her back. */
  seat: 1.7,
} as const;

/** A leap or a hop that she is in the middle of. */
export interface Leap {
  /** The jump she is leaping, or null for a hop in the open. */
  hurdle: Hurdle | null;
  /** How long it has lasted, and how long it takes. */
  time: number;
  takes: number;
  /** How fast she goes over the ground meanwhile, and how high the middle of the leap is. */
  speed: number;
  high: number;
  /** The height she left the ground at. */
  from: number;
  /** Asked in good time, so that she left the ground at the best place. */
  clean: boolean;
}

/** What a pony has besides a kart's place and pace. */
export interface PonyMind {
  gait: Gait;
  /** How long she has been settling into this gait. */
  settled: number;
  /** How many strides she has taken: her legs go by it. */
  stride: number;
  leap: Leap | null;
  /** The jump she has been asked to leap and is coming up to. */
  asked: Hurdle | null;
  /** Whether the word to jump was being said a moment ago: one press is one jump, however long it is held. */
  held: boolean;
  /** How long the burst after a good jump still lasts. */
  burst: number;
  /** The jump she is stepping over by herself. */
  over: Hurdle | null;
}

export interface Pony {
  kart: Kart;
  mind: PonyMind;
}

export type PonyEvent =
  | { type: "gait"; gait: Gait; up: boolean }
  /** She has left the ground over a jump; `clean` says it was asked in good time. */
  | { type: "leap"; id: string; kind: Hurdle["kind"]; clean: boolean }
  /** A small hop in the open. */
  | { type: "hop" }
  /** She is down again: past a jump, or from a hop. */
  | { type: "land"; id: string | null; clean: boolean }
  /** Asked to jump when she was already stepping over it. */
  | { type: "late"; id: string; kind: Hurdle["kind"] }
  /** She has stepped over a jump by herself. */
  | { type: "over"; id: string; kind: Hurdle["kind"] }
  /** She has stopped at something in her way; `speed` is how fast she was coming on. */
  | { type: "bump"; x: number; z: number; speed: number }
  /** Deep water has turned her. */
  | { type: "shy"; x: number; z: number };

/** What she is given when Milo gets down: a pat, and an apple. When she bites it, in seconds from then. */
export const THANKS = { bites: [0.8, 1.6, 2.4] } as const;

/** The longest step taken in one go, and the longest pause made up for. */
const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;
/** A contact gentler than this is no contact. */
const GRAZE = 0.02;
/** How far one stride of each gait carries her. */
export const STRIDE: Readonly<Record<Gait, number>> = { stand: 1.3, walk: 1.5, trot: 2.2, canter: 3.2, gallop: 4.4 };
/** How fast she may rise or sink with the ground, so that a step up never jerks. */
const RISE = 9;
/** How squarely she has to come at a jump to leap it: within sixty degrees of straight. */
const SQUARE = 0.5;
/** How far past its end she may still be pointing, for each metre she is away from it, and at most. */
const AIM = { each: 0.2, most: 1.5 } as const;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};
const topOf = (gait: Gait) => (gait === "stand" ? 0 : PONY.tops[gait]);
const next = (gait: Gait) => GAITS[Math.min(GAITS.length - 1, GAITS.indexOf(gait) + 1)];

/** The gait a pace is, back or forwards. */
export function gaitOf(speed: number): Gait {
  const pace = Math.abs(speed);
  if (pace < 1e-3) return "stand";
  return GAITS.find((gait) => pace <= topOf(gait) + 1e-6) ?? "gallop";
}

/** How fast she turns at a pace, in radians a second. */
export function turnPace(speed: number): number {
  const pace = Math.abs(speed);
  for (let i = 1; i < GAITS.length; i++) {
    const [low, high] = [topOf(GAITS[i - 1]), topOf(GAITS[i])];
    if (pace <= high) return PONY.turn[GAITS[i - 1]] + ((PONY.turn[GAITS[i]] - PONY.turn[GAITS[i - 1]]) * (pace - low)) / (high - low);
  }
  return PONY.turn.gallop;
}

/** Domino standing at a spot, looking the way it says. */
export function standingPony(spot: { x: number; z: number; yaw: number }, world: Pick<KartWorld, "support">): Pony {
  return { kart: parkedKart(spot, world), mind: { ...RESTING } };
}

/** The mind of a pony who has nothing to do. */
export const RESTING: PonyMind = { gait: "stand", settled: 0, stride: 0, leap: null, asked: null, held: false, burst: 0, over: null };

/** Where the middle of Milo's body is as he rides her: what he picks stars and gems up with. */
export function backCentre(kart: Pick<Kart, "x" | "y" | "z">): { x: number; y: number; z: number } {
  return { x: kart.x, y: kart.y + PONY.seat, z: kart.z };
}

/** A place told from a jump: how far along the way it is leapt, and how far across. */
function fromHurdle(h: Hurdle, x: number, z: number): { along: number; across: number } {
  const sin = Math.sin(h.yaw);
  const cos = Math.cos(h.yaw);
  return { along: (x - h.x) * sin + (z - h.z) * cos, across: (x - h.x) * cos - (z - h.z) * sin };
}

/** How high a jump lifts her at a place as she steps over it: all the way up over it, and down again to nothing a step out on every side. A brook lifts nobody. */
export function stepOver(h: Hurdle, x: number, z: number): number {
  if (h.high <= 0) return 0;
  const { along, across } = fromHurdle(h, x, z);
  const out = Math.abs(along) - h.deep / 2;
  const aside = Math.abs(across) - h.half;
  if (out >= PONY.over.ramp || aside >= PONY.over.side) return 0;
  return (h.high + PONY.over.lift) * (1 - smooth(0.05, PONY.over.ramp, out)) * (1 - smooth(0, PONY.over.side, aside));
}

/** The nearest jump straight ahead of her within `most` metres: how far it is to its near edge, and how deep it is the way she is going. */
export function hurdleAhead(at: { x: number; z: number; yaw: number }, hurdles: readonly Hurdle[], most: number, square: number = SQUARE): { hurdle: Hurdle; near: number; deep: number } | null {
  const headX = Math.sin(at.yaw);
  const headZ = Math.cos(at.yaw);
  let best: { hurdle: Hurdle; near: number; deep: number } | null = null;
  // One that she is not quite pointing at yet, coming round a bend towards it: it counts if there is none straight ahead.
  let nearly: { hurdle: Hurdle; near: number; deep: number } | null = null;
  for (const hurdle of hurdles) {
    const dx = at.x - hurdle.x;
    const dz = at.z - hurdle.z;
    // Too far off to matter, whichever way it lies.
    if (Math.abs(dx) > most + 8 || Math.abs(dz) > most + 8) continue;
    const { along, across } = fromHurdle(hurdle, at.x, at.z);
    const sin = Math.sin(hurdle.yaw);
    const cos = Math.cos(hurdle.yaw);
    const onward = headX * sin + headZ * cos;
    if (Math.abs(onward) < square || along * onward >= 0) continue;
    const middle = Math.abs(along) / Math.abs(onward);
    const deep = hurdle.deep / Math.abs(onward);
    const near = middle - deep / 2;
    const crossing = across + (headX * cos - headZ * sin) * middle;
    if (near < 0 || near > most) continue;
    const past = Math.abs(crossing) - hurdle.half - 0.2;
    if (past <= 0) {
      if (!best || near < best.near) best = { hurdle, near, deep };
    } else if (past < Math.min(AIM.most, (near - 2) * AIM.each) && (!nearly || near < nearly.near)) nearly = { hurdle, near, deep };
  }
  return best ?? nearly;
}

/** How fast she may still be going this far before the near edge of a jump she is going to step over. */
export const overPace = (near: number) => Math.sqrt(PONY.over.speed ** 2 + 2 * PONY.over.slow * Math.max(0, near - PONY.over.near));

/** The best place to leave the ground, so many metres before the near edge of a jump: the top of the leap is then right over its middle. */
function bestPlace(speed: number, near: number, deep: number): number {
  return Math.max(0, (leapLength(speed, near, deep) - deep) / 2);
}

/** How far a leap carries her from here: her own pace's worth, or as far as it takes to be well past the jump. */
function leapLength(speed: number, near: number, deep: number): number {
  return Math.max(speed * PONY.leap.takes, near + deep + PONY.leap.past);
}

/** How high the top of a leap is, that goes over the middle of a jump at `share` of its way: the same height there wherever she left the ground. */
const leapHeight = (share: number) => Math.min(PONY.leap.highest, PONY.leap.over / Math.max(0.05, 4 * share * (1 - share)));

/** Asks the pony for more: through her gaits one after another, settling into each on the way up. It is worked out exactly, however short or long the moment is. */
function paced(mind: PonyMind, speed: number, target: number, dt: number, slowing: number): { speed: number; gait: Gait; settled: number } {
  let { gait, settled } = mind;
  if (target <= speed) {
    speed = Math.max(target, speed - slowing * dt);
    return { speed, gait, settled: 0 };
  }
  if (gait === "stand") gait = "walk";
  let left = dt;
  while (left > 1e-9 && speed < target) {
    const top = gait === "gallop" ? Math.max(target, topOf(gait)) : topOf(gait);
    const most = Math.min(top, target);
    if (speed < most) {
      const need = Math.min(left, (most - speed) / PONY.pickUp);
      speed = Math.min(most, speed + PONY.pickUp * need);
      left -= need;
      settled = 0;
      continue;
    }
    const rest = Math.min(left, PONY.settle - settled);
    settled += rest;
    left -= rest;
    if (settled >= PONY.settle - 1e-9) {
      gait = next(gait);
      settled = 0;
    }
  }
  return { speed, gait, settled };
}

/** The gait she is in at a pace: she drops out of one when she is clearly slower than it, so that she never dithers between two. */
function settledGait(gait: Gait, speed: number): Gait {
  const now = gaitOf(speed);
  if (speed <= 0) return now;
  if (GAITS.indexOf(now) >= GAITS.indexOf(gait)) return now;
  const below = GAITS[GAITS.indexOf(gait) - 1];
  return speed < topOf(below) - 0.25 || below === "stand" ? (below === "stand" ? gait : now) : gait;
}

/** The things in her way are laid out in squares, each with those she could touch from anywhere in it, so that only they are looked at. A short list is looked through whole. */
const SQUARE_SIDE = 6;
const FEW_THINGS = 24;
const SQUARES = new WeakMap<readonly Round[], Map<number, Round[]>>();
const squareAt = (v: number) => Math.floor(v / SQUARE_SIDE);
const squareKey = (ix: number, iz: number) => ix * 4096 + iz;

export function thingsNear(things: readonly Round[], x: number, z: number): readonly Round[] {
  if (things.length <= FEW_THINGS) return things;
  let squares = SQUARES.get(things);
  if (!squares) {
    squares = new Map();
    for (const thing of things) {
      const far = thing.reach + 2 * PONY.radius;
      for (let ix = squareAt(thing.x - far); ix <= squareAt(thing.x + far); ix++) {
        for (let iz = squareAt(thing.z - far); iz <= squareAt(thing.z + far); iz++) {
          const list = squares.get(squareKey(ix, iz));
          if (list) list.push(thing);
          else squares.set(squareKey(ix, iz), [thing]);
        }
      }
    }
    SQUARES.set(things, squares);
  }
  return squares.get(squareKey(squareAt(x), squareAt(z))) ?? [];
}

/** Out of everything round she has run into, looking twice over, and how squarely she came at it: 1 head on, 0 not at all. */
function pushedOut(things: readonly Round[], fromX: number, fromZ: number, headX: number, headZ: number, way: number): { x: number; z: number; squarely: number } {
  let x = fromX;
  let z = fromZ;
  let squarely = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (const thing of things) {
      const room = thing.reach + PONY.radius;
      let outX = x - thing.x;
      let outZ = z - thing.z;
      if (Math.abs(outX) >= room || Math.abs(outZ) >= room) continue;
      const apart = Math.hypot(outX, outZ);
      if (apart >= room) continue;
      if (apart < 1e-6) {
        outX = -headX * (way || 1);
        outZ = -headZ * (way || 1);
      } else {
        outX /= apart;
        outZ /= apart;
      }
      x = thing.x + outX * room;
      z = thing.z + outZ * room;
      squarely = Math.max(squarely, -(headX * outX + headZ * outZ) * way);
    }
  }
  return { x, z, squarely };
}

/** Where a step over the ground really brings her: out of whatever is in the way, along the edge of deep water or of a step too high, and how squarely she met it. */
function moved(kart: Kart, dx: number, dz: number, world: PonyWorld): { x: number; z: number; squarely: number; wet: boolean } {
  const headX = Math.sin(kart.yaw);
  const headZ = Math.cos(kart.yaw);
  const way = Math.sign(dx * headX + dz * headZ);
  const here = world.support(kart.x, kart.z);
  const bed = world.ground(kart.x, kart.z);
  const shut = (x: number, z: number) => tooDeep(world, x, z, bed) || world.support(x, z) - here > PONY.climb;
  const out = pushedOut(thingsNear(world.obstacles, kart.x + dx, kart.z + dz), kart.x + dx, kart.z + dz, headX, headZ, way);
  let { x, z, squarely } = out;
  let wet = false;
  if (shut(x, z)) {
    wet = tooDeep(world, x, z, bed);
    if (!shut(x, kart.z)) {
      squarely = Math.max(squarely, Math.abs(headZ));
      z = kart.z;
    } else if (!shut(kart.x, z)) {
      squarely = Math.max(squarely, Math.abs(headX));
      x = kart.x;
    } else {
      squarely = 1;
      x = kart.x;
      z = kart.z;
    }
  }
  return { x, z, squarely, wet };
}

/** How high the jumps at a place lift her, and the one that lifts her most. */
function lifted(hurdles: readonly Hurdle[], x: number, z: number): { lift: number; hurdle: Hurdle | null } {
  let lift = 0;
  let hurdle: Hurdle | null = null;
  for (const h of hurdles) {
    if (Math.abs(x - h.x) > h.half + 3 || Math.abs(z - h.z) > h.half + 3) continue;
    const up = stepOver(h, x, z);
    if (up > lift) {
      lift = up;
      hurdle = h;
    }
  }
  return { lift, hurdle };
}

/** Whether a place is in or right over a jump: brooks too, which lift nobody. */
function within(h: Hurdle, x: number, z: number): boolean {
  const { along, across } = fromHurdle(h, x, z);
  return Math.abs(along) <= h.deep / 2 && Math.abs(across) <= h.half + 0.2;
}

/** Whether she is picking her way across a brook, rather than splashing along it. */
function fording(hurdles: readonly Hurdle[], kart: Kart): boolean {
  return hurdles.some((h) => h.high <= 0 && within(h, kart.x, kart.z) && Math.abs(Math.sin(kart.yaw - h.yaw)) < Math.sqrt(1 - SQUARE * SQUARE));
}

/** She leaves the ground: over a jump, or in a small hop. */
function takeOff(pony: Pony, over: { hurdle: Hurdle; near: number; deep: number } | null, clean: boolean, events: PonyEvent[]): Pony {
  const { kart, mind } = pony;
  const speed = Math.max(0, kart.speed);
  let leap: Leap;
  if (over) {
    const long = leapLength(speed, over.near, over.deep);
    leap = { hurdle: over.hurdle, time: 0, takes: PONY.leap.takes, speed: long / PONY.leap.takes, high: leapHeight((over.near + over.deep / 2) / long), from: kart.y, clean };
    events.push({ type: "leap", id: over.hurdle.id, kind: over.hurdle.kind, clean });
  } else {
    leap = { hurdle: null, time: 0, takes: PONY.hop.takes, speed, high: PONY.hop.high, from: kart.y, clean: false };
    events.push({ type: "hop" });
  }
  return { kart: { ...kart, speed: leap.speed, airborne: true, leftX: kart.x, leftZ: kart.z, held: 0, touching: false }, mind: { ...mind, leap, asked: null, over: null, settled: 0 } };
}

/** One short moment in the air. She keeps her heading and her pace, and what stands about or lies deep is in her way there as on the ground. */
function flown(pony: Pony, dt: number, world: PonyWorld, events: PonyEvent[]): { pony: Pony; left: number } {
  const { kart, mind } = pony;
  const leap = mind.leap!;
  const spent = Math.min(dt, leap.takes - leap.time);
  const time = leap.time + spent;
  const headX = Math.sin(kart.yaw);
  const headZ = Math.cos(kart.yaw);
  const { x, z } = moved(kart, headX * leap.speed * spent, headZ * leap.speed * spent, world);
  const share = time / leap.takes;
  const under = world.support(x, z) + lifted(world.hurdles, x, z).lift;
  if (time >= leap.takes - 1e-9) {
    events.push({ type: "land", id: leap.hurdle?.id ?? null, clean: leap.clean });
    const speed = leap.speed + (leap.clean ? PONY.burst.speed : 0);
    const down: Kart = { ...kart, x, z, y: under, speed: Math.min(speed, PONY.tops.gallop + PONY.burst.speed), lift: 0, airborne: false };
    return { pony: { kart: down, mind: { ...mind, leap: null, burst: leap.clean ? PONY.burst.lasts : 0, gait: gaitOf(down.speed), settled: 0 } }, left: dt - spent };
  }
  // From the height she left to the height she is coming down at, with the leap on top.
  const rest = leap.speed * (leap.takes - time);
  const landing = world.support(x + headX * rest, z + headZ * rest);
  const arc = leap.from + (landing - leap.from) * share + leap.high * 4 * share * (1 - share);
  const y = Math.max(under, arc);
  return { pony: { kart: { ...kart, x, z, y, lift: spent > 0 ? (y - kart.y) / spent : 0 }, mind: { ...mind, leap: { ...leap, time }, stride: mind.stride + (leap.speed * spent) / STRIDE.gallop / 2 } }, left: 0 };
}

/** One short moment on the ground. */
function ridden(pony: Pony, input: PonyInput, dt: number, world: PonyWorld, events: PonyEvent[]): Pony {
  const { kart } = pony;
  let mind = pony.mind;
  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const pressed = input.jump && !mind.held;
  mind = { ...mind, held: input.jump, burst: Math.max(0, mind.burst - dt) };
  const speedNow = Math.max(0, kart.speed);
  const on = lifted(world.hurdles, kart.x, kart.z);

  // The word to jump: for the jump ahead, or else a hop.
  if (pressed) {
    const ahead = hurdleAhead(kart, world.hurdles, Math.max(PONY.close, speedNow * PONY.ahead));
    const late = on.lift > 0.1 ? on.hurdle : null;
    // A brook can be leapt from its very edge, and hopped about in.
    if (ahead && (ahead.near > PONY.late || (ahead.hurdle.high <= 0 && !late))) mind = { ...mind, asked: ahead.hurdle };
    else if (late) events.push({ type: "late", id: late.id, kind: late.kind });
    else return takeOff({ kart, mind }, null, false, events);
  }

  // One she has been asked to leap: from the best place, or from here if she is past it or hardly moving.
  let coming = mind.asked && hurdleAhead(kart, [mind.asked], Infinity);
  if (mind.asked) {
    if (!coming || (speedNow < PONY.dawdle && coming.near > PONY.close)) {
      mind = { ...mind, asked: null };
      coming = null;
    } else {
      const best = bestPlace(speedNow, coming.near, coming.deep);
      if (coming.near <= best || speedNow < PONY.dawdle) return takeOff({ kart, mind }, coming, coming.near > best - Math.max(0.35, speedNow * 0.05) && speedNow >= PONY.dawdle, events);
    }
  }

  // The rein, and the way she points.
  const steer = kart.steer + clamp(clamp(input.steer, -1, 1) - kart.steer, -PONY.answer * dt, PONY.answer * dt);
  const turn = steer * turnPace(kart.speed) * dt;
  const yaw = wrapYaw(kart.yaw - turn);
  const half = kart.yaw - turn / 2;
  const headX = Math.sin(half);
  const headZ = Math.cos(half);

  // How fast: what she is asked for, what the ground lets her, and slowly for a jump she is to step over.
  const surface = world.surface(kart.x, kart.z);
  const most = surface === "water" ? PONY.tops[PONY.inWater] : surface === "sand" ? PONY.tops[PONY.inGrass] : PONY.tops.gallop;
  const probe = 0.7;
  const grade = kart.speed > 0 ? clamp((world.support(kart.x + headX * probe, kart.z + headZ * probe) - world.support(kart.x - headX * probe, kart.z - headZ * probe)) / (2 * probe), 0, 0.9) : 0;
  let speed = kart.speed;
  let held = kart.held;
  let { gait, settled } = mind;
  if (brake > 0) {
    settled = 0;
    if (speed > 0) {
      speed = Math.max(0, speed - PONY.whoa * brake * dt);
      held = 0;
    } else if (speed === 0 && held < PONY.backWait) held += dt;
    else speed = Math.max(-PONY.back, speed - PONY.backUp * dt);
  } else {
    held = 0;
    if (speed < 0) speed = Math.min(0, speed + (throttle > 0 ? PONY.whoa : PONY.ease) * dt);
    else {
      const target = Math.max(most * (1 - PONY.uphill * grade) * throttle, mind.burst > 0 && throttle > 0 ? Math.min(speed, PONY.tops.gallop + PONY.burst.speed) : 0);
      const went = paced(mind, speed, target, dt, speed > most ? PONY.wade : PONY.ease);
      ({ speed, gait, settled } = went);
    }
  }
  // A jump in front that nobody has asked her to leap.
  const facing = speed > 0 && !coming ? hurdleAhead(kart, world.hurdles, 6, 0.2) : null;
  if (facing) speed = Math.min(speed, Math.max(overPace(facing.near), PONY.over.speed));
  if (kart.speed >= 0 && (on.lift > 0.12 || (!coming && fording(world.hurdles, kart)))) {
    speed = Math.min(speed, Math.max(PONY.over.speed, kart.speed - PONY.over.slow * dt));
    // Up on a hedge she goes on until she is over it; in a brook she may stand as long as she likes.
    if (on.lift > 0.12) speed = Math.max(PONY.over.least, speed);
    if (gait === "stand" && speed > 0) gait = "walk";
  }

  const step = moved({ ...kart, yaw: half }, headX * speed * dt, headZ * speed * dt, world);
  let { x, z } = step;
  const way = Math.sign(speed);
  // She will not step back up over a jump.
  if (speed < 0 && lifted(world.hurdles, x, z).lift > Math.max(0.15, on.lift)) {
    x = kart.x;
    z = kart.z;
    speed = 0;
  }

  let touching = false;
  let soaked = dried(kart, step.wet, dt);
  if (step.squarely > GRAZE && speed !== 0) {
    touching = true;
    let pace = Math.abs(speed);
    if (!kart.touching) {
      const closing = pace * step.squarely;
      if (step.wet) {
        if (closing >= KART.bumpQuiet && !soaked) {
          events.push({ type: "shy", x, z });
          soaked = KART.splashPause;
        }
      } else if (closing >= KART.bumpQuiet) events.push({ type: "bump", x, z, speed: closing });
      pace *= 1 - (1 - KART.bumpKeep) * step.squarely * step.squarely;
    }
    // Pressing on she keeps to a slow walk, to go round whatever is there.
    const least = (speed > 0 && throttle > 0) || (speed < 0 && brake > 0) ? Math.min(pace, KART.crawl) : 0;
    pace = Math.max(least, pace - KART.scrub * step.squarely * dt);
    speed = way * pace + 0;
  }

  const under = lifted(world.hurdles, x, z);
  const ground = world.support(x, z) + under.lift;
  const y = clamp(ground, kart.y - RISE * dt, kart.y + RISE * dt);

  // Stepping over: told of once she is down on the far side.
  let over = mind.over;
  const inside = world.hurdles.find((h) => within(h, x, z)) ?? null;
  if (inside) over = inside;
  else if (over && under.lift < 0.1) {
    events.push({ type: "over", id: over.id, kind: over.kind });
    over = null;
  }

  const was = pony.mind.gait;
  gait = settledGait(gait, speed);
  if (gait !== was) events.push({ type: "gait", gait, up: GAITS.indexOf(gait) > GAITS.indexOf(was) });
  const walked = Math.abs(speed) * dt + (speed === 0 ? Math.abs(turn) * 0.6 : 0);
  return {
    kart: { ...kart, x, y, z, yaw, speed: speed + 0, steer, lift: dt > 0 ? (y - kart.y) / dt : 0, airborne: false, held, touching, soaked },
    mind: { ...mind, gait, settled, stride: mind.stride + walked / STRIDE[gait], over },
  };
}

/** The places near her: where nothing stands and the water is not deep. */
function ponyRoom(world: PonyWorld, kart: Kart): Room {
  const stands = (x: number, z: number) => thingsNear(world.obstacles, x, z).some((thing) => Math.hypot(thing.x - x, thing.z - z) < thing.reach + PONY.radius);
  const bed = world.ground(kart.x, kart.z);
  return { y: world.support(kart.x, kart.z), climb: PONY.climb, at: (x, z) => (tooDeep(world, x, z, bed) || stands(x, z) ? NaN : world.support(x, z)) };
}

/**
 * Where she is `dt` seconds on, with the reins held as they are, and what
 * happened on the way. A long moment is taken in short steps; a pause longer
 * than a tenth of a second is let go by rather than made up for. With `round`,
 * a pony that a child holds nose-in against something comes round by herself
 * (`nosedIn.ts`).
 */
export function stepPony(pony: Pony, input: PonyInput, dt: number, world: PonyWorld, round = false): { pony: Pony; events: PonyEvent[] } {
  const events: PonyEvent[] = [];
  let left = Math.min(dt, MAX_GAP);
  let now = pony;
  let met = false;
  while (left > 1e-9) {
    const step = Math.min(left, MAX_STEP);
    left -= step;
    if (now.mind.leap) {
      const after = flown(now, step, world, events);
      now = { kart: after.pony.kart, mind: { ...after.pony.mind, held: input.jump } };
      left += after.left;
    } else now = ridden(now, input, step, world, events);
    met ||= now.kart.touching;
  }
  const at = now.kart;
  const kart = round && mayStand(pony.kart, met) ? comeRound(pony.kart, at, met, input, Math.min(dt, MAX_GAP), ponyRoom(world, at)) : heldStill(at);
  return { pony: kart === at ? now : { ...now, kart }, events };
}

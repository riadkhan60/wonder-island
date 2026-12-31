/**
 * The Big Rescue: Milo flies over the wide sea in Buttercup, wakes the cloud
 * asleep on each of the eighteen islands, takes everybody aboard, and brings
 * all two hundred of them home to the airfield.
 *
 * An island goes through five stages. Its cloud is asleep till Milo has flown
 * through all of its snores; then it wakes and lies down beside the island;
 * the friends hop aboard by themselves while he picks up the little ones who
 * float about; and with the last of them the cloud joins the parade behind
 * him. The islands can be done in any order, and one left half done waits.
 *
 * Nobody can fail at any of it. The longer Milo is about a place, the further
 * off things come to him; whoever lets go of the wheel, or only taps a button
 * now and then, is flown on after a few seconds; and whoever gets nowhere for a
 * while is helped along by the wind, until they find the way themselves.
 */
import { angleDelta, clamp, expDamp, lerp, smoothstep, wrapAngle } from "@/game/core/math";
import { goingRound, handsRound, handsTowards, handsUpTo, leftAlone, steered, tooNearToTurnTo, type Alone } from "@/game/logic/pilot";
import { PLANE, stepPlane, type AirSpace, type Plane, type PlaneEvent, type PlaneInput } from "@/game/logic/plane";
import type { Point3, WorldId } from "@/game/world/types";
import { littleOnesOf, pickedUpAt } from "./adrift";
import { GUEST_WORLDS, passengersOf, type GuestWorld, type Passenger } from "./cast";
import { BOAT, HOME_ISLET, SEA, boatPlace, inTheAir, isletOf, seaSky, wayTo } from "./sea";
import { NEAR, near, snoreAt, snoresOf } from "./snores";

export const RESCUE = {
  /** He is about an island within so many metres of its middle, and has come to it a little further off. */
  about: 48,
  near: 66,
  /** After so many seconds about it things come to him from further off, by so much for every second more; whatever comes takes some of that time off again. */
  sooner: 2,
  grows: 1.2,
  calm: 8,
  /** Two things that come to him at once come so far apart, for each to be heard. */
  apart: 0.25,
  /** Whoever leaves her alone for so long is flown on. A tap does not put that off. */
  idle: 6,
  /** For whoever gets nowhere: the wind begins to help, and has her altogether. Whatever comes to him puts it off by so much. */
  wind: [30, 42],
  relief: 6,
  /** The cloud yawns for so long, and gets up; so much later it lies beside the island; and the first friends are seen to hop aboard. */
  wakes: 1.5,
  gathers: 2.2,
  lingers: 1.4,
  /** The ring she flies meanwhile, and how high: lower than its face, seen from behind her. */
  ring: 47,
  past: 8.5,
  /** One friend after another hops aboard. */
  hop: 0.35,
  /** So long after the last little one has been caught, or the last friend has set off, everybody is really there. */
  settles: 1.1,
  /** Everybody together: how long it is shown, when the little ones hop across, one after another, and the ring she flies, and how high. */
  join: 4.4,
  across: 1.6,
  acrossEvery: 0.24,
  joinRing: 60,
  high: 17,
  /** Once everybody is with him he looks back at all of them for so long. Whoever takes hold of her anew has her back at once, but for the first moments. */
  looksBack: 4.8,
  least: 1,
  /** Further from an island than this he is leaving it: the little ones with him hop onto their cloud. */
  leaves: 58,
  /** The great cloud at home: she begins to circle it from this far off. It wakes at the third Hooray; at every one of them another third of the clouds has come round it, for they need so long to their places; it yawns, and leaves the ground; and from so far out she flies straight in to it, and on under it as it floats up. */
  great: { near: 84, ring: 52, high: 24, cheers: 3, first: 2.4, every: 2.4, byItself: 5.5, from: { far: 94, high: 14 }, low: 8, yawns: 1.25, leaves: 1.4, opens: 5.8 },
} as const;

export type Stage = "asleep" | "waking" | "boarding" | "joining" | "following";

export interface IslandState {
  stage: Stage;
  /** When it came to this stage; -Infinity for one that was brought home another day. */
  since: number;
  /** When each of its snores popped; null while it still floats. */
  popped: readonly (number | null)[];
  /** When its cloud got up; null while it lies on the island. */
  up: number | null;
  /** How many of its friends are aboard. */
  aboard: number;
  /** When each little one hopped onto a wing, and when from there across to the cloud: that can still be to come. */
  caught: readonly (number | null)[];
  across: readonly (number | null)[];
  /** How long he has been about it since something came to him, more or less. */
  about: number;
}
export type Islands = Readonly<Record<GuestWorld, IslandState>>;

/** A few seconds in which she flies herself and something is shown: a cloud waking up, everybody of an island together, or, after the last island, the whole parade behind him. */
export interface Show {
  kind: "waking" | "joining" | "parade";
  world: GuestWorld;
  since: number;
  until: number;
  turn: 1 | -1;
  /** Of the parade: whether nothing has been held for a moment since it began. What is held down still from before is not for this. */
  loose?: boolean;
}

export interface SeaState extends Alone {
  now: number;
  plane: Plane;
  islands: Islands;
  /** Out on the sea; round the great cloud, waiting for a Hooray; straight in to it as it opens; and then he is at the party. */
  phase: "flying" | "round" | "opening" | "done";
  since: number;
  show: Show | null;
  /** The island he is shown the way to: the airfield once everybody is with him. */
  target: WorldId;
  /** Which of its snores or little ones he is shown. */
  aim: number | null;
  /** The islands he has come to. */
  met: readonly GuestWorld[];
  /** When each Hooray was, and which way she goes round the great cloud. */
  cheers: readonly number[];
  turn: 1 | -1;
  /** Whether the next one has been pressed for already: it is shouted as soon as the next clouds are there. */
  asks: boolean;
  /** How long nobody has touched the pedals. */
  level: number;
  /** How long nothing has come of what the child does; the nearest they have come to the target since; and how much they steer as the wind does, 0 to 1. */
  quiet: number;
  nearest: number;
  agrees: number;
}

export type SeaEvent =
  /** He comes to an island whose cloud is asleep, for the first time. */
  | { type: "near"; world: GuestWorld }
  | { type: "pop"; world: GuestWorld; snore: number; note: number; left: number }
  | { type: "wakes"; world: GuestWorld }
  | { type: "up"; world: GuestWorld }
  /** He steers again: now the little ones of this island are to be fetched. */
  | { type: "fetch"; world: GuestWorld }
  /** A friend hops aboard; a little one hops onto a wing, and later across to its cloud. */
  | { type: "aboard"; world: GuestWorld; who: string }
  | { type: "caught"; world: GuestWorld; who: string; left: number }
  | { type: "across"; world: GuestWorld; who: string }
  /** Everybody of an island is aboard; `aboard` is how many are with him by now. */
  | { type: "together"; world: GuestWorld; aboard: number }
  | { type: "everybody" }
  /** The wind begins to help. */
  | { type: "wind" }
  | { type: "great" }
  | { type: "cheer"; n: number }
  | { type: "opens" }
  | { type: "party" }
  | Extract<PlaneEvent, { type: "loop" | "waggle" | "edge" }>;

// ---------------------------------------------------------------------------
// Setting out
// ---------------------------------------------------------------------------

const friendsOf = (world: GuestWorld): readonly Passenger[] => passengersOf(world).slice(0, passengersOf(world).length - littleOnesOf(world).length);

function freshIsland(world: GuestWorld, home: boolean): IslandState {
  const [snores, little] = [snoresOf(world), littleOnesOf(world).length];
  const long = home ? -Infinity : null;
  return {
    stage: home ? "following" : "asleep",
    since: -Infinity,
    popped: Array(snores).fill(long),
    up: long,
    aboard: home ? friendsOf(world).length : 0,
    caught: Array(little).fill(long),
    across: Array(little).fill(long),
    about: 0,
  };
}

const isDone = (island: IslandState): boolean => island.stage === "joining" || island.stage === "following";

/** Where he is sent next: the one that comes after the last in the order of the islands if it is not far, sooner one that is half done, or else the nearest. */
function nextAfter(islands: Islands, from: { x: number; z: number }, last: GuestWorld | null): WorldId {
  const first = last === null ? 0 : GUEST_WORLDS.indexOf(last) + 1;
  const inOrder = [...GUEST_WORLDS.slice(first), ...GUEST_WORLDS.slice(0, first)].filter((world) => !isDone(islands[world]));
  let next: WorldId = "airfield";
  let least = Infinity;
  inOrder.forEach((world, i) => {
    const cost = wayTo(from, isletOf(world)).far - (islands[world].stage === "asleep" ? 0 : 60) - (i === 0 ? 40 : 0);
    if (cost < least) [next, least] = [world, cost];
  });
  return next;
}

/** The sea with everybody asleep but those who were brought home before. */
export function newSea(home: readonly GuestWorld[], now: number): SeaState {
  const islands = Object.fromEntries(GUEST_WORLDS.map((world) => [world, freshIsland(world, home.includes(world))])) as unknown as Islands;
  const target = nextAfter(islands, SEA.start, null);
  const islet = isletOf(target);
  const yaw = target === "airfield" ? SEA.start.yaw : wayTo(SEA.start, islet).yaw;
  return {
    now,
    plane: inTheAir({ ...SEA.start, yaw }),
    islands,
    phase: "flying",
    since: now,
    show: null,
    target,
    aim: null,
    met: [],
    cheers: [],
    turn: 1,
    asks: false,
    idle: 0,
    press: 0,
    level: 0,
    quiet: 0,
    nearest: Infinity,
    agrees: 0,
  };
}

/** How many are with him by now. An island counts when everybody of it is aboard, and not before: so the number only ever goes up. */
export function aboardSoFar({ islands }: Pick<SeaState, "islands">): number {
  return GUEST_WORLDS.reduce((sum, world) => sum + (isDone(islands[world]) ? passengersOf(world).length : 0), 0);
}

const farFrom = (plane: Plane, world: WorldId): number => wayTo(plane, isletOf(world)).far;

/** The island he is busy with, if there is one: the one that is being shown, or the one he has come to. */
export function underWay({ show, target, plane }: SeaState): GuestWorld | null {
  if (show) return show.world;
  return target !== "airfield" && farFrom(plane, target) < RESCUE.near ? target : null;
}

// ---------------------------------------------------------------------------
// Where to
// ---------------------------------------------------------------------------

/** What he is shown the way to: a snore, a little one, the cloud that is waiting for the last friends, or home. */
export interface Goal extends Point3 {
  what: "snore" | "little" | "cloud" | "home";
  world: WorldId;
}

/** Everything on an island that is still to be flown to. */
function thingsLeft(island: IslandState): number[] {
  const done = island.stage === "asleep" ? island.popped : island.stage === "boarding" ? island.caught : [];
  return done.flatMap((at, i) => (at === null ? [i] : []));
}
const thingAt = (world: GuestWorld, island: IslandState, i: number, now: number): Point3 => (island.stage === "asleep" ? snoreAt(world, i, now) : pickedUpAt(world, i, now));

/** She would rather go for what is ahead of her than for what is behind: a turn of one radian counts for so many metres, and having to fly on first till there is room to turn for so many. And, close by, she keeps to what she is on her way to unless something else is better by so much: it is when she has flown past. */
const TURNED = 13;
const FLIES_ON = 40;
const DECIDED = 50;

/** Which of them to go for first, for the shortest way past them all: from one end of a row to the other, and round a ring by the side she is on. */
function aimFrom({ plane, islands, target, aim, now }: SeaState): number | null {
  if (target === "airfield") return null;
  const island = islands[target];
  const things = thingsLeft(island).map((i) => ({ i, at: thingAt(target, island, i, now) }));
  const decided = farFrom(plane, target) < RESCUE.near ? DECIDED : 0;
  let best: number | null = null;
  let least = Infinity;
  const goOn = (from: Point3 & { yaw: number }, left: typeof things, first: number | null, cost: number): void => {
    if (cost >= least) return;
    if (left.length === 0) [best, least] = [first, cost];
    for (const thing of left) {
      const { yaw } = wayTo(from, thing.at);
      const leg =
        near(from, thing.at) + TURNED * Math.abs(angleDelta(from.yaw, yaw)) + (tooNearToTurnTo(from, thing.at) ? FLIES_ON : 0) - (first === null && thing.i === aim ? decided : 0);
      goOn({ ...thing.at, y: thing.at.y - NEAR.middle, yaw }, left.filter((other) => other !== thing), first ?? thing.i, cost + leg);
    }
  };
  goOn(plane, things, null, 0);
  return best;
}

export function guide(sea: SeaState): Goal {
  const { target, islands, now } = sea;
  if (target === "airfield") return { what: "home", world: target, x: HOME_ISLET.x, y: RESCUE.great.high, z: HOME_ISLET.z };
  const island = islands[target];
  const left = thingsLeft(island);
  const aim = sea.aim !== null && left.includes(sea.aim) ? sea.aim : aimFrom(sea);
  if (aim === null) return { what: "cloud", world: target, ...boatPlace(isletOf(target)), y: BOAT.top + 3 };
  return { what: island.stage === "asleep" ? "snore" : "little", world: target, ...thingAt(target, island, aim, now) };
}

// ---------------------------------------------------------------------------
// Whose hands
// ---------------------------------------------------------------------------

const NOTHING: PlaneInput = { steer: 0, throttle: 0, brake: 0 };

/** How much of her the wind has. */
const windOf = (quiet: number): number => smoothstep(RESCUE.wind[0], RESCUE.wind[1], quiet);
/** After something has come to him with the wind's help, it goes on helping. */
const HELPED = 39;
/** How long it takes to see whether a child steers as the wind does, in about this many seconds, and how much of the time they have to. */
const WATCHED = 3;
const AGREED = 0.8;
/** So near an island getting nearer to it says nothing any more. */
const THERE = 60;

/** Where she flies by herself: for whoever has let go, and what the wind does. */
function pilot(sea: SeaState): PlaneInput {
  const to = guide(sea);
  return handsUpTo(sea.plane, { ...to, y: to.y - NEAR.middle });
}

/** She flies herself while something is shown: round the island that wakes up, on towards the next one when everybody is together, and home with all of them. */
function showPilot(sea: SeaState, show: Show): PlaneInput {
  if (show.kind === "parade") return pilot(sea);
  const { x, z } = isletOf(show.world);
  const ring = show.kind === "waking" ? { y: RESCUE.past, radius: RESCUE.ring } : { y: RESCUE.high, radius: RESCUE.joinRing };
  return handsRound(sea.plane, { x, z, ...ring, turn: show.turn });
}

/** Her on a ring round an island, at so much of a bearing from its middle, going the way of `turn`. */
function onRing({ x, z }: { x: number; z: number }, at: number, radius: number, y: number, turn: 1 | -1): Plane {
  const place = { x: x + Math.sin(at) * radius, y, z: z + Math.cos(at) * radius, yaw: wrapAngle(at + (turn * Math.PI) / 2) };
  return { ...inTheAir(place), turning: (-turn * PLANE.cruise) / radius };
}

/** Where she is as soon as a cloud opens its eyes: so far on round its island that she comes past the place where it lies down when what is shown is over. */
function comesPast(world: GuestWorld, turn: 1 | -1): Plane {
  const islet = isletOf(world);
  const { wakes, gathers, lingers, ring, past } = RESCUE;
  return onRing(islet, wayTo(islet, boatPlace(islet)).yaw - (turn * (wakes + gathers + lingers) * PLANE.cruise) / ring, ring, past, turn);
}

/** Where she is as soon as everybody is together: on a ring round their island, so far on that she looks at the next one when what is shown is over. It can be either way round, and is the one that begins nearer to where she was. */
function setsOut(from: Plane, world: GuestWorld, target: GuestWorld | "airfield"): { plane: Plane; turn: 1 | -1 } {
  const islet = isletOf(world);
  const next = wayTo(islet, isletOf(target));
  const radius = RESCUE.joinRing;
  // From here a straight line leaves the ring for the middle of the next one.
  const leaves = Math.acos(radius / next.far) + (RESCUE.join * PLANE.cruise) / radius;
  const here = wayTo(islet, from).yaw;
  const off = (turn: 1 | -1): number => Math.abs(angleDelta(here, next.yaw - turn * leaves));
  const turn = off(1) <= off(-1) ? 1 : -1;
  return { plane: onRing(islet, next.yaw - turn * leaves, radius, RESCUE.high, turn), turn };
}

function greatPilot({ plane, phase, turn }: SeaState): PlaneInput {
  const { x, z } = HOME_ISLET;
  const { high, low, ring } = RESCUE.great;
  return phase === "opening" ? handsTowards(plane, { x, y: low, z }) : handsRound(plane, { x, z, y: high, radius: ring, turn });
}

/** Whoever leaves the pedals alone for so long is brought to the height of what they fly to, once it is so near. */
const LEVELS = 0.8;
const NEARBY = 62;
/** And whoever lets the wheel go with it well ahead of them is steered the rest of the way, but gently. */
const WELL_AHEAD = 0.6;
const GENTLY = 0.6;
/** She turns more slowly while her nose passes what the arrow points to, so that it is easy to stop there: by so much right on it, and not at all so far off it. */
const EASED = 0.4;
const EASED_TO = [0.1, 0.65] as const;

interface Helped extends Alone {
  input: PlaneInput;
  plane: Plane;
  level: number;
  quiet: number;
  nearest: number;
  agrees: number;
}

/** What she does with what the child does, out on the sea. */
function helped(sea: SeaState, hands: PlaneInput | null, dt: number): Helped {
  // A Loop is no hand on the wheel: she loops for it whoever flies her.
  const held = steered(hands);
  const { steer, throttle, brake } = hands && held ? hands : NOTHING;
  const hop = hands?.hop;
  const alone = leftAlone(sea, held, dt, RESCUE.idle);
  const level = throttle > 0 || brake > 0 ? 0 : sea.level + dt;
  const to = guide(sea);
  const way = wayTo(sea.plane, to);
  const plane = level > LEVELS && way.far < NEARBY ? { ...sea.plane, level: to.y - NEAR.middle } : sea.plane;
  const best = pilot(sea);
  if (!held && alone.idle > RESCUE.idle) return { ...alone, input: { ...best, hop }, plane, level, quiet: sea.quiet, nearest: sea.nearest, agrees: sea.agrees };

  const wind = windOf(sea.quiet);
  // As the wind steers, and no pedal down that the wind would leave alone. To do nothing while there is nothing to do says nothing.
  const same = held && Math.abs(best.steer - steer) < 0.6 && !(throttle > 0 && best.throttle === 0) && !(brake > 0 && best.brake === 0);
  const rests = !held && Math.abs(best.steer) < 0.35 && best.throttle === 0 && best.brake === 0;
  const agrees = rests ? sea.agrees : expDamp(sea.agrees, same ? 1 : 0, 1 / WATCHED, dt);
  const far = farFrom(sea.plane, sea.target);
  const nearest = far < THERE ? Infinity : Math.min(sea.nearest, far);
  let { quiet } = sea;
  if (wind > 0.3) quiet += agrees > AGREED ? -4 * dt : dt;
  else quiet = Math.max(0, quiet + (far >= THERE && far < sea.nearest ? -2 : 1) * dt);
  const off = Math.abs(angleDelta(sea.plane.yaw, way.yaw));
  const eased = steer * lerp(EASED, 1, smoothstep(EASED_TO[0], EASED_TO[1], off));
  const loose = way.far < NEARBY && off < WELL_AHEAD ? GENTLY * best.steer : 0;
  return {
    ...alone,
    input: {
      steer: lerp(Math.abs(steer) > 0.05 ? eased : loose, best.steer, wind),
      throttle: wind > 0.5 ? best.throttle : throttle,
      brake: wind > 0.5 ? best.brake : brake,
      hop,
    },
    plane,
    level,
    quiet,
    nearest,
    agrees,
  };
}

// ---------------------------------------------------------------------------
// The sky as it is just now
// ---------------------------------------------------------------------------

const lies = (island: IslandState): boolean => island.stage === "asleep" || (island.stage === "waking" && island.up === null);
const waits = (island: IslandState): boolean => island.stage === "boarding" || (island.stage === "waking" && island.up !== null);

let sky: { key: number; is: AirSpace } | null = null;
/** It is made anew only when a cloud gets up, lies down or leaves. */
function skyOver(islands: Islands, homeAsleep: boolean): AirSpace {
  let key = homeAsleep ? 1 : 0;
  for (const world of GUEST_WORLDS) key = key * 3 + (lies(islands[world]) ? 1 : waits(islands[world]) ? 2 : 0);
  if (sky?.key !== key) {
    const down = new Set<WorldId>(GUEST_WORLDS.filter((world) => lies(islands[world])));
    if (homeAsleep) down.add("airfield");
    const boats = new Set<WorldId>(GUEST_WORLDS.filter((world) => waits(islands[world])));
    sky = { key, is: seaSky({ asleep: (world) => down.has(world), boat: (world) => boats.has(world) }) };
  }
  return sky.is;
}

// ---------------------------------------------------------------------------
// A moment on
// ---------------------------------------------------------------------------

/** The longest moment that is made up for. */
const MAX_GAP = 0.1;

const latest = (times: readonly (number | null)[]): number => times.reduce<number>((last, at) => Math.max(last, at ?? -Infinity), -Infinity);
const withTime = (times: readonly (number | null)[], i: number, at: number): (number | null)[] => times.map((was, k) => (k === i ? at : was));

/** The nearest of what is left on an island, if he is near enough to it for it to come to him. */
function reached(world: GuestWorld, island: IslandState, plane: Plane, now: number): number | null {
  if (now - latest(island.stage === "asleep" ? island.popped : island.caught) < RESCUE.apart) return null;
  const reach = NEAR.reach + RESCUE.grows * Math.max(0, island.about - RESCUE.sooner);
  let best: number | null = null;
  let least = reach;
  for (const i of thingsLeft(island)) {
    const far = near(plane, thingAt(world, island, i, now));
    if (far <= least) [best, least] = [i, far];
  }
  return best;
}

/** What goes on at one island. `was` is the moment before. */
function tickIsland(world: GuestWorld, island: IslandState, plane: Plane, was: number, now: number, events: SeaEvent[]): IslandState {
  const far = farFrom(plane, world);
  const little = littleOnesOf(world);
  let next = island;
  if (far < RESCUE.about && (island.stage === "asleep" || island.stage === "boarding")) next = { ...next, about: next.about + Math.min(MAX_GAP, now - was) };

  if (next.stage === "asleep") {
    const snore = reached(world, next, plane, now);
    if (snore !== null) {
      const note = next.popped.filter((at) => at !== null).length;
      const left = next.popped.length - note - 1;
      events.push({ type: "pop", world, snore, note, left });
      next = { ...next, popped: withTime(next.popped, snore, now), about: Math.max(0, next.about - RESCUE.calm) };
      if (left === 0) {
        events.push({ type: "wakes", world });
        next = { ...next, stage: "waking", since: now, about: 0 };
      }
    }
  } else if (next.stage === "waking") {
    if (next.up === null && now - next.since >= RESCUE.wakes) {
      events.push({ type: "up", world });
      next = { ...next, up: now };
    }
    if (next.up !== null && now - next.up >= RESCUE.gathers) next = { ...next, stage: "boarding", since: now };
  }

  if (next.stage === "boarding") {
    const friends = friendsOf(world);
    if (next.aboard < friends.length && now - next.since >= (next.aboard + 1) * RESCUE.hop) {
      events.push({ type: "aboard", world, who: friends[next.aboard].id });
      next = { ...next, aboard: next.aboard + 1 };
    }
    const one = reached(world, next, plane, now);
    if (one !== null) {
      const caught = withTime(next.caught, one, now);
      events.push({ type: "caught", world, who: little[one].id, left: caught.filter((at) => at === null).length });
      next = { ...next, caught, about: Math.max(0, next.about - RESCUE.calm) };
    }
    // Not before the last of them has landed, for that is what a child has flown here to see.
    const last = Math.max(latest(next.caught), next.since + friends.length * RESCUE.hop);
    const together = next.aboard >= friends.length && next.caught.every((at) => at !== null) && now - last >= RESCUE.settles;
    // They hop across when everybody is together, or when he flies away from their cloud.
    if (together || far > RESCUE.leaves) {
      let k = 0;
      const start = now + (together ? RESCUE.across : 0.05);
      const every = together ? RESCUE.acrossEvery : 0.12;
      if (next.caught.some((at, i) => at !== null && next.across[i] === null)) next = { ...next, across: next.across.map((at, i) => (at === null && next.caught[i] !== null ? start + every * k++ : at)) };
    }
    if (together) next = { ...next, stage: "joining", since: now };
  }

  if (next.stage === "boarding" || next.stage === "joining") {
    next.across.forEach((at, i) => {
      if (at !== null && at > was && at <= now) events.push({ type: "across", world, who: little[i].id });
    });
  }
  if (next.stage === "joining" && now - next.since >= RESCUE.join) next = { ...next, stage: "following", since: now };
  return next;
}

/** Whether a press is a Hooray at once. */
export const isReadyToCheer = ({ now, phase, since, cheers }: SeaState): boolean =>
  phase === "round" && now - (cheers.length > 0 ? cheers[cheers.length - 1] : since) >= (cheers.length > 0 ? RESCUE.great.every : RESCUE.great.first);

/** Round the great cloud with everybody: a press is a Hooray, as soon as the next clouds are there, and one comes by itself now and then. */
function tickGreat(sea: SeaState, pressed: boolean, events: SeaEvent[]): SeaState {
  const { now, plane, phase, since, cheers } = sea;
  const { great } = RESCUE;
  if (phase === "flying") {
    if (sea.show !== null || sea.target !== "airfield" || farFrom(plane, "airfield") > great.near) return sea;
    events.push({ type: "great" });
    return { ...sea, phase: "round", since: now, turn: goingRound(plane, HOME_ISLET), idle: 0, quiet: 0 };
  }
  if (phase === "round") {
    const last = cheers.length > 0 ? cheers[cheers.length - 1] : since;
    const asks = pressed || sea.asks;
    if (!(asks && isReadyToCheer(sea)) && now - last < great.byItself) return asks === sea.asks ? sea : { ...sea, asks };
    const n = cheers.length + 1;
    events.push({ type: "cheer", n });
    const next = { ...sea, cheers: [...cheers, now], asks: false };
    if (n < great.cheers) return next;
    events.push({ type: "opens" });
    const { far, high } = great.from;
    return { ...next, phase: "opening", since: now, plane: inTheAir({ x: HOME_ISLET.x, y: high, z: HOME_ISLET.z + far, yaw: Math.PI }) };
  }
  if (phase === "opening" && now - since >= great.opens) {
    events.push({ type: "party" });
    return { ...sea, phase: "done", since: now };
  }
  return sea;
}

/** What puts the wind off. */
const GOT_ON: ReadonlySet<SeaEvent["type"]> = new Set(["near", "pop", "caught", "together"]);

/** Whether the child takes hold of her while he looks back at everybody: a press made since then, for one held down still from before is not meant for this. */
const takesHer = ({ show }: SeaState, now: number, hands: PlaneInput | null): boolean => show?.kind === "parade" && show.loose === true && now - show.since >= RESCUE.least && (hands?.hop === true || steered(hands));

/** The sea a moment later, with what the child does (null: nothing at all), and whatever has happened. */
export function tickSea(before: SeaState, now: number, hands: PlaneInput | null): { state: SeaState; events: SeaEvent[] } {
  if (before.phase === "done") return { state: before, events: [] };
  // What gives her back to him is itself done at once: a turn, or a loop.
  const sea = takesHer(before, now, hands) ? { ...before, show: null } : before;
  const events: SeaEvent[] = [];
  const dt = clamp(now - sea.now, 0, MAX_GAP);
  const hop = hands?.hop === true;
  const pressed = hop && !sea.plane.pressed;

  // Whose hands she is in.
  const free = sea.phase === "flying" && sea.show === null;
  const help = free ? helped(sea, hands, dt) : { ...sea, input: sea.show ? showPilot(sea, sea.show) : greatPilot(sea) };
  if (windOf(help.quiet) >= 0.5 && windOf(sea.quiet) < 0.5) events.push({ type: "wind" });

  const flown = stepPlane(help.plane, help.input, dt, skyOver(sea.islands, sea.phase !== "opening"));
  for (const event of flown.events) if (event.type === "loop" || event.type === "waggle" || event.type === "edge") events.push(event);
  // One that is held down all through what is shown is no new press afterwards.
  let plane: Plane = { ...flown.plane, pressed: hop };

  // The islands, and who has come to which.
  let islands = sea.islands;
  let met = sea.met;
  let show = sea.show;
  let target = sea.target;
  for (const world of GUEST_WORLDS) {
    const was = islands[world];
    if (was.stage === "following") continue;
    if (was.stage === "asleep" && sea.show === null && !met.includes(world) && farFrom(plane, world) < RESCUE.near) {
      events.push({ type: "near", world });
      met = [...met, world];
    }
    const next = tickIsland(world, was, plane, sea.now, now, events);
    if (next === was) continue;
    islands = { ...islands, [world]: next };
    if (next.stage === was.stage && next.up === was.up) continue;
    const islet = isletOf(world);
    if (next.stage === "waking" && was.stage === "asleep") show = { kind: "waking", world, since: now, until: Infinity, turn: goingRound(plane, islet) };
    if (next.up !== was.up && show?.world === world) show = { ...show, until: now + RESCUE.gathers + RESCUE.lingers };
    if (next.stage === "joining") {
      target = nextAfter(islands, islet, world);
      show = { kind: "joining", world, since: now, until: now + RESCUE.join, turn: 1 };
      events.push({ type: "together", world, aboard: aboardSoFar({ islands }) });
    }
  }
  // The picture goes over to another place, and there she is: in front of the cloud that wakes up, or on her way to the next one.
  if (show?.since === now) {
    const out = show.kind === "waking" ? { plane: comesPast(show.world, show.turn), turn: show.turn } : setsOut(plane, show.world, target);
    show = { ...show, turn: out.turn };
    plane = { ...out.plane, pressed: plane.pressed };
  }
  if (show && now >= show.until) {
    const { kind, world } = show;
    show = null;
    if (kind === "waking") events.push({ type: "fetch", world });
    else if (kind === "joining" && target === "airfield") {
      events.push({ type: "everybody" });
      show = { kind: "parade", world, since: now, until: now + RESCUE.looksBack, turn: goingRound(plane, isletOf(world)) };
    }
  } else if (show?.kind === "parade" && !show.loose && !hop && !steered(hands)) show = { ...show, loose: true };
  // An island he has flown to himself is the one he is shown from then on.
  if (target !== "airfield") target = GUEST_WORLDS.find((world) => !isDone(islands[world]) && farFrom(plane, world) < RESCUE.about) ?? target;

  const gotOn = events.some((event) => GOT_ON.has(event.type));
  const next: SeaState = {
    ...sea,
    now,
    plane,
    islands,
    met,
    show,
    target,
    idle: help.idle,
    press: help.press,
    level: help.level,
    quiet: !gotOn ? help.quiet : windOf(sea.quiet) >= 0.5 ? HELPED : Math.max(0, help.quiet - RESCUE.relief),
    nearest: target === sea.target ? help.nearest : Infinity,
    agrees: help.agrees,
  };
  const state = tickGreat({ ...next, aim: aimFrom(next) }, pressed, events);
  return { state, events };
}

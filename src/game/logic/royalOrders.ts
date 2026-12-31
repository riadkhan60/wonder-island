/**
 * Royal Orders, Tabitha the tiger's reading game in Storybook Castle.
 *
 * A written order says what to do in the riding meadow, and the child does it
 * on Domino's back with the reins in their own hands: jump over the moon, stop
 * under the arch. First one thing to do; then where to stop, which turns on a
 * little word, behind or between or under; then two things in the order asked.
 *
 * Only doing something is an answer: riding past or through a place is not,
 * nor is jumping for the fun of it on the way to a place. Another fence or
 * another place costs nothing, and the child is told which it was. The order
 * is there to read all the while, and is read out when the speaker is pressed,
 * after two tries, or after a while in which nothing came of it.
 */
import { createRng, pick, randInt, shuffle, type Rng } from "@/game/core/rng";
import { MEADOW_FENCES, MEADOW_THINGS, supportHeight, type FenceSign } from "@/game/world/castle/layout";
import { MEADOW } from "@/game/world/castle/sites";
import { TOLD_AGAIN, newCastle, tickCastle, type CastleEvent, type CastleState } from "./castleGame";
import type { Steer } from "./gallopRace";
import { halting } from "./kart";
import { hurdleAhead, IDLE_REINS, PONY, standingPony, stepPony, type Pony, type PonyEvent, type PonyInput, type PonyWorld } from "./pony";
import { playedRound, stepDone, tried, turnDone } from "./quayGame";

export const ORDERS = {
  /** How many orders there are in each round. */
  turns: [4, 4, 3],
  /** She has stopped somewhere when she has stood for so long. (Held up by something with Go down she never stands: she treads on the spot.) */
  stood: 0.7,
  /** Slower than this is standing. */
  still: 0.25,
  /** Further out of the meadow than this for so long, and the way back is shown until she is in it again. */
  off: 9,
  astrayAfter: 3,
} as const;

export type OrderPlace = "barrel" | "hay" | "shed-front" | "shed-behind" | "trees" | "arch" | "barrel-hay";
/** One thing an order asks for: a fence to jump, by the sign on it, or a place to stop at. */
export type OrderStep = { do: "jump"; what: FenceSign } | { do: "stop"; where: OrderPlace };
export interface Order {
  steps: readonly OrderStep[];
}

interface Place {
  /** The place in words, as an order has them after "stop". */
  words: string;
  /** Its middle, where the arrow points. */
  x: number;
  z: number;
  inside: (x: number, z: number) => boolean;
}

const { shed, barrel, hay, treeWest, treeEast, archNorth, archSouth } = MEADOW_THINGS;
const within = (x: number, z: number, cx: number, cz: number, halfX: number, halfZ: number) => Math.abs(x - cx) <= halfX && Math.abs(z - cz) <= halfZ;
const round = (cx: number, cz: number, reach: number) => (x: number, z: number) => Math.hypot(x - cx, z - cz) <= reach;
const box = (words: string, x: number, z: number, halfX: number, halfZ: number): Place => ({ words, x, z, inside: (px, pz) => within(px, pz, x, z, halfX, halfZ) });

/**
 * The places an order may name. The shed's door is on its east side, so that is its front. Two of them may share some ground: whichever
 * is asked for, the whole of it is right, and between two things she is anywhere from the one to the other. Told where she is when it was
 * something else, she is told of the first of these that fits: in front of the shed before next to the barrel, and next to the barrel
 * before between that and the hay.
 */
export const ORDER_PLACES: Record<OrderPlace, Place> = {
  "shed-front": box("in front of the shed", shed.x + shed.radius + 1.9, shed.z, 1.9, 2.1),
  "shed-behind": box("behind the shed", shed.x - shed.radius - 1.9, shed.z, 1.9, 2.1),
  trees: box("between the trees", (treeWest.x + treeEast.x) / 2, treeWest.z, 1.7, 1.7),
  arch: box("under the arch", archNorth.x, (archNorth.z + archSouth.z) / 2, 1.6, 1.4),
  barrel: { words: "next to the barrel", x: barrel.x, z: barrel.z, inside: round(barrel.x, barrel.z, 2.8) },
  hay: { words: "next to the hay", x: hay.x, z: hay.z, inside: round(hay.x, hay.z, 3.1) },
  "barrel-hay": box("between the barrel and the hay", (barrel.x + hay.x) / 2, barrel.z, (hay.x - barrel.x) / 2 - 0.7, 1.9),
};
const PLACES = Object.keys(ORDER_PLACES) as OrderPlace[];

/** The fences an order may name. */
export const ORDER_FENCES = Object.fromEntries(MEADOW_FENCES.map((fence) => [fence.sign, fence])) as Record<FenceSign, (typeof MEADOW_FENCES)[number]>;
const SIGNS = MEADOW_FENCES.map((fence) => fence.sign);

/** One thing to do, in words: "jump over the moon". */
export const stepText = (step: OrderStep) => (step.do === "jump" ? `jump over the ${step.what}` : `stop ${ORDER_PLACES[step.where].words}`);

/** The whole order as it is written: "Jump over the moon." or "First jump over the moon, then stop under the arch." */
export function orderText({ steps }: Order): string {
  const words = steps.map(stepText);
  const text = words.length === 1 ? words[0] : `first ${words.join(", then ")}`;
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}

/** All the places she is at, and none out in the open; the first is the one she is told of. */
export const placesAt = (x: number, z: number): OrderPlace[] => PLACES.filter((id) => ORDER_PLACES[id].inside(x, z));

/** Where Domino stands when a round begins: at the south edge of the meadow, with everything in it before her, a clear way ahead, and the last hedge of the course well to one side. */
export const ORDERS_START = { x: -19.4, z: 48.2, yaw: Math.PI } as const;

export interface OrdersState extends CastleState {
  /** The orders of this round, the one in front of the child, and which of its steps comes next. */
  orders: readonly Order[];
  turn: number;
  step: number;
  /** Domino, with Milo on her back. */
  pony: Pony;
  /** How long she has stood. */
  stood: number;
  /** Whether she has been sent on since the order came. Until then the child may be reading it, and standing somewhere is no wrong answer. */
  sent: boolean;
  /** Where she stood when it was last an answer, or before she was sent on: none of these is a wrong answer until she has left it. */
  at: readonly OrderPlace[];
  /** Since when she has been far off the meadow, or null; and whether the way back is being shown. */
  offSince: number | null;
  astray: boolean;
  /** Which way to steer, as it is shown to one who has lost the way, and since when. */
  shown: Steer | null;
  shownAt: number;
}

export type OrdersEvent =
  | CastleEvent
  | { type: "pony"; event: PonyEvent }
  /** A new order is in front of the child; the first of the round comes with what to do. */
  | { type: "order"; order: Order; first: boolean }
  /** The first of two things is done. */
  | { type: "step"; did: OrderStep }
  /** The whole order is done. */
  | { type: "right"; did: OrderStep; left: number }
  /** Something else was done than what was asked, or the second of two things before the first. */
  | { type: "other"; did: OrderStep }
  | { type: "early"; did: OrderStep }
  /** She is far off the meadow. */
  | { type: "astray"; held?: true };

/** Whether standing where one place asks her to stop is all but standing at the other. */
const near = (a: OrderPlace, b: OrderPlace) => Math.hypot(ORDER_PLACES[a].x - ORDER_PLACES[b].x, ORDER_PLACES[a].z - ORDER_PLACES[b].z) < 5.5;

/** So many different places, no two that follow each other close together. The first is drawn from `first`. */
function places(rng: Rng, count: number, first: readonly OrderPlace[], from: readonly OrderPlace[]): OrderPlace[] {
  const drawn = [pick(rng, first)];
  while (drawn.length < count) {
    const next = shuffle(rng, from).find((id) => !drawn.includes(id) && !near(id, drawn[drawn.length - 1]));
    // Nothing left that is far enough off: begin again.
    if (next) drawn.push(next);
    else drawn.splice(0, drawn.length, pick(rng, first));
  }
  return drawn;
}

const jump = (what: FenceSign): OrderStep => ({ do: "jump", what });
const stop = (where: OrderPlace): OrderStep => ({ do: "stop", where });

/** The orders of a round. */
function deal(level: 1 | 2 | 3, seed: number): Order[] {
  const rng = createRng(seed);
  if (level === 1) return shuffle(rng, [...SIGNS.map(jump), stop("barrel"), stop("hay")]).slice(0, ORDERS.turns[0]).map((step) => ({ steps: [step] }));
  if (level === 2) {
    // One of them is always behind the shed or in front of it, and comes at any place in the round.
    const drawn = places(rng, ORDERS.turns[1], ["shed-front", "shed-behind"], PLACES);
    return (rng() < 0.5 ? drawn : drawn.reverse()).map((where) => ({ steps: [stop(where)] }));
  }
  // The longest name has no room in a sentence of two halves.
  const short = PLACES.filter((id) => id !== "barrel-hay");
  const stops = places(rng, ORDERS.turns[2], short, short);
  const signs = shuffle(rng, SIGNS);
  const turned = randInt(rng, 0, 2);
  return stops.map((where, i) => ({ steps: i === turned || (i !== (turned + 1) % 3 && rng() < 0.5) ? [stop(where), jump(signs[i])] : [jump(signs[i]), stop(where)] }));
}

/** A round of orders, with Domino ready at the edge of the meadow. */
export function startOrders(wanted: number, seed: number, now: number): OrdersState {
  const level = playedRound(wanted);
  const orders = deal(level, seed);
  return {
    ...newCastle(level, seed, now, orders.length),
    orders,
    turn: 0,
    step: 0,
    pony: standingPony(ORDERS_START, { support: supportHeight }),
    stood: 0,
    sent: false,
    at: [],
    offSince: null,
    astray: false,
    shown: null,
    shownAt: -Infinity,
  };
}

export const orderNow = (s: OrdersState): Order => s.orders[s.turn];
/** What is to be done next. */
export const stepNow = (s: OrdersState): OrderStep => s.orders[s.turn].steps[s.step];

/** Where the arrow shows the way to: back to the meadow for one who is far off, or to what the order asks for once help is lit. */
export function ordersGuide(s: OrdersState): { x: number; z: number } | null {
  if (s.astray) return { x: MEADOW.x, z: MEADOW.z };
  if (!s.lit || s.phase !== "play") return null;
  const step = stepNow(s);
  const { x, z } = step.do === "jump" ? ORDER_FENCES[step.what] : ORDER_PLACES[step.where];
  return { x, z };
}

/** Whether the Jump button is lit: once the help is there, while a press will leap the fence that the order asks for. */
export function orderJumpNow(s: OrdersState): boolean {
  const step = stepNow(s);
  const { kart, mind } = s.pony;
  if (!s.lit || s.phase !== "play" || step.do !== "jump" || mind.leap || mind.asked) return false;
  const ahead = hurdleAhead(kart, [ORDER_FENCES[step.what]], Math.max(PONY.close, kart.speed * PONY.ahead));
  return ahead !== null && ahead.near > PONY.late;
}

/** Whether the Go button is lit: while the way is shown and she still stands, unless she stands where she is to stop. */
export function orderGoNow(s: OrdersState): boolean {
  const { kart, mind } = s.pony;
  if (ordersGuide(s) === null || kart.speed >= ORDERS.still || mind.leap) return false;
  const step = stepNow(s);
  return step.do === "jump" || !ORDER_PLACES[step.where].inside(kart.x, kart.z);
}

const same = (a: OrderStep, b: OrderStep) => stepText(a) === stepText(b);

const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

/** Moves the round on to `now`. `reins` is null while the child's hands are busy with something else, when Domino pulls up. */
export function tickOrders(state: OrdersState, now: number, reins: PonyInput | null, world: PonyWorld): { state: OrdersState; events: OrdersEvent[] } {
  if (state.phase === "done") return { state: { ...state, time: now }, events: [] };
  const events: OrdersEvent[] = [];
  let left = Math.min(Math.max(0, now - state.time), MAX_GAP);
  let s = state;
  while (left > 1e-9) {
    const dt = Math.min(left, MAX_STEP);
    left -= dt;
    s = ridden(s, dt, reins, world, events);
  }
  const on = tickCastle(
    s,
    now,
    (t, first): OrdersEvent => ({ type: "order", order: orderNow(t), first }),
    (t) => ({ ...t, turn: t.turn + 1, step: 0, stood: 0, sent: false }),
  );
  events.push(...on.events);
  return { state: strayed(on.state, events), events };
}

/** Whether a place is where the order asks her to stop next. */
function whereAsked(s: OrdersState, x: number, z: number): boolean {
  if (s.phase !== "play") return false;
  const step = stepNow(s);
  return step.do === "stop" && ORDER_PLACES[step.where].inside(x, z);
}

/** Domino a moment on, and whether that was an answer to the order. */
function ridden(s: OrdersState, dt: number, reins: PonyInput | null, world: PonyWorld, events: OrdersEvent[]): OrdersState {
  // Up against the barrel where she was asked to stop, her nose stays where it is until the child lets go of Go.
  const there = whereAsked(s, s.pony.kart.x, s.pony.kart.z);
  const { pony, events: told } = stepPony(s.pony, reins ?? { ...IDLE_REINS, ...halting(s.pony.kart) }, dt, world, reins !== null && !there);
  let on: OrdersState = { ...s, pony };
  for (const event of told) {
    events.push({ type: "pony", event });
    // A leap is over a fence once she is down again.
    if ((event.type !== "land" && event.type !== "over") || event.id === null) continue;
    const fence = MEADOW_FENCES.find((f) => f.id === event.id);
    if (fence) on = did(on, jump(fence.sign), events);
  }
  const { x, z, speed } = pony.kart;
  const here = placesAt(x, z);
  const sent = on.sent || (reins !== null && reins.throttle > 0);
  on = { ...on, sent, at: sent ? on.at.filter((id) => here.includes(id)) : here, stood: reins !== null && !pony.mind.leap && Math.abs(speed) < ORDERS.still ? on.stood + dt : 0 };
  if (on.stood < ORDERS.stood || on.phase !== "play") return on;
  const next = stepNow(on);
  // Where she was asked to stop is right however she came there; anywhere else is only told of when she was sent there.
  const where = next.do === "stop" && here.includes(next.where) ? next.where : here.find((id) => !on.at.includes(id));
  return where === undefined ? on : { ...did(on, stop(where), events), at: here };
}

/** She has jumped something or stopped somewhere: is it what was asked? */
function did(s: OrdersState, what: OrderStep, events: OrdersEvent[]): OrdersState {
  if (s.phase !== "play") return s;
  const { steps } = orderNow(s);
  if (same(what, steps[s.step])) {
    if (s.step + 1 < steps.length) {
      events.push({ type: "step", did: what });
      return { ...stepDone(s), step: s.step + 1, told: s.played };
    }
    events.push({ type: "right", did: what, left: s.need - s.right - 1 });
    return turnDone(s);
  }
  const early = steps.slice(s.step + 1).some((step) => same(step, what));
  // A jump on the way to a place is only for fun, and so is a rest on the way to a jump.
  if (!early && what.do !== steps[s.step].do) return s;
  events.push({ type: early ? "early" : "other", did: what });
  const on = tried(s);
  events.push(...on.events);
  return { ...on.state, told: on.state.played };
}

/** Keeps an eye on whether she is far off the meadow: then the way back is shown, and told again every so often. */
function strayed(s: OrdersState, events: OrdersEvent[]): OrdersState {
  const { x, z } = s.pony.kart;
  const away = Math.hypot(Math.max(0, Math.abs(x - MEADOW.x) - MEADOW.halfX), Math.max(0, Math.abs(z - MEADOW.z) - MEADOW.halfZ));
  if (away <= (s.astray ? 0 : ORDERS.off) || s.phase !== "play") return s.offSince === null ? s : { ...s, offSince: null, astray: false };
  // Out there nothing is said about the order, only about the way back.
  const quiet = events.findIndex((e) => e.type === "remind" || e.type === "glow");
  if (quiet >= 0) events.splice(quiet, 1);
  const offSince = s.offSince ?? s.played;
  const due = s.astray ? s.played - s.told >= TOLD_AGAIN : s.played - offSince >= ORDERS.astrayAfter;
  if (!due && quiet < 0) return { ...s, offSince };
  events.push({ type: "astray" });
  return { ...s, offSince, astray: true, told: s.played };
}

/**
 * Pretend children who play the castle's games, for the tests. The riders of
 * the Gallop go from the one who does everything well to the one who hardly
 * moves; what they do is worked out from what a child can see and nothing
 * else: where the way goes, the next jump, and how fast Domino is going.
 *
 * In Royal Orders one reads well, one muddles things up before getting them
 * right, one goes at a tenth of the speed, and one pulls the reins about at
 * random for a good while first.
 */
import { createRng } from "@/game/core/rng";
import { CASTLE_PARK, courseGround } from "@/game/logic/castleSite";
import { startGallop, tickGallop, type GallopEvent, type GallopState } from "@/game/logic/gallopRace";
import { wrapYaw } from "@/game/logic/kart";
import { IDLE_REINS, PONY, hurdleAhead, type PonyInput } from "@/game/logic/pony";
import { ORDER_FENCES, ORDER_PLACES, startOrders, stepNow, stepText, tickOrders, type OrderPlace, type OrderStep, type OrdersEvent, type OrdersState } from "@/game/logic/royalOrders";
import { MEADOW_FENCES } from "@/game/world/castle/layout";
import { COURSE, courseNearest } from "@/game/world/castle/terrain";
import { bendAt, poseAt } from "@/game/world/track";

export type Rider = (race: GallopState) => PonyInput;

/** Steers for a place on the course a little way ahead, `side` metres to the right of its middle. */
export function steerOn(race: GallopState, side = 0): number {
  const { kart } = race.pony;
  const at = courseNearest(kart.x, kart.z);
  const along = (at?.along ?? race.progress) + 3 + Math.max(0, kart.speed) * 0.45;
  const to = poseAt(COURSE, along);
  const off = wrapYaw(Math.atan2(to.x - to.dirZ * side - kart.x, to.z + to.dirX * side - kart.z) - kart.yaw);
  return Math.max(-1, Math.min(1, -off * 2.6));
}

/** Whether the way bends sharply just ahead. */
const bendComing = (race: GallopState) => [2, 6, 10].some((d) => Math.abs(bendAt(COURSE, race.progress + d)) > 1 / 14.5);

/** The next jump of this race straight ahead, and how many seconds away it is. */
function jumpIn(race: GallopState): number {
  const { kart } = race.pony;
  const next = hurdleAhead(kart, courseGround(race.round - 1).hurdles, 40);
  return next ? next.near / Math.max(0.5, kart.speed) : Infinity;
}

/** Presses Jump `before` seconds ahead of each jump, or as soon as it is in front, with a finger that goes up and down. */
const jumps = (race: GallopState, before: number) => jumpIn(race) < before && race.pony.mind.asked === null && Math.floor(race.played * 10) % 2 === 0;

/** Where there is a gap to ride through: beside the friends just ahead, not behind them. */
function gapAhead(race: GallopState): number {
  const { kart } = race.pony;
  const mine = courseNearest(kart.x, kart.z)?.side ?? 0;
  const near = race.riders.filter((r) => r.progress > race.progress && r.progress < race.progress + 14);
  const room = (side: number) => near.reduce((sum, r) => sum + Math.max(0, 1.9 - Math.abs(r.side - side)), 0) * 3 + Math.abs(side - mine) * 0.3 + Math.abs(side) * 0.15;
  return [-3.4, -2.3, -1.1, 0, 1.1, 2.3, 3.4].reduce((best, side) => (room(side) < room(best) ? side : best), 0);
}

/** Rides as well as can be: flat out, easing off a little for the sharp bends, through the gaps, and every jump in good time. */
export const skilled: Rider = (race) => ({ steer: steerOn(race, gapAhead(race)), throttle: bendComing(race) ? 0.86 : 1, brake: 0, jump: jumps(race, 1) });
/** Holds Go all the way, turns in late, and asks for two jumps out of three. */
export const eager: Rider = (race) => ({ steer: steerOn(race) * 0.8, throttle: 1, brake: 0, jump: Math.floor(race.progress / 60) % 3 !== 0 && jumps(race, 0.7) });
/** Keeps to a canter, and jumps. */
export const steady: Rider = (race) => ({ steer: steerOn(race), throttle: PONY.tops.canter / PONY.tops.gallop, brake: 0, jump: jumps(race, 0.8) });
/** Goes at a tenth of the speed, and never jumps. */
export const slow: Rider = (race) => ({ steer: steerOn(race), throttle: 0.1, brake: 0, jump: false });
/** Rides for four seconds and stands for four, all the way. */
export const halting: Rider = (race) => ({ steer: steerOn(race), throttle: race.played % 8 < 4 ? 1 : 0, brake: race.played % 8 < 4 ? 0 : race.pony.kart.speed > 0 ? 1 : 0, jump: false });
/** Rides well for nine seconds and then stops for fifteen to look about, again and again. */
export const stopping: Rider = (race) => (race.played % 24 < 9 ? skilled(race) : { steer: 0, throttle: 0, brake: race.pony.kart.speed > 0 ? 1 : 0, jump: false });
/** Never touches the reins. */
export const idle: Rider = () => ({ steer: 0, throttle: 0, brake: 0, jump: false });

export interface Ridden {
  race: GallopState;
  events: GallopEvent[];
  /** How long it took, from the word go to the line. */
  took: number;
  /** The furthest any of the others was ahead of Milo. */
  furthest: number;
}

/** Rides a whole race, or `most` seconds of it, looking at it after every step. */
export function rideRace(round: number, seed: number, rider: Rider, { fps = 60, most = 1200, look }: { fps?: number; most?: number; look?: (race: GallopState, events: readonly GallopEvent[]) => void } = {}): Ridden {
  let race = startGallop(round, seed, 0);
  const events: GallopEvent[] = [];
  let furthest = 0;
  let took = 0;
  for (let i = 1; i <= most * fps && race.phase !== "done"; i++) {
    const step = tickGallop(race, i / fps, rider(race), courseGround(race.round - 1));
    race = step.state;
    events.push(...step.events);
    if (race.phase === "race") {
      took += 1 / fps;
      for (const r of race.riders) furthest = Math.max(furthest, r.progress - race.progress);
    }
    look?.(race, step.events);
  }
  return { race, events, took, furthest };
}

/** The ground the riders of Royal Orders find their way over: the meadow and a good way round it, in squares of half a metre. */
const GRID = { x: -48, z: 24, across: 150, down: 90, cell: 0.5 };
let open: Uint8Array | null = null;
function openGround(): Uint8Array {
  if (open) return open;
  open = new Uint8Array(GRID.across * GRID.down);
  for (let k = 0; k < open.length; k++) {
    const [x, z] = [GRID.x + (k % GRID.across) * GRID.cell, GRID.z + Math.floor(k / GRID.across) * GRID.cell];
    const thing = CASTLE_PARK.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.reach + PONY.radius + 0.2);
    const fence = MEADOW_FENCES.some((f) => Math.abs(x - f.x) < f.deep / 2 + 1.3 && Math.abs(z - f.z) < f.half + 1);
    open[k] = thing || fence ? 0 : 1;
  }
  return open;
}
const fields = new Map<string, Int32Array>();
/** How many squares it is from everywhere to a spot, going round what is in the way. */
function wayTo(to: { x: number; z: number }): Int32Array {
  const name = `${to.x.toFixed(1)},${to.z.toFixed(1)}`;
  const known = fields.get(name);
  if (known) return known;
  const ground = openGround();
  const far = new Int32Array(ground.length).fill(1e6);
  const start = Math.round((to.x - GRID.x) / GRID.cell) + Math.round((to.z - GRID.z) / GRID.cell) * GRID.across;
  far[start] = 0;
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i];
    for (const step of [1, -1, GRID.across, -GRID.across]) {
      const n = k + step;
      if (n < 0 || n >= far.length || far[n] < 1e6 || (!ground[n] && far[k] > 2) || Math.abs((n % GRID.across) - (k % GRID.across)) > 1) continue;
      far[n] = far[k] + 1;
      queue.push(n);
    }
  }
  fields.set(name, far);
  return far;
}

/** The reins that bring Domino to a spot and have her stand there. */
function rideTo(state: OrdersState, to: { x: number; z: number }, pace: number): PonyInput {
  const { x, z, yaw, speed } = state.pony.kart;
  const off = Math.hypot(to.x - x, to.z - z);
  if (off < 0.5) return { ...IDLE_REINS, brake: speed > 0.3 ? 1 : 0 };
  // Down the squares towards it, looking a couple of metres ahead.
  const far = wayTo(to);
  let k = Math.round((x - GRID.x) / GRID.cell) + Math.round((z - GRID.z) / GRID.cell) * GRID.across;
  for (let i = 0; i < 5; i++) {
    const beside = [1, -1, GRID.across, -GRID.across, GRID.across + 1, GRID.across - 1, 1 - GRID.across, -1 - GRID.across].map((d) => k + d).filter((n) => n >= 0 && n < far.length);
    const next = beside.reduce((best, n) => (far[n] < far[best] ? n : best), k);
    if (next === k) break;
    k = next;
  }
  const aim = far[k] < 3 ? to : { x: GRID.x + (k % GRID.across) * GRID.cell, z: GRID.z + Math.floor(k / GRID.across) * GRID.cell };
  const turn = wrapYaw(Math.atan2(aim.x - x, aim.z - z) - yaw);
  const most = Math.min(pace, Math.abs(turn) > 0.7 ? 0.08 : 1, (0.7 + off * 0.8) / PONY.tops.gallop);
  return { steer: Math.max(-1, Math.min(1, -turn * 2.6)), throttle: Math.max(0.05, most), brake: speed > most * PONY.tops.gallop + 1.2 ? 1 : 0, jump: false };
}

/** The reins that take her over a fence, from whichever side she is on: up to a place before it, round to face it, and over. */
function rideOver(state: OrdersState, fence: { x: number; z: number; half: number }, pace: number, memory: { facing: boolean; side: number }): PonyInput {
  const { x, z, yaw, speed } = state.pony.kart;
  if (state.pony.mind.leap) return { ...IDLE_REINS, throttle: pace };
  // Once she faces it she goes on over, whichever side of it she is on by then.
  const side = memory.facing ? memory.side : x > fence.x ? 1 : -1;
  const from = { x: fence.x + side * 5, z: fence.z };
  if (Math.hypot(from.x - x, from.z - z) < 0.8) {
    memory.facing = true;
    memory.side = side;
  }
  if (Math.abs(x - fence.x) > 7 || Math.abs(z - fence.z) > 2.2) memory.facing = false;
  if (!memory.facing) return rideTo(state, from, pace);
  const turn = wrapYaw(Math.atan2(-side * 3, (fence.z - z) * 0.5) - yaw);
  if (Math.abs(turn) > 0.25) return { steer: Math.max(-1, Math.min(1, -turn * 2.6)), throttle: 0.05, brake: speed > 1 ? 1 : 0, jump: false };
  return { steer: Math.max(-1, Math.min(1, -turn * 2.6)), throttle: pace, brake: 0, jump: Math.abs(x - fence.x) < 3 && pace > 0.2 && Math.floor(state.played * 10) % 2 === 0 };
}

export type OrdersMood = "deft" | "muddled" | "slow" | "random";

/** The hands of one pretend child, who does what the order says, each in their own way. */
export function ordersHands(mood: OrdersMood, seed = 1): (state: OrdersState) => PonyInput {
  const rng = createRng(seed);
  const memory = { facing: false, side: 1 };
  let muddles = 0;
  let turn = -1;
  let tries = 0;
  let wrong: OrderStep | null = null;
  let pulled: PonyInput = IDLE_REINS;
  let count = 0;
  const pace = mood === "slow" ? 0.1 : 0.4;
  return (state) => {
    if (state.phase !== "play") return { ...IDLE_REINS, brake: state.pony.kart.speed > 0.3 ? 1 : 0 };
    if (mood === "random" && count++ < 3000) {
      if (count % 30 === 1) pulled = { steer: rng() * 2 - 1, throttle: rng() < 0.7 ? rng() : 0, brake: rng() < 0.2 ? 1 : 0, jump: rng() < 0.3 };
      return pulled;
    }
    const step = stepNow(state);
    if (state.turn !== turn) {
      turn = state.turn;
      muddles = mood === "muddled" ? 2 : 0;
      wrong = null;
      tries = 0;
    }
    if (state.tries !== tries) {
      // Told that it was something else: something else again, or at last the right one.
      tries = state.tries;
      if (tries > 0) muddles--;
      wrong = null;
    }
    if (muddles > 0 && !wrong) {
      const others: OrderStep[] = step.do === "jump" ? MEADOW_FENCES.map((f) => ({ do: "jump", what: f.sign })) : (Object.keys(ORDER_PLACES) as OrderPlace[]).map((where) => ({ do: "stop", where }));
      const spot = step.do === "stop" ? ORDER_PLACES[step.where] : null;
      const left = others.filter((o) => stepText(o) !== stepText(step) && !(o.do === "stop" && spot && (state.at.includes(o.where) || Math.hypot(ORDER_PLACES[o.where].x - spot.x, ORDER_PLACES[o.where].z - spot.z) < 6)));
      wrong = left[Math.floor(rng() * left.length)];
    }
    const doing = wrong ?? step;
    if (doing.do === "jump") return rideOver(state, ORDER_FENCES[doing.what], pace, memory);
    return rideTo(state, standAt(doing.where), pace);
  };
}

/** Where she can stand at a place: its middle, or beside it when that is a thing. */
function standAt(where: OrderPlace): { x: number; z: number } {
  const { x, z } = ORDER_PLACES[where];
  if (where === "barrel") return { x, z: z + 2 };
  if (where === "hay") return { x, z: z - 2.4 };
  return { x, z };
}

/** Plays a whole round of Royal Orders. */
export function carryOut(round: number, seed: number, mood: OrdersMood, fps = 60, most = 900): { state: OrdersState; events: OrdersEvent[] } {
  let state = startOrders(round, seed, 0);
  const hands = ordersHands(mood, seed);
  const events: OrdersEvent[] = [];
  for (let i = 1; i <= most * fps && state.phase !== "done"; i++) {
    const step = tickOrders(state, i / fps, hands(state), CASTLE_PARK);
    state = step.state;
    events.push(...step.events);
  }
  return { state, events };
}

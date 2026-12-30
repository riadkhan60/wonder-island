/**
 * Sailing about in Puffin Harbour between the games: the boat's own way of
 * going on and of letting Milo out. Getting in is the kart's (`freeDrive.ts`).
 *
 * A boat cannot be left just anywhere, for Milo does not swim here. Asked to
 * let him out, it sails itself to the nearest landing it can see, ties up
 * there and sets him down on the jetty. It takes a few seconds at most, and
 * nothing can stop it on the way.
 */
import { lerp } from "@/game/core/math";
import { BOAT, mooredBoat, stepBoat, type BoatWater } from "./boat";
import type { DriveEvent, DriveState } from "./freeDrive";
import { halting, wrapYaw, type Kart, type KartInput } from "./kart";
import { seaPath } from "./seaWay";

/** Where a boat can tie up, and where Milo then stands. */
export interface Mooring {
  boat: { x: number; z: number; yaw: number };
  stand: { x: number; y: number; z: number; yaw: number };
}

export const HOMING = {
  /** How fast the boat sails itself to a landing, on the whole, and the moment it takes over and above that to tie up. */
  pace: 6,
  tieUp: 0.9,
  /** However far it is, it is there within this long. */
  longest: 9,
  /** How fast it turns on the way, in radians a second. */
  turn: 2.6,
  /** The share of the way after which it turns to lie along the jetty. */
  settleFrom: 0.6,
  /** The room it needs past its own reach along a straight run to a landing. */
  room: 0.05,
  /** The room it gets itself first when it lies up against something, by at most so many steps, each so long. */
  off: 0.4,
  steps: 8,
  step: 0.4,
  /** How far past a landing's berth, straight on out into the bay, a boat behind a jetty goes round. */
  round: 6,
  /** How near a berth a way that is looked for over the whole water comes before it goes straight in. */
  near: 4,
} as const;

type Spot = { x: number; z: number };

interface Homing {
  /** The way there: from where the boat was, sometimes round the end of a jetty, to its berth. */
  way: readonly Spot[];
  to: number;
  began: number;
  takes: number;
}

/** A boat's state while it sails itself home: the kart's, and where it is going. */
type SailState = DriveState & { homing?: Homing | null };

/** Whether a boat can go straight from a point to a landing. */
function clearRun(water: BoatWater, from: Spot, to: Spot): boolean {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.max(1, Math.ceil(length / 0.5));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (water.edge(lerp(from.x, to.x, t), lerp(from.z, to.z, t)) > -(BOAT.reach + HOMING.room)) return false;
  }
  return true;
}

/** The way off for a boat that lies up against something: a step at a time to where there is more room, until it has enough to set off. */
function wayOff(water: BoatWater, from: Spot): Spot[] {
  const way = [from];
  while (way.length <= HOMING.steps) {
    const at = way[way.length - 1];
    const edge = water.edge(at.x, at.z);
    if (edge <= -(BOAT.reach + HOMING.off)) break;
    const round = Array.from({ length: 16 }, (_, k) => ({ x: at.x + Math.sin((k * Math.PI) / 8) * HOMING.step, z: at.z + Math.cos((k * Math.PI) / 8) * HOMING.step }));
    const best = round.reduce((a, b) => (water.edge(b.x, b.z) < water.edge(a.x, a.z) ? b : a));
    if (water.edge(best.x, best.z) >= edge) break;
    way.push(best);
  }
  return way;
}

const length = (way: readonly Spot[]) => way.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - way[i].x, p.z - way[i].z), 0);

/** A way with every corner cut that can be: from each spot on it straight on to the farthest there is a clear run to. */
function straightened(water: BoatWater, way: readonly Spot[]): Spot[] {
  const out = [way[0]];
  for (let i = 0; i < way.length - 1; ) {
    let next = way.length - 1;
    while (next > i + 1 && !clearRun(water, way[i], way[next])) next--;
    out.push(way[next]);
    i = next;
  }
  return out;
}

/**
 * The shortest way to a landing: straight there where nothing is in between,
 * or round the end of one jetty. From behind more corners than that, as in the
 * cove by the west jetty, it is looked for over the whole water. `clear` is
 * false if there is something in the way of every one, and then it is simply
 * the nearest.
 */
export function wayHome(boat: Spot, water: BoatWater, moorings: readonly Mooring[]): { index: number; way: readonly Spot[]; clear: boolean } {
  const off = wayOff(water, { x: boat.x, z: boat.z });
  const from = off[off.length - 1];
  const lead = off.slice(0, -1);
  const straight = moorings.map((m, index) => ({ index, way: [from, m.boat] as readonly Spot[] })).sort((a, b) => length(a.way) - length(b.way));
  const open = straight.find((run) => clearRun(water, from, run.way[1]));
  if (open) return { index: open.index, way: [...lead, ...open.way], clear: true };
  const ends = moorings.map((m) => ({ x: m.boat.x + Math.sin(m.boat.yaw) * HOMING.round, z: m.boat.z + Math.cos(m.boat.yaw) * HOMING.round })).filter((end) => clearRun(water, from, end));
  const round = ends
    .flatMap((end) => moorings.map((m, index) => ({ index, way: [from, end, m.boat] as readonly Spot[] })))
    .filter((run) => clearRun(water, run.way[1], run.way[2]))
    .sort((a, b) => length(a.way) - length(b.way))[0];
  if (round) return { index: round.index, way: [...lead, ...round.way], clear: true };
  const berths = moorings.map((m) => m.boat);
  const found = moorings
    .map((_, index) => ({ index, way: seaPath(water, berths, index, HOMING.near, from) }))
    .filter((run) => run.way.length > 0)
    .map((run) => ({ ...run, way: straightened(water, run.way) }))
    .sort((a, b) => length(a.way) - length(b.way))[0];
  const run = found ?? straight[0];
  return { index: run.index, way: [...lead, ...run.way], clear: found !== undefined };
}

/** The point so far along a way, and which way it leads there. */
function along(way: readonly Spot[], far: number): Spot & { yaw: number } {
  let left = far;
  for (let i = 0; ; i++) {
    const [a, b] = [way[i], way[i + 1]];
    const run = Math.hypot(b.x - a.x, b.z - a.z);
    if (left > run && i + 2 < way.length) {
      left -= run;
      continue;
    }
    const t = run > 0 ? Math.min(1, left / run) : 1;
    return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), yaw: Math.atan2(b.x - a.x, b.z - a.z) };
  }
}

/** The child asks to get out: the boat sets off for a landing by itself. */
export function leaveBoat(state: DriveState, water: BoatWater, moorings: readonly Mooring[]): { state: DriveState; events: DriveEvent[] } {
  if (state.mode !== "driving") return { state, events: [] };
  const { index, way } = wayHome(state.kart, water, moorings);
  const homing: Homing = { way, to: index, began: state.time, takes: Math.min(HOMING.longest, length(way) / HOMING.pace + HOMING.tieUp) };
  const next: SailState = { ...state, mode: "stopping", homing };
  return { state: next, events: [] };
}

const towards = (yaw: number, aim: number, most: number) => {
  const turn = wrapYaw(aim - yaw);
  return wrapYaw(yaw + Math.max(-most, Math.min(most, turn)));
};

/** The boat on its own way to its landing at `now`. */
function homewards(kart: Kart, homing: Homing, to: Mooring["boat"], now: number, dt: number): { kart: Kart; there: boolean } {
  const t = Math.min(1, (now - homing.began) / homing.takes);
  if (t >= 1) return { kart: mooredBoat(to), there: true };
  // Quick at first and gently slower as it comes in.
  const share = 1 - (1 - t) * (1 - t);
  const far = length(homing.way);
  const { x, z, yaw } = along(homing.way, share * far);
  const heading = far < 1.5 || t > HOMING.settleFrom ? to.yaw : yaw;
  // However far round it still has to come, it lies along the jetty when it gets there.
  const left = Math.max(1e-3, homing.takes - (now - homing.began));
  const most = heading === to.yaw ? Math.max(HOMING.turn, Math.abs(wrapYaw(to.yaw - kart.yaw)) / left) : HOMING.turn;
  const speed = ((2 * (1 - t)) / homing.takes) * far;
  return { kart: { ...mooredBoat({ x, z, yaw: towards(kart.yaw, heading, most * dt) }), speed }, there: false };
}

/** Moves the boat on to `now`: with the child's pedals and wheel, gently to a stop while their hands are busy, or by itself to its landing. */
export function tickSail(state: DriveState, now: number, input: KartInput | null, water: BoatWater, moorings: readonly Mooring[]): { state: DriveState; events: DriveEvent[] } {
  const dt = now - state.time;
  if (state.mode === "parked" || dt <= 0) return { state: { ...state, time: now }, events: [] };
  if (state.mode === "driving") {
    const moved = stepBoat(state.kart, input ?? halting(state.kart), dt, water, true);
    return { state: { ...state, kart: moved.kart, time: now }, events: moved.events.map((event) => ({ type: "kart", event })) };
  }
  const homing = (state as SailState).homing;
  if (!homing) return leaveBoat({ ...state, mode: "driving", time: now }, water, moorings);
  const landing = moorings[homing.to];
  const { kart, there } = homewards(state.kart, homing, landing.boat, now, dt);
  const next: SailState = { kart, mode: there ? "parked" : "stopping", time: now, homing: there ? null : homing };
  return { state: next, events: there ? [{ type: "out", ...landing.stand }] : [] };
}

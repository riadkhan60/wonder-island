/**
 * Plan the Route, with Angus the Moose.
 *
 * The branch line forks, and forks again, to seven little halts, and a
 * parcel is waiting to go to one of them. From the signal box the child lays
 * an arrow for each set of points in turn (Left, Up for straight on, and
 * Right), takes the last one back with Down, and when the arrows are laid
 * sends the train with Go. It does just what the arrows say: that is what a
 * plan is. At another halt than the parcel's it comes back, and the plan is
 * there to be changed.
 *
 * In the first round the first arrow is laid already; in the second the
 * child lays them all; and in the last one of the lines is closed, and the
 * train has to go round another way. Any plan that gets there is a good one.
 */
import { pick, randInt } from "@/game/core/rng";
import { nodeAhead } from "@/game/world/railway/graph";
import { HALT_IDS, RAILS, type HaltId } from "@/game/world/railway/tracks";
import { pointsAhead, standingEngine, type Lever, type PointsWay } from "./railEngine";
import { ROUND, dice, lasted, needsHelp, sinceTick, startClock, type RoundClock } from "./railRound";

export const ROUTE = {
  need: 3,
  /** How fast the parcel train goes, and how long it stands at a halt before the next thing happens. */
  speed: 9,
  stand: 1.6,
} as const;

/** Where every plan begins: the stretch up from the loop to the first points. */
export const ROUTE_START = "stem";

export type RoutePhase = "plan" | "run" | "there" | "lost" | "finish" | "done";
export type RoutePress = "left" | "right" | "up" | "down" | "go";

export interface RouteState extends RoundClock {
  phase: RoutePhase;
  halt: HaltId;
  /** The arrows laid so far, and how many of them were laid for the child and stay. */
  arrows: readonly Lever[];
  given: number;
  /** The line that is closed, in the last round. */
  shut: string | null;
  /** How far along its route the parcel train is, while it runs. */
  run: number;
  asked: readonly HaltId[];
}

export type RouteEvent =
  | { type: "ask"; halt: number; shut: boolean; first: boolean }
  | { type: "lay"; lever: Lever; left: number }
  | { type: "undo" }
  /** There is no line that way; the line that way is closed; the plan is whole already; it is whole, and was tried and went astray; it is not whole yet; or there is no arrow to take back. */
  | { type: "nudge"; why: "no-way" | "shut" | "whole" | "change" | "short" | "empty" }
  | { type: "send" }
  | { type: "right"; halt: number; right: number; need: number }
  /** The train came to another halt than the parcel's. */
  | { type: "slip"; at: number; halt: number }
  | { type: "glow"; press: RoutePress }
  | { type: "finish" }
  | { type: "done"; passed: true };

/** A halt's number, from 1. */
export const haltNumber = (halt: string): number => (HALT_IDS as readonly string[]).indexOf(halt) + 1;

const lines = (shut: string | null) => ({ graph: RAILS, shut: shut ? [shut] : [] });
const waysFrom = (edge: string, shut: string | null): PointsWay[] => pointsAhead(standingEngine({ edge, along: 0 }), lines(shut));

/** The stretches a plan takes the train over, the way up from the loop first. */
export function routeOf(arrows: readonly Lever[], shut: string | null = null): readonly string[] {
  // The pictures ask for the same plan many times a frame, so the last one worked out is kept.
  if (kept && kept.arrows === arrows && kept.shut === shut) return kept.route;
  const route: string[] = [ROUTE_START];
  for (const arrow of arrows) {
    const way = waysFrom(route[route.length - 1], shut).find((one) => one.lever === arrow);
    if (!way) break;
    route.push(way.edge);
  }
  kept = { arrows, shut, route };
  return route;
}
let kept: { arrows: readonly Lever[]; shut: string | null; route: readonly string[] } | null = null;

/** The points a plan has come to, as a node, and the ways on from there: none once it has come to a halt. */
export function planEnd(state: Pick<RouteState, "arrows" | "shut">): { node: string; ways: PointsWay[] } {
  const route = routeOf(state.arrows, state.shut);
  const last = route[route.length - 1];
  return { node: nodeAhead(RAILS, { edge: last, way: 1 }).node, ways: waysFrom(last, state.shut) };
}

/** The arrows from the end of some already laid on to a halt, by the open lines; null if it cannot be reached from there. */
export function arrowsTo(halt: string, shut: string | null, laid: readonly Lever[] = []): Lever[] | null {
  const { node, ways } = planEnd({ arrows: laid, shut });
  if (node === halt) return [];
  for (const way of ways) {
    const rest = arrowsTo(halt, shut, [...laid, way.lever]);
    if (rest) return [way.lever, ...rest];
  }
  return null;
}

type Parcel = Pick<RouteState, "halt" | "shut" | "arrows" | "given">;

function parcel(round: number, seed: number, asked: readonly HaltId[]): Parcel {
  const rng = dice(seed, asked.length);
  const fresh = (halts: readonly HaltId[]) => pick(rng, halts.filter((halt) => !asked.includes(halt)));
  // Three sets of points on the way to each of the first five halts, and two to the last two.
  if (round < 3) {
    const halt = fresh(HALT_IDS.slice(0, 5));
    const first = round === 1 ? arrowsTo(halt, null)!.slice(0, 1) : [];
    return { halt, shut: null, arrows: first, given: first.length };
  }
  // The halts with two ways to them come first, each with the way that is found first closed at its last stretch.
  const twoWays = fresh(asked.length < 2 ? ["halt-4", "halt-6"] : HALT_IDS.slice(0, 5));
  const route = routeOf(arrowsTo(twoWays, null)!);
  const others = Object.keys(RAILS.edges).filter((edge) => edge.includes(">") && !route.includes(edge) && arrowsTo(twoWays, edge) !== null);
  const shut = asked.length < 2 && arrowsTo(twoWays, route[route.length - 1]) ? route[route.length - 1] : others[randInt(rng, 0, others.length - 1)];
  return { halt: twoWays, shut, arrows: [], given: 0 };
}

export function startRoute(round: number, seed: number, now: number): RouteState {
  const clock = startClock(round, seed, now, ROUTE.need);
  const first = parcel(clock.round, seed, []);
  return { ...clock, ...first, phase: "plan", run: 0, asked: [first.halt] };
}

/** How long the plan's route is, from the loop to where it ends. */
export const routeLength = (route: readonly string[]): number => route.reduce((sum, edge) => sum + RAILS.edges[edge].track.length, 0);

/** Where on its route the parcel train is: the stretch, and how far along it. */
export function trainAt(state: Pick<RouteState, "arrows" | "shut" | "run">, back = 0): { edge: string; along: number } {
  let left = Math.max(0, state.run - back);
  const route = routeOf(state.arrows, state.shut);
  for (const edge of route) {
    const { length } = RAILS.edges[edge].track;
    if (left <= length) return { edge, along: left };
    left -= length;
  }
  const edge = route[route.length - 1];
  return { edge, along: RAILS.edges[edge].track.length };
}

export function tickRoute(state: RouteState, now: number): { state: RouteState; events: RouteEvent[] } {
  const events: RouteEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push(ask(s, true));
    s = { ...s, said: true };
  }
  const dt = sinceTick(state, now);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, dt, events);
  return { state: { ...s, time: now }, events };
}

const ask = (state: Pick<RouteState, "halt" | "shut">, first: boolean): RouteEvent => ({
  type: "ask",
  halt: haltNumber(state.halt),
  shut: state.shut !== null,
  first,
});

/** How far short of the end of the line the parcel train stops. */
const STOP_SHORT = 2.3;

function step(state: RouteState, dt: number, events: RouteEvent[]): RouteState {
  switch (state.phase) {
    case "plan": {
      if (!needsHelp(state)) return state;
      const lit = { ...state, lit: true };
      events.push({ type: "glow", press: toward(lit) });
      return lit;
    }
    case "run":
      return ran(state, dt, events);
    case "there": {
      if (!lasted(state, ROUTE.stand)) return state;
      const next = parcel(state.round, state.seed, state.asked);
      events.push(ask(next, false));
      return { ...state, ...next, phase: "plan", run: 0, since: state.played, slips: 0, asked: [...state.asked, next.halt] };
    }
    case "lost":
      // Back at the loop, with the plan still laid, to be changed.
      return lasted(state, ROUTE.stand) ? step({ ...state, phase: "plan", run: 0, since: state.played }, dt, events) : state;
    case "finish":
      if (!lasted(state, ROUND.cheer)) return state;
      events.push({ type: "done", passed: true });
      return { ...state, phase: "done" };
    default:
      return state;
  }
}

function ran(state: RouteState, dt: number, events: RouteEvent[]): RouteState {
  const end = routeLength(routeOf(state.arrows, state.shut)) - STOP_SHORT;
  // Gathering speed at the start, and slowing before the buffers.
  const speed = Math.min(ROUTE.speed, 2 + state.run * 1.5, 1 + (end - state.run) * 1.2);
  const run = Math.min(end, state.run + speed * dt);
  const s = { ...state, run };
  if (run < end - 0.02) return s;
  const { node } = planEnd(state);
  const halt = haltNumber(state.halt);
  if (node !== state.halt) {
    events.push({ type: "slip", at: haltNumber(node), halt });
    return { ...s, phase: "lost", since: s.played, slips: s.slips + 1 };
  }
  const right = s.right + 1;
  events.push({ type: "right", halt, right, need: s.need });
  const on = { ...s, right, since: s.played, lit: false };
  if (right < s.need) return { ...on, phase: "there" };
  events.push({ type: "finish" });
  return { ...on, phase: "finish" };
}

const ARROWS: Record<"left" | "up" | "right", Lever> = { left: -1, up: 0, right: 1 };
const BUTTON = { [-1]: "left", 0: "up", 1: "right" } as const;

/** The button that brings the plan nearer to right: the next arrow, the last one back if it leads astray, or Go. */
function toward(state: RouteState): RoutePress {
  const rest = arrowsTo(state.halt, state.shut, state.arrows);
  if (!rest) return "down";
  return rest.length === 0 ? "go" : BUTTON[rest[0]];
}

export const routeGlow = (state: RouteState): RoutePress | null => (state.lit && state.phase === "plan" ? toward(state) : null);

export function pressRoute(state: RouteState, press: RoutePress): { state: RouteState; events: RouteEvent[] } {
  if (state.phase !== "plan") return { state, events: [] };
  const s = { ...state, since: state.played };
  const nudge = (why: Extract<RouteEvent, { type: "nudge" }>["why"]) => ({ state: s, events: [{ type: "nudge", why } as RouteEvent] });
  const { ways } = planEnd(s);
  if (press === "go") {
    return ways.length > 0 ? nudge("short") : { state: { ...s, phase: "run", run: 0 }, events: [{ type: "send" }] };
  }
  if (press === "down") {
    if (s.arrows.length <= s.given) return nudge("empty");
    return { state: { ...s, arrows: s.arrows.slice(0, -1) }, events: [{ type: "undo" }] };
  }
  if (ways.length === 0) return nudge(s.slips > 0 ? "change" : "whole");
  const lever = ARROWS[press];
  if (!ways.some((way) => way.lever === lever)) {
    const open = waysFrom(routeOf(s.arrows, s.shut)[s.arrows.length], null).some((way) => way.lever === lever);
    return nudge(open ? "shut" : "no-way");
  }
  const laid = { ...s, arrows: [...s.arrows, lever] };
  return { state: laid, events: [{ type: "lay", lever, left: planEnd(laid).ways.length > 0 ? 1 : 0 }] };
}

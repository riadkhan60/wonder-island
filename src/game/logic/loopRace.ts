/**
 * Loop Line Race, with Freddie the Ferret.
 *
 * Milo's green engine goes round the inner loop, and two of Freddie's cousins
 * race him on the fast line outside it: Tansy in yellow Marigold and Teasel in
 * blue Bluebell. The race waits until the child presses Go. A heavy engine
 * takes the bends well only if it is slowed for them in good time, and at the
 * two whistle boards, before the level crossing and before the tunnel, a
 * whistle gets a clear line and a burst of steam; without one the engine
 * eases off until it has seen that the way is clear.
 *
 * The cousins wait a little for an engine that has fallen behind and hurry a
 * little after one that is ahead, so the race is always a race. Whoever
 * comes last is cheered as loudly as whoever comes first.
 */
import { INNER_LOOP, OUTER_LOOP } from "@/game/world/railway/tracks";
import { aheadAlong, nearestOnTrack } from "@/game/world/track";
import { LOOP_LINE, loopAlong, onLoop } from "./railwaySite";
import { bendSpeed, haltingEngine, standingEngine, stepEngine, type Engine, type EngineInput } from "./railEngine";
import { closePace, closest, wantBehind } from "./closeBehind";
import { ROUND, lasted, sinceTick, startClock, type RoundClock } from "./railRound";

export const RACE = {
  /** Laps in each round, and how fast the cousins go on the straights. */
  laps: [2, 2, 3],
  pace: [7.6, 9.2, 9.5],
  /** How much slower they go round a bend, and how quickly they gather speed. */
  bendPace: 0.86,
  accel: 2.2,
  /** How much they hurry or wait, for each metre they are behind or ahead of Milo, and the most they do. */
  wait: 0.05,
  waitMost: 2,
  /** Where Milo starts, from the level crossing, and where each cousin does, ahead of him or behind. */
  start: -9,
  rivals: [
    { id: "marigold", ahead: 6, eager: 1.02 },
    { id: "bluebell", ahead: -6, eager: 0.98 },
  ],
  /** How far before a whistle board's place the whistle still counts. */
  reach: 18,
  /** A clear line: the burst of steam, how long it lasts and the speed it gives. */
  burst: 2.5,
  burstAccel: 2,
  burstTop: 12.5,
  /** Without a whistle the engine eases off to this. */
  ease: 6,
  /** Seconds standing still with nothing pressed before Go lights up. */
  idle: 6,
  /** How many wobbles of a race are spoken of. */
  told: 2,
} as const;

export type RivalId = (typeof RACE.rivals)[number]["id"];
export type BoardPlace = "crossing" | "tunnel";

/** The two whistle boards, by how far round the loop each stands: a whistle counts from `reach` before it. */
export const WHISTLE_BOARDS: readonly { place: BoardPlace; at: number }[] = [
  // At the end of the bend before the tunnel, so that a clear line is a straight one.
  { place: "tunnel", at: nearestOnTrack(INNER_LOOP, -54, -31)!.along },
  { place: "crossing", at: nearestOnTrack(INNER_LOOP, -18, 38)!.along },
];

export interface Rival {
  id: RivalId;
  /** How far it has run since the start, in Milo's metres: as many laps as Milo's loop is long. */
  run: number;
  speed: number;
}

export type RacePhase = "ready" | "race" | "finish" | "done";

export interface LoopRaceState extends RoundClock {
  phase: RacePhase;
  engine: Engine;
  /** How far Milo has run since the start. */
  run: number;
  rivals: readonly Rival[];
  /** Milo's place, from 1 to 3; once he is home it is the place he came in. */
  place: number;
  /** The board whose whistle has been given on this lap, and the board he is coming to, if any. */
  whistled: BoardPlace | null;
  board: BoardPlace | null;
  /** Until when there is a burst of steam, in seconds played. */
  burst: number;
  easing: boolean;
  /** How often she has wobbled in this race. */
  wobbles: number;
}

export type LoopRaceEvent =
  /** Everyone is at the start, waiting for Milo to press Go. */
  | { type: "ready"; laps: number }
  | { type: "go" }
  | { type: "whistle" }
  /** She took a bend too fast and wobbled. Only the first times is there a word about it: after that it would be nagging. */
  | { type: "wobble"; told: boolean }
  /** A whistle at a board: the line is clear. */
  | { type: "clear"; place: BoardPlace }
  /** No whistle at a board: the engine eases off. */
  | { type: "ease"; place: BoardPlace }
  /** Milo has gone round once more, with `left` laps to go. */
  | { type: "lap"; lap: number; left: number }
  /** Milo has gone past somebody, or somebody past him. */
  | { type: "place"; place: number; up: boolean }
  | { type: "finish"; place: number }
  | { type: "done"; passed: true };

const LAP = INNER_LOOP.length;

/** Milo's place among the engines. */
function placeOf(run: number, rivals: readonly Rival[]): number {
  return 1 + rivals.filter((rival) => rival.run > run).length;
}

export function startLoopRace(round: number, seed: number, now: number): LoopRaceState {
  const clock = startClock(round, seed, now, 0);
  const rivals = RACE.rivals.map(({ id, ahead }) => ({ id, run: ahead, speed: 0 }));
  return {
    ...clock,
    need: RACE.laps[clock.round - 1],
    phase: "ready",
    engine: standingEngine(onLoop(RACE.start)),
    run: 0,
    rivals,
    place: placeOf(0, rivals),
    whistled: null,
    board: null,
    burst: 0,
    easing: false,
    wobbles: 0,
  };
}

/** Where a cousin's engine is along the outer loop, from the level crossing. */
export function rivalAlong(rival: Pick<Rival, "run">): number {
  const share = (RACE.start + rival.run) / LAP;
  return (((share % 1) + 1) % 1) * OUTER_LOOP.length;
}

/** The board Milo is coming to, if he is near enough for his whistle to count. */
function boardAt(along: number): BoardPlace | null {
  for (const board of WHISTLE_BOARDS) {
    const left = aheadAlong(INNER_LOOP, along, board.at);
    if (left >= 0 && left <= RACE.reach) return board.place;
  }
  return null;
}

export function tickLoopRace(state: LoopRaceState, now: number, input: EngineInput): { state: LoopRaceState; events: LoopRaceEvent[] } {
  const events: LoopRaceEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ready", laps: s.need });
    s = { ...s, said: true };
  }
  const dt = sinceTick(state, now);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, dt, input, events);
  return { state: { ...s, time: now }, events };
}

function step(state: LoopRaceState, dt: number, input: EngineInput, events: LoopRaceEvent[]): LoopRaceState {
  let s = state;
  if (s.phase === "done") return s;
  if (s.phase === "finish") {
    s = { ...s, engine: stepEngine(s.engine, haltingEngine(s.engine), dt, LOOP_LINE).engine, rivals: rolled(s, dt) };
    if (!lasted(s, ROUND.cheer)) return s;
    events.push({ type: "done", passed: true });
    return { ...s, phase: "done" };
  }
  if (s.phase === "ready" && input.throttle > 0.1) {
    events.push({ type: "go" });
    s = { ...s, phase: "race", since: s.played };
  }
  if (input.throttle > 0.1 || input.brake > 0.1) s = { ...s, since: s.played };
  s = drivenOn(s, dt, input, events);
  return s.phase === "race" ? raced(s, dt, events) : s;
}

/** Milo's own engine: the child's levers, the burst of steam and the easing off. */
function drivenOn(state: LoopRaceState, dt: number, input: EngineInput, events: LoopRaceEvent[]): LoopRaceState {
  const before = loopAlong(state.engine)!;
  // The wheel does nothing here: there are no points on the loop while it is raced on.
  const hands: EngineInput = { ...input, steer: 0, throttle: state.easing ? 0 : input.throttle, brake: state.easing ? 0.6 : input.brake };
  const moved = stepEngine(state.engine, hands, dt, LOOP_LINE);
  const engine = { ...moved.engine };
  let whistled = false;
  let wobbles = state.wobbles;
  for (const event of moved.events) {
    if (event.type === "whistle") {
      whistled = true;
      events.push({ type: "whistle" });
    } else if (event.type === "wobble") {
      wobbles++;
      events.push({ type: "wobble", told: wobbles <= RACE.told });
    }
  }
  if (state.played < state.burst && input.throttle > 0.1 && input.brake <= 0.1 && !engine.wobbling) {
    const top = Math.min(RACE.burstTop, bendSpeed(LOOP_LINE.graph, engine.edge, engine.along));
    if (engine.speed < top) engine.speed = Math.min(top, engine.speed + RACE.burstAccel * dt);
  }
  const along = loopAlong(engine)!;
  const run = state.run + aheadAlong(INNER_LOOP, before, along);
  return boards({ ...state, engine, run, wobbles, easing: state.easing && engine.speed > RACE.ease }, along, whistled, events);
}

/** The whistle boards: a whistle in good time, or an engine that goes past without one. */
function boards(state: LoopRaceState, along: number, whistled: boolean, events: LoopRaceEvent[]): LoopRaceState {
  const board = boardAt(along);
  let s = state;
  if (board && whistled && s.whistled !== board && s.phase === "race") {
    events.push({ type: "clear", place: board });
    s = { ...s, whistled: board, burst: s.played + RACE.burst };
  }
  if (s.board && !board && s.phase === "race") {
    // Past the board: the next one starts afresh.
    if (s.whistled !== s.board && s.engine.speed > RACE.ease) {
      events.push({ type: "ease", place: s.board });
      s = { ...s, easing: true };
    }
    s = { ...s, whistled: null };
  }
  return board === s.board ? s : { ...s, board };
}

/** The cousins a moment on: at their own pace, a little quicker behind Milo and a little slower ahead of him. In the first round one of them keeps close behind him. */
function rolled(state: LoopRaceState, dt: number): Rival[] {
  const close = state.round === 1 && state.phase === "race" ? closest(state.run, state.rivals.map((rival) => rival.run)) : -1;
  return state.rivals.map((rival, i) => {
    const along = (((RACE.start + rival.run) % LAP) + LAP) % LAP;
    const at = onLoop(along);
    const inBend = bendSpeed(LOOP_LINE.graph, at.edge, at.along) !== Infinity;
    const lead = rival.run - state.run;
    const hurry = Math.max(-RACE.waitMost, Math.min(RACE.waitMost, -lead * RACE.wait));
    const home = state.phase === "finish" && rival.run >= state.need * LAP + 12;
    let aim = home ? 0 : (RACE.pace[state.round - 1] * RACE.rivals[i].eager + hurry) * (inBend ? RACE.bendPace : 1);
    if (i === close) aim = closePace(aim, -lead, wantBehind(state.played, state.need * LAP - state.run), state.engine.speed, RACE.burstTop);
    const speed = rival.speed < aim ? Math.min(aim, rival.speed + RACE.accel * dt) : Math.max(aim, rival.speed - RACE.accel * dt);
    return { ...rival, speed, run: rival.run + speed * dt };
  });
}

function raced(state: LoopRaceState, dt: number, events: LoopRaceEvent[]): LoopRaceState {
  const rivals = rolled(state, dt);
  const place = placeOf(state.run, rivals);
  if (place !== state.place) events.push({ type: "place", place, up: place < state.place });
  const laps = Math.max(0, Math.floor(state.run / LAP));
  const s: LoopRaceState = { ...state, rivals, place };
  if (laps <= s.right) return s;
  if (laps < s.need) {
    events.push({ type: "lap", lap: laps, left: s.need - laps });
    return { ...s, right: laps };
  }
  events.push({ type: "finish", place });
  return { ...s, right: s.need, phase: "finish", since: s.played };
}

/**
 * What the child might do now, lit up on the screen: brake in good time for a
 * bend before anything else, whistle at a board, or press Go when nothing has been touched for
 * a while.
 */
export function raceGlow(state: LoopRaceState): "go" | "brake" | "whistle" | null {
  if (state.phase !== "ready" && state.phase !== "race") return null;
  const { engine } = state;
  if (engine.speed > 0) {
    // As far ahead as it would take to slow for the bend, and a moment's thought more.
    const track = LOOP_LINE.graph.edges[engine.edge].track;
    const ahead = Math.min(track.length, engine.along + engine.speed * 0.5 + 5);
    if (engine.speed > bendSpeed(LOOP_LINE.graph, engine.edge, ahead) + 0.3) return "brake";
  }
  if (state.board && state.whistled !== state.board && state.phase === "race") return "whistle";
  return engine.speed < 0.5 && state.played - state.since >= RACE.idle ? "go" : null;
}

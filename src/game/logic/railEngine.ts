/**
 * How a steam engine drives.
 *
 * An engine has a Go lever, a brake that backs it up once it is standing, a
 * lever for the points and a whistle. It is heavy: it gathers speed slowly
 * and takes a while to stop, which is what the railway's games are about. The
 * rails do the steering. At a set of points the lever says which way to go,
 * and unless the child says otherwise that is straight on. A bend taken too
 * fast makes the engine wobble and slow right down, and nothing worse. It
 * always stops by itself before the end of a line, and standing on a
 * turntable it turns round.
 *
 * These are rules only: where an engine is after a moment. They know nothing
 * of the island, of drawing or of sound.
 */
import { nodeAhead, waysOn, type RailGraph, type RailWay } from "@/game/world/railway/graph";
import { bendAt, poseAt, type TrackPose } from "@/game/world/track";
import type { KartInput } from "./kart";

/** The engine's levers: those of a kart, and the whistle. The wheel is the lever of the points. */
export interface EngineInput extends KartInput {
  whistle?: boolean;
}

/** How an engine drives, in metres and seconds. */
export const ENGINE = {
  /** The fastest it goes, how quickly it gets there, how it slows by itself, and how firmly it brakes. */
  top: 11,
  accel: 2.4,
  coast: 0.7,
  brake: 5,
  /** Backing up: its speed, and how long the brake is held at a standstill first. */
  reverseTop: 3.5,
  reverseWait: 0.25,
  /** A bend is good for the square root of this times its radius; anything gentler than `straight` is no bend. */
  bendGrip: 4.2,
  straight: 1 / 40,
  /** How far over that speed it may go before it wobbles, and the share of it the wobble slows it to. */
  bendSlack: 0.5,
  wobbleTo: 0.5,
  /** How far its middle stops from the end of a line. */
  stopShort: 2.3,
  /** How long the turntable takes to turn it round. */
  turnTime: 3,
  /** How far the lever is pushed to move the points. */
  leverPush: 0.5,
  /** How far along a stretch it is looked at to tell which way it goes, and how far aside it lies there if it is not straight on. */
  look: 5,
  aside: 0.4,
} as const;

/** Which way a set of points sends the engine, as seen from its cab: -1 left, 0 straight on, 1 right. */
export type Lever = -1 | 0 | 1;

export interface Engine {
  /** The stretch its middle is on, how far along it, and which way along it the engine faces. */
  edge: string;
  along: number;
  way: 1 | -1;
  /** Along the way it faces; less than nothing when it backs up. */
  speed: number;
  /** The way the lever is set for the next points, and whether it is being pushed, so that one push moves it one notch. */
  lever: Lever;
  pushed: boolean;
  /** How far round the turntable has turned it, from 0 to 1. */
  turn: number;
  /** How long the brake has been held at a standstill. */
  held: number;
  /** Slowing down after a wobble; and whether it has wobbled in this bend already. */
  wobbling: boolean;
  shaken: boolean;
  /** Whether the whistle's cord is being pulled, so that one pull is one whistle. */
  blowing: boolean;
}

export type EngineEvent =
  | { type: "whistle" }
  /** It went over a set of points, or a join in the rails. */
  | { type: "points" }
  /** The lever was moved to another way. */
  | { type: "lever"; lever: Lever }
  /** It took a bend too fast. */
  | { type: "wobble" }
  /** It stopped by itself at the end of a line. */
  | { type: "end"; node: string }
  /** Between the games: Go has been held for a while at the end of a line, where it does nothing. */
  | { type: "buffers" }
  /** The turntable starts to turn, and has turned it right round. */
  | { type: "turning" }
  | { type: "turned" };

/** The lines an engine runs on; stretches in `shut` are closed to it, and it goes past them as if they were not there. */
export interface Rails {
  graph: RailGraph;
  shut?: readonly string[];
}

/** An engine standing at a place on the rails. */
export function standingEngine(at: { edge: string; along: number; way?: 1 | -1 }): Engine {
  return {
    edge: at.edge,
    along: at.along,
    way: at.way ?? 1,
    speed: 0,
    lever: 0,
    pushed: false,
    turn: 0,
    held: 0,
    wobbling: false,
    shaken: false,
    blowing: false,
  };
}

/** The longest step taken in one go, and the longest pause made up for. */
const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

const SPOT: TrackPose = { x: 0, y: 0, z: 0, dirX: 0, dirZ: 1, climb: 0 };

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Where an engine's middle is, and which way it points: 0 is south (+z), a quarter turn is east (+x). */
export function enginePose(engine: Engine, graph: RailGraph): { x: number; z: number; yaw: number } {
  const pose = poseAt(graph.edges[engine.edge].track, engine.along, SPOT);
  return { x: pose.x, z: pose.z, yaw: Math.atan2(pose.dirX * engine.way, pose.dirZ * engine.way) + Math.PI * smooth(engine.turn) };
}

/** The way along its stretch that the engine is moving, or would move if it set off forwards. */
const heading = (engine: Engine): 1 | -1 => (engine.speed < 0 ? (-engine.way as 1 | -1) : engine.way);

/** A way on at a set of points, and which way it goes from the cab. */
export interface PointsWay extends RailWay {
  lever: Lever;
}

/** The ways on at the next join, from left to right as seen from the cab: more than one at a set of points, none at the end of a line. */
export function pointsAhead(engine: Engine, rails: Rails): PointsWay[] {
  const way = heading(engine);
  const { graph } = rails;
  const track = graph.edges[engine.edge].track;
  const end = poseAt(track, way === 1 ? track.length : 0);
  // Ahead for the cab, which when it backs up is behind it.
  const faceX = end.dirX * engine.way;
  const faceZ = end.dirZ * engine.way;
  return waysOn(graph, { edge: engine.edge, way }, rails.shut)
    .map((on) => {
      const next = graph.edges[on.edge].track;
      const spot = poseAt(next, on.way === 1 ? ENGINE.look : next.length - ENGINE.look);
      // Right of the way the cab faces is (-faceZ, faceX).
      const right = (spot.x - end.x) * -faceZ + (spot.z - end.z) * faceX;
      const lever: Lever = Math.abs(right) < ENGINE.aside ? 0 : right > 0 ? 1 : -1;
      return { ...on, lever, right };
    })
    .sort((a, b) => a.right - b.right)
    .map(({ edge, way: along, lever }) => ({ edge, way: along, lever }));
}

/** The way the points send the engine: the one the lever is set for or, where there is none, the one nearest to it. */
export function chosenWay(engine: Engine, rails: Rails): PointsWay | null {
  let best: PointsWay | null = null;
  for (const way of pointsAhead(engine, rails)) {
    if (!best || Math.abs(way.lever - engine.lever) < Math.abs(best.lever - engine.lever)) best = way;
  }
  return best;
}

/** How fast a stretch may be taken at a spot along it without a wobble. */
export function bendSpeed(graph: RailGraph, edge: string, along: number): number {
  const { track } = graph.edges[edge];
  // A bend is measured over three units, which must all be on the stretch.
  const spot = Math.max(1.5, Math.min(track.length - 1.5, along));
  const bend = Math.abs(bendAt(track, spot));
  return bend < ENGINE.straight ? Infinity : Math.sqrt(ENGINE.bendGrip / bend);
}

/** How far the engine can still go along its stretch the way it is heading before the line ends; Infinity where it goes on. */
function roomLeft(engine: Engine, way: 1 | -1, rails: Rails): number {
  if (waysOn(rails.graph, { edge: engine.edge, way }, rails.shut).length > 0) return Infinity;
  const { track } = rails.graph.edges[engine.edge];
  const left = way === 1 ? track.length - engine.along : engine.along;
  const node = rails.graph.nodes[nodeAhead(rails.graph, { edge: engine.edge, way }).node];
  return Math.max(0, left - (node.turntable ? 0 : ENGINE.stopShort));
}

/** True where the engine stands in the middle of a turntable, its front to the end of the line. */
export function onTurntable(engine: Engine, rails: Rails): boolean {
  if (engine.speed !== 0) return false;
  const { node } = nodeAhead(rails.graph, { edge: engine.edge, way: engine.way });
  return rails.graph.nodes[node].turntable === true && roomLeft(engine, engine.way, rails) < 0.02;
}

/** Whether the engine stands at the end of a line it cannot go on from, however long Go is held: before a pair of buffers, not on a turntable. */
export function atBuffers(engine: Engine, rails: Rails): boolean {
  return engine.speed === 0 && engine.turn === 0 && roomLeft(engine, engine.way, rails) < 0.02 && !onTurntable(engine, rails);
}

/** Whether an engine has come to rest. */
export const engineAtRest = (engine: Engine): boolean => engine.speed === 0 && engine.turn === 0;

/**
 * The levers that pull an engine up by itself, whichever way it is rolling:
 * the brake while it goes forwards and the go lever while it backs, since an
 * engine that backs with its brake held only backs on.
 */
export function haltingEngine(engine: Pick<Engine, "speed">): EngineInput {
  return { steer: 0, throttle: engine.speed < 0 ? 1 : 0, brake: engine.speed > 0 ? 1 : 0 };
}

const toward = (value: number, target: number, by: number) => (value < target ? Math.min(target, value + by) : Math.max(target, value - by));

/** The engine a moment on, with what happened. A long pause is not made up for. */
export function stepEngine(engine: Engine, input: EngineInput, dt: number, rails: Rails): { engine: Engine; events: EngineEvent[] } {
  const events: EngineEvent[] = [];
  let left = Math.min(Math.max(0, dt), MAX_GAP);
  let e = hands(engine, input, rails, events);
  while (left > 1e-9) {
    const step = Math.min(left, MAX_STEP);
    e = moved(e, input, step, rails, events);
    left -= step;
  }
  return { engine: e, events };
}

/** The lever and the whistle, each once for every push. */
function hands(engine: Engine, input: EngineInput, rails: Rails, events: EngineEvent[]): Engine {
  const blowing = input.whistle === true;
  if (blowing && !engine.blowing) events.push({ type: "whistle" });
  const pushed = Math.abs(input.steer) >= ENGINE.leverPush;
  let { lever } = engine;
  if (pushed && !engine.pushed) {
    const ways = pointsAhead(engine, rails).map((way) => way.lever);
    const at = chosenWay(engine, rails)?.lever ?? 0;
    // One notch over, to the next way there is on that side.
    const side = Math.sign(input.steer);
    const over = ways.filter((way) => (way - at) * side > 0).sort((a, b) => (a - b) * side);
    if (over.length > 0) {
      lever = over[0];
      events.push({ type: "lever", lever });
    }
  }
  if (blowing === engine.blowing && pushed === engine.pushed && lever === engine.lever) return engine;
  return { ...engine, blowing, pushed, lever };
}

function moved(engine: Engine, input: EngineInput, dt: number, rails: Rails, events: EngineEvent[]): Engine {
  if (engine.turn > 0) return turned(engine, dt, events);
  if (input.throttle > 0.1 && input.brake <= 0.1 && onTurntable(engine, rails)) {
    events.push({ type: "turning" });
    return turned(engine, dt, events);
  }
  const e = { ...engine };
  const limit = bendSpeed(rails.graph, e.edge, e.along);
  pull(e, input, dt, limit, events);
  if (e.speed === 0) return e;

  // The end of a line: slowed in good time, whatever the levers say, and stopped before it.
  const way = heading(e);
  const room = roomLeft(e, way, rails);
  if (room !== Infinity) {
    const most = Math.sqrt(2 * ENGINE.brake * 0.6 * room);
    if (Math.abs(e.speed) > most) e.speed = Math.sign(e.speed) * most;
    if (room < 0.01 || Math.abs(e.speed) * dt >= room) {
      e.along += way * room;
      e.speed = 0;
      e.held = 0;
      if (engine.speed !== 0) events.push({ type: "end", node: nodeAhead(rails.graph, { edge: e.edge, way }).node });
      return e;
    }
  }
  return along(e, e.speed * dt, rails, events);
}

/** The go lever, the brake, and the bend the engine is in. */
function pull(e: Engine, input: EngineInput, dt: number, limit: number, events: EngineEvent[]): void {
  if (limit === Infinity) {
    e.shaken = false;
    e.wobbling = false;
  } else if (!e.shaken && Math.abs(e.speed) > limit + ENGINE.bendSlack) {
    e.shaken = true;
    e.wobbling = true;
    events.push({ type: "wobble" });
  }
  if (input.brake > 0.1) {
    if (e.speed > 0) {
      e.speed = toward(e.speed, 0, ENGINE.brake * input.brake * dt);
      e.held = 0;
    } else {
      e.held += dt;
      if (e.held >= ENGINE.reverseWait) e.speed = toward(e.speed, -ENGINE.reverseTop, ENGINE.accel * input.brake * dt);
    }
  } else {
    e.held = 0;
    if (e.speed < 0 && input.throttle > 0.1) e.speed = toward(e.speed, 0, ENGINE.brake * dt);
    else if (input.throttle > 0.1 && !e.wobbling) {
      const top = Math.min(ENGINE.top, limit);
      if (e.speed < top) e.speed = toward(e.speed, top, ENGINE.accel * input.throttle * dt);
      else e.speed = toward(e.speed, top, ENGINE.coast * dt);
    } else e.speed = toward(e.speed, 0, ENGINE.coast * dt);
  }
  if (e.wobbling) {
    const slow = limit * ENGINE.wobbleTo;
    if (Math.abs(e.speed) > slow) e.speed = toward(e.speed, Math.sign(e.speed) * slow, ENGINE.brake * dt);
    else e.wobbling = false;
  }
}

/** The engine moved along the rails, over any join it comes to and the way the points are set. */
function along(engine: Engine, distance: number, rails: Rails, events: EngineEvent[]): Engine {
  const e = { ...engine, along: engine.along + distance * engine.way };
  const { track } = rails.graph.edges[e.edge];
  const over = e.along > track.length ? e.along - track.length : e.along < 0 ? -e.along : 0;
  if (over === 0) return e;
  const next = chosenWay(engine, rails);
  // There is always a way on here: at the end of a line the engine has stopped already.
  if (!next) return { ...e, along: Math.max(0, Math.min(track.length, e.along)), speed: 0 };
  const onto = rails.graph.edges[next.edge].track;
  events.push({ type: "points" });
  return {
    ...e,
    edge: next.edge,
    along: next.way === 1 ? over : onto.length - over,
    way: (engine.speed < 0 ? -next.way : next.way) as 1 | -1,
    lever: 0,
  };
}

/** The turntable turning: it goes right round by itself once it has begun, and then the engine faces back down the line. */
function turned(engine: Engine, dt: number, events: EngineEvent[]): Engine {
  const turn = engine.turn + dt / ENGINE.turnTime;
  if (turn < 1) return { ...engine, turn };
  events.push({ type: "turned" });
  return { ...engine, turn: 0, way: -engine.way as 1 | -1 };
}

/** How far it takes to stop from a speed, with the brake full on. */
export function stoppingDistance(speed: number): number {
  return (speed * speed) / (2 * ENGINE.brake);
}

/**
 * Driving the steam engine about between the games at Whistle Junction, by
 * the same rules as the kart and the digger: hop in when standing by it, hop
 * out at any moment (it is pulled up first), and it stays where it stopped.
 * What differs is that it runs on rails, so where it is comes from them. And
 * a line can end: a small child with Go held at the buffers of a siding is
 * told of the brake, and if Go is all they know, the engine rolls back to the
 * points by itself, and down another line.
 */
import { hopIn, setDownSpot, type DriveEvent, type DriveState, type LineEnded } from "./freeDrive";
import { parkedKart, type Kart, type KartWorld } from "./kart";
import { atBuffers, engineAtRest, enginePose, haltingEngine, pointsAhead, standingEngine, stepEngine, type Engine, type EngineInput, type Rails } from "./railEngine";

export const BUFFERS = {
  /** Go held this long at the end of a line, and the child is told of the brake. */
  tell: 1.5,
  /** Held for this long all the same, long enough for that to be heard and tried, and the engine rolls back by itself. */
  roll: 5,
  /** The brake is lit until the engine is this far from where it stood. */
  clear: 4,
} as const;

/** The lines an engine runs on, the ground beside them, and where on them it waits for Milo. */
export interface EngineLine {
  rails: Rails;
  ground: KartWorld;
  home: { edge: string; along: number; way: 1 | -1 };
  /** Whether an engine faces the way from which none of the points can be taken, so that it could only go round and round. */
  backToFront?: (engine: Engine) => boolean;
}

/** Where an engine is, in the terms the rest of the game knows a vehicle by: its place on the ground, the way it points and its speed. */
export function engineKart(engine: Engine, line: Pick<EngineLine, "rails" | "ground">): Kart {
  return { ...parkedKart(enginePose(engine, line.rails.graph), line.ground), speed: engine.speed };
}

/** An engine standing on the rails with nobody in it: at its home, or wherever it was left. */
export function waitingEngine(line: EngineLine, now: number, engine: Engine = standingEngine(line.home)): DriveState {
  const still: Engine = { ...engine, speed: 0, turn: 0, wobbling: false, blowing: false, pushed: false };
  return { kart: engineKart(still, line), mode: "parked", time: now, engine: still };
}

/** An engine with Milo already at its levers: the one a game has just left him in, facing the way he can drive it anywhere. */
export function drivenEngine(given: Engine, line: EngineLine, now: number): DriveState {
  const engine: Engine = line.backToFront?.(given) ? { ...given, way: -given.way as 1 | -1, speed: 0 } : given;
  return { kart: engineKart(engine, line), mode: "driving", time: now, engine };
}

/** Milo climbs in. An engine that stands back to front turns itself round first, just as on the turntable. */
export function climbIn(state: DriveState, line: EngineLine, now: number): { state: DriveState; events: DriveEvent[] } {
  const step = hopIn(state, now);
  const { engine } = step.state;
  if (step.events.length === 0 || !engine || !line.backToFront?.(engine)) return step;
  return { state: { ...step.state, engine: { ...engine, turn: 0.001 } }, events: [...step.events, { type: "engine", event: { type: "turning" } }] };
}

function steppedDown(state: DriveState, line: EngineLine, events: DriveEvent[]): DriveState {
  events.push({ type: "out", ...setDownSpot(state.kart, line.ground) });
  return { ...state, mode: "parked" };
}

/** The child asks to get down: at once from a standing engine, and otherwise as soon as it has been pulled up. */
export function hopDown(state: DriveState, line: EngineLine): { state: DriveState; events: DriveEvent[] } {
  if (state.mode !== "driving" || !state.engine) return { state, events: [] };
  if (!engineAtRest(state.engine)) return { state: { ...state, mode: "stopping" }, events: [] };
  const events: DriveEvent[] = [];
  return { state: steppedDown(state, line, events), events };
}

/** The levers of an engine that rolls back by itself. */
const BACKING: EngineInput = { steer: 0, throttle: 0, brake: 1 };
const onlyGo = (input: EngineInput) => input.throttle > 0.1 && input.brake <= 0.1;

/** What there is to remember of the end of a line after another moment there, or on the way back from it; nothing once the engine is well clear of it. */
function atEnd(was: LineEnded | undefined, now: DriveState, input: EngineInput, dt: number, line: EngineLine, events: DriveEvent[]): LineEnded | undefined {
  const { x, z } = now.kart;
  const engine = now.engine!;
  const go = onlyGo(input);
  if (atBuffers(engine, line.rails)) {
    // Go let go of and pressed again counts on from where it was: a small hand taps as often as it holds.
    const held = (was?.held ?? 0) + (go ? dt : 0);
    if (held === 0) return undefined;
    if (held >= BUFFERS.tell && (was?.held ?? 0) < BUFFERS.tell) events.push({ type: "engine", event: { type: "buffers" } });
    return { x, z, held, back: go && held >= BUFFERS.roll };
  }
  if (!was) return undefined;
  // Rolling back by itself it goes on until there is another way to take from there, for as long as only Go is held.
  const back = was.back && go && pointsAhead({ ...engine, speed: 0 }, line.rails).length < 2;
  return back || Math.hypot(x - was.x, z - was.z) < BUFFERS.clear ? { ...was, back } : undefined;
}

/** Whether the brake is what helps now: the engine stands at the end of a line, or has not come far from it yet. */
export const brakeHelps = (state: DriveState | null): boolean => state?.ended !== undefined && state.ended.held >= BUFFERS.tell && Math.hypot(state.kart.x - state.ended.x, state.kart.z - state.ended.z) < BUFFERS.clear;

/** Moves the engine on to `now`. `input` is null while the child's hands are busy with something else, when it pulls up by itself. */
export function tickEngine(state: DriveState, now: number, input: EngineInput | null, line: EngineLine): { state: DriveState; events: DriveEvent[] } {
  const dt = now - state.time;
  if (state.mode === "parked" || dt <= 0 || !state.engine) return { state: { ...state, time: now }, events: [] };
  const driven = state.mode === "driving" && input !== null;
  const hand = !driven ? haltingEngine(state.engine) : state.ended?.back && onlyGo(input) ? BACKING : input;
  const { engine, events: happened } = stepEngine(state.engine, hand, dt, line.rails);
  const events: DriveEvent[] = happened.map((event) => ({ type: "engine", event }));
  const on: DriveState = { ...state, engine, kart: engineKart(engine, line), time: now };
  const ended = driven ? atEnd(state.ended, on, input, dt, line, events) : undefined;
  if (ended) on.ended = ended;
  else delete on.ended;
  // Come back to the points by itself, it takes another way than the one it has just been down.
  if (state.ended?.back && engine.edge !== state.engine.edge) {
    const other = pointsAhead({ ...engine, speed: 0 }, line.rails).find((way) => way.edge !== state.engine!.edge);
    if (other) on.engine = { ...engine, lever: other.lever };
  }
  if (state.mode === "stopping" && engineAtRest(engine)) return { state: steppedDown(on, line, events), events };
  return { state: on, events };
}

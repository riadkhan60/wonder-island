/**
 * Driving the steam engine about between the games at Whistle Junction, by
 * the same rules as the kart and the digger: hop in when standing by it, hop
 * out at any moment (it is pulled up first), and it stays where it stopped.
 * What differs is that it runs on rails, so where it is comes from them.
 */
import { setDownSpot, type DriveEvent, type DriveState } from "./freeDrive";
import { parkedKart, type Kart, type KartWorld } from "./kart";
import { engineAtRest, enginePose, haltingEngine, standingEngine, stepEngine, type Engine, type EngineInput, type Rails } from "./railEngine";

/** The lines an engine runs on, the ground beside them, and where on them it waits for Milo. */
export interface EngineLine {
  rails: Rails;
  ground: KartWorld;
  home: { edge: string; along: number; way: 1 | -1 };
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

/** An engine with Milo already at its levers: the one a game has just left him in. */
export function drivenEngine(engine: Engine, line: EngineLine, now: number): DriveState {
  return { kart: engineKart(engine, line), mode: "driving", time: now, engine };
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

/** Moves the engine on to `now`. `input` is null while the child's hands are busy with something else, when it pulls up by itself. */
export function tickEngine(state: DriveState, now: number, input: EngineInput | null, line: EngineLine): { state: DriveState; events: DriveEvent[] } {
  const dt = now - state.time;
  if (state.mode === "parked" || dt <= 0 || !state.engine) return { state: { ...state, time: now }, events: [] };
  const hand = state.mode === "driving" && input ? input : haltingEngine(state.engine);
  const { engine, events: happened } = stepEngine(state.engine, hand, dt, line.rails);
  const events: DriveEvent[] = happened.map((event) => ({ type: "engine", event }));
  const on: DriveState = { ...state, engine, kart: engineKart(engine, line), time: now };
  if (state.mode === "stopping" && engineAtRest(engine)) return { state: steppedDown(on, line, events), events };
  return { state: on, events };
}

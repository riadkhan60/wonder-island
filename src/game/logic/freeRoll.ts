/**
 * Rolling about at Lantern Fair between the games: Milo's ball, with the
 * kart's rules for getting in and out (`freeDrive.ts`) and its own way of
 * moving (`ball.ts`).
 *
 * Milo runs inside it for as long as the child holds "go". Asked to let him
 * out it stops at once, on any slope and however fast it was going, and he
 * steps down beside it. It then stands where it is until he comes back.
 */
import { HOLD, rollSpeed, stepBall, type BallWorld } from "./ball";
import { setDownSpot, type DriveEvent, type DriveState } from "./freeDrive";
import type { Kart, KartInput } from "./kart";

const atRest = (ball: Kart) => rollSpeed(ball) === 0 && !ball.airborne;

/** The ball standing where it is, and Milo on his feet beside it. */
function steppedDown(state: DriveState, world: BallWorld, events: DriveEvent[]): DriveState {
  events.push({ type: "out", ...setDownSpot(state.kart, world) });
  return { ...state, mode: "parked" };
}

/** The child asks to get out: at once from a ball that stands still, and otherwise as soon as it has stopped. */
export function leaveBall(state: DriveState, world: BallWorld): { state: DriveState; events: DriveEvent[] } {
  if (state.mode !== "driving") return { state, events: [] };
  if (!atRest(state.kart)) return { state: { ...state, mode: "stopping" }, events: [] };
  const events: DriveEvent[] = [];
  return { state: steppedDown(state, world, events), events };
}

/**
 * Moves the ball on to `now`. `input` is the child's pedals and wheel, or
 * null while their hands are busy with something else, when it stops and
 * waits, even on the side of a hill.
 */
export function tickRoll(state: DriveState, now: number, input: KartInput | null, world: BallWorld): { state: DriveState; events: DriveEvent[] } {
  const dt = now - state.time;
  if (state.mode === "parked" || dt <= 0) return { state: { ...state, time: now }, events: [] };
  const moved = stepBall(state.kart, state.mode === "driving" && input ? input : HOLD, dt, world, true);
  const events: DriveEvent[] = moved.events.map((event) => ({ type: "kart", event }));
  const on: DriveState = { ...state, kart: moved.kart, time: now };
  if (state.mode === "stopping" && atRest(moved.kart)) return { state: steppedDown(on, world, events), events };
  return { state: on, events };
}

/**
 * Driving the hover racer about in Cogwheel City between the games: its own
 * way of going on, and of letting Milo out. Getting in is the kart's
 * (`freeDrive.ts`).
 *
 * He can get out at any moment and anywhere, also in the middle of the canal,
 * which is shallow enough to stand in: the racer is pulled up first, however
 * fast it was going or sliding, and then he is set down on his feet beside it.
 */
import { setDownSpot, type DriveEvent, type DriveState } from "./freeDrive";
import { asHover, stepHover, type HoverInput, type HoverWorld } from "./hover";
import { halting, type Kart, type KartWorld } from "./kart";

/** Whether a racer has come to rest: neither going nor sliding, and down from its hop. */
const atRest = (kart: Kart) => kart.speed === 0 && !kart.airborne && asHover(kart).drift === 0;

/** The racer parked where it stands, and Milo on his feet beside it. */
function steppedOut(state: DriveState, ground: KartWorld): { state: DriveState; event: DriveEvent } {
  return { state: { ...state, mode: "parked" }, event: { type: "out", ...setDownSpot(state.kart, ground) } };
}

/** The child asks to get out: at once of a racer that stands, and otherwise as soon as it has pulled up. */
export function leaveHover(state: DriveState, ground: KartWorld): { state: DriveState; events: DriveEvent[] } {
  if (state.mode !== "driving") return { state, events: [] };
  if (!atRest(state.kart)) return { state: { ...state, mode: "stopping" }, events: [] };
  const out = steppedOut(state, ground);
  return { state: out.state, events: [out.event] };
}

/** Moves the racer on to `now`: as the child drives it, or pulling up by itself while their hands are busy or Milo is getting out. */
export function tickHover(state: DriveState, now: number, input: HoverInput | null, world: HoverWorld, ground: KartWorld): { state: DriveState; events: DriveEvent[] } {
  const dt = now - state.time;
  // A parked racer stands where it is: it is not moved on at all, so it cannot drift.
  if (state.mode === "parked" || dt <= 0) return { state: { ...state, time: now }, events: [] };
  const moved = stepHover(state.kart, state.mode === "driving" && input ? input : stopping(state.kart), dt, world, state.mode === "driving");
  const events: DriveEvent[] = moved.events.map((event) => ({ type: "hover", event }));
  const on: DriveState = { ...state, kart: moved.hover, time: now };
  if (state.mode !== "stopping" || !atRest(moved.hover)) return { state: on, events };
  const out = steppedOut(on, ground);
  return { state: out.state, events: [...events, out.event] };
}

/** The pedals that bring a racer to rest: the kart's, and the brake for one that only slides sideways. */
function stopping(kart: Kart): HoverInput {
  return kart.speed === 0 && asHover(kart).drift !== 0 ? { steer: 0, throttle: 0, brake: 1 } : halting(kart);
}

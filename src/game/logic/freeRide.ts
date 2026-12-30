/**
 * Riding Domino about between the games: her own way of going on, and of
 * letting Milo down. Getting up on her back is the kart's way of getting in
 * (`freeDrive.ts`).
 *
 * She pulls up by herself whenever the child's hands are busy with something
 * else, comes down from a leap before she stops, and never sets Milo down in
 * deep water, inside anything or out of reach of her. Then she stands where
 * she is until he comes back.
 */
import { setDownSpot, type DriveEvent, type DriveState } from "./freeDrive";
import { halting, type KartInput, type KartWorld } from "./kart";
import { RESTING, gaitOf, stepPony, type Pony, type PonyWorld } from "./pony";

/** What the child's hands do: as with a kart, and the word to jump. */
export type Reins = KartInput & { jump?: boolean };

/** Domino as she stands or goes: what a game told nothing of she makes up from her pace. */
function ponyOf(state: DriveState): Pony {
  return { kart: state.kart, mind: state.pony ?? { ...RESTING, gait: gaitOf(state.kart.speed) } };
}

const atRest = ({ kart, mind }: Pony) => kart.speed === 0 && !mind.leap;

/** Milo on his feet beside her, and she standing where she is. */
function down(state: DriveState, ground: KartWorld, events: DriveEvent[]): DriveState {
  events.push({ type: "out", ...setDownSpot(state.kart, ground) });
  return { ...state, mode: "parked" };
}

/** The child asks to get down: at once if she stands, and otherwise as soon as she has pulled up. */
export function getDown(state: DriveState, ground: KartWorld): { state: DriveState; events: DriveEvent[] } {
  if (state.mode !== "driving") return { state, events: [] };
  if (!atRest(ponyOf(state))) return { state: { ...state, mode: "stopping" }, events: [] };
  const events: DriveEvent[] = [];
  return { state: down(state, ground, events), events };
}

/** Moves her on to `now`: as the reins say, or to a stand while the child's hands are busy or Milo is getting down. */
export function tickRiding(state: DriveState, now: number, input: Reins | null, park: PonyWorld, ground: KartWorld): { state: DriveState; events: DriveEvent[] } {
  const dt = now - state.time;
  if (state.mode === "parked" || dt <= 0) return { state: { ...state, time: now }, events: [] };
  const hands = state.mode === "driving" ? input : null;
  const moved = stepPony(ponyOf(state), hands ? { ...hands, jump: hands.jump ?? false } : { ...halting(state.kart), jump: false }, dt, park, hands !== null);
  // A key held down all the while a friend was talking is no new word to jump.
  const mind = hands ? moved.pony.mind : { ...moved.pony.mind, held: true };
  const events: DriveEvent[] = moved.events.map((event) => ({ type: "pony", event }));
  const on: DriveState = { ...state, kart: moved.pony.kart, pony: mind, time: now };
  if (state.mode === "stopping" && atRest(moved.pony)) return { state: down(on, ground, events), events };
  return { state: on, events };
}

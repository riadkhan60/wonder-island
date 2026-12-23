/** Playing Lantern Fair's five standing games in tests, the way their hub does it: a tick at a time, with a move between ticks. */
import type { QuayState } from "@/game/logic/quayGame";

export interface Turned<S> {
  state: S;
  events: { type: string }[];
}
export type Ticked<S> = (state: S, now: number) => Turned<S>;

/** Lets a game run on by itself. `step` is how long a frame lasts. */
export function waitOn<S extends QuayState>(tick: Ticked<S>, state: S, seconds: number, step = 0.1): Turned<S> & { at: { type: string; at: number }[] } {
  let s = state;
  const events: { type: string }[] = [];
  const at: { type: string; at: number }[] = [];
  for (let i = 0; i < Math.round(seconds / step); i++) {
    const next = tick(s, s.time + step);
    s = next.state;
    for (const event of next.events) {
      events.push(event);
      at.push({ ...event, at: s.played - state.played });
    }
  }
  return { state: s, events, at };
}

/** Lets a game run on until it is so, or until so many seconds are over. */
export function waitUntil<S extends QuayState>(tick: Ticked<S>, state: S, so: (state: S) => boolean, seconds = 60, step = 0.1): Turned<S> {
  let s = state;
  const events: { type: string }[] = [];
  for (let i = 0; i < Math.round(seconds / step) && !so(s); i++) {
    const next = tick(s, s.time + step);
    s = next.state;
    events.push(...next.events);
  }
  return { state: s, events };
}

/**
 * Plays to the end with the moves the help would light, whether it is lit or
 * not: `move` is given the game as it would be with its help lit. It moves
 * whenever `free` says that the game is waiting for the child.
 */
export function playOut<S extends QuayState>(tick: Ticked<S>, state: S, free: (state: S) => boolean, move: (lit: S) => Turned<S>, step = 0.1): Turned<S> & { moves: number; seconds: number } {
  let s = state;
  const events: { type: string }[] = [];
  let moves = 0;
  let seconds = 0;
  let rest = 0;
  while (seconds < 900 && s.phase !== "done") {
    const next = tick(s, s.time + step);
    s = next.state;
    seconds += step;
    rest += step;
    events.push(...next.events);
    if (rest >= 0.6 && free(s)) {
      const lit = s.lit;
      const moved = move({ ...s, lit: true });
      s = { ...moved.state, lit: moved.state.lit && lit };
      events.push(...moved.events);
      moves++;
      rest = 0;
    }
  }
  return { state: s, events, moves, seconds };
}

export const typesOf = (events: readonly { type: string }[]): string[] => events.map((e) => e.type);

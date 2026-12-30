/**
 * Lets the tune step back while somebody speaks. Not every browser says when a
 * line begins and ends, so it is looked often whether one is being said.
 */
import { audio } from "./audio";
import { voice } from "./voice";

const LOOK_MS = 100;
/** So long nobody must have spoken before the tune comes back: short lines come one after another, and it must not go up and down with each. */
export const HOLD_MS = 1500;

/** Looks from now on. Returns what ends it. */
export function connectSaid(): () => void {
  let silent = HOLD_MS;
  const timer = setInterval(() => {
    silent = voice.talking ? 0 : silent + LOOK_MS;
    audio.setSaid(silent < HOLD_MS);
  }, LOOK_MS);
  return () => {
    clearInterval(timer);
    audio.setSaid(false);
  };
}

/** What is remembered of this visit alone, and never saved: which games were begun, so that no friend explains one twice. */
import type { PuzzleId } from "@/game/logic/progression";

export const visit = {
  begun: new Set<PuzzleId>(),
  /** The game that is being played, or was just now, if it had not been finished before: once it is, its friend says what there is to do next. */
  playing: null as PuzzleId | null,
};

export function forgetVisit(): void {
  visit.begun.clear();
  visit.playing = null;
}

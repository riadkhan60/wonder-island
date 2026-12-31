import { gameEvents } from "@/game/state/events";
import { isInputBlocked, useGameStore } from "@/game/state/gameStore";

/**
 * Tells what word of help is to be seen: each new one, and null as soon as it
 * is not needed any more, because Milo sets out to what a child has touched
 * or because a card comes up. Returns how to stop.
 */
export function followTips(show: (line: string | null) => void): () => void {
  const stops = [
    gameEvents.on("tip", ({ line }) => show(line)),
    gameEvents.on("touched", ({ kind }) => {
      if (kind !== "milo") show(null);
    }),
    useGameStore.subscribe((state) => {
      if (isInputBlocked(state)) show(null);
    }),
  ];
  return () => {
    for (const stop of stops) stop();
  };
}

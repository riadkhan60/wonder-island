"use client";

import { useEffect } from "react";
import { useGameStore } from "@/game/state/gameStore";

/** The veil takes half a second to close; the world underneath is swapped only after that. */
const TAKE_OFF_MS = 560;
/** Even the quickest flight lasts this long, so the screen never just flickers. */
const SHORTEST_FLIGHT_MS = 1800;
/** The new world draws its first pictures under the veil before it lifts. */
const SETTLE_MS = 400;
const LOOK_EVERY_MS = 100;

/**
 * Flies the balloon once the game says Milo has taken off: waits until the
 * veil has closed, swaps the world, and lands when the new one can be seen.
 */
export function useBalloonFlight(): void {
  const flight = useGameStore((state) => state.flight);

  useEffect(() => {
    if (!flight) return;
    const started = performance.now();
    let readyAt: number | null = null;
    let watch = 0;

    const depart = window.setTimeout(() => {
      const game = useGameStore.getState();
      if (!game.travel(flight)) {
        // The way there closed while the balloon was rising: Milo is set down where he was.
        game.land();
        return;
      }
      watch = window.setInterval(() => {
        const now = performance.now();
        if (!useGameStore.getState().worldReady) {
          readyAt = null;
          return;
        }
        readyAt ??= now;
        if (now - started >= SHORTEST_FLIGHT_MS && now - readyAt >= SETTLE_MS) {
          window.clearInterval(watch);
          useGameStore.getState().land();
        }
      }, LOOK_EVERY_MS);
    }, TAKE_OFF_MS);

    return () => {
      window.clearTimeout(depart);
      window.clearInterval(watch);
    };
  }, [flight]);
}

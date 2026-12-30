"use client";

import { useEffect } from "react";
import { useGameStore } from "@/game/state/gameStore";
import { flyTo, watchRide } from "./balloonFlight";

/** Whether the child's device asks for less motion. */
const calm = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Flies the balloon once the game says Milo has taken off. Where he is seen to
 * hop in, that comes first; then the veil closes and the world is swapped; and
 * when the new one can be seen, he is seen to come down with the balloon.
 */
export function useBalloonFlight(): void {
  const flight = useGameStore((state) => state.flight);
  /** Which way the balloon is to be seen going with him. */
  const ride = useGameStore((state) => (state.aloft?.seen ? state.aloft.way : null));
  const rises = ride === "up";

  useEffect(() => (flight && !rises ? flyTo(flight, calm()) : undefined), [flight, rises]);
  useEffect(() => (ride ? watchRide(window, calm()) : undefined), [ride]);
}

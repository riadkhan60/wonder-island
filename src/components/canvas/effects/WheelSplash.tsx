"use client";

import { useEffect } from "react";
import { gameEvents } from "@/game/state/events";
import { spawnBurst } from "./particleBus";

const DROPS = ["#ffffff", "#d3f0fd", "#9fdcf6"] as const;

/**
 * The drops that fly up where a vehicle is driven up to deep water. The game
 * sends one splash for a push into the sea, however long it lasts, so there is
 * one puff of drops to go with the sound.
 */
export function WheelSplash() {
  useEffect(() => {
    const drops = ({ x, z }: { x: number; z: number }) =>
      spawnBurst({ x, y: 0.15, z, count: 16, colors: DROPS, speed: 2, lift: 2.4, gravity: 8, life: 0.7, size: 0.2 });
    const offs = [
      gameEvents.on("kart-event", (event) => event.type === "splash" && drops(event)),
      gameEvents.on("hover-event", (event) => event.type === "splash" && drops(event)),
    ];
    return () => offs.forEach((off) => off());
  }, []);
  return null;
}

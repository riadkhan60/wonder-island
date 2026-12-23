"use client";

import { useFrame } from "@react-three/fiber";
import { carouselAngle } from "@/game/logic/fairRides";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { fairView } from "./fairView";
import { turnWheel } from "./turning";

/** Before Milo's own frame, so that everything he rides on is where it belongs by the time he is put on it. */
const BEFORE_MILO = -60;

/** Runs what moves at the fair, each frame before anything of it is drawn. */
export function FairRunner() {
  useFrame((_, rawDelta) => {
    const game = useGameStore.getState();
    const dt = game.phase === "paused" ? 0 : Math.min(rawDelta, 0.1);
    turnWheel(fairView.wheel, null, dt);
    fairView.carousel = carouselAngle(game.fairRide, runtime.time);
  }, BEFORE_MILO);
  return null;
}

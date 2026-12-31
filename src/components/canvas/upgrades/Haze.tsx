"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { smoothstep } from "@/game/core/math";
import { useGameStore, type GameState } from "@/game/state/gameStore";
import { hazeOf } from "../lib/haze";
import { useUpgrades } from "../lib/useUpgrades";
import type { WorldLook } from "../worlds/types";
import { AIRS, airOf, type Air, type AirPlace } from "./airs";
import { layHaze, reachBetween, tellAir } from "./hazeShader";

type Look = Pick<WorldLook, "sky" | "light" | "fogRange">;

/** So many seconds the haze takes to draw back when a race begins, and to come again afterwards. */
const DRAWS_BACK = 2.5;

/** Whether one looks far ahead: in a game that is played out in the world, at the wheel, in the air, over the sea and on the wide field. */
export function looksFar({ activity, drive, shimmer, chapter }: Pick<GameState, "activity" | "drive" | "shimmer" | "chapter">): boolean {
  if (activity || chapter?.stage === "sea" || chapter?.stage === "field") return true;
  return (drive !== null && drive.mode !== "parked") || shimmer?.mode === "flying" || shimmer?.mode === "landing";
}

/** The haze that lies over the ground, thicker or thinner and in the colours of the place. */
function OverTheGround({ air, look, strength }: { air: Air; look: Look; strength: 1 | 2 }) {
  const numbers = useMemo(() => airOf(air, look), [air, look]);
  /** How far it has drawn back, from 0 to 1. */
  const back = useRef(0);

  useLayoutEffect(() => {
    layHaze(true);
    return () => layHaze(false);
  }, []);

  useLayoutEffect(() => {
    back.current = looksFar(useGameStore.getState()) ? 1 : 0;
    tellAir(numbers, strength);
    reachBetween(numbers, back.current);
  }, [numbers, strength]);

  useFrame((_, delta) => {
    const to = looksFar(useGameStore.getState()) ? 1 : 0;
    if (back.current === to) return;
    const step = delta / DRAWS_BACK;
    back.current = to ? Math.min(1, back.current + step) : Math.max(0, back.current - step);
    reachBetween(numbers, smoothstep(0, 1, back.current));
  });

  // How thick it is, is told in another way: three itself only knows a haze that is the same all the way up.
  return <fogExp2 attach="fog" args={[hazeOf(look.sky.horizon), 0]} />;
}

/** The haze of a place. As it always was, it hides the end of the sea; and in the new look it lies over the ground besides. */
export function Haze({ place, look }: { place: AirPlace; look: Look }) {
  const { volumetricFog } = useUpgrades();
  const air = AIRS[place];
  if (volumetricFog && air) return <OverTheGround air={air} look={look} strength={volumetricFog} />;
  return <fog attach="fog" args={[hazeOf(look.sky.horizon), look.fogRange[0], look.fogRange[1]]} />;
}

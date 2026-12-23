"use client";

import { useMemo } from "react";
import { create } from "zustand";
import {
  QUALITY_PRESETS,
  detectQualityTier,
  readDeviceHints,
  type QualityPreset,
  type QualityTier,
} from "@/game/config/quality";
import type { ActivityGame } from "@/game/logic/activities";
import { useSettingsStore } from "@/game/state/settingsStore";

const TIERS: readonly QualityTier[] = ["low", "medium", "high"];

interface PerformanceState {
  /** How many tiers "auto" has stepped down because the device was struggling. */
  drop: number;
  stepDown: () => void;
}

/** Remembers when automatic quality had to lower itself during this visit. */
export const usePerformanceStore = create<PerformanceState>()((set) => ({
  drop: 0,
  stepDown: () => set((state) => ({ drop: Math.min(TIERS.length - 1, state.drop + 1) })),
}));

/** Shaders and shadow maps are still being prepared for the first few seconds. */
const WARM_UP_SECONDS = 6;

/**
 * Whether slow frames, `now` seconds into the visit and with this action game
 * on, tell that the device cannot keep up. They do not while the game is slow
 * for a reason of its own: in the first seconds, and while the Canyon Cup
 * gets its racers ready on the grid, which takes a good part of every frame.
 */
export function slowFramesCount(now: number, game: ActivityGame | null): boolean {
  if (now <= WARM_UP_SECONDS) return false;
  return !(game?.id === "laps" && game.state.phase === "ready");
}

/** The graphics preset in use right now. */
export function useQuality(): QualityPreset {
  const setting = useSettingsStore((state) => state.quality);
  const drop = usePerformanceStore((state) => state.drop);
  return useMemo(() => {
    if (setting !== "auto") return QUALITY_PRESETS[setting];
    const detected = TIERS.indexOf(detectQualityTier(readDeviceHints()));
    return QUALITY_PRESETS[TIERS[Math.max(0, detected - drop)]];
  }, [setting, drop]);
}

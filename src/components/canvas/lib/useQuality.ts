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

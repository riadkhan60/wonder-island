"use client";

import { strengthsOf, type Strengths } from "@/game/config/graphics";
import { useSettingsStore } from "@/game/state/settingsStore";
import { useQuality } from "./useQuality";

/** How strong each of the graphics upgrades is right now. The same object comes back for as long as nothing changes. */
export function useUpgrades(): Strengths {
  const { tier } = useQuality();
  const graphics = useSettingsStore((state) => state.graphics);
  return strengthsOf(tier, graphics);
}

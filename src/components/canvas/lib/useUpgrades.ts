"use client";

import { strengthsOf, type Strengths } from "@/game/config/graphics";
import { useSettingsStore } from "@/game/state/settingsStore";
import { useRung } from "./useQuality";

/** How strong each of the graphics upgrades is right now. The same object comes back for as long as nothing changes. */
export function useUpgrades(): Strengths {
  const { tier, most } = useRung();
  const graphics = useSettingsStore((state) => state.graphics);
  return strengthsOf(tier, graphics, most);
}

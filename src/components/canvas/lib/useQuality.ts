"use client";

import { useMemo } from "react";
import type { Destination } from "@/game/chapter/chapter";
import { ladder, type Rung } from "@/game/config/graphics";
import {
  QUALITY_PRESETS,
  detectQualityTier,
  readDeviceHints,
  type QualityPreset,
  type QualitySetting,
} from "@/game/config/quality";
import type { ActivityGame } from "@/game/logic/activities";
import { usePictureStore } from "@/game/state/pictureStore";
import { useSettingsStore } from "@/game/state/settingsStore";

/**
 * Whether the frame rate is watched: only where the picture sets itself and
 * can still be made easier. While the balloon flies it is not: behind
 * the clouds a whole island is put together, as fast as it goes. It is watched
 * afresh from when the balloon lands, so that nothing of that is counted.
 */
export const isWatched = (setting: QualitySetting, canGoDown: boolean, flight: Destination | null): boolean => setting === "auto" && canGoDown && flight === null;

/** With fewer frames a second than this the device cannot keep up; and with fewer than that even while something is being got ready in the background, which takes a part of every frame. */
const TOO_FEW = { usual: 38, working: 24 } as const;
export const tooFewFrames = (working: boolean): number => (working ? TOO_FEW.working : TOO_FEW.usual);

/** How many steps to take at once where there are only so many frames a second and `needed` would be enough. It takes seconds to find out that one step was not enough, and with the new look there are more of them. */
export const rungsDown = (frames: number, needed: number, newLook: boolean): number => (newLook && frames < needed / 2 ? 2 : 1);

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

/** The level of pictures right now, how much of the new look there may be on it, and whether there is anything easier the game could go down to by itself. */
export function useRung(): Rung & { canGoDown: boolean } {
  const setting = useSettingsStore((state) => state.quality);
  const newLook = useSettingsStore((state) => state.graphics.newLook);
  const drop = usePictureStore((state) => state.drop);
  return useMemo(() => {
    if (setting !== "auto") return { tier: setting, most: 2, canGoDown: false };
    const steps = ladder(detectQualityTier(readDeviceHints()), newLook);
    const at = Math.min(drop, steps.length - 1);
    return { ...steps[at], canGoDown: at < steps.length - 1 };
  }, [setting, newLook, drop]);
}

/** The graphics preset in use right now. */
export const useQuality = (): QualityPreset => QUALITY_PRESETS[useRung().tier];

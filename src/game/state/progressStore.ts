/**
 * Saved progress, and the world Milo is in. Kept in the browser on this device
 * only (see deviceStorage).
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { createProgress, describeRewards, hasStarted, type Progress, type RewardEvent } from "@/game/logic/progression";
import { WORLD_IDS, type World, type WorldId } from "@/game/world/types";
import { getWorld, setActiveWorld } from "@/game/world/worlds";
import { deviceStorage } from "./deviceStorage";
import { PROGRESS_STORAGE_KEY, SAVE_VERSION, sanitizeProgress, sanitizeWorld } from "./save";

interface ProgressState {
  progress: Progress;
  /** The world Milo is in. */
  world: WorldId;
  /** Applies a pure change and returns what the player earned from it. */
  apply: (change: (progress: Progress) => Progress) => RewardEvent[];
  /** Moves the save to another world. The game store decides whether Milo may go. */
  travel: (world: WorldId) => void;
  reset: () => void;
}

interface SavedState {
  progress?: unknown;
  world?: unknown;
}

export const useProgressStore = create<ProgressState>()(
  persist(
    (set, get) => ({
      progress: createProgress(),
      world: "forest",
      apply: (change) => {
        const before = get().progress;
        const after = change(before);
        if (after === before) return [];
        set({ progress: after });
        return describeRewards(before, after);
      },
      travel: (world) => set({ world }),
      reset: () => set({ progress: createProgress(), world: "forest" }),
    }),
    {
      name: PROGRESS_STORAGE_KEY,
      version: SAVE_VERSION,
      storage: createJSONStorage(() => deviceStorage),
      partialize: (state) => ({ progress: state.progress, world: state.world }),
      // Saves are rebuilt field by field, so a damaged or old save can never break the game.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as SavedState;
        return { ...current, progress: sanitizeProgress(saved.progress), world: sanitizeWorld(saved.world) };
      },
      // Old saves keep their shape here; `merge` recognises and converts them.
      migrate: (persisted) => persisted as SavedState,
    },
  ),
);

// Game code outside React asks `activeWorld()`, so keep it in step with the save.
setActiveWorld(useProgressStore.getState().world);
useProgressStore.subscribe((state) => setActiveWorld(state.world));

/** The world Milo is in, for components. They draw again when he travels. */
export function useWorld(): World {
  return getWorld(useProgressStore((state) => state.world));
}

/** True once the player has done anything worth continuing, in any world. */
export function hasSavedProgress(progress: Progress): boolean {
  const { home, field } = progress.chapter;
  return WORLD_IDS.some((id) => hasStarted(progress, id)) || home.length > 0 || field.followed || field.pictures > 0 || field.open !== "";
}

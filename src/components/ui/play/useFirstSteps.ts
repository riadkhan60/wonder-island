"use client";

import { useEffect } from "react";
import { voice } from "@/game/audio/voice";
import { handsOn } from "@/game/input/input";
import { FIRST_STEPS, howToWalk, waitForSteps, type Waiting } from "@/game/logic/firstSteps";
import { gameEvents } from "@/game/state/events";
import { hasSavedProgress, useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { useSettingsStore } from "@/game/state/settingsStore";
import type { WorldId } from "@/game/world/types";

/** How often is looked how he does, in seconds. */
const LOOK_EVERY = 0.25;

/** Kept outside the page: a card over the game must not begin the wait anew. */
let waiting: Waiting = { stood: 0, told: 0 };

/**
 * True while whoever plays has never walked with Milo and is to be shown how:
 * nothing is saved, and he has not gone his first few steps. Meanwhile it is
 * said how, twice, if he only stands there. `onFoot` is false while something
 * else is steered, or nothing is.
 */
export function useFirstSteps(world: WorldId, touch: boolean, onFoot: boolean): boolean {
  const walked = useSettingsStore((state) => state.walked);
  const saved = useProgressStore((state) => hasSavedProgress(state.progress));
  const teach = !walked && !saved && onFoot;

  useEffect(() => {
    if (!teach) return;
    const { player } = runtime;
    let { x, z } = player;
    const timer = window.setInterval(() => {
      // Where he goes by himself, to what has been touched, nobody has steered him yet.
      if (runtime.errand) ({ x, z } = player);
      if (Math.hypot(player.x - x, player.z - z) >= FIRST_STEPS.walked) {
        useSettingsStore.getState().update({ walked: true });
        return;
      }
      const next = waitForSteps(waiting, LOOK_EVERY, handsOn() || voice.talking, runtime.errand !== null);
      waiting = next;
      if (next.tell) gameEvents.emit("tip", { line: howToWalk(world, touch) });
    }, LOOK_EVERY * 1000);
    return () => window.clearInterval(timer);
  }, [teach, world, touch]);

  return teach;
}

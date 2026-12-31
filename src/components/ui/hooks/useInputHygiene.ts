"use client";

import { useEffect } from "react";
import { resetInput, takeKeysUpAgain } from "@/game/input/input";
import { isInputBlocked, useGameStore } from "@/game/state/gameStore";
import { takeThumbsUpAgain } from "../play/Steering";

/**
 * Whenever a menu, a chat or a celebration takes over (or hands back), let go
 * of every held key and joystick so Milo never runs off on his own. When play
 * resumes, the keyboard goes back to Milo rather than to the last button, and
 * a key or a pedal that a child has held all the while counts again.
 */
export function useInputHygiene(): void {
  useEffect(() => {
    let blocked = isInputBlocked(useGameStore.getState());
    return useGameStore.subscribe((state) => {
      const now = isInputBlocked(state);
      if (now === blocked) return;
      blocked = now;
      resetInput();
      if (!now) {
        takeKeysUpAgain();
        takeThumbsUpAgain();
      }
      if (!now && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
        document.activeElement.blur();
      }
    });
  }, []);
}

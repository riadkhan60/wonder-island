"use client";

import { useSyncExternalStore } from "react";
import { isTouchMode, watchTouchMode } from "@/game/input/touchMode";

/** True when the player is using fingers: decides whether the joystick or the keyboard hints show. */
export function useTouchMode(): boolean {
  return useSyncExternalStore(watchTouchMode, isTouchMode, () => false);
}

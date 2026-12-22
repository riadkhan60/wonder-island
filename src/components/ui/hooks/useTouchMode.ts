"use client";

import { useSyncExternalStore } from "react";

/**
 * True when the player is using fingers: either the device's main pointer is
 * a touch screen, or a touch has been seen during this visit (laptops with
 * touch screens). Decides whether the joystick or the keyboard hints show.
 */
let touchSeen = false;

function subscribe(onChange: () => void): () => void {
  const coarse = window.matchMedia("(pointer: coarse)");
  const onPointer = (event: PointerEvent) => {
    if (touchSeen || event.pointerType !== "touch") return;
    touchSeen = true;
    onChange();
  };
  coarse.addEventListener("change", onChange);
  window.addEventListener("pointerdown", onPointer, true);
  return () => {
    coarse.removeEventListener("change", onChange);
    window.removeEventListener("pointerdown", onPointer, true);
  };
}

function getSnapshot(): boolean {
  return touchSeen || window.matchMedia("(pointer: coarse)").matches;
}

export function useTouchMode(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

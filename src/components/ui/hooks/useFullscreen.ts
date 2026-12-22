"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void): () => void {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

const isFullscreen = () => document.fullscreenElement !== null;
const never = () => false;

/** Whether the game fills the whole screen, and a way to switch. Not every device allows it. */
export function useFullscreen(): { supported: boolean; active: boolean; toggle: () => void } {
  const active = useSyncExternalStore(subscribe, isFullscreen, never);
  const supported = useSyncExternalStore(
    subscribe,
    () => document.fullscreenEnabled === true,
    never,
  );
  const toggle = () => {
    // Refusals (for example, without a tap first) are harmless: the game simply stays as it is.
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  };
  return { supported, active, toggle };
}

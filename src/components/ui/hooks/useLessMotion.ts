"use client";

import { useSyncExternalStore } from "react";

const query = () => window.matchMedia("(prefers-reduced-motion: reduce)");

function subscribe(onChange: () => void): () => void {
  const wish = query();
  wish.addEventListener("change", onChange);
  return () => wish.removeEventListener("change", onChange);
}

/** True for whoever has asked their device for less movement. */
export const useLessMotion = (): boolean => useSyncExternalStore(subscribe, () => query().matches, () => false);

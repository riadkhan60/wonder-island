"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { useGameStore } from "@/game/state/gameStore";
import type { ChapterStock } from "./chapterWork";

/** What there is to see at first is worth waiting for, but no longer than this, in milliseconds. */
const LONGEST_WAIT = 6000;

/** Tells the rest of the game once there is enough of the last chapter to be seen, or after a while whatever is there. */
export function ChapterReady({ stock }: { stock: ChapterStock }) {
  const since = useRef<number | null>(null);
  useEffect(() => () => useGameStore.getState().setWorldReady(false), []);
  useFrame(() => {
    const { worldReady, chapter, setWorldReady } = useGameStore.getState();
    if (worldReady || !chapter) return;
    const now = performance.now();
    since.current ??= now;
    if (stock.isEnoughFor(chapter) || now - since.current > LONGEST_WAIT) setWorldReady(true);
  });
  return null;
}

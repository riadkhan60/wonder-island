"use client";

import { useCallback, useEffect, useRef } from "react";
import { createArming, type Arming } from "./arming";

/** A child mid-tap should not answer a card before seeing it. */
const ARMING_MS = 700;

/**
 * For cards that pop up by themselves or carry a big decision: the returned
 * check stays false for a moment after the card appeared, so a press that
 * was already on its way does not answer it. With "calm" it stays false for
 * as long as somebody goes on hammering: see `createArming`.
 */
export function useArmed(delayMs: number = ARMING_MS, manner: "patient" | "calm" = "patient"): () => boolean {
  const arming = useRef<Arming | null>(null);

  useEffect(() => {
    arming.current = createArming(delayMs, manner);
    arming.current.start(performance.now());
  }, [delayMs, manner]);

  return useCallback(() => arming.current?.ready(performance.now()) ?? false, []);
}

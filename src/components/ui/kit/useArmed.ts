"use client";

import { useCallback, useEffect, useRef } from "react";

/** A child mid-tap should not answer a card before seeing it. */
const ARMING_MS = 700;

/**
 * For cards that pop up by themselves or carry a big decision: the returned
 * check stays false for a moment after the card appeared, so a press that
 * was already on its way does not answer it.
 */
export function useArmed(delayMs: number = ARMING_MS): () => boolean {
  const armed = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      armed.current = true;
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  return useCallback(() => armed.current, []);
}

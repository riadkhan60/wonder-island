"use client";

import { useSyncExternalStore } from "react";
import { voice } from "@/game/audio/voice";

/** Device voices load a moment after the page; this keeps the answer honest. */
function subscribeToVoices(onChange: () => void): () => void {
  const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
  synth?.addEventListener?.("voiceschanged", onChange);
  return () => synth?.removeEventListener?.("voiceschanged", onChange);
}

/** True when this device has a voice to read the game's words aloud with. */
export function useCanSpeak(): boolean {
  return useSyncExternalStore(subscribeToVoices, () => voice.available, () => false);
}

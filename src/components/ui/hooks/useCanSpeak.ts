"use client";

import { useSyncExternalStore } from "react";
import { voice } from "@/game/audio/voice";
import { useSettingsStore } from "@/game/state/settingsStore";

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

/** True while something on the screen can be read aloud at a touch: Read aloud is on, and the device has a voice to do it with. */
export function useReadAloud(): boolean {
  const canSpeak = useCanSpeak();
  return useSettingsStore((state) => state.voice) && canSpeak;
}

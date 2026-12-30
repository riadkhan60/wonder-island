"use client";

import { useEffect } from "react";
import { audio } from "@/game/audio/audio";
import { connectAudio } from "@/game/audio/director";
import { connectPlaces } from "@/game/audio/placesNow";
import { connectSaid } from "@/game/audio/said";
import { voice } from "@/game/audio/voice";
import { resetInput } from "@/game/input/input";
import { useGameStore } from "@/game/state/gameStore";
import { useSettingsStore } from "@/game/state/settingsStore";

/**
 * Connects sound, music and the read-aloud voice to the game, and keeps them
 * polite: nothing plays before the first tap, and everything goes quiet (and
 * the game pauses) when the player looks away.
 */
export function useGameAudio(): void {
  // Game events decide what is played and said.
  useEffect(() => connectAudio(), []);

  // The waterfall, the brooks and the sea are heard as Milo comes near them.
  useEffect(() => connectPlaces(), []);

  // The tune steps back while somebody speaks.
  useEffect(() => connectSaid(), []);

  // Settings apply at once and whenever they change.
  useEffect(() => {
    voice.init();
    const apply = () => {
      const settings = useSettingsStore.getState();
      audio.applySettings(settings);
      voice.setEnabled(settings.voice);
    };
    apply();
    return useSettingsStore.subscribe(apply);
  }, []);

  // The sound files are read as soon as the game is on screen, so the first tap can already be heard.
  useEffect(() => audio.prepare(), []);

  // Browsers only allow sound after the player has touched the page.
  useEffect(() => {
    const start = () => {
      audio.load();
      audio.startMusic();
      stop();
    };
    const stop = () => {
      window.removeEventListener("pointerdown", start, true);
      window.removeEventListener("keydown", start, true);
    };
    window.addEventListener("pointerdown", start, true);
    window.addEventListener("keydown", start, true);
    return stop;
  }, []);

  // Another tab, another app, or the screen switched off: hush and wait.
  useEffect(() => {
    const onVisibility = () => {
      const hidden = document.visibilityState === "hidden";
      audio.setSuspended(hidden);
      if (!hidden) return;
      voice.stop();
      resetInput();
      const game = useGameStore.getState();
      if (game.phase === "playing") game.pause();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);
}

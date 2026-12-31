/**
 * Player settings: sound, voice, graphics quality and the grown-ups' switches. Saved on this device.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { deviceStorage } from "./deviceStorage";
import { DEFAULT_SETTINGS, SAVE_VERSION, SETTINGS_STORAGE_KEY, sanitizeSettings, type Settings } from "./save";

interface SettingsState extends Settings {
  update: (changes: Partial<Settings>) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      update: (changes) => set((state) => sanitizeSettings({ ...state, ...changes })),
    }),
    {
      name: SETTINGS_STORAGE_KEY,
      version: SAVE_VERSION,
      storage: createJSONStorage(() => deviceStorage),
      partialize: (state): Settings => ({
        music: state.music,
        sound: state.sound,
        musicOn: state.musicOn,
        soundOn: state.soundOn,
        voice: state.voice,
        quality: state.quality,
        openWorlds: state.openWorlds,
        walked: state.walked,
        graphics: state.graphics,
      }),
      merge: (persisted, current) => ({ ...current, ...sanitizeSettings(persisted) }),
      migrate: (persisted) => persisted as Settings,
    },
  ),
);

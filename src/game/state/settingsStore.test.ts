import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY, type Settings } from "./save";

const kept = vi.hoisted(() => new Map<string, string>());

vi.mock("./deviceStorage", () => ({
  deviceStorage: {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  },
}));

/** The settings as the game finds them when it is opened again. */
async function opened() {
  vi.resetModules();
  return (await import("./settingsStore")).useSettingsStore;
}

beforeEach(() => kept.clear());

describe("what is kept of the settings on this device", () => {
  it("is every one of them, so that the game opens the way it was closed", async () => {
    const changed: Settings = {
      music: 0.1,
      sound: 0.2,
      musicOn: false,
      soundOn: false,
      voice: false,
      quality: "high",
      openWorlds: true,
      walked: true,
      graphics: { newLook: false, off: ["displacement"] },
    };
    // Whatever is added to the settings must be changed here as well.
    for (const [name, value] of Object.entries(DEFAULT_SETTINGS)) expect(changed[name as keyof Settings], name).not.toEqual(value);
    (await opened()).getState().update(changed);
    const saved = JSON.parse(kept.get(SETTINGS_STORAGE_KEY)!) as { state: Settings };
    expect(saved.state).toEqual(changed);
    expect((await opened()).getState()).toMatchObject(changed);
  });
});

/**
 * Where saves are kept: the browser's LocalStorage when it can be used,
 * otherwise this visit's memory.
 *
 * Browsers refuse storage more often than one would think: private windows,
 * blocked site data, a full disk, or the game shown inside another page. None
 * of that may stop a child from playing, so nothing here ever throws. Without
 * storage the game simply forgets when the page is closed.
 */
import type { StateStorage } from "zustand/middleware";

export interface DeviceStorage extends StateStorage {
  /** False once the browser has refused to save: progress then only lasts until the page is closed. */
  readonly keepsAfterClosing: boolean;
}

const CHECK_KEY = "wonder-island/check";

export function createDeviceStorage(open: () => Storage = () => localStorage): DeviceStorage {
  /** What the browser would not take. Newer than anything it still holds, so it is read first. */
  const memory = new Map<string, string>();
  let device: Storage | null = null;
  let keeps = false;

  try {
    device = open();
    // Some browsers hand out a storage that can be read but not written. Find out now, not mid-game.
    device.setItem(CHECK_KEY, "1");
    device.removeItem(CHECK_KEY);
    keeps = true;
  } catch {
    keeps = false;
  }

  return {
    get keepsAfterClosing() {
      return keeps;
    },

    getItem(name) {
      const unsaved = memory.get(name);
      if (unsaved !== undefined) return unsaved;
      try {
        return device?.getItem(name) ?? null;
      } catch {
        return null;
      }
    },

    setItem(name, value) {
      try {
        if (!device) throw new Error("The browser gave no storage.");
        device.setItem(name, value);
        memory.delete(name);
      } catch {
        keeps = false;
        memory.set(name, value);
      }
    },

    removeItem(name) {
      memory.delete(name);
      try {
        device?.removeItem(name);
      } catch {
        // A storage that cannot be reached holds nothing that could be removed.
      }
    },
  };
}

/** The one storage both saved stores share. */
export const deviceStorage = createDeviceStorage();

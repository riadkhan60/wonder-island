/**
 * How far "auto" has stepped the picture down because this device could not
 * keep up. It takes some ten jerky seconds to find that out, and then the
 * picture changes before the child's eyes, so it is remembered on the device
 * for the next visits. It may have been hot that day, or busy with something
 * else: after a few visits the picture is tried one step higher, and after
 * more of them if that has turned out to be too much before.
 */
import { create } from "zustand";
import { ladder, type GraphicsSetting } from "@/game/config/graphics";
import { deviceStorage } from "./deviceStorage";
import { PICTURE_STORAGE_KEY } from "./save";
import { useSettingsStore } from "./settingsStore";

/** So many steps down there are at the most: see `ladder` in the graphics settings. */
const MOST = ladder("high", true).length - 1;

/** So many visits go by before the picture is tried one step higher: the first time, and every time after that. */
const WAITS = [3, 10] as const;

interface Kept {
  /** How many steps lower than what the device looked good for. */
  drop: number;
  /** How many visits have begun like this. */
  visits: number;
  /** How often it was tried one step higher. */
  tries: number;
}

const FRESH: Kept = { drop: 0, visits: 0, tries: 0 };

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;

/** What the last visit left behind, or null if that was nothing one can make sense of. */
function read(): Kept | null {
  try {
    const { drop, visits, tries } = JSON.parse(deviceStorage.getItem(PICTURE_STORAGE_KEY) as string) as Partial<Kept>;
    return isCount(drop) && isCount(visits) && isCount(tries) ? { drop: Math.min(MOST, drop), visits, tries } : null;
  } catch {
    return null;
  }
}

const keep = ({ drop, visits, tries }: Kept) => void deviceStorage.setItem(PICTURE_STORAGE_KEY, JSON.stringify({ drop, visits, tries } satisfies Kept));

/** How it goes on with one more visit. */
function oneMoreVisit({ drop, visits, tries }: Kept): Kept {
  if (drop === 0 || visits < WAITS[Math.min(tries, WAITS.length - 1)]) return { drop, visits: visits + 1, tries };
  return { drop: drop - 1, visits: 0, tries: tries + 1 };
}

interface PictureState extends Kept {
  /** The device cannot keep up: one step lower from now on, or more of them at once. */
  stepDown: (by?: number) => void;
}

export const usePictureStore = create<PictureState>()((set, get) => {
  const before = read();
  const now = before ? oneMoreVisit(before) : FRESH;
  if (before) keep(now);
  return {
    ...now,
    stepDown: (by = 1) => {
      set(({ drop }) => ({ drop: Math.min(MOST, drop + by), visits: 0 }));
      keep(get());
    },
  };
});

// Somebody has chosen a quality or another look, or has asked the game to choose anew: what it had found out before counts no more.
const choice = ({ quality, graphics }: { quality: string; graphics: GraphicsSetting }) => [quality, graphics.newLook, ...graphics.off].join();
useSettingsStore.subscribe((now, before) => {
  if (choice(now) === choice(before) || usePictureStore.getState().drop === 0) return;
  usePictureStore.setState(FRESH);
  deviceStorage.removeItem(PICTURE_STORAGE_KEY);
});

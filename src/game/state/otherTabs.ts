/**
 * The game may be open twice: phones and tablets keep a forgotten tab of it for
 * weeks. Each copy reads the save once, as it starts, and writes all of it
 * whenever something is earned, so an old copy would wipe out every star that
 * was found in a newer one. So a copy reads the save again as soon as another
 * one has written it, and also when somebody turns back to it, for a copy that
 * rested may have heard nothing.
 */
import { deviceStorage } from "./deviceStorage";
import { readAdventureAgain } from "./progressStore";
import { PROGRESS_STORAGE_KEY, SETTINGS_STORAGE_KEY } from "./save";
import { useSettingsStore } from "./settingsStore";

const KEPT: readonly { name: string; readAgain: () => void }[] = [
  { name: PROGRESS_STORAGE_KEY, readAgain: readAdventureAgain },
  { name: SETTINGS_STORAGE_KEY, readAgain: () => void useSettingsStore.persist.rehydrate() },
];

/** Starts listening. Returns how to stop. */
export function followOtherTabs(
  page: Pick<Window, "addEventListener" | "removeEventListener"> = window,
  sight: Pick<Document, "addEventListener" | "removeEventListener" | "visibilityState"> = document,
): () => void {
  /** What was saved when this copy was turned away from. */
  const left = new Map<string, unknown>();

  const written = ({ key }: StorageEvent) => {
    for (const { name, readAgain } of KEPT) {
      // A save that is gone is no news: this copy may be the last one that knows it.
      if (key === name && deviceStorage.getItem(name) !== null) readAgain();
    }
  };

  const turned = () => {
    for (const { name, readAgain } of KEPT) {
      const now = deviceStorage.getItem(name);
      if (sight.visibilityState === "hidden") left.set(name, now);
      else if (left.has(name) && now !== null && now !== left.get(name)) readAgain();
    }
    if (sight.visibilityState !== "hidden") left.clear();
  };

  page.addEventListener("storage", written);
  sight.addEventListener("visibilitychange", turned);
  return () => {
    page.removeEventListener("storage", written);
    sight.removeEventListener("visibilitychange", turned);
  };
}

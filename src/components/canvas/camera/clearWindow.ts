/** The six kinds of shot there are: see `CameraRig.tsx`. */
export type Mode = "place" | "menu" | "follow" | "dialog" | "minigame" | "ride";

/**
 * Size of the window kept clear of trees around whatever each shot is about,
 * as a fraction of the shorter side of the screen.
 */
const CLEAR_WINDOW: Record<Mode, number> = { menu: 0, follow: 0.21, dialog: 0.42, minigame: 0.8, ride: 0.24, place: 0.21 };

/**
 * From the middle of that window to its edge, in pixels. A metre takes up so
 * many of them where its subject is. Where Milo goes about in a crowd there is
 * a number of metres round him that is enough: a window as big as elsewhere
 * would have all those melt away who only stand near him.
 */
export function clearWindow(mode: Mode, screen: { width: number; height: number }, metre: number, clear = Infinity): number {
  const wide = CLEAR_WINDOW[mode] * Math.min(screen.width, screen.height);
  return mode === "follow" || mode === "ride" || mode === "place" ? Math.min(wide, clear * metre) : wide;
}

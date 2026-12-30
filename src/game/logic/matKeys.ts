/**
 * The play mats with a keyboard alone. The arrows step through the loose
 * pieces, Space or Enter picks one up, the arrows then step through the places
 * for it, and Space or Enter puts it down. Escape lets go of it. Nothing is
 * chosen before the first press, so that nobody who plays with a finger or a
 * mouse ever sees a mark they have no use for.
 */
import type { SortState } from "./sortingGame";

export type MatKey = "back" | "on" | "go" | "letGo";

const KEYS: Readonly<Record<string, MatKey | undefined>> = {
  ArrowLeft: "back",
  ArrowUp: "back",
  KeyA: "back",
  KeyW: "back",
  ArrowRight: "on",
  ArrowDown: "on",
  KeyD: "on",
  KeyS: "on",
  Space: "go",
  Enter: "go",
  NumpadEnter: "go",
  KeyE: "go",
  Escape: "letGo",
};

/** What a key (KeyboardEvent.code) does on a play mat, or null if it does nothing there. */
export const matKey = (code: string): MatKey | null => KEYS[code] ?? null;

/** What there is to choose from now: the places while a piece is held, and otherwise the pieces that are still loose, from the back row to the front one and from left to right. */
export function choices({ round, placed }: SortState, held: string | null): string[] {
  return held !== null ? round.targets.map((target) => target.id) : round.items.filter((item) => !(item.id in placed)).map((item) => item.id);
}

/** The next one to choose, or the one before it, round and round. From nothing it goes to the first, or to the last. */
export function stepChoice(sort: SortState, held: string | null, chosen: string | null, way: "back" | "on"): string | null {
  const all = choices(sort, held);
  if (all.length === 0) return null;
  const at = chosen === null ? -1 : all.indexOf(chosen);
  if (at < 0) return way === "on" ? all[0] : all[all.length - 1];
  return all[(at + (way === "on" ? 1 : -1) + all.length) % all.length];
}

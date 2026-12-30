import type { KeyPress } from "@/game/input/input";
import { matKey } from "@/game/logic/matKeys";
import { useGameStore } from "@/game/state/gameStore";

/** A key while a game is on a play mat. True if it was for the mat, so that Milo neither walks nor hops for it. */
export function pressOnMat({ code, repeat, modified, focus }: KeyPress): boolean {
  if (!useGameStore.getState().minigame || modified || focus === "card" || focus === "field") return false;
  const key = matKey(code);
  // Space and Enter press the button they are on. The arrows leave it, and are for the pieces again.
  if (key === null || (focus === "button" && key === "go")) return false;
  const used = repeat ? key !== "letGo" : useGameStore.getState().pressMatKey(key);
  if (used && focus === "button") (document.activeElement as HTMLElement | null)?.blur();
  return used;
}

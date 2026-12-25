import type { SpareKey } from "@/game/input/input";
import { useGameStore } from "@/game/state/gameStore";
import { CALLS, fieldView } from "./fieldView";

/** The keys that mean something in Friendship Field: each does what its button does, and nothing when that is not on the screen. */
export function pressInField(key: SpareKey): void {
  const { chapter, callEverybody, lookFromAbove, sowAgain } = useGameStore.getState();
  if (chapter?.stage !== "field") return;
  if (key === "map") lookFromAbove();
  else if (key === "new") {
    if (fieldView(chapter.field).again) sowAgain();
  } else callEverybody(CALLS[key - 1]);
}

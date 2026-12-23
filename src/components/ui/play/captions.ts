/**
 * What takes the place of the words on the screen while a game is played.
 *
 * The screen keeps the rule the voice keeps: a remark by the way, such as who
 * Milo has just ridden past, does not take the place of words that are still
 * being said, or read.
 */
import { sayingTime } from "@/game/audio/director";
import type { ActivityEvent } from "@/game/logic/activities";
import { byTheWay } from "@/game/logic/castleWords";

/** Keeps in mind for how long the last words are being read. */
export function captions(): { takes: (event: ActivityEvent, line: string) => boolean } {
  let read = 0;
  return {
    /** Whether the words for what has just happened are to be shown now. */
    takes(event, line) {
      if (byTheWay(event) && Date.now() < read) return false;
      read = Date.now() + sayingTime(line);
      return true;
    },
  };
}

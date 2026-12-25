/**
 * What takes the place of the words on the screen while a game is played, or
 * while Milo flies over the sea of the last chapter.
 *
 * The screen keeps the rule the voice keeps: a remark by the way, such as who
 * Milo has just ridden past, does not take the place of words that are still
 * being said, or read.
 */
import { sayingTime } from "@/game/audio/director";

/** Keeps in mind for how long the last words are being read. `byTheWay` knows which happenings are worth no more than a remark. */
export function captions<Happening>(byTheWay: (event: Happening) => boolean): { takes: (event: Happening, line: string) => boolean; says: (line: string) => void } {
  let read = 0;
  const says = (line: string) => {
    read = Date.now() + sayingTime(line);
  };
  return {
    /** What is said before anything has happened. */
    says,
    /** Whether the words for what has just happened are to be shown now. */
    takes(event, line) {
      if (byTheWay(event) && Date.now() < read) return false;
      says(line);
      return true;
    },
  };
}

/**
 * What a friend asked for last in an action game, kept so that it can be
 * heard again: whenever a child would like to, by the speaker on the friend's
 * card, and by itself for a child who has done nothing for a while.
 *
 * The quiet while is the same in every game (see `waiting.ts`). It begins
 * again with whatever happens, stands still with the game, and at the wheel
 * counts only while the vehicle stands: whoever drives about is playing.
 */
import { activityWords } from "./actionWords";
import { roundWon, type ActivityEvent, type ActivityGame } from "./activities";
import { onItsWay } from "./idling";
import { WAIT } from "./waiting";

export interface Asked {
  /** The last thing asked for, as it is read out. Nothing before the first, or once the round is over. */
  say: string | null;
  /** When the game was last moved on, how long it has been quiet, and how often it has been said again in this quiet while. */
  time: number;
  quiet: number;
  again: number;
}

export const nothingAsked = (now: number): Asked => ({ say: null, time: now, quiet: 0, again: 0 });

/** The longest pause made up for, in seconds. */
const MAX_GAP = 0.1;

/**
 * Whether it is the child's turn in a game that leaves a quiet child to this:
 * `null` in the games that call, or see to a quiet child, themselves.
 */
function childsTurn(game: ActivityGame): boolean | null {
  switch (game.id) {
    case "climbing":
      return game.state.phase === "choose";
    case "herding":
      return game.state.phase === "herd" && !game.state.lambs.some((lamb) => lamb.mode === "trot");
    case "gates":
    case "parcels":
    case "parking":
      return game.state.phase === "drive" && !onItsWay(game.state.kart);
    case "jumps":
      return game.state.phase === "aim";
    case "skittles":
      return game.state.phase === "ask" || (game.state.phase === "go" && !onItsWay(game.state.kart));
    case "digging":
      return game.state.phase === "dig" && !onItsWay(game.state.kart);
    case "bridging":
      return game.state.phase === "choose" || (game.state.phase === "drive" && !onItsWay(game.state.kart));
    case "stacking":
    case "coupling":
      return game.state.phase === "build";
    case "weighing":
      return game.state.phase === "load";
    case "rolling":
    case "chiming":
    case "planting":
    case "doubling":
    case "slicing":
      return game.state.phase === "set";
    case "piping":
      return game.state.phase === "turn";
    // The race stands still till Go is pressed, and whenever the engine does.
    case "steaming":
      return game.state.phase === "ready" || (game.state.phase === "race" && Math.abs(game.state.engine.speed) < 0.5);
    case "stopping":
      return game.state.phase === "drive" && Math.abs(game.state.engine.speed) < 0.5;
    case "shunting":
      return game.state.phase === "choose";
    case "routing":
      return game.state.phase === "plan";
    case "charting":
      return game.state.phase === "sail" && !onItsWay(game.state.boat);
    case "paying":
    case "sharing":
    case "mooring":
    case "tallying":
      return game.state.phase === "play";
    case "mirroring":
      return game.state.phase === "paint";
    default:
      return null;
  }
}

/** Something has just happened: what was asked is kept, and the quiet while begins again. */
export function heardAsked(asked: Asked, events: readonly ActivityEvent[], game: ActivityGame): Asked {
  if (events.length === 0) return asked;
  // In the cheer at the end nothing is asked any more.
  if (roundWon(game)) return { ...asked, say: null, quiet: 0, again: 0 };
  let next = asked;
  for (const event of events) {
    // The hum of an engine is no news.
    if (event.event.type === "kart") continue;
    const words = activityWords(event, game);
    // The skittles are bowled at with a word to go, as a race is begun, and asked about afterwards: both are to be done. And with such a word the lambs are gone after.
    const asks = words?.tone === "call" || ((event.game === "skittles" || event.game === "herding") && words?.tone === "go");
    const say = words?.again ?? (asks && words ? (words.say ?? words.line) : next.say);
    // Help that lights up by itself does not make the while any less quiet.
    next = event.event.type === "glow" ? { ...next, say } : { ...next, say, quiet: 0, again: 0 };
  }
  return next;
}

/** A button was pressed, whether or not anything came of it. */
export const stirredAsked = (asked: Asked): Asked => (asked.quiet === 0 && asked.again === 0 ? asked : { ...asked, quiet: 0, again: 0 });

/**
 * The quiet while a moment on, and whether what was asked is to be said now:
 * after `WAIT.again`, and from then on after every `WAIT.help`. While
 * somebody is still talking it waits.
 */
export function tickAsked(asked: Asked, now: number, game: ActivityGame, talking = false): { asked: Asked; say: string | null } {
  const dt = Math.min(Math.max(0, now - asked.time), MAX_GAP);
  if (!asked.say || !childsTurn(game)) return { asked: { ...asked, time: now }, say: null };
  const quiet = asked.quiet + dt;
  if (talking || quiet < WAIT.again + asked.again * WAIT.help) return { asked: { ...asked, time: now, quiet }, say: null };
  return { asked: { ...asked, time: now, quiet, again: asked.again + 1 }, say: asked.say };
}

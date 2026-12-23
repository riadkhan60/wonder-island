/** Playing the fair's games the right way through the hub, for the tests that run any of them to its end. */
import type { ActivityGame, ActivityPress } from "@/game/logic/activities";
import { wheelHelp } from "@/game/logic/bigWheel";
import { coasterHelp } from "@/game/logic/coasterHills";
import { PEGS, hoopHelp } from "@/game/logic/hoopToss";
import type { KartInput } from "@/game/logic/kart";
import { golfHelp } from "@/game/logic/lanternGolf";
import { stageHelp } from "@/game/logic/stageTiles";

export type FairMove = { press: ActivityPress } | { tap: number };

/** The next right move in a game that is played standing, as a press or a touch; null while there is nothing to do, and in the race. */
export function fairMove(game: ActivityGame): FairMove | null {
  switch (game.id) {
    case "coasting": {
      const next = coasterHelp({ ...game.state, lit: true });
      if (!next) return null;
      if (next.do === "send") return { tap: 0 };
      if (next.do === "lift") return { tap: next.at };
      if (next.do === "carry") return { tap: next.to };
      return { press: next.do === "drop" ? "go" : next.do };
    }
    case "putting": {
      const next = golfHelp({ ...game.state, lit: true });
      return next && { press: next.press };
    }
    case "tossing": {
      const next = hoopHelp({ ...game.state, lit: true });
      return next && (next.do === "take" ? { press: "down" } : { tap: PEGS.findIndex((peg) => peg === next.peg) });
    }
    case "wheeling": {
      const next = wheelHelp({ ...game.state, lit: true });
      return next === null ? null : { tap: next };
    }
    case "tiling": {
      const next = stageHelp({ ...game.state, lit: true });
      return next && { press: next.press };
    }
    default:
      return null;
  }
}

/** How the race is run by a child who only ever holds Go. */
export const HOLD_GO: KartInput = { steer: 0, throttle: 1, brake: 0 };

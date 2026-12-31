/**
 * The little picture on a friend's card: what they ask for, drawn, so that it
 * can be followed without reading. It shows what is asked and never what is
 * still to be worked out. Where the scene or a chart has the picture already,
 * or a number is all there is to it, the card has none.
 */
import { bridgeGap } from "@/game/logic/bridgeBuilder";
import type { ActivityGame } from "@/game/logic/activities";
import type { Block } from "@/game/logic/craneStack";
import { padLabel } from "@/game/logic/longJump";
import type { Turn } from "@/game/logic/parcelPost";
import type { CompassPoint } from "@/game/world/compass";
import type { NpcId } from "@/game/world/types";

export type CardPicture =
  /** A compass that turns with the camera, the wanted letter lit; the house itself where it is named, or else the turn to make from there. */
  | { kind: "compass"; lit: CompassPoint; house: CompassPoint | null; turn: Pick<Turn, "quarters" | "clockwise"> | null }
  /** A round pad with its number. */
  | { kind: "pad"; number: number }
  /** The towers to build, each from the bottom up. */
  | { kind: "towers"; plan: readonly (readonly Block[])[] }
  /** A truck with its boxes, so many of them with sand. */
  | { kind: "truck"; boxes: number; sand: number }
  /** A ditch in the road, so many steps wide once it is measured, or with a bridge over it. */
  | { kind: "ditch"; steps: number | null; bridged: boolean }
  /** What lies on Mabel's plate. */
  | { kind: "load"; show: "bricks" | "sack" | "blocks"; count: number }
  | { kind: "barrel" }
  | { kind: "pipes" }
  /** A few skittles to bowl at: never as many as stand there, for they are counted afterwards. */
  | { kind: "skittles" }
  /** Rows of seeds; `more` where only the first of them is told. */
  | { kind: "seeds"; rows: number; each: number; more: boolean }
  /** A cake in equal parts, so many of them asked for. */
  | { kind: "cake"; parts: 2 | 4; wanted: number }
  | { kind: "face"; who: NpcId; round: boolean }
  /** The lowest or the highest of a few. */
  | { kind: "pick"; end: "lowest" | "highest" };

export function cardPicture(game: ActivityGame): CardPicture | null {
  switch (game.id) {
    case "parcels": {
      const { house, turn } = game.state.clue;
      return turn ? { kind: "compass", lit: turn.from, house: null, turn: { quarters: turn.quarters, clockwise: turn.clockwise } } : { kind: "compass", lit: house, house, turn: null };
    }
    case "jumps":
      return { kind: "pad", number: padLabel(game.state.round, game.state.target) };
    case "stacking":
      return { kind: "towers", plan: game.state.plan };
    case "digging":
      return { kind: "truck", boxes: game.state.truck.boxes, sand: game.state.truck.load };
    case "bridging": {
      const gap = bridgeGap(game.state);
      return { kind: "ditch", steps: game.state.phase === "drive" ? null : gap, bridged: gap === 0 };
    }
    case "weighing":
      return { kind: "load", show: game.state.show, count: game.state.show === "sack" ? 1 : game.state.count };
    case "rolling":
      return { kind: "barrel" };
    case "piping":
      return { kind: "pipes" };
    case "skittles":
      return game.state.phase === "go" ? { kind: "skittles" } : null;
    case "planting": {
      const { round, ask } = game.state;
      return round === 3 ? { kind: "seeds", rows: 1, each: ask.each, more: true } : { kind: "seeds", rows: ask.rows, each: ask.each, more: false };
    }
    case "slicing": {
      const { round, want } = game.state;
      return round === 1 ? { kind: "cake", parts: 2, wanted: 2 } : { kind: "cake", parts: 4, wanted: round === 2 ? 4 : want };
    }
    case "wheeling":
      return game.state.ask.kind === "tell" ? null : { kind: "face", who: game.state.ask.who, round: game.state.ask.kind === "round" };
    case "landing": {
      const { kind } = game.state.rule;
      return kind === "between" ? null : { kind: "pick", end: kind };
    }
    default:
      return null;
  }
}

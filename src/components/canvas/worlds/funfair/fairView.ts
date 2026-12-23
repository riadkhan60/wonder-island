/** What the running of the fair's games and rides tells the drawing of it every frame: how far the big wheel and the carousel have turned, and where every ball is. */
import type { Roller } from "./bubble";
import type { DrawnBall } from "./rolling";
import { newWheel } from "./turning";

export interface BallShown {
  who: Roller;
  drawn: DrawnBall;
}

export const fairView = {
  wheel: newWheel(),
  carousel: 0,
  /** The balls there are to be seen, Milo's first. */
  balls: [] as BallShown[],
  /** Whether Milo is in his, and not only near it. */
  inBall: false,
  /** How many of Vera's batlings are home, and ride along in her ball. */
  batlings: 0,
};

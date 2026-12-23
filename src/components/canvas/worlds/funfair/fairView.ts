/** What the running of the fair's games and rides tells the drawing of it every frame: how far the big wheel and the carousel have turned, where every ball is, and who rides the wheel. */
import type { Roller } from "./bubble";
import type { Rider } from "./play";
import type { LastHelter } from "./riding";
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
  /** The friends in the cabins of the big wheel and at its lever, while its game is on. */
  riders: [] as readonly Rider[],
  /** Milo's last ride on the helter-skelter, for the basket and the mat that go with him and without him. */
  helter: null as LastHelter | null,
  /** How many of Vera's batlings are home, and ride along in her ball. */
  batlings: 0,
};

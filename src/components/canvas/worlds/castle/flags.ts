/**
 * The flags on the four poles over the road from the riding meadow. They all
 * fly while nobody rides for the queen; when a round of Royal Orders begins
 * they are down, and one goes up again for each order that is done.
 */
import type { Point2 } from "@/game/world/types";
import { ORDER_POLES } from "@/game/world/castle/layout";
import type { Thing } from "./castleKit";
import { FLAG_POLE } from "./parkModels";

/** How far off the flags are drawn. */
export const FLAGS_SEEN_FROM = 90;
/** How far the top of a flag is under the ball of its pole, and how high up it is when it starts to go up. */
const UNDER = 0.14;
const FOOT = 1.45;
/** How quickly one goes up (see `expDamp`); and how far it tips in the wind, how quickly, and how much later a metre further along the road. */
const HOIST = 2.2;
const WAVE = { far: 0.055, pace: 1.7, later: 0.4 } as const;

/** Any game that may be on: only the orders matter here. */
export type Played = { id: string; state: { right?: number; phase?: string } };

/** How many of the flags are up. */
export function flagsUp(game: Played | null | undefined): number {
  if (game?.id !== "reading" || game.state.phase === "finish" || game.state.phase === "done") return ORDER_POLES.length;
  return Math.min(ORDER_POLES.length, game.state.right ?? 0);
}

/** How far a flag at `x` tips in the wind just now: not at all for whoever wants less motion. */
export const waveOf = (x: number, time: number, still: boolean): number => (still ? 0 : -0.03 + Math.sin(time * WAVE.pace + x * WAVE.later) * WAVE.far);

/** What is to be seen of the flags from `from`. */
export function flagThings(game: Played | null | undefined, time: number, from: Point2, still = false): Thing[] {
  return ORDER_POLES.slice(0, flagsUp(game)).flatMap(({ x, y, z }, i): Thing[] =>
    Math.hypot(x - from.x, z - from.z) > FLAGS_SEEN_FROM
      ? []
      : [
          {
            key: `order flag ${i}`,
            look: `pennant:${i}`,
            x,
            y: y + FLAG_POLE.high - UNDER,
            z,
            yaw: 0,
            lean: waveOf(x, time, still),
            pace: HOIST,
            from: { x, y: y + FOOT, z },
          },
        ],
  );
}

/**
 * What there is to read at the six sleepy windows (their walls and roofs are
 * drawn with the helping jobs, see `world/shutterModel.ts`): two leaves with
 * half a word on each, and, once Milo has opened them, the picture the two
 * halves make behind them, and the whole word on a board on the roof.
 */
import type { Point2 } from "@/game/world/types";
import { SHUTTERS } from "@/game/world/castle/layout";
import { getWorld } from "@/game/world/worlds";
import { placeTurn } from "../../world/jobModels";
import { SHUTTER } from "../../world/shutterModel";
import type { Thing } from "./castleKit";
import type { Look } from "./wordModels";

/** How far the leaves swing open: well past the wall's corners, so that nothing of the picture is behind them. */
export const SWING = 2.55;
/** How quickly they swing (see `expDamp`). */
const SWING_PACE = 3.4;
/** How far off the leaves are drawn, and how far off the picture and the board: further away they are only a few dots. */
export const SEEN_FROM = { leaves: 75, picture: 40 } as const;
/** The middle of the board over the ridge of the roof, and how far forward it is. */
const BOARD = { up: 1.485, out: -0.02 } as const;
/** How far the picture is behind the leaves. */
const BEHIND = 0.035;

/** What is to be seen of the windows from `from`, when those in `open` have been helped. */
export function windowThings(open: readonly string[], from: Point2): Thing[] {
  const { job } = getWorld("castle");
  return SHUTTERS.flatMap(({ id, word, ...spot }, i): Thing[] => {
    const far = Math.hypot(spot.x - from.x, spot.z - from.z);
    if (far >= SEEN_FROM.leaves) return [];
    const turn = placeTurn(job, i);
    const helped = open.includes(id);
    /** A thing of the window, `across` from its middle and `out` from it. */
    const thing = (what: string, look: Look, across: number, up: number, out: number, more: Partial<Thing> = {}): Thing => ({
      key: `${id} ${what}`,
      look,
      x: spot.x + Math.cos(turn) * across + Math.sin(turn) * out,
      y: spot.y + up,
      z: spot.z - Math.sin(turn) * across + Math.cos(turn) * out,
      yaw: turn,
      ...more,
    });
    const leaf = (side: -1 | 1, half: string) =>
      thing(side < 0 ? "left" : "right", `leaf:${half}:${side < 0 ? "left" : "right"}`, side * SHUTTER.half, 0, SHUTTER.front, { yaw: turn + (helped ? side * SWING : 0), pace: SWING_PACE });
    const leaves = [leaf(-1, word.left), leaf(1, word.right)];
    if (!helped || far >= SEEN_FROM.picture) return leaves;
    const whole = word.left + word.right;
    return [...leaves, thing("picture", `view:${whole}`, 0, 0, SHUTTER.front - BEHIND), thing("word", `name:${whole}`, 0, BOARD.up, BOARD.out)];
  });
}

/**
 * What there is to be seen in the park whatever is being played: the leaves
 * of the sleepy windows and the flags of the Royal Orders (`windows.ts`,
 * `flags.ts`). It is asked for in every frame, so the list is kept, and only
 * the flags in it wave on. It is made anew when a window opens, when a flag
 * goes up or comes down, and when the camera has gone on by a step. Lists that
 * are made sixty times a second have to be cleared away again as often, and a
 * small phone stutters while it does.
 */
import type { Point2 } from "@/game/world/types";
import type { Thing } from "./castleKit";
import { flagThings, flagsUp, waveOf, type Played } from "./flags";
import { windowThings } from "./windows";

/** How far the camera goes before it is asked again what is near enough to be drawn. */
const STEP = 1.5;

export class AlwaysSeen {
  private things: readonly Thing[] = [];
  private flags: readonly Thing[] = [];
  private open: readonly string[] | null = null;
  private up = -1;
  private readonly at = { x: 0, z: 0 };

  /** What is to be seen from `from`, when the windows in `open` have been helped and `game` is on. */
  from(from: Point2, open: readonly string[], game: Played | null | undefined, time: number, still: boolean): readonly Thing[] {
    const up = flagsUp(game);
    if (open !== this.open || up !== this.up || Math.hypot(from.x - this.at.x, from.z - this.at.z) > STEP) {
      this.flags = flagThings(game, time, from, still);
      this.things = [...windowThings(open, from), ...this.flags];
      this.open = open;
      this.up = up;
      this.at.x = from.x;
      this.at.z = from.z;
    }
    for (const flag of this.flags) flag.lean = waveOf(flag.x, time, still);
    return this.things;
  }
}

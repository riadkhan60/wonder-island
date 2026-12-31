/** Who of the crowd in Friendship Field is under a finger that taps the picture. */
import { besideIt } from "@/game/logic/touched";
import type { ShotRuntime } from "@/game/state/runtime";
import { passenger } from "./cast";
import type { Follower } from "./fieldCrowd";
import { sizeOf } from "./sizes";

/** However small somebody is in the picture, a finger so many pixels beside them still means them. */
const NEAR_ENOUGH = 24;

/**
 * `x` and `y` go from -1 to 1 across the picture and up it, which is `high`
 * pixels high and `aspect` times as wide. Where several stand behind one
 * another it is the one whose middle line is nearest, for how big they are.
 */
export function whoIsAt({ x, y }: { x: number; y: number }, people: readonly Readonly<Pick<Follower, "who" | "here" | "hop" | "x" | "y" | "z">>[], shot: Readonly<ShotRuntime>, aspect: number, high: number): string | null {
  let best: string | null = null;
  let nearest = 1;
  for (const { who, here, hop, ...at } of people) {
    if (!here) continue;
    const off = besideIt({ x, y }, { ...at, y: at.y + hop, ...sizeOf(passenger(who)) }, shot, aspect, high, NEAR_ENOUGH);
    if (off < nearest) {
      nearest = off;
      best = who;
    }
  }
  return best;
}

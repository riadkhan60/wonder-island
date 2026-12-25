/** Who of the crowd in Friendship Field is under a finger that taps the picture. */
import { onScreen } from "@/game/logic/onScreen";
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
    const { wide, tall } = sizeOf(passenger(who));
    const [foot, head] = [onScreen({ ...at, y: at.y + hop }, shot, aspect), onScreen({ ...at, y: at.y + hop + tall }, shot, aspect)];
    if (foot.far <= 0 || head.far <= 0) continue;
    const long = Math.hypot((head.x - foot.x) * aspect, head.y - foot.y);
    // As wide as they are tall in the picture, for how wide and tall they are; and from their feet to the top of their head, but for the round ends.
    const reach = Math.max((long * wide) / tall, (2 * NEAR_ENOUGH) / high);
    const [dx, dy] = [(head.x - foot.x) * aspect, head.y - foot.y];
    const [px, py] = [(x - foot.x) * aspect, y - foot.y];
    const along = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
    const off = Math.hypot(px - along * dx, py - along * dy) / reach;
    if (off < nearest) {
      nearest = off;
      best = who;
    }
  }
  return best;
}

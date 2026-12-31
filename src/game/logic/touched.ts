/**
 * Who or what a child means who touches the picture: worked out from where
 * everything is seen in it, with nothing sent through the scene to look. A
 * small finger is wide and lands beside things, so whatever is nearest to it
 * is meant.
 */
import type { ShotRuntime } from "@/game/state/runtime";
import type { Point3 } from "@/game/world/types";
import { onScreen } from "./onScreen";

export type TouchedKind = "milo" | "friend" | "star" | "little" | "balloon";

/** Something that answers a touch: where it stands, how tall it is, and how far it reaches to every side. */
export interface Touchable extends Point3 {
  kind: TouchedKind;
  id: string;
  tall: number;
  wide: number;
}

/** However small it is in the picture, a finger so many pixels beside it still means it. */
const FINGER = 36;
/** Further off than this nothing is meant: it would be a long way to walk for one touch. */
const FURTHEST = 40;

export function isMeant(thing: Point3, milo: Point3): boolean {
  return Math.hypot(thing.x - milo.x, thing.z - milo.z) <= FURTHEST;
}

/**
 * How far beside something a finger is, for how big it is in the picture:
 * under 1 it is meant, and nobody behind the camera ever is. `x` and `y` go
 * from -1 to 1 across the picture and up it, which is `high` pixels high and
 * `aspect` times as wide; `finger` is how many pixels beside it still count.
 */
export function besideIt({ x, y }: { x: number; y: number }, thing: Point3 & { tall: number; wide: number }, shot: Readonly<ShotRuntime>, aspect: number, high: number, finger: number): number {
  const foot = onScreen(thing, shot, aspect);
  const head = onScreen({ x: thing.x, y: thing.y + thing.tall, z: thing.z }, shot, aspect);
  if (foot.far <= 0 || head.far <= 0) return Infinity;
  const [dx, dy] = [(head.x - foot.x) * aspect, head.y - foot.y];
  // As wide as it is tall in the picture, for how wide and tall it is; and from its feet to its top, but for the round ends.
  const reach = Math.max((Math.hypot(dx, dy) * thing.wide) / thing.tall, (2 * finger) / high);
  const [px, py] = [(x - foot.x) * aspect, y - foot.y];
  const along = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - along * dx, py - along * dy) / reach;
}

/** The one that is nearest to the finger, for how big each of them is, or null on the empty grass. */
export function whatIsTouched(at: { x: number; y: number }, things: readonly Touchable[], shot: Readonly<ShotRuntime>, aspect: number, high: number): Touchable | null {
  let best: Touchable | null = null;
  let nearest = 1;
  for (const thing of things) {
    const off = besideIt(at, thing, shot, aspect, high, FINGER);
    if (off < nearest) {
      nearest = off;
      best = thing;
    }
  }
  return best;
}

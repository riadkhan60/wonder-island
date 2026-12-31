import type { Spawn } from "./types";

/**
 * Where Milo lands, with his first look turned so many degrees to the right
 * (or to the left, below nothing): towards a friend who has something to say.
 * A phone held upright shows only twenty degrees to either side, and a child
 * who sees nobody there does not know where to go. The place itself, and
 * everything that keeps clear of it, stays as it was laid out.
 */
export function looking(spawn: Readonly<Spawn>, right: number): Spawn {
  return { ...spawn, yaw: spawn.yaw - (right * Math.PI) / 180 };
}

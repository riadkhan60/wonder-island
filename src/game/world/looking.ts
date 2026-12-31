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

/**
 * So many metres straight ahead of him as he lands, up the middle of his first
 * picture: x and z. The first star hangs there. A child who has only just found
 * out how to walk pushes forwards, and catches it.
 */
export function ahead({ x, z, yaw }: Readonly<Spawn>, metres: number): [x: number, z: number] {
  return [x + Math.sin(yaw) * metres, z + Math.cos(yaw) * metres];
}

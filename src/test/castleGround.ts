/**
 * Where Domino can get to on the castle's island, for the tests: tried out
 * step by step from the course, half a metre at a time, by nothing but what
 * stops her. It knows nothing of how the game itself finds a way.
 */
import { PONY, type PonyWorld } from "@/game/logic/pony";
import { COURSE } from "@/game/world/castle/terrain";
import { poseAt } from "@/game/world/track";

const CELL = 0.5;
const ACROSS = 440;
const HALF = ACROSS / 2;

/** Every place she can get to, `apart` metres from one to the next. */
export function reachedBy(world: PonyWorld, apart: number): { x: number; z: number }[] {
  // The things that could bar each square of eight metres.
  const near = new Map<string, { x: number; z: number; reach: number }[]>();
  for (const thing of world.obstacles) {
    const far = thing.reach + PONY.radius;
    for (let i = Math.floor((thing.x - far) / 8); i <= Math.floor((thing.x + far) / 8); i++) {
      for (let j = Math.floor((thing.z - far) / 8); j <= Math.floor((thing.z + far) / 8); j++) near.set(`${i},${j}`, [...(near.get(`${i},${j}`) ?? []), thing]);
    }
  }
  const free = (x: number, z: number) =>
    world.ground(x, z) >= world.deepWater && !(near.get(`${Math.floor(x / 8)},${Math.floor(z / 8)}`) ?? []).some((o) => Math.hypot(o.x - x, o.z - z) < o.reach + PONY.radius);
  const start = poseAt(COURSE, 0);
  const first = (Math.round(start.x / CELL) + HALF) * ACROSS + Math.round(start.z / CELL) + HALF;
  const been = new Uint8Array(ACROSS * ACROSS);
  been[first] = 1;
  const queue = [first];
  const places: { x: number; z: number }[] = [];
  const every = Math.round(apart / CELL);
  for (let at = 0; at < queue.length; at++) {
    const [i, j] = [Math.floor(queue[at] / ACROSS) - HALF, (queue[at] % ACROSS) - HALF];
    if (i % every === 0 && j % every === 0) places.push({ x: i * CELL, z: j * CELL });
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = queue[at] + di * ACROSS + dj;
      if (been[next] || !free((i + di) * CELL, (j + dj) * CELL)) continue;
      been[next] = 1;
      queue.push(next);
    }
  }
  return places;
}

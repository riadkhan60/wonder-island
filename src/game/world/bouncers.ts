/**
 * What a child can bounce on: the mushrooms, tubes and dewdrops that were
 * always there and, at the fair, the soft animals Milo has pumped up.
 */
import type { BouncerSpec, JobSpotSpec, World } from "./types";

/** The springy thing a helping place turns into once it has been helped, where the world's job is one of those. */
function bouncerAt(spot: JobSpotSpec, bounce: NonNullable<World["job"]["bounce"]>): BouncerSpec {
  return { id: spot.id, x: spot.x, z: spot.z, y: spot.y, ...bounce };
}

let cachedWorld: World | null = null;
let cachedDone: readonly string[] | null = null;
let cached: readonly BouncerSpec[] = [];

/**
 * Everything springy in a world, for a child who has helped at the places in
 * `done`. Asked on every frame, so the list is made once and kept until Milo
 * travels or helps again.
 */
export function springyThings(world: World, done: readonly string[]): readonly BouncerSpec[] {
  const { bounce, spots } = world.job;
  if (!bounce) return world.bouncers;
  if (world !== cachedWorld || done !== cachedDone) {
    cachedWorld = world;
    cachedDone = done;
    cached = [...world.bouncers, ...spots.filter((spot) => done.includes(spot.id)).map((spot) => bouncerAt(spot, bounce))];
  }
  return cached;
}

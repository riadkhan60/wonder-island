/** Everybody round Milo in Friendship Field, for tests of how they are drawn and what is laid over them. */
import { FieldCrowd, type Told } from "@/game/chapter/fieldCrowd";
import { WORLD_IDS, type Point3, type WorldId } from "@/game/world/types";

/** All of them came long ago, and nothing is going on. */
export const NOTHING_GOES_ON: Told = {
  now: 0,
  came: Object.fromEntries(WORLD_IDS.map((world) => [world, -100])) as Record<WorldId, number>,
  call: null,
  cheered: -Infinity,
  hops: [],
  tapped: null,
  dozes: null,
  woke: -Infinity,
  view: { yaw: Math.PI },
};

/** All of them in their places round him. */
export function everybodyRound(milo: Point3 & { yaw: number }): FieldCrowd {
  const crowd = new FieldCrowd();
  crowd.go(NOTHING_GOES_ON, milo, 1 / 60);
  crowd.settle(NOTHING_GOES_ON, milo);
  return crowd;
}

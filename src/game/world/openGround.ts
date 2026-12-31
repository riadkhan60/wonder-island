/**
 * Room for what was set out after the small plants had grown: no grass comes
 * up through the planks of a bridge, no flower grows out of the hole a child
 * is to dig in or through a little one that waits there, and no fern sticks
 * its leaves through a boulder. Whatever stands in the way is taken out of
 * the finished lists, so that everything else stays exactly where it was.
 */
import { bridgeLocal } from "./props";
import type { BridgeSpec } from "./types";

interface Spot {
  x: number;
  z: number;
}

/** Room round the middle of a helping job and of a little one, and beside the deck of a bridge, in metres. */
export const ROOM = { job: 1.2, littleOne: 0.8, deck: 0.25 } as const;

export interface Taken {
  /** The rocks of an island. Only the big ones are in the way; they are as wide as their scale. */
  rocks: readonly (Spot & { scale: number; solid: boolean })[];
  bridges?: readonly BridgeSpec[];
  jobs?: readonly Spot[];
  littleOnes?: readonly Spot[];
}

/** For small plants whose leaves reach `reach` from their middle at a scale of one: true for one that may stay. */
export function openGround({ rocks, bridges = [], jobs = [], littleOnes = [] }: Taken) {
  const big = rocks.filter((rock) => rock.solid);
  return (reach: number) =>
    (plant: Spot & { scale: number }): boolean => {
      const own = reach * plant.scale;
      const clear = (thing: Spot, room: number) => Math.hypot(thing.x - plant.x, thing.z - plant.z) >= room;
      return (
        big.every((thing) => clear(thing, thing.scale + own)) &&
        jobs.every((job) => clear(job, ROOM.job)) &&
        littleOnes.every((one) => clear(one, ROOM.littleOne)) &&
        bridges.every((bridge) => {
          const { s, w } = bridgeLocal(bridge, plant.x, plant.z);
          return Math.abs(s) > bridge.length / 2 + ROOM.deck || Math.abs(w) > bridge.width / 2 + ROOM.deck;
        })
      );
    };
}

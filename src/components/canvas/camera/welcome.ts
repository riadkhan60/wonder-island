/** Where a little one can stand in a world, or float under the sea, while its grown-up says hello to it. */
import { FLOAT_ABOVE } from "@/game/logic/family";
import type { World } from "@/game/world/types";

/** Anything that is laid out on the ground may be so much higher than it, and is walked over. */
const LAID = 0.12;

/** How high a little one stands at a point, or null where it cannot: up on a step or a deck it could not get, and there is water it would have to swim in. */
export function floorForWelcome(world: World): (x: number, z: number) => number | null {
  return (x, z) => {
    const ground = world.groundHeight(x, z);
    if (world.swim) return ground + FLOAT_ABOVE;
    const prop = world.propHeight(x, z);
    return prop > ground + LAID || ground < world.config.seaLevel ? null : Math.max(ground, prop);
  };
}

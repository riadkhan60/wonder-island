import { describe, expect, it } from "vitest";
import { greenery } from "./greenery";
import { getWorld } from "@/game/world/worlds";
import { WORLD_IDS } from "./types";

/** Nothing grows there that Milo could run into: ice, moon dust and desert. */
const BARE = ["snow", "moon", "canyon"];

describe("the greenery Milo can run into", () => {
  it.each(WORLD_IDS.map((id) => [id]))("is known on %s wherever something grows, on land or in the sea he can reach", (id) => {
    const plants = greenery(id);
    if (BARE.includes(id)) return expect(plants).toEqual([]);
    expect(plants.length).toBeGreaterThan(2);
    for (const plant of plants) {
      expect(plant.reach, `${plant.x}, ${plant.z}`).toBeGreaterThan(0.25);
      expect(plant.reach, `${plant.x}, ${plant.z}`).toBeLessThan(4);
    }
    const world = getWorld(id);
    expect(plants.filter((plant) => world.swim || world.groundHeight(plant.x, plant.z) > world.config.seaLevel - 0.4).length).toBeGreaterThan(2);
    // The same list every time: it is asked for in the frame loop.
    expect(greenery(id)).toBe(plants);
  });
});

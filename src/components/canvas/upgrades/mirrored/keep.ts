/** Has the island drawn as its water shows it, before every picture, for as long as somebody asks for that. */
import { runtime } from "@/game/state/runtime";
import type { World } from "@/game/world/types";
import type { WorldLook } from "../../worlds/types";
import { steps } from "../Picture";
import { callsFor, roomFor } from "../room";
import { IslandInWater } from "./island";

/** Begins with it, unless the island has no draw call left for it, and gives the way to end it. */
export function keepIsland(world: World, { light }: WorldLook): () => void {
  if (callsFor(world.id) < 1) return () => undefined;
  const island = new IslandInWater(world.heightGrid(), world.config.seaLevel, light, roomFor(world.id, "mirror"));
  island.milo = runtime.view;
  steps.before = island.draw;
  return () => {
    // The next island may have put its own there already.
    if (steps.before === island.draw) steps.before = null;
    island.dispose();
  };
}

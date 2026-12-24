/**
 * A world as the game uses it, made from what is written down about it: the
 * same, with the heights of its ground worked out once they are asked for.
 */
import { buildHeightGrid, sampleHeightGrid, type HeightGrid } from "./heights";
import { propHeightAt } from "./props";
import type { NpcId, NpcSpec, World, WorldDef } from "./types";

export function createWorld(def: WorldDef): World {
  let grid: HeightGrid | null = null;
  const heightGrid = () => {
    grid ??= buildHeightGrid(def.terrainHeight, def.config.size, def.config.segments);
    return grid;
  };
  const propHeight = (x: number, z: number) => Math.max(propHeightAt(def.steps, def.bridges, x, z), def.laidGround?.(x, z) ?? -Infinity);
  return {
    ...def,
    heightGrid,
    groundHeight: (x, z) => sampleHeightGrid(heightGrid(), x, z),
    propHeight,
    supportHeight: (x, z) => Math.max(def.terrainHeight(x, z), propHeight(x, z)),
    npc(id: NpcId): NpcSpec {
      const found = def.npcs.find((n) => n.id === id);
      if (!found) throw new Error(`${id} does not live in ${def.name}`);
      return found;
    },
  };
}

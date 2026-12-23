/**
 * The worlds of Wonder Island, and the one Milo is in right now.
 *
 * Game code asks `activeWorld()` instead of importing one world's files, so the
 * same controller, camera and missions work everywhere.
 */
import { BEACH } from "./beach";
import { CANYON } from "./canyon";
import { FOREST } from "./forest";
import { HARBOUR } from "./harbour";
import { buildHeightGrid, sampleHeightGrid, type HeightGrid } from "./heights";
import { JUNGLE } from "./jungle";
import { MEADOW } from "./meadow";
import { MOON } from "./moon";
import { PEAKS } from "./peaks";
import { propHeightAt } from "./props";
import { REEF } from "./reef";
import { SAVANNA } from "./savanna";
import { SNOW } from "./snow";
import { TOWN } from "./town";
import { RAILWAY } from "./railway";
import { GARDEN } from "./garden";
import { CITY } from "./city";
import { CASTLE } from "./castle";
import { FUNFAIR } from "./funfair";
import { AIRFIELD } from "./airfield";
import { VALLEY } from "./valley";
import { WORLD_IDS, type NpcId, type NpcSpec, type World, type WorldDef, type WorldId } from "./types";

function createWorld(def: WorldDef): World {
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

const WORLDS: Record<WorldId, World> = {
  forest: createWorld(FOREST),
  snow: createWorld(SNOW),
  beach: createWorld(BEACH),
  meadow: createWorld(MEADOW),
  valley: createWorld(VALLEY),
  savanna: createWorld(SAVANNA),
  jungle: createWorld(JUNGLE),
  moon: createWorld(MOON),
  reef: createWorld(REEF),
  peaks: createWorld(PEAKS),
  canyon: createWorld(CANYON),
  town: createWorld(TOWN),
  railway: createWorld(RAILWAY),
  harbour: createWorld(HARBOUR),
  garden: createWorld(GARDEN),
  city: createWorld(CITY),
  castle: createWorld(CASTLE),
  funfair: createWorld(FUNFAIR),
  airfield: createWorld(AIRFIELD),
};

export function getWorld(id: WorldId): World {
  return WORLDS[id];
}

/** Every world, in the order a child meets them. */
export const ALL_WORLDS: readonly World[] = WORLD_IDS.map((id) => WORLDS[id]);

export function isWorldId(value: unknown): value is WorldId {
  return typeof value === "string" && (WORLD_IDS as readonly string[]).includes(value);
}

/** The world a friend lives in. */
export function worldOfNpc(id: NpcId): World {
  const home = ALL_WORLDS.find((world) => world.npcs.some((n) => n.id === id));
  if (!home) throw new Error(`Unknown friend: ${id}`);
  return home;
}

let active: World = WORLDS.forest;

/** The world Milo is in. */
export function activeWorld(): World {
  return active;
}

/** Called by the progress store whenever Milo travels. Nothing else should need it. */
export function setActiveWorld(id: WorldId): void {
  active = WORLDS[id];
}

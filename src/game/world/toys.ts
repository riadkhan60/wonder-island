/**
 * What answers when Milo bumps into it, island by island: whatever looks like
 * a toy, the houses, the stones, and every tree (see `logic/bumping.ts`).
 * What sounds or springs up by itself already is not among it, such as the
 * singing stones and the mushrooms, nor what a game is played with.
 */
import type { Bumpable } from "@/game/logic/bumping";
import * as airfield from "./airfield/layout";
import { getScenery as airfieldScenery } from "./airfield/scenery";
import * as beach from "./beach/layout";
import { getScenery as beachScenery } from "./beach/scenery";
import * as canyon from "./canyon/layout";
import { getScenery as canyonScenery } from "./canyon/scenery";
import * as castle from "./castle/layout";
import { getScenery as castleScenery } from "./castle/scenery";
import * as city from "./city/layout";
import { getScenery as cityScenery, PARTS_SIZE } from "./city/scenery";
import { crowns, solids } from "./clearance";
import * as forest from "./forest/layout";
import { getScenery as forestScenery } from "./forest/scenery";
import * as funfair from "./funfair/layout";
import { getScenery as funfairScenery } from "./funfair/scenery";
import * as garden from "./garden/layout";
import { getScenery as gardenScenery } from "./garden/scenery";
import * as harbour from "./harbour/layout";
import { CARGO_SIZE, getScenery as harbourScenery } from "./harbour/scenery";
import * as jungle from "./jungle/layout";
import { getScenery as jungleScenery } from "./jungle/scenery";
import * as meadow from "./meadow/layout";
import { getScenery as meadowScenery } from "./meadow/scenery";
import * as moon from "./moon/layout";
import { getScenery as moonScenery } from "./moon/scenery";
import * as peaks from "./peaks/layout";
import { getScenery as peaksScenery } from "./peaks/scenery";
import * as railway from "./railway/layout";
import { CLUTTER_SIZE as RAILWAY_CLUTTER, getScenery as railwayScenery } from "./railway/scenery";
import * as reef from "./reef/layout";
import { getScenery as reefScenery } from "./reef/scenery";
import * as savanna from "./savanna/layout";
import { getScenery as savannaScenery } from "./savanna/scenery";
import * as snow from "./snow/layout";
import { getScenery as snowScenery } from "./snow/scenery";
import * as town from "./town/layout";
import { CLUTTER_SIZE as TOWN_CLUTTER, getScenery as townScenery } from "./town/scenery";
import type { WorldId } from "./types";
import * as valley from "./valley/layout";
import { getScenery as valleyScenery } from "./valley/scenery";
import { getWorld } from "./worlds";

/** What a thing is made of, which is what it sounds like. */
export const TOY_KINDS = ["wood", "stone", "metal", "bell", "crystal", "soft", "hollow", "snow", "sand", "leaf", "tree", "water", "bubble", "shiny", "robot", "drum"] as const;
export type ToyKind = (typeof TOY_KINDS)[number];

export interface Toy extends Bumpable {
  kind: ToyKind;
  /** How far from its middle it is drawn: all of that swells. */
  reach: number;
  /** Which one it is of several alike, from 0: crystals sound each a note higher. */
  note: number;
}

/** How a thing is given in the lists below: its height is that of the ground, where nothing is said. */
interface Given {
  x: number;
  z: number;
  radius?: number;
  height?: number;
  reach?: number;
  kind: ToyKind;
}

type Things = { x: number; z: number; radius?: number; height?: number } | readonly { x: number; z: number; radius?: number; height?: number }[];

/** Some things alike, all of one kind; `more` says what their own file does not. */
function are(kind: ToyKind, things: Things, more: { radius?: number; height?: number; reach?: number } = {}): Given[] {
  const list = Array.isArray(things) ? (things as readonly { x: number; z: number; radius?: number; height?: number }[]) : [things as { x: number; z: number; radius?: number; height?: number }];
  return list.map(({ x, z, radius, height }) => ({ x, z, radius, height, ...more, kind }));
}

/** What was put on each island by hand, but for the home, the signpost and the balloon, which every one of them has. */
const PUT: Record<WorldId, () => Given[]> = {
  forest: () => are("wood", forest.STUMPS),
  snow: () => [...are("snow", snow.SNOWMEN, { radius: 0.7, height: 2 }), ...are("crystal", snow.ICE_STEPS)],
  beach: () => [
    ...are("sand", beach.CASTLE_STEPS),
    ...are("stone", beach.LIGHTHOUSE, { height: 8 }),
    ...are("soft", beach.PARASOLS, { radius: 0.2, height: 2.5, reach: 1.6 }),
    ...are("wood", beach.ROWBOAT, { radius: 1.1, height: 0.8, reach: 1.9 }),
    ...are("water", beach.ROCK_POOLS),
  ],
  meadow: () => [
    ...are("soft", meadow.HAY_STEPS),
    ...are("soft", meadow.SCARECROW, { radius: 0.3, height: 2, reach: 1.2 }),
    ...are("hollow", meadow.GIANT_PUMPKINS, { height: 1.6 }),
    ...are("wood", meadow.WINDMILL, { height: 6 }),
    ...are("wood", meadow.PUMPKIN_CART, { radius: 1, height: 1.6, reach: 1.7 }),
  ],
  valley: () => [
    ...are("stone", [...valley.WEST_PILLARS, ...valley.EAST_PILLARS, ...valley.LAKE_STONES, ...valley.BOULDERS]),
    ...are("hollow", valley.GIANT_EGGS),
    ...are("soft", valley.NEST, { height: 0.6 }),
  ],
  savanna: () => [
    ...are("stone", [...savanna.SOUTH_ROCKS, ...savanna.EAST_ROCKS, ...savanna.HOLE_STONES]),
    ...are("sand", savanna.TERMITE_TOWERS),
    ...are("tree", savanna.BAOBAB, { radius: savanna.BAOBAB.trunkRadius, height: 4, reach: savanna.BAOBAB.reach }),
  ],
  jungle: () => [
    ...are("wood", [...jungle.HUT_STUMPS, ...jungle.EAST_STUMPS]),
    ...are("stone", [...jungle.POOL_STONES, ...jungle.MOSSY_BOULDERS]),
    ...are("tree", jungle.KAPOK, { radius: jungle.KAPOK.trunkRadius, height: 4, reach: jungle.KAPOK.reach }),
  ],
  moon: () => [
    ...are("crystal", moon.GIANT_CRYSTALS, { reach: 1.5 }),
    ...are("metal", [moon.DISH, moon.SPOON, moon.BUGGY, moon.TELESCOPE], { height: 2.2 }),
    ...are("soft", moon.FLAG, { height: 3, reach: 1.4 }),
    ...are("soft", moon.PICNIC, { height: 1 }),
    ...are("stone", [...moon.MOON_ROCKS, ...moon.STANDING_STONES, ...moon.POOL_STONES]),
  ],
  reef: () => [
    ...are("bubble", [...reef.TABLE_CORALS, ...reef.BRAIN_CORALS, ...reef.GIANT_ANEMONES], { reach: 1.8 }),
    ...are("bubble", reef.HELMET, { height: 1.8 }),
    ...are("crystal", reef.GIANT_CLAM),
    ...are("shiny", reef.CHEST, { height: 1.2 }),
    ...are("metal", reef.ANCHOR, { height: 2.4 }),
    ...are("wood", [reef.MAST, reef.FINISH_FLAG], { height: 6 }),
    ...are("stone", reef.ARCH_PILLARS, { height: 5 }),
  ],
  peaks: () => [
    ...are("soft", peaks.HAY),
    ...peaks.FORK_MARKERS.map((mark): Given => ({ x: mark.x, z: mark.z, radius: mark.radius, height: 2.4, kind: mark.kind === "snowman" ? "snow" : mark.kind === "rock" ? "stone" : "tree" })),
    ...are("stone", [peaks.CAIRN, ...peaks.LOOKOUT], { height: 1.6 }),
    ...are("wood", [...peaks.CABLE_STATIONS, ...peaks.GATE_POSTS], { height: 3 }),
    ...are("metal", peaks.CABLE_TOWERS, { height: 5 }),
  ],
  canyon: () => [
    ...are("wood", [canyon.POST, ...canyon.HOUSES, canyon.GARAGE_HOUSE, canyon.KIT_DEN], { height: 3 }),
    ...are("metal", [...canyon.MAILBOXES, ...canyon.GANTRY_POSTS], { height: 1.6, reach: 0.6 }),
    ...are("hollow", canyon.GIANT_CACTUS, { height: 6, reach: 2.4 }),
    ...are("soft", [...canyon.HAY_WALL, ...canyon.TYRE_WALLS], { height: 1 }),
    ...are("wood", canyon.STEPS),
  ],
  town: () => [
    ...are("wood", [...town.HOUSES, town.DIGGER_SHED, town.LODGE], { height: 4 }),
    ...are("water", town.FOUNTAIN, { height: 1 }),
    ...are("metal", [town.CRANE, town.TRUCK], { height: 3 }),
    ...are("sand", town.SAND_PILE, { height: 1.4 }),
    ...are("stone", town.STEPS),
  ],
  railway: () => [
    ...are("wood", [railway.STATION, railway.ENGINE_SHED, railway.SIGNAL_BOX], { height: 4 }),
    ...are("bell", railway.CLOCK_TOWER, { height: 8 }),
    ...are("metal", [railway.WATER_TOWER, ...railway.HALTS], { height: 3 }),
    ...are("wood", railway.STEPS),
  ],
  harbour: () => [
    ...are("bell", harbour.CLOCK_TOWER, { height: 9 }),
    ...are("wood", [harbour.SHOP, harbour.MARKET, harbour.OFFICE, harbour.BOATYARD, harbour.CHART_ROOM, ...harbour.COTTAGES], { height: 4 }),
    ...are("stone", harbour.BURROW, { height: 3 }),
    ...are("metal", harbour.CARGO_CRANE, { height: 7 }),
    ...are("wood", harbour.STEPS),
  ],
  garden: () => [
    ...are("leaf", garden.LEAF_HOUSE),
    ...are("hollow", [...garden.POT_HOUSES, garden.APPLE, ...garden.STAIR_POTS, ...garden.LANDING_POTS]),
    ...are("metal", garden.WATERING_CAN),
    ...are("water", garden.LILY_PADS),
  ],
  city: () => [
    ...are("metal", [city.GEAR_WORKS, city.SORTING_HOUSE, city.WORKSHOP, city.HANGAR, city.WHEELHOUSE, city.ENGINE, city.WIND_ENGINE, city.SAUCER], { height: 3 }),
    ...are("bell", city.TOWER, { height: 12 }),
    ...are("wood", [city.LETTER_HOUSE, ...city.HOUSES], { height: 4 }),
    ...are("leaf", [city.FLOWER_BOX, ...city.GARDEN_TUBS], { height: 1.4 }),
    ...are("shiny", city.LAMPS, { height: 4, reach: 0.7 }),
    ...are("robot", city.HELPERS, { height: 1.2, reach: 0.8 }),
    ...are("wood", city.REELS),
  ],
  castle: () => [
    ...are("wood", [castle.STABLES, castle.MEADOW_THINGS.shed, castle.MEADOW_THINGS.barrel], { height: 3 }),
    ...are("water", castle.WELL, { height: 1.4, reach: 1.8 }),
    ...are("stone", [castle.DEN, castle.BANNER_TOWER, ...castle.TOWERS, ...castle.GATEHOUSE], { height: 9 }),
    ...are("metal", castle.ARMOUR, { height: 2 }),
    ...are("hollow", castle.PUMPKINS, { height: 0.8 }),
    ...are("soft", [castle.MEADOW_THINGS.hay, ...castle.BOOK_STACKS]),
  ],
  funfair: () => [
    ...are("soft", [...funfair.STALLS, funfair.HOOP_STALL]),
    ...are("wood", [...funfair.WAGONS, funfair.HELTER, funfair.HANGING_HOUSE, funfair.WINDMILL]),
    ...are("bell", funfair.CAROUSEL),
    ...are("shiny", funfair.LANTERN_POLES, { reach: 0.6 }),
    ...are("shiny", funfair.LANTERN_TREE, { reach: 5 }),
    ...are("drum", funfair.SHOW_DRUMS),
  ],
  airfield: () => [
    ...are("metal", [airfield.TOWER, airfield.MAST, ...airfield.PARKED_PLANES]),
    ...are("wood", airfield.WINDMILL),
    ...are("stone", airfield.LIGHTHOUSE),
    ...are("tree", airfield.NEST_TREE, { reach: 6 }),
    ...are("soft", [...airfield.STRIPED_TENTS, ...airfield.PARASOLS]),
    ...are("soft", airfield.WINDSOCK, { reach: 1.6 }),
    ...are("leaf", airfield.HEDGE_ANIMALS),
    ...are("hollow", airfield.HAT_BOXES),
  ],
};

const boulders = (rocks: readonly { x: number; z: number; scale: number; solid: boolean }[]): Given[] =>
  rocks.filter((rock) => rock.solid).map(({ x, z, scale }) => ({ x, z, radius: scale, height: scale * 0.8, kind: "stone" }));

/** What was scattered over it together with the plants: boulders, bales, crates. */
const SCATTERED: Record<WorldId, () => Given[]> = {
  forest: () => boulders(forestScenery().rocks),
  snow: () => boulders(snowScenery().rocks),
  beach: () => boulders(beachScenery().rocks),
  meadow: () => [...boulders(meadowScenery().rocks), ...meadowScenery().bales.map(({ x, z, scale }): Given => ({ x, z, radius: scale, height: scale * 1.2, kind: "soft" }))],
  valley: () => boulders(valleyScenery().rocks),
  savanna: () => boulders(savannaScenery().rocks),
  jungle: () => boulders(jungleScenery().rocks),
  moon: () => boulders(moonScenery().rocks),
  reef: () => boulders(reefScenery().rocks),
  peaks: () => boulders(peaksScenery().rocks),
  canyon: () => boulders(canyonScenery().rocks),
  town: () => {
    const { rocks, cones, pallets, bricks, pipes } = townScenery();
    const lies = (kind: ToyKind, list: readonly { x: number; z: number; scale: number }[], size: number, height: number): Given[] => list.map(({ x, z, scale }) => ({ x, z, radius: size * scale, height, kind }));
    return [...boulders(rocks), ...lies("hollow", cones, TOWN_CLUTTER.cone, 0.7), ...lies("wood", pallets, TOWN_CLUTTER.pallet, 0.6), ...lies("stone", bricks, TOWN_CLUTTER.bricks, 0.8), ...lies("metal", pipes, TOWN_CLUTTER.pipes, 0.9)];
  },
  railway: () => [
    ...boulders(railwayScenery().rocks),
    ...railwayScenery().clutter.map(({ x, z, scale, kind }): Given => ({ x, z, radius: RAILWAY_CLUTTER[kind] * scale, height: 0.9, kind: kind === "churn" ? "metal" : "wood" })),
  ],
  harbour: () => [
    ...boulders(harbourScenery().rocks),
    ...harbourScenery().cargo.map(({ x, z, scale, kind }): Given => ({ x, z, radius: CARGO_SIZE[kind] * scale, height: 1, kind: "wood" })),
  ],
  garden: () => boulders(gardenScenery().rocks),
  city: () => cityScenery().parts.map(({ x, z, scale, kind }): Given => ({ x, z, radius: PARTS_SIZE[kind] * scale, height: 0.9, kind: kind === "barrel" ? "wood" : "metal" })),
  castle: () => boulders(castleScenery().rocks),
  funfair: () => boulders(funfairScenery().rocks),
  airfield: () => boulders(airfieldScenery().rocks),
};

/** What an island's trees are, where they are not trees. */
const TREES_ARE: Partial<Record<WorldId, ToyKind>> = { snow: "snow", moon: "crystal", reef: "bubble", canyon: "hollow", garden: "leaf" };

/** The palms of the beach lean, so that their crown is not over their foot: no further than this. */
const LEANS = 2.6;

/** Every tree of an island, by its trunk, with as much of it as swells. */
function trees(world: WorldId): Given[] {
  const kind = TREES_ARE[world] ?? "tree";
  const trunks = new Map(solids(world).map((solid) => [`${solid.x},${solid.z}`, solid]));
  const slim = world === "beach" ? [...trunks.values()].filter((solid) => solid.reach < 0.5) : [];
  return crowns(world).flatMap((crown): Given[] => {
    const trunk = trunks.get(`${crown.x},${crown.z}`) ?? slim.find((solid) => Math.hypot(solid.x - crown.x, solid.z - crown.z) < LEANS);
    return trunk ? [{ x: trunk.x, z: trunk.z, radius: trunk.reach, height: 2.5, reach: Math.max(crown.reach, 1), kind }] : [];
  });
}

const HOME_KIND: Partial<Record<WorldId, ToyKind>> = { snow: "snow", reef: "metal", moon: "metal", garden: "hollow", city: "metal" };

/** What every island has: Milo's home, the signpost, and the basket of the balloon. */
function everywhere(world: WorldId): Given[] {
  const { home, signpost, balloon } = getWorld(world);
  return [...are(HOME_KIND[world] ?? "wood", home, { height: 3 }), ...are("wood", signpost, { radius: 0.2, height: 2, reach: 0.9 }), ...are("wood", balloon, { radius: 0.9, height: 1.2, reach: 1.4 })];
}

/** What was put on an island by hand and answers. No plant is asked where it stands for this. */
export function kindsPutOn(world: WorldId): Set<ToyKind> {
  return new Set([...everywhere(world), ...PUT[world]()].map((thing) => thing.kind));
}

const known = new Map<WorldId, readonly Toy[]>();

/** Everything on an island that answers when Milo bumps into it. The same list every time: it is looked at in the frame loop. */
export function toys(world: WorldId): readonly Toy[] {
  const before = known.get(world);
  if (before) return before;
  const { groundHeight } = getWorld(world);
  const seen = new Set<string>();
  const notes = new Map<ToyKind, number>();
  const list: Toy[] = [];
  for (const { x, z, radius = 1, height = 1.2, reach, kind } of [...everywhere(world), ...PUT[world](), ...SCATTERED[world](), ...trees(world)]) {
    const place = `${x},${z}`;
    if (seen.has(place)) continue;
    seen.add(place);
    const note = notes.get(kind) ?? 0;
    notes.set(kind, note + 1);
    list.push({ x, y: groundHeight(x, z), z, radius, tall: height, reach: reach ?? radius + 0.25, kind, note });
  }
  known.set(world, list);
  return list;
}

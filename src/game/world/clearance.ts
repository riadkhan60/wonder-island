/**
 * Everything in a world that grows or stands where a hand-placed thing could
 * end up buried or hidden: the trunks, boulders, bushes and big props Milo
 * bumps into, and the crowns of the trees above. Things placed after a world
 * was first grown (the gems, the helping jobs) get no keep-clear zone of
 * their own, since that would move every tree that grows after it; instead
 * their tests check them against these lists.
 *
 * The sizes are those the things are drawn at: see the Trees, Props and
 * models files of each world's scene.
 */
import { ARCH, BOULDERS, CHIMES, FOUNTAINS, GIANT_EGGS, GIANT_FERNS, NEST, WEST_PILLARS, EAST_PILLARS } from "./valley/layout";
import { PALM_CROWNS, getScenery as beachScenery, palmCrown } from "./beach/scenery";
import { TREE_CROWNS as FOREST_CROWNS, getScenery as forestScenery } from "./forest/scenery";
import { APPLE_TREE_SIZE, MAPLE_SIZE, getScenery as meadowScenery } from "./meadow/scenery";
import { TREE_CROWNS as SNOW_CROWNS, getScenery as snowScenery } from "./snow/scenery";
import { TREE_SIZE as VALLEY_TREE_SIZE, getScenery as valleyScenery } from "./valley/scenery";
import { BAOBAB, CHIMES as SAVANNA_CHIMES, DRUMS, EAST_ROCKS, MUD_POOL, SOUTH_ROCKS, TALL_GRASS, TERMITE_TOWERS } from "./savanna/layout";
import { BUSH_SIZE, TREE_SIZE as SAVANNA_TREE_SIZE, TREE_TRUNK as SAVANNA_TRUNK, getScenery as savannaScenery } from "./savanna/scenery";
import {
  CHIMES as JUNGLE_LOGS,
  EAST_STUMPS,
  FLOWERS as BOUNCY_FLOWERS,
  GIANT_LEAVES,
  HUT_STUMPS,
  KAPOK,
  MOSSY_BOULDERS,
  WARM_POOL,
} from "./jungle/layout";
import {
  BUSH_SIZE as JUNGLE_BUSH_SIZE,
  TREE_SIZE as JUNGLE_TREE_SIZE,
  TREE_TRUNK as JUNGLE_TRUNK,
  getScenery as jungleScenery,
} from "./jungle/scenery";
import {
  BUGGY,
  CHIMES as SINGING_CRYSTALS,
  DISH,
  FLAG,
  GIANT_CRYSTALS,
  MOON_ROCKS,
  PICNIC,
  SPOON,
  STANDING_STONES,
  TELESCOPE,
  TOWERS,
  TRAMPOLINES,
} from "./moon/layout";
import { SPIRE_SIZE, getScenery as moonScenery } from "./moon/scenery";
import {
  ANCHOR,
  ARCH_PILLARS,
  BRAIN_CORALS,
  CHEST,
  CHIMES as SINGING_SHELLS,
  DEN,
  FINISH_FLAG,
  GIANT_ANEMONES,
  HELMET,
  MAST,
  NURSERY,
  SHIP,
  VENTS,
} from "./reef/layout";
import { CORAL_SIZE, KELP_SIZE, getScenery as reefScenery } from "./reef/scenery";
import {
  CABLE_STATIONS,
  CABLE_TOWERS,
  CAIRN,
  CHIMES as COWBELLS,
  CRAG_ROCK,
  FORK_MARKERS,
  GATE_POSTS,
  GROTTO_WALLS,
  MEADOW_FENCE,
  NEST_RING,
} from "./peaks/layout";
import { BAMBOO_SIZE, TREE_SIZE as PEAK_TREE_SIZE, TREE_TRUNK as PEAK_TRUNK, getScenery as peaksScenery } from "./peaks/scenery";
import {
  BAY_POSTS,
  BAY_SIGNS,
  GANTRY_POSTS,
  GARAGE_HOUSE,
  GIANT_CACTUS,
  HAY_WALL,
  HOUSES,
  MAILBOXES,
  MESAS,
  POST,
  ROCK_ARCH,
  TYRE_WALLS,
} from "./canyon/layout";
import { CACTUS_SIZE, CRAG_SIZE, PALM_SIZE, getScenery as canyonScenery } from "./canyon/scenery";
import {
  CRANE,
  DIGGER_SHED,
  FOUNTAIN as TOWN_FOUNTAIN,
  HOUSES as TOWN_HOUSES,
  LODGE,
  RAMP as BARREL_RAMP,
  ROAD_BOLLARDS,
  ROAD_FENCES,
  SAND_PILE,
  SCALE,
  TRUCK,
  YARD_PIPES,
} from "./town/layout";
import { BUSH_SIZE as TOWN_BUSH_SIZE, CLUTTER_SIZE, TREE_SIZE as TOWN_TREE_SIZE, getScenery as townScenery } from "./town/scenery";
import { STANDING as RAILWAY_LANDMARKS } from "./railway/layout";
import { BUSH_SIZE as RAILWAY_BUSH_SIZE, CLUTTER_SIZE as RAILWAY_CLUTTER, TREE_SIZE as RAILWAY_TREE_SIZE, getScenery as railwayScenery } from "./railway/scenery";
import { BUILDINGS as HARBOUR_BUILDINGS } from "./harbour/layout";
import { BUSH_SIZE as HARBOUR_BUSH_SIZE, CARGO_SIZE, TREE_SIZE as HARBOUR_TREE_SIZE, getScenery as harbourScenery } from "./harbour/scenery";
import { GAME_THINGS as GARDEN_GAME_THINGS, LANDMARKS as GARDEN_LANDMARKS } from "./garden/layout";
import { FLOWER_SIZE, GRASS_SIZE, REED_SIZE, getScenery as gardenScenery } from "./garden/scenery";
import { STANDING as CITY_LANDMARKS } from "./city/layout";
import { BUSH_SIZE as CITY_BUSH_SIZE, PARTS_SIZE, TREE_SIZE as CITY_TREE_SIZE, getScenery as cityScenery } from "./city/scenery";
import { HURDLES as CASTLE_HURDLES, standingRounds as castleRounds } from "./castle/layout";
import { BUSH_SIZE as CASTLE_BUSH_SIZE, TREE_SIZE as CASTLE_TREE_SIZE, getScenery as castleScenery } from "./castle/scenery";
import { LANTERN_TREE, STANDING as FAIR_THINGS } from "./funfair/layout";
import { BUSH_SIZE as FAIR_BUSH_SIZE, LANTERN_TREE_REACH, TREE_SIZE as FAIR_TREE_SIZE, getScenery as fairScenery } from "./funfair/scenery";
import { NEST_TREE, STANDING as AIRFIELD_THINGS } from "./airfield/layout";
import { BUSH_SIZE as AIRFIELD_BUSH_SIZE, NEST_TREE_REACH, TREE_SIZE as AIRFIELD_TREE_SIZE, getScenery as airfieldScenery } from "./airfield/scenery";
import type { FenceRun, WorldId } from "./types";

/** Something round, and how far it reaches from its middle. */
export interface Reach {
  x: number;
  z: number;
  reach: number;
}

const TRUNK = 0.3;
/** How far a bush or a hay bale reaches from its middle, for a scale of one. */
const BUSHY = 1.1;

/** The leaves of a fern as tall as two bunnies arch out about this far, for a scale of one. */
const GIANT_FERN_REACH = 1.9;

/** The blades of a clump of grass as tall as two bunnies arch out about this far, for a scale of one. */
const TALL_GRASS_REACH = 1.5;

/** The leaves of a clump of giant leaves as tall as two bunnies spread out about this far, for a scale of one. */
const GIANT_LEAF_REACH = 1.8;

function forestSolids(): Reach[] {
  const { trees, rocks, bushes } = forestScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: TRUNK * t.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: BUSHY * b.scale })),
  ];
}

function snowSolids(): Reach[] {
  const { trees, rocks } = snowScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: TRUNK * t.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
  ];
}

function beachSolids(): Reach[] {
  const { palms, rocks } = beachScenery();
  return [
    ...palms.map((p) => ({ x: p.x, z: p.z, reach: TRUNK * p.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
  ];
}

function meadowSolids(): Reach[] {
  const { maples, appleTrees, rocks, bales } = meadowScenery();
  return [
    ...[...maples, ...appleTrees].map((t) => ({ x: t.x, z: t.z, reach: TRUNK * t.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...bales.map((b) => ({ x: b.x, z: b.z, reach: BUSHY * b.scale })),
  ];
}

/** The two legs of the stone arch, at either end of its span. */
function archLegs(): Reach[] {
  // Local +x of the arch, in the world: the legs stand at -span/2 and +span/2 along it.
  const sideX = Math.cos(ARCH.yaw);
  const sideZ = -Math.sin(ARCH.yaw);
  return [-1, 1].map((side) => ({
    x: ARCH.x + sideX * (ARCH.span / 2) * side,
    z: ARCH.z + sideZ * (ARCH.span / 2) * side,
    reach: ARCH.legRadius,
  }));
}

function valleySolids(): Reach[] {
  const { trees, groveTrees, rocks } = valleyScenery();
  return [
    ...[...trees, ...groveTrees].map((t) => ({ x: t.x, z: t.z, reach: TRUNK * t.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...[...GIANT_EGGS, ...BOULDERS].map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
    ...GIANT_FERNS.map((f) => ({ x: f.x, z: f.z, reach: TRUNK * f.scale })),
    ...[...WEST_PILLARS, ...EAST_PILLARS, ...CHIMES].map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
    ...FOUNTAINS.map((f) => ({ x: f.x, z: f.z, reach: f.capRadius })),
    { x: NEST.x, z: NEST.z, reach: NEST.radius },
    ...archLegs(),
  ];
}

function savannaSolids(): Reach[] {
  const { trees, groveTrees, bushes, rocks } = savannaScenery();
  return [
    ...[...trees, ...groveTrees].map((t) => ({ x: t.x, z: t.z, reach: SAVANNA_TRUNK[t.kind] * t.scale })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: BUSH_SIZE.reach * b.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...TERMITE_TOWERS.map((t) => ({ x: t.x, z: t.z, reach: t.radius })),
    ...TALL_GRASS.map((c) => ({ x: c.x, z: c.z, reach: TRUNK * c.scale })),
    ...[...SOUTH_ROCKS, ...EAST_ROCKS, ...SAVANNA_CHIMES].map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
    ...DRUMS.map((d) => ({ x: d.x, z: d.z, reach: d.capRadius })),
    { x: MUD_POOL.x, z: MUD_POOL.z, reach: MUD_POOL.radius },
    { x: BAOBAB.x, z: BAOBAB.z, reach: BAOBAB.trunkRadius },
  ];
}

function jungleSolids(): Reach[] {
  const { trees, ringPalms, bushes, rocks } = jungleScenery();
  return [
    ...[...trees, ...ringPalms].map((t) => ({ x: t.x, z: t.z, reach: JUNGLE_TRUNK[t.kind] * t.scale })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: JUNGLE_BUSH_SIZE.reach * b.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...MOSSY_BOULDERS.map((b) => ({ x: b.x, z: b.z, reach: b.radius })),
    ...GIANT_LEAVES.map((c) => ({ x: c.x, z: c.z, reach: TRUNK * c.scale })),
    ...[...HUT_STUMPS, ...EAST_STUMPS, ...JUNGLE_LOGS].map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
    ...BOUNCY_FLOWERS.map((f) => ({ x: f.x, z: f.z, reach: f.capRadius })),
    { x: WARM_POOL.x, z: WARM_POOL.z, reach: WARM_POOL.radius },
    { x: KAPOK.x, z: KAPOK.z, reach: KAPOK.trunkRadius },
  ];
}

/** The shards of a giant crystal lean out about this far past its foot. */
const GIANT_CRYSTAL_LEAN = 0.6;

function moonSolids(): Reach[] {
  const { spires, rocks } = moonScenery();
  return [
    ...spires.map((s) => ({ x: s.x, z: s.z, reach: SPIRE_SIZE[s.kind].base * s.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...[...MOON_ROCKS, ...STANDING_STONES, ...GIANT_CRYSTALS, DISH, SPOON, BUGGY, TELESCOPE, FLAG].map((thing) => ({
      x: thing.x,
      z: thing.z,
      reach: thing.radius,
    })),
    // A tower is as wide as its lowest tier.
    ...[...TOWERS.map(([base]) => base), ...SINGING_CRYSTALS].map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
    ...TRAMPOLINES.map((t) => ({ x: t.x, z: t.z, reach: t.capRadius })),
    { x: PICNIC.x, z: PICNIC.z, reach: PICNIC.radius },
  ];
}

/** The soft arms of a giant anemone wave out about this far past its foot. */
const ANEMONE_ARMS = 0.5;

/** The hull of the sunken ship, as a row of rounds from just behind the tip of its bow to its stern. */
function shipHull(): Reach[] {
  const hull: Reach[] = [];
  const first = SHIP.bow + SHIP.halfBeam;
  const last = SHIP.sternTo - SHIP.halfBeam;
  const rounds = Math.ceil((last - first) / 1.5);
  for (let i = 0; i <= rounds; i++) {
    const along = first + ((last - first) * i) / rounds;
    hull.push({ x: SHIP.x + along * SHIP.dirX, z: SHIP.z + along * SHIP.dirZ, reach: SHIP.halfBeam });
  }
  return hull;
}

function reefSolids(): Reach[] {
  const { corals, sisters, rocks } = reefScenery();
  return [
    ...[...corals, ...sisters].map((c) => ({ x: c.x, z: c.z, reach: CORAL_SIZE[c.kind].base * c.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...[...BRAIN_CORALS, ...ARCH_PILLARS, ...GIANT_ANEMONES, DEN, FINISH_FLAG, ANCHOR, CHEST, HELMET, MAST, NURSERY, ...SINGING_SHELLS].map((thing) => ({
      x: thing.x,
      z: thing.z,
      reach: thing.radius,
    })),
    ...VENTS.map((v) => ({ x: v.x, z: v.z, reach: v.capRadius })),
    ...shipHull(),
  ];
}

/** How thick the rails and posts of a fence are, from their middle. */
export const FENCE_REACH = 0.15;

/** Fences as rows of little rounds half a step apart, so nothing slips between them. */
function fenceRounds(runs: readonly FenceRun[]): Reach[] {
  const rounds: Reach[] = [];
  for (const run of runs) {
    const length = Math.hypot(run.bx - run.ax, run.bz - run.az);
    const pieces = Math.max(1, Math.ceil(length / 0.5));
    for (let i = 0; i <= pieces; i++) {
      rounds.push({ x: run.ax + ((run.bx - run.ax) * i) / pieces, z: run.az + ((run.bz - run.az) * i) / pieces, reach: FENCE_REACH });
    }
  }
  return rounds;
}

function peaksSolids(): Reach[] {
  const { trees, bamboo, rocks } = peaksScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: PEAK_TRUNK[t.kind] * t.scale })),
    ...bamboo.map((b) => ({ x: b.x, z: b.z, reach: BAMBOO_SIZE.base * b.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...[CRAG_ROCK, NEST_RING, CAIRN, ...GROTTO_WALLS, ...GATE_POSTS, ...FORK_MARKERS, ...CABLE_STATIONS, ...CABLE_TOWERS, ...COWBELLS].map(
      (thing) => ({ x: thing.x, z: thing.z, reach: thing.radius }),
    ),
    ...fenceRounds(MEADOW_FENCE),
  ];
}

function canyonSolids(): Reach[] {
  const { cacti, rocks, palms, crags } = canyonScenery();
  return [
    ...cacti.map((c) => ({ x: c.x, z: c.z, reach: CACTUS_SIZE[c.kind].trunk * c.scale })),
    ...palms.map((p) => ({ x: p.x, z: p.z, reach: PALM_SIZE.trunk * p.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...crags.map((c) => ({ x: c.x, z: c.z, reach: CRAG_SIZE.reach * c.scale })),
    ...[POST, GARAGE_HOUSE, GIANT_CACTUS, ...HOUSES, ...MAILBOXES, ...GANTRY_POSTS, ...ROCK_ARCH.feet, ...MESAS, ...HAY_WALL, ...BAY_SIGNS, ...BAY_POSTS, ...TYRE_WALLS].map(
      (thing) => ({ x: thing.x, z: thing.z, reach: thing.radius }),
    ),
  ];
}

function townSolids(): Reach[] {
  const { trees, bushes, rocks, cones, pallets, bricks, pipes } = townScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: TOWN_TREE_SIZE[t.kind].trunk * t.scale })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: TOWN_BUSH_SIZE.reach * b.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...cones.map((c) => ({ x: c.x, z: c.z, reach: CLUTTER_SIZE.cone * c.scale })),
    ...pallets.map((p) => ({ x: p.x, z: p.z, reach: CLUTTER_SIZE.pallet * p.scale })),
    ...bricks.map((b) => ({ x: b.x, z: b.z, reach: CLUTTER_SIZE.bricks * b.scale })),
    ...pipes.map((p) => ({ x: p.x, z: p.z, reach: CLUTTER_SIZE.pipes * p.scale })),
    ...[...TOWN_HOUSES, DIGGER_SHED, LODGE, TOWN_FOUNTAIN, CRANE, SCALE, BARREL_RAMP, TRUCK, SAND_PILE, YARD_PIPES, ...ROAD_BOLLARDS].map((thing) => ({
      x: thing.x,
      z: thing.z,
      reach: thing.radius,
    })),
    ...fenceRounds(ROAD_FENCES),
  ];
}

function railwaySolids(): Reach[] {
  const { trees, bushes, rocks, clutter } = railwayScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: RAILWAY_TREE_SIZE[t.kind].trunk * t.scale })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: RAILWAY_BUSH_SIZE.reach * b.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...clutter.map((c) => ({ x: c.x, z: c.z, reach: RAILWAY_CLUTTER[c.kind] * c.scale })),
    ...RAILWAY_LANDMARKS.map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
  ];
}

function harbourSolids(): Reach[] {
  const { trees, bushes, rocks, cargo } = harbourScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: HARBOUR_TREE_SIZE[t.kind].trunk * t.scale })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: HARBOUR_BUSH_SIZE.reach * b.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...cargo.map((c) => ({ x: c.x, z: c.z, reach: CARGO_SIZE[c.kind] * c.scale })),
    ...HARBOUR_BUILDINGS.map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
  ];
}

function gardenSolids(): Reach[] {
  const { flowers, grass, reeds, rocks } = gardenScenery();
  return [
    ...flowers.map((f) => ({ x: f.x, z: f.z, reach: FLOWER_SIZE[f.kind].stem * f.scale })),
    ...grass.map((g) => ({ x: g.x, z: g.z, reach: GRASS_SIZE.foot * g.scale })),
    ...reeds.map((r) => ({ x: r.x, z: r.z, reach: REED_SIZE.stem * r.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...[...GARDEN_LANDMARKS, ...Object.values(GARDEN_GAME_THINGS)].map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
  ];
}

function citySolids(): Reach[] {
  const { trees, bushes, parts } = cityScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: CITY_TREE_SIZE[t.kind].trunk * t.scale })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: CITY_BUSH_SIZE.reach * b.scale })),
    ...parts.map((c) => ({ x: c.x, z: c.z, reach: PARTS_SIZE[c.kind] * c.scale })),
    ...CITY_LANDMARKS.map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
  ];
}

/** What stands about the castle and its park and is no jump: a pony goes round these. */
export function castleObstacles(): Reach[] {
  const { trees, bushes, rocks } = castleScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: CASTLE_TREE_SIZE[t.kind].trunk * t.scale })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: CASTLE_BUSH_SIZE.reach * b.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...castleRounds(),
  ];
}

function castleSolids(): Reach[] {
  // On foot the jumps are in the way too, all but the brooks: a row of rounds along each.
  const jumps = CASTLE_HURDLES.filter((h) => h.high > 0).flatMap((h) => {
    const pieces = Math.ceil((2 * h.half) / 0.5);
    return Array.from({ length: pieces + 1 }, (_, i) => {
      const across = -h.half + (2 * h.half * i) / pieces;
      return { x: h.x - Math.cos(h.yaw) * across, z: h.z + Math.sin(h.yaw) * across, reach: h.deep / 2 };
    });
  });
  return [...castleObstacles(), ...jumps];
}

function funfairSolids(): Reach[] {
  const { trees, bushes, rocks } = fairScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: FAIR_TREE_SIZE[t.kind].trunk * t.scale })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: FAIR_BUSH_SIZE.reach * b.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...FAIR_THINGS.map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
  ];
}

function airfieldSolids(): Reach[] {
  const { trees, bushes, rocks } = airfieldScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: AIRFIELD_TREE_SIZE[t.kind].trunk * t.scale })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: AIRFIELD_BUSH_SIZE.reach * b.scale })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...AIRFIELD_THINGS.map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
  ];
}

/** Everything solid in a world, with how far each thing reaches from its middle. Pebbles and snow drifts are not solid. */
export function solids(world: WorldId): Reach[] {
  switch (world) {
    case "forest":
      return forestSolids();
    case "snow":
      return snowSolids();
    case "beach":
      return beachSolids();
    case "meadow":
      return meadowSolids();
    case "valley":
      return valleySolids();
    case "savanna":
      return savannaSolids();
    case "jungle":
      return jungleSolids();
    case "moon":
      return moonSolids();
    case "reef":
      return reefSolids();
    case "peaks":
      return peaksSolids();
    case "canyon":
      return canyonSolids();
    case "town":
      return townSolids();
    case "railway":
      return railwaySolids();
    case "harbour":
      return harbourSolids();
    case "garden":
      return gardenSolids();
    case "city":
      return citySolids();
    case "castle":
      return castleSolids();
    case "funfair":
      return funfairSolids();
    case "airfield":
      return airfieldSolids();
  }
}

/**
 * The crowns of a world's trees, and the leaves of its tallest ferns: what
 * hangs over the ground. Nothing grows on the moon, but its spires of rock
 * and crystal lean, and their tops hang over the dust the same way. Under
 * the sea it is the blades of the kelp, the branches of the corals and the
 * arms of the giant anemones. On the mountain, the leaves of the bamboo
 * hang over the ground like a crown.
 */
export function crowns(world: WorldId): Reach[] {
  switch (world) {
    case "forest":
      return forestScenery().trees.map((t) => ({ x: t.x, z: t.z, reach: FOREST_CROWNS[t.kind] * t.scale }));
    case "snow":
      return snowScenery().trees.map((t) => ({ x: t.x, z: t.z, reach: SNOW_CROWNS[t.kind] * t.scale }));
    case "beach":
      return beachScenery().palms.map((p) => ({ ...palmCrown(p), reach: PALM_CROWNS[p.kind].reach * p.scale }));
    case "meadow": {
      const { maples, appleTrees } = meadowScenery();
      return [
        ...maples.map((m) => ({ x: m.x, z: m.z, reach: MAPLE_SIZE[m.kind].reach * m.scale })),
        ...appleTrees.map((t) => ({ x: t.x, z: t.z, reach: APPLE_TREE_SIZE.reach * t.scale })),
      ];
    }
    case "valley": {
      const { trees, groveTrees } = valleyScenery();
      return [
        ...[...trees, ...groveTrees].map((t) => ({ x: t.x, z: t.z, reach: VALLEY_TREE_SIZE[t.kind].reach * t.scale })),
        ...GIANT_FERNS.map((f) => ({ x: f.x, z: f.z, reach: GIANT_FERN_REACH * f.scale })),
      ];
    }
    case "savanna": {
      const { trees, groveTrees } = savannaScenery();
      return [
        ...[...trees, ...groveTrees].map((t) => ({ x: t.x, z: t.z, reach: SAVANNA_TREE_SIZE[t.kind].reach * t.scale })),
        ...TALL_GRASS.map((c) => ({ x: c.x, z: c.z, reach: TALL_GRASS_REACH * c.scale })),
        { x: BAOBAB.x, z: BAOBAB.z, reach: BAOBAB.reach },
      ];
    }
    case "jungle": {
      const { trees, ringPalms } = jungleScenery();
      return [
        ...[...trees, ...ringPalms].map((t) => ({ x: t.x, z: t.z, reach: JUNGLE_TREE_SIZE[t.kind].reach * t.scale })),
        ...GIANT_LEAVES.map((c) => ({ x: c.x, z: c.z, reach: GIANT_LEAF_REACH * c.scale })),
        { x: KAPOK.x, z: KAPOK.z, reach: KAPOK.reach },
      ];
    }
    case "moon":
      return [
        ...moonScenery().spires.map((s) => ({ x: s.x, z: s.z, reach: SPIRE_SIZE[s.kind].reach * s.scale })),
        ...GIANT_CRYSTALS.map((c) => ({ x: c.x, z: c.z, reach: c.radius + GIANT_CRYSTAL_LEAN })),
      ];
    case "reef": {
      const { corals, sisters, kelp } = reefScenery();
      return [
        ...kelp.map((k) => ({ x: k.x, z: k.z, reach: KELP_SIZE.reach * k.scale })),
        ...[...corals, ...sisters].map((c) => ({ x: c.x, z: c.z, reach: CORAL_SIZE[c.kind].reach * c.scale })),
        ...GIANT_ANEMONES.map((a) => ({ x: a.x, z: a.z, reach: a.radius + ANEMONE_ARMS })),
      ];
    }
    case "peaks": {
      const { trees, bamboo } = peaksScenery();
      return [
        ...trees.map((t) => ({ x: t.x, z: t.z, reach: PEAK_TREE_SIZE[t.kind].reach * t.scale })),
        ...bamboo.map((b) => ({ x: b.x, z: b.z, reach: BAMBOO_SIZE.reach * b.scale })),
      ];
    }
    case "canyon": {
      const { cacti, palms } = canyonScenery();
      return [
        ...cacti.map((c) => ({ x: c.x, z: c.z, reach: CACTUS_SIZE[c.kind].reach * c.scale })),
        ...palms.map((p) => ({ x: p.x, z: p.z, reach: PALM_SIZE.reach * p.scale })),
      ];
    }
    case "town":
      return townScenery().trees.map((t) => ({ x: t.x, z: t.z, reach: TOWN_TREE_SIZE[t.kind].reach * t.scale }));
    case "railway":
      return railwayScenery().trees.map((t) => ({ x: t.x, z: t.z, reach: RAILWAY_TREE_SIZE[t.kind].reach * t.scale }));
    case "harbour":
      return harbourScenery().trees.map((t) => ({ x: t.x, z: t.z, reach: HARBOUR_TREE_SIZE[t.kind].reach * t.scale }));
    case "garden": {
      const { flowers, grass } = gardenScenery();
      return [
        ...flowers.map((f) => ({ x: f.x, z: f.z, reach: FLOWER_SIZE[f.kind].reach * f.scale })),
        ...grass.map((g) => ({ x: g.x, z: g.z, reach: GRASS_SIZE.reach * g.scale })),
      ];
    }
    case "city":
      return cityScenery().trees.map((t) => ({ x: t.x, z: t.z, reach: CITY_TREE_SIZE[t.kind].reach * t.scale }));
    case "castle":
      return castleScenery().trees.map((t) => ({ x: t.x, z: t.z, reach: CASTLE_TREE_SIZE[t.kind].reach * t.scale }));
    case "funfair":
      return [
        ...fairScenery().trees.map((t) => ({ x: t.x, z: t.z, reach: FAIR_TREE_SIZE[t.kind].reach * t.scale })),
        { x: LANTERN_TREE.x, z: LANTERN_TREE.z, reach: LANTERN_TREE_REACH },
      ];
    case "airfield":
      return [
        ...airfieldScenery().trees.map((t) => ({ x: t.x, z: t.z, reach: AIRFIELD_TREE_SIZE[t.kind].reach * t.scale })),
        { x: NEST_TREE.x, z: NEST_TREE.z, reach: NEST_TREE_REACH },
      ];
  }
}

/**
 * Storybook Castle as a place to ride: what is under Domino's hooves there,
 * what stands in her way, what there is to leap, and where she waits for
 * Milo. The pony's own rules know nothing of the castle, nor the castle of
 * hers; this is where they meet, as the town's driving ground is for the
 * digger.
 */
import { WORLD } from "@/game/world/castle/config";
import { BALLOON, BRIDGES, DRAGONET_NEST, FREE_HURDLES, HAYSTACKS, HOME, MAZE_GATE, MUSIC_BOX, NPCS, PONY_PLACE, SHUTTERS, SIGNPOST, STEPS, hurdlesInRound, roundsAlong, supportHeight } from "@/game/world/castle/layout";
import { BROOK, COURSE_HALF } from "@/game/world/castle/sites";
import { brookDistance, coastRadius, courseDistance, terrainHeight } from "@/game/world/castle/terrain";
import { castleObstacles, solids } from "@/game/world/clearance";
import { BRIDGE_RAIL_INSET, bridgeLocal } from "@/game/world/props";
import { shoreOf, type KartWorld, type Round } from "./kart";
import { PONY, type PonyWorld } from "./pony";

/** Where Domino waits for Milo. */
export const DOMINO_HOME = PONY_PLACE;

/** How far a friend, the signpost and the other small things reach, for a pony that goes round them. */
const FRIEND_REACH = 0.7;
const POLE_REACH = 0.3;
const BOX_REACH = 0.6;
/** The basket of the balloon, in the middle of its landing place. */
const BASKET_REACH = 1.6;
/** A sleepy little tower with its shutters: the drawn one must keep within this. */
export const SHUTTER_REACH = 0.8;
/** How far apart the rounds stand that keep her between a bridge's walls, and how thick each is. */
const RAILING_STEP = 0.5;
const RAILING_REACH = 0.15;
/** How far the ribbon across the way into the maze reaches to either side of itself. */
const RIBBON_REACH = 0.15;
/** Ground lower than this lies under the shallow water of the ford. */
const WET = -0.1;
/** How far from the middle of a brook its water reaches. */
const BROOK_WATER = BROOK.half + BROOK.ease * 0.4;

/** Whether a point is on the deck of one of the bridges. */
function onDeck(x: number, z: number): boolean {
  return BRIDGES.some((bridge) => {
    const { s, w } = bridgeLocal(bridge, x, z);
    return Math.abs(s) <= bridge.length / 2 && Math.abs(w) <= bridge.width / 2;
  });
}

/** How high the ground is under her, for deep water: on a bridge it is the deck, high and dry over the moat. */
const groundUnder = (x: number, z: number) => (onDeck(x, z) ? supportHeight(x, z) : terrainHeight(x, z));

const wet = (x: number, z: number) => !onDeck(x, z) && (terrainHeight(x, z) < WET || brookDistance(x, z) < BROOK_WATER);

/** The low walls along both sides of each bridge, as rows of rounds so close together that she never slips between them into the moat. */
function railings(): Round[] {
  return BRIDGES.flatMap((bridge) => {
    const line = bridge.width / 2 - BRIDGE_RAIL_INSET;
    const count = Math.round(bridge.length / RAILING_STEP) + 1;
    return [-1, 1].flatMap((side) =>
      Array.from({ length: count }, (_, i) => {
        const along = -bridge.length / 2 + (i * bridge.length) / (count - 1);
        return {
          x: bridge.x + bridge.dirX * along + bridge.dirZ * side * line,
          z: bridge.z + bridge.dirZ * along - bridge.dirX * side * line,
          reach: RAILING_REACH,
        };
      }),
    );
  });
}

/** What stands about besides the castle, its trees and its jumps. */
function standing(): Round[] {
  return [
    { x: HOME.x, z: HOME.z, reach: HOME.radius },
    { x: BALLOON.x, z: BALLOON.z, reach: BASKET_REACH },
    { x: SIGNPOST.x, z: SIGNPOST.z, reach: POLE_REACH },
    { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: BOX_REACH },
    { x: DRAGONET_NEST.x, z: DRAGONET_NEST.z, reach: DRAGONET_NEST.radius },
    ...NPCS.map((npc) => ({ x: npc.x, z: npc.z, reach: FRIEND_REACH })),
    ...STEPS.map((step) => ({ x: step.x, z: step.z, reach: step.radius })),
    ...HAYSTACKS.map((hay) => ({ x: hay.x, z: hay.z, reach: hay.capRadius })),
    ...SHUTTERS.map((spot) => ({ x: spot.x, z: spot.z, reach: SHUTTER_REACH })),
    ...railings(),
  ];
}

let inHerWay: readonly Round[] | null = null;
let inTheGames: readonly Round[] | null = null;
let inHisWay: readonly Round[] | null = null;

/** Everything Domino goes round. It is gathered the first time she needs it, so a game that never comes to the castle never plants its trees. */
const herThings = () => (inHerWay ??= [...castleObstacles(), ...standing()]);
/**
 * The same and the ribbon across the way into the maze, while one of the games on her back is on. The course goes by so near that a child who
 * steers late could ride in there and hardly get out again, and neither game has anything to do inside.
 */
const gameThings = () => (inTheGames ??= [...herThings(), ...roundsAlong(MAZE_GATE, RIBBON_REACH)]);

/** The castle's ground under a pony, with what it is like to go over, what there is on it to leap and what stands in her way. */
function ridden(surface: PonyWorld["surface"], hurdles: PonyWorld["hurdles"], things: () => readonly Round[]): PonyWorld {
  return {
    support: supportHeight,
    ground: groundUnder,
    deepWater: WORLD.deepWaterLimit,
    shore: shoreOf(coastRadius, PONY.wadesTo),
    surface,
    hurdles,
    get obstacles() {
      return things();
    },
  };
}

const goodGoing: PonyWorld["surface"] = (x, z) => (wet(x, z) ? "water" : "road");

/** The castle and its park as they are ridden through for fun: everything there is to leap, and good going everywhere but in the water. */
export const CASTLE_PARK: PonyWorld = ridden(goodGoing, FREE_HURDLES, herThings);

/** The same with the maze closed: the ground of Royal Orders, and the ground a way is found over for whoever is lost in a game. */
export const GAME_PARK: PonyWorld = ridden(goodGoing, FREE_HURDLES, gameThings);

/** The same ground for Milo on foot, when she sets him down: the jumps are in his way too. */
export const CASTLE_GROUND: KartWorld = {
  support: supportHeight,
  ground: groundUnder,
  deepWater: WORLD.deepWaterLimit,
  surface: CASTLE_PARK.surface,
  get obstacles() {
    return (inHisWay ??= [...solids("castle"), ...standing()]);
  },
};

const races = new Map<number, PonyWorld>();

/** The course of the Castle Gallop in one of its races: that race's jumps, and long grass a little way off the mown way round. */
export function courseGround(round: number): PonyWorld {
  let ground = races.get(round);
  if (!ground) {
    ground = ridden((x, z) => (wet(x, z) ? "water" : courseDistance(x, z) > COURSE_HALF + 1.2 ? "sand" : "road"), hurdlesInRound(round), gameThings);
    races.set(round, ground);
  }
  return ground;
}

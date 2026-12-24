/**
 * Skylark Airfield as a sky to fly in: what Buttercup rolls and floats on,
 * what is below her and in her way, where there is room to come down, and the
 * bays where she waits for Milo. Her own rules know nothing of the airfield;
 * this is where the two meet.
 *
 * What stands about is gathered when it is first asked for, and not as the
 * game starts: it takes the island's trees, and growing those takes a moment
 * that nobody should wait for who is on another island.
 */
import { WORLD } from "@/game/world/airfield/config";
import {
  BALLOON,
  BRIDGES,
  CARGO_PLANE,
  CHIMES,
  CUSHIONS,
  GLIDER_NESTS,
  HAT_BOXES,
  HEDGE_ANIMALS,
  HOME,
  LIGHTHOUSE,
  MAST,
  MUSIC_BOX,
  NEST_TREE,
  NPCS,
  PARASOLS,
  PARKED_PLANES,
  PINWHEELS,
  SIGNPOST,
  STRIPED_TENTS,
  TERMINAL,
  TOWER,
  WINDMILL,
  WINDSOCK,
  laidGround,
  type LandmarkSpec,
} from "@/game/world/airfield/layout";
import { NEST_TREE_REACH, TREE_SIZE, getScenery } from "@/game/world/airfield/scenery";
import { BAYS, HANGAR, HANGARS } from "@/game/world/airfield/sites";
import { BASE_HEIGHT } from "@/game/world/airfield/terrain";
import { solids } from "@/game/world/clearance";
import { propHeightAt } from "@/game/world/props";
import type { BridgeSpec, Point3 } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import type { PlaneBay, PlaneField } from "./freePlane";
import type { KartWorld, Round } from "./kart";
import { parkedPlane, type AirRound, type AirSpace, type Hall, type Plane } from "./plane";

/** Something that is made when it is first asked for, and kept. */
function once<T>(make: () => T): () => T {
  let made: T | undefined;
  return () => (made ??= make());
}

/** The height of the ground as it is drawn, so that she touches just what a child sees her touch. */
const drawnGround = (x: number, z: number) => getWorld("airfield").groundHeight(x, z);

/** What her wheels and floats stand on: the ground, a lawn of the World Garden, or the water. */
const footing = (x: number, z: number) => Math.max(drawnGround(x, z), laidGround(x, z), WORLD.seaLevel);

// ---------------------------------------------------------------------------
// In the air's way
// ---------------------------------------------------------------------------

/** The sails of the windmill sweep further out than its foot and higher than its cap. */
const SAILS = { reach: 5.4, over: 3.6 } as const;
/** The tower's glass room is wider than its foot, and the lighthouse has its gallery. */
const EAVES = 0.4;
/** How far the boards with the numbers reach out from the mast. */
const BOARDS = 1.6;
/** The balloon over its basket, from the ground to its top. */
const ENVELOPE = { reach: 2.8, height: 9.6 } as const;
/** The big pinwheels, from the ground to the tips of their sails. */
const SAILWHEEL = { reach: 0.95, height: 3.3 } as const;
/** The friends, whichever way they turn: Stefan is the tallest of them, and the longest from beak to tail. */
const FRIEND = { reach: 1.05, height: 2.5 } as const;
/** How far the windsock blows out from its pole, and how high Milo's cabin is. */
const SOCK_REACH = 1.7;
const CABIN_HEIGHT = 5;
/** How far the terminal reaches from its middle along its length, in three rounds beside each other. */
const TERMINAL_ROUNDS = { apart: 3.6, reach: 3.6 } as const;

const standing = (at: Point3, radius: number, height: number, over = true): AirRound => ({ x: at.x, z: at.z, radius, top: at.y + height, over });
const whole = (thing: LandmarkSpec): AirRound => standing(thing, thing.radius, thing.height);

/** The friends' planes as they stand about, and the friends beside them. */
const friendsAtHome = once(() => [...PARKED_PLANES.map(whole), ...NPCS.map((npc) => standing(npc, FRIEND.reach, FRIEND.height))]);

function airRounds(): AirRound[] {
  return [
    // Too tall to climb over in a hurry: these she goes round, unless she is above them already.
    standing(TOWER, TOWER.radius + EAVES, TOWER.height, false),
    standing(WINDMILL, SAILS.reach, WINDMILL.height + SAILS.over, false),
    standing(LIGHTHOUSE, LIGHTHOUSE.radius + EAVES, LIGHTHOUSE.height, false),
    standing(MAST, BOARDS, MAST.height, false),
    standing(NEST_TREE, NEST_TREE_REACH, NEST_TREE.height, false),
    // And these she rises over.
    ...getScenery().trees.map((t) => standing(t, TREE_SIZE[t.kind].reach * t.scale, TREE_SIZE[t.kind].height * t.scale)),
    ...[-1, 0, 1].map((i) => standing({ ...TERMINAL, x: TERMINAL.x + i * TERMINAL_ROUNDS.apart, z: TERMINAL.z - 1 }, TERMINAL_ROUNDS.reach, TERMINAL.height)),
    ...PARASOLS.map((p) => standing(p, p.radius, p.height)),
    whole(CARGO_PLANE),
    standing(WINDSOCK, SOCK_REACH, WINDSOCK.height),
    ...STRIPED_TENTS.map(whole),
    ...friendsAtHome(),
    ...HEDGE_ANIMALS.map((h) => standing(h, h.radius, h.height)),
    ...HAT_BOXES.map((b) => standing(b, b.radius, b.height)),
    ...PINWHEELS.map((p) => standing(p, SAILWHEEL.reach, SAILWHEEL.height)),
    standing(HOME, HOME.radius, CABIN_HEIGHT),
    standing(BALLOON, ENVELOPE.reach, ENVELOPE.height),
  ];
}

const HALLS: readonly Hall[] = HANGARS.map((h) => ({ x: h.x, z: h.z, halfLength: HANGAR.halfLength, radius: HANGAR.radius, thick: HANGAR.thick, floor: BASE_HEIGHT }));

/** How high the railing of a deck stands over it. */
const RAILING = 1.1;
function top(x: number, z: number): number {
  return Math.max(footing(x, z), propHeightAt([], BRIDGES, x, z) + RAILING);
}

// ---------------------------------------------------------------------------
// On the ground
// ---------------------------------------------------------------------------

/** Her wings reach out over what a kart's bumpers would only just touch. */
const WINGS = 0.8;
/** How far the smaller things reach, for a plane that rolls up to them. */
const FRIEND_REACH = 0.8;
const POST_REACH = 0.3;
const BOX_REACH = 0.6;
const BED_REACH = 0.5;
const BASKET_REACH = 1.6;

/** A deck, closed off along its whole length: she never rolls out onto one, nor under it. */
function closedOff(deck: BridgeSpec): Round[] {
  const pieces = Math.ceil(deck.length / 1.5);
  return Array.from({ length: pieces + 1 }, (_, i) => {
    const s = (i / pieces - 0.5) * deck.length;
    return { x: deck.x + deck.dirX * s, z: deck.z + deck.dirZ * s, reach: deck.width / 2 + 0.3 };
  });
}

/** Everything that stands still and turns her aside as she rolls. */
function onTheGround(): Round[] {
  return [
    ...solids("airfield"),
    { x: HOME.x, z: HOME.z, reach: HOME.radius },
    { x: BALLOON.x, z: BALLOON.z, reach: BASKET_REACH },
    { x: SIGNPOST.x, z: SIGNPOST.z, reach: POST_REACH },
    { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: BOX_REACH },
    ...NPCS.map((npc) => ({ x: npc.x, z: npc.z, reach: FRIEND_REACH })),
    ...GLIDER_NESTS.map((bed) => ({ x: bed.x, z: bed.z, reach: BED_REACH })),
    ...PINWHEELS.map((spot) => ({ x: spot.x, z: spot.z, reach: POST_REACH })),
    ...CUSHIONS.map((c) => ({ x: c.x, z: c.z, reach: c.capRadius })),
    ...HAT_BOXES.map((b) => ({ x: b.x, z: b.z, reach: b.radius })),
    ...CHIMES.map((c) => ({ x: c.x, z: c.z, reach: c.radius })),
    ...BRIDGES.flatMap(closedOff),
  ];
}
const stands = once(onTheGround);
/** The same with room for her wings. */
const rolledInto = once(() => stands().map((thing) => ({ ...thing, reach: thing.reach + WINGS })));
const inTheAir = once(airRounds);
/** While all the friends are up in the air themselves, their places are empty. */
const inTheRace = once(() => inTheAir().filter((thing) => !friendsAtHome().includes(thing)));

/** Level enough to come down on: no more of a rise than this from one side of her to the other. */
const LEVEL = { half: 1.6, rise: 0.5 } as const;
/** As near as this to anything that stands there is no room. */
const ELBOW_ROOM = 2.6;

function isFlat(x: number, z: number): boolean {
  const { half, rise } = LEVEL;
  if (Math.abs(footing(x + half, z) - footing(x - half, z)) > rise || Math.abs(footing(x, z + half) - footing(x, z - half)) > rise) return false;
  return stands().every((thing) => Math.abs(thing.x - x) > thing.reach + ELBOW_ROOM || Math.hypot(thing.x - x, thing.z - z) > thing.reach + ELBOW_ROOM);
}

/** How far the sky goes from the middle of the island, and how high over the sea. */
const EDGE = 165;
const CEILING = 45;

/** What her wheels and floats roll on, and what stands there. */
const ROADS: KartWorld = {
  support: footing,
  ground: footing,
  // She rolls on grass as she does on the runway, and floats as easily.
  surface: () => "road",
  deepWater: -Infinity,
  get obstacles() {
    return rolledInto();
  },
};
const isWater = (x: number, z: number) => drawnGround(x, z) < WORLD.seaLevel && laidGround(x, z) === -Infinity;

const skyWhere = (flat: AirSpace["flat"], rounds = inTheAir): AirSpace => ({
  roads: ROADS,
  top,
  flat,
  water: isWater,
  get rounds() {
    return rounds();
  },
  halls: HALLS,
  edge: EDGE,
  ceiling: CEILING,
});

/** The airfield's sky, and everything in it and under it. */
export const AIRFIELD_SKY: AirSpace = skyWhere(isFlat);
/** The same sky for the games that are flown from beginning to end: she never comes down in one, however low she is flown. */
export const GAME_SKY: AirSpace = skyWhere(() => false);
/** And for the Ring Race, in which the friends fly their planes: she does not rise over places where nothing is to be seen. */
export const RACE_SKY: AirSpace = skyWhere(GAME_SKY.flat, inTheRace);

/** What Milo stands on when he steps out of her: the ground as it is drawn, or a lawn of the World Garden, and no water too deep for him. */
const AIRFIELD_GROUND: KartWorld = {
  support: (x, z) => Math.max(drawnGround(x, z), laidGround(x, z)),
  ground: (x, z) => Math.max(drawnGround(x, z), laidGround(x, z)),
  surface: (x, z) => (Math.max(drawnGround(x, z), laidGround(x, z)) < WORLD.seaLevel ? "water" : "road"),
  deepWater: WORLD.deepWaterLimit,
  get obstacles() {
    return stands();
  },
};

/**
 * How she comes down to each of her bays by herself: along the strip that lies
 * free and level through it, in degrees from south to east, one way or the
 * other; and how far before the middle of the bay she touches the ground.
 */
const STRIPS: Record<string, { along: number; touch: readonly [number, number] }> = {
  apron: { along: 0, touch: [20, 20] },
  meadow: { along: 110, touch: [14, 14] },
  wood: { along: 90, touch: [8.5, 9] },
  garden: { along: 62, touch: [14, 14] },
};

/** The four bays she waits in: the one on the apron first. */
export const PLANE_BAYS: readonly (PlaneBay & { id: string })[] = BAYS.map((bay) => {
  const { along, touch } = STRIPS[bay.id];
  return { ...bay, ways: touch.map((far, i) => ({ yaw: (along * Math.PI) / 180 - i * Math.PI, touch: far })) };
});

/** Everything Buttercup needs to know about the airfield, with Milo in her or without. */
export const PLANE_FIELD: PlaneField = { sky: AIRFIELD_SKY, ground: AIRFIELD_GROUND, bays: PLANE_BAYS };

/** Buttercup as Milo finds her when he comes to the airfield. */
export function planeAtHome(): Plane {
  return parkedPlane(PLANE_BAYS[0], AIRFIELD_SKY);
}

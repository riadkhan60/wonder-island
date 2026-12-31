/**
 * Builder's Town as a place to drive the digger: what is under its wheels
 * there, what it can bump into, and where it waits for Milo; the courses of
 * the two games played in it; and where Milo stands at the controls of the
 * other four games' machines. The games' own rules know nothing of the
 * town; this is where they meet, as the canyon's driving ground is for the
 * kart.
 */
import { solids } from "@/game/world/clearance";
import { BRIDGE_RAIL_INSET, bridgeLocal } from "@/game/world/props";
import { WORLD } from "@/game/world/town/config";
import {
  BALLOON,
  BRIDGES,
  CUSHIONS,
  DOORS,
  HOME,
  KIT_NEST,
  MUSIC_BOX,
  NPCS,
  RAMP,
  SAND_PILE,
  SIGNPOST,
  STEPS,
  TRUCK,
  supportHeight,
} from "@/game/world/town/layout";
import { DIGGER_BAY, NEW_ROAD, QUARRY } from "@/game/world/town/sites";
import { coastRadius, drivingSurface, terrainHeight } from "@/game/world/town/terrain";
import type { BridgeSpec } from "@/game/world/types";
import type { BridgeCourse } from "./bridgeBuilder";
import { startStack } from "./craneStack";
import type { DigCourse } from "./diggerDig";
import { KART, shoreOf, type DriveSurface, type KartWorld, type Round } from "./kart";
import { startPipes } from "./pipeTunnels";

/** How far a friend, the signpost and the other small things reach, for a digger that bumps into them. */
const FRIEND_REACH = 0.8;
const POLE_REACH = 0.3;
const BOX_REACH = 0.6;
/** The basket of the balloon, in the middle of its landing place. */
const BASKET_REACH = 1.6;
/** A door waiting for its paint, with the pot at its foot: the drawn pieces there must keep within this. */
const DOOR_REACH = 0.6;
/** How far apart the posts that keep the digger off the footbridge stand. */
const FOOTBRIDGE_STEP = 1;
/** How far apart the rounds stand that keep the digger between the road bridge's railings, and how thick each is. */
const RAILING_STEP = 0.5;
const RAILING_REACH = 0.15;

function bridge(id: string): BridgeSpec {
  const found = BRIDGES.find((each) => each.id === id);
  if (!found) throw new Error(`Builder's Town has no bridge called ${id}`);
  return found;
}

/** The humped footbridge, for walking only, and the flat road bridge, wide enough for the digger. */
const FOOTBRIDGE = bridge("town-footbridge");
const ROAD_BRIDGE = bridge("town-road-bridge");

/** Whether a point is on a bridge's deck. */
function onDeck(b: BridgeSpec, x: number, z: number): boolean {
  const { s, w } = bridgeLocal(b, x, z);
  return Math.abs(s) <= b.length / 2 && Math.abs(w) <= b.width / 2;
}

/** How high the ground is under the wheels, for deep water: on the road bridge it is the deck, high and dry over the stream. */
function groundUnder(x: number, z: number): number {
  return onDeck(ROAD_BRIDGE, x, z) ? supportHeight(x, z) : terrainHeight(x, z);
}

/** What the wheels run on: the road bridge is road all the way over, though the stream runs under it. */
function surfaceUnder(x: number, z: number): DriveSurface {
  return onDeck(ROAD_BRIDGE, x, z) ? "road" : drivingSurface(x, z);
}

/**
 * The footbridge is for walking: to the digger it is a row of posts down its
 * middle, as wide as its deck, so the digger stops at its end rather than
 * squeezing onto it and pulling up halfway over the stream. Milo, on foot,
 * walks over it as ever.
 */
function footbridgePosts(): Round[] {
  const count = Math.ceil(FOOTBRIDGE.length / FOOTBRIDGE_STEP) + 1;
  return Array.from({ length: count }, (_, i) => {
    const along = -FOOTBRIDGE.length / 2 + (i * FOOTBRIDGE.length) / (count - 1);
    return { x: FOOTBRIDGE.x + FOOTBRIDGE.dirX * along, z: FOOTBRIDGE.z + FOOTBRIDGE.dirZ * along, reach: FOOTBRIDGE.width / 2 };
  });
}

/**
 * The road bridge's two railings, along the edges of its deck: to the digger
 * each is a row of rounds close enough together that it never slips between
 * them into the stream.
 */
function railings(): Round[] {
  const line = ROAD_BRIDGE.width / 2 - BRIDGE_RAIL_INSET;
  const count = Math.round(ROAD_BRIDGE.length / RAILING_STEP) + 1;
  return [-1, 1].flatMap((side) =>
    Array.from({ length: count }, (_, i) => {
      const along = -ROAD_BRIDGE.length / 2 + (i * ROAD_BRIDGE.length) / (count - 1);
      const across = side * line;
      return {
        x: ROAD_BRIDGE.x + ROAD_BRIDGE.dirX * along + ROAD_BRIDGE.dirZ * across,
        z: ROAD_BRIDGE.z + ROAD_BRIDGE.dirZ * along - ROAD_BRIDGE.dirX * across,
        reach: RAILING_REACH,
      };
    }),
  );
}

/**
 * Everything in the town that stands still and is solid to the digger. Bea's
 * lodge is among the town's solids already, and so are the pipes that lie in
 * Wilf's yard; the singing pipes are sunk level with the grass, so the digger
 * rolls over them.
 */
function standing(): Round[] {
  return [
    ...solids("town"),
    { x: HOME.x, z: HOME.z, reach: HOME.radius },
    { x: BALLOON.x, z: BALLOON.z, reach: BASKET_REACH },
    { x: SIGNPOST.x, z: SIGNPOST.z, reach: POLE_REACH },
    { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: BOX_REACH },
    { x: KIT_NEST.x, z: KIT_NEST.z, reach: KIT_NEST.radius },
    ...NPCS.map((npc) => ({ x: npc.x, z: npc.z, reach: FRIEND_REACH })),
    ...STEPS.map((step) => ({ x: step.x, z: step.z, reach: step.radius })),
    ...CUSHIONS.map((cushion) => ({ x: cushion.x, z: cushion.z, reach: cushion.capRadius })),
    ...DOORS.map((door) => ({ x: door.x, z: door.z, reach: DOOR_REACH })),
    ...footbridgePosts(),
    ...railings(),
  ];
}

let standingThings: readonly Round[] | null = null;

/**
 * The town's ground and everything that stands on it. What stands there is
 * gathered the first time the digger needs it, so a game that never comes
 * to the town never lays out its trees and clutter.
 */
export const TOWN_ROADS: KartWorld = {
  support: supportHeight,
  ground: groundUnder,
  surface: surfaceUnder,
  deepWater: WORLD.deepWaterLimit,
  shore: shoreOf(coastRadius, KART.wade),
  get obstacles() {
    standingThings ??= standing();
    return standingThings;
  },
};

/** Where the digger waits when nobody is driving it: in its bay by the shed, pointing out of it towards the main street. */
export const DIGGER_HOME: { x: number; z: number; yaw: number } = { x: DIGGER_BAY.x, z: DIGGER_BAY.z, yaw: DIGGER_BAY.yaw };

// ---------------------------------------------------------------------------
// The digger's games
// ---------------------------------------------------------------------------

/** How much further than touching it the digger's arm reaches the sand pile and the truck. */
const ARM = 1.2;

/** How near the digger's middle comes to something round, for the arm to reach it from a stop beside it. */
const armsLength = (thing: { radius: number }) => thing.radius + KART.radius + ARM;

/**
 * Where the digger starts Digger Dig: at the quarry's east edge, facing the
 * sand pile but for a quarter of a radian to the truck's side. So the pile
 * stands beside the cab and not behind it in the first picture, and on a wide
 * screen the truck on its other side.
 */
const DIG_START = { x: -24.6, z: -5.5, aside: 0.26 };

/** Digger Dig in the quarry. */
export const TOWN_DIG: DigCourse = {
  world: TOWN_ROADS,
  start: { x: DIG_START.x, z: DIG_START.z, yaw: Math.atan2(SAND_PILE.x - DIG_START.x, SAND_PILE.z - DIG_START.z) + DIG_START.aside },
  pile: { x: SAND_PILE.x, z: SAND_PILE.z, reach: armsLength(SAND_PILE) },
  truck: { x: TRUCK.x, z: TRUCK.z, yaw: QUARRY.truck.yaw, reach: armsLength(TRUCK) },
};

/** How far the island reaches from its middle, its shallows and all: nothing stops the digger from being driven anywhere on it. */
const ISLAND = WORLD.islandRadius + 14;

/** Bridge Builder up the new road: the digger starts a metre short of where the road begins, facing up it, with its three ditches ahead. */
export const TOWN_BRIDGE: BridgeCourse = {
  world: TOWN_ROADS,
  start: { x: NEW_ROAD.x - Math.sin(NEW_ROAD.yaw), z: NEW_ROAD.z - Math.cos(NEW_ROAD.yaw), yaw: NEW_ROAD.yaw },
  road: { x: NEW_ROAD.x, z: NEW_ROAD.z, yaw: NEW_ROAD.yaw, halfWidth: NEW_ROAD.halfWidth },
  ditches: NEW_ROAD.ditches,
  area: { minX: -ISLAND, minZ: -ISLAND, maxX: ISLAND, maxZ: ISLAND },
};

// ---------------------------------------------------------------------------
// Between games
// ---------------------------------------------------------------------------

/**
 * The seed of the deals that wait between games. It never changes, so the
 * town looks the same on every visit; this one deals a cube first to the
 * crane, which shows better on its hook than a flat brick would.
 */
const REST_SEED = 7;

/**
 * What waits at the crane's plot and in the pipe yard while no game is on:
 * the first round of each, dealt by its own rules and not yet played. The
 * crane's stops are marked on the ground for it and the crane holds the
 * first block its picture wants; the pipes lie in the square, still to be
 * turned. A game that is started deals its own.
 */
export const TOWN_REST = {
  stacking: startStack(1, REST_SEED, 0),
  piping: startPipes(1, REST_SEED, 0),
} as const;

// ---------------------------------------------------------------------------
// The machines' controls
// ---------------------------------------------------------------------------

/** Standing at `x`, `z` and facing `at`. */
function facing(x: number, z: number, at: { x: number; z: number }): { x: number; z: number; yaw: number } {
  return { x, z, yaw: Math.atan2(at.x - x, at.z - z) };
}

/**
 * Where Milo stands at a machine's controls while its game is played, facing
 * the machine: south of the crane's row of blocks, opposite the middle of the
 * longest row; at the foot of the scale; beside the top of the barrel ramp;
 * and at the south edge of the yard of pipes, looking over it.
 */
export const CONTROL_SPOTS: Readonly<Record<"stacking" | "weighing" | "rolling" | "piping", { x: number; z: number; yaw: number }>> = {
  stacking: { x: 32, z: 1, yaw: Math.PI },
  weighing: { x: 27, z: 51.5, yaw: Math.PI },
  rolling: facing(-47, 47, RAMP),
  piping: { x: 0, z: -1.2, yaw: Math.PI },
};

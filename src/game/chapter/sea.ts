/**
 * The wide sea of the last chapter: the eighteen islands made small, in two
 * rings about the airfield, so that Milo can fly from one to the next in a
 * few seconds. Every one of them has a cloud asleep on it, and only the
 * highest thing on the island sticks out: a rainbow, a lighthouse, a rocket.
 *
 * It is a sky for Buttercup to fly in, by the same rules as at the airfield,
 * and a world to the water and the sky that are drawn. No list of worlds has
 * it, and nobody ever comes down in it.
 */
import { TAU, clamp, smoothstep } from "@/game/core/math";
import { PLANE, parkedPlane, type AirRound, type AirSpace, type Plane } from "@/game/logic/plane";
import { AIRFIELD } from "@/game/world/airfield";
import { createWorld } from "@/game/world/createWorld";
import { buildHeightGrid, sampleHeightGrid, type HeightGrid } from "@/game/world/heights";
import type { Point3, World, WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { GUEST_WORLDS, type GuestWorld } from "./cast";

/** How wide the sky over it is, and how high, in metres. */
const EDGE = 340;
const CEILING = 40;

export const SEA = {
  /** How deep it is between the islands. */
  bed: -4,
  /** How far the two rings of islands lie from the middle: seven on the first, eleven on the second. */
  rings: [130, 245],
  /** Where Milo comes out of the clouds, high over the airfield, with Rainbow Forest straight ahead. */
  start: { x: 0, y: 26, z: 0, yaw: Math.PI },
} as const;

/** An island made small: where it lies, and how far its shore is from its middle, more or less. */
export interface Islet {
  world: WorldId;
  x: number;
  z: number;
  radius: number;
}

// ---------------------------------------------------------------------------
// Where they lie
// ---------------------------------------------------------------------------

const RADIUS = 18;
const INNER = 7;
/** The first island of the outer ring lies between the last and the first of the inner one, seen from the middle. */
const OUTER_FROM = -TAU / INNER / 2;

function placed(world: GuestWorld, i: number): Islet & { world: GuestWorld } {
  const inner = i < INNER;
  // Round with the sun, from the north.
  const bearing = inner ? (i / INNER) * TAU : OUTER_FROM + ((i - INNER) / (GUEST_WORLDS.length - INNER)) * TAU;
  const far = SEA.rings[inner ? 0 : 1];
  return { world, x: Math.sin(bearing) * far, z: -Math.cos(bearing) * far, radius: RADIUS };
}

/** The eighteen of them, in the order a child has met them. */
export const ISLETS: readonly (Islet & { world: GuestWorld })[] = GUEST_WORLDS.map(placed);

/** And the airfield in the middle, where the party is to be. */
export const HOME_ISLET: Islet = { world: "airfield", x: 0, z: 0, radius: 28 };

const ALL: readonly Islet[] = [HOME_ISLET, ...ISLETS];
const BY_WORLD = new Map(ALL.map((islet) => [islet.world, islet]));

export function isletOf(world: WorldId): Islet {
  return BY_WORLD.get(world)!;
}

// ---------------------------------------------------------------------------
// Their land
// ---------------------------------------------------------------------------

/** Over so many metres the shallows round an island fall away to the bed of the sea. */
const SHALLOWS = 20;
/** From this far out, as a share of the way to the shore, the land comes down to the water. */
const BEACH = 0.8;
/** The lowest any land is inside it, so that no river of the real island cuts a small one in two. */
const LOW = 0.45;
/** How much lower its hills are than the real ones: the snowy mountain keeps more of its height. */
const rise = (world: WorldId): number => (world === "peaks" ? 0.72 : 0.55);

/** How far the real island's shore is from its middle on the average. */
const coasts = new Map<WorldId, number>();
function meanCoast(world: WorldId): number {
  let mean = coasts.get(world);
  if (mean === undefined) {
    const { coastRadius } = getWorld(world);
    mean = Array.from({ length: 48 }, (_, i) => coastRadius((i / 48) * TAU)).reduce((a, b) => a + b, 0) / 48;
    coasts.set(world, mean);
  }
  return mean;
}

/** How far the shore is from an island's middle at an angle, as `coastRadius` of the real one counts them. */
export function isletShore({ world, radius }: Islet, angle: number): number {
  return radius * clamp(getWorld(world).coastRadius(angle) / meanCoast(world), 0.84, 1.16);
}

/** Where on the real island a spot of the small one is: as great a share of the way to the shore. */
export function realPlace(islet: Islet, x: number, z: number): { x: number; z: number } {
  const angle = Math.atan2(z, x);
  const larger = getWorld(islet.world).coastRadius(angle) / isletShore(islet, angle);
  return { x: x * larger, z: z * larger };
}

/**
 * The corners an island's ground is made of: rings round its middle, as shares
 * of the way to the shore, each with as many corners, and every other ring
 * turned by half the way from one corner to the next. What is drawn has the
 * same ones, so that whoever stands on it stands on what is seen.
 */
export const LAND = { rings: [0.09, 0.18, 0.27, 0.36, 0.45, 0.54, 0.63, 0.71, 0.78, 0.84, 0.9, 0.95, 1], sectors: 44 } as const;

/** Where a corner lies, seen from the middle. */
export const landAngle = (ring: number, k: number): number => ((k + (ring % 2) / 2) / LAND.sectors) * TAU;

/** How high every corner is: the middle first, and then ring after ring. */
const lands = new Map<WorldId, Float32Array>();
function landOf(islet: Islet): Float32Array {
  let land = lands.get(islet.world);
  if (!land) {
    const { terrainHeight } = getWorld(islet.world);
    const high = (x: number, z: number, share: number) => {
      const real = realPlace(islet, x, z);
      // The real island's hills, lower, and drawn in to the smaller shore.
      return Math.max(LOW, terrainHeight(real.x, real.z) * rise(islet.world)) * (1 - smoothstep(BEACH, 1, share));
    };
    land = new Float32Array(1 + LAND.rings.length * LAND.sectors);
    land[0] = high(0, 0, 0);
    LAND.rings.forEach((share, ring) => {
      for (let k = 0; k < LAND.sectors; k++) {
        const angle = landAngle(ring, k);
        const far = share * isletShore(islet, angle);
        land![1 + ring * LAND.sectors + k] = high(Math.cos(angle) * far, Math.sin(angle) * far, share);
      }
    });
    lands.set(islet.world, land);
  }
  return land;
}

/** The height of an island's ground so far from its middle. Beyond the shore it is the bed of the sea. */
export function isletHeight(islet: Islet, x: number, z: number): number {
  const far = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  const shore = isletShore(islet, angle);
  if (far >= shore) return SEA.bed * smoothstep(0, SHALLOWS, far - shore);
  const land = landOf(islet);
  const { rings, sectors } = LAND;
  const share = far / shore;
  const outer = rings.findIndex((ring) => ring >= share);
  const round = (angle / TAU + 1) * sectors;
  const corner = (ring: number, k: number) => land[1 + ring * sectors + (((k % sectors) + sectors) % sectors)];
  /** The height on a ring's own line: between which two of its corners. */
  const along = (ring: number, turn: number) => {
    const at = turn - (ring % 2) / 2;
    const k = Math.floor(at);
    return corner(ring, k) + (corner(ring, k + 1) - corner(ring, k)) * (at - k);
  };
  if (outer <= 0) {
    // In the middle all the triangles meet.
    const t = share / rings[0];
    return land[0] + (along(0, round) - land[0]) * t;
  }
  const inner = outer - 1;
  const t = (share - rings[inner]) / (rings[outer] - rings[inner]);
  // Between two rings there is a triangle with its base on one of them and its tip on the other, by turns.
  const at = round - (inner % 2) / 2;
  const k = Math.floor(at);
  const u = at - k;
  // The outer corner that lies between the inner ones k and k + 1.
  const over = k + (inner % 2);
  const [a, b] = [corner(inner, k), corner(inner, k + 1)];
  if (u >= t / 2 && u <= 1 - t / 2) return a + (b - a) * (u - t / 2) + (corner(outer, over) - a) * t;
  // Beside it, with two corners outside.
  return u < t / 2 ? a + (corner(outer, over) - a) * (t / 2 + u) + (corner(outer, over - 1) - a) * (t / 2 - u) : b + (corner(outer, over) - b) * (t / 2 + 1 - u) + (corner(outer, over + 1) - b) * (t / 2 - 1 + u);
}

/** As far as this from its middle an island still changes the sea. */
const reachOf = (islet: Islet): number => islet.radius * 1.16 + SHALLOWS;

/** The island a point is on or near, if there is one: they lie too far apart for two. */
export function isletAt(x: number, z: number): Islet | null {
  return ALL.find((islet) => Math.abs(islet.x - x) < reachOf(islet) && Math.hypot(islet.x - x, islet.z - z) < reachOf(islet)) ?? null;
}

/** The ground anywhere: an island, or the bed of the sea. */
export function seaHeight(x: number, z: number): number {
  const islet = isletAt(x, z);
  return islet ? isletHeight(islet, x - islet.x, z - islet.z) : SEA.bed;
}

// ---------------------------------------------------------------------------
// The clouds asleep on them, and what sticks out
// ---------------------------------------------------------------------------

/** A cloud asleep on an island: how far it reaches from the middle, and how high its back is over the sea. */
export const LID = { radius: 19.5, top: 9.5 } as const;
/** The great cloud asleep on the airfield. */
export const HOME_LID = { radius: 32, top: 15 } as const;
const lidOf = (islet: Islet): { radius: number; top: number } => (islet === HOME_ISLET ? HOME_LID : LID);

/** How high the back of a sleeping cloud is, so far from the middle of its island: level in the middle, and round down to the water at the rim. */
export function lidHeight(islet: Islet, far: number): number {
  const { radius, top } = lidOf(islet);
  const level = radius * 0.56;
  return top * Math.sqrt(1 - clamp((far - level) / (radius + 2 - level), 0, 1) ** 2);
}

export interface Landmark {
  /** From the middle of the island. */
  x: number;
  z: number;
  /** How far it reaches round its own middle, and how high its top is over the sea. */
  radius: number;
  top: number;
  /** What a child would call it. */
  says: string;
}

/** The highest thing on every island. It is what tells a child which island is under the cloud. */
export const LANDMARKS: Readonly<Record<GuestWorld, Landmark>> = {
  forest: { x: 0, z: 0, radius: 7.4, top: 16.5, says: "a rainbow" },
  snow: { x: 0, z: 0, radius: 4.6, top: 16, says: "a giant snowman" },
  beach: { x: 0, z: 0, radius: 3.2, top: 19, says: "a lighthouse" },
  meadow: { x: 0, z: 0, radius: 6, top: 18, says: "a windmill" },
  valley: { x: 0, z: 0, radius: 5, top: 15.5, says: "a dinosaur egg" },
  savanna: { x: 0, z: 0, radius: 7, top: 16.5, says: "a baobab tree" },
  jungle: { x: 0, z: 0, radius: 7.4, top: 22, says: "a jungle tree" },
  moon: { x: 0, z: 0, radius: 3.6, top: 20, says: "a rocket" },
  reef: { x: 0, z: 0, radius: 6.5, top: 17, says: "a ship's mast" },
  peaks: { x: -3, z: -6.6, radius: 2.4, top: 19, says: "a snowy mountain" },
  canyon: { x: 0, z: 0, radius: 7, top: 15.5, says: "a red rock arch" },
  town: { x: 0, z: 0, radius: 6.5, top: 21, says: "a big crane" },
  railway: { x: 0, z: 0, radius: 3, top: 18.5, says: "a clock tower" },
  harbour: { x: 0, z: 0, radius: 6.5, top: 17.5, says: "a sailing ship" },
  garden: { x: 0, z: 0, radius: 6.5, top: 16.5, says: "a giant flower" },
  city: { x: 0, z: 0, radius: 4, top: 22, says: "a tower of gears" },
  castle: { x: 0, z: 0, radius: 3.8, top: 21.5, says: "a castle tower" },
  funfair: { x: 0, z: 0, radius: 8.4, top: 20, says: "a big wheel" },
};

/** So high over its ground whatever else is on an island reaches at the most, once it is awake: she is held over it. */
export const CANOPY = 4;

/**
 * Where an island's cloud waits while everybody climbs aboard: beside the
 * island, on the side of the airfield, low enough to hop onto.
 */
export const BOAT = { far: 34, radius: 8, deck: 7, top: 12.5 } as const;
export function boatPlace(islet: Islet): Point3 {
  const far = Math.hypot(islet.x, islet.z);
  const share = (far - BOAT.far) / far;
  return { x: islet.x * share, y: BOAT.deck, z: islet.z * share };
}

// ---------------------------------------------------------------------------
// The sky over it
// ---------------------------------------------------------------------------

/** What is asleep and what is under way: the sky is another one with every cloud that gets up. */
export interface SeaWeather {
  asleep(world: WorldId): boolean;
  /** Whether an island's cloud lies beside it and takes everybody aboard. */
  boat(world: GuestWorld): boolean;
}

/** An island's ground on a grid of a metre, for her to be held over: the real heights take too long to ask for a dozen times in every frame. */
const grounds = new Map<WorldId, HeightGrid>();
function groundOf(islet: Islet): HeightGrid {
  let grid = grounds.get(islet.world);
  if (!grid) {
    const size = 2 * Math.ceil(islet.radius * 1.16 + 2);
    grid = buildHeightGrid((x, z) => Math.max(0, isletHeight(islet, x, z)), size, size);
    grounds.set(islet.world, grid);
  }
  return grid;
}

const landmarkRounds = (): AirRound[] =>
  ISLETS.map((islet) => {
    const { x, z, radius, top } = LANDMARKS[islet.world];
    return { x: islet.x + x, z: islet.z + z, radius, top, over: false };
  });
const boatRound = (islet: Islet): AirRound => {
  const { x, z } = boatPlace(islet);
  return { x, z, radius: BOAT.radius, top: BOAT.top, over: true };
};

/** The sky as Buttercup flies in it. She is lifted over clouds and land, goes round what is tall, and never comes down. */
export function seaSky(weather: SeaWeather): AirSpace {
  return {
    roads: { support: () => 0, ground: seaHeight, surface: () => "water", deepWater: -Infinity, obstacles: [] },
    top(x, z) {
      const islet = isletAt(x, z);
      if (!islet) return 0;
      const [dx, dz] = [x - islet.x, z - islet.z];
      const far = Math.hypot(dx, dz);
      const shore = islet.radius * 1.16;
      const land = far < shore + 2 ? sampleHeightGrid(groundOf(islet), dx, dz) + CANOPY * (1 - smoothstep(shore - 4, shore + 1, far)) : 0;
      return Math.max(0, land, weather.asleep(islet.world) ? lidHeight(islet, far) : 0);
    },
    flat: () => false,
    water: () => true,
    rounds: [...landmarkRounds(), ...ISLETS.filter(({ world }) => weather.boat(world)).map(boatRound)],
    halls: [],
    edge: EDGE,
    ceiling: CEILING,
  };
}

/** The sea before anybody has been woken. */
export const SEA_SKY: AirSpace = seaSky({ asleep: () => true, boat: () => false });

/** Buttercup in the air there, on her way at her easy pace. */
export function inTheAir({ x, y, z, yaw }: Point3 & { yaw: number }): Plane {
  return { ...parkedPlane({ x, z, yaw }, SEA_SKY), y, level: y, speed: PLANE.cruise, airborne: true };
}

/** Which way it is from one place to another, and how far. */
export function wayTo(from: { x: number; z: number }, to: { x: number; z: number }): { yaw: number; far: number } {
  return { yaw: Math.atan2(to.x - from.x, to.z - from.z), far: Math.hypot(to.x - from.x, to.z - from.z) };
}

// ---------------------------------------------------------------------------
// As a world to draw
// ---------------------------------------------------------------------------

/**
 * The sea as a world, so that its water, its sky and Milo himself are drawn as
 * they are on any island. It is made from the airfield's own definition with
 * nothing standing in it: nobody lives here, and there is nothing to find.
 */
export const SEA_WORLD: World = createWorld({
  ...AIRFIELD,
  name: "The Wide Sea",
  config: { ...AIRFIELD.config, size: 760, segments: 380 },
  spawn: { x: SEA.start.x, z: SEA.start.z, yaw: SEA.start.yaw },
  terrainHeight: seaHeight,
  pathDistance: () => Infinity,
  coastRadius: (angle) => isletShore(HOME_ISLET, angle),
  stars: [],
  npcs: [],
  mission: { ...AIRFIELD.mission, littleOnes: [], beds: [] },
  puzzles: [],
  hunt: undefined,
  job: { ...AIRFIELD.job, spots: [] },
  chimes: [],
  bridges: [],
  steps: [],
  bouncers: [],
  clouds: undefined,
  fans: undefined,
  laidGround: undefined,
});

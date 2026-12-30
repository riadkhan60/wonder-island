/**
 * The places that sound: falling and running water, and the sea along the
 * shore. Pure rules: which of them can be heard where Milo stands, how loud
 * and how deep. `placesNow.ts` asks them as he goes, and `audio.ts` lets
 * their one endless sound swell and fade.
 */
import { clamp } from "@/game/core/math";
import { WHEEL_SITE } from "@/game/world/city/sites";
import { BROOKS } from "@/game/world/castle/sites";
import { polylineDistance } from "@/game/world/curves";
import { RIVER_CENTERLINE as FOREST_RIVER } from "@/game/world/forest/terrain";
import { STREAM as GARDEN_STREAM } from "@/game/world/garden/sites";
import { BAY } from "@/game/world/harbour/sites";
import { FALLS } from "@/game/world/jungle/layout";
import { RIVER_CENTERLINE as JUNGLE_RIVER } from "@/game/world/jungle/terrain";
import { BROOK_CENTERLINE } from "@/game/world/meadow/terrain";
import { STREAM as RAILWAY_STREAM } from "@/game/world/railway/sites";
import { RIVER_CENTERLINE as SAVANNA_RIVER } from "@/game/world/savanna/terrain";
import { FOUNTAIN, STREAM as TOWN_STREAM } from "@/game/world/town/sites";
import type { Point2, World, WorldId } from "@/game/world/types";
import { RIVER_CENTERLINE as VALLEY_RIVER } from "@/game/world/valley/terrain";
import { getWorld } from "@/game/world/worlds";

/** Water that falls or runs, and the slow waves along a shore. */
export type PlaceId = "place-water" | "place-shore";

/** How a place sounds from where Milo is: how fast its sound plays (deeper below 1) and how loud it is, from 0 to 1. */
export interface PlaceSound {
  id: PlaceId;
  rate: number;
  volume: number;
}

export interface Place extends PlaceSound {
  world: WorldId;
  /** What is seen there. */
  what: string;
  /** Where it is: a single spot, or a line that it runs along. */
  line: readonly Point2[];
  /** It is as loud as it gets this near to the line, and cannot be heard any more this far from it. */
  near: number;
  far: number;
}

const spot = ({ x, z }: Point2): readonly Point2[] => [{ x, z }];

/** Water that runs by between its banks: only a murmur, a few steps from it. */
const running = (world: WorldId, what: string, line: readonly Point2[], rate: number, near: number): Place => ({ world, what, line, near, far: near + 8, id: "place-water", rate, volume: 0.4 });

/** The edge of the harbour's bay, once round, its corners cut as they are rounded there. */
const QUAYS: readonly Point2[] = (() => {
  const { x, z, halfX, halfZ, corner } = BAY;
  const cut = corner * 0.6;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([a, b]) => {
    const [side, end] = [{ x: x + a * halfX, z: z + b * (halfZ - cut) }, { x: x + a * (halfX - cut), z: z + b * halfZ }];
    return a === b ? [side, end] : [end, side];
  });
})();

export const PLACES: readonly Place[] = [
  // The biggest of all: heard from the hut, and deep.
  { world: "jungle", what: "the waterfall", line: spot({ x: FALLS.x, z: FALLS.landZ }), near: 6, far: 36, id: "place-water", rate: 0.8, volume: 1 },
  { world: "town", what: "the fountain", line: spot(FOUNTAIN), near: 3.2, far: 14, id: "place-water", rate: 1.3, volume: 0.5 },
  { world: "city", what: "the water wheel", line: spot(WHEEL_SITE), near: 5, far: 17, id: "place-water", rate: 0.94, volume: 0.6 },
  running("forest", "the river", FOREST_RIVER, 1.1, 3),
  running("meadow", "the brook", BROOK_CENTERLINE, 1.3, 2.5),
  running("valley", "the river", VALLEY_RIVER, 1.1, 3),
  running("savanna", "the river", SAVANNA_RIVER, 1.1, 3),
  running("jungle", "the river", JUNGLE_RIVER, 1.06, 3),
  running("garden", "the stream", GARDEN_STREAM.points, 1.16, 4),
  running("town", "the stream", TOWN_STREAM.points, 1.16, 4),
  running("railway", "the stream", RAILWAY_STREAM.points, 1.16, 4),
  ...BROOKS.map(({ id, points }) => running("castle", `the ${id} brook`, points, 1.3, 2)),
  // The harbour is round a bay in the middle of its island: along its quays the sea is as near as at the shore outside.
  {
    world: "harbour",
    what: "the bay",
    line: QUAYS,
    near: 4,
    far: 17,
    id: "place-shore",
    rate: 1.08,
    volume: 0.7,
  },
];

/** The islands that have no waves to be heard: the reef lies under the sea, and what is round the moon is stars. */
const NO_SHORE: readonly WorldId[] = ["reef", "moon"];
export const hasShore = (world: WorldId): boolean => !NO_SHORE.includes(world);

/** The sea along an island's coast: as loud as it gets this near to the water's edge, and gone this far inland. */
export const SHORE = { near: 3, far: 18, volume: 0.9, rate: 1 } as const;

/** In so many directions from its middle an island's coast is looked for, every so many metres. */
const COAST = { directions: 96, step: 0.5, mouth: 3 } as const;

/** Of every island, as far as it has been looked for. */
const coasts = new Map<WorldId, number[]>();

/**
 * How far from the middle of an island its outermost dry land ends, in one of
 * the directions. Each is looked for once, when Milo first comes that way: all
 * of them together would hold up a phone as he lands.
 */
function landEnds(world: World, direction: number): number {
  let coast = coasts.get(world.id);
  if (!coast) coasts.set(world.id, (coast = []));
  const known = coast[direction];
  if (known !== undefined) return known;
  const angle = (direction / COAST.directions) * 2 * Math.PI;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const { size, seaLevel } = world.config;
  let r = size / 2 - 1;
  while (r > 0 && world.groundHeight(sin * r, cos * r) < seaLevel) r -= COAST.step;
  coast[direction] = r;
  return r;
}

/** Where the waves are heard from in one of the directions: where the land ends, and where a river runs out to sea, across its mouth. */
function coastAt(world: World, direction: number): number {
  const { directions, mouth } = COAST;
  const here = landEnds(world, direction % directions);
  let most = here;
  for (let k = -mouth; k <= mouth; k++) most = Math.max(most, landEnds(world, (direction + k + directions) % directions));
  // Beside a mouth the land is where it is; only what is cut far into it is bridged.
  return most - here > 6 ? most : here;
}

/** How far it is from here to the sea round the island, more or less; less than 0 out in the water. */
export function toTheSea(world: World, x: number, z: number): number {
  const at = ((Math.atan2(x, z) / (2 * Math.PI) + 1) % 1) * COAST.directions;
  const i = Math.floor(at);
  const a = coastAt(world, i);
  return a + (coastAt(world, i + 1) - a) * (at - i) - Math.hypot(x, z);
}

/** From 1 near a place to 0 far from it, gently at both ends. */
function nearness(distance: number, near: number, far: number): number {
  const t = clamp((far - distance) / (far - near), 0, 1);
  return t * t * (3 - 2 * t);
}

const distanceTo = ({ line }: Place, x: number, z: number): number => (line.length === 1 ? Math.hypot(x - line[0].x, z - line[0].z) : polylineDistance(line, x, z));

/** Softer than this it is not worth playing. */
const FAINT = 0.02;

/**
 * What is to be heard of the places round a spot on an island, or null where
 * all is quiet. The loudest kind is heard alone. Between two waters of
 * different depth it glides from the one to the other. It is rounded, so that
 * it changes only when that can be heard.
 */
export function placeSound(world: WorldId, x: number, z: number): PlaceSound | null {
  // Of each kind: how loud the loudest is; and how deep, where the loud count for more than the soft.
  const heard = { "place-water": { top: 0, all: 0, depth: 0 }, "place-shore": { top: 0, all: 0, depth: 0 } };
  const add = (id: PlaceId, volume: number, rate: number) => {
    const kind = heard[id];
    kind.top = Math.max(kind.top, volume);
    kind.all += volume ** 2;
    kind.depth += volume ** 2 * rate;
  };
  for (const place of PLACES) if (place.world === world) add(place.id, place.volume * nearness(distanceTo(place, x, z), place.near, place.far), place.rate);
  if (hasShore(world)) add("place-shore", SHORE.volume * nearness(toTheSea(getWorld(world), x, z), SHORE.near, SHORE.far), SHORE.rate);

  const id: PlaceId = heard["place-water"].top >= heard["place-shore"].top ? "place-water" : "place-shore";
  const { top, all, depth } = heard[id];
  if (top < FAINT) return null;
  return { id, rate: Math.round((depth / all) * 50) / 50, volume: Math.max(0.05, Math.round(top * 20) / 20) };
}

/**
 * High up over Skylark Airfield: the clouds that hold Milo, the wind of the
 * Big Fan that carries him up to them, the wind from the sea that brings
 * whoever floats out over deep water back to land, and the air that slides him
 * off whatever stands tall. What his body makes of all this, his parachute
 * among it, is in `locomotion.ts`.
 *
 * Nobody is lost up here, and nobody falls. Wherever a child steers, Milo
 * comes down softly, on ground that he can walk home from.
 */
import { PLAYER } from "@/game/config/player";
import { clamp, smoothstep } from "@/game/core/math";
import type { CloudSpec, Point2, World } from "@/game/world/types";
import { AIRFIELD_SKY } from "./airfieldSite";
import type { AirAround } from "./locomotion";
import type { AirRound } from "./plane";

type At = { x: number; y: number; z: number };

// ---------------------------------------------------------------------------
// Clouds
// ---------------------------------------------------------------------------

/** Feet this little under a cloud's top are standing on it. */
const ON_TOP = 0.02;

const over = (cloud: CloudSpec, at: Point2) => Math.hypot(at.x - cloud.x, at.z - cloud.z) <= cloud.radius;

/** The cloud that somebody at a place stands on or would come down on; the highest, if there are several. */
export function cloudUnder(clouds: readonly CloudSpec[] | undefined, at: At): CloudSpec | null {
  let under: CloudSpec | null = null;
  for (const cloud of clouds ?? []) if (cloud.y <= at.y + ON_TOP && (!under || cloud.y > under.y) && over(cloud, at)) under = cloud;
  return under;
}

/**
 * The top of the cloud that catches somebody whose feet were at `before` and
 * are now at `next`, or null. Only from above: on the way up he goes through.
 */
export function caughtByCloud(clouds: readonly CloudSpec[] | undefined, before: number, next: At): number | null {
  for (const cloud of clouds ?? []) if (before >= cloud.y - ON_TOP && next.y <= cloud.y && over(cloud, next)) return cloud.y;
  return null;
}

/** Feet this little under a deck or a step are still up on it: he may be halfway onto it. */
const UP_THERE = 0.4;

/**
 * What the soft shadow of somebody falls on, and whether it lies level there:
 * the cloud he is on or over, the deck or the step he is up on, or else the
 * ground, whose slope it follows. Told in `out`, if there is one, so that it
 * can be asked for in every picture.
 */
export function shadowFloor(world: Pick<World, "clouds" | "groundHeight" | "propHeight">, at: At, out = { y: 0, level: false }): { y: number; level: boolean } {
  const cloud = cloudUnder(world.clouds, at);
  out.level = true;
  if (cloud) {
    out.y = cloud.y;
    return out;
  }
  const ground = world.groundHeight(at.x, at.z);
  const prop = world.propHeight(at.x, at.z);
  out.level = prop > ground && at.y > prop - UP_THERE;
  out.y = out.level ? prop : ground;
  return out;
}

/** How high somebody's feet are over the ground, the deck or the sea right under them. A cloud between is none of these. */
export const heightOver = (world: World, at: At): number => at.y - Math.max(world.groundHeight(at.x, at.z), world.propHeight(at.x, at.z), world.config.seaLevel);

/** Feet so high over that are up in the air. */
const ALOFT = 3;

/**
 * Whether somebody is up in the air, flying, floating or on a cloud. Then
 * nothing on the ground is offered to him: no balloon to climb into, no little
 * one to find, however right under him they are.
 */
export function isAloft(world: World, at: At): boolean {
  return Boolean(world.chute) && heightOver(world, at) > ALOFT;
}

// ---------------------------------------------------------------------------
// Winds
// ---------------------------------------------------------------------------

/** The wind from the sea, in metres and seconds. */
export const SEA_WIND = {
  /** It holds him so high over deep water, higher than the railing of any deck he may be blown over. */
  holds: 3.9,
  blows: 9,
  /** Over a bottom higher than this he may come down and wade. */
  shallow: -0.55,
  /** Over water this shallow it does not blow at all; the deeper it gets, the harder it does. */
  calm: -0.2,
  /** Far out it blows at any height, nearer the shore only for somebody who has come down low: from nothing at the first number to its full strength at the second. */
  far: [8, 30],
  low: [12, 5],
} as const;

/** The air that slides him off something tall: from so high over it, so far clear of it, and no harder than this. */
const SLIDES = { from: 5, clear: 0.6, most: 6 } as const;
/** What stands this high over the ground is tall. On anything lower he may come down. */
const TALL = 3;

/** How far above the end of a fan's wind he still floats down into it. */
const INTO_WIND = 1;

/** Dry ground is this high, and it is looked for on a grid as wide as this. */
const DRY = 0.3;
const GRID = 2.5;

/** What is worked out once for a world, as soon as somebody sets foot on it (see `airAround`). */
interface Lie {
  /** Dry places all along its shores. */
  shores: readonly Point2[];
  tall: readonly AirRound[];
}
const LIES = new WeakMap<World, Lie>();

function lieOf(world: World): Lie {
  let lie = LIES.get(world);
  if (!lie) {
    const dry = (x: number, z: number) => Math.max(world.groundHeight(x, z), world.laidGround?.(x, z) ?? -Infinity) >= DRY;
    const shores: Point2[] = [];
    const half = world.config.size / 2;
    for (let x = -half; x <= half; x += GRID) {
      for (let z = -half; z <= half; z += GRID) {
        if (dry(x, z) && !(dry(x + GRID, z) && dry(x - GRID, z) && dry(x, z + GRID) && dry(x, z - GRID))) shores.push({ x, z });
      }
    }
    lie = { shores, tall: AIRFIELD_SKY.rounds.filter((thing) => thing.top - world.groundHeight(thing.x, thing.z) >= TALL) };
    LIES.set(world, lie);
  }
  return lie;
}

/** The way to the nearest dry land, and how far it is. */
function toLand(world: World, at: Point2): { x: number; z: number; far: number } {
  let square = Infinity;
  let x = 0;
  let z = 0;
  for (const shore of lieOf(world).shores) {
    const dx = shore.x - at.x;
    const dz = shore.z - at.z;
    const away = dx * dx + dz * dz;
    if (away >= square) continue;
    square = away;
    x = dx;
    z = dz;
  }
  const far = Math.sqrt(square);
  return { x: x / Math.max(far, 1e-6), z: z / Math.max(far, 1e-6), far };
}

/** The air sliding somebody off whatever tall is below or beside him. */
function slidOff(world: World, at: At): { x: number; z: number } {
  let [x, z] = [0, 0];
  for (const thing of lieOf(world).tall) {
    const above = at.y - thing.top;
    const dx = at.x - thing.x;
    const dz = at.z - thing.z;
    const reach = thing.radius + SLIDES.clear;
    if (above > SLIDES.from || Math.abs(dx) >= reach || Math.abs(dz) >= reach) continue;
    const away = Math.hypot(dx, dz);
    if (away >= reach) continue;
    // In time to be clear of it when he is as low as its top; from right over its middle, to the south, where most of the island is.
    const push = Math.min(SLIDES.most, (reach - away) / Math.max(0.25, above / PLAYER.chuteFall));
    x += (away > 0.05 ? dx / away : 0) * push;
    z += (away > 0.05 ? dz / away : 1) * push;
  }
  const hard = Math.hypot(x, z);
  return hard > SLIDES.most ? { x: (x * SLIDES.most) / hard, z: (z * SLIDES.most) / hard } : { x, z };
}

/**
 * What the air round somebody does, with his feet at a place. `floating` says
 * whether he hangs under his parachute: the wind from the sea, and the air
 * that slides him off a tree, are for nobody else.
 */
export function airAround(world: World, at: At, floating: boolean): AirAround {
  const support = world.supportHeight(at.x, at.z);
  const { seaLevel, deepWaterLimit } = world.config;
  const floor = Math.max(support, seaLevel, cloudUnder(world.clouds, at)?.y ?? -Infinity);
  const air: AirAround = { below: at.y - floor, upTo: undefined, windX: 0, windZ: 0 };

  const fan = world.fans?.find((f) => at.y >= f.y - 1 && at.y <= f.top + INTO_WIND && Math.hypot(at.x - f.x, at.z - f.z) <= f.radius);
  if (fan) air.upTo = fan.top - at.y;
  if (!floating) {
    // His first jump should not have to wait for this.
    lieOf(world);
    return air;
  }

  if (support < SEA_WIND.calm) {
    const land = toLand(world, at);
    const high = at.y - seaLevel;
    const deep = 1 - smoothstep(deepWaterLimit, SEA_WIND.calm, support);
    const strength = deep * Math.max(smoothstep(SEA_WIND.far[0], SEA_WIND.far[1], land.far), 1 - smoothstep(SEA_WIND.low[1], SEA_WIND.low[0], high));
    air.windX = land.x * SEA_WIND.blows * strength;
    air.windZ = land.z * SEA_WIND.blows * strength;
    if (support < SEA_WIND.shallow) air.upTo ??= SEA_WIND.holds - high;
  }
  const off = slidOff(world, at);
  air.windX = clamp(air.windX + off.x, -SEA_WIND.blows, SEA_WIND.blows);
  air.windZ = clamp(air.windZ + off.z, -SEA_WIND.blows, SEA_WIND.blows);
  return air;
}

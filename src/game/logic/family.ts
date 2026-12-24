/** Where the little ones of a rescue settle once their family is back together, how high they swim under the sea, and how they come along when Milo is up in the air. */
import { angleDelta, clamp, dampAngle, expDamp, TAU } from "@/game/core/math";
import type { CloudSpec, MissionSpec, Point2, Point3, World } from "@/game/world/types";
import { cloudUnder, heightOver, isAloft } from "./aloft";

/** Beside their grown-up, where a world gives them no beds of their own. */
const BESIDE: readonly Point2[] = [
  { x: -1.25, z: 0.75 },
  { x: -0.2, z: 1.5 },
  { x: 1.05, z: 1.1 },
];

/** The spot where one little one settles: its own bed if the world has beds, otherwise a place beside its grown-up. */
export function restingSpot(mission: MissionSpec, grownUp: Point2, index: number): Point2 {
  const bed = mission.beds?.[index];
  if (bed) return bed;
  const beside = BESIDE[index % BESIDE.length];
  return { x: grownUp.x + beside.x, z: grownUp.z + beside.z };
}

/** How far from each other the little ones stand who wait in a row. */
const IN_A_ROW = 0.85;

/** The spot where the so-manyeth of those who come along with Milo waits for him, if they were given a place to stand in a row: `row` is the way it goes on from there. */
export function waitingSpot(waitAt: (Point3 & { row?: Point2 }) | null, order: number): Point2 | null {
  if (!waitAt?.row) return null;
  const along = order * IN_A_ROW;
  return { x: waitAt.x + waitAt.row.x * along, z: waitAt.z + waitAt.row.z * along };
}

/** How far above the sand, or the step below it, a little one floats in a world under the sea. */
export const FLOAT_ABOVE = 0.3;

/**
 * The height a little one swims at in a world under the sea: level with
 * whoever it follows, so the line stays together when Milo swims up, but
 * never lower than floating just above the floor, nor higher than Milo can
 * swim. One that follows no one (`leader` null) floats just above the floor.
 */
export function swimHeight(floor: number, leader: number | null, ceiling: number): number {
  const lowest = floor + FLOAT_ABOVE;
  if (leader === null) return lowest;
  return Math.max(lowest, Math.min(leader, ceiling));
}

/**
 * Whether a little one is out of the world for now and riding along: in a race
 * those who are home with their grown-up; and wherever a race or Milo's own
 * ride takes them along, those he has found and who still follow him.
 */
export function ridesAlong(mode: "hiding" | "following" | "home", ride: { racing: boolean; foundRide: boolean }): boolean {
  return (ride.racing && mode === "home") || (ride.foundRide && mode === "following");
}

// ---------------------------------------------------------------------------
// Up in the air
// ---------------------------------------------------------------------------

/** How the little ones who follow Milo come along: on their feet, sailing behind him, or sitting round him on the cloud he stands on. */
export type Following = "walk" | "sail" | CloudSpec;

/** Once they sail they go on till he is as low as this, and once they sit on a cloud with him he may hop so high over it. */
const STILL = { up: 1.2, hopping: 2.2, landed: 0.3 } as const;

/** How they come along with him where he is now, who came along like that `before`. */
export function following(world: World, milo: Point3, before: Following): Following {
  const cloud = cloudUnder(world.clouds, milo);
  if (cloud && milo.y - cloud.y < (before === cloud ? STILL.hopping : STILL.landed)) return cloud;
  if (isAloft(world, milo)) return "sail";
  return before === "sail" && heightOver(world, milo) > STILL.up ? "sail" : "walk";
}

/** The first two sail this far behind him and this far out to the side, and each pair after them so much further; and each a little lower than the one before. */
const FLOCK = { behind: 1.9, out: 2.4, more: { behind: 1.25, out: 0.75 }, lower: 0.16, level: 0.35 } as const;

/** The place of the `order`th little one in the air behind Milo, who flies the way his yaw says: they go like geese, in a line that opens out to both sides. */
export function sailingSpot(order: number, milo: Point3 & { yaw: number }): Point3 {
  const side = order % 2 === 0 ? 1 : -1;
  const pair = Math.floor(order / 2);
  const back = FLOCK.behind + pair * FLOCK.more.behind;
  const out = side * (FLOCK.out + pair * FLOCK.more.out);
  const [sin, cos] = [Math.sin(milo.yaw), Math.cos(milo.yaw)];
  return { x: milo.x + out * cos - back * sin, y: milo.y + FLOCK.level - order * FLOCK.lower, z: milo.z - out * sin - back * cos };
}

/** Where they sit on a cloud: round its middle, so far from its edge, and never nearer to Milo than this. */
const ROUND_HIM = { places: 5, edge: 0.85, from: 0.4, clear: 1 } as const;

/** The place of the `order`th little one on the cloud Milo stands on. It makes room for him wherever he goes. */
export function cloudSpot(cloud: CloudSpec, order: number, milo: Point2): Point2 {
  const round = ROUND_HIM.from + (order * TAU) / ROUND_HIM.places;
  const out = cloud.radius - ROUND_HIM.edge;
  const spot = { x: cloud.x + Math.sin(round) * out, z: cloud.z + Math.cos(round) * out };
  const [dx, dz] = [spot.x - milo.x, spot.z - milo.z];
  if (Math.hypot(dx, dz) >= ROUND_HIM.clear) return spot;
  // Along the edge to the side he is not on, as far as it takes to be clear of him, and never over it.
  const along = dx * Math.cos(round) - dz * Math.sin(round);
  const inward = dx * Math.sin(round) + dz * Math.cos(round);
  const aside = ((along >= 0 ? 1 : -1) * (Math.sqrt(ROUND_HIM.clear ** 2 - inward ** 2) - Math.abs(along))) / out;
  return { x: cloud.x + Math.sin(round + aside) * out, z: cloud.z + Math.cos(round + aside) * out };
}

/** One of them as it goes along: where it is, which way it looks, how far it leans to the right, and how far it has stretched itself out to sail, from 0 on its feet to 1. */
export interface Sailor extends Point3 {
  yaw: number;
  lean: number;
  sails: number;
}

/** How soon one that sails is where it wants to be, how much quicker or slower than he is it flies at most, how soon it looks where he flies, how long it takes to stretch out, how far it leans in a turn, and how far it keeps over whatever is under it. */
const SAILING = { soon: 2.6, quicker: 13, looks: 5, stretches: 0.5, leans: 0.55, most: 0.7, leanSoon: 6, over: 0.5 } as const;

/** Moves one of them on by `dt` seconds towards its place in the air, which goes along with Milo: `moved` is how far he has gone in that time. */
export function sailOn(one: Sailor, to: Point3 & { yaw: number }, moved: Point3, floor: number, dt: number): void {
  const { soon, quicker, looks, stretches, leans, most, leanSoon, over } = SAILING;
  const from = { x: one.x + moved.x, y: one.y + moved.y, z: one.z + moved.z };
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const far = Math.hypot(dx, dy, dz);
  const step = far > 0 ? Math.min(expDamp(0, 1, soon, dt), (quicker * dt) / far) : 0;
  one.x = from.x + dx * step;
  one.z = from.z + dz * step;
  one.y = Math.max(from.y + dy * step, floor + over);
  const yaw = dampAngle(one.yaw, to.yaw, looks, dt);
  // The yaw goes down in a turn to the right.
  const turning = dt > 0 ? -angleDelta(one.yaw, yaw) / dt : 0;
  one.lean = expDamp(one.lean, clamp(turning * leans, -most, most), leanSoon, dt);
  one.yaw = yaw;
  one.sails = Math.min(1, one.sails + dt / stretches);
}

/** How fast one comes down when Milo has landed, and from how high it draws itself up to land on its feet. */
const DOWN = { speed: 4.5, from: 1.4 } as const;

/** Lets one that has sailed glide down to the `floor` under it by itself. */
export function glideDown(one: Sailor, floor: number, dt: number): void {
  one.y = Math.max(floor, one.y - DOWN.speed * dt);
  one.sails = Math.min(one.sails, clamp((one.y - floor) / DOWN.from, 0, 1));
  one.lean = one.y === floor ? 0 : expDamp(one.lean, 0, SAILING.leanSoon, dt);
}

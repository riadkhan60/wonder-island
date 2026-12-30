/**
 * What is solid about a parked vehicle. Whoever runs up to the kart, the
 * digger, the engine or the dragonfly bumps into it and does not walk right
 * into its middle; and whoever hops and comes down on it is in.
 *
 * Everything here is a little smaller than what is drawn, and a good deal
 * smaller than the distance the button to hop in shows at. And it never shuts
 * anyone in: a vehicle that has just come to stand on Milo, or where he could
 * not get away from beside it, stays as open as air until he has gone.
 */
import { PLAYER } from "@/game/config/player";
import type { DriveState } from "./freeDrive";
import { FLYING, type AirWorld, type ShimmerState } from "./dragonflyFlight";
import type { KartWorld } from "./kart";
import type { VehicleKind } from "./vehicles";

/** A block of a vehicle in its own frame, in metres: half as wide and half as long, how far in front of its middle its own middle is, and from how high to how high it reaches. */
export interface Part {
  wide: number;
  long: number;
  ahead: number;
  low: number;
  high: number;
}

const part = (wide: number, long: number, low: number, high: number, ahead = 0): Part => ({ wide, long, ahead, low, high });

/** What each of them is made of, for whoever runs into it. */
export const PARKED: Record<VehicleKind | "shimmer", readonly Part[]> = {
  kart: [part(0.6, 0.8, 0, 0.6)],
  digger: [part(0.75, 0.75, 0, 1.2)],
  engine: [part(0.72, 1.7, 0, 1.4)],
  boat: [part(0.8, 1.25, -0.3, 0.5)],
  hover: [part(0.7, 0.8, 0, 0.5)],
  pony: [part(0.3, 0.7, 0, 1.2)],
  ball: [part(0.85, 0.85, 0, 2)],
  // Her body from the tail to the nose, and her wings across it.
  plane: [part(0.65, 1.5, 0, 1.1), part(1.8, 0.35, 0, 1.1, 0.2)],
  // Her thin tail is left out: nobody notices walking through that, and everybody would notice being stopped by it.
  shimmer: [part(0.4, 1, -0.4, 0.5, 0.2)],
};

/** Something parked: what it is made of, and where it stands. */
export interface Parked {
  parts: readonly Part[];
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** Milo's feet. */
export interface Feet {
  x: number;
  y: number;
  z: number;
}

/** What stands parked for Milo in a world just now, or null while it is on its way somewhere. */
export function parkedOf(kind: VehicleKind | null, drive: DriveState | null, shimmer: ShimmerState | null): Parked | null {
  if (kind && drive) {
    if (drive.mode !== "parked" || (drive.alone && !drive.alone.rests)) return null;
    const { x, y, z, yaw } = drive.kart;
    return { parts: PARKED[kind], x, y, z, yaw };
  }
  if (!shimmer || shimmer.mode !== "parked") return null;
  return { parts: PARKED.shimmer, x: shimmer.x, y: shimmer.y, z: shimmer.z, yaw: shimmer.yaw };
}

/** How far a spot is from the nearest of its parts, over the ground: nothing inside one. */
export function gapTo(parked: Parked, x: number, z: number): number {
  const sin = Math.sin(parked.yaw);
  const cos = Math.cos(parked.yaw);
  const ahead = (x - parked.x) * sin + (z - parked.z) * cos;
  const aside = Math.abs((x - parked.x) * cos - (z - parked.z) * sin);
  let gap = Infinity;
  for (const { wide, long, ahead: middle } of parked.parts) {
    gap = Math.min(gap, Math.hypot(Math.max(0, aside - wide), Math.max(0, Math.abs(ahead - middle) - long)));
  }
  return gap;
}

/** Falling faster than this he comes down out of a hop or off a jetty, and not off a kerb. */
const FALLS = 3;
/** So near its side he has hopped against it, which is meant for in as well; and so far over or under it he may still be then. */
const BRUSH = 0.1;
const OVER = 0.4;
/** Right over it he is caught from so high: whoever runs and hops at it would otherwise sail across, and come down behind it. */
const CAUGHT = 1.2;

/** Whether Milo, in the air, is coming down on it: he has hopped at it or across it, stepped down into it, or floats down on it. */
export function comesDownOn(parked: Parked, milo: Feet, falling: number, floats = false): boolean {
  const top = parked.y + Math.max(...parked.parts.map((p) => p.high));
  const low = parked.y + Math.min(...parked.parts.map((p) => p.low));
  const gap = gapTo(parked, milo.x, milo.z);
  if (gap === 0 && milo.y > low + OVER && milo.y < top + CAUGHT) return true;
  return (floats || falling > FALLS) && gap < PLAYER.radius + BRUSH && milo.y > low - OVER && milo.y < top + OVER;
}

/** The ground Milo walks about on, as far as getting away from something matters. */
export interface WalkedOn {
  walks(x: number, z: number): boolean;
}

/** Nothing further from him than this need be looked at; he has got away once he is so far. */
const AWAY = 5;
const STRIDE = 0.25;

/** Whether he can walk away from where he is while it stands there: he is clear of it, and is not left in a pocket between it and a wall. */
export function leavesHimFree(parked: Parked, milo: Feet, ground: WalkedOn): boolean {
  if (gapTo(parked, milo.x, milo.z) <= PLAYER.radius) return false;
  // So far off nothing of it is in his way.
  if (Math.hypot(milo.x - parked.x, milo.z - parked.z) > AWAY + 3) return true;
  const across = Math.ceil(AWAY / STRIDE);
  const size = across * 2 + 1;
  const seen = new Uint8Array(size * size);
  const next: [number, number][] = [[0, 0]];
  seen[across * size + across] = 1;
  while (next.length > 0) {
    const [i, j] = next.pop()!;
    if (Math.hypot(i, j) * STRIDE >= AWAY - STRIDE) return true;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const [a, b] = [i + di, j + dj];
      const at = (b + across) * size + a + across;
      if (Math.abs(a) > across || Math.abs(b) > across || seen[at]) continue;
      seen[at] = 1;
      const [x, z] = [milo.x + a * STRIDE, milo.z + b * STRIDE];
      if (gapTo(parked, x, z) > PLAYER.radius && ground.walks(x, z)) next.push([a, b]);
    }
  }
  return false;
}

/** The ground of a vehicle, for Milo's own feet: what stops its bumpers stops him, and he does not go into deep water. */
export function walkedByRoad(roads: KartWorld): WalkedOn {
  return { walks: (x, z) => roads.ground(x, z) >= roads.deepWater && roads.obstacles.every((thing) => Math.hypot(thing.x - x, thing.z - z) >= thing.reach + PLAYER.radius * 0.8) };
}

/** The dragonfly's garden, for Milo's feet at a height. */
export function walkedInGarden(air: AirWorld, y: number): WalkedOn {
  return { walks: (x, z) => air.standing(x, z) !== null && air.rounds.every((r) => r.bottom > y + FLYING.above || r.top < y + 0.3 || Math.hypot(r.x - x, r.z - z) >= r.radius + PLAYER.radius * 0.8) };
}

/**
 * The snores of a sleeping cloud: soft bubbles that float beside it. Milo
 * flies through them in any order, and each pops with the next note of the
 * island's own tune; with the last of them the cloud wakes up.
 */
import { TAU } from "@/game/core/math";
import type { Point3, WorldId } from "@/game/world/types";
import { GUEST_WORLDS, type GuestWorld } from "./cast";
import { HOME_ISLET, ISLETS, isletOf, wayTo, type Islet } from "./sea";

/** How they float: all round the cloud, in a garland that leads in to it and on along its side, or winding up round it like stairs. */
export type Snoring = "ring" | "garland" | "stairs";
const WAYS: readonly Snoring[] = ["ring", "garland", "stairs"];

/** Everybody who is with him already helps to wake the next cloud, so it takes fewer as he goes on. */
export function snoresOf(world: GuestWorld): number {
  const i = GUEST_WORLDS.indexOf(world);
  return i < 6 ? 5 : i < 12 ? 4 : 3;
}

export const SNORING = Object.fromEntries(GUEST_WORLDS.map((world, i) => [world, WAYS[i % WAYS.length]])) as Readonly<Record<GuestWorld, Snoring>>;

/** How far from the middle of the island they float. */
const FAR = 24.8;
/** How far apart those of a garland and of stairs are, as an angle round the island. */
const GARLAND = 0.52;
const STAIR = 0.85;
/** How much further out the first of a garland is. */
const LEADS_IN = 26;
/** The lowest stair and the highest. */
const STAIRS = [5.5, 17] as const;
/** How far they bob up and down, and how long that takes. */
const BOB = { far: 0.6, time: 4.6 } as const;

/** The side a child comes from who goes from island to island in order: the first of them comes from home. */
const cameFrom = (world: GuestWorld): Islet => ISLETS[GUEST_WORLDS.indexOf(world) - 1] ?? HOME_ISLET;

/** A place beside an island, a way round it and so far from its middle. */
export function beside(islet: Islet, bearing: number, far: number, y: number): Point3 {
  return { x: islet.x + Math.sin(bearing) * far, y, z: islet.z + Math.cos(bearing) * far };
}

/** Where a snore floats at a time. */
export function snoreAt(world: GuestWorld, i: number, time: number): Point3 {
  const islet = isletOf(world);
  const count = snoresOf(world);
  const from = wayTo(islet, cameFrom(world)).yaw;
  const bob = BOB.far * Math.sin((time / BOB.time + i * 0.31) * TAU);
  switch (SNORING[world]) {
    case "ring":
      return beside(islet, from + (i / count) * TAU, FAR, (i % 2 === 0 ? 8 : 11) + bob);
    case "garland":
      return beside(islet, from + i * GARLAND, FAR + LEADS_IN * (1 - i / (count - 1)) ** 2, 8.5 + 1.8 * Math.cos(i * Math.PI) + bob);
    case "stairs":
      return beside(islet, from + i * STAIR, FAR, STAIRS[0] + ((STAIRS[1] - STAIRS[0]) * i) / (count - 1) + bob);
  }
}

// ---------------------------------------------------------------------------
// Coming near
// ---------------------------------------------------------------------------

/**
 * How near he has to come to a snore, or to a little one: metres from the
 * middle of the plane. Too high or too low is easily done, so it counts for
 * less than beside.
 */
export const NEAR = { reach: 5.5, tall: 1.4, middle: 0.9 } as const;

/** How far a plane is from something in the air, as `NEAR` counts it. */
export function near(plane: Point3, at: Point3): number {
  return Math.hypot(at.x - plane.x, (at.y - plane.y - NEAR.middle) / NEAR.tall, at.z - plane.z);
}

// ---------------------------------------------------------------------------
// Breathing
// ---------------------------------------------------------------------------

/** How long a sleeping cloud takes over a breath, half of it in and half of it out, in seconds; and how many times as long the great one does. */
export const BREATH = { time: 4.4, great: 1.3 } as const;

/** How many breaths a cloud has drawn since the clock began. With each whole number it lies lowest, and half way on to the next one highest. */
export function breaths(world: WorldId, now: number): number {
  return world === "airfield" ? now / (BREATH.time * BREATH.great) : now / BREATH.time + GUEST_WORLDS.indexOf(world) * 0.29;
}

/** How far it has risen with its breath: -1 as it lies lowest, 1 at its highest. It is seen and heard to breathe by this. */
export const risen = (world: WorldId, now: number): number => -Math.cos(breaths(world, now) * TAU);

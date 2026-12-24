/**
 * The little ones slept on the cloud's smallest puffs, and as it gets up the
 * puffs float off with them. Milo flies past, and each hops into a cup on
 * Buttercup's wings. Where they drift is different from island to island: low
 * over the water, at all heights, on the roofs, round and round, in a row for
 * one swoop, or in hiding among the trees.
 */
import { TAU, smoothstep } from "@/game/core/math";
import type { Point3 } from "@/game/world/types";
import { GUEST_WORLDS, passengersOf, type GuestWorld, type Passenger } from "./cast";
import { CANOPY, HOME_ISLET, LANDMARKS, isletHeight, isletOf, wayTo } from "./sea";
import { beside } from "./snores";

export type Drifting = "skimming" | "heights" | "roofs" | "roundabout" | "row" | "hiding";

/** What suits each island: the sea's islands have the water, the high ones the heights, the towns the roofs. */
export const DRIFTING: Readonly<Record<GuestWorld, Drifting>> = {
  forest: "hiding",
  snow: "row",
  beach: "skimming",
  meadow: "hiding",
  valley: "roundabout",
  savanna: "row",
  jungle: "heights",
  moon: "roundabout",
  reef: "skimming",
  peaks: "heights",
  canyon: "row",
  town: "roofs",
  railway: "roundabout",
  harbour: "skimming",
  garden: "hiding",
  city: "roofs",
  castle: "heights",
  funfair: "roofs",
};

const LITTLE = Object.fromEntries(GUEST_WORLDS.map((world) => [world, passengersOf(world).filter((one) => one.kind === "little")])) as unknown as Readonly<
  Record<GuestWorld, readonly Passenger[]>
>;
export const littleOnesOf = (world: GuestWorld): readonly Passenger[] => LITTLE[world];

/** Those who drift round the island keep so far from the cloud that takes everybody aboard, as an angle to either side of it. */
const ASIDE = 0.9;
const HEIGHTS = [9, 19, 5, 24, 14] as const;
/** How long a hiding one takes from one look round to the next, and when in that time it starts to come up, is up, starts to go down and is down. */
const HIDING = { time: 7, rises: 0.1, up: 0.33, sinks: 0.77 } as const;
/** How high over the ground a hiding one's puff is, down among the trees and up for a look. */
const DOWN = 1.4;
const UP = CANOPY + 0.8;
/** How fast the round ones go, in radians a second. */
const TURN = 0.16;

/** How far up a hiding one has come for a look around: 0 to 1. */
export function peeping(world: GuestWorld, i: number, time: number): number {
  const beat = (time / HIDING.time + i * 0.37 + GUEST_WORLDS.indexOf(world) * 0.19) % 1;
  return beat < 0.5 ? smoothstep(HIDING.rises, HIDING.up, beat) : 1 - smoothstep(HIDING.sinks, 1, beat);
}

/** Where a little one's puff would be if it came all the way up. `up` is how far up it is, for those who hide. */
function placeOf(world: GuestWorld, i: number, time: number, up: number): Point3 {
  const islet = isletOf(world);
  const count = littleOnesOf(world).length;
  const boat = wayTo(islet, HOME_ISLET).yaw;
  /** Spread round the island, from one side of the cloud that waits to the other. */
  const round = boat + ASIDE + (i / (count - 1)) * (TAU - 2 * ASIDE);
  const bob = 0.35 * Math.sin((time / 3.8 + i * 0.27) * TAU);
  const ground = (x: number, z: number) => Math.max(0, isletHeight(islet, x - islet.x, z - islet.z));
  switch (DRIFTING[world]) {
    case "skimming":
      return beside(islet, round, i % 2 === 0 ? 29 : 32, 2.3 + bob * 0.4);
    case "heights":
      return beside(islet, round, 27, HEIGHTS[i] + bob);
    case "roofs": {
      const mark = LANDMARKS[world];
      if (i === 0) return { x: islet.x + mark.x, y: mark.top + 1.2 + bob * 0.3, z: islet.z + mark.z };
      const at = beside(islet, boat + (i / count) * TAU, 14.5, 0);
      return { ...at, y: ground(at.x, at.z) + UP + bob * 0.3 };
    }
    case "roundabout":
      return beside(islet, boat + (i / count) * TAU + time * TURN, 21, 7.6 + (i % 2) * 1.4 + bob);
    case "row": {
      // Along the far side of the island, straight on.
      const middle = beside(islet, boat + Math.PI, 29.5, 6 + bob);
      const along = (i - (count - 1) / 2) * 8.4;
      return { x: middle.x + Math.cos(boat) * along, y: middle.y, z: middle.z - Math.sin(boat) * along };
    }
    case "hiding": {
      const at = beside(islet, boat + 0.6 + (i / count) * TAU, 12.8, 0);
      return { ...at, y: ground(at.x, at.z) + DOWN + (UP - DOWN) * up };
    }
  }
}

/** Where a little one is on its puff at a time, as it is drawn. */
export function adriftAt(world: GuestWorld, i: number, time: number): Point3 {
  return placeOf(world, i, time, peeping(world, i, time));
}

/** Where it counts as being for whoever flies past: one in hiding is as easy to pick up as if it looked out. */
export function pickedUpAt(world: GuestWorld, i: number, time: number): Point3 {
  return placeOf(world, i, time, 1);
}

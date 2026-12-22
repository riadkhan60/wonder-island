/**
 * What there is to drive about in each world between its games: the kart in
 * Turbo Canyon and the digger in Builder's Town, each with the ground it
 * drives on, the bay it waits in and its gear. Every other world has nothing
 * to drive.
 */
import type { WorldId } from "@/game/world/types";
import { CANYON_ROADS, KART_HOME } from "./canyonDriving";
import type { KartWorld } from "./kart";
import { DIGGER_HOME, TOWN_ROADS } from "./townSite";

export type VehicleKind = "kart" | "digger";

export interface Vehicle {
  kind: VehicleKind;
  /** The ground it drives on, and everything there it can bump into. */
  roads: KartWorld;
  /** Its bay, where it waits for Milo while nobody is driving it. */
  home: { x: number; z: number; yaw: number };
  /** The share of the go pedal that reaches its wheels: all of it in the kart. */
  gear: number;
}

/** The digger: a steady machine, a good deal slower than the kart. */
export const DIGGER = { gear: 0.6 } as const;

const KART: Vehicle = { kind: "kart", roads: CANYON_ROADS, home: KART_HOME, gear: 1 };
const DIGGER_VEHICLE: Vehicle = { kind: "digger", roads: TOWN_ROADS, home: DIGGER_HOME, gear: DIGGER.gear };

/** What Milo can drive about in a world, or null where there is nothing to drive. */
export function vehicleIn(world: WorldId): Vehicle | null {
  switch (world) {
    case "canyon":
      return KART;
    case "town":
      return DIGGER_VEHICLE;
    default:
      return null;
  }
}

/**
 * What there is to drive about in each world between its games: the kart in
 * Turbo Canyon and the digger in Builder's Town, each with the ground it
 * drives on, the bay it waits in and its gear; and the boat in Puffin
 * Harbour, with the water it sails on. Every other world has nothing to drive.
 */
import type { WorldId } from "@/game/world/types";
import { CANYON_ROADS, KART_HOME } from "./canyonDriving";
import type { DriveEvent, DriveState } from "./freeDrive";
import { leaveBoat, tickSail } from "./freeSail";
import { BOAT_HOME, HARBOUR_WATER, MOORINGS } from "./harbourSite";
import type { KartInput, KartWorld } from "./kart";
import { DIGGER_HOME, TOWN_ROADS } from "./townSite";

export type VehicleKind = "kart" | "digger" | "boat";

export interface Vehicle {
  kind: VehicleKind;
  /** The ground it drives on, and everything there it can bump into. */
  roads: KartWorld;
  /** Its bay, where it waits for Milo while nobody is driving it. */
  home: { x: number; z: number; yaw: number };
  /** The share of the go pedal that reaches its wheels: all of it in the kart. */
  gear: number;
  /** For something that does not go on wheels: its own way of moving on, and of letting Milo out. Without it, it goes as the kart does. */
  own?: {
    tick(state: DriveState, now: number, input: KartInput | null): { state: DriveState; events: DriveEvent[] };
    hopOut(state: DriveState): { state: DriveState; events: DriveEvent[] };
  };
}

/** The digger: a steady machine, a good deal slower than the kart. */
export const DIGGER = { gear: 0.6 } as const;

const KART: Vehicle = { kind: "kart", roads: CANYON_ROADS, home: KART_HOME, gear: 1 };
const DIGGER_VEHICLE: Vehicle = { kind: "digger", roads: TOWN_ROADS, home: DIGGER_HOME, gear: DIGGER.gear };

const BOAT_VEHICLE: Vehicle = {
  kind: "boat",
  roads: HARBOUR_WATER,
  home: BOAT_HOME,
  gear: 1,
  own: {
    tick: (state, now, input) => tickSail(state, now, input, HARBOUR_WATER, MOORINGS),
    hopOut: (state) => leaveBoat(state, HARBOUR_WATER, MOORINGS),
  },
};

/** What Milo can drive about in a world, or null where there is nothing to drive. */
export function vehicleIn(world: WorldId): Vehicle | null {
  switch (world) {
    case "canyon":
      return KART;
    case "town":
      return DIGGER_VEHICLE;
    case "harbour":
      return BOAT_VEHICLE;
    default:
      return null;
  }
}

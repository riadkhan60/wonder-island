/**
 * What there is to drive about in each world between its games: the kart in
 * Turbo Canyon and the digger in Builder's Town, each with the ground it
 * drives on, the bay it waits in and its gear; and the steam engine at
 * Whistle Junction, with the lines it runs on. Every other world has nothing
 * to drive.
 */
import type { WorldId } from "@/game/world/types";
import { CANYON_ROADS, KART_HOME } from "./canyonDriving";
import { hopIn, hopOut, tickDrive, waitingKart, type DriveEvent, type DriveState } from "./freeDrive";
import type { KartWorld } from "./kart";
import { DIGGER_HOME, TOWN_ROADS } from "./townSite";
import { climbIn, hopDown, tickEngine, waitingEngine, type EngineLine } from "./railDrive";
import type { EngineInput } from "./railEngine";
import { ENGINE_LINE, RAILWAY_GROUND } from "./railwaySite";

export type VehicleKind = "kart" | "digger" | "engine";

export interface Vehicle {
  kind: VehicleKind;
  /** The ground it drives on, and everything there it can bump into. */
  roads: KartWorld;
  /** Its bay, where it waits for Milo while nobody is driving it. */
  home: { x: number; z: number; yaw: number };
  /** The share of the go pedal that reaches its wheels: all of it in the kart. */
  gear: number;
  /** Set for the steam engine, which runs on rails: the lines it runs on and where on them it waits. */
  line?: EngineLine;
}

/** The digger: a steady machine, a good deal slower than the kart. */
export const DIGGER = { gear: 0.6 } as const;

const KART: Vehicle = { kind: "kart", roads: CANYON_ROADS, home: KART_HOME, gear: 1 };
const DIGGER_VEHICLE: Vehicle = { kind: "digger", roads: TOWN_ROADS, home: DIGGER_HOME, gear: DIGGER.gear };

/** The steam engine: it goes where the rails go, so its home is a place on them. */
const { x: engineX, z: engineZ, yaw: engineYaw } = waitingEngine(ENGINE_LINE, 0).kart;
const ENGINE_VEHICLE: Vehicle = {
  kind: "engine",
  roads: RAILWAY_GROUND,
  home: { x: engineX, z: engineZ, yaw: engineYaw },
  gear: 1,
  line: ENGINE_LINE,
};

/** What Milo can drive about in a world, or null where there is nothing to drive. */
export function vehicleIn(world: WorldId): Vehicle | null {
  switch (world) {
    case "canyon":
      return KART;
    case "town":
      return DIGGER_VEHICLE;
    case "railway":
      return ENGINE_VEHICLE;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Driving any of them: by the wheels' rules, or by the rails'
// ---------------------------------------------------------------------------

/** A world's vehicle waiting for Milo at its home. */
export function waitingVehicle(vehicle: Vehicle, now: number): DriveState {
  return vehicle.line ? waitingEngine(vehicle.line, now) : waitingKart(vehicle.home, vehicle.roads, now);
}

/** A vehicle left standing just where it is, with nobody in it. */
export function leftStanding(drive: DriveState, vehicle: Vehicle, now: number): DriveState {
  return vehicle.line ? waitingEngine(vehicle.line, now, drive.engine) : waitingKart(drive.kart, vehicle.roads, now);
}

/** Moves a vehicle on to `now`; `input` is null while the child's hands are busy with something else. */
export function tickVehicle(drive: DriveState, now: number, input: EngineInput | null, vehicle: Vehicle): { state: DriveState; events: DriveEvent[] } {
  return vehicle.line ? tickEngine(drive, now, input, vehicle.line) : tickDrive(drive, now, input, vehicle.roads, vehicle.gear);
}

/** Milo gets into a vehicle that is waiting for him. */
export function boardVehicle(drive: DriveState, vehicle: Vehicle, now: number): { state: DriveState; events: DriveEvent[] } {
  return vehicle.line ? climbIn(drive, vehicle.line, now) : hopIn(drive, now);
}

/** The child asks to get out of a vehicle. */
export function leaveVehicle(drive: DriveState, vehicle: Vehicle): { state: DriveState; events: DriveEvent[] } {
  return vehicle.line ? hopDown(drive, vehicle.line) : hopOut(drive, vehicle.roads);
}

/**
 * What there is to drive about in each world between its games: the kart in
 * Turbo Canyon and the digger in Builder's Town, each with the ground it
 * drives on, the bay it waits in and its gear; the steam engine at Whistle
 * Junction, with the lines it runs on; the boat in Puffin Harbour, with the
 * water it sails on; the hover racer in Cogwheel City, with the ground and the
 * water it floats over; Domino the pony in Storybook Castle, with the park she
 * gallops in; and the big clear ball at Lantern Fair, which Milo runs in.
 * Every other world has nothing to drive.
 */
import { PLAYER } from "@/game/config/player";
import type { WorldId } from "@/game/world/types";
import type { ActivityGame } from "./activities";
import { CANYON_ROADS, KART_HOME } from "./canyonDriving";
import { CITY_AIR, CITY_GROUND, RACER_HOME } from "./cityDriving";
import { CASTLE_GROUND, CASTLE_PARK, DOMINO_HOME } from "./castleSite";
import { BALL_HOME, FAIR_GROUND } from "./fairSite";
import { hopIn, hopOut, tickDrive, waitingKart, type DriveEvent, type DriveState } from "./freeDrive";
import { leaveHover, tickHover } from "./freeHover";
import { getDown, tickRiding } from "./freeRide";
import { leaveBall, tickRoll } from "./freeRoll";
import { leaveBoat, tickSail } from "./freeSail";
import { BOAT_HOME, HARBOUR_WATER, MOORINGS } from "./harbourSite";
import { HOVER_STAR_REACH, type HoverInput } from "./hover";
import type { KartWorld } from "./kart";
import { DIGGER_HOME, TOWN_ROADS } from "./townSite";
import { climbIn, hopDown, tickEngine, waitingEngine, type EngineLine } from "./railDrive";
import type { EngineInput } from "./railEngine";
import { ENGINE_LINE, RAILWAY_GROUND } from "./railwaySite";

export type VehicleKind = "kart" | "digger" | "engine" | "boat" | "hover" | "pony" | "ball";

/** The wheel and the pedals, and whatever else some vehicle has to pull or press: the engine's whistle, the racer's Hop. */
export type DriverInput = EngineInput & HoverInput;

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
  /** For something that does not go on wheels: its own way of moving on, and of letting Milo out. Without it, it goes as the kart does. */
  own?: {
    tick(state: DriveState, now: number, input: DriverInput | null): { state: DriveState; events: DriveEvent[] };
    hopOut(state: DriveState): { state: DriveState; events: DriveEvent[] };
  };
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

const HOVER_VEHICLE: Vehicle = {
  kind: "hover",
  roads: CITY_GROUND,
  home: RACER_HOME,
  gear: 1,
  own: {
    tick: (state, now, input) => tickHover(state, now, input, CITY_AIR, CITY_GROUND),
    hopOut: (state) => leaveHover(state, CITY_GROUND),
  },
};

const PONY_VEHICLE: Vehicle = {
  kind: "pony",
  roads: CASTLE_GROUND,
  home: DOMINO_HOME,
  gear: 1,
  own: {
    tick: (state, now, input) => tickRiding(state, now, input, CASTLE_PARK, CASTLE_GROUND),
    hopOut: (state) => getDown(state, CASTLE_GROUND),
  },
};

const BALL_VEHICLE: Vehicle = {
  kind: "ball",
  roads: FAIR_GROUND,
  home: BALL_HOME,
  gear: 1,
  own: {
    tick: (state, now, input) => tickRoll(state, now, input, FAIR_GROUND),
    hopOut: (state) => leaveBall(state, FAIR_GROUND),
  },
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
    case "harbour":
      return BOAT_VEHICLE;
    case "city":
      return HOVER_VEHICLE;
    case "castle":
      return PONY_VEHICLE;
    case "funfair":
      return BALL_VEHICLE;
    default:
      return null;
  }
}

/**
 * How near a star has to be for Milo to catch it: a step, on foot and from
 * every seat but one. The stars that hang over a road or the canal have to be
 * hopped for, so in the hover racer a touch of its side is enough, whether he
 * drives about or races.
 */
export function starReach(world: WorldId, drive: DriveState | null, game: ActivityGame | null): number {
  const racing = game?.id === "hovering";
  const driving = drive?.mode === "driving" && vehicleIn(world)?.kind === "hover";
  return racing || driving ? HOVER_STAR_REACH : PLAYER.collectRadius;
}

// ---------------------------------------------------------------------------
// Driving any of them: by the wheels' rules, by the rails', or in a way of its own
// ---------------------------------------------------------------------------

/** A world's vehicle waiting for Milo at its home. The boat waits at its mooring as a kart waits in its bay. */
export function waitingVehicle(vehicle: Vehicle, now: number): DriveState {
  return vehicle.line ? waitingEngine(vehicle.line, now) : waitingKart(vehicle.home, vehicle.roads, now);
}

/** A vehicle left standing just where it is, with nobody in it. */
export function leftStanding(drive: DriveState, vehicle: Vehicle, now: number): DriveState {
  return vehicle.line ? waitingEngine(vehicle.line, now, drive.engine) : waitingKart(drive.kart, vehicle.roads, now);
}

/** Moves a vehicle on to `now`; `input` is null while the child's hands are busy with something else. */
export function tickVehicle(drive: DriveState, now: number, input: DriverInput | null, vehicle: Vehicle): { state: DriveState; events: DriveEvent[] } {
  if (vehicle.own) return vehicle.own.tick(drive, now, input);
  return vehicle.line ? tickEngine(drive, now, input, vehicle.line) : tickDrive(drive, now, input, vehicle.roads, vehicle.gear);
}

/** Milo gets into a vehicle that is waiting for him. */
export function boardVehicle(drive: DriveState, vehicle: Vehicle, now: number): { state: DriveState; events: DriveEvent[] } {
  return vehicle.line ? climbIn(drive, vehicle.line, now) : hopIn(drive, now);
}

/** The child asks to get out of a vehicle. */
export function leaveVehicle(drive: DriveState, vehicle: Vehicle): { state: DriveState; events: DriveEvent[] } {
  if (vehicle.own) return vehicle.own.hopOut(drive);
  return vehicle.line ? hopDown(drive, vehicle.line) : hopOut(drive, vehicle.roads);
}

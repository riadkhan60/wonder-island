/**
 * What carries Milo from one stop to another in each world that has such a
 * ride: the cable car on Breezy Peaks, and the letter tube in Cogwheel City.
 * Getting in, riding and being set down go the same way in both.
 */
import { CABIN_PATH, CABLE_CAR } from "@/game/world/peaks/courses";
import { TUBE_STOPS } from "@/game/world/city/tube";
import type { WorldId } from "@/game/world/types";
import { rideOver, type CableRide, type CableStop } from "./cableRide";
import { tubeOver } from "./letterTube";

export interface RideLine {
  /** What carries him, for the words and the picture on the button. */
  kind: "cable" | "tube";
  /** Where he gets in, and where he is set down and how he stands then. */
  stops: Record<CableStop, { x: number; z: number; yaw: number }>;
  /** Whether a ride has come to its other end. */
  over(ride: CableRide, now: number): boolean;
}

const CABLE: RideLine = { kind: "cable", stops: CABLE_CAR, over: (ride, now) => rideOver(ride, CABIN_PATH, now) };
const LETTER_TUBE: RideLine = { kind: "tube", stops: TUBE_STOPS, over: tubeOver };

export const rideLine = (world: WorldId): RideLine => (world === "city" ? LETTER_TUBE : CABLE);

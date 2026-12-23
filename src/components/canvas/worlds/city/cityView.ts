/** What of Cogwheel City's racers and games is drawn this frame, shared between the piece that runs them and the pieces that draw them, so that Milo sits exactly in his racer. */
import type { Hover } from "@/game/logic/hover";
import type { Place } from "../peaks/rides";
import type { RacerDriver } from "./racers";

/** A racer as it is drawn this frame: whose it is, how the rules have it, how far down it crouches for a hop, and where it is and how it leans. */
export interface DrawnRacer {
  driver: RacerDriver;
  hover: Hover;
  crouch: number;
  place: Place;
}

export const cityView = {
  /** Milo's racer first, wherever it is to be seen, then the friends' while the Hover Cup is on. */
  racers: [] as DrawnRacer[],
  /** Whether somebody is at the wheel, so that the keys at their backs go round. */
  driven: false,
  /** The way back to the road, or round to go along it, while he needs to be shown it. */
  way: null as number | null,
  /** The way the camera behind his racer looks, turning after the racer's own. */
  heading: 0,
};

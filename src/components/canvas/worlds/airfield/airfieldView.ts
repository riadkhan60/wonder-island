/** Where the planes of Skylark Airfield are this frame, shared between the piece that runs them and the pieces that draw them, so that Milo sits exactly in his. */
import { HEDGE_ANIMALS } from "@/game/world/airfield/layout";
import type { Place } from "../peaks/rides";
import type { Pilot } from "./emblems";
import type { Whirl } from "./planeRide";
import type { SkyShown } from "./waiting";

/** A plane as it is drawn this frame: whose it is, where it is and how it leans, how its propeller turns, whether somebody sits in it, and whether it is up in the air. */
export interface DrawnPlane {
  pilot: Pilot;
  place: Place;
  /** How many times as big it is drawn as it is. */
  size: number;
  spin: Whirl;
  flown: boolean;
  airborne: boolean;
  /** How fast its wheels roll, in metres a second: not at all in the air. */
  rolls: number;
  /** Whether it is in the middle of a loop, and leaves its ribbon of smoke. */
  loops: boolean;
  /** Whether it is on the water, and leaves a wake as it goes. */
  floats: boolean;
}

export const airfieldView = {
  /** Milo's plane first, wherever it is to be seen, then his friends': beside them, or in the Ring Race. */
  planes: [] as DrawnPlane[],
  /** Whether they are all in the Ring Race. */
  racing: false,
  /** Whether the gliders Milo has found ride along in his own plane, in cups like those on Suki's. */
  aboard: false,
  /** The planes that wait to land, with their cards and their clouds, while High and Low is on. */
  sky: null as SkyShown | null,
  /** How far each animal of the World Garden lies on its plate, in the order of the hedges: 0 while it stands on its foot, 1 when it lies and looks at the sky, a little more as it springs. */
  lying: HEDGE_ANIMALS.map(() => 0),
  /** The way the camera behind his plane looks, turning after her own. */
  heading: 0,
};

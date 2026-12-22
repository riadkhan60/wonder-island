/**
 * What the canyon's karts look like this frame, shared between the piece
 * that drives them and the piece that draws them, so Milo's kart is drawn
 * exactly where he sits in it.
 */
import type { Place } from "../peaks/rides";
import type { Driver } from "./karts";

/** A kart as it is drawn this frame: whose it is, where it is and how it is tipped, how far its front wheels are turned, and how far each pair of wheels has rolled. */
export interface DrawnKart {
  driver: Driver;
  place: Place;
  steer: number;
  front: number;
  rear: number;
}

export const drivingView = {
  /** Milo's kart first, wherever it is, then the racers' while the Canyon Cup is on. */
  karts: [] as DrawnKart[],
  /** The way the camera chasing Milo's kart looks, turning after the kart's own. */
  heading: 0,
  /**
   * Whether the racers can all be drawn yet: their shapes are got ready a
   * little at a time once Milo is in the canyon, and a Cup waits at its first
   * word until they are. True as well if getting them ready went wrong, so
   * that a Cup never waits for nothing.
   */
  fieldShown: false,
};

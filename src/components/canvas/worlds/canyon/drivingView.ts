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
  /** How big it is drawn, as a share of its own size: 1, but nothing until it is ready to be drawn, and growing as it pops up on the grid. */
  size: number;
  /** Whether the sun casts a shadow of it: of Milo's where anything has one, and of the racers nearest the camera where a crowd has. */
  shadow: boolean;
}

export const drivingView = {
  /** Milo's kart first, wherever it is, then the racers' while the Canyon Cup is on. */
  karts: [] as DrawnKart[],
  /** The way the camera chasing Milo's kart looks, turning after the kart's own. */
  heading: 0,
  /**
   * Whether the racers can all be drawn yet: their shapes are got ready a
   * little at a time once Milo is in the canyon, and a Cup waits with its
   * first word until they are, with each of them on the grid as soon as they
   * can be. True as well if getting them ready went wrong, so that a Cup
   * never waits for nothing.
   */
  fieldShown: false,
};

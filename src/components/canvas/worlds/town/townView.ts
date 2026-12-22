/**
 * What the town's digger looks like this frame, shared between the piece
 * that drives it and the piece that draws it, so that Milo sits exactly in
 * its cab and the camera chases exactly behind it; and how far the water has
 * run through the pipe yard, which the pipes are drawn by and the camera
 * draws back for.
 */
import type { Place } from "../peaks/rides";
import type { ArmPose } from "./digger";
import { newWater } from "./playKit";

/** The digger as it is drawn this frame. */
export interface DrawnDigger {
  /** Whether it is anywhere to be seen: from the town's first moment it waits in its bay. */
  shown: boolean;
  /** Where it is, tipped with the ground under its tracks. */
  place: Place;
  /** How far its house is turned round on its tracks, to the left above 0: its arm swings round to what it scoops or tips into. */
  slew: number;
  /** Where its arm and its bucket are. */
  pose: ArmPose;
  /** Whether there is sand in its bucket. */
  sand: boolean;
}

export const townView = {
  digger: {
    shown: false,
    place: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 },
    slew: 0,
    pose: { lift: 0, tip: Math.PI / 2 },
    sand: false,
  } as DrawnDigger,
  /** The way the camera chasing the digger looks, turning after the digger's own. */
  heading: 0,
  /** The water in the pipe yard, run on a little every frame of Pipe Tunnels, and whether it is through and the fountain plays. */
  water: newWater(),
  spray: false,
};

/** Where Milo's boat is drawn this frame, shared between the piece that sails it and the piece that draws it, so that he sits exactly in it. */
import type { Place } from "../peaks/rides";

export const harbourView = {
  /** Whether the boat is anywhere to be seen, where it is, and how fast it goes. */
  shown: false,
  place: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 } as Place,
  speed: 0,
};

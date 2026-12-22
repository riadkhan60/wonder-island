/**
 * What runs on the rails of Whistle Junction this frame, shared between the
 * piece that moves it on (RailwayGames) and the pieces that draw it, so that
 * Milo sits exactly in his cab, the camera follows exactly behind it and the
 * coaches are always coupled to their engine.
 */
import { newTrains } from "./playKit";
import type { EngineId } from "./train";

/** One engine as it is drawn this frame. */
export interface DrawnEngine {
  shown: boolean;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  /** How far its wheels have turned, and how far it leans when it wobbles. */
  turned: number;
  sway: number;
  /** Thicker steam than its speed gives: a burst, or a pull away from the platform. */
  puffing: boolean;
}

const drawn = (): DrawnEngine => ({ shown: false, x: 0, z: 0, yaw: 0, speed: 0, turned: 0, sway: 0, puffing: false });

export const railView = {
  engines: { milo: drawn(), marigold: drawn(), bluebell: drawn() } as Record<EngineId, DrawnEngine>,
  /** The way the turntable lies. */
  table: Math.PI / 2,
  /** What the station clock says, in minutes since twelve. */
  clock: 600,
  /** The trains that come and go at the platform in Maggie's and Gilbert's games. */
  trains: newTrains(),
};

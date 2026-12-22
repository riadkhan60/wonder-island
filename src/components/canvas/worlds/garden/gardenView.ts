/** What the running of the garden's games tells the drawing of them every frame: where Shimmer is drawn, and how much she is flying. */
import type { Place } from "../peaks/rides";

export const gardenView: { place: Place; flying: number } = { place: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }, flying: 0 };

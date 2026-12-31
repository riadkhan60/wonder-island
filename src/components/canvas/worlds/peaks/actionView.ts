/**
 * What the mountain's games look like this frame, shared between the piece
 * that runs them and the pieces that draw them, so Skye is drawn exactly
 * where Milo sits on her back.
 */
import type { Racer } from "./creatures";
import type { Place, SkyePlace } from "./rides";

/** A sled as it is drawn this frame: whose it is, where it lies and how it is turned, how fast it goes, and how fast it slides across the run. */
export interface DrawnSled {
  rider: Racer;
  place: Place;
  speed: number;
  slide: number;
}

export const actionView = {
  /** Where Skye is drawn while she flies Milo about, settled a little so she tips and leans smoothly; null the rest of the time. */
  skye: null as SkyePlace | null,
  /** The sleds as they are drawn while a race is on, Milo's first, each nose turned the way it slides; null the rest of the time. */
  sleds: null as readonly DrawnSled[] | null,
  /** The lambs as they are drawn on their meadow: none before the first picture of it. */
  lambs: [] as readonly Readonly<{ x: number; z: number; yaw: number }>[],
  /** When Milo's last whoosh was, in game time, for the burst of snow it throws up; null before his first. */
  whooshAt: null as number | null,
};

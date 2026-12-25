/**
 * How each island's own tune begins. The snores of its cloud ring these notes
 * one after another as they pop, and as the cloud yawns they are all rung once
 * more: whoever has been on the island knows them again.
 */
import type { WorldId } from "@/game/world/types";

/**
 * In semitones above the C that the singing stones' lowest note is. The tunes
 * are all in keys of their own; here they are brought into the one that the
 * tune over the sea is in, so that they go with it. Three of them begin alike:
 * one keeps its beginning, and the other two go on a little further into theirs.
 */
export const MOTIFS: Readonly<Record<WorldId, readonly number[]>> = {
  forest: [7, 4, 0, 2, 4],
  snow: [4, 9, 12, 9, 7],
  beach: [4, 7, 12, 7, 4],
  // Like the forest's, but for where it goes on to.
  meadow: [0, 2, 4, 5, 9],
  valley: [4, 7, 4, 0, -5],
  savanna: [-5, 0, 4, 2, 0],
  jungle: [0, 4, 2, 0, -3],
  moon: [-3, 0, -1, 2, 4],
  reef: [4, 7, 12, 11, 9],
  // Up a mountain, and down again.
  peaks: [4, 7, 9, 7, 4],
  canyon: [-5, 0, 4, 7, 9],
  // "Tap-tap TOK, tap-tap TOK!"
  town: [0, 0, 4, 0, 0, 7],
  railway: [7, 4, 9, 7, 4],
  harbour: [-5, -8, -5, 0],
  garden: [-5, 0, 2, 4, 7],
  city: [0, 4, 7, 9, 7],
  castle: [2, 7, 5, 4, 4, 2, 0],
  funfair: [4, 7, 4, 0, 2],
  // This one the great cloud wakes to.
  airfield: [-8, -5, 0, 2, 4],
};

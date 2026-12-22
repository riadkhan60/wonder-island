/**
 * The notes of the singing stones. They are tuned to a scale of five notes
 * (do, re, mi, so, la), which has no two notes that clash: whichever stones a
 * child hops on, in whatever order, it sounds like a tune.
 */

/** Semitones above the first stone, for the five notes of the scale. */
const SCALE = [0, 2, 4, 7, 9] as const;

/**
 * How fast to play the one recorded bell for a stone, counted from the lowest
 * stone (0): 1 for the first, 2 for the sixth, which is the first again an
 * octave higher.
 */
export function chimeRate(note: number): number {
  const octave = Math.floor(note / SCALE.length);
  const semitones = SCALE[note - octave * SCALE.length] + 12 * octave;
  return 2 ** (semitones / 12);
}

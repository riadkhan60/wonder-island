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

/** How many stars a climb has: two octaves of the scale. The big islands' twenty stars are two climbs. */
const CLIMB = 10;
/** The stone whose note the last star of a climb has: high and bright, but not shrill. */
const TOP = 3;

/**
 * How fast to play the star's chime: one step of the scale higher with every
 * star of an island, counted back from the last, which is always at the top.
 */
export function starRate(count: number, total: number): number {
  return chimeRate(TOP - ((total - count) % CLIMB));
}

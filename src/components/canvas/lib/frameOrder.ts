/**
 * In which order things happen in one picture, where it matters: whatever has
 * the lowest number comes first. All the rest comes at 0: the camera, and
 * then everything that is drawn.
 */
export const FRAME = {
  clock: -100,
  /** Rules that say where Milo is to be: on a sled, in a cloud plane, on his way to the star. */
  rules: -60,
  physics: -50,
  /** From here on it is known where he is drawn in this picture. */
  milo: -40,
  /** Rules that go by where he is. */
  crowd: -30,
} as const;

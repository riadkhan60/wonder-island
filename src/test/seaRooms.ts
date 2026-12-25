/**
 * The room that the arrow over the sea of the last chapter has on some
 * screens, in points from the top left corner: as measured in the running game
 * by `tools/play/scenarios/sea-fit.js` (with `ROOMS=1`), while the longest line
 * is being said. The stylesheet is held against it in `src/styles/chapter.test.ts`.
 */
export interface SeaRoom {
  wide: number;
  high: number;
  /** With the plane's buttons on the screen, or with the card of keys. */
  touch: boolean;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const measured = (touch: boolean, ...rooms: readonly (readonly [number, number, number, number, number, number])[]): SeaRoom[] =>
  rooms.map(([wide, high, left, top, right, bottom]) => ({ wide, high, touch, left, top, right, bottom }));

export const SEA_ROOMS: readonly SeaRoom[] = [
  ...measured(
    true,
    [1280, 720, 358, 121, 922, 633],
    [844, 390, 240, 164, 604, 366],
    [640, 360, 225, 164, 415, 336],
    [360, 640, 16, 197, 344, 288],
    [390, 664, 16, 175, 374, 290],
    [768, 1024, 16, 186, 752, 714],
    [320, 568, 16, 184, 304, 258],
    [568, 320, 197, 159, 371, 296],
    [390, 844, 16, 175, 374, 470],
    [1024, 768, 287, 121, 737, 654],
  ),
  ...measured(
    false,
    [1280, 720, 358, 121, 922, 583],
    [844, 390, 240, 143, 604, 316],
    [640, 360, 225, 164, 415, 278],
    [360, 640, 16, 197, 344, 414],
    [390, 664, 16, 175, 374, 431],
    [768, 1024, 16, 186, 752, 770],
    [320, 568, 16, 184, 304, 348],
    [568, 320, 197, 159, 371, 238],
    [390, 844, 16, 175, 374, 611],
    [1024, 768, 287, 121, 737, 604],
  ),
];

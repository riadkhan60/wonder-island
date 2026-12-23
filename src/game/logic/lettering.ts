/**
 * The small letters of Storybook Castle as pen strokes, in the hand children
 * are first taught: a bowl and a stick for the a, one loop for the g, a
 * straight stick for the l. Plain numbers, so that the stones of the moat,
 * the banners, the arches and the buttons all write alike.
 *
 * Each letter fits a box one unit tall and about half a unit wide round the
 * origin, x to the right and y up. It stands on a line a quarter of the way
 * up the box, so that a tail has room to hang below.
 */

export type Point = readonly [x: number, y: number];
export type Stroke = readonly Point[];

/** Where the letters are written in their box: the line they stand on, how high the low ones reach, and how far a tall one rises and a tail hangs. */
export const SMALL = { line: -0.25, low: 0.22, tall: 0.5, tail: -0.5 } as const;
const { line: LINE, low: LOW, tall: TALL, tail: TAIL } = SMALL;
/** The middle of a low letter, and half its height. */
const MIDDLE = (LINE + LOW) / 2;
const BOWL = (LOW - LINE) / 2;
/** Where the arches of h, m and n spring from their stick. */
const SPRING = LOW - 0.2;

/** Points along part of an oval. Angles are in degrees, anticlockwise from 3 o'clock. */
function arc(x: number, y: number, rx: number, ry: number, from: number, to: number, steps: number): Point[] {
  return Array.from({ length: steps + 1 }, (_, i): Point => {
    const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry];
  });
}

const stick = (x: number, from: number, to: number): Stroke => [
  [x, from],
  [x, to],
];
const DOT: Stroke = [[0, 0.42]];

const LETTERS: Readonly<Record<string, readonly Stroke[]>> = {
  a: [arc(-0.03, MIDDLE, 0.2, BOWL, 0, 360, 16), stick(0.17, LOW, LINE)],
  b: [stick(-0.18, TALL, LINE), arc(0.02, MIDDLE, 0.2, BOWL, 180, -180, 16)],
  c: [arc(0.03, MIDDLE, 0.21, BOWL, 48, 312, 12)],
  d: [arc(-0.02, MIDDLE, 0.2, BOWL, 0, 360, 16), stick(0.18, TALL, LINE)],
  // Along the bar, then up and round, stopping well short of the bar again.
  e: [[[-0.198, MIDDLE + 0.03], ...arc(0, MIDDLE, 0.2, BOWL, 7.3, 295, 14)]],
  // Over the top like a walking stick and down, and then the bar across.
  f: [
    [...arc(0.09, TALL - 0.13, 0.13, 0.13, 35, 180, 6), [-0.04, LINE]],
    [
      [-0.16, LOW],
      [0.12, LOW],
    ],
  ],
  g: [arc(-0.03, MIDDLE, 0.2, BOWL, 0, 360, 16), [[0.17, LOW], [0.17, TAIL + 0.18], ...arc(-0.02, TAIL + 0.18, 0.19, 0.18, 0, -150, 7)]],
  h: [stick(-0.18, TALL, LINE), [...arc(0, SPRING, 0.18, 0.2, 180, 0, 8), [0.18, LINE]]],
  i: [stick(0, LOW, LINE), DOT],
  j: [[[0.05, LOW], [0.05, TAIL + 0.15], ...arc(-0.1, TAIL + 0.15, 0.15, 0.15, 0, -130, 6)], [[0.05, 0.42]]],
  k: [
    stick(-0.16, TALL, LINE),
    [
      [0.14, LOW],
      [-0.16, -0.06],
    ],
    [
      [-0.05, 0.035],
      [0.17, LINE],
    ],
  ],
  l: [stick(0, TALL, LINE)],
  m: [stick(-0.27, LOW, LINE), [...arc(-0.135, LOW - 0.16, 0.135, 0.16, 180, 0, 8), [0, LINE]], [...arc(0.135, LOW - 0.16, 0.135, 0.16, 180, 0, 8), [0.27, LINE]]],
  n: [stick(-0.18, LOW, LINE), [...arc(0, SPRING, 0.18, 0.2, 180, 0, 8), [0.18, LINE]]],
  // Round from the top, anticlockwise, the way children are shown.
  o: [arc(0, MIDDLE, 0.22, BOWL, 90, 450, 18)],
  p: [stick(-0.18, LOW, TAIL), arc(0.02, MIDDLE, 0.2, BOWL, 180, -180, 16)],
  q: [
    arc(-0.03, MIDDLE, 0.2, BOWL, 0, 360, 16),
    [
      [0.17, LOW],
      [0.17, TAIL],
      [0.27, TAIL + 0.09],
    ],
  ],
  r: [stick(-0.12, LOW, LINE), arc(0.06, SPRING, 0.18, 0.2, 180, 50, 6)],
  // Over the top to the left, across the middle, and back under to the left.
  s: [[...arc(0, LOW - 0.12, 0.155, 0.12, 35, 270, 7), ...arc(0, LINE + 0.115, 0.165, 0.115, 75, -145, 7)]],
  // Down, round to the right along the line, and then the bar across.
  t: [
    [[0, 0.42], [0, LINE + 0.13], ...arc(0.13, LINE + 0.13, 0.13, 0.13, 180, 290, 6)],
    [
      [-0.16, LOW],
      [0.18, LOW],
    ],
  ],
  u: [[[-0.18, LOW], [-0.18, LINE + 0.2], ...arc(0, LINE + 0.2, 0.18, 0.2, 180, 360, 8), [0.18, LOW]], stick(0.18, LOW, LINE)],
  v: [
    [
      [-0.19, LOW],
      [0, LINE],
      [0.19, LOW],
    ],
  ],
  w: [
    [
      [-0.29, LOW],
      [-0.15, LINE],
      [0, LOW - 0.08],
      [0.15, LINE],
      [0.29, LOW],
    ],
  ],
  x: [
    [
      [-0.18, LOW],
      [0.18, LINE],
    ],
    [
      [0.18, LOW],
      [-0.18, LINE],
    ],
  ],
  y: [
    [
      [-0.18, LOW],
      [0.01, LINE + 0.02],
    ],
    [
      [0.19, LOW],
      [-0.12, TAIL],
    ],
  ],
  z: [
    [
      [-0.17, LOW],
      [0.17, LOW],
      [-0.18, LINE],
      [0.18, LINE],
    ],
  ],
};

/** The strokes of a small letter; none for anything else. */
export const letterStrokes = (letter: string): readonly Stroke[] => LETTERS[letter] ?? [];

/** Room between two letters of a word: enough that each stands clear of the next in heavy paint. */
const SPACE = 0.2;

export interface WrittenLetter {
  letter: string;
  /** Its strokes, where they stand in the word. */
  strokes: Stroke[];
}

/** How high and how low the letters of a word reach, as heights in their box. */
export function reachOf(word: string): { top: number; bottom: number } {
  const ys = [...word].flatMap((letter) => letterStrokes(letter).flat().map(([, y]) => y));
  return ys.length === 0 ? { top: LOW, bottom: LINE } : { top: Math.max(...ys), bottom: Math.min(...ys) };
}

/** A word written out, its middle at the origin: each letter where it stands, and how wide the whole is. */
export function written(word: string): { letters: WrittenLetter[]; width: number } {
  const signs = [...word].filter((letter) => letterStrokes(letter).length > 0);
  const extents = signs.map((letter) => {
    const xs = letterStrokes(letter).flat().map(([x]) => x);
    return { left: Math.min(...xs), right: Math.max(...xs) };
  });
  const width = extents.reduce((sum, e) => sum + e.right - e.left, 0) + SPACE * Math.max(0, signs.length - 1);
  let pen = -width / 2;
  const letters = signs.map((letter, i): WrittenLetter => {
    const shift = pen - extents[i].left;
    pen += extents[i].right - extents[i].left + SPACE;
    return { letter, strokes: letterStrokes(letter).map((stroke) => stroke.map(([x, y]): Point => [x + shift, y])) };
  });
  return { letters, width };
}

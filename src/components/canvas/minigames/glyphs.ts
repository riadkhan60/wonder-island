/**
 * The numbers and letters of the mini-games as pen strokes, the way children
 * learn to write them. Each numeral and capital fits a box one unit tall and
 * about half a unit wide, centred on the origin, with x to the right and y up.
 * The small letters fit the same box, standing on a line of their own a
 * quarter of the way up it, so that a tail has room to hang below.
 */
import * as THREE from "three";
import { ball, part, rod, type Vec3 } from "../lib/geometry";

type Point = readonly [number, number];
type Stroke = readonly Point[];

/** Points along part of an oval, for the round strokes. Angles are in degrees, anticlockwise from 3 o'clock. */
function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = THREE.MathUtils.degToRad(from + ((to - from) * i) / steps);
    points.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]);
  }
  return points;
}

const NUMERALS: Record<string, Stroke[]> = {
  "1": [
    [
      [-0.1, 0.26],
      [0.1, 0.5],
      [0.1, -0.5],
    ],
  ],
  "2": [[...arc(0, 0.25, 0.25, 0.25, 160, -45, 7), [-0.25, -0.5], [0.25, -0.5]]],
  "3": [[...arc(0, 0.26, 0.24, 0.24, 150, -90, 8), ...arc(0, -0.24, 0.26, 0.26, 60, -150, 7)]],
  "4": [
    [
      [0.1, 0.5],
      [-0.25, -0.15],
      [0.25, -0.15],
    ],
    [
      [0.1, 0.5],
      [0.1, -0.5],
    ],
  ],
  "5": [[[0.2, 0.5], [-0.16, 0.5], [-0.18, 0.05], ...arc(-0.02, -0.2, 0.27, 0.3, 100, -145, 8)]],
  // Down the left in one sweep, then round the loop at the bottom.
  "6": [[...arc(0.2, -0.22, 0.45, 0.72, 96, 180, 7), ...arc(0, -0.22, 0.25, 0.28, 180, -180, 14)]],
  "7": [
    [
      [-0.24, 0.5],
      [0.24, 0.5],
      [-0.06, -0.5],
    ],
  ],
  // Round the small loop at the top, then round the bigger one below it.
  "8": [[...arc(0, 0.26, 0.21, 0.24, -90, 270, 12), ...arc(0, -0.24, 0.25, 0.26, 90, 450, 12)]],
  // Round the loop at the top, then down the right in one sweep.
  "9": [[...arc(0, 0.22, 0.25, 0.28, 0, 360, 14), ...arc(-0.2, 0.22, 0.45, 0.72, 0, -84, 7)]],
  "0": [arc(0, 0, 0.25, 0.5, 90, 450, 16)],
};

/** The first letters of the things in Sadie's game, and the capitals of Dusty's game. */
const LETTERS: Record<string, Stroke[]> = {
  A: [
    [
      [-0.26, -0.5],
      [0, 0.5],
      [0.26, -0.5],
    ],
    [
      [-0.16, -0.14],
      [0.16, -0.14],
    ],
  ],
  B: [
    [
      [-0.2, 0.5],
      [-0.2, -0.5],
    ],
    [[-0.2, 0.5], ...arc(0.02, 0.26, 0.2, 0.24, 90, -90, 6), [-0.2, 0.02]],
    [[-0.2, 0.02], ...arc(0.04, -0.24, 0.24, 0.26, 90, -90, 6), [-0.2, -0.5]],
  ],
  C: [arc(0.03, 0, 0.27, 0.5, 50, 310, 10)],
  D: [
    [
      [-0.2, 0.5],
      [-0.2, -0.5],
    ],
    [[-0.2, 0.5], ...arc(-0.02, 0, 0.26, 0.5, 90, -90, 10), [-0.2, -0.5]],
  ],
  E: [
    [
      [0.22, 0.5],
      [-0.2, 0.5],
      [-0.2, -0.5],
      [0.22, -0.5],
    ],
    [
      [-0.2, 0],
      [0.14, 0],
    ],
  ],
  // Down the stem, then the top bar and the shorter one in the middle, both out to the right.
  F: [
    [
      [-0.2, -0.5],
      [-0.2, 0.5],
      [0.22, 0.5],
    ],
    [
      [-0.2, 0.02],
      [0.12, 0.02],
    ],
  ],
  // Round like a C, then up a little and in along the bar.
  G: [[...arc(0.02, 0, 0.27, 0.5, 50, 340, 11), [0.28, -0.02], [0.06, -0.02]]],
  H: [
    [
      [-0.22, 0.5],
      [-0.22, -0.5],
    ],
    [
      [0.22, 0.5],
      [0.22, -0.5],
    ],
    [
      [-0.22, 0],
      [0.22, 0],
    ],
  ],
  // Straight down, with a bar across the top and across the foot.
  I: [
    [
      [0, 0.5],
      [0, -0.5],
    ],
    [
      [-0.14, 0.5],
      [0.14, 0.5],
    ],
    [
      [-0.14, -0.5],
      [0.14, -0.5],
    ],
  ],
  // Along the top, then down on the right and round in a hook to the left.
  J: [
    [
      [-0.04, 0.5],
      [0.26, 0.5],
    ],
    [[0.14, 0.5], [0.14, -0.22], ...arc(-0.06, -0.22, 0.2, 0.28, 0, -165, 7)],
  ],
  K: [
    [
      [-0.2, 0.5],
      [-0.2, -0.5],
    ],
    [
      [0.22, 0.5],
      [-0.2, -0.06],
    ],
    [
      [-0.05, 0.14],
      [0.24, -0.5],
    ],
  ],
  L: [
    [
      [-0.18, 0.5],
      [-0.18, -0.5],
      [0.22, -0.5],
    ],
  ],
  M: [
    [
      [-0.27, -0.5],
      [-0.27, 0.5],
      [0, -0.1],
      [0.27, 0.5],
      [0.27, -0.5],
    ],
  ],
  N: [
    [
      [-0.24, -0.5],
      [-0.24, 0.5],
      [0.24, -0.5],
      [0.24, 0.5],
    ],
  ],
  // Round from the top, anticlockwise, the way children are shown.
  O: [arc(0, 0, 0.29, 0.5, 90, 450, 18)],
  P: [[[-0.2, -0.5], [-0.2, 0.5], ...arc(0.02, 0.24, 0.22, 0.26, 90, -90, 7), [-0.2, -0.02]]],
  // An O, and a little tail across its bottom on the right.
  Q: [
    arc(0, 0, 0.29, 0.5, 90, 450, 18),
    [
      [0.06, -0.24],
      [0.3, -0.52],
    ],
  ],
  R: [
    [
      [-0.2, 0.5],
      [-0.2, -0.5],
    ],
    [[-0.2, 0.5], ...arc(0.02, 0.24, 0.22, 0.26, 90, -90, 7), [-0.2, -0.02]],
    [
      [-0.02, -0.02],
      [0.24, -0.5],
    ],
  ],
  // Over the top to the left, across the middle, and back under to the left.
  S: [[...arc(0, 0.25, 0.23, 0.25, 40, 270, 7), ...arc(0, -0.25, 0.23, 0.25, 90, -140, 7)]],
  T: [
    [
      [-0.26, 0.5],
      [0.26, 0.5],
    ],
    [
      [0, 0.5],
      [0, -0.5],
    ],
  ],
  U: [[[-0.22, 0.5], [-0.22, -0.22], ...arc(0, -0.22, 0.22, 0.28, 180, 360, 6), [0.22, 0.5]]],
  V: [
    [
      [-0.27, 0.5],
      [0, -0.5],
      [0.27, 0.5],
    ],
  ],
  // Down, up, down and up again, without lifting the pen.
  W: [
    [
      [-0.31, 0.5],
      [-0.16, -0.5],
      [0, 0.2],
      [0.16, -0.5],
      [0.31, 0.5],
    ],
  ],
  X: [
    [
      [-0.25, 0.5],
      [0.25, -0.5],
    ],
    [
      [0.25, 0.5],
      [-0.25, -0.5],
    ],
  ],
  // Down from each side to the middle, then straight down.
  Y: [
    [
      [-0.26, 0.5],
      [0, 0],
    ],
    [
      [0.26, 0.5],
      [0, 0],
      [0, -0.5],
    ],
  ],
  // Along the top, down the slant to the bottom on the left, and along the bottom.
  Z: [
    [
      [-0.24, 0.5],
      [0.24, 0.5],
      [-0.24, -0.5],
      [0.25, -0.5],
    ],
  ],
};

/**
 * Where the small letters are written in their box: the line they stand on,
 * how high the low ones reach, and how far a tall one rises and a tail hangs.
 */
export const SMALL_WRITING = { line: -0.25, low: 0.22, tall: 0.5, tail: -0.5 } as const;
const { line: LINE, low: LOW, tall: TALL, tail: TAIL } = SMALL_WRITING;
/** The middle of a low letter, and half its height: the bowl of an a, a b or a d is this tall. */
const BOWL_Y = (LINE + LOW) / 2;
const BOWL = (LOW - LINE) / 2;
/** Where an arch springs from its stick: the arches of h, m and n are round on top and straight below. */
const ARCH_Y = LOW - 0.2;

/** The small letters of Dusty's game, as children first write them: a bowl and a stick for the a, one loop for the g. */
const SMALL_LETTERS: Record<string, Stroke[]> = {
  a: [
    arc(-0.03, BOWL_Y, 0.2, BOWL, 0, 360, 14),
    [
      [0.17, LOW],
      [0.17, LINE],
    ],
  ],
  b: [
    [
      [-0.18, TALL],
      [-0.18, LINE],
    ],
    arc(0.02, BOWL_Y, 0.2, BOWL, 180, -180, 14),
  ],
  d: [
    [
      [0.18, TALL],
      [0.18, LINE],
    ],
    arc(-0.02, BOWL_Y, 0.2, BOWL, 0, 360, 14),
  ],
  // Along the bar, a little above the middle, then up and round, stopping well short of the bar again.
  e: [[[-0.198, BOWL_Y + 0.03], ...arc(0, BOWL_Y, 0.2, BOWL, 7.3, 295, 12)]],
  g: [
    arc(-0.03, BOWL_Y, 0.2, BOWL, 0, 360, 14),
    [[0.17, LOW], [0.17, TAIL + 0.18], ...arc(-0.02, TAIL + 0.18, 0.19, 0.18, 0, -150, 6)],
  ],
  h: [
    [
      [-0.18, TALL],
      [-0.18, LINE],
    ],
    [...arc(0, ARCH_Y, 0.18, 0.2, 180, 0, 6), [0.18, LINE]],
  ],
  m: [
    [
      [-0.27, LOW],
      [-0.27, LINE],
    ],
    [...arc(-0.135, LOW - 0.16, 0.135, 0.16, 180, 0, 6), [0, LINE]],
    [...arc(0.135, LOW - 0.16, 0.135, 0.16, 180, 0, 6), [0.27, LINE]],
  ],
  n: [
    [
      [-0.18, LOW],
      [-0.18, LINE],
    ],
    [...arc(0, ARCH_Y, 0.18, 0.2, 180, 0, 6), [0.18, LINE]],
  ],
  r: [
    [
      [-0.12, LOW],
      [-0.12, LINE],
    ],
    arc(0.06, ARCH_Y, 0.18, 0.2, 180, 50, 5),
  ],
  // Down, round to the right along the line, and then the bar across.
  t: [
    [[0, 0.42], [0, LINE + 0.13], ...arc(0.13, LINE + 0.13, 0.13, 0.13, 180, 290, 5)],
    [
      [-0.16, LOW],
      [0.18, LOW],
    ],
  ],
};

/** Room between two numerals that stand side by side, as in 10. */
const SPACE = 0.14;

/** A stroke without points that fall on top of each other, which is where two arcs meet. */
function tidy(stroke: Stroke): Point[] {
  return stroke.filter((point, i) => i === 0 || Math.hypot(point[0] - stroke[i - 1][0], point[1] - stroke[i - 1][1]) > 1e-6);
}

function strokesOf(sign: string): Stroke[] {
  return NUMERALS[sign] ?? LETTERS[sign] ?? SMALL_LETTERS[sign] ?? [];
}

/** True when there is a way to write this: a letter of Sadie's game or of Dusty's, or a whole number. */
export function canWrite(text: string): boolean {
  return text.length > 0 && [...text].every((sign) => strokesOf(sign).length > 0);
}

/**
 * The strokes that write a letter or a number. A number of two numerals is
 * written side by side, `space` apart, and centred as a whole. One unit tall.
 */
export function glyphStrokes(text: string, space = SPACE): Point[][] {
  const signs = [...text].map((sign) => strokesOf(sign).map(tidy));
  if (signs.length <= 1) return signs[0] ?? [];
  const extents = signs.map((strokes) => {
    const xs = strokes.flat().map((point) => point[0]);
    return { left: Math.min(...xs), right: Math.max(...xs) };
  });
  const width = extents.reduce((sum, extent) => sum + extent.right - extent.left, 0) + space * (signs.length - 1);
  let pen = -width / 2;
  return signs.flatMap((strokes, i) => {
    const shift = pen - extents[i].left;
    pen += extents[i].right - extents[i].left + space;
    return strokes.map((stroke) => stroke.map(([x, y]): Point => [x + shift, y]));
  });
}

/**
 * Raised writing lying flat, its top pointing away from the camera, centred on
 * (x, z) at height y: round strokes pressed flat, so they read as thick paint
 * with a soft edge and not as a pipe.
 */
export function raisedGlyph(text: string, size: number, color: string, x: number, y: number, z: number): THREE.BufferGeometry[] {
  const thick = 0.06;
  const parts: THREE.BufferGeometry[] = [];
  for (const stroke of glyphStrokes(text)) {
    const points = stroke.map(([u, v]): Vec3 => [u * size, 0, -v * size]);
    points.forEach((point, i) => {
      parts.push(ball(thick, 1).translate(point[0], 0, point[2]));
      if (i > 0) parts.push(rod(points[i - 1], point, thick, 8));
    });
  }
  return parts.map((stroke) => part(stroke, color, { p: [x, y, z], s: [1, 0.45, 1] }));
}

/** Corners of the round dab of paint at every point of a stroke. */
const DAB_CORNERS = 8;

/**
 * Painted writing: flat on y = 0, centred on the origin from side to side, its
 * top pointing to -z, and lit from above like the label it is painted on.
 * `size` is its height and `weight` half the width of a stroke; `space` is the
 * room between two numerals, for writing with heavy strokes. Not painted yet.
 */
export function flatGlyph(text: string, size: number, weight: number, space?: number): THREE.BufferGeometry {
  const strokes = glyphStrokes(text, space).map((stroke) => stroke.map(([u, v]) => ({ x: u * size, z: -v * size })));
  const all = strokes.flat();
  const centre = all.length > 0 ? (Math.min(...all.map((p) => p.x)) + Math.max(...all.map((p) => p.x))) / 2 : 0;
  const positions: number[] = [];
  /** One triangle, turned so that it faces up. */
  const triangle = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => {
    const up = (bz - az) * (cx - ax) - (bx - ax) * (cz - az) > 0;
    positions.push(ax - centre, 0, az);
    if (up) positions.push(bx - centre, 0, bz, cx - centre, 0, cz);
    else positions.push(cx - centre, 0, cz, bx - centre, 0, bz);
  };
  for (const stroke of strokes) {
    stroke.forEach((point, i) => {
      // A round dab at every point, which also rounds the ends and fills the bends...
      for (let k = 0; k < DAB_CORNERS; k++) {
        const a = (k / DAB_CORNERS) * Math.PI * 2;
        const b = ((k + 1) / DAB_CORNERS) * Math.PI * 2;
        triangle(
          point.x,
          point.z,
          point.x + Math.cos(a) * weight,
          point.z + Math.sin(a) * weight,
          point.x + Math.cos(b) * weight,
          point.z + Math.sin(b) * weight,
        );
      }
      if (i === 0) return;
      // ...and a straight band from the point before to this one.
      const before = stroke[i - 1];
      const length = Math.hypot(point.x - before.x, point.z - before.z);
      const nx = (-(point.z - before.z) / length) * weight;
      const nz = ((point.x - before.x) / length) * weight;
      triangle(before.x + nx, before.z + nz, before.x - nx, before.z - nz, point.x + nx, point.z + nz);
      triangle(point.x + nx, point.z + nz, before.x - nx, before.z - nz, point.x - nx, point.z - nz);
    });
  }
  const normals: number[] = [];
  for (let i = 0; i < positions.length / 3; i++) normals.push(0, 1, 0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/** How much further than half its width a bend of plain writing may reach out: a very sharp one is cut off there. */
const MITRE = 2;

/**
 * The same writing in as few faces as can be, for a sign that is only ever
 * seen from far off: every stroke is one flat band with mitred bends and square
 * ends. It lies as `flatGlyph` does. Not painted yet.
 */
export function plainGlyph(text: string, size: number, weight: number, space?: number): THREE.BufferGeometry {
  const strokes = glyphStrokes(text, space);
  const across = strokes.flat().map(([x]) => x);
  const centre = across.length > 0 ? (Math.min(...across) + Math.max(...across)) / 2 : 0;
  const positions: number[] = [];
  for (const stroke of strokes) {
    const points = stroke.map(([x, y]) => ({ x: (x - centre) * size, z: -y * size }));
    const last = points.length - 1;
    // A stroke that comes back to where it began has a bend there as everywhere.
    const round = Math.hypot(points[0].x - points[last].x, points[0].z - points[last].z) < 1e-6 && last > 1;
    /** Square to the band from one point to the next, half as long as it is wide. */
    const square = (i: number) => {
      const [a, b] = [points[i], points[i + 1]];
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      return { x: (-(b.z - a.z) / long) * weight, z: ((b.x - a.x) / long) * weight };
    };
    const sides = points.map((point, i) => {
      const before = i > 0 ? square(i - 1) : round ? square(last - 1) : square(0);
      const after = i < last ? square(i) : round ? square(0) : square(last - 1);
      const [x, z] = [(before.x + after.x) / 2, (before.z + after.z) / 2];
      const long = Math.max(1e-9, Math.hypot(x, z));
      const reach = Math.min(MITRE * weight, (weight * weight) / long);
      return { x: point.x, z: point.z, outX: (x / long) * reach, outZ: (z / long) * reach };
    });
    for (let i = 1; i < sides.length; i++) {
      const [a, b] = [sides[i - 1], sides[i]];
      const [al, ar, bl, br] = [
        [a.x + a.outX, 0, a.z + a.outZ],
        [a.x - a.outX, 0, a.z - a.outZ],
        [b.x + b.outX, 0, b.z + b.outZ],
        [b.x - b.outX, 0, b.z - b.outZ],
      ];
      positions.push(...al, ...bl, ...ar, ...ar, ...bl, ...br);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return geometry;
}

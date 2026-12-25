/**
 * The pictures that the flowers of Friendship Field make: as big as the whole
 * plain, and only to be seen from high above. Each is a handful of simple
 * shapes laid over each other in clear colours, none of them a green like the
 * grass, so that what is open already always shows.
 *
 * A place in a picture is given from -1 to 1, x to the right and y up; the
 * field is the circle in it.
 */
import { clamp } from "@/game/core/math";

/** How far a place is outside of a shape; below 0 it is inside. */
type Shape = (x: number, y: number) => number;

/** How long a way is; `Math.hypot` takes several times as long, and a picture asks for it a million times. */
const long = (x: number, y: number): number => Math.sqrt(x * x + y * y);

const circle = (cx: number, cy: number, r: number): Shape => (x, y) => long(x - cx, y - cy) - r;

/** An oval, turned to the left by so much. */
const oval = (cx: number, cy: number, rx: number, ry: number, turn = 0): Shape => {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const least = Math.min(rx, ry);
  return (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    return (long((dx * cos + dy * sin) / rx, (dy * cos - dx * sin) / ry) - 1) * least;
  };
};

/** A line with round ends. */
const line = (ax: number, ay: number, bx: number, by: number, r: number): Shape => {
  const [dx, dy] = [bx - ax, by - ay];
  const square = dx * dx + dy * dy;
  return (x, y) => {
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / square, 0, 1);
    return long(x - ax - dx * t, y - ay - dy * t) - r;
  };
};

/** The upper or the lower half of a ring. */
const arch = (cx: number, cy: number, r: number, wide: number, up: 1 | -1): Shape => (x, y) => Math.max(Math.abs(long(x - cx, y - cy) - r) - wide / 2, up * (cy - y));

/** Five round petals. */
const blossom = (cx: number, cy: number, r: number): Shape => (x, y) => {
  const far = long(x - cx, y - cy);
  // Only near it does it matter which way the petals point.
  return far > 2 * r ? far - r : far - r * (0.78 + 0.22 * Math.cos(5 * Math.atan2(x - cx, y - cy)));
};

/** All of them together; only where two of them are; and the same on the other side. */
const joined = (...shapes: readonly Shape[]): Shape => (x, y) => {
  let least = Infinity;
  for (const shape of shapes) least = Math.min(least, shape(x, y));
  return least;
};
const within = (a: Shape, b: Shape): Shape => (x, y) => Math.max(a(x, y), b(x, y));
const both = (shape: Shape): Shape => (x, y) => Math.min(shape(x, y), shape(-x, y));

/** A heart so wide, standing on its point: two circles on the upper sides of a square that stands on a corner. */
const heart = (cx: number, cy: number, wide: number): Shape => {
  const side = wide / (1 + Math.SQRT2 / 2);
  const off = side / 2 / Math.SQRT2;
  const lobes = both(circle(off, off, side / 2));
  const square: Shape = (x, y) => (Math.abs(x) + Math.abs(y)) / Math.SQRT2 - side / 2;
  return (x, y) => Math.min(lobes(x - cx, y - cy), square(x - cx, y - cy));
};

export type PictureName = "milo" | "butterfly" | "whale" | "rainbow";

interface Layer {
  colour: number;
  shape: Shape;
}

export interface FlowerPicture {
  readonly name: PictureName;
  /** The colour of what lies behind, and of the shapes on it, the hindmost first. */
  readonly ground: number;
  readonly layers: readonly Layer[];
  /** Which colour a place has. */
  readonly at: (x: number, y: number) => number;
}

function picture(name: PictureName, ground: number, ...laid: readonly (readonly [colour: number, shape: Shape])[]): FlowerPicture {
  const layers = laid.map(([colour, shape]) => ({ colour, shape }));
  const at = (x: number, y: number): number => {
    for (let i = layers.length - 1; i >= 0; i--) if (layers[i].shape(x, y) < 0) return layers[i].colour;
    return ground;
  };
  return { name, ground, layers, at };
}

/** What is dark is a deep violet, for they are flowers. */
const [FUR, PINK, NOSE, DARK, SCARF, SUN] = [0xfff7ec, 0xff9db6, 0xee5c86, 0x432f73, 0xff7a4d, 0xffd84a];

const MILO = picture(
  "milo",
  0x6db9f0,
  [SUN, both(joined(blossom(0.72, 0.36, 0.13), blossom(0.8, -0.2, 0.11)))],
  // His ears, one of them tipped a little further than the other.
  [FUR, joined(oval(0.25, 0.55, 0.155, 0.37, -0.14), oval(-0.25, 0.55, 0.155, 0.37, 0.14))],
  [PINK, both(oval(0.255, 0.55, 0.075, 0.26, -0.14))],
  // His scarf, with its ends hanging down to one side.
  [SCARF, joined(oval(0, -0.63, 0.44, 0.13), line(0.2, -0.68, 0.33, -0.84, 0.07))],
  [FUR, oval(0, -0.12, 0.57, 0.49)],
  [PINK, both(circle(0.37, -0.27, 0.1))],
  [DARK, both(oval(0.22, -0.02, 0.08, 0.115))],
  [FUR, joined(circle(0.25, 0.03, 0.035), circle(-0.19, 0.03, 0.035))],
  [DARK, both(arch(0.075, -0.285, 0.075, 0.042, -1))],
  [NOSE, oval(0, -0.225, 0.085, 0.055)],
);

const BUTTERFLY = picture(
  "butterfly",
  0xfff1ad,
  [DARK, both(joined(line(0.03, 0.4, 0.2, 0.7, 0.024), circle(0.21, 0.73, 0.052)))],
  [0xff8a3d, both(oval(0.37, -0.38, 0.35, 0.3, -0.55))],
  [0x8a55cf, both(oval(0.45, 0.2, 0.45, 0.32, 0.5))],
  [0xff6fae, both(oval(0.47, 0.21, 0.31, 0.2, 0.5))],
  [0xffffff, both(joined(circle(0.61, 0.29, 0.088), circle(0.4, 0.16, 0.057)))],
  [0xf9434f, both(circle(0.41, -0.41, 0.13))],
  [DARK, joined(line(0, 0.26, 0, -0.5, 0.068), circle(0, 0.36, 0.105))],
);

const [SKY, SEA, WHALE, FIN] = [0xc4ebff, 0x23a6bd, 0x4a77d8, 0x2f4fa8];

const WHALE_PICTURE = picture(
  "whale",
  SKY,
  // What it blows: two jets that fall to either side.
  [0xffffff, joined(line(-0.16, 0.3, -0.16, 0.6, 0.035), arch(-0.27, 0.58, 0.11, 0.07, 1), arch(-0.05, 0.58, 0.11, 0.07, 1), circle(-0.4, 0.5, 0.045), circle(0.08, 0.5, 0.045))],
  // Its tail comes up behind, with its two flukes.
  [WHALE, joined(line(0.33, -0.14, 0.6, 0.18, 0.12), oval(0.49, 0.36, 0.2, 0.095, -0.7), oval(0.76, 0.27, 0.18, 0.095, 0.45))],
  [WHALE, oval(-0.14, -0.12, 0.62, 0.42)],
  [0xffffff, within(oval(-0.14, -0.12, 0.62, 0.42), oval(-0.24, -0.55, 0.62, 0.36))],
  [FIN, oval(0.08, -0.27, 0.09, 0.2, 0.8)],
  [0xff9db6, circle(-0.42, -0.14, 0.07)],
  [DARK, circle(-0.47, 0.0, 0.055)],
  [SEA, (x, y) => y + 0.5 - 0.045 * Math.sin(x * 11 + 0.6)],
  [0x7fd9e2, (x, y) => Math.abs(y + 0.72 - 0.04 * Math.sin(x * 11 + 2.4)) - 0.045],
);

/** The colours of a rainbow, from the outermost to the innermost: no green, for it would be lost on the grass. */
export const BANDS: readonly number[] = [0xf0484f, 0xff9438, 0xffe04a, 0x3ec9b8, 0x3b8fe6, 0x8a55cf];
const BOW = { x: 0, y: -0.22, outer: 0.86, wide: 0.075 } as const;

const RAINBOW = picture(
  "rainbow",
  0xded2ff,
  ...BANDS.map((colour, i) => [colour, arch(BOW.x, BOW.y, BOW.outer - i * BOW.wide, BOW.wide, 1)] as const),
  [0xffffff, both(joined(circle(0.62, -0.25, 0.13), circle(0.79, -0.27, 0.12), circle(0.46, -0.29, 0.1), line(0.44, -0.33, 0.82, -0.33, 0.06)))],
  [0xff5a8c, heart(0, -0.33, 0.62)],
  [0xffc2d6, oval(-0.19, -0.21, 0.05, 0.085, -0.6)],
);

/** In the order in which they come. */
export const PICTURES: readonly FlowerPicture[] = [MILO, BUTTERFLY, WHALE_PICTURE, RAINBOW];

/** The how-manieth picture of all that a child ever opens: after the last the first comes again. */
export const pictureOf = (nth: number): FlowerPicture => PICTURES[nth % PICTURES.length];

/**
 * Paints a picture into a square of so many pixels, four bytes for each, from
 * its top row on: soft at the edge of every shape, by about a pixel. A few
 * rows can be painted at a time, where nothing is to be held up by it.
 */
export function paintPicture({ ground, layers }: FlowerPicture, size: number, out: Uint8Array | Uint8ClampedArray, from = 0, to = size): void {
  const soft = 2 / size;
  for (let row = from; row < to; row++)
    for (let column = 0; column < size; column++) {
      const [x, y] = [((column + 0.5) / size) * 2 - 1, 1 - ((row + 0.5) / size) * 2];
      let [red, green, blue] = [ground >> 16, (ground >> 8) & 255, ground & 255];
      for (const { colour, shape } of layers) {
        const cover = clamp(0.5 - shape(x, y) / soft, 0, 1);
        if (cover === 0) continue;
        red += ((colour >> 16) - red) * cover;
        green += (((colour >> 8) & 255) - green) * cover;
        blue += ((colour & 255) - blue) * cover;
      }
      const at = 4 * (row * size + column);
      out[at] = red;
      out[at + 1] = green;
      out[at + 2] = blue;
      out[at + 3] = 255;
    }
}

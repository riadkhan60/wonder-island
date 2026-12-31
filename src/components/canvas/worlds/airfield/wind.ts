/**
 * Everything at the airfield that the wind has to do with: the Big Fan in the
 * grass and the wind that it blows, the three clouds beside that wind which
 * hold Milo, the cushion he may come down on, and the windsock beside the
 * runway. Shapes, and how they move as time goes by; no React in here.
 */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { BIG_FAN, CLOUDS, FAN_GRILLE, WINDSOCK } from "@/game/world/airfield/layout";
import type { BouncerSpec } from "@/game/world/types";
import { at, ball, box, cylinder, disc, madeOf, merge, paint, paintFaces, paintGradient, part, skin, torus, turned, twoSided, type Triangle, type Vec3 } from "../../lib/geometry";
import { flatGlyph } from "../../minigames/glyphs";
import { rail, type Geo, type Writing } from "./kit";
import { FLOWERS, PAINT, PUFF } from "./palette";

const { cos, sin, PI, sqrt } = Math;

// ---------------------------------------------------------------------------
// The Big Fan
// ---------------------------------------------------------------------------

export const FAN = {
  blades: 5,
  /** Radians a second: fewer than two blades go past any place in that time. */
  turning: 2.2,
} as const;

/** How high the grille is over the ground, and how thick its bars are to either side. */
const STEP = FAN_GRILLE.top - BIG_FAN.y;
const BAR = 0.026;

/** The fan without its blades, at the origin: the frame round it, its dark bottom, and the grille he stands on. */
export function buildFanFrame(): Geo {
  const { radius } = BIG_FAN;
  const edge = FAN_GRILLE.radius;
  // Two sides of the frame to a piece, and twelve pieces, red and cream in turn.
  const frame = paintFaces(turned([[edge, -0.2], [edge, STEP - 0.05], [edge - 0.07, STEP], [radius + 0.04, STEP], [radius, STEP - 0.04], [radius, 0.01]], 24), ({ x, z }) => (Math.floor((Math.atan2(x, z) / (PI * 2) + 1) * 12) % 2 ? PAINT.red : PAINT.cream));
  const bars = 16;
  const high = STEP - BAR;
  return merge([
    frame,
    part(disc(radius + 0.01, 24), PAINT.navy, { p: [0, 0.018, 0] }),
    ...[0.28, 0.6].map((share) => part(torus(radius * share, BAR, 16, 3), PAINT.metal, { p: [0, high, 0], r: [PI / 2, 0, 0] })),
    ...Array.from({ length: bars }, (_, i) => {
      const angle = (i / bars) * PI * 2;
      // Every other bar begins at the outer ring only, or they would crowd in the middle.
      const from = radius * (i % 2 ? 0.6 : 0.1);
      return rail([sin(angle) * from, high, cos(angle) * from], [sin(angle) * (radius + 0.02), high, cos(angle) * (radius + 0.02)], BAR, PAINT.metal);
    }),
    part(cylinder(0.24, 0.27, 0.07, 10), PAINT.red, { p: [0, STEP - 0.035, 0] }),
  ]);
}

/** The blades, at the origin: five broad petals, one edge of each higher than the other. */
export function buildBlades(): Geo {
  const [low, high] = [0.034, STEP - BAR * 2 - 0.006];
  const blade: Triangle[] = [];
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    const across = (k: number): [Vec3, Vec3] => {
      const t = k / steps;
      const far = 0.2 + t * (BIG_FAN.radius - 0.3);
      // Broadest two thirds of the way out.
      const wide = 0.1 + 0.34 * far * sin(PI * (0.12 + t * 0.78)) ** 0.7;
      return [[-wide, low, far], [wide, high, far]];
    };
    const [[a, b], [c, d]] = [across(i), across(i + 1)];
    blade.push([a, b, d], [a, d, c]);
  }
  return merge(Array.from({ length: FAN.blades }, (_, i) => paint(at(twoSided(blade), { r: [0, (i / FAN.blades) * PI * 2, 0] }), PAINT.cream)));
}

// ---------------------------------------------------------------------------
// The wind over it
// ---------------------------------------------------------------------------

export const WIND = {
  /** Strokes of white, and petals that are carried up with them. */
  strokes: 16,
  petals: 14,
  /** Metres a second, a little faster than Milo goes up in it. */
  rising: 7,
  /** Radians a second round the middle. */
  swirl: 0.5,
} as const;

/** What of the wind there is to see, one stroke or one petal of it: where it is over the middle of the fan, which way round, and how big: nothing at the bottom, and nothing again at the top. */
export interface Gust {
  x: number;
  y: number;
  z: number;
  yaw: number;
  size: number;
}

export function windAt(i: number, time: number): Gust {
  const stroke = i < WIND.strokes;
  const [n, count] = stroke ? [i, WIND.strokes] : [i - WIND.strokes, WIND.petals];
  const [low, high] = [0.4, BIG_FAN.top - BIG_FAN.y - 0.8];
  const long = (high - low) / WIND.rising;
  // One after another at even distances: the petals halfway between two strokes.
  const share = (time / long + (n + (stroke ? 0 : 0.5)) / count) % 1;
  const [turn, far] = [n * 2.39996 + (stroke ? 0 : 1.1), (n * 0.618 + 0.17) % 1];
  const yaw = turn + share * long * WIND.swirl;
  const out = BIG_FAN.radius * (0.3 + 0.62 * sqrt(far));
  return { x: sin(yaw) * out, y: low + share * (high - low), z: cos(yaw) * out, yaw, size: smoothstep(0, 0.12, share) * (1 - smoothstep(0.86, 1, share)) };
}

/** One stroke of the wind: slim, a little bent, and pointed at both ends. */
export function buildStroke(): Geo {
  const [tall, wide, steps] = [1.7, 0.045, 5];
  const across = (k: number): [Vec3, Vec3] => {
    const t = k / steps;
    const [bend, half] = [0.16 * sin(t * PI), wide * sin(t * PI)];
    return [[-half, (t - 0.5) * tall, bend], [half, (t - 0.5) * tall, bend]];
  };
  const faces: Triangle[] = [];
  for (let k = 0; k < steps; k++) {
    const [[a, b], [c, d]] = [across(k), across(k + 1)];
    if (k > 0) faces.push([a, b, d]);
    if (k < steps - 1) faces.push([a, d, c]);
  }
  return paint(twoSided(faces), "#ffffff");
}

/** A petal, white, for each to be given a colour. */
export const buildPetal = (): Geo => madeOf(paint(twoSided([[[-0.09, 0, -0.03], [0, 0.02, 0.16], [0.09, 0, -0.03]], [[-0.09, 0, -0.03], [0.09, 0, -0.03], [0, 0.03, -0.13]]]), "#ffffff", 1), "petal");
/** The petals are those of the flowers that grow round the fan. */
export const PETALS = FLOWERS;

// ---------------------------------------------------------------------------
// The clouds
// ---------------------------------------------------------------------------

/** The little flag on each cloud: its middle over the top of the cloud, half its size, and how its number is written. */
export const FLAG: { up: number; halfWide: number; halfHigh: number; writing: Omit<Writing, "text"> } = { up: 1.5, halfWide: 0.5, halfHigh: 0.4, writing: { size: 0.56, weight: 0.06 } };

/** One of the clouds, the middle of its flat top at the origin and its flag at the back of it (towards -z), the number to the front. */
export function buildPerch(n: number): Geo {
  const { radius } = CLOUDS[n - 1];
  const puffs = 10;
  const soft = merge([
    turned([[0, -1.55], [1.5, -1.45], [2.5, -1.1], [radius - 0.02, -0.5], [radius + 0.03, -0.1], [radius - 0.25, 0], [0, 0]], 20),
    // A rim of puffs, whose tops are a little higher than the floor and which end where it ends.
    ...Array.from({ length: puffs }, (_, i) => {
      const angle = ((i + n * 0.3) / puffs) * PI * 2;
      const size = 0.8 + ((i * 7 + n * 3) % 5) * 0.035;
      const far = radius + 0.12 - size * 0.78;
      return at(ball(size, 1), { p: [sin(angle) * far, 0.13 - size, cos(angle) * far], r: [i, i * 2, 0] });
    }),
    // And bigger ones underneath.
    ...Array.from({ length: 4 }, (_, i) => {
      const angle = ((i + n * 0.4) / 4) * PI * 2;
      return at(ball(1.15, 1), { p: [sin(angle) * 1.55, -1.25, cos(angle) * 1.55], r: [i * 2, i, 0], s: [1.1, 0.8, 1.1] });
    }),
  ].map((shape) => (shape.index ? shape.toNonIndexed() : shape)).map((shape) => paint(shape, "#ffffff")));
  const back = -(radius + 0.1);
  const { up, halfWide, halfHigh, writing } = FLAG;
  const digit = flatGlyph(String(n), writing.size, writing.weight).rotateX(PI / 2).translate(0, 0, 0.026);
  // The flag flies to the side of its pole, and its pole stands to the side of its middle.
  return merge([
    paintGradient(soft, PUFF.below, PUFF.top),
    part(cylinder(0.035, 0.045, up + halfHigh + 0.75, 6), PAINT.cream, { p: [-halfWide - 0.03, (up + halfHigh - 0.6) / 2, back] }),
    part(ball(0.07, 0), PAINT.cream, { p: [-halfWide - 0.03, up + halfHigh + 0.12, back] }),
    part(box(halfWide * 2, halfHigh * 2, 0.04), PAINT.red, { p: [0, up, back] }),
    ...[0, PI].map((turn) => part(digit.clone(), PAINT.white, { p: [0, up, back], r: [0, turn, 0] })),
  ]);
}

/** All three where they hang, each with its number towards the wind that brings Milo there. */
export const buildPerches = (): Geo => merge(CLOUDS.map((cloud, i) => at(buildPerch(i + 1), { p: [cloud.x, cloud.y, cloud.z], r: [0, Math.atan2(BIG_FAN.x - cloud.x, BIG_FAN.z - cloud.z), 0] })));

// ---------------------------------------------------------------------------
// The windsock
// ---------------------------------------------------------------------------

/** The sock: how long it is, how wide its mouth and its tail are, and in how many bands it is striped. */
const SOCK = { long: 2.6, mouth: 0.46, tail: 0.25, bands: 5, sides: 9 } as const;

/** Its pole, at the origin: white, with a red band at the height of a child's eyes, and a ball on top. */
export const buildPole = (): Geo =>
  merge([
    part(cylinder(0.07, WINDSOCK.radius - 0.05, WINDSOCK.height + 0.2, 8, true), PAINT.white, { p: [0, WINDSOCK.height / 2 - 0.1, 0] }),
    part(cylinder(WINDSOCK.radius - 0.02, WINDSOCK.radius - 0.02, 0.5, 8), PAINT.red, { p: [0, 1.2, 0] }),
    part(cylinder(0.26, 0.32, 0.4, 10), PAINT.metal, { p: [0, -0.06, 0] }),
    part(ball(0.12, 0), PAINT.red, { p: [0, WINDSOCK.height + 0.08, 0] }),
  ]);

/** The sock with its mouth round the origin, blown out along +z and hanging a little towards its tail. */
export function buildSock(): Geo {
  const { long, mouth, tail, bands, sides } = SOCK;
  const ring = (k: number, inwards: number): Vec3[] => {
    const t = k / bands;
    const wide = mouth + (tail - mouth) * t - inwards;
    return Array.from({ length: sides + 1 }, (_, i) => {
      const angle = (i / sides) * PI * 2;
      return [sin(angle) * wide, cos(angle) * wide - 0.34 * t * t, t * long];
    });
  };
  const band = (k: number, inwards: number, colour: string) => {
    const [a, b] = [ring(k, inwards), ring(k + 1, inwards)];
    return part(skin(a.map((p, i): [Vec3, Vec3] => [p, b[i]]), inwards === 0), colour);
  };
  return merge([
    ...Array.from({ length: bands }, (_, k) => band(k, 0, k % 2 ? PAINT.white : PAINT.red)),
    // Its inside, in the shade.
    ...Array.from({ length: bands }, (_, k) => band(k, 0.012, k % 2 ? PAINT.creamDeep : PAINT.redDeep)),
    part(torus(mouth, 0.035, sides * 2, 3), PAINT.metal),
  ]);
}

/** How the sock swings to and fro: which way it blows, and how far its tail hangs down. */
export function sockAt(time: number): { yaw: number; droop: number } {
  return { yaw: 1.9 + 0.24 * sin(time * 0.5) + 0.09 * sin(time * 1.27 + 1), droop: 0.2 + 0.08 * sin(time * 0.83 + 0.4) + 0.03 * sin(time * 1.9) };
}

// ---------------------------------------------------------------------------
// The landing cushion
// ---------------------------------------------------------------------------

/** A big soft cushion with a target on it, at the origin. */
export function buildCushion({ capRadius, capHeight }: BouncerSpec): Geo {
  const sides = 26;
  /** How far out each ring of the target ends. */
  const rings = [0.22, 0.48, 0.75].map((share) => share * capRadius);
  const belly = turned([[capRadius - 0.16, -0.12], [capRadius, 0.18], [capRadius, capHeight - 0.32], [capRadius - 0.13, capHeight - 0.1], [rings[2], capHeight - 0.03], [rings[1], capHeight], [rings[0], capHeight], [0, capHeight]], sides);
  return merge([
    paintFaces(belly, ({ x, y, z }) => {
      if (y < capHeight - 0.12) return PAINT.cream;
      const far = Math.hypot(x, z);
      const ring = rings.filter((end) => far > end).length;
      return ring % 2 ? PAINT.red : PAINT.white;
    }),
    // Piping round the top and round the foot.
    part(torus(capRadius - 0.06, 0.055, sides, 3), PAINT.navy, { p: [0, capHeight - 0.2, 0], r: [PI / 2, 0, 0] }),
    part(torus(capRadius - 0.05, 0.055, sides, 3), PAINT.navy, { p: [0, 0.05, 0], r: [PI / 2, 0, 0] }),
  ]);
}

/** How the grown shapes above are held: the middle of the sock's mouth on its pole. */
export const SOCK_AT: Vec3 = [0, WINDSOCK.height - 0.5, 0];
/** For whoever draws the wind: nothing of it is ever further out than this from the middle of the fan. */
export const GUST_BOUNDS = new THREE.Sphere(new THREE.Vector3(BIG_FAN.x, (BIG_FAN.y + BIG_FAN.top) / 2, BIG_FAN.z), (BIG_FAN.top - BIG_FAN.y) / 2 + BIG_FAN.radius);

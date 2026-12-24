/**
 * The two hangars: half barrels, open at both ends, that Buttercup can fly
 * straight through. The one in the west is blue and has a big W on its roof,
 * the one in the east is red and has an E, so that whoever is up in the air
 * can see which way west and east are. A hangar stands on the middle of its
 * floor, its middle line along x. No React in here: only shapes.
 */
import * as THREE from "three";
import { HANGAR } from "@/game/world/airfield/sites";
import { cut, type Corner } from "../../lib/drape";
import { at, ball, box, cylinder, merge, paint, part, softBox, type Vec3 } from "../../lib/geometry";
import { flatGlyph } from "../../minigames/glyphs";
import type { Geo } from "./kit";
import { PAINT, STONE, WOOD } from "./palette";

const { radius: INSIDE, thick, halfLength: HALF } = HANGAR;
const OUTSIDE = INSIDE + thick;

/** The flat strips the roof is bent from, from the ground on one side to the ground on the other. */
const STRIPS = 16;
/** The stones of the striped arch at either end: an odd number, so that both feet and the crown match. */
const STONES = 15;

/** The letters on the roofs: how tall, half the width of a stroke, and how far down the south side of the roof their middle is (a turn from the crown). */
export const HANGAR_LETTERS = { size: 6, weight: 0.52, turn: 0.52 } as const;
export const HANGAR_INK = PAINT.cream;

/** The low wall along either side of a hangar: how far out its middle is, half its thickness, and how high it is. */
export const HANGAR_WALL = { out: INSIDE + 0.17, half: 0.43, top: 0.47 } as const;

/** What each hangar is painted: the west one, and the east one. */
const LOOKS = [
  { letter: "W", roof: PAINT.sky, ribs: PAINT.skyDeep },
  { letter: "E", roof: PAINT.red, ribs: PAINT.redDeep },
] as const;

/** So far from the middle line, turned from straight up towards the south. */
const spot = (x: number, turn: number, far: number): Vec3 => [x, Math.cos(turn) * far, Math.sin(turn) * far];
/** The turn at which a strip begins, of so many. */
const turnAt = (i: number, strips = STRIPS): number => -Math.PI / 2 + (i / strips) * Math.PI;

interface Bow {
  strips?: number;
  /** Which of the strips there are: all of them, or some. */
  only?: (i: number) => boolean;
}

/** A piece of a barrel's skin between two places along it, seen from outside or from inside. */
function skinOf(x0: number, x1: number, far: number, side: "out" | "in", { strips = STRIPS, only = () => true }: Bow = {}): Geo {
  const [positions, normals]: number[][] = [[], []];
  const sign = side === "out" ? 1 : -1;
  for (let i = 0; i < strips; i++) {
    if (!only(i)) continue;
    const [a, b] = [turnAt(i, strips), turnAt(i + 1, strips)];
    const corners: [number, number][] = [[x0, a], [x0, b], [x1, b], [x1, a]];
    for (const k of side === "out" ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
      const [x, turn] = corners[k];
      positions.push(...spot(x, turn, far));
      normals.push(...spot(0, turn, sign));
    }
  }
  return surface(positions, normals);
}

/** The flat edge of a barrel at one place along it, between two distances from its middle line, seen from the west (-1) or from the east (1). */
function edgeOf(x: number, inner: number, outer: number, way: -1 | 1, { strips = STRIPS, only = () => true }: Bow = {}): Geo {
  const [positions, normals]: number[][] = [[], []];
  for (let i = 0; i < strips; i++) {
    if (!only(i)) continue;
    const [a, b] = [turnAt(i, strips), turnAt(i + 1, strips)];
    const corners: [number, number][] = [[inner, a], [outer, a], [outer, b], [inner, b]];
    for (const k of way > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
      const [far, turn] = corners[k];
      positions.push(...spot(x, turn, far));
      normals.push(way, 0, 0);
    }
  }
  return surface(positions, normals);
}

function surface(positions: number[], normals: number[]): Geo {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/** An arch over the roof, or under it: a band that stands out from the skin it lies on. */
function rib(x: number, wide: number, from: number, to: number, colour: string): Geo[] {
  const [x0, x1] = [x - wide / 2, x + wide / 2];
  const [inner, outer] = [Math.min(from, to), Math.max(from, to)];
  return [skinOf(x0, x1, to, to > from ? "out" : "in"), edgeOf(x0, inner, outer, -1), edgeOf(x1, inner, outer, 1)].map((g) => paint(g, colour));
}

/** The striped arch round an opening, a little thicker than the roof, so that it shows from far away where to fly in. */
function mouth(end: -1 | 1, colour: string): Geo[] {
  const [inner, outer, wide] = [INSIDE - 0.08, OUTSIDE + 0.12, 0.85];
  const [x0, x1] = end < 0 ? [-HALF, -HALF + wide] : [HALF - wide, HALF];
  return [0, 1].flatMap((odd) => {
    const stones: Bow = { strips: STONES, only: (i) => i % 2 === odd };
    return [
      skinOf(x0, x1, outer, "out", stones),
      skinOf(x0, x1, inner, "in", stones),
      edgeOf(x0, inner, outer, -1, stones),
      edgeOf(x1, inner, outer, 1, stones),
    ].map((g) => paint(g, odd ? PAINT.white : colour));
  });
}

/** A strip of windows low down on one side: panes in a pale frame, on the outside and on the inside of the same strip of the roof. */
function windows(x0: number, x1: number, strip: number, panes: number): Geo[] {
  const only = (i: number) => i === strip;
  const step = (x1 - x0) / panes;
  const pane = (far: number, side: "out" | "in"): Geo[] =>
    Array.from({ length: panes }, (_, i) => {
      const glass = skinOf(x0 + i * step + 0.07, x0 + (i + 1) * step - 0.07, far, side, { only });
      return paint(glass, i % 2 ? PAINT.glass : PAINT.glassHigh);
    });
  return [
    paint(skinOf(x0, x1, OUTSIDE + 0.02, "out", { only }), PAINT.white),
    paint(skinOf(x0, x1, INSIDE - 0.02, "in", { only }), PAINT.white),
    ...pane(OUTSIDE + 0.04, "out"),
    ...pane(INSIDE - 0.04, "in"),
  ];
}

/** The letter on the roof: cut wherever the roof bends, so that every piece of it lies flat on its own strip. */
function roofLetter(text: string): Geo {
  const { size, weight, turn } = HANGAR_LETTERS;
  const { array } = flatGlyph(text, size, weight).attributes.position;
  let [least, most] = [Infinity, -Infinity];
  for (let i = 2; i < array.length; i += 3) [least, most] = [Math.min(least, array[i]), Math.max(most, array[i])];
  const middle = (least + most) / 2;
  const [positions, normals]: number[][] = [[], []];
  /** The strips are flat: between two bends the roof is a little nearer to the middle line than at them. */
  const flat = Math.cos(Math.PI / STRIPS / 2) * OUTSIDE + 0.025;
  for (let i = 0; i < array.length; i += 9) {
    const corners = [0, 3, 6].map((k): Corner => [array[i + k], turn + (array[i + k + 2] - middle) / OUTSIDE]);
    for (let strip = 0; strip < STRIPS; strip++) {
      const [a, b] = [turnAt(strip), turnAt(strip + 1)];
      const piece = cut(cut(corners, ([, t]) => t - a), ([, t]) => b - t);
      for (let k = 1; k + 1 < piece.length; k++) {
        for (const [x, t] of [piece[0], piece[k], piece[k + 1]]) {
          positions.push(...spot(x, t, flat / Math.cos(t - (a + b) / 2)));
          normals.push(...spot(0, t, 1));
        }
      }
    }
  }
  return paint(surface(positions, normals), HANGAR_INK);
}

/** Turns something that looks along +z and is upright, so that it hangs on the inside of the roof there. */
const hung = (parts: Geo[], x: number, turn: number, off: number): Geo[] => {
  const [, y, z] = spot(0, turn, INSIDE - off);
  return parts.map((g) => at(g, { p: [x, y, z], r: [Math.atan2(Math.cos(turn), -Math.sin(turn)), 0, 0] }));
};

/** An old wooden propeller. */
const propeller = (long: number): Geo[] => [
  part(softBox(long, 0.3, 0.09, 0.04, 1), WOOD.light),
  ...[-1, 1].map((side) => part(box(0.34, 0.32, 0.1), PAINT.red, { p: [side * (long / 2 - 0.3), 0, 0] })),
  part(cylinder(0.2, 0.2, 0.16, 10), PAINT.metal, { r: [Math.PI / 2, 0, 0] }),
];

/** A round sign: a ring round a ring, as on the wings of an old plane. */
const roundel = (colour: string): Geo[] =>
  ([[0.8, PAINT.navy], [0.58, PAINT.white], [0.32, colour]] as const).map(([radius, paintOf], i) => part(cylinder(radius, radius, 0.06, 18), paintOf, { p: [0, 0, i * 0.03], r: [Math.PI / 2, 0, 0] }));

/** A flat lamp under the crown of the roof. */
const lamp = (x: number): Geo[] => [
  part(cylinder(0.42, 0.55, 0.16, 12), PAINT.navy, { p: [x, INSIDE - 0.16, 0] }),
  part(ball(0.4, 1), PAINT.lamp, { p: [x, INSIDE - 0.24, 0], s: [1, 0.3, 1] }),
];

/** One of the two hangars: the west one (0) or the east one (1). */
export function buildHangar(which: number): Geo {
  const { letter, roof, ribs } = LOOKS[which];
  const parts: Geo[] = [
    paint(skinOf(-HALF, HALF, OUTSIDE, "out"), roof),
    paint(skinOf(-HALF, HALF, INSIDE, "in"), PAINT.lining),
    ...mouth(-1, roof),
    ...mouth(1, roof),
    ...[-4.4, 4.4].flatMap((x) => rib(x, 0.45, OUTSIDE - 0.05, OUTSIDE + 0.09, ribs)),
    ...[-6.2, -2.1, 2.1, 6.2].flatMap((x) => rib(x, 0.26, INSIDE + 0.05, INSIDE - 0.13, WOOD.mid)),
    roofLetter(letter),
    ...[-4.2, 0, 4.2].flatMap(lamp),
  ];
  for (const strip of [1, STRIPS - 2]) {
    parts.push(...windows(-7.8, -4.9, strip, 2), ...windows(-3.9, 3.9, strip, 5), ...windows(4.9, 7.8, strip, 2));
  }
  for (const side of [-1, 1]) {
    parts.push(
      // A low wall along either side, that the roof stands on.
      part(box(HALF * 2 - 0.1, HANGAR_WALL.top + 0.25, HANGAR_WALL.half * 2), STONE.mid, { p: [0, (HANGAR_WALL.top - 0.25) / 2, side * HANGAR_WALL.out] }),
      ...hung(propeller(2.8), 0, side * 0.98, 0.16),
      ...[-4.2, 4.2].flatMap((x) => hung(roundel(roof), x, side * 0.98, 0.08)),
    );
  }
  return merge(parts);
}

/** What stops Milo at a hangar, and holds him on its roof: its outer and inner skins, closed at both ends. */
export function hangarShell(): { vertices: Float32Array; indices: Uint32Array } {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= STRIPS; i++) {
    for (const [x, far] of [[-HALF, INSIDE], [-HALF, OUTSIDE], [HALF, OUTSIDE], [HALF, INSIDE]]) vertices.push(...spot(x, turnAt(i), far));
    if (i === STRIPS) break;
    // The four sides of the arch from this bend to the next: its west end, its outside, its east end and its inside.
    for (let k = 0; k < 4; k++) {
      const [a, b, c, d] = [i * 4 + k, i * 4 + ((k + 1) % 4), (i + 1) * 4 + ((k + 1) % 4), (i + 1) * 4 + k];
      indices.push(a, b, c, a, c, d);
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

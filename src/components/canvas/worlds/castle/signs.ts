/**
 * Writing in the castle: flat strokes of paint that look along +z, for the
 * arches of the course, the shutters, the stones of the moat and the banners.
 * The letters themselves are plain numbers (`game/logic/lettering.ts`), so
 * that a word on a stone and the same word on a button are in one hand.
 */
import * as THREE from "three";
import { SMALL, type Stroke, reachOf, written } from "@/game/logic/lettering";
import { at, box, paint } from "../../lib/geometry";
import { quiet, whole } from "./shade";

/** Turning less than this from one piece of a stroke to the next, in radians, the two are joined in one band; at a sharper corner a round dab fills the bend. */
const GENTLE = 0.75;
/** Corners of a round end or a round dab. */
const ROUND = 8;

/** Strokes of paint as one flat shape in the x-y plane, `weight` to either side of each line, with round ends. Not painted yet. */
export function strokes(lines: readonly Stroke[], weight: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const triangle = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]) => {
    const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(up) < 1e-9) return;
    for (const [x, y] of up > 0 ? [a, b, c] : [a, c, b]) positions.push(x, y, 0);
  };
  const dab = ([x, y]: readonly [number, number]) => {
    const rim = (k: number): [number, number] => [x + Math.cos((k / ROUND) * Math.PI * 2) * weight, y + Math.sin((k / ROUND) * Math.PI * 2) * weight];
    for (let k = 1; k + 1 < ROUND; k++) triangle(rim(0), rim(k), rim(k + 1));
  };
  for (const raw of lines) {
    // Two points on top of each other, where two arcs meet, have no way between them.
    const line = raw.filter((p, i) => i === 0 || Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]) > 1e-6);
    if (line.length === 0) continue;
    const ways = line.slice(1).map((p, i) => Math.atan2(p[1] - line[i][1], p[0] - line[i][0]));
    const turning = (i: number) => {
      const turn = ways[i] - ways[i - 1];
      return Math.atan2(Math.sin(turn), Math.cos(turn));
    };
    /** The two edges of the band at a point, square across the way it runs there. */
    const edges = (i: number, way: number, wide = weight): [[number, number], [number, number]] => {
      const [nx, ny] = [-Math.sin(way) * wide, Math.cos(way) * wide];
      return [
        [line[i][0] + nx, line[i][1] + ny],
        [line[i][0] - nx, line[i][1] - ny],
      ];
    };
    const joined = (i: number) => i > 0 && i < line.length - 1 && Math.abs(turning(i)) < GENTLE;
    ways.forEach((way, i) => {
      // At a gentle bend both bands share an edge half way between their two ways, a little longer, so that neither gets thin.
      const edgeAt = (k: number) => (joined(k) ? edges(k, ways[k - 1] + turning(k) / 2, weight / Math.cos(turning(k) / 2)) : edges(k, way));
      const [a, b] = edgeAt(i);
      const [c, d] = edgeAt(i + 1);
      triangle(a, b, d);
      triangle(a, d, c);
    });
    line.forEach((p, i) => {
      if (!joined(i)) dab(p);
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  return geometry;
}

/** A word painted flat, its middle at the origin: `size` is how tall its box is (see `lettering.ts`) and `weight` half the width of a stroke. */
export function writing(word: string, size: number, weight: number, ink: string): THREE.BufferGeometry {
  const lines = written(word).letters.flatMap((l) => l.strokes.map((stroke) => stroke.map(([x, y]) => [x * size, y * size] as const)));
  return paint(strokes(lines, weight), ink);
}

export interface BoardLook {
  size: number;
  weight: number;
  ink: string;
  face: string;
  edge: string;
  /** Room round the word. */
  margin: number;
  /** How wide the board is at least. */
  least?: number;
  /** Whether the word is on the back too, as on a board that stands free and is walked round. */
  both?: boolean;
}

/** How far behind its face the back of a board is that has the word on both sides. */
export const BOARD_THICK = 0.14;

/** A word on a board with a coloured edge, looking along +z; the middle of the board's face is at the origin. */
export function board(word: string, { size, weight, ink, face, edge, margin, least = 0, both = false }: BoardLook): THREE.BufferGeometry {
  const wide = Math.max(least, written(word).width * size + 2 * (weight + margin));
  // Every board of one size is as tall as the next, with room for a tall letter and a tail; the word stands in the middle of it.
  const tall = size * (SMALL.tall - SMALL.tail) + 2 * (weight + margin);
  const { top, bottom } = reachOf(word);
  const side = () => quiet([paint(at(box(wide, tall, 0.08), { p: [0, 0, -0.04] }), face), at(writing(word, size, weight, ink), { p: [0, (-size * (top + bottom)) / 2, 0.012] })]);
  return whole([
    paint(at(box(wide + 0.16, tall + 0.16, 0.1), { p: [0, 0, -BOARD_THICK / 2] }), edge),
    ...side(),
    ...(both ? side().map((g) => at(g, { p: [0, 0, -BOARD_THICK], r: [0, Math.PI, 0] })) : []),
  ]);
}

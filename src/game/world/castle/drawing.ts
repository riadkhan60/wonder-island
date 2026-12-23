/**
 * The little language the castle's pictures are written in: one shape a line,
 * in one colour, on a card a hundred wide and a hundred high, measured from
 * its left top corner as on a page. The buttons and the scene draw the same
 * shapes, so a picture looks the same wherever a child meets it.
 *
 *     tone sky                       what is behind the picture
 *     disc red 50 40 20              middle and radius
 *     oval red 50 40 20 10 30        middle, half as wide, half as high, turned
 *     box red 10 20 40 30 5          left top corner, wide, high, how round its corners
 *     poly red 0 0 10 0 10 10        corners joined straight
 *     blob red 0 0 10 0 10 10        corners joined smoothly
 *     line red 4 0 0 10 0            how thick, and where it goes
 *     curve red 4 0 0 5 5 10 0       the same, smoothly
 *     taper red 6 1 0 0 5 5 10 0     how thick at its start and at its end
 *     leaf red 0 0 20 0 8            from tip to tip, and how wide
 *     arc red 4 50 50 20 0 180       how thick, middle, radius, from and to, clockwise from the right
 *     star red 50 50 20 5 0.45 0     middle, radius, points, how deep they go in, turned
 *     cog red 50 50 20 8 5           middle, radius, teeth, how long they are
 *     ring red 50 50 20 6            middle, radius to the middle of the band, how wide it is
 *     pie red 50 50 20 180 270       a slice of a round: middle, radius, from and to
 *     eye 40 30 4                    a dark eye that shines
 *     eyes 50 30 10 4                two of them: the middle, how far each is from it, and how big
 *     smile 50 60 12                 a mouth, and how wide it is
 *     use cat 20 70 0.4 10           another picture: where its middle comes, how big, turned
 *     flip cat 20 70 0.4             the same, the other way round
 *     both disc red 30 40 5          any of these twice: here, and across the middle
 */
import { clamp } from "@/game/core/math";

/** The colours the pictures are painted in. */
export const INKS = {
  ink: "#3b2a4d",
  white: "#fffdf6",
  cream: "#fdf0d5",
  sand: "#f0d9a8",
  honey: "#f3c46a",
  gold: "#f7b731",
  yellow: "#fbd84b",
  orange: "#f39141",
  rust: "#c9622f",
  red: "#dd4b3e",
  coral: "#f07a63",
  rose: "#e5738f",
  pink: "#f9bccb",
  plum: "#7a4690",
  grape: "#9b6bb5",
  lilac: "#cfb8e8",
  navy: "#2e4a7d",
  night: "#3a477a",
  blue: "#3f86c9",
  sky: "#8ecbea",
  ice: "#d5eef8",
  teal: "#2f9e95",
  mint: "#cdebd3",
  green: "#5f9d3a",
  moss: "#87b84a",
  lime: "#b7d968",
  pine: "#3d6b35",
  brown: "#94603a",
  bark: "#6c4429",
  tan: "#cf9f68",
  stone: "#b9b2a5",
  grey: "#97a0ab",
  steel: "#cdd5db",
  slate: "#5c6673",
} as const;

export type Ink = keyof typeof INKS;

/** One shape laid flat: its colour, and its outline as x and y in turn, always the same way round. */
export interface Layer {
  readonly colour: string;
  readonly points: readonly number[];
}

/** Pictures by name, as they are written. */
export type Written = Readonly<Record<string, string>>;

const TURN = Math.PI / 180;

/** The area of an outline; `signed` tells which way round it goes. */
export function areaOf({ points }: Layer, signed = false): number {
  let twice = 0;
  for (let i = 0; i < points.length; i += 2) {
    const next = (i + 2) % points.length;
    twice += points[i] * points[next + 1] - points[next] * points[i + 1];
  }
  return signed ? twice / 2 : Math.abs(twice) / 2;
}

/** An outline going against the hands of a clock as it is looked at, whichever way it was written. */
function outlined(colour: string, points: number[]): Layer {
  if (areaOf({ colour, points }, true) <= 0) return { colour, points };
  const back: number[] = [];
  for (let i = points.length - 2; i >= 0; i -= 2) back.push(points[i], points[i + 1]);
  return { colour, points: back };
}

/** Points round an oval, enough of them for it to look round. */
function round(x: number, y: number, rx: number, ry: number, turn = 0): number[] {
  const count = Math.round(clamp(9 + Math.max(rx, ry) * 0.7, 10, 40));
  const cos = Math.cos(turn * TURN);
  const sin = Math.sin(turn * TURN);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const [across, down] = [Math.cos(a) * rx, Math.sin(a) * ry];
    out.push(x + across * cos - down * sin, y + across * sin + down * cos);
  }
  return out;
}

function boxed(x: number, y: number, wide: number, high: number, corner = 0): number[] {
  if (corner <= 0) return [x, y, x + wide, y, x + wide, y + high, x, y + high];
  const r = Math.min(corner, wide / 2, high / 2);
  const steps = Math.round(clamp(r * 0.7, 2, 7));
  const out: number[] = [];
  const middles = [
    [x + wide - r, y + r, -90],
    [x + wide - r, y + high - r, 0],
    [x + r, y + high - r, 90],
    [x + r, y + r, 180],
  ];
  for (const [cx, cy, from] of middles) {
    for (let i = 0; i <= steps; i++) {
      const a = (from + (i / steps) * 90) * TURN;
      out.push(cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
  }
  return out;
}

/** A smooth way through every one of the points, all round or from the first to the last. */
function through(points: readonly number[], closed: boolean): number[] {
  const count = points.length / 2;
  const at = (i: number): [number, number] => {
    const k = closed ? (i + count) % count : clamp(i, 0, count - 1);
    // Before the first point and after the last, the way goes straight on.
    if (!closed && i < 0) return [2 * points[0] - points[2], 2 * points[1] - points[3]];
    if (!closed && i >= count) return [2 * points[2 * count - 2] - points[2 * count - 4], 2 * points[2 * count - 1] - points[2 * count - 3]];
    return [points[2 * k], points[2 * k + 1]];
  };
  const out: number[] = [];
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const far = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.round(clamp(far / 4.5, 3, 7));
    const t1 = Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) || 1e-4;
    const t2 = t1 + (Math.sqrt(far) || 1e-4);
    const t3 = t2 + (Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])) || 1e-4);
    for (let k = 0; k < steps; k++) {
      const t = t1 + ((t2 - t1) * k) / steps;
      for (const axis of [0, 1]) {
        const a1 = ((t1 - t) * p0[axis] + t * p1[axis]) / t1;
        const a2 = ((t2 - t) * p1[axis] + (t - t1) * p2[axis]) / (t2 - t1);
        const a3 = ((t3 - t) * p2[axis] + (t - t2) * p3[axis]) / (t3 - t2);
        const b1 = ((t2 - t) * a1 + t * a2) / t2;
        const b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1);
        out.push(((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1));
      }
    }
  }
  if (!closed) out.push(points[2 * count - 2], points[2 * count - 1]);
  return out;
}

/** The outline of a way that is `from` thick at its start and `to` at its end, with round ends and round corners. */
function thick(way: readonly number[], from: number, to: number): number[] {
  const count = way.length / 2;
  const far = [0];
  for (let i = 1; i < count; i++) far.push(far[i - 1] + Math.hypot(way[2 * i] - way[2 * i - 2], way[2 * i + 1] - way[2 * i - 1]));
  const half = (i: number) => (from + ((to - from) * far[i]) / (far[count - 1] || 1)) / 2;
  const heading = (i: number) => Math.atan2(way[2 * i + 3] - way[2 * i + 1], way[2 * i + 2] - way[2 * i]);
  const left: number[] = [];
  const right: number[] = [];
  /** A point `reach` away from the way's point `i`, in a direction. */
  const put = (into: number[], i: number, angle: number, reach: number) => into.push(way[2 * i] + Math.cos(angle) * reach, way[2 * i + 1] + Math.sin(angle) * reach);
  const cap = (into: number[], i: number, angle: number) => {
    const reach = half(i);
    // A tail that has got as thin as a hair just ends.
    const steps = reach < 0.5 ? 1 : Math.round(clamp(reach * 1.4, 3, 9));
    for (let k = 1; k < steps; k++) put(into, i, angle - Math.PI / 2 + (k / steps) * Math.PI, reach);
  };
  for (let i = 0; i < count; i++) {
    const before = heading(Math.max(0, i - 1));
    const after = i < count - 1 ? heading(i) : before;
    const bend = i === 0 || i === count - 1 ? 0 : Math.atan2(Math.sin(after - before), Math.cos(after - before));
    const ahead = i === 0 ? after : before;
    const reach = half(i);
    const steps = Math.ceil(Math.abs(bend) / 0.45);
    if (steps <= 1) {
      put(left, i, ahead + bend / 2 - Math.PI / 2, reach / Math.cos(bend / 2));
      put(right, i, ahead + bend / 2 + Math.PI / 2, reach / Math.cos(bend / 2));
      continue;
    }
    // Round the outside of a corner; on its inside the two edges meet.
    const outer = bend > 0 ? left : right;
    const side = bend > 0 ? -Math.PI / 2 : Math.PI / 2;
    for (let k = 0; k <= steps; k++) put(outer, i, before + side + (k / steps) * bend, reach);
    put(bend > 0 ? right : left, i, before + bend / 2 - side, reach / Math.max(0.35, Math.cos(bend / 2)));
  }
  const out = [...left];
  cap(out, count - 1, heading(count - 2));
  for (let i = right.length - 2; i >= 0; i -= 2) out.push(right[i], right[i + 1]);
  cap(out, 0, heading(0) + Math.PI);
  return out;
}

/** Points on circles, turned a little further at each: from one angle to another, both in degrees. */
function sweep(x: number, y: number, r: number, from: number, to: number): number[] {
  const steps = Math.ceil(clamp((Math.abs(to - from) / 360) * (9 + r * 0.7), 2, 40));
  return Array.from({ length: steps + 1 }, (_, i) => (from + ((to - from) * i) / steps) * TURN).flatMap((a) => [x + r * Math.cos(a), y + r * Math.sin(a)]);
}

function starred(x: number, y: number, r: number, count = 5, deep = 0.45, turn = 0): number[] {
  return Array.from({ length: count * 2 }, (_, i) => ({ a: (turn - 90) * TURN + (i * Math.PI) / count, far: i % 2 ? r * deep : r })).flatMap(({ a, far }) => [x + far * Math.cos(a), y + far * Math.sin(a)]);
}

function cogged(x: number, y: number, r: number, count: number, long: number): number[] {
  const out: number[] = [];
  const pitch = 360 / count;
  for (let i = 0; i < count; i++) {
    for (const [part, far] of [[-0.3, r - long], [-0.2, r], [0.2, r], [0.3, r - long]]) {
      const a = ((i + part) * pitch - 90) * TURN;
      out.push(x + far * Math.cos(a), y + far * Math.sin(a));
    }
  }
  return out;
}

function leafed(ax: number, ay: number, bx: number, by: number, wide: number): number[] {
  const long = Math.hypot(bx - ax, by - ay) || 1;
  const [alongX, alongY] = [(bx - ax) / long, (by - ay) / long];
  const steps = Math.round(clamp(long / 4, 5, 10));
  const edge = (side: number) =>
    Array.from({ length: steps - 1 }, (_, i) => (i + 1) / steps).flatMap((t) => {
      const out = Math.sin(t * Math.PI) * (wide / 2) * side;
      return [ax + (bx - ax) * t - alongY * out, ay + (by - ay) * t + alongX * out];
    });
  const back = edge(-1);
  const out = [ax, ay, ...edge(1), bx, by];
  for (let i = back.length - 2; i >= 0; i -= 2) out.push(back[i], back[i + 1]);
  return out;
}

/** How each shape is made of its numbers, and how many of them it takes: at least, and at most. */
const SHAPES: Readonly<Record<string, { takes: readonly [number, number]; pairsAfter?: number; make: (n: number[]) => number[] }>> = {
  disc: { takes: [3, 3], make: ([x, y, r]) => round(x, y, r, r) },
  oval: { takes: [4, 5], make: ([x, y, rx, ry, turn]) => round(x, y, rx, ry, turn) },
  box: { takes: [4, 5], make: ([x, y, wide, high, corner]) => boxed(x, y, wide, high, corner) },
  poly: { takes: [6, 99], pairsAfter: 0, make: (n) => n },
  blob: { takes: [6, 99], pairsAfter: 0, make: (n) => through(n, true) },
  line: { takes: [5, 99], pairsAfter: 1, make: ([wide, ...way]) => thick(way, wide, wide) },
  curve: { takes: [7, 99], pairsAfter: 1, make: ([wide, ...way]) => thick(through(way, false), wide, wide) },
  taper: { takes: [6, 99], pairsAfter: 2, make: ([from, to, ...way]) => thick(way.length > 4 ? through(way, false) : way, from, to) },
  leaf: { takes: [5, 5], make: ([ax, ay, bx, by, wide]) => leafed(ax, ay, bx, by, wide) },
  arc: { takes: [6, 6], make: ([wide, x, y, r, from, to]) => thick(sweep(x, y, r, from, to), wide, wide) },
  pie: { takes: [5, 5], make: ([x, y, r, from, to]) => [x, y, ...sweep(x, y, r, from, to)] },
  star: { takes: [3, 6], make: ([x, y, r, count, deep, turn]) => starred(x, y, r, count, deep, turn) },
  cog: { takes: [5, 5], make: ([x, y, r, count, long]) => cogged(x, y, r, count, long) },
  ring: {
    takes: [4, 4],
    make: ([x, y, r, wide]) => {
      // Once round the outside and back round the inside, with a cut between them that nobody sees.
      const inner = sweep(x, y, r - wide / 2, 360, 0);
      return [...sweep(x, y, r + wide / 2, 0, 360), ...inner];
    },
  },
};

const wrong = (line: string, why: string): Error => new Error(`A picture has a line that cannot be drawn, ${why}: "${line}"`);

function numbers(line: string, words: readonly string[], least: number, most: number): number[] {
  const all = words.map(Number);
  if (all.some((n) => !Number.isFinite(n))) throw wrong(line, "for something in it is no number");
  if (all.length < least || all.length > most) throw wrong(line, `for it takes ${least} to ${most} numbers`);
  return all;
}

export function inkOf(name: string, line = name): string {
  if (!(name in INKS)) throw wrong(line, `for there is no colour ${name}`);
  return INKS[name as Ink];
}

/** Layers moved so that the middle of their card comes to a place, made bigger or smaller, turned, and mirrored first if asked. */
function placed(layers: readonly Layer[], x: number, y: number, size: number, turn: number, mirrored: boolean): Layer[] {
  const cos = Math.cos(turn * TURN) * size;
  const sin = Math.sin(turn * TURN) * size;
  return layers.map(({ colour, points }) => {
    const out: number[] = [];
    for (let i = 0; i < points.length; i += 2) {
      const across = mirrored ? 50 - points[i] : points[i] - 50;
      const down = points[i + 1] - 50;
      out.push(x + across * cos - down * sin, y + across * sin + down * cos);
    }
    return outlined(colour, out);
  });
}

/** The same, seen in a mirror stood in the middle. */
export const mirroredLayers = (layers: readonly Layer[]): Layer[] => placed(layers, 50, 50, 1, 0, true);

const eye = (x: number, y: number, r: number): Layer[] => [outlined(INKS.ink, round(x, y, r, r * 1.1)), outlined(INKS.white, round(x + r * 0.3, y - r * 0.4, r * 0.36, r * 0.36))];

function drawn(line: string, known: Written): Layer[] {
  const [kind, ...words] = line.split(/\s+/);
  if (kind === "both") {
    const once = drawn(words.join(" "), known);
    return [...once, ...mirroredLayers(once)];
  }
  if (kind === "use" || kind === "flip") {
    const [name, ...rest] = words;
    if (!(name in known)) throw wrong(line, `for there is no picture ${name}`);
    const [x, y, size, turn = 0] = numbers(line, rest, 3, 4);
    return placed(layersOf(known[name], known), x, y, size, turn, kind === "flip");
  }
  if (kind === "eye") {
    const [x, y, r] = numbers(line, words, 3, 3);
    return eye(x, y, r);
  }
  if (kind === "eyes") {
    const [x, y, apart, r] = numbers(line, words, 4, 4);
    return [...eye(x - apart, y, r), ...eye(x + apart, y, r)];
  }
  if (kind === "smile") {
    const [x, y, wide] = numbers(line, words, 3, 3);
    const way = through([x - wide / 2, y, x, y + wide * 0.3, x + wide / 2, y], false);
    const pen = clamp(wide * 0.13, 1.3, 3);
    return [outlined(INKS.ink, thick(way, pen, pen))];
  }
  const shape = SHAPES[kind];
  if (!shape) throw wrong(line, `for there is no shape ${kind}`);
  const [name, ...rest] = words;
  const colour = inkOf(name, line);
  const all = numbers(line, rest, ...shape.takes);
  if (shape.pairsAfter !== undefined && (all.length - shape.pairsAfter) % 2) throw wrong(line, "for a point of it has only one number");
  return [outlined(colour, shape.make(all))];
}

/** Its lines, without the empty ones. */
const linesOf = (written: string): string[] => written.split("\n").map((line) => line.trim()).filter((line) => line !== "");

/** The colour behind a picture, or null when it has none of its own. */
export function toneOf(written: string): string | null {
  const line = linesOf(written).find((l) => l.startsWith("tone "));
  return line ? inkOf(line.split(/\s+/)[1], line) : null;
}

/** All the shapes of a picture, from the one at the back to the one in front. */
export const layersOf = (written: string, known: Written = {}): Layer[] =>
  linesOf(written)
    .filter((line) => !line.startsWith("tone "))
    .flatMap((line) => drawn(line, known));

/** What of the layers is on a card whose corners are so round; the rest is cut off. */
export function withinCard(layers: readonly Layer[], corner: number): Layer[] {
  // The card's outline goes with the hands of a clock, so what is on it lies to the right of every edge.
  const card = boxed(0, 0, 100, 100, corner);
  const safe = corner * 0.3;
  const out: Layer[] = [];
  for (const layer of layers) {
    let points = [...layer.points];
    if (points.some((p) => p < safe || p > 100 - safe)) {
      for (let e = 0; e < card.length && points.length; e += 2) {
        const [ax, ay] = [card[e], card[e + 1]];
        const [bx, by] = [card[(e + 2) % card.length], card[(e + 3) % card.length]];
        const depth = (x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
        const kept: number[] = [];
        for (let i = 0; i < points.length; i += 2) {
          const [px, py] = [points[i], points[i + 1]];
          const [qx, qy] = [points[(i + 2) % points.length], points[(i + 3) % points.length]];
          const [p, q] = [depth(px, py), depth(qx, qy)];
          if (p >= 0) kept.push(px, py);
          if (p >= 0 !== q >= 0) kept.push(px + ((qx - px) * p) / (p - q), py + ((qy - py) * p) / (p - q));
        }
        points = kept;
      }
    }
    if (points.length >= 6 && areaOf({ colour: layer.colour, points }) > 0.01) out.push({ colour: layer.colour, points });
  }
  return out;
}

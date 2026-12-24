import { describe, expect, it } from "vitest";
import { corners, triangles } from "@/test/models";
import { canWrite, flatGlyph, glyphStrokes, plainGlyph } from "./glyphs";

const CAPITALS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

type Point = readonly [number, number];

/** Points every little way along the strokes of a letter, so that its shape can be looked at anywhere along them. */
function inked(letter: string): Point[] {
  const points: Point[] = [];
  for (const stroke of glyphStrokes(letter)) {
    if (stroke.length === 1) points.push(stroke[0]);
    for (let i = 1; i < stroke.length; i++) {
      const [ax, ay] = stroke[i - 1];
      const [bx, by] = stroke[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.01));
      for (let k = 0; k <= steps; k++) points.push([ax + ((bx - ax) * k) / steps, ay + ((by - ay) * k) / steps]);
    }
  }
  return points;
}

const xs = (points: Point[]) => points.map(([x]) => x);
const ys = (points: Point[]) => points.map(([, y]) => y);
const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
/** The part of a letter between two heights. */
const band = (points: Point[], low: number, high: number) => points.filter(([, y]) => y >= low && y <= high);

/** Which cells of a grid laid over the letter's box its strokes pass through: a rough picture of it. */
function picture(letter: string): string {
  const across = 6;
  const down = 10;
  const cells = new Set<string>();
  for (const [x, y] of inked(letter)) {
    const column = Math.min(across - 1, Math.max(0, Math.floor(((x + 0.35) / 0.7) * across)));
    const row = Math.min(down - 1, Math.max(0, Math.floor(((0.5 - y) / 1) * down)));
    cells.add(`${column},${row}`);
  }
  return [...cells].sort().join(" ");
}

describe("the capital letters, written the way children learn to write them", () => {
  it("can write every capital from A to Z", () => {
    for (const letter of CAPITALS) expect(canWrite(letter), letter).toBe(true);
  });

  it("writes each one a whole unit tall and about half a unit wide, in the middle of its box", () => {
    for (const letter of CAPITALS) {
      const points = inked(letter);
      expect(Math.max(...ys(points)), letter).toBeCloseTo(0.5, 1);
      expect(Math.min(...ys(points)), letter).toBeGreaterThanOrEqual(-0.5 - 0.06);
      expect(Math.min(...ys(points)), letter).toBeLessThan(-0.44);
      expect(Math.max(...xs(points).map(Math.abs)), letter).toBeLessThanOrEqual(0.32);
      // I is the one letter that may be narrow.
      if (letter !== "I") expect(spread(xs(points)), letter).toBeGreaterThan(0.3);
    }
  });

  it("writes all twenty-six differently", () => {
    const seen = new Map<string, string>();
    for (const letter of CAPITALS) {
      const look = picture(letter);
      expect(seen.get(look), `${letter} looks like ${seen.get(look)}`).toBeUndefined();
      seen.set(look, letter);
    }
  });

  it("writes F with its bars to the right of its stem, and none along the bottom", () => {
    const f = inked("F");
    const stem = Math.min(...xs(f));
    expect(Math.max(...xs(band(f, 0.45, 0.5)))).toBeGreaterThan(stem + 0.35);
    expect(Math.max(...xs(band(f, -0.05, 0.05)))).toBeGreaterThan(stem + 0.2);
    expect(Math.max(...xs(band(f, -0.5, -0.3)))).toBeLessThan(stem + 0.05);
  });

  it("writes I as an upright stroke with a bar across its top and its foot", () => {
    const i = inked("I");
    expect(spread(xs(band(i, -0.3, 0.3)))).toBeLessThan(0.02);
    expect(spread(xs(band(i, 0.48, 0.5)))).toBeGreaterThan(0.2);
    expect(spread(xs(band(i, -0.5, -0.48)))).toBeGreaterThan(0.2);
  });

  it("writes J coming down on the right and hooking round to the left at the bottom", () => {
    const j = inked("J");
    const stem = Math.max(...xs(band(j, -0.1, 0.3)));
    expect(stem).toBeGreaterThan(0.02);
    expect(Math.min(...xs(band(j, -0.5, -0.2)))).toBeLessThan(stem - 0.3);
  });

  it("writes O as a ring all the way round, and Q as an O with a tail at the bottom on the right", () => {
    const o = inked("O");
    for (const [low, high] of [
      [0.4, 0.5],
      [-0.5, -0.4],
    ]) {
      expect(band(o, low, high).length).toBeGreaterThan(0);
    }
    // Round on both sides at the middle.
    const waist = band(o, -0.05, 0.05);
    expect(Math.min(...xs(waist))).toBeLessThan(-0.2);
    expect(Math.max(...xs(waist))).toBeGreaterThan(0.2);
    // What Q has more than O is all at the bottom on the right, and reaches out past the ring.
    const extra = inked("Q").filter(([x, y]) => o.every(([ox, oy]) => Math.hypot(x - ox, y - oy) > 0.02));
    expect(extra.length).toBeGreaterThan(5);
    for (const [x, y] of extra) {
      expect(x).toBeGreaterThan(0);
      expect(y).toBeLessThan(-0.15);
    }
    expect(extra.some(([x, y]) => Math.hypot(x / 0.29, y / 0.5) > 1.02)).toBe(true);
  });

  it("writes V and W pointing down, W with two points at the bottom, and Y with a stem under its arms", () => {
    const v = inked("V");
    expect(spread(xs(band(v, 0.4, 0.5)))).toBeGreaterThan(0.4);
    expect(spread(xs(band(v, -0.5, -0.45)))).toBeLessThan(0.1);
    const w = inked("W");
    const feet = band(w, -0.5, -0.45);
    expect(spread(xs(feet))).toBeGreaterThan(0.2);
    expect(feet.filter(([x]) => Math.abs(x) < 0.05)).toHaveLength(0);
    const y = inked("Y");
    expect(spread(xs(band(y, 0.4, 0.5)))).toBeGreaterThan(0.4);
    expect(spread(xs(band(y, -0.5, -0.1)))).toBeLessThan(0.02);
  });

  it("writes X as two strokes crossing in the middle", () => {
    const x = inked("X");
    expect(spread(xs(band(x, 0.4, 0.5)))).toBeGreaterThan(0.4);
    expect(spread(xs(band(x, -0.5, -0.4)))).toBeGreaterThan(0.4);
    expect(spread(xs(band(x, -0.03, 0.03)))).toBeLessThan(0.08);
  });

  it("writes Z from the top on the left, across, down to the bottom on the left, and across", () => {
    const z = inked("Z");
    // The slant runs from the top on the right to the bottom on the left.
    const high = band(z, 0.2, 0.3);
    const low = band(z, -0.3, -0.2);
    expect(Math.min(...xs(high))).toBeGreaterThan(0.02);
    expect(Math.max(...xs(low))).toBeLessThan(-0.02);
    expect(spread(xs(band(z, 0.48, 0.5)))).toBeGreaterThan(0.4);
    expect(spread(xs(band(z, -0.5, -0.48)))).toBeGreaterThan(0.4);
  });
});

describe("numbers for signs that are only seen from far off", () => {
  const TEXTS = [..."0123456789", "100", "1000", "370", "986", "SKY"];
  const [size, weight] = [1.2, 0.13];
  /** Whether the painted writing covers a point, seen from above with its top pointing away. */
  const covers = (text: string) => {
    const points = corners(plainGlyph(text, size, weight));
    const faces = Array.from({ length: points.length / 3 }, (_, i) => points.slice(i * 3, i * 3 + 3));
    return (x: number, z: number) =>
      faces.some(([a, b, c]) => {
        const side = (p: { x: number; z: number }, q: { x: number; z: number }) => (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x);
        return Math.max(side(a, b), side(b, c), side(c, a)) <= 1e-6;
      });
  };

  it("close every stroke that comes back to where it began, with no notch there", () => {
    let closed = 0;
    for (const text of TEXTS) {
      const on = covers(text);
      const strokes = glyphStrokes(text);
      const across = strokes.flat().map(([x]) => x);
      const centre = (Math.min(...across) + Math.max(...across)) / 2;
      for (const stroke of strokes) {
        const [[ax, ay], [bx, by]] = [stroke[0], stroke[stroke.length - 1]];
        if (stroke.length < 3 || Math.hypot(ax - bx, ay - by) > 1e-6) continue;
        closed++;
        for (let k = 0; k < 24; k++) {
          const angle = (k / 24) * Math.PI * 2;
          expect(on((ax - centre) * size + Math.cos(angle) * weight * 0.93, -ay * size + Math.sin(angle) * weight * 0.93), `${text} at ${k}`).toBe(true);
        }
      }
    }
    expect(closed).toBeGreaterThan(3);
  });

  it.each(TEXTS)("paint %s along every stroke of the pen, as broad as they should be and nowhere else", (text) => {
    const on = covers(text);
    const strokes = glyphStrokes(text);
    /** The way from any point to the nearest place on the pen's way. */
    const away = (x: number, z: number) =>
      Math.min(
        ...strokes.flatMap((stroke) =>
          stroke.slice(1).map(([bx, by], i) => {
            const [ax, ay] = stroke[i];
            const [px, py] = [x / size - ax, -z / size - ay];
            const [ex, ey] = [bx - ax, by - ay];
            const t = Math.min(1, Math.max(0, (px * ex + py * ey) / (ex * ex + ey * ey)));
            return Math.hypot(px - ex * t, py - ey * t) * size;
          }),
        ),
      );
    let [inside, beside] = [0, 0];
    for (let i = 0; i <= 90; i++) {
      for (let j = 0; j <= 60; j++) {
        const [x, z] = [((i / 90) * 2 - 1) * size * text.length * 0.4, ((j / 60) * 2 - 1) * size * 0.65];
        const off = away(x, z);
        if (off < weight * 0.6) {
          // A stroke ends square, just where the pen stops.
          const ends = strokes.some((stroke) => [stroke[0], stroke[stroke.length - 1]].some(([ex, ey]) => Math.hypot(ex * size - x, -ey * size - z) < weight * 0.75));
          if (!ends) expect(on(x, z), `${x.toFixed(2)} ${z.toFixed(2)}`).toBe(true);
          inside++;
        } else if (off > weight * 2.2) {
          expect(on(x, z), `${x.toFixed(2)} ${z.toFixed(2)}`).toBe(false);
          beside++;
        }
      }
    }
    expect(Math.min(inside, beside)).toBeGreaterThan(60);
  });

  it("take far fewer faces than the writing that is seen from close by, lie as flat, and look up", () => {
    for (const text of TEXTS) {
      const [plain, round] = [plainGlyph(text, size, weight), flatGlyph(text, size, weight)];
      expect(triangles(plain), text).toBeLessThan(triangles(round) / 4);
      expect(corners(plain).every((p) => p.y === 0), text).toBe(true);
      const normals = plain.attributes.normal;
      expect(Array.from({ length: normals.count }, (_, i) => normals.getY(i)).every((y) => y === 1), text).toBe(true);
      expect(normals.count).toBe(plain.attributes.position.count);
      const middle = (geometry: typeof plain) => corners(geometry).reduce((ends, p) => [Math.min(ends[0], p.x), Math.max(ends[1], p.x)], [Infinity, -Infinity]).reduce((sum, x) => sum + x / 2, 0);
      // A sharp bend reaches further out than a round one: that much it may be off the middle.
      expect(Math.abs(middle(plain) - middle(round)), text).toBeLessThan(weight);
    }
  });
});

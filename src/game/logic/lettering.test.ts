import { describe, expect, it } from "vitest";
import { glyphStrokes } from "@/components/canvas/minigames/glyphs";
import { SMALL, letterStrokes, reachOf, written } from "./lettering";
import { FAMILIES, JOINED, SPELLED, WORDS } from "./storyWords";

const ALPHABET = [..."abcdefghijklmnopqrstuvwxyz"];
type Point = readonly [number, number];

/** Points every little way along the strokes of a letter. */
function inked(strokes: readonly (readonly Point[])[]): Point[] {
  const points: Point[] = [];
  for (const stroke of strokes) {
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
const highest = (letter: string) => Math.max(...inked(letterStrokes(letter)).map(([, y]) => y));
const lowest = (letter: string) => Math.min(...inked(letterStrokes(letter)).map(([, y]) => y));
const picture = (points: readonly Point[], mirror = 1) => new Set(points.map(([x, y]) => `${Math.floor((x * mirror + 0.35) / 0.1)},${Math.floor((y + 0.5) / 0.09)}`));
/** How much of two pictures is the same, from 0 to 1. */
const alike = (a: Set<string>, b: Set<string>) => [...a].filter((cell) => b.has(cell)).length / Math.max(a.size, b.size);

describe("the small letters of the castle", () => {
  it("are all there, and the ten the island had before are written in the same hand", () => {
    for (const letter of ALPHABET) expect(letterStrokes(letter).length, letter).toBeGreaterThan(0);
    for (const letter of "abdeghmnrt") {
      const [mine, theirs] = [inked(letterStrokes(letter)), inked(glyphStrokes(letter))];
      expect(alike(picture(mine), picture(theirs)), letter).toBeGreaterThan(0.85);
    }
  });

  it("stand on the line, the tall ones as tall as each other and the tails as long", () => {
    for (const letter of ALPHABET) {
      const tall = "bdfhkl".includes(letter);
      const tail = "gjpqy".includes(letter);
      const dotted = "ij".includes(letter);
      if (tall) expect(highest(letter), letter).toBeCloseTo(SMALL.tall, 1);
      else if (!dotted && letter !== "t") expect(highest(letter), letter).toBeCloseTo(SMALL.low, 1);
      if (tail) expect(lowest(letter), letter).toBeCloseTo(SMALL.tail, 1);
      else expect(lowest(letter), letter).toBeCloseTo(SMALL.line, 1);
      for (const [x] of inked(letterStrokes(letter))) expect(Math.abs(x), letter).toBeLessThan(0.33);
    }
  });

  it("each look like no other, and b and d, and p and q, are turned the right way round", () => {
    for (const a of ALPHABET) for (const b of ALPHABET) if (a < b) expect(alike(picture(inked(letterStrokes(a))), picture(inked(letterStrokes(b)))), `${a} ${b}`).toBeLessThan(0.9);
    const stick = (letter: string) => {
      const far = inked(letterStrokes(letter)).filter(([, y]) => (letter === "b" || letter === "d" ? y > SMALL.low + 0.08 : y < SMALL.line - 0.08));
      return far.reduce((sum, [x]) => sum + x, 0) / far.length;
    };
    expect(stick("b")).toBeLessThan(-0.1);
    expect(stick("d")).toBeGreaterThan(0.1);
    expect(stick("p")).toBeLessThan(-0.1);
    expect(stick("q")).toBeGreaterThan(0.1);
  });
});

describe("a word", () => {
  it("is written from left to right, each letter clear of the next, with its middle in the middle", () => {
    for (const word of new Set([...WORDS, "canter", "gallop", ...JOINED.flatMap((j) => [j.left, j.right]), ...SPELLED.flat().flatMap((s) => s.parts), ...FAMILIES.map((f) => f.end)])) {
      const { letters, width } = written(word);
      expect(letters.map((l) => l.letter).join("")).toBe(word);
      let before = -Infinity;
      for (const { strokes } of letters) {
        const xs = inked(strokes).map(([x]) => x);
        expect(Math.min(...xs), word).toBeGreaterThan(before + 0.06);
        before = Math.max(...xs);
      }
      const all = letters.flatMap((l) => inked(l.strokes).map(([x]) => x));
      expect(Math.min(...all) + Math.max(...all), word).toBeCloseTo(0, 5);
      expect(Math.max(...all) - Math.min(...all), word).toBeCloseTo(width, 5);
    }
  });

  it("says how high and how low its letters reach", () => {
    expect(reachOf("gallop")).toEqual({ top: SMALL.tall, bottom: SMALL.tail });
    expect(reachOf("sun").top).toBeCloseTo(SMALL.low, 2);
    expect(reachOf("sun").bottom).toBeCloseTo(SMALL.line, 2);
    expect(reachOf("")).toEqual({ top: SMALL.low, bottom: SMALL.line });
  });

  it("leaves out what it has no letter for, and is nothing when there is nothing to write", () => {
    expect(written("a-b").letters.map((l) => l.letter)).toEqual(["a", "b"]);
    expect(written("")).toEqual({ letters: [], width: 0 });
  });
});

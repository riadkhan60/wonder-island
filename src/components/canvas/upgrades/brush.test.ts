import { describe, expect, it } from "vitest";
import { finish } from "../lib/background";
import { chance, DOTS, each, evened, lay, sheet, type Sheet, type Stroke } from "./brush";

const STROKE: Stroke = { x: 0.5, y: 1, turn: 0, long: 0.8, wide: 0.12, tone: 1, firm: 1, hairs: 0, seed: 7 };

/** The dots that were painted, with their places in metres. */
function painted({ wide, long, tones }: Sheet): { x: number; y: number; tone: number }[] {
  const found = [];
  for (let i = 0; i < tones.length; i++) if (tones[i] !== 0) found.push({ x: (((i % DOTS) + 0.5) / DOTS) * wide, y: ((Math.floor(i / DOTS) + 0.5) / DOTS) * long, tone: tones[i] });
  return found;
}
const span = (numbers: readonly number[]) => Math.max(...numbers) - Math.min(...numbers);

describe("a stroke of the brush", () => {
  it("is as long and as wide as it was asked for, in metres, on a sheet that is not square", () => {
    const on = sheet(1, 2);
    lay(on, STROKE);
    const dots = painted(on);
    expect(span(dots.map(({ x }) => x))).toBeGreaterThan(0.09);
    expect(span(dots.map(({ x }) => x))).toBeLessThan(0.145);
    expect(span(dots.map(({ y }) => y))).toBeGreaterThan(0.6);
    expect(span(dots.map(({ y }) => y))).toBeLessThan(0.81);
    // Turned a quarter, it lies across.
    const other = sheet(1, 2);
    lay(other, { ...STROKE, turn: Math.PI / 2 });
    expect(span(painted(other).map(({ x }) => x))).toBeGreaterThan(0.6);
    expect(span(painted(other).map(({ y }) => y))).toBeLessThan(0.145);
  });

  it("is firm in its middle and soft at its sides", () => {
    const on = sheet(1, 2);
    lay(on, STROKE);
    const middle = painted(on).filter(({ x, y }) => Math.abs(x - 0.5) < 0.02 && Math.abs(y - 1) < 0.2);
    const side = painted(on).filter(({ x, y }) => Math.abs(x - 0.5) > 0.052 && Math.abs(y - 1) < 0.2);
    expect(Math.min(...middle.map(({ tone }) => tone))).toBeGreaterThan(0.99);
    expect(side.length).toBeGreaterThan(20);
    expect(Math.max(...side.map(({ tone }) => tone))).toBeLessThan(0.7);
  });

  it("goes out at one edge of the sheet and comes in at the other, as the sheet has no end", () => {
    const [inside, over] = [sheet(1, 2), sheet(1, 2)];
    // Half a sheet further on, both ways.
    lay(inside, { ...STROKE, turn: 0.3, hairs: 0.4 });
    lay(over, { ...STROKE, turn: 0.3, hairs: 0.4, x: 1, y: 2 });
    const moved = (i: number) => ((Math.floor(i / DOTS) + DOTS / 2) % DOTS) * DOTS + (((i % DOTS) + DOTS / 2) % DOTS);
    for (let i = 0; i < inside.tones.length; i++) expect(over.tones[moved(i)]).toBeCloseTo(inside.tones[i], 4);
    expect(painted(over).length).toBeGreaterThan(1000);
  });

  it("keeps between two lines where it is told to, such as the edges of a board", () => {
    const on = sheet(1, 2);
    lay(on, { ...STROKE, turn: 0.2, within: [0.47, 0.52] });
    const across = painted(on).map(({ x }) => x);
    expect(across.length).toBeGreaterThan(500);
    expect(Math.min(...across)).toBeGreaterThanOrEqual(0.47);
    expect(Math.max(...across)).toBeLessThan(0.52);
  });

  it("covers what lies under it only as firmly as it was asked for", () => {
    const on = sheet(1, 2, -1);
    lay(on, { ...STROKE, firm: 0.5 });
    expect(Math.max(...on.tones)).toBeCloseTo(0, 5);
  });
});

describe("chance along a line", () => {
  it("is the same every time, never leaves -1 to 1, and changes smoothly", () => {
    let [least, most, jump] = [0, 0, 0];
    for (let i = 0; i < 4000; i++) {
      const here = chance(i / 40, 3);
      expect(chance(i / 40, 3)).toBe(here);
      [least, most] = [Math.min(least, here), Math.max(most, here)];
      jump = Math.max(jump, Math.abs(chance((i + 1) / 40, 3) - here));
    }
    expect(least).toBeGreaterThanOrEqual(-1);
    expect(most).toBeLessThanOrEqual(1);
    expect(most - least).toBeGreaterThan(1.6);
    expect(jump).toBeLessThan(0.08);
  });
});

describe("a sheet that is done", () => {
  it("is exactly half way between dark and light as a whole, whatever was painted on it, so that a thing far off has the colour it always had", () => {
    for (const tone of [-0.9, 0, 0.4]) {
      const on = sheet(1, 2, tone);
      lay(on, STROKE);
      lay(on, { ...STROKE, x: 0.1, tone: -0.3, wide: 0.3 });
      const dots = evened(on, 0.3);
      expect(dots.reduce((sum, dot) => sum + dot, 0)).toBe(127.5 * dots.length);
    }
  });

  it("differs from that by as much as it is asked for, and what was lighter is lighter still", () => {
    const on = sheet(1, 1);
    finish(each(on, (x) => Math.sin(x * Math.PI * 2) * 7 + 3));
    const dots = evened(on, 0.4);
    const spread = Math.sqrt(dots.reduce((sum, dot) => sum + (dot / 127.5 - 1) ** 2, 0) / dots.length);
    expect(spread).toBeCloseTo(0.4, 1);
    expect(dots[DOTS / 4]).toBeGreaterThan(190);
    expect(dots[(DOTS * 3) / 4]).toBeLessThan(65);
  });
});

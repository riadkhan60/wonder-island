import { describe, expect, it } from "vitest";
import { TAU, angleDelta } from "./math";
import { createRng, randRange } from "./rng";
import { alongTurns, turnsTo, type Heading } from "./turns";

const RADIUS = 13;
const rng = createRng(77);
const somewhere = (size: number): Heading => ({ x: randRange(rng, -size, size), z: randRange(rng, -size, size), yaw: randRange(rng, -Math.PI, Math.PI) });

/** Pairs far apart, close together and nearly in the same place. */
const pairs = [160, 40, 8].flatMap((size) => Array.from({ length: 400 }, () => [somewhere(size), somewhere(size)] as const));

describe("the way from one heading to another", () => {
  it("begins just as somebody goes and ends just as they are to go", () => {
    for (const [from, to] of pairs) {
      const turns = turnsTo(from, to, RADIUS);
      const [first, last] = [alongTurns(turns, 0), alongTurns(turns, turns.length)];
      expect(Math.hypot(first.x - from.x, first.z - from.z) + Math.abs(angleDelta(first.yaw, from.yaw))).toBeLessThan(1e-9);
      expect(Math.hypot(last.x - to.x, last.z - to.z)).toBeLessThan(1e-6);
      expect(Math.abs(angleDelta(last.yaw, to.yaw))).toBeLessThan(1e-6);
    }
  });

  it("goes the way it points, all along, and never turns tighter than it may", () => {
    for (const [from, to] of pairs.filter((_, i) => i % 5 === 0)) {
      const turns = turnsTo(from, to, RADIUS);
      const steps = Math.ceil(turns.length / 0.25);
      let at = alongTurns(turns, 0);
      for (let i = 1; i <= steps; i++) {
        const next = alongTurns(turns, (turns.length * i) / steps);
        const step = turns.length / steps;
        const half = at.yaw + angleDelta(at.yaw, next.yaw) / 2;
        expect(Math.hypot(next.x - at.x - Math.sin(half) * step, next.z - at.z - Math.cos(half) * step)).toBeLessThan(0.02);
        expect(Math.abs(angleDelta(at.yaw, next.yaw))).toBeLessThan(step / RADIUS + 1e-6);
        at = next;
      }
    }
  });

  it("is straight on when that will do, and never much longer than it has to be", () => {
    const ahead = turnsTo({ x: 3, z: 4, yaw: 0.7 }, { x: 3 + Math.sin(0.7) * 50, z: 4 + Math.cos(0.7) * 50, yaw: 0.7 }, RADIUS);
    expect(ahead.length).toBeCloseTo(50, 6);
    expect(alongTurns(ahead, 20).x).toBeCloseTo(3 + Math.sin(0.7) * 20, 6);
    // Whichever way somebody points: no bend at all is never taken for a whole circle.
    for (let i = 0; i < 400; i++) {
      const from = somewhere(100);
      const far = randRange(rng, 1, 90);
      const to = { x: from.x + Math.sin(from.yaw) * far, z: from.z + Math.cos(from.yaw) * far, yaw: from.yaw };
      expect(turnsTo(from, to, RADIUS).length).toBeCloseTo(far, 5);
    }
    let more = 0;
    for (const [from, to] of pairs) {
      const { length } = turnsTo(from, to, RADIUS);
      const apart = Math.hypot(to.x - from.x, to.z - from.z);
      expect(length).toBeGreaterThanOrEqual(apart - 1e-6);
      // At the most, right round once on the way and most of the way round at the end; as a rule less than once round in all.
      expect(length).toBeLessThan(apart + 1.85 * TAU * RADIUS);
      more += (length - apart) / (TAU * RADIUS) / pairs.length;
      // And it is just as long the other way about.
      const back = turnsTo({ ...to, yaw: to.yaw + Math.PI }, { ...from, yaw: from.yaw + Math.PI }, RADIUS);
      expect(back.length).toBeCloseTo(length, 6);
    }
    expect(more).toBeLessThan(0.95);
  });

  it("goes the other way round when it is asked to go back", () => {
    // Beside each other and pointing opposite ways, just so far apart that one half turn does it.
    const back = turnsTo({ x: 0, z: 0, yaw: 0 }, { x: 2 * RADIUS, z: 0, yaw: Math.PI }, RADIUS);
    expect(back.length).toBeCloseTo(Math.PI * RADIUS, 6);
    expect(alongTurns(back, back.length / 2).z).toBeCloseTo(RADIUS, 6);
  });

  it("goes straight on past its end, and before its beginning", () => {
    const turns = turnsTo({ x: 0, z: 0, yaw: 0 }, { x: 40, z: 60, yaw: 1 }, RADIUS);
    const past = alongTurns(turns, turns.length + 10);
    expect([past.x, past.z, past.yaw]).toEqual([expect.closeTo(40 + Math.sin(1) * 10, 6), expect.closeTo(60 + Math.cos(1) * 10, 6), expect.closeTo(1, 6)]);
    expect(alongTurns(turns, -5).z).toBeCloseTo(-5, 9);
  });

  it("can begin with a whole circle more, for somebody who has to lose height", () => {
    const [from, to] = pairs[3];
    const turns = turnsTo(from, to, RADIUS);
    const round = turnsTo(from, to, RADIUS, 1);
    expect(round.length).toBeCloseTo(turns.length + TAU * RADIUS, 6);
    const last = alongTurns(round, round.length);
    expect(Math.hypot(last.x - to.x, last.z - to.z)).toBeLessThan(1e-6);
    const after = alongTurns(round, TAU * RADIUS);
    expect(Math.hypot(after.x - from.x, after.z - from.z)).toBeLessThan(1e-6);
  });
});

import { describe, expect, it } from "vitest";
import { createRng, pick, randRange } from "@/game/core/rng";
import { drivenAngle, gearGap, gearRadius, type GearAt } from "./gears";

const TURN = Math.PI * 2;
const share = (x: number) => x - Math.floor(x);
/** How far round its teeth a gear is at a direction, in teeth: a whole number is the middle of a tooth, a half the middle of a gap. */
const toothAt = (gear: GearAt, angle: number, towards: number) => share(((towards - angle) / TURN) * gear.teeth);

/** Two gears that touch, in any direction from each other. */
function pair(seed: number, per = 0.05): [GearAt, GearAt, number] {
  const rng = createRng(seed);
  const [a, b] = [pick(rng, [8, 12, 16, 22, 30, 32]), pick(rng, [8, 12, 14, 16, 24, 32])];
  const towards = randRange(rng, -Math.PI, Math.PI);
  const from = { x: randRange(rng, -3, 3), y: randRange(rng, 0, 4), teeth: a };
  const apart = gearRadius(a, per) + gearRadius(b, per);
  return [from, { x: from.x + Math.cos(towards) * apart, y: from.y + Math.sin(towards) * apart, teeth: b }, towards];
}

describe("gears that turn each other", () => {
  it("are as big as their teeth are many, and touch when they are as far apart as both their radii", () => {
    expect(gearRadius(16, 0.05)).toBeCloseTo(0.8, 9);
    expect(gearRadius(32, 0.05) / gearRadius(8, 0.05)).toBeCloseTo(4, 9);
    for (let seed = 1; seed <= 20; seed++) {
      const [a, b] = pair(seed);
      expect(gearGap(a, b, 0.05)).toBeCloseTo(0, 9);
      expect(gearGap(a, { ...b, teeth: b.teeth + 4 }, 0.05)).toBeCloseTo(-0.2, 9);
      expect(gearGap(a, { ...b, teeth: b.teeth - 4 }, 0.05)).toBeCloseTo(0.2, 9);
    }
  });

  it("have a tooth of the one in a gap of the other where they touch, however far they have turned", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const [a, b, towards] = pair(seed);
      for (const angle of [0, 0.1, 1.3, -2.2, 9.7, -31.4]) {
        const other = drivenAngle(a, b, angle);
        const sum = share(toothAt(a, angle, towards) + toothAt(b, other, towards + Math.PI));
        expect(Math.abs(sum - 0.5), `seed ${seed}, angle ${angle}`).toBeLessThan(1e-6);
      }
    }
  });

  it("turn opposite ways, tooth for tooth: the smaller the quicker", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const [a, b] = pair(seed);
      const by = drivenAngle(a, b, 1.5) - drivenAngle(a, b, 0.5);
      expect(by).toBeCloseTo(-a.teeth / b.teeth, 9);
    }
  });
});

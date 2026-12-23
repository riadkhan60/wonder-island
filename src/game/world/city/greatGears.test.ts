import { describe, expect, it } from "vitest";
import { gearGap } from "@/game/logic/gears";
import { GREAT_GEARS, GREAT_TOOTH, WHEEL_SPIN, greatGearAngle } from "./greatGears";
import { HOUSES, supportHeight } from "./layout";
import { AVENUE, ENGINE_SITE, GEAR_TRAIN_Z, HOUSE_HALF, WHEEL_SITE } from "./sites";

/** How far into the next tooth a gear is, at the point where another touches it: 0 in the middle of a tooth, a half in the middle of a gap. */
const inTooth = (gear: { x: number; y: number; teeth: number }, other: { x: number; y: number }, angle: number) => {
  const towards = Math.atan2(other.y - gear.y, other.x - gear.x);
  const part = ((towards - angle) * gear.teeth) / (Math.PI * 2);
  return part - Math.floor(part);
};

describe("the great gears over the rooftops", () => {
  it("begin on the shaft of the water wheel and end by the avenue", () => {
    expect(GREAT_GEARS).toHaveLength(8);
    expect(GREAT_GEARS[0]).toMatchObject({ x: WHEEL_SITE.x, y: WHEEL_SITE.y, spin: WHEEL_SPIN });
    const last = GREAT_GEARS[GREAT_GEARS.length - 1];
    expect(last.x + last.radius).toBeLessThan(AVENUE.x - AVENUE.half);
    expect(Math.abs(last.x - ENGINE_SITE.x)).toBeLessThan(6);
  });

  it("each touch the next, and none of the others", () => {
    GREAT_GEARS.forEach((a, i) => {
      GREAT_GEARS.forEach((b, j) => {
        if (j <= i) return;
        const gap = gearGap(a, b, GREAT_TOOTH);
        if (j === i + 1) expect(Math.abs(gap), `${i + 1} and ${j + 1}`).toBeLessThan(0.03);
        else expect(gap, `${i + 1} and ${j + 1}`).toBeGreaterThan(0.4);
      });
    });
  });

  it("turn each other the other way round, with a tooth in a gap at any moment", () => {
    for (const seconds of [0, 1.7, 40, 1000]) {
      for (let i = 1; i < GREAT_GEARS.length; i++) {
        const [a, b] = [GREAT_GEARS[i - 1], GREAT_GEARS[i]];
        expect(Math.sign(b.spin)).toBe(-Math.sign(a.spin));
        // As much rim goes by on both sides of where they touch.
        expect(Math.abs(b.spin) * b.radius).toBeCloseTo(Math.abs(a.spin) * a.radius, 6);
        const [mine, theirs] = [inTooth(a, b, greatGearAngle(a, seconds)), inTooth(b, a, greatGearAngle(b, seconds))];
        // One's tooth is where the other's gap is: seen from the other side, the parts run the other way.
        const apart = (((mine + theirs) % 1) + 1) % 1;
        expect(Math.min(Math.abs(apart - 0.5), 1), `${i} at ${seconds}`).toBeLessThan(0.02);
      }
    }
  });

  it("have turned as far as they go in a second, a second later", () => {
    for (const gear of GREAT_GEARS) expect(greatGearAngle(gear, 8) - greatGearAngle(gear, 7)).toBeCloseTo(gear.spin, 9);
  });

  it("turn slowly: the rim of one goes no faster than Milo walks", () => {
    for (const gear of GREAT_GEARS) expect(Math.abs(gear.spin) * gear.radius).toBeLessThan(1);
  });

  it("clear every roof and are out of reach but for the lowest, which has its flower box in front", () => {
    GREAT_GEARS.forEach((gear, i) => {
      const low = gear.y - gear.radius - 0.2;
      for (const house of HOUSES) {
        if (Math.abs(house.z - GEAR_TRAIN_Z) > HOUSE_HALF) continue;
        // The part of the gear that is over the house.
        const near = Math.max(house.x - HOUSE_HALF, Math.min(house.x + HOUSE_HALF, gear.x));
        const away = Math.abs(near - gear.x);
        if (away > gear.radius + 0.2) continue;
        const bottom = gear.y - Math.sqrt((gear.radius + 0.2) ** 2 - away * away);
        expect(bottom, `${i + 1} over ${house.id}`).toBeGreaterThan(house.y + house.height);
      }
      if (i > 0) expect(low, `${i + 1}`).toBeGreaterThan(supportHeight(gear.x, GEAR_TRAIN_Z) + 2.4);
    });
  });
});

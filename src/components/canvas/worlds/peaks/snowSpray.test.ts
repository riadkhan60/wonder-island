import { describe, expect, it } from "vitest";
import { SLED } from "@/game/logic/sledRace";
import { RUN_TRACK } from "@/game/world/peaks/run";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { poseAt } from "@/game/world/track";
import { localPoint, sledPlace, slidingSled } from "./rides";
import { newPuff, puffSize, SPRAY, sprayPuff, sprayRate, stepPuff } from "./snowSpray";

const along = 45;
const middle = poseAt(RUN_TRACK, along);
const ahead = { x: middle.dirX, z: middle.dirZ };
/** The right of the way down, where across grows. */
const right = { x: -middle.dirZ, z: middle.dirX };
const STILL = [0, 0, 0] as const;

describe("the snow a sled throws up", () => {
  it("throws none while a sled stands still and is not sliding", () => {
    expect(sprayRate(0, 0)).toBe(0);
  });

  it("throws more the faster a sled goes, and more again while it slides across, either way", () => {
    expect(sprayRate(SLED.cruise / 2, 0)).toBeGreaterThan(0);
    expect(sprayRate(SLED.cruise, 0)).toBeGreaterThan(sprayRate(SLED.cruise / 2, 0));
    expect(sprayRate(SLED.cruise + SLED.boost, 0)).toBeGreaterThan(sprayRate(SLED.cruise, 0));
    expect(sprayRate(SLED.cruise, SLED.steer)).toBeGreaterThan(sprayRate(SLED.cruise, 0));
    expect(sprayRate(SLED.cruise, -SLED.steer)).toBe(sprayRate(SLED.cruise, SLED.steer));
    // A sled waiting at a fork while the child steers still kicks up a little.
    expect(sprayRate(0, SLED.steer)).toBeGreaterThan(0);
  });

  it("throws each puff from the back of a runner, down on the snow, on the side asked for", () => {
    const place = sledPlace({ along, across: 0.8 });
    for (const side of [-1, 1] as const) {
      const puff = sprayPuff(place, SLED.cruise, 0, side, STILL, newPuff());
      const [x, y, z] = localPoint(place, puff);
      expect(Math.sign(x)).toBe(side);
      expect(Math.abs(x)).toBeGreaterThan(SLED.halfWidth * 0.5);
      expect(Math.abs(x)).toBeLessThan(SLED.halfWidth);
      expect(z).toBeCloseTo(-SLED.halfLength, 1);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(0.15);
      expect(puff.age).toBe(0);
      expect(puff.life).toBe(SPRAY.life);
    }
  });

  it("throws it up and back, behind the way the sled is going", () => {
    const place = sledPlace({ along, across: 0 });
    for (const side of [-1, 1] as const) {
      const puff = sprayPuff(place, SLED.cruise, 0, side, STILL, newPuff());
      expect(puff.vx * ahead.x + puff.vz * ahead.z).toBeLessThan(0);
      expect(puff.vy).toBeGreaterThan(0);
    }
  });

  it("throws it out to the side away from a slide: to the left while sliding right, and the other way", () => {
    for (const slide of [SLED.steer, -SLED.steer]) {
      const place = slidingSled(sledPlace({ along, across: 0 }), slide);
      for (const side of [-1, 1] as const) {
        const puff = sprayPuff(place, SLED.cruise, slide, side, STILL, newPuff());
        expect(Math.sign(puff.vx * right.x + puff.vz * right.z)).toBe(-Math.sign(slide));
      }
    }
  });

  it("scatters each puff's flight a little every way, by as much as the jitter it is given", () => {
    const place = sledPlace({ along, across: 0 });
    const plain = sprayPuff(place, SLED.cruise, 0, 1, STILL, newPuff());
    const shaken = sprayPuff(place, SLED.cruise, 0, 1, [1, -0.5, 0.25], newPuff());
    expect(shaken.vx - plain.vx).toBeCloseTo(SPRAY.spread, 9);
    expect(shaken.vy - plain.vy).toBeCloseTo(-0.5 * SPRAY.spread, 9);
    expect(shaken.vz - plain.vz).toBeCloseTo(0.25 * SPRAY.spread, 9);
    // It starts from the same place all the same.
    expect([shaken.x, shaken.y, shaken.z]).toEqual([plain.x, plain.y, plain.z]);
  });
});

describe("a puff of snow in the air", () => {
  it("arcs up, slows and falls back, then is gone at the end of its life", () => {
    const puff = sprayPuff(sledPlace({ along, across: 0 }), SLED.cruise, 0, 1, STILL, newPuff());
    const start = { y: puff.y, vy: puff.vy, speed: Math.hypot(puff.vx, puff.vz) };
    let top = puff.y;
    let shown = 0;
    const DT = 1 / 60;
    while (puff.age < puff.life) {
      stepPuff(puff, DT);
      top = Math.max(top, puff.y);
      if (puff.age < puff.life) shown = Math.max(shown, puffSize(puff));
    }
    expect(top).toBeGreaterThan(start.y);
    // Falling by the end, not just slowed.
    expect(puff.vy).toBeLessThan(0);
    expect(puff.y).toBeLessThan(top);
    expect(Math.hypot(puff.vx, puff.vz)).toBeLessThan(start.speed);
    expect(shown).toBeGreaterThan(SPRAY.size * 0.5);
    expect(shown).toBeLessThanOrEqual(SPRAY.size);
    expect(puffSize(puff)).toBe(0);
  });

  it("grows in quickly and shrinks away smoothly, never popping", () => {
    const puff = newPuff();
    puff.life = SPRAY.life;
    let last = puffSize(puff);
    // From nothing, the moment it is thrown.
    expect(last).toBe(0);
    for (puff.age = 0; puff.age <= puff.life + 0.05; puff.age += 1 / 120) {
      const size = puffSize(puff);
      expect(Math.abs(size - last)).toBeLessThan(SPRAY.size * 0.2);
      last = size;
    }
    expect(last).toBe(0);
  });

  it("is all but gone before it comes down on the snow, so no puff lies about on the run like a stone", () => {
    const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z] as const)));
    for (const at of [4, 20, 45]) {
      for (const speed of [SLED.cruise * 0.5, SLED.cruise, SLED.cruise + SLED.boost]) {
        for (const slide of [-SLED.steer, 0, SLED.steer]) {
          for (const jitter of [STILL, ...corners]) {
            const puff = sprayPuff(slidingSled(sledPlace({ along: at, across: 1 }), slide), speed, slide, 1, jitter, newPuff());
            while (puff.age < puff.life) {
              stepPuff(puff, 1 / 60);
              if (puff.vy >= 0) continue;
              // Coming down, the whole of it stays above the snow until it has shrunk away.
              const above = puff.y - terrainHeight(puff.x, puff.z);
              expect(puffSize(puff), `at ${at}, ${speed} fast, sliding ${slide}, jitter ${jitter}, ${puff.age.toFixed(2)} old`).toBeLessThan(
                Math.max(0, above) + 0.02,
              );
            }
          }
        }
      }
    }
  });

  it("stays put while the game is paused", () => {
    const puff = sprayPuff(sledPlace({ along, across: 0 }), SLED.cruise, 1, -1, STILL, newPuff());
    const before = { ...puff };
    stepPuff(puff, 0);
    expect(puff).toEqual(before);
  });

  it("is not shown before it is thrown", () => {
    expect(puffSize(newPuff())).toBe(0);
  });
});

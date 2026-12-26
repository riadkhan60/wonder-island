import { describe, expect, it } from "vitest";
import { CAMERA_ANGLE, HOP, MOST_WIDE, RISE, cameraFor, groundAt, hopped, risen, spotFor, type Measure } from "./scene";

const animal: Measure = { wide: 1.4, high: 2.1, deep: 1.2, up: 0 };
const tree: Measure = { wide: 2, high: 3.5, deep: 2, up: 0 };
const flower: Measure = { wide: 0.8, high: 0.8, deep: 0.8, up: 0 };

describe("where everything stands in a picture", () => {
  it("is on a round hill, highest in the middle", () => {
    expect(groundAt(0, 0)).toBe(0);
    for (const [x, z] of [[2, 0], [-2, 0], [0, 2], [0, -2], [3, 3]]) expect(groundAt(x, z)).toBeLessThan(0);
    expect(groundAt(3, 0)).toBeCloseTo(groundAt(-3, 0), 9);
    expect(groundAt(4, 0)).toBeLessThan(groundAt(3, 0));
  });

  it("puts two things behind the animal, two beside it and one at its feet", () => {
    const at = (slot: 0 | 1 | 2 | 3 | 4, size: Measure) => spotFor(slot, size, animal, { alone: false, flip: false });
    const [behindLeft, behindRight, left, right, feet] = [at(0, tree), at(1, tree), at(2, flower), at(3, flower), at(4, flower)];
    expect(behindLeft.x).toBeLessThan(0);
    expect(behindRight.x).toBeGreaterThan(0);
    for (const behind of [behindLeft, behindRight]) expect(behind.z + tree.deep / 2).toBeLessThan(0);
    expect(left.x).toBeLessThan(-(animal.wide + flower.wide) / 2);
    expect(right.x).toBeGreaterThan((animal.wide + flower.wide) / 2);
    // Nobody stands in front of the animal's face.
    expect(feet.z).toBeGreaterThan(animal.deep / 2 + 1);
    expect(Math.abs(feet.x)).toBeGreaterThan(0.4);
    for (const spot of [behindLeft, behindRight, left, right, feet]) expect(spot.y).toBeCloseTo(groundAt(spot.x, spot.z), 5);
  });

  it("makes room for whatever is wide", () => {
    const wide: Measure = { wide: 5.5, high: 3, deep: 4, up: 0 };
    const beside = spotFor(0, wide, animal, { alone: false, flip: false });
    const alone = spotFor(0, wide, animal, { alone: true, flip: false });
    expect(beside.z + wide.deep / 2).toBeLessThan(0);
    // By itself something wide stands nearer the middle, and does not hang out of the picture.
    expect(Math.abs(alone.x)).toBeLessThan(Math.abs(beside.x) + 1e-9);
    expect(Math.abs(alone.x) + wide.wide / 2).toBeLessThan(MOST_WIDE / 2);
    const fat: Measure = { ...animal, wide: 2.8 };
    expect(Math.abs(spotFor(2, flower, fat, { alone: false, flip: false }).x)).toBeGreaterThan(Math.abs(spotFor(2, flower, animal, { alone: false, flip: false }).x));
  });

  it("turns every other picture round, as in a mirror", () => {
    for (const slot of [0, 1, 2, 3, 4] as const) {
      const [one, other] = [false, true].map((flip) => spotFor(slot, tree, animal, { alone: false, flip }));
      expect(other.x).toBeCloseTo(-one.x, 9);
      expect(other.yaw).toBeCloseTo(-one.yaw, 9);
      expect(other.z).toBe(one.z);
    }
  });

  it("hangs up in the sky what belongs there", () => {
    const moon: Measure = { wide: 1, high: 1.3, deep: 0.1, up: 3.3 };
    for (const slot of [0, 1, 2, 3, 4] as const) {
      const spot = spotFor(slot, moon, animal, { alone: false, flip: false });
      expect(spot.y).toBe(0);
      expect(spot.z).toBeLessThan(0);
      expect(Math.abs(spot.x)).toBeGreaterThan(0.9);
    }
  });

  it("looks on from far enough away to see it all, in a picture of any shape", () => {
    for (const aspect of [0.6, 0.8, 1, 1.3, 1.56, 2, 3]) {
      const { y, z, lookAt } = cameraFor(aspect);
      const tall = 2 * Math.hypot(z, y - lookAt) * Math.tan(CAMERA_ANGLE / 2);
      expect(tall).toBeGreaterThan(5.1);
      expect(tall * aspect).toBeGreaterThan(7.1);
    }
    expect(cameraFor(1.6)).toEqual(cameraFor(2.4));
    // Before it has been measured a picture has no shape at all.
    expect(Number.isFinite(cameraFor(0).z)).toBe(true);
    expect(Number.isFinite(cameraFor(NaN).z)).toBe(true);
  });
});

describe("how it stands up", () => {
  it("lies flat at first, and stands straight and still at the end", () => {
    expect(risen(0).turn).toBeLessThan(-1);
    expect(risen(0).size).toBeLessThan(0.5);
    expect(risen(-3)).toEqual(risen(0));
    expect(risen(RISE.lasts)).toEqual({ turn: 0, size: 1 });
    expect(risen(99)).toEqual({ turn: 0, size: 1 });
  });

  it("comes up in one go, a little too far and back", () => {
    let furthest = -9;
    let turns = 0;
    let last = risen(0).turn;
    let rising = true;
    for (let t = 0.01; t <= RISE.lasts; t += 0.01) {
      const { turn } = risen(t);
      if (turn > last !== rising) {
        rising = !rising;
        turns++;
      }
      furthest = Math.max(furthest, turn);
      last = turn;
    }
    expect(turns).toBeLessThanOrEqual(1);
    expect(furthest).toBeGreaterThan(0);
    expect(furthest).toBeLessThan(0.25);
  });

  it("hops once, with both arms up, and is down again", () => {
    expect(hopped(0)).toEqual({ y: 0, tall: 1, lift: 0 });
    expect(hopped(HOP.lasts)).toEqual({ y: 0, tall: 1, lift: 0 });
    expect(hopped(50)).toEqual({ y: 0, tall: 1, lift: 0 });
    const highest = Math.max(...Array.from({ length: 100 }, (_, i) => hopped((i / 100) * HOP.lasts).y));
    expect(highest).toBeCloseTo(HOP.high, 2);
    const up = hopped(HOP.lasts / 2);
    expect(up.lift).toBeGreaterThan(1.5);
    for (let t = 0; t < HOP.lasts; t += 0.01) {
      const { y, tall } = hopped(t);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(tall).toBeGreaterThan(0.85);
      expect(tall).toBeLessThan(1.12);
    }
  });
});

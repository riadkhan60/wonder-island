import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { PLANE } from "@/game/logic/plane";
import { caughtStar, catchSeconds, comesToHim } from "./caughtStar";

const star = { x: 20, y: 14, z: -30 };
const milo = { x: 11, y: 12, z: -24 };
const apart = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const at = (share: number, comes: boolean, to = milo) => caughtStar(star, to, share, comes, { x: 0, y: 0, z: 0 });

describe("a star that has been caught", () => {
  it("comes to Milo when he got it from afar, and not when he or his plane's wing touched it", () => {
    for (const far of [0, PLAYER.collectRadius, PLANE.wing + 0.5]) expect(comesToHim(star, { ...star, x: star.x + far }), `${far}`).toBe(false);
    for (const far of [PLANE.wing + 1.5, 7, 12]) expect(comesToHim(star, { ...star, z: star.z - far }), `${far}`).toBe(true);
    expect(comesToHim(star, { ...star, y: star.y - 5 })).toBe(true);
  });

  it("whirls straight up from where it hung when it was touched", () => {
    expect(at(0, false)).toEqual(star);
    let last = star.y;
    for (const share of [0.25, 0.5, 0.75, 1]) {
      const { x, y, z } = at(share, false);
      expect([x, z]).toEqual([star.x, star.z]);
      expect(y).toBeGreaterThan(last);
      last = y;
    }
    expect(last - star.y).toBeCloseTo(2.2, 6);
  });

  it("flies over to him from where it hung, nearer all the time, and gets there although he has flown on", () => {
    expect(at(0, true)).toEqual(star);
    let last = apart(star, milo);
    for (const share of [0.2, 0.4, 0.6, 0.8, 1]) {
      const far = apart(at(share, true), milo);
      expect(far, `${share}`).toBeLessThan(last);
      last = far;
    }
    expect(last).toBeCloseTo(0, 6);
    const gone = { x: 25, y: 16, z: -44 };
    expect(apart(at(1, true, gone), gone)).toBeCloseTo(0, 6);
  });

  it("takes its time to come, so that it can be seen, and he need not wait for it", () => {
    expect(catchSeconds(false)).toBeCloseTo(0.55, 6);
    expect(catchSeconds(true)).toBeGreaterThan(0.8);
    expect(catchSeconds(true)).toBeLessThan(1.3);
  });
});

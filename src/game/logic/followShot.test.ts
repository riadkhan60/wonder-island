/** How the camera takes Milo's hops, shows him the way home, and looks on an upright screen. */
import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { FOLLOW, comesHome, heightToFollow, looksOver, looksUp, settlesTo } from "./followShot";
import { bounceHeightIn, jumpHeightIn } from "./locomotion";

/** The heights that are followed as he flies up from a height and comes down on another. */
function flight(from: number, top: number, to: number): number[] {
  const heights: number[] = [];
  let at = from;
  for (let i = 0; i <= 40; i++) {
    const feet = i <= 20 ? from + (top - from) * Math.sin((i / 20) * (Math.PI / 2)) : top + (to - top) * (1 - Math.cos(((i - 20) / 20) * (Math.PI / 2)));
    at = heightToFollow(at, feet, i > 0 && i < 40);
    heights.push(at);
  }
  return heights;
}

describe("the height the camera keeps", () => {
  it("is left alone by a hop, and by one onto something low", () => {
    const hop = jumpHeightIn({});
    for (const height of flight(1, 1 + hop, 1)) expect(height).toBeCloseTo(1);
    expect(flight(1, 1 + hop, 1.6).slice(0, -1).every((y) => y === 1)).toBe(true);
    expect(flight(1, 1 + hop, 1.6).at(-1)).toBeCloseTo(1.6);
  });

  it("goes along where he flies high or falls far, without a jerk, and he never leaves the picture", () => {
    for (const heights of [flight(0, bounceHeightIn({}, 15), 0), flight(0, jumpHeightIn({ gravity: 0.5 }), 0), flight(6, 6.5, 0)]) {
      for (let i = 1; i < heights.length - 1; i++) expect(Math.abs(heights[i] - heights[i - 1])).toBeLessThan(0.7);
    }
    expect(Math.max(...flight(0, 5, 0))).toBeCloseTo(5 - FOLLOW.leaves);
    expect(heightToFollow(6, 0, true)).toBeCloseTo(FOLLOW.leaves);
  });

  it("is his own on the ground: up a stair, down a slope", () => {
    expect(heightToFollow(1, 1.4, false)).toBe(1.4);
    expect(heightToFollow(1, -3, false)).toBe(-3);
  });
});

describe("the way home", () => {
  it("is looked ahead on when he comes towards the child, and only then", () => {
    expect(comesHome(1, 1 + Math.PI, PLAYER.runSpeed)).toBeCloseTo(1);
    expect(comesHome(1, 1, 1)).toBe(0);
    expect(comesHome(1, 1 + Math.PI / 2, 1)).toBeCloseTo(0);
    expect(comesHome(1, 1 + Math.PI, 0)).toBe(0);
    expect(comesHome(1, 1 + Math.PI * 0.75, 1)).toBeCloseTo(Math.SQRT1_2);
  });
});

describe("a ride with the balloon", () => {
  it("is looked up at, more and more as he goes up, and not at all once he is down", () => {
    expect(looksUp(0, 9.5)).toBe(0);
    expect(looksUp(1, 9.5)).toBeCloseTo(9.5 * Math.tan(FOLLOW.aloft));
    expect(looksUp(0.5, 9.5)).toBeCloseTo(looksUp(1, 9.5) / 2);
  });
});

describe("an upright screen", () => {
  it("is looked at a little higher, and one on its side as ever", () => {
    expect(looksOver(844 / 390, 9.5)).toBe(0);
    expect(looksOver(390 / 664, 12.5)).toBeCloseTo(12.5 * Math.tan(FOLLOW.higher));
    expect(looksOver(0.9, 12.5)).toBeLessThan(0.4);
  });
});

describe("the first look at an island", () => {
  it("goes over to the usual view softly, and arrives", () => {
    let pitch = 0.2;
    let seconds = 0;
    while (pitch !== 0.4 && seconds < 20) {
      const next = settlesTo(pitch, 0.4, 1 / 60);
      expect(next).toBeGreaterThan(pitch);
      // Slower than ten degrees a second: the island does not nod.
      expect((next - pitch) * 60).toBeLessThan(0.175);
      pitch = next;
      seconds += 1 / 60;
    }
    expect(pitch).toBe(0.4);
    expect(seconds).toBeLessThan(7);
  });
});

import { describe, expect, it } from "vitest";
import { STANDING_SPEED, chimeUnder, nearestWithin, standingStill, starsInReach } from "./proximity";

const stars = [
  { id: "a", x: 0, y: 1, z: 0 },
  { id: "b", x: 5, y: 1, z: 0 },
  { id: "c", x: 0, y: 6, z: 0 },
];

describe("starsInReach", () => {
  it("collects a star inside the radius", () => {
    expect(starsInReach({ x: 0.5, y: 1, z: 0.5 }, stars, [], 1.3)).toEqual(["a"]);
  });

  it("leaves stars outside the radius", () => {
    expect(starsInReach({ x: 2.5, y: 1, z: 0 }, stars, [], 1.3)).toEqual([]);
  });

  it("measures height too: a star high overhead is not collected from the ground", () => {
    expect(starsInReach({ x: 0, y: 1, z: 0 }, stars, [], 1.3)).toEqual(["a"]);
    expect(starsInReach({ x: 0, y: 5.5, z: 0 }, stars, [], 1.3)).toEqual(["c"]);
  });

  it("skips stars that were already collected", () => {
    expect(starsInReach({ x: 0, y: 1, z: 0 }, stars, ["a"], 1.3)).toEqual([]);
  });

  it("can collect two stars in the same step", () => {
    const close = [
      { id: "a", x: 0, y: 1, z: 0 },
      { id: "b", x: 1, y: 1, z: 0 },
    ];
    expect(starsInReach({ x: 0.5, y: 1, z: 0 }, close, [], 1.3)).toEqual(["a", "b"]);
  });
});

describe("nearestWithin", () => {
  const friends = [
    { id: "olive", x: 0, z: 0 },
    { id: "bruno", x: 4, z: 0 },
  ];

  it("returns the closest friend in range", () => {
    expect(nearestWithin({ x: 2.5, z: 0 }, friends, 3)?.id).toBe("bruno");
    expect(nearestWithin({ x: 1, z: 0 }, friends, 3)?.id).toBe("olive");
  });

  it("returns null when nobody is close enough", () => {
    expect(nearestWithin({ x: 20, z: 20 }, friends, 3)).toBeNull();
  });

  it("returns null for an empty list", () => {
    expect(nearestWithin({ x: 0, z: 0 }, [], 3)).toBeNull();
  });
});

describe("chimeUnder", () => {
  // Two singing stones side by side on ground that is 1 high.
  const stones = [
    { id: "low", x: 0, z: 0, y: 1, radius: 0.8, note: 0 },
    { id: "high", x: 2, z: 0, y: 1, radius: 0.8, note: 1 },
  ];

  it("finds the stone Milo's feet are on", () => {
    expect(chimeUnder({ x: 0.3, y: 1, z: -0.4 }, stones)?.id).toBe("low");
    expect(chimeUnder({ x: 2.5, y: 1.1, z: 0.2 }, stones)?.id).toBe("high");
  });

  it("finds none between two stones, or beside them", () => {
    expect(chimeUnder({ x: 1, y: 1, z: 0 }, stones)).toBeNull();
    expect(chimeUnder({ x: 0, y: 1, z: 0.9 }, stones)).toBeNull();
    expect(chimeUnder({ x: 0, y: 1, z: 0 }, [])).toBeNull();
  });

  it("makes a log that stands up out of the ground sing only when Milo is up on top of it, on his feet", () => {
    const log = [{ id: "log", x: 0, z: 0, y: 1, radius: 0.8, note: 0, top: 0.24 }];
    expect(chimeUnder({ x: 0.2, y: 1.24, z: 0.1, grounded: true }, log)?.id).toBe("log");
    // Beside it on the grass, or jumping past it, he is not on it.
    expect(chimeUnder({ x: 0.2, y: 1, z: 0.6, grounded: true }, log)).toBeNull();
    expect(chimeUnder({ x: 0.2, y: 1.3, z: 0.6, grounded: false }, log)).toBeNull();
  });

  it("stays quiet while Milo is in the air above a stone: it sings when he comes down on it", () => {
    expect(chimeUnder({ x: 0, y: 2.2, z: 0 }, stones)).toBeNull();
    expect(chimeUnder({ x: 0, y: 1.5, z: 0 }, stones)).toBeNull();
    expect(chimeUnder({ x: 0, y: 1.3, z: 0 }, stones)?.id).toBe("low");
  });

  it("still counts feet that have sunk a little into the stone", () => {
    expect(chimeUnder({ x: 0, y: 0.9, z: 0 }, stones)?.id).toBe("low");
  });

  it("goes by the nearer stone where two would both do", () => {
    const close = [stones[0], { ...stones[1], x: 1 }];
    expect(chimeUnder({ x: 0.6, y: 1, z: 0 }, close)?.id).toBe("high");
    expect(chimeUnder({ x: 0.4, y: 1, z: 0 }, close)?.id).toBe("low");
  });
});

describe("standingStill", () => {
  it("is true for Milo stopped on the ground", () => {
    expect(standingStill({ speed: 0, grounded: true })).toBe(true);
    expect(standingStill({ speed: STANDING_SPEED * 0.9, grounded: true })).toBe(true);
  });

  it("is false while he walks or runs, however slowly he goes past a stone", () => {
    expect(standingStill({ speed: 3.6, grounded: true })).toBe(false);
    expect(standingStill({ speed: 6.4, grounded: true })).toBe(false);
    expect(standingStill({ speed: STANDING_SPEED, grounded: true })).toBe(false);
  });

  it("is false in the air, even straight above a stone", () => {
    expect(standingStill({ speed: 0, grounded: false })).toBe(false);
  });

  it("lets a slow walk count as passing by: slower than a quarter of walking pace is standing", () => {
    expect(STANDING_SPEED).toBeGreaterThan(0.5);
    expect(STANDING_SPEED).toBeLessThanOrEqual(3.6 / 4);
  });
});

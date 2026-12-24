import { describe, expect, it } from "vitest";
import { COMPASS, MAIN_POINTS, turned, wayOf } from "./compass";

describe("the points of the compass", () => {
  it("are eight, named clockwise from north", () => {
    expect(COMPASS).toEqual(["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"]);
  });

  it("has four main points: north, east, south and west", () => {
    expect(MAIN_POINTS).toEqual(["north", "east", "south", "west"]);
  });
});

describe("a turn on the compass", () => {
  it("goes clockwise from north by way of east, a quarter turn at a time", () => {
    expect(turned("north", 1, true)).toBe("east");
    expect(turned("north", 2, true)).toBe("south");
    expect(turned("north", 3, true)).toBe("west");
  });

  it("goes anticlockwise from north by way of west", () => {
    expect(turned("north", 1, false)).toBe("west");
    expect(turned("north", 2, false)).toBe("south");
    expect(turned("north", 3, false)).toBe("east");
  });

  it("ends up facing the other way after a half turn, whichever way round", () => {
    const opposite = { north: "south", "north-east": "south-west", east: "west", "south-east": "north-west", south: "north", "south-west": "north-east", west: "east", "north-west": "south-east" } as const;
    for (const point of COMPASS) {
      expect(turned(point, 2, true), point).toBe(opposite[point]);
      expect(turned(point, 2, false), point).toBe(opposite[point]);
    }
  });

  it("starts from the points in between as well, and lands on one of them", () => {
    expect(turned("north-east", 1, true)).toBe("south-east");
    expect(turned("north-east", 1, false)).toBe("north-west");
    expect(turned("south-west", 3, false)).toBe("north-west");
    expect(turned("north-west", 3, true)).toBe("south-west");
  });

  it("is undone by the same turn the other way, and comes back round after four quarters", () => {
    for (const point of COMPASS) {
      for (const quarters of [1, 2, 3]) {
        expect(turned(turned(point, quarters, true), quarters, false), `${point} ${quarters}`).toBe(point);
        expect(turned(point, quarters, true), `${point} ${quarters}`).toBe(turned(point, 4 - quarters, false));
      }
      expect(turned(point, 4, true), point).toBe(point);
      expect(turned(point, 0, false), point).toBe(point);
    }
  });
});

describe("the way to a place", () => {
  it("is the nearest of the eight points", () => {
    COMPASS.forEach((point, i) => {
      const turn = (i / 8) * Math.PI * 2;
      for (const off of [-0.38, 0, 0.38]) expect(wayOf(7 * Math.sin(turn + off), -7 * Math.cos(turn + off))).toBe(point);
    });
    // North is the way z falls, and east the way x rises.
    expect(wayOf(0, -1)).toBe("north");
    expect(wayOf(1, 0)).toBe("east");
  });
});

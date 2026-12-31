/** Smooth lines through points, and how far and which way a point lies from them. */
import { describe, expect, it } from "vitest";
import { pathsDistance, pathsOffset, waysTo } from "./curves";

describe("the way from the nearest path", () => {
  const PATHS = [
    [{ x: 0, z: 0 }, { x: 10, z: 0 }],
    [{ x: 10, z: 0 }, { x: 10, z: 8 }],
  ];

  it("is as long as the distance, and leads from the path to the point", () => {
    const out = { x: 0, z: 0 };
    for (const [x, z] of [[3, 2], [-1.5, 1], [12, 11], [9, 4], [5, 0]]) {
      pathsOffset(PATHS, x, z, out);
      expect(Math.hypot(out.x, out.z)).toBeCloseTo(pathsDistance(PATHS, x, z), 9);
      expect(pathsDistance(PATHS, x - out.x, z - out.z)).toBeCloseTo(0, 9);
    }
  });
});

describe("how much further off the next path is", () => {
  const paths = [
    [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 8 }],
    [{ x: 0, z: 0 }, { x: 0, z: 9 }],
  ];
  const out = { x: 0, z: 0 };

  it("is told for another path only, not for the next stretch of the same", () => {
    expect(pathsOffset(paths, 2, 5, out)).toBeCloseTo(3, 9);
    expect(out).toEqual({ x: 2, z: 0 });
    expect(pathsOffset(paths, 9, 1, out)).toBeCloseTo(8, 9);
  });

  it("is the same whichever path is asked about first, and without end where there is only one", () => {
    expect(pathsOffset([...paths].reverse(), 2, 5, out)).toBeCloseTo(3, 9);
    expect(pathsOffset([paths[1]], 2, 5, out)).toBe(Infinity);
  });

  it("is told as well where a path names the same spot twice", () => {
    expect(pathsOffset([[{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 9 }], paths[0]], -2, -1, out)).toBeCloseTo(0, 9);
    expect(out).toEqual({ x: -2, z: -1 });
    expect(pathsOffset([[{ x: 3, z: 3 }, { x: 3, z: 3 }]], 3, 5, out)).toBe(Infinity);
    expect(out).toEqual({ x: 0, z: 2 });
  });
});

describe("little ways to whoever stands beside a path", () => {
  const paths = [[{ x: 0, z: 0 }, { x: 10, z: 0 }]];

  it("lead from the nearest spot of the path to their feet", () => {
    const [[from, to]] = waysTo(paths, [{ x: 4, z: 5 }]);
    expect(from).toEqual({ x: 4, z: 0 });
    expect(to.x).toBeCloseTo(4);
    expect(to.z).toBeCloseTo(4.1);
  });

  it("are left out where they stand on the path, and where they are far from any", () => {
    expect(waysTo(paths, [{ x: 4, z: 1 }, { x: 4, z: 9 }])).toEqual([]);
  });
});

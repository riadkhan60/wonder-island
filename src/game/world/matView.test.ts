import { describe, expect, it } from "vitest";
import { MAT_RADIUS } from "@/game/logic/minigames";
import { STAGE_PITCH } from "@/game/logic/stageShot";
import { SUN } from "./light";
import { coversMat } from "./matView";

const mat = { x: 10, z: -20 };
/** A tree of an ordinary size: its crown reaches 2 from the trunk and its top is 4 above the ground. */
const tree = (east: number, south: number, reach = 2, height = 4) => ({ x: mat.x + east, z: mat.z + south, reach, height });

describe("what would cover a play mat", () => {
  it("counts a tree on the mat, and one whose crown hangs over its rim", () => {
    expect(coversMat(mat, tree(0, 0))).toBe(true);
    expect(coversMat(mat, tree(-(MAT_RADIUS + 1.9), 0))).toBe(true);
    expect(coversMat(mat, tree(-(MAT_RADIUS + 2.1), 0))).toBe(false);
  });

  it("lets trees stand behind the mat: the camera looks from the south, and sees them above it", () => {
    expect(coversMat(mat, tree(0, -(MAT_RADIUS + 2.1)))).toBe(false);
    expect(coversMat(mat, tree(-3, -(MAT_RADIUS + 3)))).toBe(false);
  });

  it("counts a tree in front of the mat for as long as its top shows over the mat's front edge", () => {
    // The flatter the camera looks, the further back the top of a tree appears.
    const flattest = Math.min(STAGE_PITCH.wide, STAGE_PITCH.upright);
    const topAppears = 4 / Math.tan(flattest);
    const lastCovering = MAT_RADIUS + 2 + topAppears;
    expect(topAppears).toBeGreaterThan(3);
    expect(coversMat(mat, tree(0, lastCovering - 0.1))).toBe(true);
    // Straight in front, its shadow falls beside the mat: only the camera's view counts here.
    expect(coversMat(mat, tree(0, lastCovering + 0.1))).toBe(false);
  });

  it("counts a taller tree from further away than a short one", () => {
    expect(coversMat(mat, tree(0, 10.5, 1, 3))).toBe(false);
    expect(coversMat(mat, tree(0, 10.5, 1, 7))).toBe(true);
  });

  it("counts a tree on the sunny side whose shadow reaches the mat, though the camera sees past it", () => {
    // The sun stands in the south-east, so shadows fall towards the north-west.
    expect(SUN.x).toBeGreaterThan(0);
    expect(SUN.z).toBeGreaterThan(0);
    expect(coversMat(mat, tree(8, 4))).toBe(true);
    // The same tree on the shady side throws its shadow away from the mat.
    expect(coversMat(mat, tree(-8, 4))).toBe(false);
  });

  it("counts a longer shadow from further away", () => {
    expect(coversMat(mat, tree(9, 3, 1, 3))).toBe(false);
    expect(coversMat(mat, tree(9, 3, 1, 7))).toBe(true);
  });
});

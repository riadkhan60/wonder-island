import { describe, expect, it } from "vitest";
import { RINGS } from "@/game/world/reef/layout";
import { newHoopSwim, throughHoop } from "./hoops";

/** Swims from one place to the next in small steps, and says which hoops he came through. */
function swims(places: readonly (readonly [number, number, number])[], swim = newHoopSwim()) {
  const heard: number[] = [];
  for (let i = 1; i < places.length; i++) {
    const [from, to] = [places[i - 1], places[i]];
    for (let k = 0; k <= 40; k++) {
      const at = [0, 1, 2].map((j) => from[j] + ((to[j] - from[j]) * k) / 40);
      const hoop = throughHoop(swim, RINGS, at[0], at[1], at[2]);
      if (hoop >= 0) heard.push(hoop);
    }
  }
  return { heard, swim };
}
const middle = (i: number, dz = 0) => [RINGS[i].x, RINGS[i].y, RINGS[i].z + dz] as const;

describe("the hoops over the trail", () => {
  it("tell when Milo swims through them, one after another, and that he did all of them in one go", () => {
    const { heard, swim } = swims([middle(0, 2), middle(0), middle(1), middle(2), middle(2, -2)]);
    expect(heard).toEqual([0, 1, 2]);
    expect(swim.row).toBe(RINGS.length);
  });

  it("answer every time and from the other side too, but that is not all of them in one go", () => {
    const { heard, swim } = swims([middle(2, -2), middle(2), middle(1), middle(0), middle(0, 2), middle(0, -1)]);
    expect(heard).toEqual([2, 1, 0, 0]);
    expect(swim.row).toBe(1);
  });

  it("say nothing when he swims past them, under them, or is set down on the other side", () => {
    const { x, y, z, radius } = RINGS[1];
    expect(swims([[x + radius + 0.1, y, z + 1], [x + radius + 0.1, y, z - 1]]).heard).toEqual([]);
    expect(swims([[x, y - radius - 0.1, z + 1], [x, y - radius - 0.1, z - 1]]).heard).toEqual([]);
    const swim = newHoopSwim();
    throughHoop(swim, RINGS, x, y, z + 2);
    expect(throughHoop(swim, RINGS, x, y, z - 2)).toBe(-1);
  });
});

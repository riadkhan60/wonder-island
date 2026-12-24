import { expect, it } from "vitest";
import { SPIRAL_HEDGE } from "@/game/world/airfield/layout";
import { SPIRAL } from "@/game/world/airfield/sites";
import { apart } from "@/test/colours";
import { facesOf, holes, lookingDownOn, ready, triangles } from "@/test/models";
import { GROUND, HEDGE } from "./palette";
import { buildPaving } from "./paving";
import { buildSpiral } from "./spiral";

const [first, last] = [SPIRAL_HEDGE[0], SPIRAL_HEDGE[SPIRAL_HEDGE.length - 1]];
/** Which way the hedge goes at one of its posts. */
function wayAt(i: number): [number, number] {
  const [a, b] = [SPIRAL_HEDGE[Math.max(0, i - 1)], SPIRAL_HEDGE[Math.min(SPIRAL_HEDGE.length - 1, i + 1)]];
  const long = Math.hypot(b.x - a.x, b.z - a.z);
  return [(b.x - a.x) / long, (b.z - a.z) / long];
}

it("clips one long hedge along the spiral, as wide and as high as the map has it, with a ball at either end", () => {
  const hedge = buildSpiral();
  ready(hedge);
  // It is there to be seen whole from the air, so it is all one piece.
  expect(triangles(hedge)).toBeLessThan(800);
  expect(holes(hedge, 500)).toEqual([]);
  const down = lookingDownOn(facesOf(hedge));
  SPIRAL_HEDGE.forEach((post, i) => {
    const [dx, dz] = wayAt(i);
    // The balls at its ends are wider than the hedge.
    const end = Math.min(Math.hypot(post.x - first.x, post.z - first.z), Math.hypot(post.x - last.x, post.z - last.z));
    for (const side of [-0.7, -0.3, 0, 0.3, 0.7]) {
      const face = down(post.x - dz * side * post.radius, post.z + dx * side * post.radius);
      expect(face, `${i} ${side}`).not.toBeNull();
      if (end > 0.6) for (const corner of face!.corners) expect(corner.y).toBeLessThan(post.y + post.height + 0.02);
      if (Math.abs(side) < 0.5) for (const corner of face!.corners) expect(corner.y).toBeGreaterThan(post.y + post.height - 0.03);
    }
    if (end > 0.6) for (const side of [-1.35, 1.35]) expect(down(post.x - dz * side * post.radius, post.z + dx * side * post.radius), `${i} ${side}`).toBeNull();
  });
  for (const post of [first, last]) expect(Math.max(...down(post.x + 0.03, post.z + 0.02)!.corners.map((p) => p.y))).toBeGreaterThan(post.y + 1.35);
});

it("lies on a round bed of pale gravel, so that it shows from high up", () => {
  const paving = lookingDownOn(facesOf(buildPaving()));
  const painted = (x: number, z: number) => {
    const face = paving(x, z);
    return face ? `#${face.colour.getHexString()}` : null;
  };
  for (let i = 0; i < 60; i++) {
    const [dx, dz] = [Math.sin(i * 0.7), Math.cos(i * 0.7)];
    expect(painted(SPIRAL.x + dx * (i / 60) * 7.4, SPIRAL.z + dz * (i / 60) * 7.4)).toBe(GROUND.gravel);
    expect(painted(SPIRAL.x + dx * 8, SPIRAL.z + dz * 8)).not.toBe(GROUND.gravel);
  }
  for (const leaf of [HEDGE.leaf, HEDGE.deep]) expect(apart(leaf, GROUND.gravel)).toBeGreaterThan(0.25);
  for (const grass of [GROUND.grass, GROUND.grassDeep]) expect(apart(grass, GROUND.gravel)).toBeGreaterThan(0.12);
});

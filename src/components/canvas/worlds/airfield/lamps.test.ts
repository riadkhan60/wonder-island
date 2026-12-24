import { expect, it } from "vitest";
import { APRON, RUNWAY } from "@/game/world/airfield/sites";
import { pathDistance } from "@/game/world/airfield/terrain";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, facesOf, paintedIn, reach, ready, triangles } from "@/test/models";
import { buildLamp, RUNWAY_LAMPS } from "./lamps";
import { GROUND, PAINT } from "./palette";

it("lines both long edges of the runway with lamps, and leaves the ways onto it open", () => {
  const sides = [-1, 1].map((side) => RUNWAY_LAMPS.filter((lamp) => Math.sign(lamp.z - RUNWAY.z) === side).sort((a, b) => a.x - b.x));
  for (const lamp of RUNWAY_LAMPS) {
    // Just beside the paving, never on it.
    const beside = Math.abs(lamp.z - RUNWAY.z) - RUNWAY.halfWidth;
    expect(beside).toBeGreaterThan(0.3);
    expect(beside).toBeLessThan(0.8);
    expect(Math.abs(lamp.x)).toBeLessThan(RUNWAY.halfLength);
    expect(pathDistance(lamp.x, lamp.z)).toBeGreaterThan(1.6);
    expect(Math.abs(lamp.x - APRON.x) < APRON.halfLength + 0.6 && lamp.z > APRON.z - APRON.halfWidth - 1.5).toBe(false);
  }
  // From one end to the other, as evenly as steps.
  for (const side of sides) {
    expect(side[0].x).toBeLessThan(-RUNWAY.halfLength + 6);
    expect(side[side.length - 1].x).toBeGreaterThan(RUNWAY.halfLength - 6);
    const gaps = side.slice(1).map((lamp, i) => lamp.x - side[i].x);
    const step = Math.min(...gaps);
    expect(step).toBeGreaterThan(5.5);
    expect(step).toBeLessThan(9);
    for (const gap of gaps) expect(Math.abs(gap / step - Math.round(gap / step))).toBeLessThan(1e-6);
  }
  expect(sides[0].length).toBeGreaterThan(12);
  expect(sides[1].length).toBeGreaterThan(6);
});

it("makes each lamp a small warm light on a dark foot, low enough to roll over", () => {
  const lamp = buildLamp();
  ready(lamp);
  expect(triangles(lamp)).toBeLessThan(70);
  const { min, max } = bounds(corners(lamp));
  expect(max.y).toBeLessThan(0.26);
  expect(min.y).toBeLessThan(0);
  expect(reach(corners(lamp))).toBeLessThan(0.22);
  const light = paintedIn(lamp, PAINT.lamp);
  expect(bounds(light).max.y).toBeCloseTo(max.y, 5);
  expect(lightness(PAINT.lamp)).toBeGreaterThan(0.9);
  for (const grass of GROUND.mown) expect(apart(PAINT.lamp, grass)).toBeGreaterThan(0.1);
  expect(facesOf(lamp).some((face) => face.is(PAINT.navy))).toBe(true);
});

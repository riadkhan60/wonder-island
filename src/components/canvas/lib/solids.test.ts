import { describe, expect, it } from "vitest";
import { bedded, beside, block, drum, FOOT, rooted } from "./solids";

const top = (solid: { y: number; half: number }) => solid.y + solid.half;
const bottom = (solid: { y: number; half: number }) => solid.y - solid.half;

describe("the plain shapes that stop Milo", () => {
  it("stands a drum from a little under its place up to its height over it", () => {
    const post = drum("post", { x: 1, y: 2, z: 3 }, 0.5, 4);
    expect(post).toMatchObject({ shape: "drum", of: "post", x: 1, z: 3, radius: 0.5 });
    expect(bottom(post)).toBeCloseTo(2 - FOOT, 9);
    expect(top(post)).toBeCloseTo(6, 9);
    // Deeper where it is asked to go deeper, for a slope under it.
    expect(bottom(drum("post", { x: 1, y: 2, z: 3 }, 0.5, 4, 1.2))).toBeCloseTo(0.8, 9);
    expect(FOOT).toBeGreaterThanOrEqual(0.2);
  });

  it("finds a point across a place and out the way it looks", () => {
    // A place that looks along +x: out is along +x, and across is along its own +x, to its left as it looks out: here, along -z.
    const place = { x: 10, y: 1, z: 0, yaw: Math.PI / 2 };
    const ahead = beside(place, 0, 2);
    expect(ahead.x).toBeCloseTo(12, 9);
    expect(ahead.z).toBeCloseTo(0, 9);
    expect(ahead.y).toBe(1);
    const across = beside(place, 1, 0);
    expect(across.x).toBeCloseTo(10, 9);
    expect(across.z).toBeCloseTo(-1, 9);
  });

  it("stands a block on its place's ground, turned the way the place looks", () => {
    const place = { x: 10, y: 1, z: 0, yaw: Math.PI / 2 };
    const wall = block("wall", place, 0, 3, 2, 0.5, 2.5);
    expect(wall).toMatchObject({ shape: "block", of: "wall", halfWide: 2, halfDeep: 0.5, yaw: Math.PI / 2 });
    expect(wall.x).toBeCloseTo(13, 9);
    expect(wall.z).toBeCloseTo(0, 9);
    expect(bottom(wall)).toBeCloseTo(1 - FOOT, 9);
    expect(top(wall)).toBeCloseTo(3.5, 9);
  });

  it("roots a post on a slope below the lowest ground anywhere round its edge", () => {
    // Ground that falls away to the west, a metre for every metre.
    const post = rooted("tree", { x: 0, y: 0, z: 0 }, 0.5, 3, (x) => x);
    expect(bottom(post)).toBeCloseTo(-0.5 - FOOT, 6);
    expect(top(post)).toBeCloseTo(3, 6);
    expect(post.radius).toBe(0.5);
  });

  it("beds a block on a slope below the lowest ground under its corners and the middles of its sides, turned the way its place looks", () => {
    // Ground that falls away to the west, a metre for every metre, and a block 4 m long and 1 m deep, its top 0.6 m over its place.
    const place = { x: 0, y: 0, z: 0, yaw: Math.PI / 2 };
    const slab = bedded("pallet", place, 2, 0.5, 0.6, (x) => x);
    expect(slab).toMatchObject({ shape: "block", of: "pallet", x: 0, z: 0, halfWide: 2, halfDeep: 0.5, yaw: Math.PI / 2 });
    // Looking east, its length lies north to south, and its west side is half its depth out: 0.5 m lower.
    expect(bottom(slab)).toBeCloseTo(-0.5 - FOOT, 6);
    expect(top(slab)).toBeCloseTo(0.6, 6);
    // Looking south, its length lies east to west, and its west end is 2 m out: 2 m lower.
    const across = bedded("pallet", { ...place, yaw: 0 }, 2, 0.5, 0.6, (x) => x);
    expect(bottom(across)).toBeCloseTo(-2 - FOOT, 6);
    expect(top(across)).toBeCloseTo(0.6, 6);
    // On level ground it goes down just as far as anything else.
    expect(bottom(bedded("pallet", place, 2, 0.5, 0.6, () => 0))).toBeCloseTo(-FOOT, 9);
  });
});

import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { slopeDegrees } from "@/game/world/heights";
import { fieldCoast, fieldHeight } from "./fieldGround";
import { FIELD, FIELD_START, FIELD_TREES, FIELD_WORLD, OBSTACLES } from "./fieldPlaces";

const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const TURN = Math.PI * 2;

/** Points all over the part of the field where everybody may go, one every so many metres. */
function overTheField(every: number): { x: number; z: number }[] {
  const points = [];
  for (let x = -FIELD.roam; x <= FIELD.roam; x += every) for (let z = -FIELD.roam; z <= FIELD.roam; z += every) if (Math.hypot(x, z) <= FIELD.roam) points.push({ x, z });
  return points;
}

describe("the ground of Friendship Field", () => {
  it("is a very wide plain: so far from the middle everybody may run", () => {
    expect(FIELD.roam).toBeGreaterThanOrEqual(80);
    expect(FIELD.flowers).toBeLessThanOrEqual(FIELD.roam);
  });

  it("is dry and nearly level wherever everybody may go", () => {
    for (const { x, z } of overTheField(3)) {
      expect(fieldHeight(x, z), `${x}, ${z}`).toBeGreaterThan(0.6);
      expect(slopeDegrees(fieldHeight, x, z, 0.5), `${x}, ${z}`).toBeLessThan(10);
    }
  });

  it("rolls a little: it is no table", () => {
    const heights = overTheField(3).map(({ x, z }) => fieldHeight(x, z));
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.8);
  });

  it("has the sea all round it, which Milo can paddle into but not leave by", () => {
    for (let a = 0; a < TURN; a += 0.05) {
      const [sin, cos] = [Math.sin(a), Math.cos(a)];
      const coast = fieldCoast(a);
      expect(coast).toBeGreaterThan(FIELD.roam + 4);
      expect(fieldHeight(cos * (coast + 1), sin * (coast + 1))).toBeLessThan(0);
      expect(fieldHeight(cos * (coast + 6), sin * (coast + 6))).toBeLessThan(FIELD_WORLD.config.deepWaterLimit);
      expect(coast + 8).toBeLessThan(FIELD_WORLD.config.size / 2);
    }
  });

  it("is walked on where it is seen: between the corners of its grid it lies no further off than a blade of grass", () => {
    for (const { x, z } of overTheField(2.7)) expect(Math.abs(FIELD_WORLD.groundHeight(x, z) - fieldHeight(x, z)), `${x}, ${z}`).toBeLessThan(0.03);
  });
});

describe("Friendship Field", () => {
  it("is a place of the last chapter: the save goes on saying Skylark Airfield", () => {
    expect(FIELD_WORLD.id).toBe("airfield");
    expect(FIELD_WORLD.name).toBe("Friendship Field");
  });

  it("has nothing on it that would call Milo away from everybody", () => {
    const { stars, npcs, mission, hunt, job, chimes, bridges, steps, bouncers, clouds, fans, laidGround } = FIELD_WORLD;
    expect([stars, npcs, mission.littleOnes, job.spots, chimes, bridges, steps, bouncers]).toEqual(Array(8).fill([]));
    expect([hunt, clouds, fans, laidGround]).toEqual([undefined, undefined, undefined, undefined]);
  });

  it("begins in the middle, with room for everybody round Milo", () => {
    expect(flat(FIELD_START, { x: 0, z: 0 })).toBeLessThan(6);
    expect(FIELD_START.y).toBeCloseTo(fieldHeight(FIELD_START.x, FIELD_START.z), 5);
    expect(FIELD_WORLD.spawn).toMatchObject({ x: FIELD_START.x, z: FIELD_START.z, yaw: FIELD_START.yaw });
    for (const { x, z, radius } of OBSTACLES) expect(flat(FIELD_START, { x, z }) - radius).toBeGreaterThan(14.5);
  });

  it("has only the balloon and its signpost standing on it, both in the picture as he comes", () => {
    expect(OBSTACLES).toHaveLength(2);
    for (const thing of [FIELD_WORLD.balloon, FIELD_WORLD.signpost]) {
      expect(OBSTACLES.some((one) => flat(one, thing) < 0.01)).toBe(true);
      expect(thing.y).toBeCloseTo(fieldHeight(thing.x, thing.z), 5);
      // Ahead of him, and not further to the side than the edge of an upright phone.
      const [dx, dz] = [thing.x - FIELD_START.x, thing.z - FIELD_START.z];
      const ahead = dx * Math.sin(FIELD_START.yaw) + dz * Math.cos(FIELD_START.yaw);
      expect(ahead).toBeGreaterThan(12);
      expect(flat(thing, FIELD_START)).toBeLessThan(30);
    }
    expect(flat(FIELD_WORLD.balloon, FIELD_WORLD.signpost)).toBeGreaterThan(3);
    expect(flat(FIELD_WORLD.balloon, FIELD_WORLD.signpost)).toBeLessThan(6);
  });

  it("has trees only at the rim, where nobody of the crowd goes, on dry ground and with room for the sea to be seen between them", () => {
    expect(FIELD_TREES.length).toBeGreaterThanOrEqual(24);
    for (const tree of FIELD_TREES) {
      expect(Math.hypot(tree.x, tree.z) - tree.radius, "off the field").toBeGreaterThan(FIELD.roam);
      expect(fieldHeight(tree.x, tree.z), "dry").toBeGreaterThan(0.75);
    }
    const ways = FIELD_TREES.map(({ x, z }) => Math.atan2(z, x)).sort((a, b) => a - b);
    const gaps = ways.map((way, i) => (i + 1 < ways.length ? ways[i + 1] : ways[0] + TURN) - way);
    expect(gaps.filter((gap) => gap * FIELD.roam > 14).length, "wide gaps").toBeGreaterThanOrEqual(6);
    expect(Math.max(...gaps) * FIELD.roam, "no side of it is bare").toBeLessThan(60);
  });

  it("lets Milo past the trees: no two of them stand so near that he could not get between them, nor so that they grow into each other", () => {
    FIELD_TREES.forEach((a, i) => {
      for (const b of FIELD_TREES.slice(i + 1)) expect(flat(a, b) - a.radius - b.radius).toBeGreaterThan(2 * PLAYER.radius + 0.6);
    });
  });
});

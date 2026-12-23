import { describe, expect, it } from "vitest";
import { poseAt } from "../track";
import { WORLD } from "./config";
import { BROOK, BROOKS, COURSE_HALF, FORD, HILL, LEVEL_DISCS, MOAT, PATHS, SPAWN } from "./sites";
import { BASE_HEIGHT, COURSE, brookDistance, coastRadius, courseDistance, moatDistance, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** Every step or so along the middle of the course. */
const alongCourse = (step: number) => Array.from({ length: Math.floor(COURSE.length / step) }, (_, i) => poseAt(COURSE, i * step));

describe("the land of Storybook Castle", () => {
  it("is level round everything that stands, every friend, the start and the balloon", () => {
    for (const disc of LEVEL_DISCS) {
      for (let a = 0; a < 8; a++) {
        const x = disc.x + Math.cos((a * Math.PI) / 4) * Math.min(disc.inner, 3.4);
        const z = disc.z + Math.sin((a * Math.PI) / 4) * Math.min(disc.inner, 3.4);
        expect(Math.abs(terrainHeight(x, z) - BASE_HEIGHT), `${disc.x},${disc.z}`).toBeLessThan(0.12);
      }
    }
    expect(terrainHeight(SPAWN.x, SPAWN.z)).toBeCloseTo(BASE_HEIGHT, 3);
  });

  it("stands the castle on level ground of its own inside the moat", () => {
    for (let x = -23; x <= 23; x += 1) {
      for (let z = -29; z <= 13; z += 1) {
        if (moatDistance(x, z) > 3.3) expect(terrainHeight(x, z), `${x},${z}`).toBeCloseTo(BASE_HEIGHT, 5);
      }
    }
  });

  it("fills the moat with water too deep to wade all the way round, but for the ford", () => {
    // Round the middle of the water: half way between the outer bank and the inner one.
    const middleX = (MOAT.outer.halfX + MOAT.inner.halfX) / 2;
    const middleZ = (MOAT.outer.halfZ + MOAT.inner.halfZ) / 2;
    let deep = 0;
    for (let z = MOAT.z - middleZ + 14; z <= MOAT.z + middleZ - 14; z += 0.5) {
      expect(terrainHeight(middleX, z), `east, ${z}`).toBeLessThan(-1.5);
      if (Math.abs(z - FORD.z) > FORD.half + FORD.ease) {
        expect(terrainHeight(-middleX, z), `west, ${z}`).toBeLessThan(-1.5);
        deep++;
      }
    }
    for (let x = -22; x <= 22; x += 0.5) {
      expect(terrainHeight(x, MOAT.z + middleZ), `south, ${x}`).toBeLessThan(-1.5);
      expect(terrainHeight(x, MOAT.z - middleZ), `north, ${x}`).toBeLessThan(-1.5);
    }
    expect(deep).toBeGreaterThan(20);
  });

  it("lets Milo and the pony wade over the ford, from bank to bank", () => {
    let wet = 0;
    for (let x = -41; x <= -22; x += 0.25) {
      for (const z of [FORD.z - FORD.half, FORD.z, FORD.z + FORD.half]) {
        const height = terrainHeight(x, z);
        expect(height, `${x},${z}`).toBeGreaterThan(WORLD.deepWaterLimit + 0.05);
        if (height < -0.3) wet++;
      }
    }
    // It is a ford, with water in it, and not a causeway.
    expect(wet).toBeGreaterThan(40);
  });

  it("slopes gently down to the water on both banks, never a wall", () => {
    let wet = 0;
    for (let x = -46; x <= 46; x += 0.7) {
      for (let z = -52; z <= 36; z += 0.7) {
        const height = terrainHeight(x, z);
        if (height > 0.3) expect(terrainSlopeDegrees(x, z), `${x},${z}`).toBeLessThan(39);
        else if (height > WORLD.deepWaterLimit - 0.2) {
          wet++;
          // He can climb a slope of 52 degrees.
          expect(terrainSlopeDegrees(x, z), `${x},${z}`).toBeLessThan(45);
        }
      }
    }
    expect(wet).toBeGreaterThan(300);
  });

  it("lays the course of the Gallop right round the castle: long, dry, gentle, and clear of the moat's bank", () => {
    expect(COURSE.closed).toBe(true);
    expect(COURSE.length).toBeGreaterThan(400);
    expect(COURSE.length).toBeLessThan(450);
    // The line is on the straight before the great bridge, and she sets off eastwards.
    const start = poseAt(COURSE, 0);
    expect(Math.abs(start.x)).toBeLessThan(8);
    expect(start.dirX).toBeCloseTo(1, 3);
    for (const { x, z, dirX, dirZ } of alongCourse(2)) {
      for (const across of [-COURSE_HALF, 0, COURSE_HALF]) {
        const px = x - dirZ * across;
        const pz = z + dirX * across;
        expect(terrainHeight(px, pz), `${px},${pz}`).toBeGreaterThan(brookDistance(px, pz) < BROOK.half + BROOK.ease ? 0.6 : 1);
        if (brookDistance(px, pz) > BROOK.half + BROOK.ease) expect(terrainSlopeDegrees(px, pz), `${px},${pz}`).toBeLessThan(9);
      }
      expect(moatDistance(x, z), `${x},${z}`).toBeGreaterThan(COURSE_HALF + 3.2);
      expect(courseDistance(x, z)).toBeLessThan(0.05);
    }
    expect(courseDistance(0, 0)).toBeGreaterThan(40);
  });

  it("goes round the castle once, with it always on the left", () => {
    let turned = 0;
    let last: number | null = null;
    for (const { x, z } of alongCourse(1)) {
      const angle = Math.atan2(z - MOAT.z, x - MOAT.x);
      if (last !== null) {
        let step = angle - last;
        if (step > Math.PI) step -= 2 * Math.PI;
        if (step < -Math.PI) step += 2 * Math.PI;
        turned += step;
      }
      last = angle;
    }
    // North is -z, so going from the south to the east, and on to the north, turns from +z towards -z.
    expect(turned).toBeLessThan(-2 * Math.PI * 0.97);
    expect(turned).toBeGreaterThan(-2 * Math.PI * 1.03);
  });

  it("runs two brooks over the course and down to the sea, shallow enough to step through", () => {
    expect(BROOKS).toHaveLength(2);
    for (const brook of BROOKS) {
      const [first, last] = [brook.points[0], brook.points[brook.points.length - 1]];
      expect(terrainHeight(first.x, first.z), brook.id).toBeGreaterThan(1);
      expect(terrainHeight(last.x, last.z), brook.id).toBeLessThan(0);
      let crossed = 0;
      for (let i = 0; i + 1 < brook.points.length; i++) {
        const [a, b] = [brook.points[i], brook.points[i + 1]];
        for (let t = 0; t < 1; t += 0.02) {
          const x = a.x + (b.x - a.x) * t;
          const z = a.z + (b.z - a.z) * t;
          expect(brookDistance(x, z)).toBeLessThan(0.01);
          if (courseDistance(x, z) < 0.6) crossed++;
          if (Math.hypot(x, z) > 78) continue;
          // Its bed lies lower than the grass beside it, but never much.
          const beside = 5;
          const [ux, uz] = [(b.z - a.z) / Math.hypot(b.x - a.x, b.z - a.z), -(b.x - a.x) / Math.hypot(b.x - a.x, b.z - a.z)];
          const bank = (terrainHeight(x + ux * beside, z + uz * beside) + terrainHeight(x - ux * beside, z - uz * beside)) / 2;
          expect(bank - terrainHeight(x, z), `${x},${z}`).toBeGreaterThan(0.1);
          expect(bank - terrainHeight(x, z), `${x},${z}`).toBeLessThan(0.7);
        }
      }
      expect(crossed, brook.id).toBeGreaterThan(0);
    }
  });

  it("raises Orchard Hill in the north, higher than anything else and gentle on every side", () => {
    expect(terrainHeight(HILL.x, HILL.z)).toBeGreaterThan(4.6);
    for (let a = 0; a < 360; a += 15) {
      for (let r = 0; r < HILL.radius; r += 1) {
        const angle = (a * Math.PI) / 180;
        expect(terrainSlopeDegrees(HILL.x + Math.cos(angle) * r, HILL.z + Math.sin(angle) * r)).toBeLessThan(32);
      }
    }
  });

  it("keeps every path dry and gentle from end to end", () => {
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        for (let t = 0; t <= 1; t += 0.05) {
          const x = path[i].x + (path[i + 1].x - path[i].x) * t;
          const z = path[i].z + (path[i + 1].z - path[i].z) * t;
          expect(terrainHeight(x, z), `${x},${z}`).toBeGreaterThan(0.9);
          expect(terrainSlopeDegrees(x, z), `${x},${z}`).toBeLessThan(28);
          expect(pathDistance(x, z)).toBeCloseTo(0, 5);
        }
      }
    }
  });

  it("is an island, with dry land between the moat and the sea on every side", () => {
    for (let a = 0; a < 360; a += 3) {
      const angle = (a * Math.PI) / 180;
      let highest = -Infinity;
      for (let r = 50; r < coastRadius(angle); r += 1) highest = Math.max(highest, terrainHeight(Math.cos(angle) * r, Math.sin(angle) * r));
      expect(highest, `${a}`).toBeGreaterThan(1.2);
      const out = coastRadius(angle) + 6;
      expect(terrainHeight(Math.cos(angle) * out, Math.sin(angle) * out), `${a}`).toBeLessThan(WORLD.deepWaterLimit);
    }
  });

  it("knows how far a point is from the moat's water, less than nothing in it", () => {
    expect(moatDistance(0, MOAT.z)).toBeCloseTo(MOAT.inner.halfZ, 5);
    expect(moatDistance(31.5, MOAT.z)).toBeCloseTo(-4.5, 5);
    expect(moatDistance(40, MOAT.z)).toBeCloseTo(4, 5);
    expect(moatDistance(0, 30)).toBeCloseTo(4, 5);
  });
});

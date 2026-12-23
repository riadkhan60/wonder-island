import { describe, expect, it } from "vitest";
import { bendAt, nearestOnTrack, poseAt } from "../track";
import { WORLD } from "./config";
import { COURSES } from "./courses";
import { HANGAR, HANGARS, LAGOON, LIGHTHOUSE_SITE, NEST_TREE_SITE, RUNWAY, TENTS, TOWER_SITE, WINDMILL_SITE } from "./sites";
import { terrainHeight } from "./terrain";

/** How fast she flies along level, and how fast she turns: what the bends have to leave room for. */
const EASY_BEND = 18;

describe("the courses of the Ring Race", () => {
  it("are three loops, each begun heading east on a long straight", () => {
    expect(COURSES).toHaveLength(3);
    for (const course of COURSES) {
      expect(course.closed).toBe(true);
      expect(course.length).toBeGreaterThan(330);
      expect(course.length).toBeLessThan(560);
      const start = poseAt(course, 0);
      expect(start.dirX).toBeGreaterThan(0.99);
      for (let s = -30; s <= 30; s += 2) expect(poseAt(course, s).dirX, `${s}`).toBeGreaterThan(0.99);
    }
  });

  it("have no bend a child could not fly round, and no climb or dive she could not follow", () => {
    COURSES.forEach((course, k) => {
      for (let s = 0; s < course.length; s += 1) {
        expect(Math.abs(bendAt(course, s, 4)), `${k} ${s}`).toBeLessThan(1 / EASY_BEND);
        const { climb } = poseAt(course, s);
        expect(climb, `${k} ${s}`).toBeLessThan(0.33);
        expect(climb, `${k} ${s}`).toBeGreaterThan(-0.36);
      }
    });
  });

  it("run well over the ground, the sea and everything that stands near them", () => {
    COURSES.forEach((course, k) => {
      for (let s = 0; s < course.length; s += 1) {
        const p = poseAt(course, s);
        expect(p.y - Math.max(0, terrainHeight(p.x, p.z)), `${k} ${s}`).toBeGreaterThan(3.3);
        expect(Math.hypot(p.x, p.z), `${k} ${s}`).toBeLessThan(WORLD.size / 2 + 6);
        // A tent is as high as a bunny and a half; the tall things have to be flown round.
        for (const tent of TENTS) if (Math.hypot(tent.x - p.x, tent.z - p.z) < 7) expect(p.y).toBeGreaterThan(terrainHeight(tent.x, tent.z) + 5);
        for (const tall of [LIGHTHOUSE_SITE, WINDMILL_SITE, TOWER_SITE, NEST_TREE_SITE]) {
          expect(Math.hypot(tall.x - p.x, tall.z - p.z), `${k} ${s}`).toBeGreaterThan(tall.radius + 9);
        }
      }
    });
  });

  it("go over the World Garden first, then up and down round the lighthouse and the windmill, then through both hangars", () => {
    const [north, south, hangars] = COURSES;
    let overGarden = 0;
    for (let s = 0; s < north.length; s += 1) {
      const p = poseAt(north, s);
      if (Math.abs(p.x - LAGOON.x) < LAGOON.halfLength && Math.abs(p.z - LAGOON.z) < LAGOON.halfWidth) overGarden++;
    }
    expect(overGarden).toBeGreaterThan(100);
    const spread = (course: (typeof COURSES)[number]) => Math.max(...course.ys) - Math.min(...course.ys);
    expect(spread(north)).toBeLessThan(4);
    expect(spread(south)).toBeGreaterThan(8);
    for (const course of [south, hangars]) {
      expect(nearestOnTrack(course, LIGHTHOUSE_SITE.x, LIGHTHOUSE_SITE.z)!.distance).toBeLessThan(20);
      // Both are on the right hand all the way round: she flies about them, not past them.
      expect(nearestOnTrack(course, LIGHTHOUSE_SITE.x, LIGHTHOUSE_SITE.z)!.side).toBeGreaterThan(0);
      expect(nearestOnTrack(course, WINDMILL_SITE.x, WINDMILL_SITE.z)!.side).toBeGreaterThan(0);
    }
    for (const hangar of HANGARS) {
      for (let x = hangar.x - HANGAR.halfLength - 2; x <= hangar.x + HANGAR.halfLength + 2; x += 0.5) {
        const near = nearestOnTrack(hangars, x, hangar.z)!;
        expect(near.distance, `${hangar.id} ${x}`).toBeLessThan(0.6);
        const over = poseAt(hangars, near.along).y - terrainHeight(x, hangar.z);
        expect(over, `${hangar.id} ${x}`).toBeGreaterThan(2.6);
        expect(over, `${hangar.id} ${x}`).toBeLessThan(HANGAR.radius - 4);
      }
      // The other two leave the hangars alone.
      for (const course of [north, south]) expect(nearestOnTrack(course, hangar.x, hangar.z)!.distance).toBeGreaterThan(HANGAR.radius + 8);
    }
  });

  it("start the first two over the middle of the runway and the last between the hangars", () => {
    for (const course of COURSES.slice(0, 2)) {
      const start = poseAt(course, 0);
      expect(start.z).toBeCloseTo(RUNWAY.z, 5);
      expect(Math.abs(start.x)).toBeLessThan(20);
    }
    const last = poseAt(COURSES[2], 0);
    expect(last.z).toBeCloseTo(HANGARS[0].z, 5);
    expect(last.x).toBeGreaterThan(HANGARS[0].x + HANGAR.halfLength + 6);
    expect(last.x).toBeLessThan(HANGARS[1].x - HANGAR.halfLength - 6);
  });
});

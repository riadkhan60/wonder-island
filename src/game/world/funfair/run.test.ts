import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { bendAt, nearestOnTrack, poseAt } from "../track";
import { RUN_REACH, RUN_TRACK, SHORT_TRACK, nearestOnRun, nearestOnWay, onRun, runFloor, runHalf, trackOf, type RunWay } from "./run";
import { terrainHeight } from "./terrain";

/** The ground so far along one of the two ways and so far to the right of its middle. */
function ground(way: RunWay, along: number, side: number): number {
  const p = poseAt(trackOf(way), along);
  return terrainHeight(p.x - p.dirZ * side, p.z + p.dirX * side);
}

/** Where the short way leaves the run, and where it joins it again, along the run. */
const ends = [0, SHORT_TRACK.length].map((along) => {
  const p = poseAt(SHORT_TRACK, along);
  return nearestOnTrack(RUN_TRACK, p.x, p.z)!;
});
const [leaves, joins] = ends;

describe("where the marble run goes", () => {
  it("starts south of the lake, heading west, and goes once round the fair", () => {
    const start = poseAt(RUN_TRACK, 0);
    expect(start.dirX).toBeCloseTo(-1, 2);
    expect(Math.hypot(start.x + 15, start.z - 56)).toBeLessThan(1);
    expect(RUN_TRACK.length).toBeGreaterThan(420);
    expect(RUN_TRACK.length).toBeLessThan(440);
    // Clockwise for a bird over it: west, north, east and home again.
    const quarters = [0.2, 0.45, 0.7].map((share) => poseAt(RUN_TRACK, RUN_TRACK.length * share));
    expect(quarters[0].x).toBeLessThan(-40);
    expect(quarters[1].z).toBeLessThan(-40);
    expect(quarters[2].x).toBeGreaterThan(40);
  });

  it("forks in the east: the short way leaves the run and joins it again, and is the shorter by a good bit", () => {
    for (const end of ends) expect(end.distance).toBeLessThan(0.7);
    expect(joins.along - leaves.along - SHORT_TRACK.length).toBeGreaterThan(10);
    expect(poseAt(RUN_TRACK, (leaves.along + joins.along) / 2).x - poseAt(SHORT_TRACK, SHORT_TRACK.length / 2).x).toBeGreaterThan(18);
  });
});

describe("the channel in the ground", () => {
  const ways: readonly RunWay[] = ["run", "short"];

  it("is lower in the middle than at both its sides, the whole way along", () => {
    for (const way of ways) {
      for (let along = 0; along < trackOf(way).length; along += 2) {
        const here = way === "run" ? along - leaves.along : along;
        // Where the two ways run into one another there is no side between them.
        const alone = way === "run" ? here < -14 || (here > 14 && along < joins.along - 20) || along > joins.along + 2 : here > 16 && along < SHORT_TRACK.length - 24;
        if (!alone) continue;
        const half = runHalf(way, along);
        for (const side of [-half, half]) expect(ground(way, along, side) - ground(way, along, 0), `${way} ${along} ${side.toFixed(1)}`).toBeGreaterThan(0.3);
      }
    }
  });

  it("has no step in it anywhere, and is never under water", () => {
    for (const way of ways) {
      for (let along = 0; along < trackOf(way).length; along += 1) {
        for (const side of [-3, 0, 3]) {
          const here = ground(way, along, side);
          expect(here, `${way} ${along} ${side}`).toBeGreaterThan(0.9);
          expect(Math.abs(ground(way, along + 1, side) - here), `${way} ${along} ${side}`).toBeLessThan(0.62);
        }
      }
    }
  });

  it("runs gently: it climbs no more than a ball can climb, and drops no faster than a slide", () => {
    for (const way of ways) {
      for (let along = 0; along < trackOf(way).length - 1; along += 1) {
        const rise = runFloor(way, along + 1) - runFloor(way, along);
        expect(rise, `${way} ${along}`).toBeLessThan(0.08);
        expect(rise, `${way} ${along}`).toBeGreaterThan(-0.3);
      }
    }
  });

  it("leans in every bend: the outer side is the higher", () => {
    let bends = 0;
    for (let along = 0; along < RUN_TRACK.length; along += 3) {
      const bend = bendAt(RUN_TRACK, along, 6);
      if (Math.abs(bend) < 1 / 30 || (along > leaves.along - 14 && along < joins.along + 4)) continue;
      bends++;
      // A bend to the right has its middle on the right.
      const inner = Math.sign(bend) * 3.5;
      expect(ground("run", along, -inner) - ground("run", along, inner), `${along}`).toBeGreaterThan(0.25);
    }
    expect(bends).toBeGreaterThan(20);
  });

  it("drops early on the long way and late on the short one, and they end up level", () => {
    const share = (way: RunWay, t: number) => (way === "run" ? runFloor("run", leaves.along + (joins.along - leaves.along) * t) : runFloor("short", SHORT_TRACK.length * t));
    expect(share("run", 0.5)).toBeLessThan(share("short", 0.5) - 3);
    expect(share("short", 0.45)).toBeGreaterThan(share("short", 0) - 0.2);
    for (const t of [0, 1]) expect(Math.abs(share("run", t) - share("short", t))).toBeLessThan(0.1);
  });

  it("widens into a bowl with high sides in the south-east", () => {
    const wide: number[] = [];
    for (let along = 0; along < RUN_TRACK.length; along += 1) if (runHalf("run", along) > 6.4) wide.push(along);
    expect(wide.length).toBeGreaterThan(20);
    const at = wide[Math.floor(wide.length / 2)];
    const widest = runHalf("run", at);
    const p = poseAt(RUN_TRACK, at);
    expect(p.x).toBeGreaterThan(25);
    expect(p.z).toBeGreaterThan(50);
    expect(ground("run", at, -widest) - ground("run", at, 0)).toBeGreaterThan(1.8);
    expect(runHalf("run", 100)).toBeCloseTo(4.3, 5);
  });
});

describe("finding the nearest part of the run", () => {
  it("finds what a look at the whole of it finds", () => {
    const rng = createRng(18);
    let near = 0;
    for (let i = 0; i < 1500; i++) {
      const x = randRange(rng, -95, 95);
      const z = randRange(rng, -95, 95);
      for (const way of ["run", "short"] as const) {
        const slow = nearestOnTrack(trackOf(way), x, z)!;
        const quick = nearestOnWay(way, x, z);
        if (slow.distance > RUN_REACH) {
          expect(quick, `${way} ${x},${z}`).toBeNull();
          continue;
        }
        near++;
        expect(quick!.distance, `${way} ${x},${z}`).toBeCloseTo(slow.distance, 4);
      }
    }
    expect(near).toBeGreaterThan(400);
  });

  it("says which side of the middle a spot is on: more than nothing to the right", () => {
    // Heading west along the start, north is to the right.
    expect(nearestOnRun(-15, 54)!.side).toBeCloseTo(2, 1);
    expect(nearestOnRun(-15, 58)!.side).toBeCloseTo(-2, 1);
  });

  it("knows the two ways apart, and what is in the channel from what is beside it", () => {
    const middle = poseAt(SHORT_TRACK, SHORT_TRACK.length / 2);
    expect(nearestOnRun(middle.x, middle.z)!.way).toBe("short");
    const swing = poseAt(RUN_TRACK, (leaves.along + joins.along) / 2);
    expect(nearestOnRun(swing.x, swing.z)!.way).toBe("run");
    expect(onRun(-15, 56)).toBe(true);
    expect(onRun(-15, 56 + 4.2)).toBe(true);
    expect(onRun(-15, 56 + 4.5)).toBe(false);
    expect(onRun(0, 2)).toBe(false);
    expect(nearestOnRun(0, 2)).toBeNull();
  });
});

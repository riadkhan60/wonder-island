import { describe, expect, it } from "vitest";
import { bendAt, poseAt } from "../track";
import { nodeAhead, waysOn, type RailWay } from "./graph";
import { POND, TURNTABLE, VIADUCT } from "./sites";
import {
  BRANCH_AT,
  HALT_IDS,
  INNER_LOOP,
  LOOP,
  NUMBER_STEP,
  OUTER_LOOP,
  RAILS,
  numberAt,
  numberX,
  outsideLoop,
  trackDistance,
} from "./tracks";
import { BASE_HEIGHT, coastRadius, terrainHeight, terrainSlopeDegrees } from "./terrain";
import { WORLD } from "./config";
import { FRIEND_SPOTS, HEATHER_HILL, SPAWN, STREAM } from "./sites";

const edges = Object.values(RAILS.edges);

/** Which way a train going along a stretch is heading at its start or its end, and where that is. */
function heading(on: RailWay, at: "start" | "end") {
  const { track } = RAILS.edges[on.edge];
  const pose = poseAt(track, (on.way === 1) === (at === "end") ? track.length : 0);
  return { x: pose.x, z: pose.z, dirX: pose.dirX * on.way, dirZ: pose.dirZ * on.way };
}

describe("the rails of Whistle Junction", () => {
  it("joins every stretch to the next smoothly, whichever way a train goes", () => {
    let joins = 0;
    for (const edge of edges) {
      for (const way of [1, -1] as const) {
        const on: RailWay = { edge: edge.id, way };
        const end = heading(on, "end");
        const at = RAILS.nodes[nodeAhead(RAILS, on).node];
        expect(Math.hypot(end.x - at.x, end.z - at.z), `${edge.id} meets ${at.id}`).toBeLessThan(0.05);
        for (const next of waysOn(RAILS, on)) {
          joins++;
          const start = heading(next, "start");
          expect(Math.hypot(start.x - end.x, start.z - end.z), `${edge.id} to ${next.edge}`).toBeLessThan(0.05);
          expect(start.dirX * end.dirX + start.dirZ * end.dirZ, `${edge.id} to ${next.edge}`).toBeGreaterThan(0.985);
        }
      }
    }
    expect(joins).toBeGreaterThan(30);
  });

  it("bends nowhere too sharply for a small engine", () => {
    for (const edge of edges) {
      for (let s = 1.5; s <= edge.track.length - 1.5; s += 0.5) {
        expect(Math.abs(bendAt(edge.track, s)), `${edge.id} at ${s}`).toBeLessThan(1 / 5.5);
      }
    }
  });

  it("runs two loops side by side right round the island, both from the level crossing", () => {
    for (const loop of [INNER_LOOP, OUTER_LOOP]) {
      const start = poseAt(loop, 0);
      expect(start.x).toBeCloseTo(0, 5);
      expect(start.dirX).toBeCloseTo(1, 3);
    }
    for (let i = 0; i < 200; i++) {
      const inner = poseAt(INNER_LOOP, (INNER_LOOP.length * i) / 200);
      const outer = poseAt(OUTER_LOOP, (OUTER_LOOP.length * i) / 200);
      expect(Math.abs(outsideLoop(inner.x, inner.z))).toBeLessThan(0.03);
      expect(Math.abs(outsideLoop(outer.x, outer.z) - LOOP.gap)).toBeLessThan(0.03);
    }
  });

  it("goes round the loop and back to the branch again, straight on at every set of points", () => {
    expect(RAILS.edges["loop-far"].track.length + RAILS.edges["loop-near"].track.length).toBeCloseTo(INNER_LOOP.length, 0);
    expect(waysOn(RAILS, { edge: "loop-near", way: 1 }).map((w) => w.edge)).toEqual(["loop-far", "stem"]);
    expect(waysOn(RAILS, { edge: "loop-far", way: 1 }).map((w) => w.edge)).toEqual(["loop-near", "shed"]);
    // Backing out of the branch there is only one way to go: a train never doubles back on itself.
    expect(waysOn(RAILS, { edge: "stem", way: -1 })).toEqual([{ edge: "loop-near", way: -1 }]);
    expect(waysOn(RAILS, { edge: "loop-near", way: 1 }, ["stem"]).map((w) => w.edge)).toEqual(["loop-far"]);
    expect(poseAt(RAILS.edges.stem.track, 0).x).toBeCloseTo(BRANCH_AT, 5);
  });

  it("forks to seven halts, two of which can be reached two ways", () => {
    const routes: Record<string, number> = {};
    const walk = (on: RailWay) => {
      const next = waysOn(RAILS, on);
      const { node } = nodeAhead(RAILS, on);
      if (next.length === 0) routes[node] = (routes[node] ?? 0) + 1;
      for (const way of next) walk(way);
    };
    walk({ edge: "stem", way: 1 });
    expect(Object.keys(routes).sort()).toEqual([...HALT_IDS]);
    expect(routes).toEqual({ "halt-1": 1, "halt-2": 1, "halt-3": 1, "halt-4": 2, "halt-5": 1, "halt-6": 2, "halt-7": 1 });
  });

  it("ends the shed line on the turntable", () => {
    expect(RAILS.nodes.turntable.turntable).toBe(true);
    expect(waysOn(RAILS, { edge: "shed", way: 1 })).toEqual([]);
    expect(trackDistance(TURNTABLE.x, TURNTABLE.z)).toBeLessThan(0.05);
  });

  it("knows how far a spot is from the nearest track", () => {
    expect(trackDistance(0, 38)).toBeCloseTo(0, 5);
    expect(trackDistance(0, 42)).toBeCloseTo(0, 5);
    expect(trackDistance(0, 60)).toBeCloseTo(18, 5);
    expect(trackDistance(20, 12)).toBeCloseTo(0, 5);
    expect(trackDistance(22, 12)).toBeGreaterThan(0.5);
    expect(trackDistance(4, -27)).toBeCloseTo(0, 5);
  });

  it("marks the numbers from 0 to 100 along the north side, 0 on the left as Milo looks at it", () => {
    expect(numberX(0)).toBe(-36);
    expect(numberX(100)).toBeCloseTo(36, 9);
    expect(numberAt(numberX(37))).toBeCloseTo(37, 9);
    expect(NUMBER_STEP).toBeGreaterThan(0.6);
    for (const n of [0, 50, 100]) expect(trackDistance(numberX(n), LOOP.north)).toBeCloseTo(0, 5);
  });
});

describe("the ground of Whistle Junction", () => {
  it("lies level under every rail, but for the stream under the viaduct", () => {
    for (const track of [...edges.map((e) => e.track), OUTER_LOOP]) {
      for (let s = 0; s <= track.length; s += 1) {
        const { x, z } = poseAt(track, s);
        if (Math.abs(x - VIADUCT.x) < 5 && Math.abs(z - VIADUCT.z) <= VIADUCT.length / 2) continue;
        for (const side of [-1.5, 0, 1.5]) expect(terrainHeight(x + side, z + side), `${x}, ${z}`).toBeCloseTo(BASE_HEIGHT, 2);
      }
    }
  });

  it("rests both ends of the viaduct on level ground, with deep water under its middle", () => {
    for (const end of [-1, 1]) {
      for (const across of [-1, 0, 1]) {
        expect(terrainHeight(VIADUCT.x + (across * VIADUCT.width) / 2, VIADUCT.z + (end * VIADUCT.length) / 2)).toBeCloseTo(BASE_HEIGHT, 2);
      }
    }
    expect(terrainHeight(VIADUCT.x, VIADUCT.z)).toBeLessThan(WORLD.deepWaterLimit);
    expect(terrainHeight(POND.x, POND.z)).toBeLessThan(WORLD.deepWaterLimit);
    expect(terrainHeight(STREAM.points[2].x, STREAM.points[2].z)).toBeLessThan(WORLD.deepWaterLimit);
  });

  it("heaps up a heather hill gentle enough to climb", () => {
    expect(terrainHeight(HEATHER_HILL.x, HEATHER_HILL.z)).toBeGreaterThan(6);
    let steepest = 0;
    for (let a = 0; a < 6.3; a += 0.3) {
      for (let r = 0; r < 14; r += 0.5) steepest = Math.max(steepest, terrainSlopeDegrees(HEATHER_HILL.x + Math.cos(a) * r, HEATHER_HILL.z + Math.sin(a) * r));
    }
    expect(steepest).toBeLessThan(38);
  });

  it("is an island: dry where Milo and his friends are, and under the sea all round its edge", () => {
    for (const spot of [SPAWN, ...Object.values(FRIEND_SPOTS)]) expect(terrainHeight(spot.x, spot.z)).toBeCloseTo(BASE_HEIGHT, 2);
    for (let a = 0; a < 360; a += 5) {
      const angle = (a * Math.PI) / 180;
      const coast = coastRadius(angle);
      expect(coast, `coast at ${a}`).toBeGreaterThan(WORLD.islandRadius - 6);
      expect(coast, `coast at ${a}`).toBeLessThan(WORLD.size / 2 - 6);
      expect(terrainHeight(Math.cos(angle) * coast, Math.sin(angle) * coast)).toBeLessThan(0);
    }
  });
});

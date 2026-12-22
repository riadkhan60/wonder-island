import { describe, expect, it } from "vitest";
import { ROLLING, rollDistance } from "@/game/logic/rampRoll";
import { CONTROL_SPOTS } from "@/game/logic/townSite";
import { CRANE, RAMP, SCALE } from "@/game/world/town/layout";
import { PIPE_YARD, RAMP_RUN } from "@/game/world/town/sites";
import { terrainHeight } from "@/game/world/town/terrain";
import { bounds, corners, paintedIn, reach, ready, standingAt, triangles } from "@/test/models";
import { MACHINE, TIMBER } from "./palette";
import { buildCraneCab, buildCraneMast, buildRampFrame, buildRampRun, buildScaleFrame, buildTrenchEdge, CAB_PLACE, CRANE_SIZE, RAMP_FRAME, SCALE_FRAME, TRENCH } from "./works";

describe("the tower crane", () => {
  const mast = buildCraneMast();

  it("raises an open yellow mast from a concrete footing inside its round, to the height the map gives it", () => {
    const all = corners(mast);
    expect(reach(all)).toBeLessThanOrEqual(CRANE.radius);
    expect(bounds(all).max.y).toBeCloseTo(CRANE.height, 1);
    expect(bounds(all).min.y).toBeCloseTo(0, 2);
    const footing = paintedIn(mast, MACHINE.pad);
    expect(Math.max(...footing.map((p) => p.y))).toBeCloseTo(CRANE_SIZE.footing, 2);
    // A lattice: corner posts and the rungs between them, all of thin steel, so the sky shows through.
    const steel = paintedIn(mast, MACHINE.steel, MACHINE.shade);
    expect(steel.length).toBeGreaterThan(0);
    for (const p of steel) expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeLessThanOrEqual(CRANE_SIZE.mast + 0.06);
  });

  it("seats the cab on a turning ring at the top of the mast, built to turn with the jib, and never reaching past the mast's round", () => {
    const cab = buildCraneCab();
    ready(cab);
    expect(triangles(cab)).toBeLessThan(500);
    const all = corners(cab);
    // Built on the top of the mast, which is its foot.
    expect(bounds(all).min.y).toBeCloseTo(0, 2);
    expect(bounds(all).max.y).toBeLessThan(2.5);
    expect(reach(all)).toBeLessThanOrEqual(CRANE.radius + 0.4);
    // Glass to see out of, on the side the jib reaches out over.
    const glass = paintedIn(cab, MACHINE.glass);
    expect(glass.length).toBeGreaterThan(0);
    expect(Math.max(...glass.map((p) => p.z))).toBeGreaterThan(0);
    // It stands on the top of the mast, turned the way the jib points.
    expect(CAB_PLACE).toEqual({ x: CRANE.x, y: CRANE.y + CRANE.height, z: CRANE.z, yaw: CRANE.yaw });
  });
});

describe("the weighbridge's frame", () => {
  const frame = buildScaleFrame();
  const all = corners(frame);

  it("stands on a concrete pad inside its round, with its pivot at the height the beam hangs from", () => {
    expect(reach(all)).toBeLessThanOrEqual(SCALE.radius);
    expect(bounds(all).max.y).toBeCloseTo(SCALE_FRAME.pivot + SCALE_FRAME.cap, 2);
    expect(paintedIn(frame, MACHINE.pad).length).toBeGreaterThan(0);
    expect(SCALE_FRAME.beamHalf + SCALE_FRAME.pan).toBeLessThanOrEqual(SCALE.radius);
  });

  it("leaves room for the beam to swing and its pans to hang at either end", () => {
    // Above the pad, nothing of the frame but its pillar, near the middle line along the beam.
    for (const p of all.filter((point) => point.y > SCALE_FRAME.pad + 0.01)) expect(Math.abs(p.x), `${p.x}, ${p.y}`).toBeLessThanOrEqual(SCALE_FRAME.pillar + 0.01);
    expect(SCALE_FRAME.pillar).toBeLessThan(SCALE_FRAME.beamHalf - SCALE_FRAME.pan - 0.3);
    // The pans hang clear of the pad, with the beam swung either way.
    const swing = SCALE_FRAME.beamHalf * Math.sin((12 * Math.PI) / 180);
    expect(SCALE_FRAME.pivot - swing - SCALE_FRAME.hang).toBeGreaterThan(SCALE_FRAME.pad + 0.1);
  });
});

describe("the barrel ramp's frame and its run", () => {
  it("holds the ramp's top end on two posts, with a peg for every notch from the lowest to the highest", () => {
    const frame = buildRampFrame();
    const all = corners(frame);
    expect(reach(all)).toBeLessThanOrEqual(RAMP.radius);
    const most = Math.max(...ROLLING.rounds.map((round) => round.notches));
    expect(RAMP_FRAME.notches.length).toBe(most);
    for (let i = 1; i < RAMP_FRAME.notches.length; i++) expect(RAMP_FRAME.notches[i]).toBeGreaterThan(RAMP_FRAME.notches[i - 1] + 0.1);
    const pegs = paintedIn(frame, MACHINE.peg);
    for (const height of RAMP_FRAME.notches) expect(pegs.some((p) => Math.abs(p.y - height) < 0.05), `a peg at ${height}`).toBe(true);
    // At the top end of the ramp, which is where the barrel waits, up the run from its foot.
    for (const p of pegs) expect(p.z).toBeLessThan(-RAMP_RUN.foot / 2 + 0.2);
    expect(Math.max(...all.map((p) => p.y))).toBeCloseTo(RAMP_FRAME.posts, 2);
    expect(RAMP_FRAME.posts).toBeGreaterThan(RAMP_FRAME.notches[RAMP_FRAME.notches.length - 1] + 0.1);
    // The top notch still lets a barrel roll down a ramp a child can see: not steeper than a steep hill.
    expect(Math.asin(RAMP_FRAME.notches[RAMP_FRAME.notches.length - 1] / ROLLING.ramp)).toBeLessThan((35 * Math.PI) / 180);
  });

  it("leaves the spot at the ramp's controls clear of its frame", () => {
    const frame = buildRampFrame().clone();
    const world = corners(frame).map(standingAt(RAMP));
    const spot = CONTROL_SPOTS.rolling;
    for (const p of world) expect(Math.hypot(p.x - spot.x, p.z - spot.z)).toBeGreaterThan(0.8);
  });

  it("lines the run with low timber kerbs the barrel rolls between, from the ramp's foot out past the farthest cart", () => {
    const run = buildRampRun();
    const all = corners(run);
    expect(paintedIn(run, TIMBER.light, TIMBER.dark).length).toBe(all.length);
    const foot = RAMP_RUN.x + RAMP_RUN.foot;
    const farthest = foot + rollDistance(Math.max(...ROLLING.rounds.map((round) => round.notches)));
    expect(Math.min(...all.map((p) => p.x))).toBeLessThanOrEqual(foot + 0.3);
    expect(Math.max(...all.map((p) => p.x))).toBeGreaterThanOrEqual(farthest);
    for (const p of all) {
      expect(p.y - terrainHeight(p.x, p.z)).toBeLessThanOrEqual(TRENCH.height + 0.01);
      expect(Math.abs(Math.abs(p.z - RAMP_RUN.z) - RAMP_FRAME.kerb)).toBeLessThanOrEqual(0.1);
      expect(p.x).toBeLessThanOrEqual(RAMP_RUN.ground.east);
    }
  });
});

describe("the pipe yard's edge", () => {
  it("edges the pipe yard with low boards round its ground, out of the way of its cells", () => {
    const edge = buildTrenchEdge();
    const all = corners(edge);
    const { west, east, north, south } = PIPE_YARD.ground;
    for (const p of all) {
      const fromEdge = Math.min(Math.abs(p.x - west), Math.abs(p.x - east), Math.abs(p.z - north), Math.abs(p.z - south));
      expect(fromEdge, `${p.x}, ${p.z}`).toBeLessThanOrEqual(TRENCH.board + 0.01);
      expect(p.y - terrainHeight(p.x, p.z)).toBeLessThanOrEqual(TRENCH.height + 0.01);
    }
    // All the way round.
    for (const [x, z] of [[0, north], [0, south], [west, -6], [east, -6]]) expect(all.some((p) => Math.hypot(p.x - x, p.z - z) < 0.6), `${x}, ${z}`).toBe(true);
    expect(TRENCH.height).toBeLessThanOrEqual(0.12);
  });

  it("keeps the edge's boards inside the square's paving, a long way from the fountain's rim", () => {
    const all = corners(buildTrenchEdge());
    const box = bounds(all);
    expect(box.max.z).toBeLessThan(0);
    expect(Math.min(...all.map((p) => Math.hypot(p.x, p.z + 13)))).toBeGreaterThan(2.6);
  });
});

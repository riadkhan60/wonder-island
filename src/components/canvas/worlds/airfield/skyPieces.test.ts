import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { SKY_FIGURES, startSkyDrawing, type SkyFigureId } from "@/game/logic/skyDrawing";
import { PLANE } from "@/game/logic/plane";
import type { Point2 } from "@/game/world/types";
import { apart } from "@/test/colours";
import { bounds, corners, type Face, facesOf, holes, inkOn, lookingDownOn, paintedIn, penOf, ready, triangles } from "@/test/models";
import { LOW_SIZE } from "./lowShots";
import { MARK_FRAME, PAINT, WATER } from "./palette";
import { pictureOf } from "./skyPicture";
import { BADGE, buildBadge, buildDab, buildDash, buildPatch, buildPuff, buildPuffRing, PUFF, RING_ROUND } from "./skyPieces";

/** Every number that can hang in the sky, in any round. */
const NUMBERS = [...new Set([1, 2, 3].flatMap((round) => Array.from({ length: 60 }, (_, seed) => startSkyDrawing(round, seed + 1, 0).puffs.map(({ n }) => n)).flat()))];
/** A piece that lies flat, stood up so that what looks up looks to whoever reads it. */
const stood = (model: THREE.BufferGeometry) => model.clone().rotateX(Math.PI / 2);
const looking = (faces: readonly Face[], ink: string) => faces.filter((face) => face.is(ink) && face.looks.z > 0.9);

/** Checks that a number is written on a piece, in ink that lies on it, wholly and nothing else. */
function isWritten(model: THREE.BufferGeometry, n: number, { ink, size, weight, on }: { ink: string; size: number; weight: number; on: string }) {
  const faces = facesOf(stood(model));
  // What lies uppermost of it is the number.
  const uppermost = Math.max(...looking(faces, ink).map((face) => face.middle.z));
  const inked = looking(faces, ink).filter((face) => face.middle.z > uppermost - 0.01);
  const written = inkOn(inked);
  const pen = penOf(String(n), { size, weight });
  expect(pen.filter((p) => !written(p.x, p.y)), `${n}`).toEqual([]);
  const { min, max } = bounds(inked.flatMap((face) => [...face.corners]));
  const spots = Array.from({ length: 400 }, (_, i) => written(min.x + ((i % 20) / 19) * (max.x - min.x), min.y + (Math.floor(i / 20) / 19) * (max.y - min.y)));
  expect(spots.filter(Boolean).length / spots.length, `${n}`).toBeLessThan(0.72);
  // In the middle of the piece.
  expect(Math.abs(min.x + max.x) / 2, `${n}`).toBeLessThan(0.25);
  expect(Math.abs(min.y + max.y) / 2, `${n}`).toBeLessThan(0.25);
  expect(apart(ink, on)).toBeGreaterThan(0.4);
  return { faces, min, max };
}

describe("a number on its puff of cloud", () => {
  it("is written big across the middle of it, over all of its cloud", () => {
    expect(NUMBERS.length).toBeGreaterThan(30);
    for (const n of NUMBERS) {
      const puff = buildPuff(n);
      const { faces, min, max } = isWritten(puff, n, { ink: PAINT.ink, size: PUFF.digits, weight: PUFF.weight, on: PAINT.white });
      expect(max.y - min.y, `${n}`).toBeGreaterThan(3.6);
      // Nothing of the cloud comes up to the ink, and all of the ink has cloud behind it.
      const cloud = faces.filter((face) => !face.is(PAINT.ink));
      const ink = Math.min(...looking(faces, PAINT.ink).flatMap((face) => face.corners.map((p) => p.z)));
      expect(Math.max(...cloud.flatMap((face) => face.corners.map((p) => p.z))), `${n}`).toBeLessThan(ink - 0.02);
      const behind = inkOn(cloud.filter((face) => face.looks.z > 0));
      for (const x of [min.x, 0, max.x]) for (const y of [min.y, 0, max.y]) expect(behind(x * 1.04, y * 1.04), `${n}: ${x} ${y}`).toBe(true);
    }
  });

  it("is as big as it is told to be, soft and round, and cheap: a round has fourteen of them", () => {
    const puff = buildPuff(24);
    ready(puff);
    const { min, max } = bounds(corners(puff));
    expect(max.x).toBeCloseTo(PUFF.halfWide, 0);
    expect(Math.max(max.x, -min.x)).toBeLessThan(PUFF.halfWide + 1e-5);
    expect(Math.max(max.z, -min.z)).toBeLessThan(PUFF.halfHigh + 1e-5);
    expect(max.z).toBeGreaterThan(PUFF.halfHigh - 0.35);
    expect(max.y).toBeLessThan(PUFF.thick + 1e-5);
    // It bulges all round: its edge goes in and out more than six times.
    const edge = Array.from({ length: 180 }, (_, i) => {
      const [x, z] = [Math.cos((i / 180) * Math.PI * 2), Math.sin((i / 180) * Math.PI * 2)];
      return Math.max(...corners(puff).map((p) => p.x * x + p.z * z)) / Math.hypot(PUFF.halfWide * x, PUFF.halfHigh * z);
    });
    const bulges = edge.filter((reach, i) => reach > edge[(i + 179) % 180] && reach >= edge[(i + 1) % 180]).length;
    expect(bulges).toBeGreaterThan(6);
    expect(triangles(puff)).toBeLessThan(1100);
    expect(holes(puff, 250)).toEqual([]);
  });

  it("is white with a bluer rim, so that it stands out from the sea", () => {
    const puff = buildPuff(7);
    const cloud = facesOf(puff).filter((face) => !face.is(PAINT.ink));
    const top = cloud.filter((face) => face.looks.y > 0.9);
    expect(top.length).toBeGreaterThan(20);
    for (const face of top) expect(apart(face.colour, WATER.deep)).toBeGreaterThan(0.3);
    // The lower a place of it is, the bluer.
    const low = cloud.filter((face) => face.middle.y < 0);
    expect(low.length).toBeGreaterThan(20);
    expect(apart(low[0].colour, top[0].colour)).toBeGreaterThan(0.04);
  });

  it("hangs clear of all the others, with the ring round it as well", () => {
    for (const figure of Object.keys(SKY_FIGURES) as SkyFigureId[]) {
      const { corners: count, free } = SKY_FIGURES[figure];
      const all = [...count, ...free];
      for (const [i, a] of all.entries()) {
        for (const [j, b] of all.entries()) {
          if (j <= i) continue;
          // How far apart they are, against how far they reach to that side, one of them with its ring.
          const [wide, high] = [PUFF.halfWide * 2 + RING_ROUND, PUFF.halfHigh * 2 + RING_ROUND];
          expect(Math.hypot((a.x - b.x) / wide, (a.z - b.z) / high), `${figure} ${i} ${j}`).toBeGreaterThan(1);
        }
      }
    }
  });
});

describe("the ring round the number that comes next", () => {
  it("is of gold, all round the puff and close to it, and none of it over the number", () => {
    const ring = buildPuffRing();
    ready(ring);
    const points = corners(ring);
    const share = (p: THREE.Vector3) => Math.hypot(p.x / PUFF.halfWide, p.z / PUFF.halfHigh);
    expect(Math.min(...points.map(share))).toBeGreaterThan(0.98);
    const { max } = bounds(points);
    expect(max.x).toBeLessThan(PUFF.halfWide + RING_ROUND + 1e-6);
    expect(max.z).toBeLessThan(PUFF.halfHigh + RING_ROUND + 1e-6);
    expect(max.x).toBeGreaterThan(PUFF.halfWide + 0.4);
    expect(paintedIn(ring, MARK_FRAME.lit).length).toBe(points.length);
    expect(apart(MARK_FRAME.lit, WATER.deep)).toBeGreaterThan(0.3);
    expect(triangles(ring)).toBeLessThan(500);
    // All round, without a gap.
    const round = points.map((p) => Math.atan2(p.z, p.x)).sort((a, b) => a - b);
    for (let i = 1; i < round.length; i++) expect(round[i] - round[i - 1]).toBeLessThan(0.25);
  });
});

describe("the badge that is left where a number was", () => {
  it("is round, in the colour of the pen with a white rim, and tells the number", () => {
    for (const figure of Object.keys(SKY_FIGURES) as SkyFigureId[]) {
      const { pen } = pictureOf(figure, false);
      for (const n of [1, 9, 12, 27, 40, 48]) {
        const badge = buildBadge(n, pen);
        ready(badge);
        const { min, max } = isWritten(badge, n, { ink: PAINT.white, size: BADGE.digits, weight: BADGE.weight, on: pen });
        expect(max.y - min.y).toBeGreaterThan(2);
        // The rim shows all round, and the pen's colour within it.
        const seen = lookingDownOn(facesOf(badge));
        for (let a = 0.1; a < Math.PI * 2; a += 0.3) {
          const at = (radius: number) => seen(Math.cos(a) * radius, Math.sin(a) * radius);
          expect(at(BADGE.radius - 0.1)?.is(PAINT.white), `${n}`).toBe(true);
          expect(at(BADGE.radius - BADGE.rim - 0.1)?.is(pen), `${n}`).toBe(true);
        }
        // The number stays on the pen's colour, clear of the rim.
        for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) expect(Math.hypot(x, y), `${n}`).toBeLessThan(BADGE.radius - BADGE.rim - 0.04);
        const { max: most } = bounds(corners(badge));
        expect(most.x).toBeCloseTo(BADGE.radius, 1);
        expect(most.z).toBeCloseTo(BADGE.radius, 1);
        expect(triangles(badge)).toBeLessThan(400);
      }
    }
  });
});

describe("the lines and the patches of a picture", () => {
  it("are drawn with a dash one metre long and as wide as two, and a dab of the same width for its ends", () => {
    const dash = buildDash();
    const { min, max } = bounds(corners(dash));
    expect([min.x, max.x, min.z, max.z].map((v) => +v.toFixed(6))).toEqual([-1, 1, 0, 1]);
    const { max: dab } = bounds(corners(buildDab()));
    expect(dab.x).toBeCloseTo(1, 6);
    for (const model of [dash, buildDab()]) {
      ready(model);
      for (const face of facesOf(model)) expect(face.looks.y).toBeCloseTo(1, 6);
      expect(triangles(model)).toBeLessThan(20);
    }
  });

  it("fill a patch right out to its outline, face up, whichever way round it is told", () => {
    for (const figure of Object.keys(SKY_FIGURES) as SkyFigureId[]) {
      for (const turned of [false, true]) {
        for (const { points, colour } of pictureOf(figure, turned).patches) {
          const patch = buildPatch(points, colour);
          ready(patch);
          const faces = facesOf(patch);
          for (const face of faces) {
            expect(face.looks.y).toBeCloseTo(1, 6);
            expect(face.is(colour)).toBe(true);
          }
          const area = (of: readonly Point2[]) => Math.abs(of.reduce((sum, a, i) => sum + a.x * of[(i + 1) % of.length].z - of[(i + 1) % of.length].x * a.z, 0)) / 2;
          const filled = faces.reduce((sum, { corners: [a, b, c] }) => sum + area([a, b, c].map(({ x, z }) => ({ x, z }))), 0);
          expect(filled).toBeCloseTo(area(points), 3);
        }
      }
    }
  });
});

it("shows Buttercup smaller than a puff, so that she flies through it and does not cover the next one", () => {
  expect(PLANE.wing * LOW_SIZE).toBeLessThan(PUFF.halfWide);
});

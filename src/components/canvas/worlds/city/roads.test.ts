import { describe, expect, it } from "vitest";
import { BOOST_STRIPS, GRID, HOP_LINE, LAP_LENGTH, roadBend, roadNearest, roadSpot } from "@/game/world/city/circuit";
import { AVENUE, BAY, BEAM_COURT, CANAL, CIRCUIT, PATHS, PAVEMENT, ROBOT_YARD, SQUARE_SITE } from "@/game/world/city/sites";
import { canalDistance, pathDistance, terrainHeight } from "@/game/world/city/terrain";
import type { Point2 } from "@/game/world/types";
import { facesOf, triangles, type Face } from "@/test/models";
import { PAVING, RACE } from "./palette";
import { pavedDistance } from "@/game/world/city/paving";
import { ARROWS, buildRaceRoad, buildStreets, LIFT, TILE } from "./roads";

const streets = buildStreets();
const race = buildRaceRoad();
const paving = facesOf(streets);
const road = facesOf(race);

/** Shapes by the squares of ground, two metres each way, that they reach into, so that looking one up is quick. */
function shelf(faces: readonly Face[]): (p: Point2) => readonly Face[] {
  const squares = new Map<string, Face[]>();
  const of = (v: number) => Math.floor(v / 2);
  for (const face of faces) {
    const [xs, zs] = [face.corners.map((p) => p.x), face.corners.map((p) => p.z)];
    for (let i = of(Math.min(...xs) - 0.2); i <= of(Math.max(...xs) + 0.2); i++) {
      for (let k = of(Math.min(...zs) - 0.2); k <= of(Math.max(...zs) + 0.2); k++) {
        const key = `${i},${k}`;
        const here = squares.get(key);
        if (here) here.push(face);
        else squares.set(key, [face]);
      }
    }
  }
  return (p) => squares.get(`${of(p.x)},${of(p.z)}`) ?? [];
}
const pavingBy = shelf(paving);
const roadBy = shelf(road);

/** How far a point is from a face as seen from above: nothing inside it. */
function away(face: Face, p: Point2): number {
  let least = Infinity;
  let inside = true;
  for (let i = 0; i < 3; i++) {
    const [a, b, c] = [face.corners[i], face.corners[(i + 1) % 3], face.corners[(i + 2) % 3]];
    const side = (q: Point2) => (q.x - a.x) * (b.z - a.z) - (q.z - a.z) * (b.x - a.x);
    if (side(p) * side(c) < 0) inside = false;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / ((b.x - a.x) ** 2 + (b.z - a.z) ** 2)));
    least = Math.min(least, Math.hypot(a.x + (b.x - a.x) * t - p.x, a.z + (b.z - a.z) * t - p.z));
  }
  return inside ? 0 : least;
}

/** The colours seen from above at a spot, the topmost first. */
function seenAt(faces: readonly Face[], p: Point2): Face[] {
  return faces.filter((face) => away(face, p) === 0).sort((a, b) => b.middle.y - a.middle.y);
}

/** Whether two faces lie over each other by more than a hair. */
function overlap(a: Face, b: Face): boolean {
  const HAIR = 4e-3;
  return [[a, b], [b, a]].every(([one, other]) =>
    [0, 1, 2].every((i) => {
      const [p, q, r] = [one.corners[i], one.corners[(i + 1) % 3], one.corners[(i + 2) % 3]];
      const long = Math.hypot(q.x - p.x, q.z - p.z);
      const side = (s: Point2) => ((s.x - p.x) * (q.z - p.z) - (s.z - p.z) * (q.x - p.x)) / long;
      return Math.max(...other.corners.map((s) => Math.sign(side(r)) * side(s))) > HAIR;
    }),
  );
}

const onBelt = (p: Point2, room = 0) => Math.abs(Math.abs(p.x) - PAVEMENT.x) < PAVEMENT.halfWidth + room && p.z > PAVEMENT.to - room && p.z < PAVEMENT.from + room;

describe("the paving of Cogwheel City", () => {
  it("lies flat on the ground, facing the sky, a finger's width above it", () => {
    for (const { corners, looks } of paving) {
      expect(looks.y).toBeGreaterThan(0.999);
      for (const p of corners) {
        expect(p.y - terrainHeight(p.x, p.z), `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeGreaterThan(0.01);
        expect(p.y - terrainHeight(p.x, p.z)).toBeLessThan(0.07);
      }
    }
  });

  it("covers every street from edge to edge, but for the joints, the race road and the moving pavements", () => {
    let looked = 0;
    for (const { points, half } of PATHS) {
      for (let i = 0; i + 1 < points.length; i++) {
        const [a, b] = [points[i], points[i + 1]];
        const long = Math.hypot(b.x - a.x, b.z - a.z);
        const [dx, dz] = [(b.x - a.x) / long, (b.z - a.z) / long];
        for (let s = 0; s <= long; s += 0.83) {
          for (let side = -half + 0.7; side <= half - 0.6; side += 0.71) {
            const p = { x: a.x + dx * s - dz * side, z: a.z + dz * s + dx * side };
            // Along the avenue's edge, beside the moving pavements, there is only their frame.
            if (roadNearest(p.x, p.z).distance < CIRCUIT.halfWidth + 0.6 || onBelt(p, 0.6)) continue;
            looked++;
            const nearest = Math.min(...pavingBy(p).map((face) => away(face, p)));
            expect(nearest, `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeLessThan(0.2);
          }
        }
      }
    }
    expect(looked).toBeGreaterThan(2000);
  });

  it("has no two stones lying over each other, and none on the race road, under a moving pavement or in the canal", () => {
    const middles = paving.map((face) => face.middle);
    for (const at of middles) {
      expect(roadNearest(at.x, at.z).distance, `${at.x},${at.z}`).toBeGreaterThan(CIRCUIT.halfWidth);
      expect(canalDistance(at.x, at.z)).toBeGreaterThan(CANAL.bank);
      expect(onBelt(at)).toBe(false);
    }
    // Every seventh of them, against all its neighbours.
    for (let i = 0; i < paving.length; i += 7) {
      const same = pavingBy(middles[i]).filter((other) => other !== paving[i] && Math.abs(other.middle.y - middles[i].y) < 0.004);
      for (const other of same) expect(overlap(paving[i], other), `${middles[i].x.toFixed(2)},${middles[i].z.toFixed(2)}`).toBe(false);
    }
  });

  it("lays its honeycomb in three shades that are well mixed, with a joint round each stone", () => {
    const stones = PAVING.tiles.map((shade) => paving.filter((face) => face.is(shade)).length);
    const all = stones.reduce((sum, n) => sum + n, 0);
    for (const share of stones) expect(share / all).toBeGreaterThan(0.2);
    // The middle of a joint between two rows is not covered.
    const bare = (p: Point2) => pavingBy(p).every((face) => away(face, p) > 0);
    let joints = 0;
    for (let x = -30; x < -14; x += 0.31) for (let z = 3; z < 7; z += 0.29) if (bare({ x, z })) joints++;
    expect(joints).toBeGreaterThan(20);
    expect(TILE.joint).toBeLessThan(0.12);
  });

  it("has a copper cogwheel laid into Switch Square, with all its teeth inside the square", () => {
    const copper = paving.filter((face) => face.is(PAVING.copper) && Math.hypot(face.middle.x - SQUARE_SITE.x, face.middle.z - SQUARE_SITE.z) < SQUARE_SITE.radius + 0.5);
    const reach = copper.flatMap((face) => face.corners.map((p) => Math.hypot(p.x - SQUARE_SITE.x, p.z - SQUARE_SITE.z)));
    expect(Math.max(...reach)).toBeLessThan(SQUARE_SITE.radius);
    // Round a circle through the teeth it is copper and stone by turns.
    const ring = Array.from({ length: 720 }, (_, i) => {
      const angle = (i * Math.PI) / 360;
      const p = { x: SQUARE_SITE.x + Math.cos(angle) * 10.9, z: SQUARE_SITE.z + Math.sin(angle) * 10.9 };
      return seenAt(pavingBy(p), p)[0]?.is(PAVING.copper) ?? false;
    });
    const teeth = ring.filter((is, i) => is && !ring[(i + ring.length - 1) % ring.length]).length;
    expect(teeth).toBe(24);
    // Inside the teeth a copper rim runs whole all the way round, and there is a copper hub.
    for (let i = 0; i < 90; i++) {
      const angle = (i * Math.PI) / 45 + 0.01;
      const p = { x: SQUARE_SITE.x + Math.cos(angle) * 10, z: SQUARE_SITE.z + Math.sin(angle) * 10 };
      expect(seenAt(pavingBy(p), p)[0]?.is(PAVING.copper), `${i}`).toBe(true);
    }
    expect(seenAt(pavingBy({ x: SQUARE_SITE.x + 0.4, z: SQUARE_SITE.z + 0.2 }), { x: SQUARE_SITE.x + 0.4, z: SQUARE_SITE.z + 0.2 })[0]?.is(PAVING.copper)).toBe(true);
  });

  it("has a dark floor for the light in front of the tower, and one tile for every step a robot can take", () => {
    for (const dx of [-0.9, 0, 0.9]) {
      for (const dz of [-0.85, 0.1, 0.85]) {
        const p = { x: BEAM_COURT.x + dx * BEAM_COURT.halfX, z: BEAM_COURT.z + dz * BEAM_COURT.halfZ };
        const near = pavingBy(p).filter((face) => away(face, p) < 0.1);
        expect(near.length, `${p.x},${p.z}`).toBeGreaterThan(0);
        for (const face of near) expect(PAVING.court.some((shade) => face.is(shade))).toBe(true);
      }
    }
    const { x, z, tile, cols, rows } = ROBOT_YARD;
    const shades = Array.from({ length: rows }, (_, row) =>
      Array.from({ length: cols }, (_, col) => {
        const p = { x: x + (col - (cols - 1) / 2) * tile, z: z + (row - (rows - 1) / 2) * tile };
        const top = seenAt(pavingBy(p), p)[0];
        return PAVING.yard.findIndex((shade) => top?.is(shade));
      }),
    );
    // Like a chessboard, so that a child can count the steps.
    shades.forEach((line, row) => line.forEach((shade, col) => expect(shade, `${col},${row}`).toBe((row + col) % 2)));
  });


  it("knows how far it is to the paving, streets and courts alike", () => {
    expect(pavedDistance(AVENUE.x, 30)).toBeLessThan(-3);
    expect(pavedDistance(SQUARE_SITE.x, SQUARE_SITE.z)).toBeLessThan(-8);
    expect(pavedDistance(BEAM_COURT.x, BEAM_COURT.z)).toBeLessThan(-3);
    expect(pavedDistance(0, 85)).toBeGreaterThan(5);
    for (const [x, z] of [[-30, 5], [20, -27], [40, 20], [-45, 40], [70, 0]]) expect(pavedDistance(x, z)).toBeLessThanOrEqual(pathDistance(x, z) + 1e-9);
  });
});

/** What is seen from above at a place on the race road. */
const paintAt = (along: number, side: number) => {
  const p = roadSpot(along, side);
  return seenAt(roadBy(p), p)[0];
};
const overCanal = (along: number) => along > HOP_LINE.edge && along < HOP_LINE.far;

describe("the race road", () => {
  it("runs whole and level all the way round, but for the canal, which it stops short of on both banks", () => {
    for (let along = 0.4; along < LAP_LENGTH; along += 1.7) {
      for (const side of [-CIRCUIT.halfWidth + 0.15, -2.1, 0, 2.1, CIRCUIT.halfWidth - 0.15]) {
        const paint = paintAt(along, side);
        if (overCanal(along)) expect(paint, `${along.toFixed(1)} is over the canal`).toBeUndefined();
        else expect(paint, `${along.toFixed(1)}, ${side}`).toBeDefined();
      }
    }
    for (const { corners, looks } of road) {
      expect(looks.y).toBeGreaterThan(0.999);
      for (const p of corners) expect(p.y - terrainHeight(p.x, p.z)).toBeGreaterThan(0.01);
      for (const p of corners) expect(p.y - terrainHeight(p.x, p.z)).toBeLessThan(LIFT.paint + 0.05);
    }
  });

  it("has a pale line along both edges, and blocks of two colours by turns round the bends", () => {
    let bends = 0;
    // The chequers of the start reach a metre either way.
    for (let along = 1.2; along < LAP_LENGTH - 1.2; along += 0.5) {
      if (overCanal(along)) continue;
      for (const sign of [-1, 1]) {
        const paint = paintAt(along, sign * (CIRCUIT.halfWidth - 0.15));
        expect([RACE.edge, ...RACE.kerb].some((colour) => paint.is(colour)), `${along}`).toBe(true);
      }
      if (Math.abs(roadBend(along)) > 0.03) {
        const paint = paintAt(along, CIRCUIT.halfWidth - 0.15);
        if (RACE.kerb.some((colour) => paint.is(colour))) bends++;
      }
    }
    expect(bends).toBeGreaterThan(200);
    // Down the long straight there is only the pale line; round a bend, the two colours change about as you go.
    for (let along = HOP_LINE.from; along < HOP_LINE.edge; along += 0.7) expect(paintAt(along, CIRCUIT.halfWidth - 0.15).is(RACE.edge), `${along}`).toBe(true);
    const kerb = Array.from({ length: Math.floor(LAP_LENGTH) }, (_, i) => paintAt(i + 0.5, CIRCUIT.halfWidth - 0.6)).filter((paint) => paint && RACE.kerb.some((colour) => paint.is(colour)));
    const share = kerb.filter((paint) => paint.is(RACE.kerb[0])).length / kerb.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
  });

  it("has a chequered start line across the whole road, where the lap begins", () => {
    const squares = Array.from({ length: 9 }, (_, i) => paintAt(0.4, -4 + i));
    const dark = squares.map((paint) => paint.is(RACE.start));
    expect(dark.some(Boolean) && dark.some((is) => !is)).toBe(true);
    // The other row the other way about.
    Array.from({ length: 9 }, (_, i) => expect(paintAt(-0.4, -4 + i).is(RACE.start)).toBe(!dark[i]));
  });

  it("marks a place on the grid for each of the eight racers, open behind", () => {
    for (const { along, side } of GRID) {
      expect(paintAt(along + 1.4, side).is(RACE.edge)).toBe(true);
      expect(paintAt(along, side).is(RACE.edge)).toBe(false);
      expect(paintAt(along - 1.4, side).is(RACE.edge)).toBe(false);
    }
  });

  it("paints every boost strip just where the racer feels it, with arrows that point the way the race goes", () => {
    for (const strip of BOOST_STRIPS) {
      const pad = road.filter((face) => {
        const at = roadNearest(face.middle.x, face.middle.z);
        return (face.is(RACE.boost) || face.is(RACE.boostPad)) && Math.abs(at.along - strip.along - strip.length / 2) < 4;
      });
      const places = pad.flatMap((face) => face.corners.map((p) => roadNearest(p.x, p.z)));
      expect(Math.min(...places.map((p) => p.along))).toBeCloseTo(strip.along, 1);
      expect(Math.max(...places.map((p) => p.along))).toBeCloseTo(strip.along + strip.length, 1);
      expect(Math.min(...places.map((p) => p.side))).toBeCloseTo(strip.side - strip.halfWidth, 1);
      expect(Math.max(...places.map((p) => p.side))).toBeCloseTo(strip.side + strip.halfWidth, 1);
      // An arrow's point is on the middle of the strip, ahead of its arms.
      const arrows = pad.filter((face) => face.is(RACE.boost)).flatMap((face) => face.corners.map((p) => roadNearest(p.x, p.z)));
      const middle = arrows.filter((p) => Math.abs(p.side - strip.side) < 0.05).map((p) => p.along);
      const arms = arrows.filter((p) => Math.abs(p.side - strip.side) > 0.6).map((p) => p.along);
      expect(Math.max(...middle)).toBeGreaterThan(Math.max(...arms) + 0.3);
    }
  });

  it("leads up to the canal with arrows that come closer and closer, and a bright line to hop at", () => {
    const hop = road.filter((face) => face.is(RACE.hop)).map((face) => roadNearest(face.middle.x, face.middle.z).along);
    expect(Math.min(...hop)).toBeGreaterThan(HOP_LINE.from - 1);
    expect(Math.max(...hop)).toBeLessThan(HOP_LINE.edge);
    expect(paintAt(HOP_LINE.edge - 0.5, 0).is(RACE.hop)).toBe(true);
    const tips = road
      .filter((face) => face.is(RACE.hop))
      .flatMap((face) => face.corners.map((p) => roadNearest(p.x, p.z)))
      .filter((p) => Math.abs(p.side) < 0.05)
      .map((p) => Math.round(p.along * 10) / 10);
    const fronts = [...new Set(tips)].sort((a, b) => a - b).filter((_, i) => i % 2 === 1);
    expect(fronts.length).toBeGreaterThanOrEqual(5);
    const gaps = fronts.slice(1).map((at, i) => at - fronts[i]);
    gaps.slice(1).forEach((gap, i) => expect(gap).toBeLessThan(gaps[i] + 0.11));
    expect(gaps[gaps.length - 1]).toBeLessThan(gaps[0] * 0.65);
  });

  it("shows the way round with arrows that stand clear of everything else painted on it", () => {
    for (const along of ARROWS) {
      for (const strip of BOOST_STRIPS) expect(Math.abs(along - strip.along - strip.length / 2), `${along}`).toBeGreaterThan(5);
      expect(along).toBeGreaterThan(5);
      expect(along).toBeLessThan(LAP_LENGTH - 22);
      expect(along < HOP_LINE.from - 3 || along > HOP_LINE.far + 6, `${along}`).toBe(true);
      expect(paintAt(along - 0.3, 0).is(RACE.arrow), `${along}`).toBe(true);
      // Its arms are swept back from its point.
      const arrow = road.filter((face) => face.is(RACE.arrow)).flatMap((face) => face.corners.map((p) => roadNearest(p.x, p.z))).filter((p) => Math.abs(p.along - along) < 4);
      const [middle, arms] = [arrow.filter((p) => Math.abs(p.side) < 0.05), arrow.filter((p) => Math.abs(p.side) > 0.8)].map((points) => Math.max(...points.map((p) => p.along)));
      expect(middle, `${along}`).toBeGreaterThan(arms + 0.5);
    }
    // Never more than fifty metres without one, or without something else that points the way.
    const signs = [...ARROWS, ...BOOST_STRIPS.map((s) => s.along), HOP_LINE.from].sort((a, b) => a - b);
    signs.slice(1).forEach((at, i) => expect(at - signs[i]).toBeLessThan(50));
  });

  it("has a pit lane with a box for Milo's racer, open to the front", () => {
    const at = (x: number, z: number) => seenAt(roadBy({ x, z }), { x, z })[0];
    expect(at(BAY.x, BAY.z).is(RACE.pit)).toBe(true);
    expect(at(BAY.x - 1.7, BAY.z).is(RACE.bay)).toBe(true);
    for (const side of [-1, 1]) expect(at(BAY.x, BAY.z + side * 1.25).is(RACE.bay)).toBe(true);
    expect(at(BAY.x + 1.7, BAY.z).is(RACE.bay)).toBe(false);
    // The lane runs right up to the road.
    expect(at(BAY.x + 6, 49.8)).toBeDefined();
  });

  it("costs little to draw", () => {
    expect(triangles(streets)).toBeLessThan(16000);
    expect(triangles(race)).toBeLessThan(9000);
  });
});

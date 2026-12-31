import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { FORK } from "@/game/logic/fairSite";
import { nearestOnRun, nearestOnWay, RUN_TRACK, runHalf, SHORT_TRACK } from "@/game/world/funfair/run";
import { PATH_HALF, PATHS, START_ARCH } from "@/game/world/funfair/sites";
import { pathDistance } from "@/game/world/funfair/terrain";
import { aheadAlong, bendAt, poseAt } from "@/game/world/track";
import { getWorld } from "@/game/world/worlds";
import { apart } from "@/test/colours";
import { type Face, facesOf, lookingDownOn, runs, triangles } from "@/test/models";
import { ARROWS, boardOf, buildLining, EDGE, edgeAt, PAINT, PATH_BAND, YARD } from "./lining";
import { EDGES, GROUND, LINING, SHORT_WAY } from "./palette";

const FAIR = getWorld("funfair");
let lining: THREE.BufferGeometry;
let faces: Face[];
/** What is painted at a spot, the topmost coat of it, or null where there is none. */
let paintAt: ReturnType<typeof lookingDownOn>;
let order: Map<Face, number>;
let colours: THREE.BufferAttribute;
beforeAll(() => {
  lining = buildLining();
  faces = facesOf(lining);
  paintAt = lookingDownOn(faces);
  order = new Map(faces.map((face, i) => [face, i]));
  colours = lining.toNonIndexed().attributes.color as THREE.BufferAttribute;
});

/** The spot so far along the run and so far to the right of its middle. */
function spotOn(track: typeof RUN_TRACK, along: number, side: number): [number, number] {
  const p = poseAt(track, along);
  return [p.x - p.dirZ * side, p.z + p.dirX * side];
}
/** Whether a face is the sand of a path, in the lanterns' light or out of it; and whether it is part of a path at all. */
const SANDS = [0, 0.25, 0.5, 0.75, 1].map((lit) => new THREE.Color(GROUND.path).lerp(new THREE.Color(GROUND.litPath), lit));
const sandy = (face: Face | null) => face !== null && Math.min(...SANDS.map((sand) => apart(colourOf(face), sand))) < 0.035;
const onPath = (face: Face) => face.is(GROUND.pathEdge) || sandy(face);
const START = nearestOnRun(START_ARCH.x, (START_ARCH.north + START_ARCH.south) / 2)!.along;

describe("the lining of the marble run", () => {
  it("covers the whole channel, all the way round, and nothing outside its painted edges", () => {
    for (let along = 1; along < RUN_TRACK.length; along += 11.3) {
      const half = runHalf("run", along);
      for (const side of [-half + 0.1, -half * 0.55, 0, half * 0.55, half - 0.1]) {
        const [x, z] = spotOn(RUN_TRACK, along, side);
        const near = nearestOnWay("run", x, z)!;
        // On the inside of a tight bend a spot may lie nearer to another part of the run.
        if (Math.abs(aheadAlong(RUN_TRACK, along, near.along)) > 3 && Math.abs(aheadAlong(RUN_TRACK, near.along, along)) > 3) continue;
        expect(paintAt(x, z), `${along.toFixed(0)}, ${side.toFixed(1)}`).not.toBeNull();
      }
    }
    for (const face of faces) {
      if (onPath(face)) continue;
      const near = nearestOnRun(face.middle.x, face.middle.z)!;
      expect(near.distance - runHalf(near.way, near.along)).toBeLessThan(EDGE.out + 0.1);
    }
  });

  it("lies on the ground, a hair above it and under the soft shadow of the ball", () => {
    const at = lining.attributes.position;
    for (let i = 0; i < at.count; i += 7) {
      const over = at.getY(i) - FAIR.groundHeight(at.getX(i), at.getZ(i));
      expect(over).toBeGreaterThan(0.006);
      expect(over).toBeLessThan(0.036);
    }
  });

  it("costs one drawing of no more than twenty-six thousand triangles", () => {
    expect(triangles(lining)).toBeLessThan(26_000);
    expect(lining.attributes.position.count).toBeLessThan(triangles(lining));
  });

  it("is boarded in two tones that take turns, deeper up the sides than in the middle", () => {
    for (const along of [60.2, 120, 199, 380]) {
      const here = boardOf(along);
      const colour = (side: number, far = along) => {
        const [x, z] = spotOn(RUN_TRACK, far, side);
        const face = paintAt(x, z)!;
        const { r, g, b } = colourOf(face);
        return new THREE.Color(r, g, b);
      };
      expect(apart(colour(1.9), LINING.floor[here % 2])).toBeLessThan(0.05);
      expect(apart(colour(runHalf("run", along) - EDGE.in - 0.15), LINING.side[here % 2])).toBeLessThan(0.05);
      expect(boardOf(along + PAINT.board) % 2).not.toBe(here % 2);
    }
  });

  it("has a painted edge on either side, in blocks of a colour and cream, a new colour for each stretch of the lap", () => {
    const seen = new Set<string>();
    for (let along = 4; along < RUN_TRACK.length; along += 6.7) {
      for (const hand of [-1, 1]) {
        const colour = edgeAt(along, hand);
        const [x, z] = spotOn(RUN_TRACK, along, hand * (runHalf("run", along) - 0.05));
        const face = paintAt(x, z);
        if (colour === null) continue;
        seen.add(colour);
        expect(face?.is(colour), `${along.toFixed(0)} ${hand}: ${colour}`).toBe(true);
      }
    }
    expect([...seen].sort()).toEqual([LINING.cream, ...EDGES].sort());
    // Wherever it is, two blocks next to each other are never alike.
    for (let along = 1; along < RUN_TRACK.length; along += PAINT.block) {
      const [a, b] = [edgeAt(along, -1), edgeAt(along + PAINT.block, -1)];
      if (a && b) expect(a === LINING.cream).not.toBe(b === LINING.cream);
    }
  });

  it("leaves its edge open where the short way leaves it and comes in again, and only there", () => {
    // The short way goes straight on where the run swings left, so it leaves on the run's right.
    let open = 0;
    for (let along = 0.5; along < RUN_TRACK.length; along += 1) {
      for (const hand of [-1, 1]) {
        if (edgeAt(along, hand) !== null) continue;
        open++;
        expect(hand).toBe(1);
        const near = Math.min(Math.abs(along - FORK.in), Math.abs(along - FORK.out));
        expect(near).toBeLessThan(26);
      }
    }
    expect(open).toBeGreaterThan(14);
    expect(open).toBeLessThan(60);
  });

  it("shows the way round with arrows down its middle that point the way the race goes, clear of the starting line", () => {
    expect(ARROWS.length).toBeGreaterThan(10);
    for (const tip of ARROWS) {
      const [x, z] = spotOn(RUN_TRACK, tip - 0.5, 0);
      expect(paintAt(x, z)?.is(LINING.arrow), `${tip}`).toBe(true);
      // The arms sweep back from the point: out at the sides there is paint behind it and none ahead.
      for (const side of [-1.3, 1.3]) {
        const [bx, bz] = spotOn(RUN_TRACK, tip - 2.1, side);
        const [ax, az] = spotOn(RUN_TRACK, tip - 0.2, side);
        expect(paintAt(bx, bz)?.is(LINING.arrow), `${tip} behind`).toBe(true);
        expect(paintAt(ax, az)?.is(LINING.arrow), `${tip} ahead`).toBe(false);
      }
      expect(Math.abs(aheadAlong(RUN_TRACK, START, tip))).toBeGreaterThan(6);
    }
  });

  it("has a chequered starting line right across it under the arch", () => {
    const half = runHalf("run", START);
    // Two rows of squares, each dark one with a pale one beside it, before it and behind it.
    const rows = [-0.45, 0.45].map((ahead) => {
      const row: boolean[] = [];
      for (let side = -half + EDGE.in + 0.05; side < half - EDGE.in; side += 0.1) {
        const [x, z] = spotOn(RUN_TRACK, START + ahead, side);
        const face = paintAt(x, z)!;
        expect(face.is(LINING.dark) || face.is(LINING.cream), side.toFixed(1)).toBe(true);
        row.push(face.is(LINING.dark));
      }
      expect(runs(row)).toBe(8);
      return row;
    });
    expect(rows[0][3]).not.toBe(rows[1][3]);
  });

  it("marks both sides of the short way with white dabs all along the grass, and paints no board on it", () => {
    let dabs = 0;
    for (const face of faces) if (face.is(SHORT_WAY.dab)) dabs++;
    expect(dabs).toBeGreaterThan(200);
    for (let along = 22; along < SHORT_TRACK.length - 26; along += 3) {
      const [x, z] = spotOn(SHORT_TRACK, along, 0.6);
      const face = paintAt(x, z);
      if (face) expect(face.is(SHORT_WAY.dab)).toBe(true);
    }
  });

  it("lays sand down every path with a band along either edge, and no band across the sand where two paths meet", () => {
    let looked = 0;
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        const [a, b] = [path[i], path[i + 1]];
        const long = Math.hypot(b.x - a.x, b.z - a.z);
        const [dx, dz] = [(b.x - a.x) / long, (b.z - a.z) / long];
        for (let far = 0.6; far < long; far += 2.3) {
          const at = (side: number): [number, number] => [a.x + dx * far - dz * side, a.z + dz * far + dx * side];
          const run = nearestOnRun(...at(0));
          if (run && run.distance < runHalf(run.way, run.along) + 2) continue;
          looked++;
          for (const side of [-PATH_HALF + 0.1, 0, PATH_HALF - 0.1]) expect(sandy(paintAt(...at(side))), `${at(side)}`).toBe(true);
          for (const side of [-1, 1]) {
            const beside = at(side * (PATH_HALF + PATH_BAND / 2));
            const face = paintAt(...beside);
            // Where another path comes in, its sand goes on over the band.
            expect(face?.is(GROUND.pathEdge) || (sandy(face) && (pathDistance(...beside) < PATH_HALF || Math.hypot(beside[0] - YARD.x, beside[1] - YARD.z) < YARD.radius)), `${beside}`).toBe(true);
          }
        }
      }
    }
    expect(looked).toBeGreaterThan(60);
  });

  it("leads the path to the helter-skelter into a round yard of sand, with the band all round it but where the path comes in", () => {
    const end = PATHS[2][PATHS[2].length - 1];
    for (let t = 0; t <= 1; t += 0.1) expect(sandy(paintAt(end.x + (YARD.x - end.x) * t, end.z + (YARD.z - end.z) * t)), `${t}`).toBe(true);
    for (let k = 0; k < 24; k++) {
      const [x, z] = [YARD.x + Math.cos((k / 12) * Math.PI) * (YARD.radius + PATH_BAND / 2), YARD.z + Math.sin((k / 12) * Math.PI) * (YARD.radius + PATH_BAND / 2)];
      const face = paintAt(x, z);
      expect(face?.is(GROUND.pathEdge) || (sandy(face) && pathDistance(x, z) < PATH_HALF), `${x}, ${z}`).toBe(true);
    }
  });

  it("lays the boards of the run over the path that crosses it", () => {
    for (const z of [53.5, 56, 58.5]) {
      expect(onPath(paintAt(-4, z)!)).toBe(false);
    }
  });

  it("is drawn in stretches short enough to look round in a bend", () => {
    for (let along = 0; along < RUN_TRACK.length; along += 1) {
      const radius = 1 / Math.max(1e-6, Math.abs(bendAt(RUN_TRACK, along, 2)));
      // How far the straight side of a block strays from the curve it stands for.
      expect(PAINT.block ** 2 / (8 * radius)).toBeLessThan(0.08);
    }
  });
});

/** The colour of a face, as it was painted. */
function colourOf(face: Face): THREE.Color {
  const i = order.get(face)! * 3;
  const mixed = new THREE.Color(0, 0, 0);
  for (let k = 0; k < 3; k++) mixed.add(new THREE.Color(colours.getX(i + k), colours.getY(i + k), colours.getZ(i + k)));
  return mixed.multiplyScalar(1 / 3);
}

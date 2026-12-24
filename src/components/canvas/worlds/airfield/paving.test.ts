import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { angleDelta } from "@/game/core/math";
import { MAIN_POINTS, wayOf } from "@/game/world/compass";
import { APRON, BAYS, HANGAR, HANGARS, LAWNS, PATH_HALF, PATHS, RUNWAY } from "@/game/world/airfield/sites";
import { HOME, PARASOLS, TERMINAL_HOUSE } from "@/game/world/airfield/layout";
import { polylineDistance } from "@/game/world/curves";
import { getWorld } from "@/game/world/worlds";
import { type Face, facesOf, lookingDownOn, paintedIn, reads, rightOf, runs, triangles } from "@/test/models";
import { GROUND, PAVING } from "./palette";
import { buildPaving, FLOWER, MARKS, PATH_BAND, PATH_LINES, ROSE, RUNWAY_NUMBERS, STEPPING_STONES, STRIPE, TAXI_LINES, TERRACE } from "./paving";

const FIELD = getWorld("airfield");
let paving: THREE.BufferGeometry;
/** What is painted at a spot, the topmost coat of it, or null where the ground is bare. */
let paintAt: ReturnType<typeof lookingDownOn>;
beforeAll(() => {
  paving = buildPaving();
  paintAt = lookingDownOn(facesOf(paving));
});

const isAny = (face: Face | null, hexes: readonly string[]) => face !== null && hexes.some((hex) => face.is(hex));
const runwayEnds = [RUNWAY.x - RUNWAY.halfLength, RUNWAY.x + RUNWAY.halfLength];
const onRunway = [PAVING.tarmac, PAVING.line, PAVING.rubber, PAVING.taxi];
const onApron = [...PAVING.concrete, PAVING.taxi, PAVING.rose, PAVING.north, PAVING.line, PAVING.petal, PAVING.eye];

describe("the paint on the ground of the airfield", () => {
  it("lies on the ground, a hair above it and under the soft shadows", () => {
    const at = paving.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const over = at.getY(i) - FIELD.groundHeight(at.getX(i), at.getZ(i));
      expect(over).toBeGreaterThan(0.004);
      expect(over).toBeLessThan(0.0395);
    }
  });

  it("faces the sky, and costs one drawing of no more than nine thousand triangles", () => {
    expect(triangles(paving)).toBeLessThan(9_000);
    for (const face of facesOf(paving)) expect(face.looks.y).toBeGreaterThan(0.7);
  });

  it("is laid from the lowest coat to the topmost, for a coat covers whatever was laid before it", () => {
    let last = 0;
    for (const { middle } of facesOf(paving)) {
      const over = middle.y - FIELD.groundHeight(middle.x, middle.z);
      expect(over, `${middle.x}, ${middle.z}`).toBeGreaterThan(last - 0.0005);
      last = Math.max(last, over);
    }
  });
});

describe("the lawns", () => {
  it("are mown in stripes of two greens by turns, all as wide as each other, from one end to the other", () => {
    const [lawn] = LAWNS;
    const row: string[] = [];
    for (let x = lawn.x - lawn.halfLength + 0.1; x < lawn.x + lawn.halfLength; x += 0.2) {
      const face = paintAt(x, RUNWAY.z - RUNWAY.halfWidth - 1.5);
      const tone = GROUND.mown.findIndex((hex) => face?.is(hex));
      if (tone >= 0) row.push(`${tone}`);
    }
    expect(runs(row)).toBe(Math.round((lawn.halfLength * 2) / STRIPE));
    expect(row.length).toBeGreaterThan(550);
    // The stripes go straight on from the one lawn to the other.
    for (const x of [-41, -33.3, 30.2, 44.4]) {
      const [north, south] = [paintAt(x, 2), paintAt(x, 29)];
      const tone = GROUND.mown.find((hex) => north?.is(hex));
      expect(tone, `${x}`).toBeDefined();
      expect(south?.is(tone!), `${x}`).toBe(true);
    }
  });

  it("are laid only where they are to be seen, and not under what is paved", () => {
    const greens = facesOf(paving).filter((face) => isAny(face, GROUND.mown));
    expect(greens.length).toBeGreaterThan(60);
    // Only what is small is laid right over them: the paths, and the flower of a bay.
    const small = [GROUND.path, GROUND.pathEdge, PAVING.petal, PAVING.eye];
    for (const { middle } of greens) expect(isAny(paintAt(middle.x, middle.z), [...GROUND.mown, ...small]), `${middle.x}, ${middle.z}`).toBe(true);
  });

  it("end where the level ground ends", () => {
    const off = (x: number, z: number) => Math.min(...LAWNS.map((l) => Math.hypot(Math.max(0, Math.abs(x - l.x) - l.halfLength), Math.max(0, Math.abs(z - l.z) - l.halfWidth))));
    for (const p of paintedIn(paving, ...GROUND.mown)) expect(off(p.x, p.z), `${p.x}, ${p.z}`).toBeLessThan(0.01);
  });
});

describe("the runway", () => {
  it("is tarmac from end to end and from edge to edge, and no further", () => {
    for (let x = runwayEnds[0] + 0.2; x < runwayEnds[1]; x += 1.7) {
      for (const v of [-0.98, -0.6, -0.1, 0.3, 0.98]) expect(isAny(paintAt(x, RUNWAY.z + RUNWAY.halfWidth * v), onRunway), `${x}, ${v}`).toBe(true);
    }
    const on = (p: THREE.Vector3) => Math.abs(p.x - RUNWAY.x) < RUNWAY.halfLength + 0.01 && Math.abs(p.z - RUNWAY.z) < RUNWAY.halfWidth + 0.01;
    for (const p of paintedIn(paving, PAVING.tarmac, PAVING.rubber)) expect(on(p), `${p.x}, ${p.z}`).toBe(true);
    // The only other white is in the compass rose.
    for (const p of paintedIn(paving, PAVING.line)) expect(on(p) || Math.hypot(p.x - ROSE.x, p.z - ROSE.z) < 3.1, `${p.x}, ${p.z}`).toBe(true);
  });

  it("has at either end the number of the way one sets off there: a tenth of its compass degrees, to be read by whoever rolls that way", () => {
    expect(RUNWAY_NUMBERS.map((n) => n.text)).toEqual(["9", "27"]);
    const white = paintedIn(paving, PAVING.line);
    for (const { text, x, z, yaw, size, weight } of RUNWAY_NUMBERS) {
      const way = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      // Degrees on a compass go clockwise from north, which is -z.
      const degrees = ((Math.atan2(way.x, -way.z) * 180) / Math.PI + 360) % 360;
      expect(degrees / 10).toBeCloseTo(Number(text), 6);
      // It stands where the run begins, not where it ends.
      expect((x - RUNWAY.x) * way.x).toBeLessThan(-RUNWAY.halfLength * 0.6);
      const ink = white.filter((p) => Math.abs(p.x - x) < size / 2 + weight + 0.05 && Math.abs(p.z - z) < size / 2 + weight + 0.6);
      // Somebody who looks along their way over the ground has their right hand where someone looking at a wall that faces them has it.
      expect(reads(ink, rightOf(way.clone().negate()), way, text, { size, weight }), text).toBe(true);
    }
  });

  it("has a broken line down its middle, a whole one along either edge, and a row of bars at each end that is the same on both sides", () => {
    const middle: boolean[] = [];
    for (let x = -MARKS.dashesTo + 0.05; x < MARKS.dashesTo; x += 0.1) middle.push(paintAt(x, RUNWAY.z)?.is(PAVING.line) ?? false);
    expect(middle[0]).toBe(true);
    expect(middle[middle.length - 1]).toBe(true);
    expect(runs(middle)).toBeGreaterThan(14);
    expect(runs(middle) % 2).toBe(1);
    for (const side of [-1, 1]) {
      for (let x = runwayEnds[0] + 1; x < runwayEnds[1] - 1; x += 1.3) {
        const face = paintAt(x, RUNWAY.z + side * (RUNWAY.halfWidth - MARKS.edgeIn));
        expect(isAny(face, [PAVING.line, PAVING.taxi]), `${x}, ${side}`).toBe(true);
      }
    }
    for (const end of [-1, 1]) {
      const bars: boolean[] = [];
      for (let z = -RUNWAY.halfWidth + 1; z <= RUNWAY.halfWidth - 1 + 1e-9; z += 0.05) bars.push(paintAt(RUNWAY.x + end * (RUNWAY.halfLength - 4), RUNWAY.z + z)?.is(PAVING.line) ?? false);
      expect(runs(bars.join("").includes("true") ? bars : [])).toBe(17);
      for (let i = 0; i < bars.length; i++) expect(bars[i]).toBe(bars[bars.length - 1 - i]);
    }
  });

  it("is darker in short streaks where wheels touch down, near either end", () => {
    const streaks = paintedIn(paving, PAVING.rubber);
    expect(streaks.length).toBeGreaterThan(20);
    for (const end of [-1, 1]) expect(streaks.some((p) => p.x * end > 15 && p.x * end < 45)).toBe(true);
    for (const p of streaks) expect(Math.abs(p.x)).toBeGreaterThan(14);
  });
});

describe("the apron", () => {
  it("is paved from the runway to its far side, and on through both hangars and out at their other ends", () => {
    for (let x = APRON.x - APRON.halfLength + 0.3; x < APRON.x + APRON.halfLength; x += 1.9) {
      for (let z = RUNWAY.z + RUNWAY.halfWidth + 0.05; z < APRON.z + APRON.halfWidth; z += 1.6) expect(isAny(paintAt(x, z), onApron), `${x}, ${z}`).toBe(true);
    }
    for (const hangar of HANGARS) {
      for (let x = -HANGAR.halfLength - 1; x <= HANGAR.halfLength + 2; x += 1.1) {
        for (const z of [-HANGAR.radius + 0.5, -2.7, 0.8, HANGAR.radius - 0.5]) expect(isAny(paintAt(hangar.x + Math.sign(hangar.x) * x, hangar.z + z), onApron), `${hangar.id} ${x}, ${z}`).toBe(true);
      }
    }
  });

  it("is laid in slabs of two tones by turns, each about as long as it is wide", () => {
    const along: string[] = [];
    for (let x = -APRON.halfLength + 0.1; x < APRON.halfLength; x += 0.2) {
      const tone = PAVING.concrete.findIndex((hex) => paintAt(x, 25.6)?.is(hex));
      if (tone >= 0) along.push(`${tone}`);
    }
    expect(runs(along)).toBeGreaterThan(6);
    expect(runs(along)).toBeLessThan(12);
  });

  it("has a compass rose in front of the bay: a letter for each main point on the side it names, read from the south, and north in a colour of its own", () => {
    expect(ROSE.letters.map((l) => l.text).sort()).toEqual(MAIN_POINTS.map((point) => point[0].toUpperCase()).sort());
    const [navy, red] = [paintedIn(paving, PAVING.rose), paintedIn(paving, PAVING.north)];
    for (const { text, point, x, z } of ROSE.letters) {
      expect(text).toBe(point[0].toUpperCase());
      expect(wayOf(x - ROSE.x, z - ROSE.z)).toBe(point);
      const ink = (point === "north" ? red : navy).filter((p) => Math.abs(p.x - x) < 0.95 && Math.abs(p.z - z) < 0.95);
      expect(reads(ink, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), text, ROSE), text).toBe(true);
      // Its point reaches out from the middle towards the letter: painted on the side a clock's hand comes from, and white on the other.
      const far = Math.hypot(x - ROSE.x, z - ROSE.z);
      const [ux, uz] = [(x - ROSE.x) / far, (z - ROSE.z) / far];
      for (const [side, colour] of [[-0.12, point === "north" ? PAVING.north : PAVING.rose], [0.12, PAVING.line]] as const) {
        for (const reach of [0.9, 1.5]) expect(paintAt(ROSE.x + ux * reach - uz * side, ROSE.z + uz * reach + ux * side)?.is(colour), `${point} ${reach} ${side}`).toBe(true);
      }
    }
    // All of it is on the apron, between the bay and the runway.
    for (const p of [...navy, ...red]) {
      expect(p.z).toBeGreaterThan(RUNWAY.z + RUNWAY.halfWidth + 1);
      expect(p.z).toBeLessThan(BAYS[0].z - FLOWER.radius);
      expect(Math.abs(p.x)).toBeLessThan(APRON.halfLength);
    }
  });

  it("has yellow lines to roll along: from the bay to the runway both ways, and through the middle of both hangars", () => {
    const yellow = (x: number, z: number) => paintAt(x, z)?.is(PAVING.taxi) ?? false;
    for (const hangar of HANGARS) for (const x of [-7, -2, 3, 8]) expect(yellow(hangar.x + x, hangar.z), hangar.id).toBe(true);
    let steps = 0;
    for (const line of TAXI_LINES) {
      for (let i = 0; i + 1 < line.length; i++) {
        steps++;
        expect(yellow((line[i].x + line[i + 1].x) / 2, (line[i].z + line[i + 1].z) / 2), `${line[i].x}, ${line[i].z}`).toBe(true);
        // It bends gently: a plane has no tight corners.
        if (i > 0) {
          const [a, b, c] = [line[i - 1], line[i], line[i + 1]];
          const [inX, inZ, outX, outZ] = [b.x - a.x, b.z - a.z, c.x - b.x, c.z - b.z];
          expect((inX * outX + inZ * outZ) / (Math.hypot(inX, inZ) * Math.hypot(outX, outZ))).toBeGreaterThan(0.95);
        }
      }
    }
    expect(steps).toBeGreaterThan(12);
    // One of them ends on the runway going west, one going east.
    const ends = TAXI_LINES.map((line) => ({ end: line[line.length - 1], before: line[line.length - 2] })).filter(({ end }) => Math.abs(end.z - RUNWAY.z) < 1.5);
    expect(ends.map(({ end, before }) => Math.sign(end.x - before.x)).sort()).toEqual([-1, 1]);
  });
});

describe("the flowers that mark where Buttercup waits", () => {
  it("lies in the middle of every bay, five petals round an eye, and reaches out from under her", () => {
    expect(FLOWER.radius).toBeGreaterThan(2.4);
    for (const bay of BAYS) {
      expect(paintAt(bay.x, bay.z)?.is(PAVING.eye), bay.id).toBe(true);
      // The eye is round, and the petals come out from under it.
      for (let i = 0; i < 60; i++) {
        const [x, z] = [Math.sin((i / 30) * Math.PI), Math.cos((i / 30) * Math.PI)];
        expect(paintAt(bay.x + x * (FLOWER.eye - 0.04), bay.z + z * (FLOWER.eye - 0.04))?.is(PAVING.eye), `${bay.id} ${i}`).toBe(true);
      }
      for (let i = 0; i < FLOWER.petals; i++) {
        const way = bay.yaw + (i / FLOWER.petals) * Math.PI * 2;
        expect(paintAt(bay.x + Math.sin(way) * (FLOWER.eye + 0.04), bay.z + Math.cos(way) * (FLOWER.eye + 0.04))?.is(PAVING.petal), `${bay.id} ${i}`).toBe(true);
      }
      const round: boolean[] = [];
      for (let i = 0; i < 360; i++) {
        const angle = (i / 180) * Math.PI;
        round.push(paintAt(bay.x + Math.sin(angle) * (FLOWER.radius - 0.35), bay.z + Math.cos(angle) * (FLOWER.radius - 0.35))?.is(PAVING.petal) ?? false);
      }
      // Going all the way round, a run may be cut in two where one starts.
      expect(Math.floor(runs(round) / 2), bay.id).toBe(5);
    }
    for (const p of paintedIn(paving, PAVING.petal, PAVING.eye)) expect(Math.min(...BAYS.map((bay) => Math.hypot(p.x - bay.x, p.z - bay.z)))).toBeLessThan(FLOWER.radius + 0.01);
  });

  it("points a petal the way she faces", () => {
    for (const bay of BAYS) {
      const [x, z] = [bay.x + Math.sin(bay.yaw) * (FLOWER.radius - 0.1), bay.z + Math.cos(bay.yaw) * (FLOWER.radius - 0.1)];
      expect(paintAt(x, z)?.is(PAVING.petal), bay.id).toBe(true);
    }
  });
});

describe("the paths", () => {
  it("bend softly, and keep to the way that was laid out for them", () => {
    expect(PATH_LINES.length).toBe(PATHS.length);
    let bends = 0;
    PATH_LINES.forEach((line, i) => {
      const path = PATHS[i];
      expect(line[0]).toEqual(path[0]);
      expect(line[line.length - 1]).toEqual(path[path.length - 1]);
      for (const p of line) expect(polylineDistance(path, p.x, p.z), `${p.x}, ${p.z}`).toBeLessThan(0.5);
      for (const p of path) expect(polylineDistance(line, p.x, p.z), `${p.x}, ${p.z}`).toBeLessThan(0.5);
      for (let k = 1; k + 1 < line.length; k++) {
        const turn = Math.abs(angleDelta(Math.atan2(line[k].x - line[k - 1].x, line[k].z - line[k - 1].z), Math.atan2(line[k + 1].x - line[k].x, line[k + 1].z - line[k].z)));
        if (turn > 0.02) bends++;
        expect(turn, `${line[k].x}, ${line[k].z}`).toBeLessThan(0.27);
      }
    });
    expect(bends).toBeGreaterThan(30);
  });

  it("are sand with a darker band along either edge, and no band lies across the sand where two of them meet", () => {
    let looked = 0;
    for (const path of PATH_LINES) {
      for (let i = 0; i + 1 < path.length; i++) {
        const [a, b] = [path[i], path[i + 1]];
        const long = Math.hypot(b.x - a.x, b.z - a.z);
        const [dx, dz] = [(b.x - a.x) / long, (b.z - a.z) / long];
        for (let far = Math.min(0.6, long / 2); far < long; far += 2.3) {
          const at = (side: number): [number, number] => [a.x + dx * far - dz * side, a.z + dz * far + dx * side];
          const paved = isAny(paintAt(...at(0)), [PAVING.tarmac, PAVING.line, ...PAVING.concrete]);
          if (paved) continue;
          looked++;
          for (const side of [-PATH_HALF + 0.1, 0, PATH_HALF - 0.1]) expect(paintAt(...at(side))?.is(GROUND.path), `${at(side)}`).toBe(true);
          for (const side of [-1, 1]) {
            const face = paintAt(...at(side * (PATH_HALF + PATH_BAND / 2)));
            expect(isAny(face, [GROUND.pathEdge, GROUND.path, ...PAVING.concrete, PAVING.tarmac]), `${at(side)}`).toBe(true);
          }
        }
      }
    }
    expect(looked).toBeGreaterThan(110);
  });

  it("go under the apron and the runway, not over them", () => {
    for (const p of [[0, 25.7], [0.8, 25.5], [10, -14.7], [10.9, -14.6]] as const) expect(isAny(paintAt(p[0], p[1]), [...PAVING.concrete, PAVING.tarmac, PAVING.line]), `${p}`).toBe(true);
  });
});

describe("the terrace of the terminal", () => {
  it("is laid in warm tiles by turns, from under the front of the house to the path, with room for both parasols", () => {
    const front = TERMINAL_HOUSE.z + TERMINAL_HOUSE.halfWidth;
    expect(TERRACE.north).toBeLessThan(front);
    for (const { x, z } of PARASOLS) {
      expect(Math.min(x - TERRACE.west, TERRACE.east - x)).toBeGreaterThan(1.9);
      expect(isAny(paintAt(x + 0.2, z), PAVING.tiles), `${x}`).toBe(true);
    }
    // Whoever comes out of the door walks to the path without stepping on the grass.
    for (let z = front + 0.1; z < 46; z += 0.2) expect(isAny(paintAt(TERMINAL_HOUSE.x + 0.1, z), [...PAVING.tiles, PAVING.tileEdge, GROUND.path, GROUND.pathEdge]), `${z}`).toBe(true);
    const along: string[] = [];
    for (let x = TERRACE.west + 0.6; x < TERRACE.east - 0.5; x += 0.1) along.push(`${PAVING.tiles.findIndex((hex) => paintAt(x, 41)?.is(hex))}`);
    expect(new Set(along)).toEqual(new Set(["0", "1"]));
    expect(runs(along)).toBeGreaterThan(7);
    for (const x of [TERRACE.west + 0.08, TERRACE.east - 0.08]) expect(paintAt(x, 41)?.is(PAVING.tileEdge)).toBe(true);
  });
});

describe("the stepping stones", () => {
  it("lead from the path to the porch of Milo's home, no further apart than he steps", () => {
    const path = PATH_LINES[0];
    const [first, last] = [STEPPING_STONES[0], STEPPING_STONES[STEPPING_STONES.length - 1]];
    expect(polylineDistance(path, first.x, first.z)).toBeLessThan(PATH_HALF + 1.1);
    expect(Math.hypot(last.x - HOME.x, last.z - HOME.z)).toBeLessThan(HOME.radius + 0.7);
    // Out of his door he looks straight along them.
    expect(Math.abs(angleDelta(HOME.yaw, Math.atan2(first.x - HOME.x, first.z - HOME.z)))).toBeLessThan(0.25);
    STEPPING_STONES.forEach(({ x, z }, i) => {
      expect(paintAt(x, z)?.is(PAVING.stone), `${x}, ${z}`).toBe(true);
      if (i === 0) return;
      const before = STEPPING_STONES[i - 1];
      expect(Math.hypot(x - before.x, z - before.z)).toBeGreaterThan(0.8);
      expect(Math.hypot(x - before.x, z - before.z)).toBeLessThan(1.3);
    });
  });
});

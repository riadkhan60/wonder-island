import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { KART } from "@/game/logic/kart";
import { SKITTLES } from "@/game/logic/kartSkittles";
import { CIRCUIT_TRACK, GATE_ROWS, GRID, LAP_LENGTH, LAP_MARKS, roadSpot } from "@/game/world/canyon/circuit";
import { bayX } from "@/game/world/canyon/layout";
import { CAR_PARK, CIRCUIT, JUMP_STRIP, KART_BAY, PAVED, PIT_LANE, SKITTLE_LANE, jumpLineX, jumpPadX } from "@/game/world/canyon/sites";
import { BASE_HEIGHT, drivingSurface } from "@/game/world/canyon/terrain";
import { aheadAlong, bendAt } from "@/game/world/track";
import { BLOB_SHADOW_LIFT } from "../../lib/materials";
import { flatGlyph } from "../../minigames/glyphs";
import { ROAD } from "./palette";
import {
  buildCarPark,
  buildCircuit,
  buildJumpStrip,
  buildPitLane,
  buildRoads,
  buildSkittleLane,
  CIRCUIT_ARROWS,
  JUMP_PAINT,
  KART_BOX,
  kerbed,
  LANE_PAINT,
  PAINT_LIFT,
  PARK_PAINT,
  ROAD_LIFT,
  ROAD_MARKS,
} from "./roads";

const HALF = CIRCUIT.halfWidth;
const TARMAC_TOP = BASE_HEIGHT + ROAD_LIFT;
const PAINT_TOP = TARMAC_TOP + PAINT_LIFT;
const SKITTLE_RECT = PAVED[2];

const triangles = (geometry: THREE.BufferGeometry) => geometry.attributes.position.count / 3;

/** What is painted at a spot: its colour and how high it lies. */
interface Dab {
  colour: string;
  height: number;
}

interface Flat {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  cx: number;
  cz: number;
  height: number;
  colour: string;
}

/** The flat triangles of a piece of road, each with its one colour. */
function flats(geometry: THREE.BufferGeometry): Flat[] {
  const positions = geometry.attributes.position;
  const colours = geometry.attributes.color;
  const colour = new THREE.Color();
  const list: Flat[] = [];
  for (let i = 0; i < positions.count; i += 3) {
    list.push({
      ax: positions.getX(i),
      az: positions.getZ(i),
      bx: positions.getX(i + 1),
      bz: positions.getZ(i + 1),
      cx: positions.getX(i + 2),
      cz: positions.getZ(i + 2),
      height: positions.getY(i),
      colour: `#${colour.setRGB(colours.getX(i), colours.getY(i), colours.getZ(i)).getHexString()}`,
    });
  }
  return list;
}

const SQUARE = 2;
const squareOf = (v: number) => Math.floor(v / SQUARE);

/** A way to ask what is painted at any spot of a piece of road: the topmost paint there, or null on bare ground. */
function painter(geometry: THREE.BufferGeometry): (x: number, z: number) => Dab | null {
  const squares = new Map<string, Flat[]>();
  for (const flat of flats(geometry)) {
    for (const key of squaresOf(flat)) {
      const list = squares.get(key);
      if (list) list.push(flat);
      else squares.set(key, [flat]);
    }
  }
  return (x, z) => {
    let top: Flat | null = null;
    for (const flat of squares.get(`${squareOf(x)},${squareOf(z)}`) ?? []) {
      const d = (flat.bz - flat.cz) * (flat.ax - flat.cx) + (flat.cx - flat.bx) * (flat.az - flat.cz);
      const u = ((flat.bz - flat.cz) * (x - flat.cx) + (flat.cx - flat.bx) * (z - flat.cz)) / d;
      const v = ((flat.cz - flat.az) * (x - flat.cx) + (flat.ax - flat.cx) * (z - flat.cz)) / d;
      if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
      if (!top || flat.height > top.height) top = flat;
    }
    return top && { colour: top.colour, height: top.height };
  };
}

/** The squares a flat triangle touches. */
function squaresOf(flat: Flat): string[] {
  const keys: string[] = [];
  for (let ix = squareOf(Math.min(flat.ax, flat.bx, flat.cx)); ix <= squareOf(Math.max(flat.ax, flat.bx, flat.cx)); ix++) {
    for (let iz = squareOf(Math.min(flat.az, flat.bz, flat.cz)); iz <= squareOf(Math.max(flat.az, flat.bz, flat.cz)); iz++) keys.push(`${ix},${iz}`);
  }
  return keys;
}

/** Whether two flat triangles lie over each other by more than a hair: sharing an edge or a corner does not count. */
function overlapping(a: Flat, b: Flat): boolean {
  const HAIR = 1e-3;
  const cornersOf = (flat: Flat): [number, number][] => [
    [flat.ax, flat.az],
    [flat.bx, flat.bz],
    [flat.cx, flat.cz],
  ];
  const pa = cornersOf(a);
  const pb = cornersOf(b);
  for (const [p, q] of [
    [pa, pb],
    [pb, pa],
  ]) {
    for (let i = 0; i < 3; i++) {
      const [x0, z0] = p[i];
      const [x1, z1] = p[(i + 1) % 3];
      const [x2, z2] = p[(i + 2) % 3];
      // The line along one edge: the triangles are apart if the other one is wholly beyond it, or only a hair over it.
      const length = Math.hypot(x1 - x0, z1 - z0);
      const nx = (z1 - z0) / length;
      const nz = (x0 - x1) / length;
      const inward = Math.sign((x2 - x0) * nx + (z2 - z0) * nz);
      const deepest = Math.max(...q.map(([x, z]) => inward * ((x - x0) * nx + (z - z0) * nz)));
      if (deepest < HAIR) return false;
    }
  }
  return true;
}

/** The colour at a spot, or "bare" where nothing is painted. */
const colourAt = (paint: (x: number, z: number) => Dab | null, x: number, z: number) => paint(x, z)?.colour ?? "bare";

/** How far apart two places on the lap are, the short way round. */
const lapGap = (a: number, b: number) => Math.abs(aheadAlong(CIRCUIT_TRACK, a, b));

/** Stretches of the lap, as [from, to]: its bends, and the straights between them, each without its last two metres at either end. */
function stretches(): { bends: [number, number][]; straights: [number, number][] } {
  const STEP = 0.25;
  const TRIM = 2;
  const bent = (along: number) => Math.abs(bendAt(CIRCUIT_TRACK, along)) > 0.02;
  // The lap starts in the middle of a straight.
  expect(bent(0)).toBe(false);
  const bends: [number, number][] = [];
  let from: number | null = null;
  for (let along = 0; along <= LAP_LENGTH; along += STEP) {
    if (bent(along) && from === null) from = along;
    if (!bent(along) && from !== null) {
      bends.push([from, along - STEP]);
      from = null;
    }
  }
  const straights: [number, number][] = bends.map(([, end], i) => [end, i + 1 < bends.length ? bends[i + 1][0] : bends[0][0] + LAP_LENGTH]);
  const trim = ([a, b]: [number, number]): [number, number] => [a + TRIM, b - TRIM];
  return { bends: bends.map(trim), straights: straights.map(trim).filter(([a, b]) => b > a) };
}

/** Places along a stretch, a step apart. */
function along([from, to]: [number, number], step: number): number[] {
  const list: number[] = [];
  for (let s = from; s <= to; s += step) list.push(s);
  return list;
}

/** True where the road is plain: away from the start line, the grid behind it and the stripes a lap is counted by. */
function plainRoad(s: number): boolean {
  const fromLine = aheadAlong(CIRCUIT_TRACK, 0, s);
  if (fromLine > GRID_BACK && fromLine < 1.5) return false;
  return LAP_MARKS.slice(1).every((mark) => lapGap(mark, s) > ROAD_MARKS.stripe / 2 + 0.3);
}

/** How far before the start line the grid begins: behind the karts of its back row. */
const GRID_BACK = GRID[GRID.length - 1].along - 1.6;

/** True on or just beside one of the arrows painted in the lanes: within an arrow's length along the road and its width across its lane. */
function onAnArrow(s: number, side: number): boolean {
  const { along: places, lane, back, out, thick } = CIRCUIT_ARROWS;
  if (Math.abs(Math.abs(side) - lane) > out + 0.2) return false;
  return places.some((tip) => {
    const toTip = aheadAlong(CIRCUIT_TRACK, s, tip);
    return toTip > -0.2 && toTip < back + thick + 0.2;
  });
}

/** The colours met going along something, as runs: each colour and how far it goes on for. */
function runs(samples: readonly { at: number; colour: string }[]): { colour: string; length: number }[] {
  const list: { colour: string; from: number; to: number }[] = [];
  for (const sample of samples) {
    const last = list[list.length - 1];
    if (last && last.colour === sample.colour) last.to = sample.at;
    else list.push({ colour: sample.colour, from: sample.at, to: sample.at });
  }
  return list.map((run, i) => ({ colour: run.colour, length: (i + 1 < list.length ? list[i + 1].from : run.to) - run.from }));
}

/** The corners of the triangles in one colour that `where` lets through, measured from (dx, dz). */
function shape(geometry: THREE.BufferGeometry, colour: string, where: (x: number, z: number) => boolean, dx = 0, dz = 0): [number, number][] {
  const corners: [number, number][] = [];
  for (const flat of flats(geometry)) {
    if (flat.colour !== colour || !where((flat.ax + flat.bx + flat.cx) / 3, (flat.az + flat.bz + flat.cz) / 3)) continue;
    corners.push([flat.ax - dx, flat.az - dz], [flat.bx - dx, flat.bz - dz], [flat.cx - dx, flat.cz - dz]);
  }
  return corners;
}

/** The corners of a letter or number as `flatGlyph` paints it round the origin. */
function written(text: string, size: number, weight: number): [number, number][] {
  const positions = flatGlyph(text, size, weight).attributes.position;
  return Array.from({ length: positions.count }, (_, i) => [positions.getX(i), positions.getZ(i)]);
}

/**
 * What a painted shape is known by, whatever order its corners come in: how
 * many there are, the box round them, and where they lie on the whole (their
 * middle, their spread each way and how they lean).
 */
function known(corners: readonly [number, number][]): number[] {
  const n = corners.length;
  const xs = corners.map(([x]) => x);
  const zs = corners.map(([, z]) => z);
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  return [
    n,
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...zs),
    Math.max(...zs),
    sum(xs) / n,
    sum(zs) / n,
    sum(xs.map((x) => x * x)) / n,
    sum(zs.map((z) => z * z)) / n,
    sum(corners.map(([x, z]) => x * z)) / n,
  ];
}

/** Checks that what is painted is the same shape as what should be. */
function expectSameShape(painted: readonly [number, number][], wanted: readonly [number, number][], what: string): void {
  expect(painted.length, `${what}: corners`).toBe(wanted.length);
  expect(wanted.length).toBeGreaterThan(0);
  const a = known(painted);
  const b = known(wanted);
  a.forEach((value, i) => expect(Math.abs(value - b[i]), `${what}: measure ${i}`).toBeLessThan(2e-4));
}

describe("the roads of Turbo Canyon, all in one piece", () => {
  const roads = buildRoads();

  it("lies level on the desert floor: just above the ground, and under the soft shadow of whoever stands on it", () => {
    expect(ROAD_LIFT).toBeGreaterThanOrEqual(0.015);
    expect(PAINT_LIFT).toBeGreaterThanOrEqual(0.008);
    expect(ROAD_LIFT + PAINT_LIFT).toBeLessThanOrEqual(BLOB_SHADOW_LIFT - 0.005);
    const positions = roads.attributes.position;
    const heights = new Set<number>();
    for (let i = 0; i < positions.count; i++) heights.add(Math.round(positions.getY(i) * 1e5) / 1e5);
    expect([...heights].sort()).toEqual([TARMAC_TOP, PAINT_TOP].map((h) => Math.round(h * 1e5) / 1e5));
  });

  it("faces the sky everywhere, with no sliver of a triangle", () => {
    const normals = roads.attributes.normal;
    for (let i = 0; i < normals.count; i++) {
      if (normals.getX(i) !== 0 || normals.getY(i) !== 1 || normals.getZ(i) !== 0) throw new Error(`corner ${i} does not face up`);
    }
    for (const flat of flats(roads)) {
      // Twice the area of the triangle, more than nothing when its corners go round the way that shows it from above.
      const up = (flat.bz - flat.az) * (flat.cx - flat.ax) - (flat.bx - flat.ax) * (flat.cz - flat.az);
      if (!(up > 1e-4)) throw new Error(`a triangle at (${flat.ax.toFixed(2)}, ${flat.az.toFixed(2)}) is a sliver or faces down: ${up}`);
    }
  });

  it("covers everything a kart is fast on, and no sand", () => {
    const paint = painter(roads);
    const fast = (x: number, z: number) => drivingSurface(x, z) === "road";
    const EDGE = 0.15;
    const wrong: string[] = [];
    let onRoad = 0;
    for (let x = -94.95; x < 95; x += 0.8) {
      for (let z = -94.95; z < 95; z += 0.8) {
        const here = fast(x, z);
        // The very edge is left out, where a ribbon of flat pieces and a round bend differ by a finger's width.
        if (fast(x + EDGE, z) !== here || fast(x - EDGE, z) !== here || fast(x, z + EDGE) !== here || fast(x, z - EDGE) !== here) continue;
        if (here) onRoad++;
        if ((paint(x, z) !== null) !== here) wrong.push(`(${x.toFixed(2)}, ${z.toFixed(2)}) is ${here ? "road left bare" : "sand painted over"}`);
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
    expect(onRoad).toBeGreaterThan(7000);
  });

  it("never paints one colour over another at the same height, where the two would flicker", () => {
    const squares = new Map<string, Flat[]>();
    for (const flat of flats(roads)) {
      for (const key of squaresOf(flat)) {
        const list = squares.get(key);
        if (list) list.push(flat);
        else squares.set(key, [flat]);
      }
    }
    const clashes: string[] = [];
    for (const list of squares.values()) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          if (a.colour === b.colour || Math.abs(a.height - b.height) > 1e-6 || !overlapping(a, b)) continue;
          clashes.push(`${a.colour} and ${b.colour} at (${a.ax.toFixed(2)}, ${a.az.toFixed(2)})`);
        }
      }
    }
    expect(clashes.slice(0, 5)).toEqual([]);
    // (The check itself can tell: two halves of a square share an edge, and a triangle lies over itself.)
    const half = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number): Flat => ({ ax, az, bx, bz, cx, cz, height: 0, colour: "" });
    expect(overlapping(half(0, 0, 1, 0, 1, 1), half(0, 0, 1, 1, 0, 1))).toBe(false);
    expect(overlapping(half(0, 0, 1, 0, 1, 1), half(0, 0, 1, 0, 1, 1))).toBe(true);
    expect(overlapping(half(0, 0, 1, 0, 1, 1), half(0.5, 0.2, 3, 0.2, 3, 2))).toBe(true);
    expect(overlapping(half(0, 0, 1, 0, 1, 1), half(1, 0, 2, 0, 2, 1))).toBe(false);
  });

  it("is cheap to draw: one piece of a few thousand flat triangles", () => {
    expect(roads.index).toBeNull();
    expect(triangles(roads)).toBeLessThan(8000);
    expect(triangles(roads)).toBe(triangles(buildCircuit()) + triangles(buildPitLane()) + triangles(buildJumpStrip()) + triangles(buildCarPark()) + triangles(buildSkittleLane()));
  });

  it("is painted only in the road's own colours, each triangle in one", () => {
    const own = new Set<string>([ROAD.tarmac, ROAD.line, ROAD.grid, ROAD.kerbRed, ROAD.kerbWhite, ROAD.dash, ROAD.dark, ROAD.pit, ROAD.bay, ...ROAD.pads]);
    const colours = roads.attributes.color;
    for (let i = 0; i < colours.count; i += 3) {
      for (const k of [1, 2]) {
        if (colours.getX(i + k) !== colours.getX(i) || colours.getY(i + k) !== colours.getY(i) || colours.getZ(i + k) !== colours.getZ(i)) throw new Error(`triangle ${i / 3} is in more than one colour`);
      }
    }
    expect([...new Set(flats(roads).map((flat) => flat.colour))].filter((colour) => !own.has(colour))).toEqual([]);
  });
});

describe("the circuit", () => {
  const circuit = buildCircuit();
  const paint = painter(circuit);
  const at = (s: number, side: number) => {
    const spot = roadSpot(s, side);
    return colourAt(paint, spot.x, spot.z);
  };
  const { bends, straights } = stretches();

  it("has nine bends, and straights between them", () => {
    expect(bends).toHaveLength(9);
    expect(straights.length).toBeGreaterThanOrEqual(8);
  });

  it("is tarmac where the karts race, all the way round", () => {
    for (let s = 0; s < LAP_LENGTH; s += 0.7) {
      if (!plainRoad(s)) continue;
      for (const side of [-3.8, -2.6, -1.2, 1.2, 2.6, 3.8]) if (!onAnArrow(s, side)) expect(at(s, side), `${s.toFixed(1)} round, ${side} across`).toBe(ROAD.tarmac);
    }
  });

  it("has a white line along each edge of every straight, and tarmac right beside it", () => {
    for (const straight of straights) {
      for (const s of along(straight, 0.6)) {
        if (!plainRoad(s)) continue;
        for (const edge of [-1, 1]) {
          expect(at(s, edge * (HALF - 0.05)), `the edge at ${s.toFixed(1)}`).toBe(ROAD.line);
          expect(at(s, edge * (HALF - ROAD_MARKS.line + 0.05)), `the line at ${s.toFixed(1)}`).toBe(ROAD.line);
          expect(at(s, edge * (HALF - ROAD_MARKS.line - 0.05)), `beside the line at ${s.toFixed(1)}`).toBe(ROAD.tarmac);
        }
      }
    }
  });

  it("has kerbs of red and white blocks along both edges of every bend", () => {
    const kerb = [ROAD.kerbRed, ROAD.kerbWhite];
    for (const bend of bends) {
      for (const edge of [-1, 1]) {
        const outer = along(bend, 0.05).map((s) => ({ at: s, colour: at(s, edge * (HALF - 0.05)) }));
        for (const sample of outer) {
          expect(kerb, `the edge at ${sample.at.toFixed(2)}`).toContain(sample.colour);
          // A block is one colour right across the kerb, and the tarmac begins where the kerb ends.
          expect(at(sample.at, edge * (HALF - ROAD_MARKS.kerb + 0.05)), `the kerb at ${sample.at.toFixed(2)}`).toBe(sample.colour);
          // (Two of the stripes a lap is counted by cross the road in a bend, from kerb to kerb.)
          if (plainRoad(sample.at)) expect(at(sample.at, edge * (HALF - ROAD_MARKS.kerb - 0.05)), `beside the kerb at ${sample.at.toFixed(2)}`).toBe(ROAD.tarmac);
        }
        const blocks = runs(outer);
        expect(blocks.length, `blocks round the bend at ${bend[0].toFixed(0)}`).toBeGreaterThanOrEqual(5);
        // The first and the last are cut short by where the looking begins and ends.
        for (const block of blocks.slice(1, -1)) expect(Math.abs(block.length - ROAD_MARKS.block), `a block of the bend at ${bend[0].toFixed(0)}`).toBeLessThan(0.11);
        blocks.slice(1).forEach((block, i) => expect(block.colour).not.toBe(blocks[i].colour));
      }
    }
  });

  it("says where its kerbs are: round every bend and along no straight", () => {
    for (const bend of bends) for (const s of along(bend, 0.5)) expect(kerbed(s), `${s.toFixed(1)} round`).toBe(true);
    for (const straight of straights) for (const s of along(straight, 0.5)) expect(kerbed(s), `${s.toFixed(1)} round`).toBe(false);
    // And the same a lap on, or a lap back.
    expect(kerbed(bends[0][0] + LAP_LENGTH)).toBe(true);
    expect(kerbed(bends[0][0] - LAP_LENGTH)).toBe(true);
  });

  it("draws its kerbs wider than its lines, its lines bold enough to see on a small screen, and its blocks about as long as a kart", () => {
    expect(ROAD_MARKS.line).toBeGreaterThanOrEqual(0.3);
    expect(ROAD_MARKS.kerb).toBeGreaterThanOrEqual(ROAD_MARKS.line * 1.8);
    expect(ROAD_MARKS.kerb).toBeLessThanOrEqual(1.2);
    expect(ROAD_MARKS.block).toBeGreaterThan(1.2);
    expect(ROAD_MARKS.block).toBeLessThan(1.8);
    // A whole number of blocks goes round the lap, in fours: a dash of two and a gap of two.
    expect(LAP_LENGTH / ROAD_MARKS.block / 4).toBeCloseTo(Math.round(LAP_LENGTH / ROAD_MARKS.block / 4), 6);
  });

  it("is dashed down the middle in yellow, bends and all, each dash as long as the gap after it", () => {
    const samples: { at: number; colour: string }[][] = [[]];
    for (let s = 0; s < LAP_LENGTH; s += 0.05) {
      if (plainRoad(s)) samples[samples.length - 1].push({ at: s, colour: at(s, 0) });
      else if (samples[samples.length - 1].length > 0) samples.push([]);
    }
    let dashes = 0;
    for (const stretch of samples) {
      const marks = runs(stretch);
      marks.slice(1).forEach((mark, i) => expect(mark.colour).not.toBe(marks[i].colour));
      for (const mark of marks.slice(1, -1)) {
        expect([ROAD.dash, ROAD.tarmac]).toContain(mark.colour);
        expect(Math.abs(mark.length - 2 * ROAD_MARKS.block), `a ${mark.colour === ROAD.dash ? "dash" : "gap"}`).toBeLessThan(0.11);
        if (mark.colour === ROAD.dash) dashes++;
      }
    }
    expect(dashes).toBeGreaterThan(55);
    // Right up to the starting grid: the last whole dash there is room for behind its last karts.
    const lastKart = LAP_LENGTH + GRID[GRID.length - 1].along;
    const lastDash = Math.max(...samples.flat().filter((sample) => sample.colour === ROAD.dash && sample.at < lastKart).map((sample) => sample.at));
    expect(lastKart - lastDash).toBeGreaterThan(1);
    expect(lastKart - lastDash).toBeLessThan(ROAD_MARKS.gridBehind + 4 * ROAD_MARKS.block);
    expect(ROAD_MARKS.gridBehind).toBeLessThan(2);
    // A dash is a stripe, not a lane: narrow, with tarmac close on either side.
    expect(ROAD_MARKS.dash).toBeGreaterThanOrEqual(0.3);
    expect(ROAD_MARKS.dash).toBeLessThanOrEqual(0.6);
    const dashed = samples.flat().find((sample) => sample.colour === ROAD.dash)!;
    for (const side of [-1, 1]) {
      expect(at(dashed.at, side * (ROAD_MARKS.dash / 2 - 0.03))).toBe(ROAD.dash);
      expect(at(dashed.at, side * (ROAD_MARKS.dash / 2 + 0.03))).toBe(ROAD.tarmac);
    }
  });

  it("has a chequered start line right across it, two squares deep", () => {
    const squares = HALF * 2;
    for (const [row, s] of [-0.5, 0.5].entries()) {
      for (let column = 0; column < squares; column++) {
        const spot = roadSpot(s * ROAD_MARKS.chequer, (column + 0.5 - squares / 2) * ROAD_MARKS.chequer);
        const dab = paint(spot.x, spot.z)!;
        expect(dab.colour, `square ${column} of row ${row}`).toBe((row + column) % 2 === 0 ? ROAD.dark : ROAD.line);
        expect(dab.height).toBeCloseTo(PAINT_TOP, 5);
      }
    }
    expect(ROAD_MARKS.chequer * squares).toBeCloseTo(HALF * 2, 6);
    // Plain road before it and after it.
    for (const s of [-ROAD_MARKS.chequer - 0.2, ROAD_MARKS.chequer + 0.2]) expect(at(s, 2.6)).toBe(ROAD.tarmac);
  });

  it("has a white stripe across it at each of the other places a lap is counted", () => {
    expect(ROAD_MARKS.stripe).toBeGreaterThanOrEqual(0.5);
    for (const mark of LAP_MARKS.slice(1)) {
      for (const side of [-3.8, -2, 0, 2, 3.8]) {
        const spot = roadSpot(mark, side);
        const dab = paint(spot.x, spot.z)!;
        expect(dab.colour, `the stripe at ${mark.toFixed(1)}, ${side} across`).toBe(ROAD.line);
        expect(dab.height).toBeCloseTo(PAINT_TOP, 5);
        expect(at(mark - ROAD_MARKS.stripe / 2 + 0.05, side)).toBe(ROAD.line);
        expect(at(mark + ROAD_MARKS.stripe / 2 - 0.05, side)).toBe(ROAD.line);
      }
      for (const off of [-1, 1]) expect(at(mark + off * (ROAD_MARKS.stripe / 2 + 0.15), 2), `beside the stripe at ${mark.toFixed(1)}`).toBe(ROAD.tarmac);
    }
  });

  it("shows the way round with a big white arrow in each lane, pointing the way the karts race, every so often all the way round", () => {
    const { along: places, lane, back, out, thick } = CIRCUIT_ARROWS;
    // Big enough to read from behind a kart at speed, and inside its lane: clear of the dashes down the middle and of the kerbs.
    expect(back + thick).toBeGreaterThanOrEqual(2);
    expect(out).toBeGreaterThanOrEqual(1);
    expect(lane - out).toBeGreaterThanOrEqual(ROAD_MARKS.dash / 2 + 0.3);
    expect(lane + out).toBeLessThanOrEqual(HALF - ROAD_MARKS.kerb - 0.3);
    // A child who has turned round never has far to go to the next one, or to the grid, whose places show the way as well.
    const spots = [...places].sort((a, b) => a - b);
    expect(spots.length).toBeGreaterThanOrEqual(10);
    // The grid runs from its back row to the line.
    const gridFrom = LAP_LENGTH + GRID[GRID.length - 1].along;
    const signs = [...spots, gridFrom].sort((a, b) => a - b);
    signs.forEach((sign, i) => {
      const next = signs[(i + 1) % signs.length];
      // From the back of the grid the way is shown all the way to the line: it is how far on from there the next arrow is that counts.
      const from = sign === gridFrom ? 0 : sign;
      expect(aheadAlong(CIRCUIT_TRACK, from, next) || LAP_LENGTH, `after the sign at ${sign.toFixed(1)}`).toBeLessThanOrEqual(40);
    });
    for (const spot of spots) {
      // Well clear of the start line and the grid behind it, and of every stripe a lap is counted by.
      const fromLine = aheadAlong(CIRCUIT_TRACK, 0, spot);
      expect(fromLine > 4 || fromLine < GRID_BACK - 0.5, `the arrow at ${spot.toFixed(1)}`).toBe(true);
      for (const mark of LAP_MARKS.slice(1)) expect(lapGap(mark, spot), `the arrow at ${spot.toFixed(1)}`).toBeGreaterThan(5);
      // Never in the run-up to a row of number gates, nor under one, where it might seem to point a child to one of the gates.
      for (const row of GATE_ROWS) {
        const toRow = aheadAlong(CIRCUIT_TRACK, spot, row);
        expect(toRow > 15 || toRow < -(back + thick + 1), `the arrow at ${spot.toFixed(1)}, and the gates at ${row.toFixed(1)}`).toBe(true);
      }
      for (const side of [-lane, lane]) {
        const what = `the arrow at ${spot.toFixed(1)}, ${side} across`;
        // Its point, and the outer end of each arm, back and out from it.
        expect(at(spot - thick / 2, side), `${what}: its point`).toBe(ROAD.line);
        for (const arm of [-1, 1]) expect(at(spot - back - thick / 2, side + arm * (out - 0.15)), `${what}: arm ${arm}`).toBe(ROAD.line);
        // It points the way the karts race: nothing in front of its point, nothing between its arms behind it, and nothing beside its point.
        expect(at(spot + 0.3, side), `${what}: in front`).toBe(ROAD.tarmac);
        expect(at(spot - thick - 0.4, side), `${what}: between the arms`).toBe(ROAD.tarmac);
        for (const arm of [-1, 1]) expect(at(spot - 0.2, side + arm * (out - 0.15)), `${what}: beside the point`).toBe(ROAD.tarmac);
        const dab = paint(roadSpot(spot - thick / 2, side).x, roadSpot(spot - thick / 2, side).z)!;
        expect(dab.height).toBeCloseTo(PAINT_TOP, 5);
      }
    }
  });

  it("marks every place of the starting grid behind the line: a bar across its front, and a short arm back from either end, open behind for the kart", () => {
    const { gridAhead, gridHalf, gridArm } = ROAD_MARKS;
    // In front of the kart's nose, and about as wide as the kart.
    expect(gridAhead).toBeGreaterThanOrEqual(KART.radius + 0.3);
    expect(gridHalf).toBeGreaterThanOrEqual(0.4);
    expect(gridArm).toBeGreaterThanOrEqual(0.6);
    expect(gridArm).toBeLessThan(gridAhead);
    for (const [i, slot] of GRID.entries()) {
      // The front two rows in full white; the other hundred half as bright, so the start line and the arrows stay the brightest things there.
      const white = i < 10 ? ROAD.line : ROAD.grid;
      expect(at(slot.along, slot.side), "where the kart stands").toBe(ROAD.tarmac);
      for (const across of [-0.4, 0, 0.4]) expect(at(slot.along + gridAhead, slot.side + across), "in front of the kart").toBe(white);
      for (const side of [-1, 1]) {
        expect(at(slot.along + gridAhead - gridArm / 2, slot.side + side * gridHalf), "an arm").toBe(white);
        expect(at(slot.along + gridAhead - gridArm - 0.15, slot.side + side * gridHalf), "behind an arm").toBe(ROAD.tarmac);
      }
      // Open behind the bar, where the kart's nose comes.
      expect(at(slot.along + gridAhead - gridArm / 2, slot.side), "between the arms").toBe(ROAD.tarmac);
      // Lines bold enough to see from the driving seat.
      for (const off of [-0.07, 0.07]) {
        expect(at(slot.along + gridAhead + off, slot.side), "the bar").toBe(white);
        for (const side of [-1, 1]) expect(at(slot.along + gridAhead - gridArm / 2, slot.side + side * gridHalf + off), "an arm, across").toBe(white);
      }
      // Clear of the chequers, and of the lines and the kerbs along the edges.
      expect(slot.along + gridAhead).toBeLessThan(-ROAD_MARKS.chequer - 0.5);
      expect(Math.abs(slot.side) + gridHalf + 0.09).toBeLessThan(HALF - ROAD_MARKS.kerb - 0.05);
    }
    // There are karts down the middle of the road as well, so the dashes stop short of the grid, and there is nothing down the middle but the places.
    for (let s = GRID_BACK; s < -ROAD_MARKS.chequer - 0.1; s += 0.1) {
      const bar = GRID.some((slot) => slot.side === 0 && Math.abs(slot.along + gridAhead - s) < 0.12);
      if (!bar) expect(at(s, 0), `down the middle at ${s.toFixed(1)}`).toBe(ROAD.tarmac);
    }
  });
});

describe("the paint of the places on the starting grid", () => {
  it("is half-way between the white of the lines and the road under it", () => {
    const [line, road, grid] = [ROAD.line, ROAD.tarmac, ROAD.grid].map((hex) => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).l);
    expect(grid).toBeGreaterThan(road + (line - road) * 0.35);
    expect(grid).toBeLessThan(road + (line - road) * 0.6);
  });
});

describe("the pit lane", () => {
  const pit = buildPitLane();
  const paint = painter(pit);

  it("is paved paler than the road, from end to end", () => {
    let plain = 0;
    let all = 0;
    for (let x = PIT_LANE.west + 0.1; x < PIT_LANE.east; x += 0.7) {
      for (let z = PIT_LANE.north + 0.1; z < PIT_LANE.south; z += 0.45) {
        const colour = colourAt(paint, x, z);
        expect([ROAD.pit, ROAD.bay], `(${x.toFixed(1)}, ${z.toFixed(1)})`).toContain(colour);
        all++;
        if (colour === ROAD.pit) plain++;
      }
    }
    expect(plain / all).toBeGreaterThan(0.97);
    // And nothing of it lies outside.
    for (const [x, z] of [
      [PIT_LANE.west - 0.2, 54],
      [PIT_LANE.east + 0.2, 54],
      [0, PIT_LANE.north - 0.2],
      [0, PIT_LANE.south + 0.2],
    ]) {
      expect(paint(x, z)).toBeNull();
    }
  });

  it("marks the bay where Milo's kart waits: a line behind it and one down each side, open at the front", () => {
    // The kart points east.
    expect(KART_BAY.yaw).toBeCloseTo(Math.PI / 2, 9);
    expect(KART_BOX.halfLength).toBeGreaterThanOrEqual(KART.radius + 0.4);
    expect(KART_BOX.halfWidth).toBeGreaterThanOrEqual(KART.radius + 0.2);
    expect(KART_BAY.z - KART_BOX.halfWidth).toBeGreaterThan(PIT_LANE.north + 0.5);
    expect(KART_BAY.z + KART_BOX.halfWidth).toBeLessThan(PIT_LANE.south - 0.5);
    expect(colourAt(paint, KART_BAY.x, KART_BAY.z)).toBe(ROAD.pit);
    for (const across of [-0.8, 0, 0.8]) expect(colourAt(paint, KART_BAY.x - KART_BOX.halfLength, KART_BAY.z + across), "behind the kart").toBe(ROAD.bay);
    for (const side of [-1, 1]) {
      for (const ahead of [-1, 0, 1]) expect(colourAt(paint, KART_BAY.x + ahead, KART_BAY.z + side * KART_BOX.halfWidth), "beside the kart").toBe(ROAD.bay);
    }
    for (const across of [-0.8, 0, 0.8]) expect(colourAt(paint, KART_BAY.x + KART_BOX.halfLength, KART_BAY.z + across), "in front of the kart").toBe(ROAD.pit);
    expect(paint(KART_BAY.x - KART_BOX.halfLength, KART_BAY.z)!.height).toBeCloseTo(PAINT_TOP, 5);
  });
});

describe("the jump strip", () => {
  const strip = buildJumpStrip();
  const paint = painter(strip);
  const { z: MIDDLE, halfWidth, west, east, lip, padStart, padLength, count } = JUMP_STRIP;
  const firstPad = lip + padStart;

  it("is paved from end to end, with a white line along each side", () => {
    for (let x = west + 0.1; x < east; x += 0.45) {
      for (let across = -halfWidth + 0.1; across < halfWidth; across += 0.4) expect(paint(x, MIDDLE + across), `(${x.toFixed(1)}, ${across.toFixed(1)} across)`).not.toBeNull();
      for (const side of [-1, 1]) {
        expect(colourAt(paint, x, MIDDLE + side * (halfWidth - 0.03)), `the edge at ${x.toFixed(1)}`).toBe(ROAD.line);
        expect(colourAt(paint, x, MIDDLE + side * (halfWidth - JUMP_PAINT.edge + 0.03)), `the edge line at ${x.toFixed(1)}`).toBe(ROAD.line);
      }
    }
    for (const [x, z] of [
      [west - 0.2, MIDDLE],
      [east + 0.2, MIDDLE],
      [0, MIDDLE - halfWidth - 0.2],
      [0, MIDDLE + halfWidth + 0.2],
    ]) {
      expect(paint(x, z)).toBeNull();
    }
  });

  it("has a white line across it at each of the ten places to start from, and plain tarmac between them", () => {
    expect(count).toBe(10);
    for (let line = 1; line <= count; line++) {
      for (const across of [-halfWidth + JUMP_PAINT.edge + 0.1, -1.5, 0, KART.radius]) {
        expect(colourAt(paint, jumpLineX(line), MIDDLE + across), `line ${line}, ${across.toFixed(1)} across`).toBe(ROAD.line);
        if (line < count) expect(colourAt(paint, (jumpLineX(line) + jumpLineX(line + 1)) / 2, MIDDLE + across), `between lines ${line} and ${line + 1}`).toBe(ROAD.tarmac);
      }
      expect(paint(jumpLineX(line), MIDDLE)!.height).toBeCloseTo(PAINT_TOP, 5);
      // Bold enough to stop a kart on.
      for (const off of [-0.09, 0.09]) expect(colourAt(paint, jumpLineX(line) + off, MIDDLE), `the width of line ${line}`).toBe(ROAD.line);
    }
    expect(JUMP_PAINT.line).toBeLessThanOrEqual(0.4);
    // The run from the first line to the ramp, and on under where a kart flies, is plain.
    for (let x = jumpLineX(1) + JUMP_PAINT.line; x < firstPad - 0.05; x += 0.3) expect(colourAt(paint, x, MIDDLE), `${x.toFixed(1)} along`).toBe(ROAD.tarmac);
  });

  it("numbers each start line, 1 nearest the ramp and 10 furthest back, to be read from the south", () => {
    const { numeralZ, numeralSize, numeralWeight } = JUMP_PAINT;
    // Big enough to read, on the strip, clear of the line along its side, of the end of the start line and of a kart on the middle line.
    expect(numeralSize).toBeGreaterThanOrEqual(1);
    const top = numeralZ - numeralSize / 2 - numeralWeight;
    const bottom = numeralZ + numeralSize / 2 + numeralWeight;
    expect(bottom).toBeLessThan(MIDDLE + halfWidth - JUMP_PAINT.edge - 0.05);
    expect(top).toBeGreaterThan(MIDDLE + KART.radius + 0.1);
    for (let line = 1; line <= count; line++) {
      const x = jumpLineX(line);
      // The start line itself stops short of its number.
      expect(colourAt(paint, x, top - 0.05), `above the ${line}`).toBe(ROAD.tarmac);
      const near = (px: number, pz: number) => Math.abs(px - x) < JUMP_STRIP.lineGap / 2 && pz > top - 0.01 && pz < bottom + 0.01;
      expectSameShape(shape(strip, ROAD.line, near, x, numeralZ), written(String(line), numeralSize, numeralWeight), `the ${line}`);
    }
  });

  it("lays ten landing pads end to end past the ramp, each in its own colour, between the lines along the sides", () => {
    for (let pad = 1; pad <= count; pad++) {
      for (const ahead of [-padLength / 2 + 0.05, 0, padLength / 2 - 0.05]) {
        for (const across of [-halfWidth + JUMP_PAINT.edge + 0.05, 0, halfWidth - JUMP_PAINT.edge - 0.05]) {
          expect(colourAt(paint, jumpPadX(pad) + ahead, MIDDLE + across), `pad ${pad}`).toBe(ROAD.pads[pad - 1]);
        }
      }
      expect(paint(jumpPadX(pad), MIDDLE)!.height).toBeCloseTo(PAINT_TOP, 5);
    }
    expect(colourAt(paint, firstPad - 0.05, MIDDLE)).toBe(ROAD.tarmac);
    expect(colourAt(paint, firstPad + count * padLength + 0.05, MIDDLE)).toBe(ROAD.tarmac);
  });
});

describe("the car park", () => {
  const park = buildCarPark();
  const paint = painter(park);
  const west = CAR_PARK.x - CAR_PARK.halfWidth;
  const east = CAR_PARK.x + CAR_PARK.halfWidth;
  const middle = (CAR_PARK.back + CAR_PARK.front) / 2;

  it("is tarmac all over, bays and apron", () => {
    let plain = 0;
    let all = 0;
    for (let x = west + 0.1; x < east; x += 0.45) {
      for (let z = CAR_PARK.back + 0.1; z < CAR_PARK.south; z += 0.45) {
        const colour = colourAt(paint, x, z);
        expect([ROAD.tarmac, ROAD.bay], `(${x.toFixed(1)}, ${z.toFixed(1)})`).toContain(colour);
        all++;
        if (colour === ROAD.tarmac) plain++;
      }
    }
    expect(plain / all).toBeGreaterThan(0.93);
    for (const [x, z] of [
      [west - 0.2, 0],
      [east + 0.2, 0],
      [CAR_PARK.x, CAR_PARK.back - 0.2],
      [CAR_PARK.x, CAR_PARK.south + 0.2],
    ]) {
      expect(paint(x, z)).toBeNull();
    }
  });

  it("paints a yellow line either side of each of the five bays and one along the back, and leaves the front open", () => {
    expect(CAR_PARK.bays).toBe(5);
    expect(PARK_PAINT.line).toBeGreaterThanOrEqual(0.15);
    for (let line = 0; line <= CAR_PARK.bays; line++) {
      const x = bayX(line - 0.5);
      for (const z of [CAR_PARK.back + 0.4, middle, CAR_PARK.front - 0.1]) {
        expect(colourAt(paint, x, z), `line ${line} at ${z.toFixed(1)}`).toBe(ROAD.bay);
        expect(paint(x, z)!.height).toBeCloseTo(PAINT_TOP, 5);
      }
      // A line is no longer than a bay.
      expect(colourAt(paint, x, CAR_PARK.front + 0.1), `past the end of line ${line}`).toBe(ROAD.tarmac);
    }
    for (let bay = 0; bay < CAR_PARK.bays; bay++) {
      expect(colourAt(paint, bayX(bay), middle), `the middle of bay ${bay + 1}`).toBe(ROAD.tarmac);
      expect(colourAt(paint, bayX(bay) - CAR_PARK.bayWidth / 2 + PARK_PAINT.line / 2 + 0.05, middle), `just inside bay ${bay + 1}`).toBe(ROAD.tarmac);
      expect(colourAt(paint, bayX(bay), CAR_PARK.back + PARK_PAINT.line / 2), `the back of bay ${bay + 1}`).toBe(ROAD.bay);
      expect(colourAt(paint, bayX(bay), CAR_PARK.front - PARK_PAINT.line / 2), `the front of bay ${bay + 1}`).toBe(ROAD.tarmac);
    }
  });

  it("has a big P painted on its apron, the right way up for a driver coming to the bays from the south", () => {
    const { sign } = PARK_PAINT;
    expect(sign.size).toBeGreaterThanOrEqual(2);
    expect(sign.x).toBeGreaterThan(west + sign.size / 2);
    expect(sign.x).toBeLessThan(east - sign.size / 2);
    expect(sign.z - sign.size / 2 - sign.weight).toBeGreaterThan(CAR_PARK.front + 1);
    expect(sign.z + sign.size / 2 + sign.weight).toBeLessThan(CAR_PARK.south - 0.2);
    expectSameShape(shape(park, ROAD.bay, (_, z) => z > CAR_PARK.front + 0.5, sign.x, sign.z), written("P", sign.size, sign.weight), "the P");
  });
});

describe("the skittle lane", () => {
  const lane = buildSkittleLane();
  const paint = painter(lane);
  const { z: MIDDLE, halfWidth } = SKITTLE_LANE;
  const startLine = SKITTLE_LANE.west + LANE_PAINT.lineAhead;

  it("is tarmac from behind the kart to the hay bales, with a white line along each side", () => {
    for (let x = SKITTLE_RECT.west + 0.1; x < SKITTLE_RECT.east; x += 0.45) {
      for (let z = SKITTLE_RECT.north + 0.1; z < SKITTLE_RECT.south; z += 0.45) expect([ROAD.tarmac, ROAD.line], `(${x.toFixed(1)}, ${z.toFixed(1)})`).toContain(colourAt(paint, x, z));
      for (const side of [-1, 1]) {
        expect(colourAt(paint, x, MIDDLE + side * (halfWidth - 0.03)), `the edge at ${x.toFixed(1)}`).toBe(ROAD.line);
        expect(colourAt(paint, x, MIDDLE + side * (halfWidth - LANE_PAINT.edge - 0.05)), `inside the edge at ${x.toFixed(1)}`).toBe(Math.abs(x - startLine) < LANE_PAINT.line / 2 ? ROAD.line : ROAD.tarmac);
      }
    }
    for (const [x, z] of [
      [SKITTLE_RECT.west - 0.2, MIDDLE],
      [SKITTLE_RECT.east + 0.2, MIDDLE],
      [0, SKITTLE_RECT.north - 0.2],
      [0, SKITTLE_RECT.south + 0.2],
    ]) {
      expect(paint(x, z)).toBeNull();
    }
  });

  it("has a line right across it just in front of where the kart waits", () => {
    expect(LANE_PAINT.lineAhead).toBeGreaterThanOrEqual(KART.radius + 0.3);
    expect(LANE_PAINT.lineAhead).toBeLessThan(3);
    for (let across = -halfWidth + 0.1; across < halfWidth; across += 0.5) expect(colourAt(paint, startLine, MIDDLE + across), `${across.toFixed(1)} across`).toBe(ROAD.line);
    expect(colourAt(paint, SKITTLE_LANE.west, MIDDLE), "where the kart waits").toBe(ROAD.tarmac);
    expect(colourAt(paint, startLine + LANE_PAINT.line, MIDDLE), "past the line").toBe(ROAD.tarmac);
  });

  it("points down the lane with three arrows on its middle line, short of where the nearest skittles ever stand", () => {
    expect(LANE_PAINT.arrows).toHaveLength(3);
    const nearestSkittle = SKITTLE_LANE.head - SKITTLES.between;
    const arrowPaint = flats(lane).filter((flat) => flat.colour === ROAD.line && Math.abs((flat.az + flat.bz + flat.cz) / 3 - MIDDLE) < halfWidth - 1 && (flat.ax + flat.bx + flat.cx) / 3 > startLine + LANE_PAINT.line);
    expect(arrowPaint.length).toBeGreaterThanOrEqual(6);
    LANE_PAINT.arrows.forEach((tip, i) => {
      expect(tip).toBeLessThan(nearestSkittle - 1);
      if (i > 0) expect(tip - LANE_PAINT.arrows[i - 1]).toBeGreaterThan(2.5);
      const mine = arrowPaint.filter((flat) => LANE_PAINT.arrows.every((other) => Math.abs((flat.ax + flat.bx + flat.cx) / 3 - (tip - 0.9)) <= Math.abs((flat.ax + flat.bx + flat.cx) / 3 - (other - 0.9))));
      const corners = mine.flatMap((flat) => [
        [flat.ax, flat.az],
        [flat.bx, flat.bz],
        [flat.cx, flat.cz],
      ]);
      // Its point is on the middle line, at the east end; its two arms sweep back and out to the west.
      const furthestEast = Math.max(...corners.map(([x]) => x));
      expect(furthestEast, `the point of arrow ${i + 1}`).toBeCloseTo(tip, 5);
      for (const [x, z] of corners) if (x > tip - 0.01) expect(z).toBeCloseTo(MIDDLE, 5);
      const widest = Math.max(...corners.map(([, z]) => Math.abs(z - MIDDLE)));
      expect(widest).toBeGreaterThanOrEqual(0.9);
      for (const [x, z] of corners) if (Math.abs(z - MIDDLE) > widest - 0.01) expect(x).toBeLessThan(tip - 0.8);
      for (const side of [-1, 1]) expect(corners.some(([, z]) => (z - MIDDLE) * side > widest - 0.01), `arm ${side} of arrow ${i + 1}`).toBe(true);
      // The first arrow begins past the line the kart waits behind.
      expect(Math.min(...corners.map(([x]) => x))).toBeGreaterThan(startLine + LANE_PAINT.line + 0.5);
    });
  });
});

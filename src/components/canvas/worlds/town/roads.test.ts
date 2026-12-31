import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pathsDistance } from "@/game/world/curves";
import { BRIDGES } from "@/game/world/town/layout";
import {
  CRANE_PLOT,
  DIGGER_BAY,
  DIGGER_BAY_GROUND,
  NEW_ROAD_GROUND,
  PIPE_YARD,
  QUARRY,
  RAMP_RUN,
  SCALE_YARD,
  SQUARE,
  STREET,
  STREETS,
  type LevelRect,
} from "@/game/world/town/sites";
import { BASE_HEIGHT, terrainHeight } from "@/game/world/town/terrain";
import type { BridgeSpec, Point2 } from "@/game/world/types";
import { BLOB_SHADOW_LIFT } from "../../lib/materials";
import { ROAD } from "./palette";
import {
  BAY_BOX,
  buildDiggerBay,
  buildGroundMarks,
  buildRoads,
  buildSquare,
  buildStreets,
  GAME_GROUNDS,
  OUTLINE,
  PAINT_LIFT,
  PAINT_TOP,
  ROAD_LIFT,
  ROAD_MARKS,
  SQUARE_PAINT,
  TARMAC_TOP,
} from "./roads";

const R = STREET.halfWidth;
const { kerb, gap, line, mouth } = ROAD_MARKS;
/** How far from a street's middle the middle of its kerb is, of the gap inside it, and of its white line. */
const KERB_AT = R - kerb / 2;
const GAP_AT = R - kerb - gap / 2;
const LINE_AT = R - kerb - gap - line / 2;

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

/** The flat triangles of a piece of paint, each with its one colour. */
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

const SQUARE_SIZE = 2;
const squareOf = (v: number) => Math.floor(v / SQUARE_SIZE);

/** The squares of a coarse grid a flat triangle touches. */
function squaresOf(flat: Flat): string[] {
  const keys: string[] = [];
  for (let ix = squareOf(Math.min(flat.ax, flat.bx, flat.cx)); ix <= squareOf(Math.max(flat.ax, flat.bx, flat.cx)); ix++) {
    for (let iz = squareOf(Math.min(flat.az, flat.bz, flat.cz)); iz <= squareOf(Math.max(flat.az, flat.bz, flat.cz)); iz++) keys.push(`${ix},${iz}`);
  }
  return keys;
}

/** A way to ask what is painted at any spot: the topmost paint there, or null on bare ground. */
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

const inside = (r: LevelRect, x: number, z: number) => x > r.west && x < r.east && z > r.north && z < r.south;

/** Whether a spot is on a bridge's deck, seen from above. */
function onDeck(b: BridgeSpec, x: number, z: number): boolean {
  const along = (x - b.x) * b.dirX + (z - b.z) * b.dirZ;
  const across = (x - b.x) * b.dirZ - (z - b.z) * b.dirX;
  return Math.abs(along) < b.length / 2 && Math.abs(across) < b.width / 2;
}

type Ground = "street" | "paving" | "yard" | "bare";

/** What ought to be under a spot: a street, the paving of the square or the digger's bay, a game's ground, or nothing painted. */
function groundAt(x: number, z: number): Ground {
  if (GAME_GROUNDS.some((ground) => inside(ground, x, z))) return "yard";
  if (inside(SQUARE, x, z) || inside(DIGGER_BAY_GROUND, x, z)) return "paving";
  if (BRIDGES.some((b) => onDeck(b, x, z))) return "bare";
  return pathsDistance(STREETS, x, z) < R ? "street" : "bare";
}

/** Every straight piece of every street, from one corner to the next. */
const SEGMENTS: [Point2, Point2][] = STREETS.flatMap((street) => street.slice(1).map((to, i): [Point2, Point2] => [street[i], to]));

/** How far a spot is from the middle of a piece of street. */
function segmentDistance([a, b]: [Point2, Point2], x: number, z: number): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
}

/** How far a spot is from a level ground or a bridge's deck: 0 on it. */
function rectDistance(r: LevelRect, x: number, z: number): number {
  return Math.hypot(Math.max(r.west - x, 0, x - r.east), Math.max(r.north - z, 0, z - r.south));
}
function deckDistance(b: BridgeSpec, x: number, z: number): number {
  const along = Math.abs((x - b.x) * b.dirX + (z - b.z) * b.dirZ) - b.length / 2;
  const across = Math.abs((x - b.x) * b.dirZ - (z - b.z) * b.dirX) - b.width / 2;
  return Math.hypot(Math.max(along, 0), Math.max(across, 0));
}

/** The grounds and decks a street stops at. */
const STOPS: LevelRect[] = [SQUARE, DIGGER_BAY_GROUND, ...GAME_GROUNDS];
const stopDistance = (x: number, z: number) => Math.min(...STOPS.map((r) => rectDistance(r, x, z)), ...BRIDGES.map((b) => deckDistance(b, x, z)));

describe("the streets and squares of Builder's Town, all in one piece", () => {
  const roads = buildRoads();

  it("lays paint only on level ground, a hair above it", () => {
    // Just above the ground, and under the soft shadow of whoever stands on it.
    expect(ROAD_LIFT).toBeGreaterThanOrEqual(0.015);
    expect(PAINT_LIFT).toBeGreaterThanOrEqual(0.008);
    expect(ROAD_LIFT + PAINT_LIFT).toBeLessThanOrEqual(BLOB_SHADOW_LIFT - 0.005);
    expect(TARMAC_TOP).toBeCloseTo(BASE_HEIGHT + ROAD_LIFT, 9);
    expect(PAINT_TOP).toBeCloseTo(TARMAC_TOP + PAINT_LIFT, 9);
    const positions = roads.attributes.position;
    const heights = new Set<number>();
    for (let i = 0; i < positions.count; i++) heights.add(Math.round(positions.getY(i) * 1e5) / 1e5);
    expect([...heights].sort()).toEqual([TARMAC_TOP, PAINT_TOP].map((h) => Math.round(h * 1e5) / 1e5));
    const tilted: string[] = [];
    for (const flat of flats(roads)) {
      const spots: [number, number][] = [
        [flat.ax, flat.az],
        [flat.bx, flat.bz],
        [flat.cx, flat.cz],
        [(flat.ax + flat.bx + flat.cx) / 3, (flat.az + flat.bz + flat.cz) / 3],
      ];
      for (const [x, z] of spots) if (Math.abs(terrainHeight(x, z) - BASE_HEIGHT) > 1e-6) tilted.push(`(${x.toFixed(2)}, ${z.toFixed(2)})`);
    }
    expect(tilted.slice(0, 5)).toEqual([]);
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

  it("covers every street up to the grounds, the square and the bridges, paves the square and the digger's bay, and paints nothing on the grass", () => {
    const paint = painter(roads);
    const EDGE = 0.15;
    const allowed: Record<Ground, readonly string[]> = {
      street: [ROAD.tarmac, ROAD.kerb, ROAD.line],
      paving: [ROAD.paving, ROAD.joint, ROAD.mark],
      yard: ["bare", ROAD.mark],
      bare: ["bare"],
    };
    const wrong: string[] = [];
    const seen: Record<Ground, number> = { street: 0, paving: 0, yard: 0, bare: 0 };
    for (let x = -99.95; x < 100; x += 0.8) {
      for (let z = -99.95; z < 100; z += 0.8) {
        const here = groundAt(x, z);
        // The very edges are left out, where a ring of flat pieces and a true circle differ by a finger's width.
        if (groundAt(x + EDGE, z) !== here || groundAt(x - EDGE, z) !== here || groundAt(x, z + EDGE) !== here || groundAt(x, z - EDGE) !== here) continue;
        seen[here]++;
        const colour = colourAt(paint, x, z);
        if (!allowed[here].includes(colour)) wrong.push(`(${x.toFixed(2)}, ${z.toFixed(2)}) on ${here} is ${colour}`);
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
    expect(seen.street).toBeGreaterThan(2000);
    expect(seen.paving).toBeGreaterThan(700);
    expect(seen.yard).toBeGreaterThan(2000);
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
  });

  it("is cheap to draw: one piece of a few thousand flat triangles", () => {
    expect(roads.index).toBeNull();
    expect(triangles(roads)).toBeLessThan(4000);
    expect(triangles(roads)).toBe(triangles(buildStreets()) + triangles(buildSquare()) + triangles(buildGroundMarks()) + triangles(buildDiggerBay()));
  });

  it("is painted only in the streets' own colours, each triangle in one", () => {
    const own = new Set<string>([ROAD.tarmac, ROAD.kerb, ROAD.line, ROAD.paving, ROAD.joint, ROAD.mark]);
    const colours = roads.attributes.color;
    for (let i = 0; i < colours.count; i += 3) {
      for (const k of [1, 2]) {
        if (colours.getX(i + k) !== colours.getX(i) || colours.getY(i + k) !== colours.getY(i) || colours.getZ(i + k) !== colours.getZ(i)) throw new Error(`triangle ${i / 3} is in more than one colour`);
      }
    }
    expect([...new Set(flats(roads).map((flat) => flat.colour))].filter((colour) => !own.has(colour))).toEqual([]);
  });
});

/** How deep inside a flat triangle a spot lies: so many metres from its nearest edge, nothing on it, and less than nothing outside. With the way out across that edge. */
function depthIn(flat: Flat, x: number, z: number): { deep: number; outX: number; outZ: number } {
  const list = [[flat.ax, flat.az], [flat.bx, flat.bz], [flat.cx, flat.cz]];
  let nearest = { deep: Infinity, outX: 0, outZ: 0 };
  for (let i = 0; i < 3; i++) {
    const [[x0, z0], [x1, z1]] = [list[i], list[(i + 1) % 3]];
    const long = Math.hypot(x1 - x0, z1 - z0);
    // Seen from above, their corners go round so that this points out of them.
    const [outX, outZ] = [(z0 - z1) / long, (x1 - x0) / long];
    const deep = -((x - x0) * outX + (z - z0) * outZ);
    if (deep < nearest.deep) nearest = { deep, outX, outZ };
  }
  return nearest;
}

describe("the streets", () => {
  const paint = painter(buildStreets());

  it("are laid so that pieces of tarmac reach over one another where the corner of one lies along the edge of another: else the ground shines through there in a row of dots", () => {
    const tarmac = flats(buildStreets()).filter((flat) => flat.colour === ROAD.tarmac);
    const HAIR = 0.004;
    const inside = (flat: Flat, x: number, z: number) => depthIn(flat, x, z).deep > 0;
    let met = 0;
    const bare: string[] = [];
    for (const piece of tarmac) {
      for (const [x, z] of [[piece.ax, piece.az], [piece.bx, piece.bz], [piece.cx, piece.cz]]) {
        for (const other of tarmac) {
          const { deep, outX, outZ } = depthIn(other, x, z);
          const itsCorner = [[other.ax, other.az], [other.bx, other.bz], [other.cx, other.cz]].some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 1e-3);
          if (other === piece || Math.abs(deep) > 1e-4 || itsCorner) continue;
          const [here, there] = [[x - outX * HAIR, z - outZ * HAIR], [x + outX * HAIR, z + outZ * HAIR]] as const;
          // Past the end of a street there is nothing to join.
          if (!tarmac.some((flat) => inside(flat, ...there))) continue;
          met++;
          if (!tarmac.some((flat) => inside(flat, ...here) && inside(flat, ...there))) bare.push(`(${x.toFixed(2)}, ${z.toFixed(2)})`);
        }
      }
    }
    expect(met).toBeGreaterThan(0);
    expect([...new Set(bare)]).toEqual([]);
  });

  it("draws its kerbs and lines bold enough to see on a small screen, with tarmac between them", () => {
    expect(kerb).toBeGreaterThanOrEqual(0.3);
    expect(line).toBeGreaterThanOrEqual(0.15);
    expect(gap).toBeGreaterThanOrEqual(0.2);
    // Room in the middle for the digger, between the lines.
    expect(R - kerb - gap - line).toBeGreaterThan(2.5);
  });

  it("edges every street with a concrete kerb and a white line just inside it, all the way along", () => {
    const wrong: string[] = [];
    let looked = 0;
    for (const segment of SEGMENTS) {
      const [a, b] = segment;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const dx = (b.x - a.x) / length;
      const dz = (b.z - a.z) / length;
      for (let s = 0; s <= length; s += 0.5) {
        for (const side of [-1, 1]) {
          const at = (out: number): [number, number] => [a.x + dx * s - dz * out * side, a.z + dz * s + dx * out * side];
          const [ex, ez] = at(R);
          // Only where the edge runs plain: well away from every other piece of street, every ground and the bridges.
          if (SEGMENTS.some((other) => other !== segment && segmentDistance(other, ex, ez) < R + 1)) continue;
          if (stopDistance(ex, ez) < mouth + 1) continue;
          looked++;
          const expected: [number, string][] = [
            [KERB_AT, ROAD.kerb],
            [GAP_AT, ROAD.tarmac],
            [LINE_AT, ROAD.line],
            [1, ROAD.tarmac],
            [0, ROAD.tarmac],
          ];
          for (const [out, colour] of expected) {
            const got = colourAt(paint, ...at(out));
            if (got !== colour) wrong.push(`${out} m out at (${at(out)[0].toFixed(2)}, ${at(out)[1].toFixed(2)}) is ${got}, not ${colour}`);
          }
        }
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
    expect(looked).toBeGreaterThan(400);
    expect(paint(0, 60)!.height).toBeCloseTo(TARMAC_TOP, 5);
    expect(paint(KERB_AT, 60)!.height).toBeCloseTo(PAINT_TOP, 5);
    expect(paint(LINE_AT, 60)!.height).toBeCloseTo(PAINT_TOP, 5);
  });

  it("leaves no scrap of a kerb or a line lying about loose", () => {
    const { position, color } = buildStreets().attributes;
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (const [hex, wide] of [[ROAD.kerb, ROAD_MARKS.kerb], [ROAD.line, ROAD_MARKS.line]] as const) {
      const tone = new THREE.Color(hex);
      for (let i = 0; i < position.count; i += 3) {
        if (Math.abs(color.getX(i) - tone.r) + Math.abs(color.getY(i) - tone.g) + Math.abs(color.getZ(i) - tone.b) > 1e-4) continue;
        a.fromBufferAttribute(position, i);
        const area = b.fromBufferAttribute(position, i + 1).sub(a).cross(c.fromBufferAttribute(position, i + 2).sub(a)).length();
        expect(area / wide, `at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`).toBeGreaterThan(0.3);
      }
    }
  });

  it("turns its kerbs and lines round the corners where two streets cross, and leaves the way through open", () => {
    for (const [cx, cz] of [
      [0, 26],
      [0, 44],
    ]) {
      // The two streets really do cross there.
      expect(SEGMENTS.filter((segment) => segmentDistance(segment, cx, cz) < 1e-9)).toHaveLength(2);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          // The corner of the main street and the ramp lane that the digger's bay fills is open to both of them.
          if (cz === 44 && sx < 0 && sz > 0) {
            expect(inside(DIGGER_BAY_GROUND, cx - R, cz + R)).toBe(true);
            for (const out of [KERB_AT, LINE_AT]) expect([ROAD.kerb, ROAD.line], "in the mouth of the bay").not.toContain(colourAt(paint, cx - out, cz + out));
            continue;
          }
          expect(colourAt(paint, cx + sx * KERB_AT, cz + sz * KERB_AT), `the kerb round the corner at (${cx}, ${cz})`).toBe(ROAD.kerb);
          expect(colourAt(paint, cx + sx * GAP_AT, cz + sz * GAP_AT), `inside the kerb at (${cx}, ${cz})`).toBe(ROAD.tarmac);
          expect(colourAt(paint, cx + sx * LINE_AT, cz + sz * LINE_AT), `the line round the corner at (${cx}, ${cz})`).toBe(ROAD.line);
          // Whole right into the inner corner of each, with no notch where the two streets' kerbs and lines meet.
          const kerbCorner = R - kerb + kerb / 4;
          const lineCorner = R - kerb - gap - line + line / 4;
          expect(colourAt(paint, cx + sx * kerbCorner, cz + sz * kerbCorner), `the kerb's inner corner at (${cx}, ${cz})`).toBe(ROAD.kerb);
          expect(colourAt(paint, cx + sx * lineCorner, cz + sz * lineCorner), `the line's inner corner at (${cx}, ${cz})`).toBe(ROAD.line);
        }
      }
      for (let d = -(R - 0.1); d <= R - 0.1; d += 0.2) {
        expect(colourAt(paint, cx + d, cz), `across the crossing at (${cx}, ${cz})`).toBe(ROAD.tarmac);
        expect(colourAt(paint, cx, cz + d), `along the crossing at (${cx}, ${cz})`).toBe(ROAD.tarmac);
      }
      // Nothing is painted across the way into either street.
      for (let d = -(LINE_AT - 0.2); d <= LINE_AT - 0.2; d += 0.2) {
        for (const side of [-1, 1]) {
          expect(colourAt(paint, cx + d, cz + side * KERB_AT), `across the way at (${cx}, ${cz})`).toBe(ROAD.tarmac);
          expect(colourAt(paint, cx + side * KERB_AT, cz + d), `across the way at (${cx}, ${cz})`).toBe(ROAD.tarmac);
        }
      }
    }
  });

  it("opens the side street at the quarry corner into the long street, whose far kerb runs straight on past it", () => {
    // The street to the quarry meets the long street from the north.
    const [cx, cz] = [-40, 26];
    expect(STREETS.some((street) => street[0].x === cx && street[0].z === cz)).toBe(true);
    for (let d = -(LINE_AT - 0.2); d <= LINE_AT - 0.2; d += 0.2) expect(colourAt(paint, cx + d, cz - KERB_AT), "across the mouth").toBe(ROAD.tarmac);
    // From just past the long street's west end, which is short of the corner, to well east of it.
    for (let d = -3.5; d <= 6; d += 0.5) {
      expect(colourAt(paint, cx + d, cz + KERB_AT), "the far kerb").toBe(ROAD.kerb);
      expect(colourAt(paint, cx + d, cz + LINE_AT), "the far line").toBe(ROAD.line);
    }
    for (const side of [-1, 1]) {
      expect(colourAt(paint, cx + side * KERB_AT, cz - KERB_AT), "the kerb round the corner").toBe(ROAD.kerb);
      expect(colourAt(paint, cx + side * LINE_AT, cz - LINE_AT), "the line round the corner").toBe(ROAD.line);
    }
  });

  it("keeps its kerb and line going round the outside of the bend by the bridge, and turns them neatly on the inside", () => {
    const street = STREETS.find((each) => each.length === 3)!;
    const [a, v, b] = street;
    const inDir = new THREE.Vector2(v.x - a.x, v.z - a.z).normalize();
    const outDir = new THREE.Vector2(b.x - v.x, b.z - v.z).normalize();
    // The outside of the bend: the side the street turns away from.
    const turn = Math.sign(inDir.x * outDir.y - inDir.y * outDir.x);
    const outsideOf = (dir: THREE.Vector2) => new THREE.Vector2(dir.y, -dir.x).multiplyScalar(turn);
    const from = Math.atan2(outsideOf(inDir).y, outsideOf(inDir).x);
    let to = Math.atan2(outsideOf(outDir).y, outsideOf(outDir).x);
    while (to - from > Math.PI) to -= Math.PI * 2;
    while (from - to > Math.PI) to += Math.PI * 2;
    for (let k = 0; k <= 8; k++) {
      const angle = from + ((to - from) * k) / 8;
      const at = (out: number): [number, number] => [v.x + Math.cos(angle) * out, v.z + Math.sin(angle) * out];
      expect(colourAt(paint, ...at(KERB_AT)), `the kerb round the outside, ${k}`).toBe(ROAD.kerb);
      expect(colourAt(paint, ...at(GAP_AT)), `inside the kerb, ${k}`).toBe(ROAD.tarmac);
      expect(colourAt(paint, ...at(LINE_AT)), `the line round the outside, ${k}`).toBe(ROAD.line);
      expect(colourAt(paint, ...at(R + 0.15)), `outside the street, ${k}`).toBe("bare");
    }
    // On the inside, the kerbs of the two straights meet where they cross.
    const meet = (out: number): [number, number] => {
      const p = new THREE.Vector2(v.x, v.z).addScaledVector(outsideOf(inDir), -out);
      const q = new THREE.Vector2(v.x, v.z).addScaledVector(outsideOf(outDir), -out);
      // p + inDir * s = q + outDir * t
      const det = inDir.x * -outDir.y - inDir.y * -outDir.x;
      const s = ((q.x - p.x) * -outDir.y - (q.y - p.y) * -outDir.x) / det;
      return [p.x + inDir.x * s, p.y + inDir.y * s];
    };
    expect(colourAt(paint, ...meet(KERB_AT)), "the inside kerb's corner").toBe(ROAD.kerb);
    expect(colourAt(paint, ...meet(LINE_AT)), "the inside line's corner").toBe(ROAD.line);
  });

  it("rounds off each street's open end with a kerb and a line all the way round", () => {
    const ends: { end: Point2; next: Point2 }[] = [];
    for (const street of STREETS) {
      for (const [end, next] of [
        [street[0], street[1]],
        [street[street.length - 1], street[street.length - 2]],
      ]) {
        // An open end: on no other street, and well away from every ground and bridge.
        const onAnother = STREETS.some((other) => other !== street && pathsDistance([other], end.x, end.z) < R);
        if (!onAnother && stopDistance(end.x, end.z) > R + mouth + 1) ends.push({ end, next });
      }
    }
    expect(ends.length).toBeGreaterThanOrEqual(3);
    for (const { end, next } of ends) {
      const away = Math.atan2(end.z - next.z, end.x - next.x);
      for (let k = -6; k <= 6; k++) {
        const angle = away + (k / 6) * (Math.PI / 2 - 0.05);
        const at = (out: number): [number, number] => [end.x + Math.cos(angle) * out, end.z + Math.sin(angle) * out];
        expect(colourAt(paint, ...at(KERB_AT)), `the kerb round the end at (${end.x}, ${end.z})`).toBe(ROAD.kerb);
        expect(colourAt(paint, ...at(LINE_AT)), `the line round the end at (${end.x}, ${end.z})`).toBe(ROAD.line);
        expect(colourAt(paint, ...at(1.5)), `in the end at (${end.x}, ${end.z})`).toBe(ROAD.tarmac);
        expect(colourAt(paint, ...at(R + 0.15)), `past the end at (${end.x}, ${end.z})`).toBe("bare");
      }
    }
  });

  it("runs each street right up to the square, every game's ground and the bridge, with no kerb or line across the way in", () => {
    const bridge = BRIDGES.find((b) => b.id === "town-road-bridge")!;
    // Where each street meets a ground or the bridge, and the way out along the street from there.
    const mouths: { name: string; x: number; z: number; outX: number; outZ: number }[] = [
      { name: "the square", x: 0, z: SQUARE.south, outX: 0, outZ: 1 },
      { name: "the quarry", x: -40, z: QUARRY.ground.south, outX: 0, outZ: 1 },
      { name: "the ramp run", x: RAMP_RUN.ground.east, z: 44, outX: 1, outZ: 0 },
      { name: "the weighbridge's yard", x: SCALE_YARD.ground.west, z: 44, outX: -1, outZ: 0 },
      { name: "the new road", x: NEW_ROAD_GROUND.west, z: 26, outX: -1, outZ: 0 },
      { name: "the road bridge's near end", x: bridge.x, z: bridge.z + bridge.length / 2, outX: 0, outZ: 1 },
      { name: "the road bridge's far end", x: bridge.x, z: bridge.z - bridge.length / 2, outX: 0, outZ: -1 },
    ];
    for (const { name, x, z, outX, outZ } of mouths) {
      // The street does come to that spot.
      expect(pathsDistance(STREETS, x + outX * 0.5, z + outZ * 0.5), name).toBeLessThan(1e-9);
      const at = (out: number, across: number): [number, number] => [x + outX * out - outZ * across, z + outZ * out + outX * across];
      for (let across = -(R - 0.1); across <= R - 0.1; across += 0.2) expect(colourAt(paint, ...at(0.15, across)), `${name}, ${across.toFixed(1)} across`).toBe(ROAD.tarmac);
      for (const side of [-1, 1]) {
        expect(colourAt(paint, ...at(2, side * KERB_AT)), `${name}: the kerb a little way out`).toBe(ROAD.kerb);
        expect(colourAt(paint, ...at(2, side * LINE_AT)), `${name}: the line a little way out`).toBe(ROAD.line);
      }
    }
  });

  it("opens the main street and the lane to the ramp into the digger's bay along the whole of its two sides", () => {
    const { west, east, north, south } = DIGGER_BAY_GROUND;
    const lane = STREETS[3][0].z;
    for (let z = north + 0.2; z <= south - 0.2; z += 0.4) {
      expect(colourAt(paint, east + 0.05, z), "beside the bay").toBe(ROAD.tarmac);
      expect(colourAt(paint, -LINE_AT, z), "where the main street's line would be").toBe(ROAD.tarmac);
    }
    for (let x = west + 0.2; x <= east - 0.2; x += 0.4) {
      expect(colourAt(paint, x, north - 0.05), "in front of the bay").toBe(ROAD.tarmac);
      expect(colourAt(paint, x, lane + LINE_AT), "where the lane's line would be").toBe(ROAD.tarmac);
    }
    // Past the bay each street has its kerb and its line again: the main street to the south, and the lane to the west.
    expect(colourAt(paint, -KERB_AT, south + 2), "the main street's kerb").toBe(ROAD.kerb);
    expect(colourAt(paint, -LINE_AT, south + 2), "the main street's line").toBe(ROAD.line);
    expect(colourAt(paint, west - 2, lane + KERB_AT), "the lane's kerb").toBe(ROAD.kerb);
    expect(colourAt(paint, west - 2, lane + LINE_AT), "the lane's line").toBe(ROAD.line);
  });
});

describe("the square", () => {
  const paint = painter(buildSquare());
  const { slab, joint } = SQUARE_PAINT;
  const inYard = (x: number, z: number, room = 0) =>
    x > PIPE_YARD.ground.west - room && x < PIPE_YARD.ground.east + room && z > PIPE_YARD.ground.north - room && z < PIPE_YARD.ground.south + room;

  it("lays the square in slabs that fit it exactly, with thin joints", () => {
    expect(Number.isInteger((SQUARE.east - SQUARE.west) / slab)).toBe(true);
    expect(Number.isInteger((SQUARE.south - SQUARE.north) / slab)).toBe(true);
    expect(slab).toBeGreaterThanOrEqual(1.5);
    expect(joint).toBeGreaterThanOrEqual(0.05);
    expect(joint).toBeLessThanOrEqual(0.12);
  });

  it("paves every slab, with a joint between every two, and leaves the pipe yard to its own ground", () => {
    const wrong: string[] = [];
    for (let x = SQUARE.west + slab / 2; x < SQUARE.east; x += slab) {
      for (let z = SQUARE.north + slab / 2; z < SQUARE.south; z += slab) {
        if (inYard(x, z, slab / 2)) continue;
        if (colourAt(paint, x, z) !== ROAD.paving) wrong.push(`the slab at (${x}, ${z}) is ${colourAt(paint, x, z)}`);
        // The joint along the slab's east side and its south side, except at the square's own edges.
        if (x + slab / 2 < SQUARE.east && colourAt(paint, x + slab / 2, z) !== ROAD.joint) wrong.push(`no joint east of (${x}, ${z})`);
        if (z + slab / 2 < SQUARE.south && colourAt(paint, x, z + slab / 2) !== ROAD.joint) wrong.push(`no joint south of (${x}, ${z})`);
        expect(paint(x, z)!.height).toBeCloseTo(TARMAC_TOP, 5);
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
    for (let x = PIPE_YARD.ground.west + 0.05; x < PIPE_YARD.ground.east; x += 0.3) {
      for (let z = PIPE_YARD.ground.north + 0.05; z < PIPE_YARD.ground.south; z += 0.3) expect(paint(x, z), `the pipe yard at (${x.toFixed(2)}, ${z.toFixed(2)})`).toBeNull();
    }
    expect(paint(SQUARE.west - 0.1, -5)).toBeNull();
  });
});

describe("the grounds of the games", () => {
  const paint = painter(buildGroundMarks());

  it("outlines every game's ground", () => {
    expect(GAME_GROUNDS).toEqual([QUARRY.ground, CRANE_PLOT.ground, NEW_ROAD_GROUND, SCALE_YARD.ground, RAMP_RUN.ground, PIPE_YARD.ground]);
    expect(OUTLINE).toBeGreaterThanOrEqual(0.25);
    for (const ground of GAME_GROUNDS) {
      const sides: { from: [number, number]; to: [number, number]; inward: [number, number] }[] = [
        { from: [ground.west, ground.north], to: [ground.east, ground.north], inward: [0, 1] },
        { from: [ground.west, ground.south], to: [ground.east, ground.south], inward: [0, -1] },
        { from: [ground.west, ground.north], to: [ground.west, ground.south], inward: [1, 0] },
        { from: [ground.east, ground.north], to: [ground.east, ground.south], inward: [-1, 0] },
      ];
      for (const { from, to, inward } of sides) {
        const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
        for (let s = 0.05; s < length - 0.05; s += 0.5) {
          const share = s / length;
          const x = from[0] + (to[0] - from[0]) * share;
          const z = from[1] + (to[1] - from[1]) * share;
          expect(colourAt(paint, x + inward[0] * (OUTLINE / 2), z + inward[1] * (OUTLINE / 2)), `the line round (${ground.west}, ${ground.north})`).toBe(ROAD.mark);
          if (s > OUTLINE + 0.2 && s < length - OUTLINE - 0.2) {
            expect(paint(x + inward[0] * (OUTLINE + 0.15), z + inward[1] * (OUTLINE + 0.15)), `just inside the line round (${ground.west}, ${ground.north})`).toBeNull();
          }
          expect(paint(x - inward[0] * 0.15, z - inward[1] * 0.15), `just outside (${ground.west}, ${ground.north})`).toBeNull();
        }
      }
      expect(paint((ground.west + ground.east) / 2, (ground.north + ground.south) / 2), "the middle of the ground").toBeNull();
      expect(paint(ground.west + OUTLINE / 2, (ground.north + ground.south) / 2)!.height).toBeCloseTo(PAINT_TOP, 5);
    }
  });
});

describe("the digger's bay", () => {
  const paint = painter(buildDiggerBay());

  it("paves the bay and marks where the digger waits: a yellow line behind it and down each side, open at the front, towards the lane", () => {
    // The digger waits facing north, towards the lane to the ramp.
    expect(DIGGER_BAY.yaw).toBeCloseTo(Math.PI, 9);
    // Room round the digger, which keeps within a round 0.95 across its middle.
    expect(BAY_BOX.halfLength).toBeGreaterThanOrEqual(0.95 + 0.6);
    expect(BAY_BOX.halfWidth).toBeGreaterThanOrEqual(0.95 + 0.3);
    expect(DIGGER_BAY.x - BAY_BOX.halfWidth).toBeGreaterThan(DIGGER_BAY_GROUND.west + 0.5);
    expect(DIGGER_BAY.x + BAY_BOX.halfWidth).toBeLessThan(DIGGER_BAY_GROUND.east - 0.5);
    expect(DIGGER_BAY.z - BAY_BOX.halfLength).toBeGreaterThan(DIGGER_BAY_GROUND.north + 0.5);
    expect(DIGGER_BAY.z + BAY_BOX.halfLength).toBeLessThan(DIGGER_BAY_GROUND.south - 0.5);
    expect(colourAt(paint, DIGGER_BAY.x, DIGGER_BAY.z)).toBe(ROAD.paving);
    for (const across of [-1, 0, 1]) expect(colourAt(paint, DIGGER_BAY.x + across, DIGGER_BAY.z + BAY_BOX.halfLength), "behind the digger").toBe(ROAD.mark);
    for (const side of [-1, 1]) {
      for (const ahead of [-1.2, 0, 1.2]) expect(colourAt(paint, DIGGER_BAY.x + side * BAY_BOX.halfWidth, DIGGER_BAY.z - ahead), "beside the digger").toBe(ROAD.mark);
    }
    // Nothing painted across the front, on the box's edge or just either side of it.
    for (const ahead of [BAY_BOX.halfLength - BAY_BOX.line / 2, BAY_BOX.halfLength, BAY_BOX.halfLength + BAY_BOX.line]) {
      for (const across of [-1, 0, 1]) expect(colourAt(paint, DIGGER_BAY.x + across, DIGGER_BAY.z - ahead), "in front of the digger").toBe(ROAD.paving);
    }
    expect(paint(DIGGER_BAY.x, DIGGER_BAY.z + BAY_BOX.halfLength)!.height).toBeCloseTo(PAINT_TOP, 5);
    // The whole bay is paved, right to its edges.
    for (const [x, z] of [
      [DIGGER_BAY_GROUND.west + 0.1, DIGGER_BAY_GROUND.north + 0.1],
      [DIGGER_BAY_GROUND.east - 0.1, DIGGER_BAY_GROUND.south - 0.1],
    ]) {
      expect(colourAt(paint, x, z)).toBe(ROAD.paving);
    }
    expect(paint(DIGGER_BAY_GROUND.west - 0.1, DIGGER_BAY.z)).toBeNull();
  });
});

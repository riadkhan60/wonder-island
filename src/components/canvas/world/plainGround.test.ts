import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { clamp } from "@/game/core/math";
import { getWorld } from "@/game/world/worlds";
import { EDGE_REACH } from "./groundMaterial";
import { plainGround } from "./plainGround";
import { buildTerrainGeometry } from "./terrainGeometry";
import { AIRFIELD_LOOK } from "../worlds/airfield/look";
import { CANYON_LOOK } from "../worlds/canyon/look";
import { CASTLE_LOOK } from "../worlds/castle/look";
import { CITY_LOOK } from "../worlds/city/look";
import { FUNFAIR_LOOK } from "../worlds/funfair/look";

/** The two layers of the ground at a point: the top and how much of it is grass, what lies under it, and how far inside of a worn place the point is. */
interface Paint {
  top: THREE.Color;
  grass?: number;
  under?: THREE.Color;
  inside?: number;
}

/** A ground as the terrain is made: a sheet of squares `cell` wide, each cut along the same diagonal. */
function sheet(segments: number, cell: number, height: (x: number, z: number) => number, paint: (x: number, z: number) => Paint) {
  const n = segments + 1;
  const half = (segments * cell) / 2;
  const geometry = new THREE.BufferGeometry();
  const spots = Array.from({ length: n * n }, (_, i) => ({ x: -half + (i % n) * cell, z: -half + Math.floor(i / n) * cell }));
  const heights = spots.map(({ x, z }) => height(x, z));
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots.flatMap(({ x, z }, i) => [x, heights[i], z]), 3));
  const index: number[] = [];
  for (let iz = 0; iz < segments; iz++) {
    for (let ix = 0; ix < segments; ix++) {
      const a = iz * n + ix;
      index.push(a, a + n, a + n + 1, a, a + n + 1, a + 1);
    }
  }
  geometry.setIndex(index);
  const paints = spots.map(({ x, z }) => paint(x, z));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(paints.flatMap(({ top, grass = 1 }) => [...top.toArray(), grass]), 4));
  geometry.setAttribute("under", new THREE.Float32BufferAttribute(paints.flatMap(({ under = black, inside = -3 }) => [...under.toArray(), inside]), 4));
  return geometry;
}

const green = new THREE.Color("#7cc464");
const sand = new THREE.Color("#c9a26a");
const black = new THREE.Color(0, 0, 0);
const grass = (): Paint => ({ top: green });
const flat = () => 1.6;

type Drawn = { index: ArrayLike<number>; count: number };
const drawn = (attribute: THREE.BufferAttribute): Drawn => ({ index: attribute.array, count: attribute.count });

/** No seam may open anywhere: every edge between two triangles is shared, whole, by just those two, and only the outer rim is an edge of one. */
function seams({ index, count }: Drawn, segments: number): string[] {
  const n = segments + 1;
  const edges = new Set<number>();
  const wrong: string[] = [];
  const key = (a: number, b: number) => a * n * n + b;
  for (let i = 0; i < count; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]];
    for (let k = 0; k < 3; k++) {
      const edge = key(corners[k], corners[(k + 1) % 3]);
      if (edges.has(edge)) wrong.push(`twice ${corners[k]}-${corners[(k + 1) % 3]}`);
      edges.add(edge);
    }
  }
  const rim = (i: number) => i % n === 0 || i % n === segments || i < n || i >= n * segments;
  for (const edge of edges) {
    const [a, b] = [Math.floor(edge / (n * n)), edge % (n * n)];
    if (!edges.has(key(b, a)) && !(rim(a) && rim(b))) wrong.push(`open ${a}-${b}`);
  }
  return wrong;
}

/** How far the ground as drawn is from the real one at each of its corners: in metres, in the colour of what shows there or close by (as a screen shows it, 0 to 255), and in how far it is to the edge of a worn place. */
function errors(geometry: THREE.BufferGeometry, { index, count }: Drawn, segments: number) {
  const n = segments + 1;
  const { position, color, under } = geometry.attributes;
  const found: { height: number; colour: number; edge: number; real: number }[] = Array.from({ length: n * n }, () => ({ height: Infinity, colour: Infinity, edge: Infinity, real: 0 }));
  const shown = (value: number) => 255 * Math.max(0, value) ** (1 / 2.2);
  let least = Infinity;
  for (let i = 0; i < count; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]];
    const [ax, az, bx, bz, cx, cz] = corners.flatMap((c) => [c % n, Math.floor(c / n)]);
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    least = Math.min(least, -area);
    for (let z = Math.min(az, bz, cz); z <= Math.max(az, bz, cz); z++) {
      for (let x = Math.min(ax, bx, cx); x <= Math.max(ax, bx, cx); x++) {
        const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area;
        const v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
        if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
        const spot = z * n + x;
        const mix = (get: (i: number) => number) => get(corners[0]) * (1 - u - v) + get(corners[1]) * u + get(corners[2]) * v;
        const off = found[spot];
        off.real = position.getY(spot);
        off.height = Math.min(off.height, Math.abs(mix((i) => position.getY(i)) - position.getY(spot)));
        const differs = (paint: typeof color) => Math.max(...[0, 1, 2].map((k) => Math.abs(shown(mix((i) => paint.getComponent(i, k))) - shown(paint.getComponent(spot, k)))));
        const inside = under.getW(spot);
        off.colour = Math.min(off.colour, Math.max(inside < EDGE_REACH ? Math.max(differs(color), 60 * Math.abs(mix((i) => color.getW(i)) - color.getW(spot))) : 0, inside > -EDGE_REACH ? differs(under) : 0));
        const near = (metres: number) => clamp(metres, -EDGE_REACH, EDGE_REACH);
        off.edge = Math.min(off.edge, Math.abs(near(mix((i) => under.getW(i))) - near(inside)));
      }
    }
  }
  return { found, least };
}

describe("a ground of fewer triangles that looks the same", () => {
  it("draws a flat lawn of one green in a handful of pieces, and one of two greens finer where they meet", () => {
    const lawn = drawn(plainGround(sheet(32, 1, flat, grass), 32, 0));
    expect(lawn.count / 3).toBe(32);
    const path = drawn(plainGround(sheet(32, 1, flat, (x) => ({ top: x > 3 ? green : sand })), 32, 0));
    expect(path.count / 3).toBeGreaterThan(32);
    expect(path.count / 3).toBeLessThan(32 * 32);
    expect(seams(path, 32)).toEqual([]);
  });

  it("draws a lawn of one green finer where a path runs through it, for the edge of the path to stay where it is", () => {
    const way = sheet(32, 1, flat, (x, z) => ({ top: green, under: sand, inside: Math.max(-3, 1.25 - Math.abs(x * 0.8 + z * 0.6 - 2)) }));
    const pieces = drawn(plainGround(way, 32, 0));
    expect(seams(pieces, 32)).toEqual([]);
    expect(Math.max(...errors(way, pieces, 32).found.map((e) => e.edge))).toBeLessThan(0.08);
    expect(pieces.count / 3).toBeLessThan(32 * 32);
  });

  it("draws a worn yard finer where a footpath runs along its edge, for the path has a border of its own there", () => {
    const yard = () => sheet(32, 1, flat, () => ({ top: green, under: sand, inside: 0.2 }));
    expect(drawn(plainGround(yard(), 32, 0)).count / 3).toBe(32);
    const crossed = yard();
    const { position } = crossed.attributes;
    const inside = Array.from({ length: position.count }, (_, i) => Math.max(-3, 1.25 - Math.abs(position.getX(i) - 2)));
    crossed.setAttribute("trail", new THREE.Float32BufferAttribute(inside.flatMap((far) => [0, 0, far, 0]), 4));
    const pieces = drawn(plainGround(crossed, 32, 0));
    expect(pieces.count / 3).toBeGreaterThan(32);
    expect(pieces.count / 3).toBeLessThan(32 * 32);
    expect(seams(pieces, 32)).toEqual([]);
  });

  it("does not trouble with what lies under the lawn far from any edge, nor with what grew where all is worn away", () => {
    const patches = (x: number) => new THREE.Color(0.3 + 0.2 * Math.sin(x * 1.9), 0.4, 0.2);
    const lawn = drawn(plainGround(sheet(32, 1, flat, (x) => ({ top: green, under: patches(x), inside: -2 + 0.5 * Math.sin(x) })), 32, 0));
    expect(lawn.count / 3).toBe(32);
    const yard = drawn(plainGround(sheet(32, 1, flat, (x) => ({ top: patches(x), grass: 0.5 + 0.5 * Math.sin(x), under: sand, inside: 2 + 0.5 * Math.sin(x) })), 32, 0));
    expect(yard.count / 3).toBe(32);
    // A lawn that goes over into bare sand of the very same colour is still told apart: blades grow on one of them.
    const bare = drawn(plainGround(sheet(32, 1, flat, (x) => ({ top: green, grass: x > 3 ? 1 : 0 })), 32, 0));
    expect(bare.count / 3).toBeGreaterThan(32);
  });

  it("keeps every hump, step and slope, and a slope that is even all over in big pieces", () => {
    const even = drawn(plainGround(sheet(32, 1, (x) => 2 + x * 0.1, grass), 32, 0));
    expect(even.count / 3).toBe(32);
    const hump = sheet(32, 1, (x, z) => 1.6 + Math.max(0, 1 - Math.hypot(x - 5, z + 4) / 4), grass);
    const drawnHump = drawn(plainGround(hump, 32, 0));
    expect(seams(drawnHump, 32)).toEqual([]);
    expect(Math.max(...errors(hump, drawnHump, 32).found.map((e) => e.height))).toBeLessThan(0.006);
  });

  it("draws a sheet of any number of squares right to its edge", () => {
    for (const segments of [7, 13, 30]) {
      for (const [height, all] of [[flat, false], [(x: number, z: number) => 1.6 + 0.3 * Math.sin(x * 2.1) * Math.cos(z * 1.7), true]] as const) {
        const ground = sheet(segments, 1, height, grass);
        const pieces = drawn(plainGround(ground, segments, 0));
        expect(seams(pieces, segments)).toEqual([]);
        expect(errors(ground, pieces, segments).found.every((e) => Number.isFinite(e.height)), `${segments}`).toBe(true);
        if (all) expect(pieces.count / 3).toBe(segments * segments * 2);
      }
    }
  });

  it("does not trouble with the shape of what lies deep under the sea", () => {
    const rough = (x: number, z: number) => -3.2 + 0.4 * Math.sin(x * 2.1) * Math.cos(z * 1.7);
    const deep = drawn(plainGround(sheet(32, 1, rough, grass), 32, 0));
    expect(deep.count / 3).toBe(32);
    // The same bed close under the surface keeps its shape.
    const shallow = drawn(plainGround(sheet(32, 1, (x, z) => rough(x, z) + 3, grass), 32, 0));
    expect(shallow.count / 3).toBeGreaterThan(1500);
  });

  // The big islands that would cost too much otherwise, and the share of its triangles that is left of each: the fair is painted with many small pools of light.
  it.each([
    ["Turbo Canyon", "canyon", CANYON_LOOK, 2 / 3],
    ["Cogwheel City", "city", CITY_LOOK, 2 / 3],
    ["Storybook Castle", "castle", CASTLE_LOOK, 2 / 3],
    ["Lantern Fair", "funfair", FUNFAIR_LOOK, 4 / 5],
    ["Skylark Airfield", "airfield", AIRFIELD_LOOK, 2 / 3],
  ] as const)("draws the ground of %s with far less, with no seam, and nothing out of place that could be seen", { timeout: 60000 }, (_name, id, look, left) => {
    expect(look.plainGround).toBe(true);
    const world = getWorld(id);
    const { segments } = world.heightGrid();
    const geometry = buildTerrainGeometry(world, { ...look, plainGround: undefined });
    const ground = drawn(plainGround(geometry, segments, world.config.seaLevel));
    expect(ground.count / 3).toBeLessThan(segments * segments * 2 * left);
    expect(seams(ground, segments)).toEqual([]);
    const { found, least } = errors(geometry, ground, segments);
    // Every triangle looks up and none is a mere line.
    expect(least).toBeGreaterThan(0.5);
    const seen = found.filter((e) => e.real > world.config.seaLevel - 2.4);
    expect(seen.length).toBeGreaterThan(15000);
    expect(Math.max(...seen.map((e) => e.height))).toBeLessThan(0.006);
    expect(Math.max(...seen.map((e) => e.colour))).toBeLessThan(6);
    expect(Math.max(...seen.map((e) => e.edge))).toBeLessThan(0.08);
    // Not one corner of it is left out: a hole would show the sea.
    expect(found.every((e) => Number.isFinite(e.height))).toBe(true);
  });
});

/**
 * What grows in Dewdrop Garden, as tall as towers to a bunny the size of a
 * bug: flower stems and three kinds of flower heads, clumps of grass blades,
 * reeds, boulders, tufts, clover and paving stones. Each is one geometry
 * that the scene draws many times over; how big and where is in placing.ts.
 * Stems, blades and reeds are made one unit tall, to be stretched.
 */
import * as THREE from "three";
import { FLOWER_SIZE, GRASS_SIZE, REED_SIZE, type FlowerKind } from "@/game/world/garden/scenery";
import { at, ball, cone, cylinder, faceted, insideOut, madeOf, merge, normalsUp, paint, paintGradient, part, sheet, swayByHeight, turned, type Vec3 } from "../../lib/geometry";
import { CLOVER, DEW, FLOWER, REED } from "./palette";

/** How far the top of a flower, a clump of blades and a reed sway in the breeze. */
export const SWAY = { flower: 0.12, grass: 0.16, reed: 0.1, small: 0.05 } as const;

/** One point of a leaf or a petal: how far along it, how far up, and half its width there. */
type Rib = readonly [out: number, up: number, half: number];

/** A leaf or a petal lying along +z, dished by `cup` along its middle. */
export function blade(ribs: readonly Rib[], cup = 0): THREE.BufferGeometry {
  if (cup === 0) return sheet(ribs.map(([out, up, half]): Vec3[] => [[-half, up, out], [half, up, out]]));
  return sheet(
    ribs.map(([out, up, half]): Vec3[] => [
      [-half, up + half * cup, out],
      [0, up, out],
      [half, up + half * cup, out],
    ]),
  );
}

/** A drop of dew with a bright spot on it. */
export function dewdrop(radius: number, p: Vec3, detail = 1): THREE.BufferGeometry {
  return merge([
    at(paintGradient(ball(radius, detail), DEW.low, DEW.high), { p, s: [1, 0.86, 1] }),
    part(ball(radius * 0.28, 0), DEW.shine, { p: [p[0] - radius * 0.35, p[1] + radius * 0.55, p[2] + radius * 0.45] }),
  ]);
}

/** A flower's stem, one unit tall, with two broad leaves well above Milo's ears. */
export function buildStem(): THREE.BufferGeometry {
  const leaf = (y: number, yaw: number) => {
    const ribs: Rib[] = [[0.1, 0, 0.08], [0.7, 0.045, 0.42], [1.5, 0.06, 0.5], [2.2, 0.045, 0.28], [2.7, 0.015, 0]];
    return at(paintGradient(blade(ribs, 0.06), FLOWER.leafShade, FLOWER.leaf), { p: [0, y, 0], r: [0, yaw, 0] });
  };
  return swayByHeight(
    merge([paintGradient(cylinder(0.72, 1, 1, 8, true).translate(0, 0.5, 0).scale(0.26, 1, 0.26), FLOWER.stemFoot, FLOWER.stem), leaf(0.38, 0.4), leaf(0.52, 3.3)]),
    SWAY.flower,
  );
}

const petalRing = (count: number, turn: number, make: () => THREE.BufferGeometry, color: string, tilt = 0) =>
  Array.from({ length: count }, (_, i) => madeOf(paint(at(at(make(), { r: [tilt, 0, 0] }), { r: [0, turn + (i * Math.PI * 2) / count, 0] }), color, 1, SWAY.flower), "petal"));

/** A flower's head, for a scale of one, its middle on the origin. Its petals are painted white and take its own colour. */
export function buildFlowerHead(kind: FlowerKind): THREE.BufferGeometry {
  const { reach, below, above } = FLOWER_SIZE[kind];
  if (kind === "daisy") {
    const petal = (long: number, lift: number) => () => blade([[0.4, 0, 0.22], [long * 0.55, lift, 0.44], [long * 0.85, lift * 0.8, 0.38], [long, lift * 0.3, 0.1]], 0.12);
    return merge([
      ...petalRing(9, 0, petal(reach * 0.98, 0.16), "#ffffff"),
      ...petalRing(7, 0.2, petal(reach * 0.84, 0.36), "#e9e9e9"),
      paintGradient(at(ball(0.78, 1), { p: [0, 0.18, 0], s: [1, 0.5, 1] }), FLOWER.heartShade, FLOWER.heart, 0, SWAY.flower),
      // The green cup under it, that Milo sees from below.
      part(cone(0.7, 0.4, 10), FLOWER.leaf, { p: [0, -0.18, 0], r: [Math.PI, 0, 0] }, 0, SWAY.flower),
      ...[0, 2.6].map((a) => sway(dewdrop(0.12, [Math.cos(a) * 1.5, 0.3, Math.sin(a) * 1.5], 0), SWAY.flower)),
    ]);
  }
  if (kind === "cup") {
    const petal = () => blade([[0.25, -below, 0.35], [reach * 0.72, -below * 0.6, 0.72], [reach * 0.95, 0.2, 0.82], [reach * 0.86, above * 0.68, 0.58], [reach * 0.78, above, 0.06]], 0);
    return merge([
      ...petalRing(6, 0, petal, "#ffffff"),
      ...petalRing(6, Math.PI / 6, () => at(petal(), { s: [1, 0.92, 0.9] }), "#e2e2e2"),
      part(ball(0.42, 1), FLOWER.heart, { p: [0, -below * 0.45, 0], s: [1, 1.6, 1] }, 0, SWAY.flower),
      part(cone(0.5, 0.34, 8), FLOWER.leaf, { p: [0, -below, 0], r: [Math.PI, 0, 0] }, 0, SWAY.flower),
    ]);
  }
  // A bell: it hangs open downwards under the bent end of its stem.
  const outline: [number, number][] = [[reach * 0.96, -below], [reach * 0.72, -below * 0.62], [reach * 0.62, -0.1], [reach * 0.44, above * 0.6], [0, above * 0.9]];
  return merge([
    madeOf(paint(turned(outline, 11), "#ffffff", 1, SWAY.flower), "petal"),
    madeOf(paint(insideOut(turned(outline.map(([r, y]) => [Math.max(0, r - 0.05), y - 0.03]), 11)), FLOWER.inside, 1, SWAY.flower), "petal"),
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2;
      return madeOf(part(ball(0.3, 0), "#ffffff", { p: [Math.cos(a) * reach * 0.88, -below + 0.06, Math.sin(a) * reach * 0.88], s: [0.9, 0.6, 0.9] }, 1, SWAY.flower), "petal");
    }),
    part(ball(0.2, 1), FLOWER.heart, { p: [0, -below * 0.95, 0], s: [1, 1.5, 1] }, 0, SWAY.flower),
    part(cone(0.42, 0.4, 8), FLOWER.leaf, { p: [0, above * 0.8, 0] }, 0, SWAY.flower),
  ]);
}

function sway(geometry: THREE.BufferGeometry, by: number): THREE.BufferGeometry {
  const traits = geometry.attributes.traits as THREE.BufferAttribute;
  for (let i = 0; i < traits.count; i++) traits.setY(i, by);
  return geometry;
}

/** A clump of giant grass, one unit tall: seven blades from one foot, arching out, with dew on two of them. */
export function buildGrassClump(): THREE.BufferGeometry {
  const { foot, reach } = GRASS_SIZE;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const turn = (i / 7) * Math.PI * 2 + (i % 2) * 0.3;
    const tall = [1, 0.78, 0.9, 0.66, 0.95, 0.72, 0.85][i];
    const start = foot * (i === 0 ? 0.1 : 0.55);
    const out = reach * (i === 0 ? 0.35 : 0.62 + (i % 3) * 0.19);
    const rows = [0, 0.4, 0.8, 1].map((t): Rib => [start + (out - start) * t ** 2.2, tall * (1 - (1 - t) ** 1.7), 0.21 * (1 - t ** 3) + 0.012]);
    parts.push(at(madeOf(paintGradient(blade(rows, 0), "#a8b8a8", "#ffffff", 1), "blade"), { r: [0, turn, 0] }));
    if (i === 0 || i === 4) {
      const [z, y] = rows[2];
      // Round drops once the clump is stretched to its full height.
      parts.push(at(paintGradient(ball(0.13, 0), DEW.low, DEW.high), { p: [Math.sin(turn) * z, y + 0.012, Math.cos(turn) * z], s: [1, 0.2, 1] }));
    }
  }
  return swayByHeight(merge(parts), SWAY.grass);
}

/** A reed for a height of one: a straight stem with a brown velvet head at the top, and two long leaves. */
export function buildReed(): THREE.BufferGeometry {
  const headShare = REED_SIZE.head / 6;
  const leaf = (turn: number, tall: number) =>
    at(paint(blade([[0.05, 0, 0.12], [0.25, tall * 0.5, 0.13], [0.6, tall * 0.9, 0.08], [0.85, tall, 0]]), REED.leaf), { r: [0, turn, 0] });
  return swayByHeight(
    merge([
      part(cylinder(REED_SIZE.stem * 0.8, REED_SIZE.stem, 0.94, 6, true), REED.stem, { p: [0, 0.47, 0] }),
      part(ball(1, 1), REED.head, { p: [0, 1 - headShare / 2, 0], s: [REED_SIZE.headRadius, headShare / 2, REED_SIZE.headRadius] }),
      leaf(0.6, 0.62),
      leaf(3.6, 0.5),
    ]),
    SWAY.reed,
  );
}

/** A boulder or a pebble, for a scale of one: rounded by rain, paler on top. It takes the colour of its own stone. */
export function buildRock(): THREE.BufferGeometry {
  const rock = new THREE.IcosahedronGeometry(1, 1);
  const positions = rock.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const by = 1 + Math.sin(x * 3.1 + z * 1.7) * 0.07 + Math.cos(y * 2.3 - z * 2.9) * 0.06;
    positions.setXYZ(i, x * by * 0.94, y * by, z * by * 0.94);
  }
  rock.deleteAttribute("uv");
  return madeOf(paintGradient(faceted(rock), "#c4c4c4", "#ffffff", 1), "rock");
}

/** A tuft of short grass, up to Milo's knees. */
export function buildTuft(): THREE.BufferGeometry {
  const parts = Array.from({ length: 6 }, (_, i) => {
    const turn = (i / 6) * Math.PI * 2 + (i % 2) * 0.25;
    const tall = 0.42 + (i % 3) * 0.13;
    return at(madeOf(paintGradient(blade([[0.03, -0.05, 0.06], [0.1, tall * 0.6, 0.055], [0.24, tall, 0]]), "#b9c4b4", "#ffffff", 1), "blade"), { r: [0, turn, 0] });
  });
  return normalsUp(swayByHeight(merge(parts), SWAY.small));
}

/** A patch of clover: three stalks of three round leaves, each with a pale mark. */
export function buildClover(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z, tall, turn] of [[0, 0.16, 0.34, 0], [-0.24, -0.1, 0.26, 0.9], [0.22, -0.16, 0.3, 2]] as const) {
    parts.push(part(cylinder(0.022, 0.028, tall, 4, true), CLOVER.leaf, { p: [x, tall / 2, z] }));
    for (let i = 0; i < 3; i++) {
      const a = turn + (i / 3) * Math.PI * 2;
      const leaf = (color: string, size: number, y: number, out: number) => {
        const flat = new THREE.CircleGeometry(size, size > 0.1 ? 6 : 4);
        flat.deleteAttribute("uv");
        return part(flat, color, { p: [x + Math.cos(a) * out, tall + y, z + Math.sin(a) * out], r: [-Math.PI / 2, 0, 0] });
      };
      parts.push(leaf(CLOVER.leaf, 0.13, 0, 0.12), leaf(CLOVER.mark, 0.055, 0.008, 0.12));
    }
  }
  // One in flower, in a pink of its own.
  parts.push(part(cylinder(0.02, 0.024, 0.44, 4, true), CLOVER.leaf, { p: [0.04, 0.22, -0.02] }), part(ball(0.13, 0), CLOVER.flower, { p: [0.04, 0.48, -0.02] }), part(ball(0.075, 0), CLOVER.flowerTop, { p: [0.04, 0.56, -0.02] }));
  return swayByHeight(merge(parts), SWAY.small);
}

/** A flat paving stone about one unit across, no two edges alike, that takes the colour of its own stone. */
export function buildPavingStone(): THREE.BufferGeometry {
  const sides = 9;
  const ring = (scale: number, y: number): Vec3[] =>
    Array.from({ length: sides + 1 }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      const r = scale * (0.5 + Math.sin(a * 2 + 0.6) * 0.035 + Math.cos(a * 3) * 0.025);
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    });
  const stone = new THREE.BufferGeometry();
  const rows = [ring(1.02, -0.12), ring(1, 0.03), ring(0.88, 0.06)];
  const points: number[] = [];
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3) => points.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let r = 0; r < 2; r++) for (let i = 0; i < sides; i++) quad(rows[r][i], rows[r][i + 1], rows[r + 1][i + 1], rows[r + 1][i]);
  for (let i = 0; i < sides; i++) points.push(...rows[2][i], ...rows[2][i + 1], 0, 0.065, 0);
  stone.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  stone.computeVertexNormals();
  // What is called stone is a wall of many: one that lies by itself is a flat piece of rock.
  return madeOf(paintGradient(stone, "#cfcfcf", "#ffffff", 1), "rock");
}

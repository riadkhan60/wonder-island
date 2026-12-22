import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CACTUS_SIZE, CRAG_SIZE, PALM_SIZE, getScenery, type CactusKind } from "@/game/world/canyon/scenery";
import { topAt } from "../../lib/geometry";
import type { Triangle, Vec3 } from "../../lib/geometry";
import { buildBarrelCactus, buildCactusFlower, buildCrag, buildPalm, buildPebble, buildPricklyPear, buildRock, buildSaguaro, buildTuft, CACTUS_TOP, rockAt, stacked } from "./models";
import { CACTUS, PALM, STRATA } from "./palette";

const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
}

function normals(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const attribute = geometry.attributes.normal;
  return Array.from({ length: attribute.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(attribute, i));
}

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

const out = (point: THREE.Vector3) => Math.hypot(point.x, point.z);

/** The furthest any corner, of those that pass `where`, is from the upright line through the middle. */
function reach(geometry: THREE.BufferGeometry, where: (point: THREE.Vector3) => boolean = () => true): number {
  let furthest = 0;
  for (const point of corners(geometry)) if (where(point)) furthest = Math.max(furthest, out(point));
  return furthest;
}

/** Whether each corner takes the instance's own colour. */
const tinted = (geometry: THREE.BufferGeometry) => corners(geometry).map((_, i) => geometry.attributes.traits.getX(i) > 0.5);

/** How far each corner moves in the breeze. */
const sway = (geometry: THREE.BufferGeometry) => corners(geometry).map((_, i) => geometry.attributes.traits.getY(i));

/** The colour each corner is painted, before any tint. */
function colours(geometry: THREE.BufferGeometry): THREE.Color[] {
  const attribute = geometry.attributes.color;
  return Array.from({ length: attribute.count }, (_, i) => new THREE.Color(attribute.getX(i), attribute.getY(i), attribute.getZ(i)));
}

const same = (a: THREE.Color, b: THREE.Color) => Math.abs(a.r - b.r) < 0.004 && Math.abs(a.g - b.g) < 0.004 && Math.abs(a.b - b.b) < 0.004;

/** Which corners of a model are painted in any of these colours. */
function paintedIn(geometry: THREE.BufferGeometry, ...hexes: string[]): boolean[] {
  const wanted = hexes.map((hex) => new THREE.Color(hex));
  return colours(geometry).map((colour) => wanted.some((want) => same(colour, want)));
}

/** How bright each corner is painted, before any tint. */
const light = (geometry: THREE.BufferGeometry) => colours(geometry).map((colour) => (colour.r + colour.g + colour.b) / 3);

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * Whether a shape is closed, with all its faces turned the same way: every
 * edge of every triangle is also an edge of just one other triangle, which
 * runs along it the other way. `where` picks the triangles to look at, by
 * their first corner.
 */
function closed(geometry: THREE.BufferGeometry, where: (corner: number) => boolean = () => true): boolean {
  const positions = geometry.attributes.position;
  const index = geometry.index;
  const count = index ? index.count : positions.count;
  const name = (i: number) => `${positions.getX(i).toFixed(4)},${positions.getY(i).toFixed(4)},${positions.getZ(i).toFixed(4)}`;
  const edges = new Map<string, number>();
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    if (!where(a)) continue;
    for (const [from, to] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const edge = `${name(from)}>${name(to)}`;
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    }
  }
  for (const [edge, times] of edges) {
    const [from, to] = edge.split(">");
    if (times !== 1 || edges.get(`${to}>${from}`) !== 1) return false;
  }
  return edges.size > 0;
}

/**
 * How much room a closed shape takes up, counting each of its faces by the
 * side it shows: a closed shape turned inside out comes to less than nothing.
 * `where` picks the triangles to count, by their first corner.
 */
function volume(geometry: THREE.BufferGeometry, where: (corner: number) => boolean = () => true): number {
  const positions = geometry.attributes.position;
  const index = geometry.index;
  const count = index ? index.count : positions.count;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let total = 0;
  for (let i = 0; i < count; i += 3) {
    const [ia, ib, ic] = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    if (!where(ia)) continue;
    total += a.fromBufferAttribute(positions, ia).dot(b.fromBufferAttribute(positions, ib).cross(c.fromBufferAttribute(positions, ic))) / 6;
  }
  return total;
}

/** Points gathered into clumps: two points belong to the same clump if they are within `near` of each other, or of points that are. */
function clumps(points: readonly THREE.Vector3[], near: number): THREE.Vector3[][] {
  const groups: THREE.Vector3[][] = [];
  for (const point of points) {
    const touching = groups.filter((group) => group.some((other) => other.distanceTo(point) < near));
    const merged = [point, ...touching.flat()];
    for (const group of touching) groups.splice(groups.indexOf(group), 1);
    groups.push(merged);
  }
  return groups;
}

/**
 * Checks that a round part of a cactus is ribbed: going round it at one
 * height, light and shade take turns, and the light corners (the ridges)
 * stand further out than the dark ones (the furrows between them).
 */
function expectRibs(geometry: THREE.BufferGeometry, where: (point: THREE.Vector3) => boolean, what: string): void {
  const points = corners(geometry);
  const lights = light(geometry);
  const rings = new Map<number, { angle: number; out: number; light: number }[]>();
  points.forEach((point, i) => {
    if (!where(point)) return;
    const key = Math.round(point.y * 1000);
    const ring = rings.get(key) ?? [];
    // A corner shared by several triangles is counted once.
    const angle = Math.atan2(point.z, point.x);
    if (!ring.some((other) => Math.abs(other.angle - angle) < 1e-4)) ring.push({ angle, out: out(point), light: lights[i] });
    rings.set(key, ring);
  });
  const whole = [...rings.values()].filter((ring) => ring.length >= 8);
  expect(whole.length, `${what}: rings`).toBeGreaterThanOrEqual(2);
  for (const ring of whole) {
    ring.sort((a, b) => a.angle - b.angle);
    const middle = mean(ring.map((corner) => corner.light));
    const ridges = ring.filter((corner) => corner.light > middle);
    const furrows = ring.filter((corner) => corner.light <= middle);
    expect(ridges.length, `${what}: as many ridges as furrows`).toBe(furrows.length);
    ring.forEach((corner, k) => expect(corner.light > middle, `${what}: light and shade by turns`).not.toBe(ring[(k + 1) % ring.length].light > middle));
    expect(mean(ridges.map((corner) => corner.out)), `${what}: ridges stand out`).toBeGreaterThan(mean(furrows.map((corner) => corner.out)) * 1.08);
    // Shade enough to see, and not so dark as to look like stripes of paint.
    expect(mean(ridges.map((corner) => corner.light)) - mean(furrows.map((corner) => corner.light)), `${what}: how dark the furrows are`).toBeGreaterThan(0.12);
    expect(mean(furrows.map((corner) => corner.light)), `${what}: how dark the furrows are`).toBeGreaterThan(0.55);
  }
}

/** Checks that every part of a model faces away from the upright line through its middle, or up: none of it is inside out. */
function expectFacesOut(geometry: THREE.BufferGeometry, what: string): void {
  const points = corners(geometry);
  normals(geometry).forEach((normal, i) => {
    const point = points[i];
    const away = out(point) > 1e-6 ? (normal.x * point.x + normal.z * point.z) / out(point) : 0;
    expect(Math.max(away, normal.y), `${what} at (${point.x.toFixed(2)}, ${point.y.toFixed(2)}, ${point.z.toFixed(2)})`).toBeGreaterThan(0.05);
  });
}

/** The height below which a tall cactus has no arms: a kart with its driver passes under them. */
const ARMS_FROM = 1.4;

const SAGUAROS = [0, 1, 2, 3].map((arms) => buildSaguaro(arms));
const BARREL = buildBarrelCactus();
const PEAR = buildPricklyPear();

describe("rock built in level layers", () => {
  // A block narrowing in three levels, the corners of each ring going round from +x towards +z.
  const ring = (y: number, r: number): Vec3[] => [
    [r, y, 0],
    [0, y, r],
    [-r, y, 0],
    [0, y, -r],
  ];
  const rings = [ring(0, 1), ring(1, 0.8), ring(2.5, 0.5)];
  const key = (a: Vec3, b: Vec3) => `${a.join()}>${b.join()}`;
  /** How many times each edge is gone along, in the direction its faces go round. */
  function edges(faces: readonly Triangle[]): Map<string, number> {
    const counts = new Map<string, number>();
    for (const [a, b, c] of faces) for (const [p, q] of [[a, b], [b, c], [c, a]] as const) counts.set(key(p, q), (counts.get(key(p, q)) ?? 0) + 1);
    return counts;
  }
  const looks = ([a, b, c]: Triangle) => new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...c).sub(new THREE.Vector3(...a))).normalize();
  const middle = ([a, b, c]: Triangle) => new THREE.Vector3(...a).add(new THREE.Vector3(...b)).add(new THREE.Vector3(...c)).divideScalar(3);

  it("closes the shape with an underside, leaving no gap: every edge is gone along once each way, by the two faces either side of it", () => {
    const counts = edges(stacked(rings, true));
    for (const [edge, count] of counts) {
      const [from, to] = edge.split(">");
      expect(count, edge).toBe(1);
      expect(counts.get(`${to}>${from}`), edge).toBe(1);
    }
  });

  it("leaves only the bottom ring open without an underside", () => {
    const counts = edges(stacked(rings));
    const bottom = new Set(rings[0].map((corner) => corner.join()));
    for (const [edge, count] of counts) {
      const [from, to] = edge.split(">");
      expect(count, edge).toBe(1);
      const paired = counts.get(`${to}>${from}`) === 1;
      expect(paired || (bottom.has(from) && bottom.has(to)), edge).toBe(true);
    }
  });

  it("turns every face outwards: the walls away from the middle, the top up and the underside down", () => {
    for (const face of stacked(rings, true)) {
      const centre = middle(face);
      const outwards = new THREE.Vector3(centre.x, 0, centre.z);
      const facing = looks(face);
      if (Math.abs(centre.y - 2.5) < 1e-9 && facing.y > 0) expect(facing.y).toBeCloseTo(1, 9);
      else if (Math.abs(centre.y) < 1e-9) expect(facing.y).toBeCloseTo(-1, 9);
      else expect(facing.dot(outwards)).toBeGreaterThan(0);
    }
    const faces = stacked(rings, true);
    expect(faces.filter((face) => looks(face).y > 0.99)).toHaveLength(4);
    expect(faces.filter((face) => looks(face).y < -0.99)).toHaveLength(4);
  });

  it("paints each face the rock of the layer its middle is in, the last rock from the highest floor up", () => {
    const rockOf = rockAt([1, 2], ["low", "middle", "high"]);
    const at = (y: number) => rockOf(new THREE.Vector3(0.3, y, -0.2));
    expect([-3, 0.5, 0.999].map(at)).toEqual(["low", "low", "low"]);
    expect([1, 1.5, 1.999].map(at)).toEqual(["middle", "middle", "middle"]);
    expect([2, 2.5, 40].map(at)).toEqual(["high", "high", "high"]);
  });
});

describe("the tall cacti of Turbo Canyon", () => {
  const { trunk, reach: armReach, height } = CACTUS_SIZE.saguaro;

  /** The arms of a tall cactus: each a clump of corners out beyond its trunk. */
  const armsOf = (cactus: THREE.BufferGeometry) =>
    clumps(
      corners(cactus).filter((p) => out(p) > trunk * 1.25),
      0.45,
    );

  it.each([0, 1, 2, 3])("stands as tall as the scenery says, on a trunk as thick as the round that stops a kart, with %i arms", (arms) => {
    const cactus = SAGUAROS[arms];
    const box = bounds(cactus);
    expect(box.max.y).toBeGreaterThan(height * 0.97);
    expect(box.max.y).toBeLessThan(height * 1.01);
    // Its foot goes into the sand, so none of it hangs in the air on the side of a dune.
    expect(box.min.y).toBeLessThan(-0.2);
    expect(box.min.y).toBeGreaterThan(-0.5);
    const foot = reach(cactus, (p) => p.y > 0 && p.y < 0.6);
    expect(foot).toBeGreaterThan(trunk * 0.9);
    expect(foot).toBeLessThan(trunk * 1.05);
    // Up to where the arms begin, nothing is wider than the trunk.
    expect(reach(cactus, (p) => p.y < ARMS_FROM)).toBeLessThan(trunk * 1.1);
    // The top of the trunk is the top of the cactus.
    expect(topAt(cactus, 0, 0)).toBeCloseTo(box.max.y, 3);
  });

  it("grows as many arms as it is asked for, out to where the scenery leaves room and no further", () => {
    expect(armsOf(SAGUAROS[0])).toHaveLength(0);
    expect(reach(SAGUAROS[0])).toBeLessThan(trunk * 1.1);
    for (const arms of [1, 2, 3]) {
      const cactus = SAGUAROS[arms];
      expect(armsOf(cactus), `${arms} arms`).toHaveLength(arms);
      expect(reach(cactus), `${arms} arms`).toBeGreaterThan(armReach * 0.85);
      expect(reach(cactus), `${arms} arms`).toBeLessThanOrEqual(armReach);
    }
  });

  it("holds its arms up: clear of a kart brushing past the trunk, each turning upwards, none as high as the top", () => {
    for (const arm of armsOf(SAGUAROS[3])) {
      const heights = arm.map((p) => p.y);
      expect(Math.min(...heights)).toBeGreaterThan(ARMS_FROM);
      expect(Math.max(...heights)).toBeLessThan(height - 0.4);
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(1);
      // The upright part of an arm stands out at its end, not against the trunk.
      const top = arm.reduce((a, b) => (b.y > a.y ? b : a));
      expect(out(top)).toBeGreaterThan(trunk * 1.6);
    }
    // No two arms are alike, and they do not all grow on one side.
    const tops = armsOf(SAGUAROS[3]).map((arm) => Math.max(...arm.map((p) => p.y)));
    expect(new Set(tops.map((top) => top.toFixed(1))).size).toBe(3);
    const middle = armsOf(SAGUAROS[3]).reduce((sum, arm) => sum.add(arm.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(arm.length)), new THREE.Vector3());
    expect(out(middle.divideScalar(3))).toBeLessThan(0.5);
  });

  it("grows each arm out of the inside of its trunk, so the open end of no arm shows", () => {
    // Below its domed top a trunk has no corner this near its middle: the corners found here are where arms begin, hidden inside it.
    const hidden = (cactus: THREE.BufferGeometry) => new Set(corners(cactus).filter((p) => out(p) < trunk * 0.7 && p.y > ARMS_FROM && p.y < height - 0.5).map((p) => p.toArray().map((v) => v.toFixed(3)).join()));
    expect(hidden(SAGUAROS[0]).size).toBe(0);
    for (const arms of [1, 2, 3]) expect(hidden(SAGUAROS[arms]).size, `${arms} arms`).toBeGreaterThanOrEqual(arms * 6);
  });

  it("is green all over: ribbed in light and shade, taking each cactus's own green", () => {
    for (const cactus of SAGUAROS) expect(tinted(cactus).every(Boolean)).toBe(true);
    expectRibs(SAGUAROS[0], (p) => p.y > 0 && p.y < height - 0.5, "the trunk");
    // Painted in greys only, for the green to come through as it is.
    for (const colour of colours(SAGUAROS[3])) {
      expect(Math.abs(colour.r - colour.g)).toBeLessThan(0.004);
      expect(Math.abs(colour.g - colour.b)).toBeLessThan(0.004);
    }
    // The arms are ribbed as well: they have both light and shade.
    for (const arm of armsOf(SAGUAROS[3])) {
      const lights = light(SAGUAROS[3]);
      const points = corners(SAGUAROS[3]);
      const own = arm.map((p) => lights[points.findIndex((q) => q.equals(p))]);
      expect(Math.max(...own) - Math.min(...own)).toBeGreaterThan(0.12);
    }
  });

  it("stands stiff in the breeze, and faces outwards all the way up", () => {
    for (const cactus of SAGUAROS) expect(sway(cactus).every((amount) => amount === 0)).toBe(true);
    expectFacesOut(SAGUAROS[0], "the trunk");
  });

  it("is cheap enough to draw fifty times over", () => {
    expect(triangles(SAGUAROS[0])).toBeLessThan(200);
    for (const arms of [1, 2, 3]) {
      const more = triangles(SAGUAROS[arms]) - triangles(SAGUAROS[arms - 1]);
      expect(more).toBeGreaterThan(40);
      expect(more).toBeLessThan(125);
    }
  });
});

describe("the round cacti", () => {
  const { trunk, reach: wide, height } = CACTUS_SIZE.barrel;

  it("is a squat ball, as wide as the round that stops a kart", () => {
    const box = bounds(BARREL);
    expect(box.max.y).toBeGreaterThan(height * 0.95);
    expect(box.max.y).toBeLessThan(height * 1.02);
    expect(box.min.y).toBeLessThan(-0.1);
    expect(box.min.y).toBeGreaterThan(-0.35);
    expect(reach(BARREL)).toBeLessThanOrEqual(wide);
    expect(reach(BARREL, (p) => p.y > 0.15 && p.y < 0.55)).toBeGreaterThan(trunk * 0.95);
    expect(topAt(BARREL, 0, 0)).toBeCloseTo(box.max.y, 3);
  });

  it("is ribbed all round, takes its own green everywhere, stands stiff and faces outwards", () => {
    expectRibs(BARREL, (p) => p.y > 0 && p.y < height * 0.8, "the round cactus");
    expect(tinted(BARREL).every(Boolean)).toBe(true);
    expect(sway(BARREL).every((amount) => amount === 0)).toBe(true);
    expectFacesOut(BARREL, "the round cactus");
  });

  it("is cheap enough to draw sixty times over", () => {
    expect(triangles(BARREL)).toBeLessThan(220);
  });
});

describe("the prickly pears", () => {
  const { trunk, reach: wide, height } = CACTUS_SIZE.prickly;
  const fruit = paintedIn(PEAR, CACTUS.fruit);

  it("is a clump about as high as Milo, within the room the scenery leaves it", () => {
    const box = bounds(PEAR);
    expect(box.max.y).toBeGreaterThan(height * 0.93);
    expect(box.max.y).toBeLessThan(height * 1.02);
    expect(box.min.y).toBeLessThan(-0.05);
    expect(box.min.y).toBeGreaterThan(-0.35);
    expect(reach(PEAR)).toBeLessThanOrEqual(wide);
    expect(reach(PEAR)).toBeGreaterThan(wide * 0.7);
    // Down where a kart bumps into it, it is about as wide as its round.
    expect(reach(PEAR, (p) => p.y < 0.45)).toBeLessThan(trunk * 1.1);
    expect(reach(PEAR, (p) => p.y < 0.45)).toBeGreaterThan(trunk * 0.5);
  });

  it("is made of flat pads standing on end: far more of it faces sideways than up or down", () => {
    const pads = normals(PEAR).filter((_, i) => !fruit[i]);
    expect(mean(pads.map((normal) => Math.abs(normal.y)))).toBeLessThan(0.45);
    // Pads all the way up: some near the sand, some at the top, and some between.
    const green = corners(PEAR).filter((_, i) => !fruit[i]);
    for (const [from, to] of [
      [0, 0.3],
      [0.5, 0.8],
      [1, height],
    ]) {
      expect(green.filter((p) => p.y > from && p.y < to).length, `pads from ${from} to ${to}`).toBeGreaterThan(8);
    }
  });

  it("makes each pad a closed leaf with some thickness to it, right side out, so it is there from whichever side it is seen", () => {
    expect(closed(PEAR, (corner) => !fruit[corner])).toBe(true);
    expect(closed(PEAR, (corner) => fruit[corner])).toBe(true);
    // Eight pads of a few litres each.
    expect(volume(PEAR, (corner) => !fruit[corner])).toBeGreaterThan(0.025);
    expect(volume(PEAR, (corner) => fruit[corner])).toBeGreaterThan(0);
  });

  it("is green, each pad lighter towards its top, and no green tints the red fruit on its upper pads", () => {
    const tint = tinted(PEAR);
    const lights = light(PEAR);
    const points = corners(PEAR);
    expect(fruit.filter(Boolean).length).toBeGreaterThan(20);
    points.forEach((point, i) => {
      expect(tint[i], `at ${point.y.toFixed(2)}`).toBe(!fruit[i]);
      if (fruit[i]) expect(point.y).toBeGreaterThan(0.6);
    });
    const fruits = clumps(
      points.filter((_, i) => fruit[i]),
      0.16,
    );
    expect(fruits.length).toBeGreaterThanOrEqual(3);
    expect(fruits.length).toBeLessThanOrEqual(6);
    // The pads are painted in greys, with light and shade among them.
    const greys = lights.filter((_, i) => !fruit[i]);
    expect(Math.max(...greys) - Math.min(...greys)).toBeGreaterThan(0.2);
    expect(Math.min(...greys)).toBeGreaterThan(0.55);
  });

  it("stands stiff, and is cheap enough to draw forty times over", () => {
    expect(sway(PEAR).every((amount) => amount === 0)).toBe(true);
    expect(triangles(PEAR)).toBeLessThan(280);
  });
});

describe("the flowers on the cacti", () => {
  const flower = buildCactusFlower();

  it.each([
    ["saguaro", SAGUAROS],
    ["barrel", [BARREL]],
    ["prickly", [PEAR]],
  ] as [CactusKind, THREE.BufferGeometry[]][])("knows where the top of a %s is, for a flower to sit on", (kind, models) => {
    const [x, y, z] = CACTUS_TOP[kind];
    for (const model of models) {
      const top = topAt(model, x, z);
      expect(top).not.toBeNull();
      expect(Math.abs(top! - y)).toBeLessThan(0.03);
      // It is the top: nothing of the cactus stands more than a finger above it.
      expect(bounds(model).max.y - y).toBeLessThan(0.05);
    }
  });

  it("is a little open flower, sitting on what is under it", () => {
    const box = bounds(flower);
    expect(box.max.y).toBeLessThan(0.3);
    expect(box.max.y).toBeGreaterThan(0.08);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.06);
    expect(box.min.y).toBeLessThanOrEqual(0);
    expect(reach(flower)).toBeGreaterThan(0.16);
    expect(reach(flower)).toBeLessThan(0.3);
  });

  it("has white petals that take the flower's colour, round a middle that keeps its own", () => {
    const eye = paintedIn(flower, CACTUS.flowerEye);
    const tint = tinted(flower);
    const lights = light(flower);
    expect(eye.filter(Boolean).length).toBeGreaterThan(5);
    expect(tint.filter(Boolean).length).toBeGreaterThan(20);
    corners(flower).forEach((point, i) => {
      expect(tint[i]).toBe(!eye[i]);
      if (!eye[i]) expect(lights[i]).toBeGreaterThan(0.99);
      // The middle is in the middle.
      if (eye[i]) expect(out(point)).toBeLessThan(0.08);
    });
  });

  it("is cheap, and lit from above so no petal goes dark", () => {
    expect(triangles(flower)).toBeLessThanOrEqual(72);
    const eye = paintedIn(flower, CACTUS.flowerEye);
    normals(flower).forEach((normal, i) => {
      if (!eye[i]) expect(normal.y).toBeGreaterThan(0);
    });
  });
});

/** Whether every triangle of a model is flat: its three corners face the same way. */
function flatFaced(geometry: THREE.BufferGeometry): boolean {
  if (geometry.index) return false;
  const all = normals(geometry);
  for (let i = 0; i < all.length; i += 3) if (all[i].distanceTo(all[i + 1]) > 1e-4 || all[i].distanceTo(all[i + 2]) > 1e-4) return false;
  return true;
}

describe("the boulders and pebbles", () => {
  it("makes a boulder one wide and one high above its middle, with as much again below to sink into the sand", () => {
    const rock = buildRock();
    const box = bounds(rock);
    expect(box.max.y).toBeGreaterThan(0.95);
    expect(box.max.y).toBeLessThan(1.05);
    expect(box.min.y).toBeLessThan(-0.6);
    // A kart bumps into it where it is seen to be.
    expect(reach(rock, (p) => Math.abs(p.y) < 0.2)).toBeGreaterThan(0.85);
    expect(reach(rock)).toBeLessThan(1.02);
    expect(triangles(rock)).toBeLessThanOrEqual(100);
  });

  it("makes it a block of sandstone: flat faces, a table of a top, lighter above than at its foot, in its own red", () => {
    const rock = buildRock();
    expect(flatFaced(rock)).toBe(true);
    expect(tinted(rock).every(Boolean)).toBe(true);
    expect(sway(rock).every((amount) => amount === 0)).toBe(true);
    const points = corners(rock);
    const lights = light(rock);
    // Many of its corners lie level at the top.
    expect(points.filter((p) => p.y > 0.86).length).toBeGreaterThan(20);
    expect(mean(lights.filter((_, i) => points[i].y > 0.6))).toBeGreaterThan(mean(lights.filter((_, i) => points[i].y < 0)) + 0.1);
    expect(Math.min(...lights)).toBeGreaterThan(0.5);
  });

  it("lays the sandstone in level layers: going up a boulder, the stone steps a little darker again and again", () => {
    const rock = buildRock();
    const points = corners(rock);
    const lights = light(rock);
    const faces: { y: number; light: number }[] = [];
    for (let i = 0; i < points.length; i += 3) faces.push({ y: (points[i].y + points[i + 1].y + points[i + 2].y) / 3, light: lights[i] });
    faces.sort((a, b) => a.y - b.y);
    const darker = faces.filter((face, i) => i > 0 && face.light < faces[i - 1].light - 0.03).length;
    expect(darker).toBeGreaterThanOrEqual(3);
    // Layers, not stripes of paint: one is only a little darker than the next.
    for (let i = 1; i < faces.length; i++) expect(Math.abs(faces[i].light - faces[i - 1].light)).toBeLessThan(0.2);
  });

  it("makes both stones closed and right side out", () => {
    expect(closed(buildRock())).toBe(true);
    expect(closed(buildPebble())).toBe(true);
    // A boulder is about as big as a ball one across each way; a pebble, of few faces, a little less.
    expect(volume(buildRock())).toBeGreaterThan(2.5);
    expect(volume(buildPebble())).toBeGreaterThan(1.5);
  });

  it("makes a pebble a small stone of a few flat faces", () => {
    const pebble = buildPebble();
    const box = bounds(pebble);
    expect(box.max.y).toBeGreaterThan(0.9);
    expect(box.max.y).toBeLessThan(1.05);
    expect(box.min.y).toBeLessThan(-0.5);
    expect(reach(pebble)).toBeLessThan(1.05);
    expect(reach(pebble)).toBeGreaterThan(0.8);
    expect(triangles(pebble)).toBeLessThanOrEqual(24);
    expect(flatFaced(pebble)).toBe(true);
    expect(tinted(pebble).every(Boolean)).toBe(true);
  });
});

describe("the dry grass", () => {
  const tuft = buildTuft();

  it("is a low tuft of a few blades that a kart drives straight through", () => {
    const box = bounds(tuft);
    expect(box.max.y).toBeGreaterThan(0.45);
    expect(box.max.y).toBeLessThan(0.85);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.1);
    expect(reach(tuft)).toBeLessThan(0.6);
    expect(reach(tuft)).toBeGreaterThan(0.25);
    expect(triangles(tuft)).toBeLessThanOrEqual(24);
  });

  it("takes its own colour of straw, is lit like the sand it grows from, and bends in the breeze from the foot up", () => {
    expect(tinted(tuft).every(Boolean)).toBe(true);
    for (const normal of normals(tuft)) expect(normal.y).toBeCloseTo(1, 5);
    const sways = sway(tuft);
    const points = corners(tuft);
    expect(sways.filter((amount) => amount > 0.01).length).toBeGreaterThan(points.length * 0.3);
    points.forEach((point, i) => {
      if (point.y < 0.05) expect(sways[i]).toBeLessThan(0.002);
    });
    expect(Math.max(...sways)).toBeLessThan(0.15);
  });
});

describe("the palms of the oasis", () => {
  const palm = buildPalm();
  const { trunk, reach: wide, height } = PALM_SIZE;
  const points = corners(palm);
  const paints = colours(palm);
  /** Leaves are the green of the palm: more green in them than red. */
  const leafy = paints.map((colour) => colour.g > colour.r * 1.1);
  const dates = paintedIn(palm, PALM.dates);

  it("stands as tall as the scenery says, its leaves reaching as far as it says and no further", () => {
    const box = bounds(palm);
    expect(box.max.y).toBeGreaterThan(height * 0.95);
    expect(box.max.y).toBeLessThan(height * 1.02);
    expect(box.min.y).toBeLessThan(-0.15);
    expect(box.min.y).toBeGreaterThan(-0.5);
    expect(reach(palm)).toBeGreaterThan(wide * 0.85);
    expect(reach(palm)).toBeLessThanOrEqual(wide);
  });

  it("stands on a trunk as thick as the round that stops a kart, and upright where a kart could meet it", () => {
    const foot = reach(palm, (p) => p.y > 0 && p.y < 0.4);
    expect(foot).toBeGreaterThan(trunk * 0.9);
    expect(foot).toBeLessThan(trunk * 1.15);
    expect(reach(palm, (p) => p.y < 1.6)).toBeLessThan(trunk * 1.2);
  });

  it("holds its crown high, so no leaf hides Milo or a kart from the camera", () => {
    expect(leafy.filter(Boolean).length).toBeGreaterThan(100);
    points.forEach((point, i) => {
      if (leafy[i]) expect(point.y).toBeGreaterThan(3);
    });
    // The leaves spread all round the top, long ones hanging and shorter ones standing up.
    const leaves = points.filter((_, i) => leafy[i]);
    for (let quarter = 0; quarter < 4; quarter++) {
      const from = (quarter * Math.PI) / 2 - Math.PI;
      expect(leaves.filter((p) => out(p) > 1.2 && Math.atan2(p.z, p.x) > from && Math.atan2(p.z, p.x) < from + Math.PI / 2).length, `quarter ${quarter}`).toBeGreaterThan(5);
    }
    expect(Math.max(...leaves.map((p) => p.y))).toBeGreaterThan(height * 0.95);
  });

  it("is painted in its own colours, which no tint changes: a brown trunk, green leaves, and orange dates hanging under the crown", () => {
    expect(tinted(palm).some(Boolean)).toBe(false);
    const dark = new THREE.Color(PALM.trunkDark);
    const pale = new THREE.Color(PALM.trunk);
    points.forEach((point, i) => {
      if (point.y > 3) return;
      // The trunk is somewhere between its two browns.
      expect(paints[i].r, `trunk at ${point.y.toFixed(2)}`).toBeGreaterThanOrEqual(dark.r - 0.004);
      expect(paints[i].r, `trunk at ${point.y.toFixed(2)}`).toBeLessThanOrEqual(pale.r + 0.004);
      expect(paints[i].r).toBeGreaterThan(paints[i].g);
    });
    const bunches = clumps(
      points.filter((_, i) => dates[i]),
      0.3,
    );
    expect(bunches.length).toBeGreaterThanOrEqual(2);
    for (const date of points.filter((_, i) => dates[i])) {
      expect(date.y).toBeGreaterThan(3.4);
      expect(date.y).toBeLessThan(height - 0.5);
      expect(out(date)).toBeLessThan(1);
    }
    // Leaves in two greens, darker where they hang low and lighter where they arch up.
    const shade = new THREE.Color(PALM.leafShade);
    const bright = new THREE.Color(PALM.leaf);
    expect(paints.some((colour, i) => leafy[i] && same(colour, shade))).toBe(true);
    expect(paints.some((colour, i) => leafy[i] && same(colour, bright))).toBe(true);
    // No leaf is one flat green: out along the leaves, well clear of the heart they grow from, the green goes through many shades.
    const along = new Set(paints.filter((_, i) => leafy[i] && out(points[i]) > 1.2).map((colour) => colour.g.toFixed(2)));
    expect(along.size).toBeGreaterThanOrEqual(4);
  });

  it("sways at the crown and stands still at the foot", () => {
    const sways = sway(palm);
    points.forEach((point, i) => {
      if (point.y < 0.5) expect(sways[i]).toBeLessThan(0.002);
      if (leafy[i]) expect(sways[i]).toBeGreaterThan(0.02);
    });
    expect(Math.max(...sways)).toBeLessThan(0.2);
  });

  it("is cheap enough for seven of them", () => {
    expect(triangles(palm)).toBeLessThan(760);
  });
});

describe("the crags on the canyon's walls", () => {
  const crag = buildCrag();
  const { reach: wide, height } = CRAG_SIZE;
  const points = corners(crag);
  const paints = colours(crag);

  it("is a pinnacle as tall and as wide as the scenery says: wide at its foot, where it stops a kart, and narrow at its top", () => {
    const box = bounds(crag);
    expect(box.max.y).toBeGreaterThan(height * 0.97);
    expect(box.max.y).toBeLessThan(height * 1.01);
    expect(reach(crag)).toBeLessThanOrEqual(wide * 1.001);
    expect(reach(crag, (p) => Math.abs(p.y) < 0.25)).toBeGreaterThan(wide * 0.85);
    expect(reach(crag, (p) => p.y > height * 0.8)).toBeLessThan(wide * 0.5);
    // It steps in as it rises: never wider higher up than lower down.
    let widest = Infinity;
    for (let y = 0; y < height; y += 0.25) {
      const here = reach(crag, (p) => p.y >= y && p.y < y + 0.25);
      if (here === 0) continue;
      expect(here, `at ${y.toFixed(2)}`).toBeLessThanOrEqual(widest + 0.02);
      widest = here;
    }
  });

  it("is no neat column: round its foot some edges stand well in from others, and no edge runs straight up", () => {
    const foot = points.filter((p) => p.y < bounds(crag).min.y + 1e-3);
    expect(Math.min(...foot.map(out))).toBeLessThan(Math.max(...foot.map(out)) * 0.9);
    expect(new Set(foot.map((p) => out(p).toFixed(2))).size).toBeGreaterThanOrEqual(4);
    // Each level is turned a little from the one below it: no corner at ground level stands right over one of the foot.
    const turn = (p: THREE.Vector3) => Math.atan2(p.z, p.x);
    const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const ground = points.filter((p) => Math.abs(p.y) < 1e-3);
    expect(ground.length).toBeGreaterThan(0);
    for (const corner of ground) expect(Math.min(...foot.map((other) => apart(turn(corner), turn(other))))).toBeGreaterThan(0.05);
  });

  it("goes well down into the bank, so no gap shows under it where the ground falls away", () => {
    expect(bounds(crag).min.y).toBeLessThan(-0.6);
    expect(reach(crag, (p) => p.y < -0.5)).toBeGreaterThan(wide * 0.8);
  });

  it("is built in level layers of the banks' own red rock, with one pale layer of sandstone", () => {
    const rock = new THREE.Color(STRATA.rock);
    const dark = new THREE.Color(STRATA.rockDark);
    const pale = new THREE.Color(STRATA.pale);
    const layers: { y: number; colour: string }[] = [];
    for (let i = 0; i < points.length; i += 3) {
      // Each triangle is in one colour, and it is one of the three.
      expect(same(paints[i], paints[i + 1]) && same(paints[i], paints[i + 2])).toBe(true);
      const colour = [rock, dark, pale].find((each) => same(each, paints[i]));
      expect(colour, `a triangle at ${points[i].y.toFixed(2)}`).toBeDefined();
      layers.push({ y: (points[i].y + points[i + 1].y + points[i + 2].y) / 3, colour: colour!.getHexString() });
    }
    // Going up, the colour of the rock changes again and again, and at any one height it is all one colour.
    layers.sort((a, b) => a.y - b.y);
    const order = layers.filter((layer, i) => i === 0 || layer.colour !== layers[i - 1].colour).map((layer) => layer.colour);
    expect(order.length).toBeGreaterThanOrEqual(6);
    expect(order.length).toBeLessThanOrEqual(12);
    expect(order.filter((colour) => colour === pale.getHexString())).toHaveLength(1);
    expect(order).toContain(rock.getHexString());
    expect(order).toContain(dark.getHexString());
    // The pale layer is a band up in the top half, thin enough to be a layer and thick enough to see.
    const band = layers.filter((layer) => layer.colour === pale.getHexString()).map((layer) => layer.y);
    expect(Math.min(...band)).toBeGreaterThan(height * 0.4);
    expect(Math.max(...band) - Math.min(...band)).toBeLessThan(0.4);
    expect(band.length).toBeGreaterThanOrEqual(8);
  });

  it("is solid rock: flat faces, no tint, no sway", () => {
    expect(flatFaced(crag)).toBe(true);
    expect(tinted(crag).some(Boolean)).toBe(false);
    expect(sway(crag).every((amount) => amount === 0)).toBe(true);
    expect(triangles(crag)).toBeLessThan(260);
  });

  it("faces outwards all round, with ledges that catch the light", () => {
    expectFacesOut(crag, "the crag");
    // Three ledges and the flat top: faces that look up at four heights, each right round the crag.
    const levels = new Map<string, number>();
    normals(crag).forEach((normal, i) => {
      if (i % 3 !== 0 || normal.y <= 0.9) return;
      const level = ((points[i].y + points[i + 1].y + points[i + 2].y) / 3).toFixed(1);
      levels.set(level, (levels.get(level) ?? 0) + 1);
    });
    expect(levels.size).toBeGreaterThanOrEqual(4);
    for (const [level, faces] of levels) expect(faces, `the ledge at ${level}`).toBeGreaterThanOrEqual(8);
  });
});

describe("the whole desert", () => {
  it("costs less to draw than a forest: under seventy thousand triangles for everything scattered over it", () => {
    const { cacti, rocks, tufts, palms, crags } = getScenery();
    const cactus = { barrel: triangles(BARREL), prickly: triangles(PEAR) };
    let total = 0;
    for (const each of cacti) {
      total += each.kind === "saguaro" ? triangles(SAGUAROS[each.arms]) : cactus[each.kind];
      if (each.flower) total += triangles(buildCactusFlower());
    }
    total += triangles(buildRock()) * rocks.filter((rock) => rock.solid).length;
    total += triangles(buildPebble()) * rocks.filter((rock) => !rock.solid).length;
    total += triangles(buildTuft()) * tufts.length;
    total += triangles(buildPalm()) * palms.length;
    total += triangles(buildCrag()) * crags.length;
    expect(total).toBeLessThan(70_000);
    expect(total).toBeGreaterThan(20_000);
  });

  it("has a model for every number of arms the scenery asks for", () => {
    for (const cactus of getScenery().cacti) {
      if (cactus.kind === "saguaro") expect(SAGUAROS[cactus.arms], `${cactus.arms} arms`).toBeDefined();
    }
  });
});

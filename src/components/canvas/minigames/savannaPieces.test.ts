import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { SOLID_KINDS, SOLID_THINGS, TRACK_ANIMALS, TRAY_HOLES, trayPlaceX, type SolidKind } from "@/game/logic/minigames";
import { FRIENDS, GAME_SAVANNA, GAME_SOLIDS, MILO } from "../lib/palette";
import { itemGeometry, restPose, sparkleColor, targetGeometry, type RestPose } from "./pieces";
import { footprint, type Point } from "./savannaPieces";

const S = GAME_SAVANNA;
const HEIGHTS = ["1", "2", "3", "4", "5"];
const HOLES = Array.from({ length: TRAY_HOLES }, (_, hole) => hole);
const RIND = [S.rind, S.rindStripe];

const triangles = (geometry: THREE.BufferGeometry) =>
  (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** A piece with three corners of its own for every triangle, however it was put together. */
const flat = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.toNonIndexed() : geometry);

const sameColor = (paint: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number, color: THREE.Color) =>
  Math.abs(paint.getX(i) - color.r) < 1e-4 && Math.abs(paint.getY(i) - color.g) < 1e-4 && Math.abs(paint.getZ(i) - color.b) < 1e-4;

/**
 * The corners of a piece that were painted in any of these colours, in the
 * order they come: three for every triangle of those colours.
 */
function painted(piece: THREE.BufferGeometry, ...colors: string[]): THREE.Vector3[] {
  const geometry = flat(piece);
  const wanted = colors.map((color) => new THREE.Color(color));
  const paint = geometry.attributes.color;
  const positions = geometry.attributes.position;
  const found: THREE.Vector3[] = [];
  for (let i = 0; i < paint.count; i++) {
    if (wanted.some((color) => sameColor(paint, i, color))) found.push(new THREE.Vector3().fromBufferAttribute(positions, i));
  }
  return found;
}

/** Every corner that is not painted in one of these colours. */
function unpainted(piece: THREE.BufferGeometry, ...colors: string[]): THREE.Vector3[] {
  const geometry = flat(piece);
  const skip = colors.map((color) => new THREE.Color(color));
  const paint = geometry.attributes.color;
  const positions = geometry.attributes.position;
  const rest: THREE.Vector3[] = [];
  for (let i = 0; i < paint.count; i++) {
    if (!skip.some((color) => sameColor(paint, i, color))) rest.push(new THREE.Vector3().fromBufferAttribute(positions, i));
  }
  return rest;
}

const xs = (corners: THREE.Vector3[]) => corners.map((corner) => corner.x);
const ys = (corners: THREE.Vector3[]) => corners.map((corner) => corner.y);
const zs = (corners: THREE.Vector3[]) => corners.map((corner) => corner.z);
const least = (values: number[]) => values.reduce((a, b) => Math.min(a, b), Infinity);
const most = (values: number[]) => values.reduce((a, b) => Math.max(a, b), -Infinity);
const spread = (values: number[]) => most(values) - least(values);
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
/** Where the corners lie, rounded, as one line of text: two pieces with the same line look the same. */
const signature = (corners: THREE.Vector3[]) =>
  corners.map((corner) => `${corner.x.toFixed(3)},${corner.y.toFixed(3)},${corner.z.toFixed(3)}`).join(" ");
const footSignature = (corners: THREE.Vector3[]) => corners.map((corner) => `${corner.x.toFixed(3)},${corner.z.toFixed(3)}`).join(" ");

/** Where the corners of a piece end up once it has settled with this pose. */
const posed = (corners: THREE.Vector3[], pose: RestPose) =>
  corners.map((corner) => corner.clone().multiplyScalar(pose.scale).add(new THREE.Vector3(pose.x, pose.y, pose.z)));

/**
 * The middles along x, from left to right, of the separate things among some
 * corners (three for every triangle): triangles that share a corner belong to
 * the same thing, so every melon on a plate is one.
 */
function middlesAlongX(corners: THREE.Vector3[]): number[] {
  const key = (corner: THREE.Vector3) => `${corner.x.toFixed(4)},${corner.y.toFixed(4)},${corner.z.toFixed(4)}`;
  const parent = new Map<string, string>();
  const root = (start: string): string => {
    let at = start;
    while (parent.get(at) !== at) at = parent.get(at)!;
    parent.set(start, at);
    return at;
  };
  for (const corner of corners) if (!parent.has(key(corner))) parent.set(key(corner), key(corner));
  for (let i = 0; i + 2 < corners.length; i += 3) {
    const first = root(key(corners[i]));
    for (const other of [corners[i + 1], corners[i + 2]]) parent.set(root(key(other)), first);
  }
  const things = new Map<string, number[]>();
  for (const corner of corners) {
    const thing = root(key(corner));
    things.set(thing, [...(things.get(thing) ?? []), corner.x]);
  }
  return [...things.values()].map((along) => (least(along) + most(along)) / 2).sort((a, b) => a - b);
}

// ---------------------------------------------------------------------------
// Telling shapes apart
// ---------------------------------------------------------------------------

/** Where the edges of some triangles cross the level `y`: the outline of a slice through them. */
function slice(corners: THREE.Vector3[], y: number): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i + 2 < corners.length; i += 3) {
    const triangle = [corners[i], corners[i + 1], corners[i + 2]];
    for (let k = 0; k < 3; k++) {
      const a = triangle[k];
      const b = triangle[(k + 1) % 3];
      if ((a.y - y) * (b.y - y) < 0) points.push(a.clone().lerp(b, (y - a.y) / (b.y - a.y)));
    }
  }
  return points;
}

/** How far a slice reaches from the upright line through `middle`, and how much of the circle that reach draws it fills. */
function sliceLook(points: THREE.Vector3[], middle: THREE.Vector3): { reach: number; fill: number } {
  const around = points
    .map((point) => ({ angle: Math.atan2(point.z - middle.z, point.x - middle.x), x: point.x - middle.x, z: point.z - middle.z }))
    .sort((a, b) => a.angle - b.angle);
  const reach = most(around.map((point) => Math.hypot(point.x, point.z)));
  let area = 0;
  around.forEach((point, i) => {
    const next = around[(i + 1) % around.length];
    area += (point.x * next.z - next.x * point.z) / 2;
  });
  return { reach, fill: area / (Math.PI * reach * reach) };
}

type Solid = SolidKind | "something else";

/** Which of Mika's five shapes some triangles make, judged by how wide their slices are, low, half-way up and high, and whether they are round. */
function solidOf(corners: THREE.Vector3[]): Solid {
  const box = new THREE.Box3().setFromPoints(corners);
  const middle = box.getCenter(new THREE.Vector3());
  const height = box.max.y - box.min.y;
  const at = (t: number) => sliceLook(slice(corners, box.min.y + t * height), middle);
  const low = at(0.1);
  const half = at(0.5);
  const high = at(0.9);
  const round = half.fill > 0.85;
  const square = half.fill > 0.55 && half.fill < 0.75;
  if (high.reach < 0.3 * low.reach && half.reach > 0.4 * low.reach && half.reach < 0.65 * low.reach) {
    return round ? "cone" : square ? "pyramid" : "something else";
  }
  if (Math.abs(high.reach - low.reach) < 0.08 * half.reach && Math.abs(half.reach - low.reach) < 0.08 * half.reach) {
    return round ? "cylinder" : square ? "cube" : "something else";
  }
  if (low.reach < 0.75 * half.reach && high.reach < 0.75 * half.reach && round) return "sphere";
  return "something else";
}

// ---------------------------------------------------------------------------
// The pieces of each game
// ---------------------------------------------------------------------------

const giraffe = (kind: string) => itemGeometry("heights", { kind });
const tree = (kind: string) => targetGeometry("heights", { kind });
const plate = (melons: number) => itemGeometry("fives", { kind: String(melons) });
const trayTarget = (had: number) => ({ kind: String(TRAY_HOLES - had), shows: [String(had)] });
const tray = (had: number) => targetGeometry("fives", trayTarget(had));
const animal = (kind: string) => itemGeometry("tracks", { kind });
const tracks = (kind: string) => targetGeometry("tracks", { kind });
const block = (kind: string) => itemGeometry("solids", { kind });
const thing = (kind: SolidKind) => targetGeometry("solids", { kind, shows: [SOLID_THINGS[kind]] });

describe("Gigi's giraffes and trees", () => {
  it.each(HEIGHTS)("makes the giraffe and the tree of height %s just as tall as each other", (kind) => {
    expect(Math.abs(bounds(giraffe(kind)).max.y - bounds(tree(kind)).max.y)).toBeLessThan(0.02);
  });

  it("makes every height a clear step taller than the one before", () => {
    const tops = HEIGHTS.map((kind) => bounds(giraffe(kind)).max.y);
    for (let i = 1; i < tops.length; i++) expect(tops[i] - tops[i - 1]).toBeGreaterThan(0.2);
    expect(tops[4] / tops[0]).toBeGreaterThan(2.4);
  });

  it("grows a taller giraffe mostly in its neck and legs, so it is still a giraffe and not just a bigger one", () => {
    const slimness = HEIGHTS.map((kind) => {
      const box = bounds(giraffe(kind));
      return (box.max.x - box.min.x) / box.max.y;
    });
    for (let i = 1; i < slimness.length; i++) expect(slimness[i]).toBeLessThan(slimness[i - 1]);
    expect(slimness[4]).toBeLessThan(slimness[0] * 0.65);
  });

  it("stands every giraffe side-on, facing right, with its muzzle at the front of its head", () => {
    for (const kind of HEIGHTS) {
      const piece = giraffe(kind);
      const box = bounds(piece);
      const muzzle = painted(piece, FRIENDS.giraffe.muzzle);
      expect(muzzle.length, kind).toBeGreaterThan(30);
      expect(most(xs(muzzle)), kind).toBeCloseTo(box.max.x, 2);
      expect(least(ys(muzzle)), kind).toBeGreaterThan(box.max.y * 0.7);
      // Seen from the front of the mat, the piece is its side: it reaches much further along the mat than into it.
      expect(box.max.x - box.min.x, kind).toBeGreaterThan((box.max.z - box.min.z) * 1.8);
    }
  });

  it("spots every giraffe on both sides, on its body and up its neck", () => {
    for (const kind of HEIGHTS) {
      const height = bounds(giraffe(kind)).max.y;
      const patches = painted(giraffe(kind), FRIENDS.giraffe.patch);
      expect(patches.filter((corner) => corner.z > 0.03).length, kind).toBeGreaterThan(40);
      expect(patches.filter((corner) => corner.z < -0.03).length, kind).toBeGreaterThan(40);
      expect(patches.filter((corner) => corner.y < height * 0.5).length, kind).toBeGreaterThan(30);
      expect(patches.filter((corner) => corner.y > height * 0.5 && corner.y < height * 0.85).length, kind).toBeGreaterThan(10);
    }
  });

  it("crowns every tree with a wide, flat roof of leaves at the very top", () => {
    for (const kind of HEIGHTS) {
      const leaves = painted(tree(kind), S.leaves);
      expect(most(ys(leaves)), kind).toBeCloseTo(bounds(tree(kind)).max.y, 3);
      expect(spread(ys(leaves)), kind).toBeLessThan(0.25);
      expect(spread(xs(leaves)), kind).toBeGreaterThan(0.6);
    }
  });

  it("makes all the trees alike but for their height, so only height tells them apart", () => {
    const crowns = HEIGHTS.map((kind) => footSignature(painted(tree(kind), S.leaves, S.leavesUnder)));
    expect(new Set(crowns).size).toBe(1);
    const mounds = HEIGHTS.map((kind) => signature(painted(tree(kind), S.mound, S.grass)));
    expect(new Set(mounds).size).toBe(1);
  });

  it("settles a giraffe beside its tree, just as tall, nibbling the edge of the leaves", () => {
    for (const kind of HEIGHTS) {
      const pose = restPose("heights", { kind }, 0, 1);
      // Standing on the mat, life-size, level with the tree: anything else would make it look taller or shorter.
      expect(pose.scale, kind).toBe(1);
      expect(pose.y, kind).toBe(0);
      expect(pose.z, kind).toBe(0);
      const muzzle = posed(painted(giraffe(kind), FRIENDS.giraffe.muzzle), pose);
      const leaves = painted(tree(kind), S.leaves, S.leavesUnder);
      const edge = least(xs(leaves));
      expect(most(xs(muzzle)), kind).toBeGreaterThan(edge + 0.02);
      expect(most(xs(muzzle)), kind).toBeLessThan(edge + 0.16);
      expect(most(ys(muzzle)), kind).toBeGreaterThan(least(ys(leaves)));
      // Its head stays out of the trunk, and so does all the rest of it.
      const giraffeCorners = posed(unpainted(giraffe(kind)), pose);
      expect(most(xs(giraffeCorners)), kind).toBeLessThan(least(xs(painted(tree(kind), S.bark))));
    }
  });

  it("keeps a giraffe and its tree light enough for five of each", () => {
    for (const kind of HEIGHTS) {
      expect(triangles(giraffe(kind)), kind).toBeLessThan(1500);
      expect(triangles(tree(kind)), kind).toBeLessThan(1000);
    }
  });
});

describe("Hugo's melon trays", () => {
  it.each([0, 1, 2, 3, 4])("puts %i melons into the holes of a tray, from the left", (had) => {
    const middles = middlesAlongX(painted(tray(had), ...RIND));
    expect(middles).toHaveLength(had);
    middles.forEach((x, hole) => expect(x).toBeCloseTo(trayPlaceX(hole), 2));
  });

  it("gives every tray five dark holes, so the empty ones are easy to count", () => {
    for (const had of [0, 2, 4]) {
      const middles = middlesAlongX(painted(tray(had), S.hole));
      expect(middles).toHaveLength(TRAY_HOLES);
      middles.forEach((x, hole) => expect(x).toBeCloseTo(trayPlaceX(hole), 2));
    }
  });

  it.each([1, 2, 3, 4, 5])("puts %i melons on a plate, in a row as far apart as the holes", (melons) => {
    const middles = middlesAlongX(painted(plate(melons), ...RIND));
    expect(middles).toHaveLength(melons);
    middles.forEach((x, i) => expect(x).toBeCloseTo(trayPlaceX(i) - (trayPlaceX(melons - 1) + trayPlaceX(0)) / 2, 2));
  });

  it("drops every melon of the right plate into an empty hole, level with the melons already there", () => {
    const level = most(ys(painted(tray(4), ...RIND)));
    for (const had of [0, 1, 2, 3, 4]) {
      const melons = TRAY_HOLES - had;
      const pose = restPose("fives", trayTarget(had), 0, 1);
      const arrived = posed(painted(plate(melons), ...RIND), pose);
      const middles = middlesAlongX(arrived);
      expect(middles).toHaveLength(melons);
      middles.forEach((x, i) => expect(x, `${had}`).toBeCloseTo(trayPlaceX(had + i), 2));
      expect(most(ys(arrived)), `${had}`).toBeCloseTo(level, 3);
      // The plate itself sinks out of sight inside the tray, which then looks full.
      const dish = posed(painted(plate(melons), S.plate, S.plateInside), pose);
      const wood = painted(tray(had), S.tray);
      expect(most(ys(dish)), `${had}`).toBeLessThan(most(ys(wood)));
      expect(least(xs(dish)), `${had}`).toBeGreaterThan(least(xs(wood)));
      expect(most(xs(dish)), `${had}`).toBeLessThan(most(xs(wood)));
      expect(least(zs(dish)), `${had}`).toBeGreaterThan(least(zs(wood)));
      expect(most(zs(dish)), `${had}`).toBeLessThan(most(zs(wood)));
    }
  });

  it("makes every melon alike, in a tray and on a plate", () => {
    const one = painted(plate(1), ...RIND);
    const inTray = painted(tray(1), ...RIND);
    expect(one).toHaveLength(inTray.length);
    expect(spread(ys(one))).toBeCloseTo(spread(ys(inTray)), 4);
    expect(spread(xs(one))).toBeCloseTo(spread(xs(inTray)), 4);
  });

  it("makes all the trays alike but for their melons", () => {
    const wood = HOLES.map((had) => signature(painted(tray(had), S.tray, S.trayEdge, S.hole)));
    expect(new Set(wood).size).toBe(1);
  });

  it("keeps a tray and a plate light enough for four of each", () => {
    for (const had of HOLES) expect(triangles(tray(had)), `${had}`).toBeLessThan(1800);
    for (const melons of [1, 2, 3, 4, 5]) expect(triangles(plate(melons)), `${melons}`).toBeLessThan(1600);
  });
});

/** The area of a flat outline, and where its middle is. */
function outlineLook(outline: readonly Point[]): { area: number; x: number; y: number; width: number; depth: number } {
  let area = 0;
  outline.forEach(([x, y], i) => {
    const [nextX, nextY] = outline[(i + 1) % outline.length];
    area += (x * nextY - nextX * y) / 2;
  });
  const outlineXs = outline.map(([x]) => x);
  const outlineYs = outline.map(([, y]) => y);
  return { area: Math.abs(area), x: mean(outlineXs), y: mean(outlineYs), width: spread(outlineXs), depth: spread(outlineYs) };
}

describe("Zara's animals and their tracks", () => {
  it("gives every animal prints of a shape of their own", () => {
    const prints = TRACK_ANIMALS.map((kind) => footSignature(painted(tracks(kind), S.print)));
    expect(new Set(prints).size).toBe(TRACK_ANIMALS.length);
  });

  it("makes an elephant's prints big and round", () => {
    const pieces = footprint("elephant");
    expect(pieces).toHaveLength(1);
    const look = outlineLook(pieces[0]);
    expect(look.width).toBeGreaterThan(0.25);
    expect(look.width / look.depth).toBeGreaterThan(0.85);
    expect(look.width / look.depth).toBeLessThan(1.18);
  });

  it("makes a zebra's hoof prints round too, but much smaller than an elephant's", () => {
    const pieces = footprint("zebra");
    expect(pieces).toHaveLength(1);
    const look = outlineLook(pieces[0]);
    expect(look.width / look.depth).toBeGreaterThan(0.8);
    expect(look.width / look.depth).toBeLessThan(1.25);
    expect(look.width).toBeLessThan(outlineLook(footprint("elephant")[0]).width * 0.7);
  });

  it("splits a giraffe's hoof prints in two, each half the mirror image of the other", () => {
    const pieces = footprint("giraffe");
    expect(pieces).toHaveLength(2);
    const [left, right] = pieces;
    expect(left).toHaveLength(right.length);
    const mirrored = right.map(([x, y]) => `${x.toFixed(3)},${(-y).toFixed(3)}`).sort();
    expect(left.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).sort()).toEqual(mirrored);
    const looks = pieces.map(outlineLook);
    expect(Math.abs(looks[0].y - looks[1].y)).toBeGreaterThan(looks[0].depth);
  });

  it("gives a hippo's prints four small toes in front of a round pad", () => {
    const looks = footprint("hippo").map(outlineLook).sort((a, b) => b.area - a.area);
    expect(looks).toHaveLength(5);
    const [pad, ...toes] = looks;
    for (const toe of toes) {
      expect(toe.area).toBeLessThan(pad.area * 0.4);
      expect(toe.x).toBeGreaterThan(pad.x);
    }
  });

  it("webs a duck's prints: one piece, with three toes", () => {
    const pieces = footprint("duck");
    expect(pieces).toHaveLength(1);
    const outline = pieces[0];
    const heel = outline.reduce((back, point) => (point[0] < back[0] ? point : back));
    const far = outline.map(([x, y]) => Math.hypot(x - heel[0], y - heel[1]));
    const furthest = most(far);
    const tips = far.filter((distance, i) => {
      const before = far[(i - 1 + far.length) % far.length];
      const after = far[(i + 1) % far.length];
      return distance > before && distance > after && distance > furthest * 0.8;
    });
    expect(tips).toHaveLength(3);
  });

  it("presses a trail of prints into the board, walking from left to right", () => {
    for (const kind of TRACK_ANIMALS) {
      const board = tracks(kind);
      const prints = painted(board, S.print);
      const sand = painted(board, S.sand);
      expect(prints.length, kind).toBeGreaterThan(30);
      expect(spread(ys(prints)), kind).toBeLessThan(0.005);
      expect(least(ys(prints)), kind).toBeGreaterThan(most(ys(sand)) - 0.001);
      expect(least(xs(prints)), kind).toBeLessThan(-0.4);
      expect(least(xs(prints)), kind).toBeGreaterThan(least(xs(sand)));
    }
  });

  it("stands every animal at the end of its trail, facing the way it walked", () => {
    for (const kind of TRACK_ANIMALS) {
      const pose = restPose("tracks", { kind }, 0, 1);
      const body = posed(unpainted(animal(kind)), pose);
      const sand = painted(tracks(kind), S.sand);
      const prints = painted(tracks(kind), S.print);
      expect(least(ys(body)), kind).toBeCloseTo(most(ys(sand)), 2);
      expect(least(xs(body)), kind).toBeGreaterThan(least(xs(sand)));
      expect(most(xs(body)), kind).toBeLessThan(most(xs(sand)));
      expect(least(zs(body)), kind).toBeGreaterThan(least(zs(sand)));
      expect(most(zs(body)), kind).toBeLessThan(most(zs(sand)));
      // Most of the trail lies behind the animal, where it can still be seen.
      expect(least(xs(body)), kind).toBeGreaterThan(least(xs(prints)) + 0.4);
      const eyes = posed(painted(animal(kind), MILO.eye), pose);
      expect(eyes.length, kind).toBeGreaterThan(20);
      expect(mean(xs(eyes)), kind).toBeGreaterThan((least(xs(body)) + most(xs(body))) / 2);
    }
  });

  it("makes all the boards alike but for their prints", () => {
    const boards = TRACK_ANIMALS.map((kind) => signature(painted(tracks(kind), S.sand)));
    expect(new Set(boards).size).toBe(1);
  });

  it("keeps every animal and its board light enough for five of each", () => {
    for (const kind of TRACK_ANIMALS) {
      expect(triangles(animal(kind)), kind).toBeLessThan(1800);
      expect(triangles(tracks(kind)), kind).toBeLessThan(800);
    }
  });
});

/** The colours of the part of each of Mika's things that has its shape. */
const SHAPED: Record<SolidKind, string[]> = {
  sphere: [GAME_SOLIDS.sphere.main, GAME_SOLIDS.sphere.second, GAME_SOLIDS.sphere.third, GAME_SOLIDS.sphere.fourth],
  cube: [GAME_SOLIDS.cube.main],
  cone: [GAME_SOLIDS.cone.main, GAME_SOLIDS.cone.stripe],
  cylinder: [GAME_SOLIDS.cylinder.main],
  pyramid: [GAME_SOLIDS.pyramid.main],
};

describe("Mika's blocks and the things shaped like them", () => {
  it.each(SOLID_KINDS)("cuts the %s block in its own shape", (kind) => {
    expect(solidOf(painted(block(kind), S.block))).toBe(kind);
  });

  it("makes every block of the same wood, so only the shape tells them apart", () => {
    for (const kind of SOLID_KINDS) expect(unpainted(block(kind), S.block), kind).toHaveLength(0);
  });

  it.each(SOLID_KINDS)("makes the thing that goes with the %s the same shape", (kind) => {
    expect(solidOf(painted(thing(kind), ...SHAPED[kind]))).toBe(kind);
  });

  it("keeps a place on every rug for the block, beside the thing", () => {
    for (const kind of SOLID_KINDS) {
      const pose = restPose("solids", { kind }, 0, 1);
      const placed = posed(unpainted(block(kind)), pose);
      const rug = painted(thing(kind), S.rug, S.rugEdge);
      const shaped = painted(thing(kind), ...SHAPED[kind]);
      expect(least(xs(placed)), kind).toBeGreaterThan(most(xs(shaped)) + 0.05);
      expect(least(ys(placed)), kind).toBeCloseTo(most(ys(rug)), 2);
      for (const corner of placed) expect(Math.hypot(corner.x, corner.z), kind).toBeLessThan(most(xs(rug)));
      // The ring that keeps the place lies under the block.
      const spot = painted(thing(kind), S.spot);
      expect(mean(xs(spot)), kind).toBeCloseTo((least(xs(placed)) + most(xs(placed))) / 2, 1);
    }
  });

  it("makes all the rugs alike but for their things", () => {
    const rugs = SOLID_KINDS.map((kind) => signature(painted(thing(kind), S.rug, S.rugEdge, S.spot)));
    expect(new Set(rugs).size).toBe(1);
  });

  it("keeps the blocks and the things light enough for five of each", () => {
    for (const kind of SOLID_KINDS) {
      expect(triangles(block(kind)), kind).toBeLessThan(600);
      expect(triangles(thing(kind)), kind).toBeLessThan(1800);
    }
  });
});

describe("the sparkles of the savanna games", () => {
  it("sparkles leafy green at a tree and melon green at a tray", () => {
    expect(sparkleColor("heights", "3")).toBe(S.leaves);
    expect(sparkleColor("fives", "2")).toBe(S.rind);
  });

  it("sparkles in a colour of each animal's own at its tracks", () => {
    const colors = TRACK_ANIMALS.map((kind) => sparkleColor("tracks", kind));
    expect(new Set(colors).size).toBe(TRACK_ANIMALS.length);
    expect(colors).not.toContain("#ffffff");
  });

  it("sparkles in the colour of the thing whose shape was matched", () => {
    for (const kind of SOLID_KINDS) expect(sparkleColor("solids", kind), kind).toBe(GAME_SOLIDS[kind].main);
  });
});

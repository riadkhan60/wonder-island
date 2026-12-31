import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BUSH_SIZE, CLUTTER_SIZE, TREE_SIZE, getScenery, type TreeKind } from "@/game/world/town/scenery";
import { WOOD } from "../../lib/palette";
import { buildBrickStack, buildBush, buildCone, buildPallet, buildPebble, buildPipeStack, buildRock, buildTree, buildTuft, PALLET_HEIGHT } from "./models";
import { BRICKS, BUSHES, CONE, PIPES, TIMBER } from "./palette";

const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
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
function paintedIn(geometry: THREE.BufferGeometry, ...hexes: readonly string[]): boolean[] {
  const wanted = hexes.map((hex) => new THREE.Color(hex));
  return colours(geometry).map((colour) => wanted.some((want) => same(colour, want)));
}

/** Whether a colour is a grey, which takes the tint it is given and nothing else. */
const grey = (colour: THREE.Color) => Math.abs(colour.r - colour.g) < 0.004 && Math.abs(colour.g - colour.b) < 0.004;

const MODELS: [string, () => THREE.BufferGeometry, number][] = [
  ["a round tree", () => buildTree("round"), 220],
  ["a tall tree", () => buildTree("tall"), 220],
  ["a bush", () => buildBush(false), 120],
  ["a bush in flower", () => buildBush(true), 120],
  ["a traffic cone", buildCone, 60],
  ["a pallet", buildPallet, 80],
  ["a stack of bricks", buildBrickStack, 100],
  ["a stack of pipes", buildPipeStack, 90],
  ["a boulder", buildRock, 80],
  ["a pebble", buildPebble, 24],
  ["a tuft of grass", buildTuft, 20],
];

describe("the scenery of Builder's Town", () => {
  it("builds each scenery model under its triangle budget", () => {
    for (const [name, build, budget] of MODELS) expect(triangles(build()), name).toBeLessThanOrEqual(budget);
  });

  it("paints every model for the scenery's material: a colour, how much the tint takes, and how far it sways, at every corner", () => {
    for (const [name, build] of MODELS) {
      const geometry = build();
      const count = geometry.attributes.position.count;
      expect(geometry.attributes.normal?.count, name).toBe(count);
      expect(geometry.attributes.color?.count, name).toBe(count);
      expect(geometry.attributes.traits?.count, name).toBe(count);
    }
  });

  it("costs less to draw than the canyon's desert: under fifty thousand triangles for everything scattered over the town", () => {
    const scenery = getScenery();
    const layers = scenery.pallets.reduce((sum, stack) => sum + stack.layers, 0);
    const flowering = scenery.bushes.filter((bush) => bush.flowers).length;
    const total =
      scenery.trees.reduce((sum, tree) => sum + triangles(buildTree(tree.kind)), 0) +
      (scenery.bushes.length - flowering) * triangles(buildBush(false)) +
      flowering * triangles(buildBush(true)) +
      scenery.rocks.reduce((sum, rock) => sum + triangles(rock.solid ? buildRock() : buildPebble()), 0) +
      scenery.cones.length * triangles(buildCone()) +
      layers * triangles(buildPallet()) +
      scenery.bricks.length * triangles(buildBrickStack()) +
      scenery.pipes.length * triangles(buildPipeStack()) +
      scenery.tufts.length * triangles(buildTuft());
    expect(total).toBeLessThan(50000);
  });
});

describe("the trees", () => {
  const KINDS: TreeKind[] = ["round", "tall"];

  it("grows each kind as tall as the scenery says, its crown reaching as far as it says and no further, on a trunk as thick as it says", () => {
    for (const kind of KINDS) {
      const tree = buildTree(kind);
      const size = TREE_SIZE[kind];
      const box = bounds(tree);
      expect(box.max.y, kind).toBeLessThanOrEqual(size.height + 1e-6);
      expect(box.max.y, kind).toBeGreaterThan(size.height * 0.92);
      expect(reach(tree), kind).toBeLessThanOrEqual(size.reach + 1e-6);
      expect(reach(tree), kind).toBeGreaterThan(size.reach * 0.85);
      // The trunk, where Milo and the digger meet it.
      const trunk = reach(tree, (point) => point.y < 0.8);
      expect(trunk, kind).toBeLessThanOrEqual(size.trunk + 1e-6);
      expect(trunk, kind).toBeGreaterThan(size.trunk * 0.8);
      // Its foot goes down into the ground, so no gap shows under it on a slope.
      expect(box.min.y, kind).toBeLessThan(-0.1);
    }
    // The round tree spreads; the tall one is narrow.
    expect(TREE_SIZE.round.reach).toBeGreaterThan(TREE_SIZE.tall.reach * 1.5);
  });

  it("holds its crown up clear of Milo's head", () => {
    for (const kind of KINDS) {
      const tree = buildTree(kind);
      const leafy = tinted(tree);
      const lowest = Math.min(...corners(tree).filter((_, i) => leafy[i]).map((point) => point.y));
      expect(lowest, kind).toBeGreaterThan(1.5);
    }
  });

  it("paints its crown in greys that take each tree's own green, lighter on top, and its trunk in bark that keeps its brown", () => {
    for (const kind of KINDS) {
      const tree = buildTree(kind);
      const leafy = tinted(tree);
      const paint = colours(tree);
      const points = corners(tree);
      const bark = paintedIn(tree, WOOD.trunk, WOOD.trunkDark);
      points.forEach((point, i) => {
        if (leafy[i]) expect(grey(paint[i]), `${kind}: a leaf at ${point.y.toFixed(2)}`).toBe(true);
        else expect(bark[i], `${kind}: the trunk at ${point.y.toFixed(2)}`).toBe(true);
      });
      // Every corner of the trunk is bark; every corner high in the crown is leaf.
      points.forEach((point, i) => {
        if (point.y < 1) expect(leafy[i], `${kind} at ${point.y.toFixed(2)}`).toBe(false);
      });
      const crown = points.map((point, i) => ({ point, light: paint[i].r })).filter((_, i) => leafy[i]);
      const top = crown.filter(({ point }) => point.y > TREE_SIZE[kind].height * 0.8);
      const under = crown.filter(({ point }) => point.y < TREE_SIZE[kind].height * 0.55);
      const mean = (list: { light: number }[]) => list.reduce((sum, each) => sum + each.light, 0) / list.length;
      expect(top.length, kind).toBeGreaterThan(0);
      expect(under.length, kind).toBeGreaterThan(0);
      expect(mean(top), kind).toBeGreaterThan(mean(under));
    }
  });

  it("sways at the crown and stands still at the foot", () => {
    for (const kind of KINDS) {
      const tree = buildTree(kind);
      const moves = sway(tree);
      corners(tree).forEach((point, i) => {
        if (point.y < 1) expect(moves[i], `${kind} at ${point.y.toFixed(2)}`).toBe(0);
      });
      expect(Math.max(...moves), kind).toBeGreaterThan(0.02);
    }
  });
});

describe("the bushes", () => {
  it("is a low mound as wide and as tall as the scenery says, sitting down into the ground", () => {
    for (const flowers of [false, true]) {
      const bush = buildBush(flowers);
      const box = bounds(bush);
      expect(reach(bush)).toBeLessThanOrEqual(BUSH_SIZE.reach + 1e-6);
      expect(reach(bush)).toBeGreaterThan(BUSH_SIZE.reach * 0.85);
      expect(box.max.y).toBeLessThanOrEqual(BUSH_SIZE.height + 1e-6);
      expect(box.max.y).toBeGreaterThan(BUSH_SIZE.height * 0.85);
      expect(box.min.y).toBeLessThan(0);
    }
  });

  it("takes each bush's own green, and only a bush in flower wears flowers, in colours of their own that no tint changes", () => {
    const plain = buildBush(false);
    expect(paintedIn(plain, ...BUSHES.flowers).some(Boolean)).toBe(false);
    expect(tinted(plain).every(Boolean)).toBe(true);
    const flowering = buildBush(true);
    const flowers = paintedIn(flowering, ...BUSHES.flowers);
    const leafy = tinted(flowering);
    for (const colour of BUSHES.flowers) expect(paintedIn(flowering, colour).some(Boolean), colour).toBe(true);
    corners(flowering).forEach((point, i) => {
      expect(leafy[i], `a corner at ${point.y.toFixed(2)}`).toBe(!flowers[i]);
      // The flowers are out on the bush, where they show, not down at its foot.
      if (flowers[i]) expect(point.y).toBeGreaterThan(BUSH_SIZE.height * 0.3);
    });
  });
});

describe("the stones", () => {
  it("makes a boulder one wide and one high above its middle, with more below to sink into the ground, and a pebble the same shape", () => {
    for (const stone of [buildRock(), buildPebble()]) {
      const box = bounds(stone);
      expect(reach(stone)).toBeCloseTo(1, 2);
      expect(box.max.y).toBeCloseTo(1, 2);
      expect(box.min.y).toBeLessThan(-0.6);
    }
  });

  it("cuts each stone in flat faces of grey that take each stone's own colour", () => {
    for (const stone of [buildRock(), buildPebble()]) {
      expect(tinted(stone).every(Boolean)).toBe(true);
      expect(colours(stone).every(grey)).toBe(true);
      const normals = stone.attributes.normal;
      for (let i = 0; i < normals.count; i += 3) {
        for (const k of [1, 2]) expect(normals.getX(i + k) === normals.getX(i) && normals.getY(i + k) === normals.getY(i) && normals.getZ(i + k) === normals.getZ(i)).toBe(true);
      }
    }
  });
});

describe("the tufts of grass", () => {
  it("is a low tuft of a few blades the digger drives straight through, taking its own green and bending in the breeze from the foot up", () => {
    const tuft = buildTuft();
    const box = bounds(tuft);
    expect(box.max.y).toBeLessThan(0.8);
    expect(reach(tuft)).toBeLessThan(0.5);
    expect(tinted(tuft).every(Boolean)).toBe(true);
    const moves = sway(tuft);
    corners(tuft).forEach((point, i) => {
      if (point.y < 0.01) expect(moves[i]).toBe(0);
    });
    expect(Math.max(...moves)).toBeGreaterThan(0.03);
  });
});

describe("the builders' things", () => {
  const still = (geometry: THREE.BufferGeometry) => tinted(geometry).every((each) => !each) && sway(geometry).every((each) => each === 0);

  it("stands a traffic cone about knee high to Milo, no wider than the scenery leaves room for: orange with a white band, on a dark foot", () => {
    const cone = buildCone();
    const box = bounds(cone);
    expect(reach(cone)).toBeLessThanOrEqual(CLUTTER_SIZE.cone + 1e-6);
    expect(box.max.y).toBeGreaterThan(0.55);
    expect(box.max.y).toBeLessThan(0.8);
    expect(box.min.y).toBeCloseTo(0, 5);
    const body = paintedIn(cone, CONE.body);
    const band = paintedIn(cone, CONE.band);
    const foot = paintedIn(cone, CONE.foot);
    expect(body.every((each, i) => each || band[i] || foot[i])).toBe(true);
    const points = corners(cone);
    const heights = (which: boolean[]) => points.filter((_, i) => which[i]).map((point) => point.y);
    expect(Math.max(...heights(foot))).toBeLessThan(0.08);
    expect(Math.min(...heights(band))).toBeGreaterThan(0.2);
    expect(Math.max(...heights(band))).toBeLessThan(box.max.y - 0.1);
    expect(Math.max(...heights(body))).toBeCloseTo(box.max.y, 5);
    expect(still(cone)).toBe(true);
  });

  it("lays a pallet flat on the ground, no wider than the scenery leaves room for, and just as high as one pallet stands on the next", () => {
    const pallet = buildPallet();
    const box = bounds(pallet);
    expect(reach(pallet)).toBeLessThanOrEqual(CLUTTER_SIZE.pallet + 1e-6);
    expect(reach(pallet)).toBeGreaterThan(CLUTTER_SIZE.pallet * 0.75);
    expect(PALLET_HEIGHT).toBeGreaterThanOrEqual(0.12);
    expect(PALLET_HEIGHT).toBeLessThanOrEqual(0.3);
    expect(box.min.y).toBeCloseTo(0, 5);
    expect(box.max.y).toBeCloseTo(PALLET_HEIGHT, 5);
    expect(paintedIn(pallet, TIMBER.light, TIMBER.dark).every(Boolean)).toBe(true);
    expect(still(pallet)).toBe(true);
  });

  it("piles new bricks in courses on the ground, each brick showing in its own shade of brick red", () => {
    const bricks = buildBrickStack();
    const box = bounds(bricks);
    expect(reach(bricks)).toBeLessThanOrEqual(CLUTTER_SIZE.bricks + 1e-6);
    expect(reach(bricks)).toBeGreaterThan(CLUTTER_SIZE.bricks * 0.7);
    expect(box.min.y).toBeCloseTo(0, 5);
    expect(box.max.y).toBeGreaterThan(0.4);
    expect(box.max.y).toBeLessThan(0.8);
    expect(paintedIn(bricks, ...BRICKS).every(Boolean)).toBe(true);
    for (const shade of BRICKS) expect(paintedIn(bricks, shade).some(Boolean), shade).toBe(true);
    expect(still(bricks)).toBe(true);
  });

  it("closes each pipe right at its edge, corner on corner, so that no gap shows between its wall and its dark inside", () => {
    const position = buildPipeStack().attributes.position;
    const dark = paintedIn(buildPipeStack(), PIPES.inside);
    const long = Math.max(...Array.from({ length: position.count }, (_, i) => position.getX(i)));
    const edge = (inside: boolean) => new Set(Array.from({ length: position.count }, (_, i) => i).filter((i) => dark[i] === inside && position.getX(i) > long - 1e-4).map((i) => `${(position.getY(i) + 1e-6).toFixed(3)} ${(position.getZ(i) + 1e-6).toFixed(3)}`));
    const [wall, end] = [edge(false), edge(true)];
    expect(wall.size).toBe(21);
    for (const corner of wall) expect(end.has(corner), corner).toBe(true);
  });

  it("stacks pipes on their sides on the ground, in the stack's own colour, with dark open ends", () => {
    const pipes = buildPipeStack();
    const box = bounds(pipes);
    expect(reach(pipes)).toBeLessThanOrEqual(CLUTTER_SIZE.pipes + 1e-6);
    expect(reach(pipes)).toBeGreaterThan(CLUTTER_SIZE.pipes * 0.75);
    expect(box.min.y).toBeCloseTo(0, 5);
    expect(box.max.y).toBeLessThan(0.9);
    // Lying down: longer along the ground than they stand high.
    expect(Math.max(box.max.x - box.min.x, box.max.z - box.min.z)).toBeGreaterThan(1.5);
    const ends = paintedIn(pipes, PIPES.inside);
    const tint = tinted(pipes);
    expect(ends.some(Boolean)).toBe(true);
    colours(pipes).forEach((colour, i) => {
      if (ends[i]) expect(tint[i]).toBe(false);
      else {
        expect(tint[i]).toBe(true);
        expect(grey(colour)).toBe(true);
      }
    });
    expect(sway(pipes).every((each) => each === 0)).toBe(true);
  });
});

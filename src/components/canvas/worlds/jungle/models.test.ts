import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { bridgeDeckHeight } from "@/game/world/props";
import {
  BRIDGES,
  EAST_STUMPS,
  FALLS,
  fallsHeight,
  FLOWERS,
  GEMS,
  GIANT_LEAVES,
  HOME,
  HUT_STUMPS,
  KAPOK,
  MOSSY_BOULDERS,
  POOL_STONES,
  PUP_BEDS,
  WARM_POOL,
  SKY_POOL_WATER,
} from "@/game/world/jungle/layout";
import { BUSH_SIZE, getScenery, TREE_SIZE, TREE_TRUNK, type TreeKind } from "@/game/world/jungle/scenery";
import { PATHS } from "@/game/world/jungle/sites";
import { pathDistance, terrainHeight } from "@/game/world/jungle/terrain";
import {
  bareRock,
  buildBigFlower,
  buildBush,
  buildCliffFace,
  buildFallsRock,
  buildFallsSheet,
  buildRestingStones,
  buildSkyPool,
  restingPlaces,
  buildFern,
  buildFlower,
  buildHut,
  buildKapok,
  buildLeafClump,
  buildLilyFlower,
  buildLilyPad,
  buildMossyBoulder,
  buildPoolStone,
  buildReeds,
  buildRock,
  buildRopeBridge,
  buildStump,
  buildTree,
  buildWarmPool,
  HUT_FLOOR,
  HUT_FRONT,
  HUT_HEIGHT,
  HUT_WALL,
  kapokRootWalls,
  TREE_CROWN,
} from "./models";
import { BIG_FLOWER, VINE } from "./palette";

const triangles = (geometry: THREE.BufferGeometry) =>
  (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** Every corner of a model. */
function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
}

/** The furthest any corner, of those that pass `where`, is from the upright line through the middle. */
function reach(geometry: THREE.BufferGeometry, where: (point: THREE.Vector3) => boolean = () => true): number {
  let furthest = 0;
  for (const point of corners(geometry)) if (where(point)) furthest = Math.max(furthest, Math.hypot(point.x, point.z));
  return furthest;
}

/** How much of a model takes the instance's own colour, and how much of it moves in the breeze. */
function traitsOf(geometry: THREE.BufferGeometry): { tinted: number; swaying: number; count: number } {
  const traits = geometry.attributes.traits;
  let tinted = 0;
  let swaying = 0;
  for (let i = 0; i < traits.count; i++) {
    if (traits.getX(i) > 0.5) tinted++;
    if (traits.getY(i) > 0.01) swaying++;
  }
  return { tinted, swaying, count: traits.count };
}

/** The corners of a model painted exactly one colour. */
function paintedIn(geometry: THREE.BufferGeometry, hex: string): THREE.Vector3[] {
  const colour = new THREE.Color(hex);
  const colors = geometry.attributes.color;
  const points = corners(geometry);
  return points.filter(
    (_, i) => Math.abs(colors.getX(i) - colour.r) < 0.004 && Math.abs(colors.getY(i) - colour.g) < 0.004 && Math.abs(colors.getZ(i) - colour.b) < 0.004,
  );
}

const KINDS: readonly TreeKind[] = ["canopy", "palm", "banana"];
const STUMP_FLIGHTS = [HUT_STUMPS, EAST_STUMPS];
const UP = new THREE.Vector3(0, 1, 0);

/** Where the kapok's gem lies, in the tree's own space: before the tree is turned. */
const kapokGem = (() => {
  const gem = GEMS.find((each) => each.id === "jungle-gem-kapok")!;
  return new THREE.Vector3(gem.x - KAPOK.x, 0, gem.z - KAPOK.z).applyAxisAngle(UP, -KAPOK.yaw);
})();

describe("how much there is to draw in Jungle Falls", () => {
  it("keeps a tree under 400 triangles: well over a hundred and fifty stand on the island, and each is drawn again for its shadow", () => {
    for (const kind of KINDS) expect(triangles(buildTree(kind)), kind).toBeLessThanOrEqual(400);
  });

  it("draws everything that is scattered over the island in under 100,000 triangles, though it is the biggest jungle yet", () => {
    const scenery = getScenery();
    const tree = { canopy: triangles(buildTree("canopy")), palm: triangles(buildTree("palm")), banana: triangles(buildTree("banana")) };
    let total = 0;
    for (const each of [...scenery.trees, ...scenery.ringPalms]) total += tree[each.kind];
    total += triangles(buildBush()) * scenery.bushes.length;
    total += triangles(buildFern()) * scenery.ferns.length;
    total += triangles(buildFlower()) * scenery.flowers.length;
    total += triangles(buildReeds()) * scenery.reeds.length;
    total += triangles(buildRock()) * scenery.rocks.length;
    total += triangles(buildLilyPad()) * scenery.lilies.length;
    total += triangles(buildLilyFlower()) * scenery.lilies.filter((lily) => lily.flower).length;
    total += triangles(buildLeafClump()) * GIANT_LEAVES.length;
    expect(total).toBeLessThan(100_000);
  });

  it("keeps the small plants small: there are hundreds of them", () => {
    expect(triangles(buildFern())).toBeLessThanOrEqual(24);
    expect(triangles(buildFlower())).toBeLessThanOrEqual(40);
    expect(triangles(buildReeds())).toBeLessThanOrEqual(64);
    expect(triangles(buildLilyPad())).toBeLessThanOrEqual(20);
    expect(triangles(buildBush())).toBeLessThanOrEqual(150);
    expect(triangles(buildRock())).toBeLessThanOrEqual(80);
  });

  it("keeps the things that stand in one place modest too", () => {
    for (const step of [...HUT_STUMPS, ...EAST_STUMPS]) expect(triangles(buildStump(step)), step.id).toBeLessThan(500);
    for (const step of POOL_STONES) expect(triangles(buildPoolStone(step)), step.id).toBeLessThan(200);
    FLOWERS.forEach((spec, i) => expect(triangles(buildBigFlower(spec, i)), spec.id).toBeLessThan(1500));
    for (const spec of MOSSY_BOULDERS) expect(triangles(buildMossyBoulder(spec)), spec.id).toBeLessThan(600);
    for (const bridge of BRIDGES) expect(triangles(buildRopeBridge(bridge)), bridge.id).toBeLessThan(3000);
    expect(triangles(buildLeafClump())).toBeLessThan(400);
    expect(triangles(buildHut())).toBeLessThan(3500);
    expect(triangles(buildWarmPool(WARM_POOL.radius))).toBeLessThan(1400);
    expect(triangles(buildKapok(KAPOK))).toBeLessThan(2400);
    expect(triangles(buildFallsSheet())).toBeLessThan(800);
  });
});

describe("the trees of Jungle Falls", () => {
  it("grows no tree wider or taller than the jungle counts on, where it keeps the play mats in view", () => {
    for (const kind of KINDS) {
      const tree = buildTree(kind);
      const size = TREE_SIZE[kind];
      expect(bounds(tree).max.y, `${kind} height`).toBeLessThanOrEqual(size.height + 0.02);
      expect(reach(tree, (point) => point.y > 0.5), `${kind} reach`).toBeLessThanOrEqual(size.reach + 0.02);
    }
  });

  it("grows every tree nearly as big as the jungle thinks it is, so the shade on the ground is under real leaves", () => {
    for (const kind of KINDS) {
      const tree = buildTree(kind);
      const size = TREE_SIZE[kind];
      expect(bounds(tree).max.y, `${kind} height`).toBeGreaterThan(size.height * 0.88);
      expect(reach(tree), `${kind} reach`).toBeGreaterThan(size.reach * 0.85);
      expect(TREE_CROWN[kind], kind).toBe(size.reach);
    }
  });

  it("stands every tree with its foot in the ground", () => {
    for (const kind of KINDS) expect(bounds(buildTree(kind)).min.y, kind).toBeLessThan(-0.15);
  });

  it("makes the foot of every trunk just as thick as the post Milo bumps into", () => {
    for (const kind of KINDS) {
      const post = TREE_TRUNK[kind];
      expect(reach(buildTree(kind), (point) => point.y < 0.9), kind).toBeLessThan(post + 0.16);
      expect(reach(buildTree(kind), (point) => point.y < 0.9), kind).toBeGreaterThan(post - 0.12);
    }
  });

  it("holds the crowns of the big trees and the palms high above Milo's head, so the camera sees under them", () => {
    for (const kind of ["canopy", "palm"] as const) {
      expect(reach(buildTree(kind), (point) => point.y < 2.6), kind).toBeLessThan(0.6);
    }
  });

  it("hangs vines from a big jungle tree's crown, out of Milo's way", () => {
    const vines = paintedIn(buildTree("canopy"), VINE.rope);
    expect(vines.length).toBeGreaterThan(10);
    expect(Math.min(...vines.map((point) => point.y))).toBeGreaterThan(2.8);
    // They hang down well below the leaves.
    expect(Math.min(...vines.map((point) => point.y))).toBeLessThan(TREE_SIZE.canopy.height * 0.6);
  });

  it("paints every crown grey, so each tree can have a green of its own, and lets it sway in the breeze", () => {
    for (const kind of KINDS) {
      const tree = buildTree(kind);
      const colors = tree.attributes.color;
      const traits = tree.attributes.traits;
      for (let i = 0; i < traits.count; i++) {
        if (traits.getX(i) <= 0.5) continue;
        expect(Math.abs(colors.getX(i) - colors.getY(i)), kind).toBeLessThan(0.01);
        expect(Math.abs(colors.getY(i) - colors.getZ(i)), kind).toBeLessThan(0.01);
      }
      const { tinted, swaying, count } = traitsOf(tree);
      expect(tinted, kind).toBeGreaterThan(count * 0.3);
      expect(swaying, kind).toBeGreaterThan(count * 0.3);
    }
  });
});

describe("the great kapok tree", () => {
  it("builds the kapok as tall and as wide as the jungle plans it: the tallest tree of all", () => {
    const tree = buildKapok(KAPOK);
    expect(bounds(tree).max.y).toBeLessThanOrEqual(KAPOK.height + 0.02);
    expect(bounds(tree).max.y).toBeGreaterThan(KAPOK.height * 0.9);
    expect(reach(tree)).toBeLessThanOrEqual(KAPOK.reach + 0.02);
    expect(reach(tree)).toBeGreaterThan(KAPOK.reach * 0.85);
    expect(bounds(tree).min.y).toBeLessThan(-0.15);
    expect(KAPOK.height).toBeGreaterThan(TREE_SIZE.canopy.height * 1.25 + 0.5);
  });

  it("keeps the trunk inside the post Milo bumps into, above the roots", () => {
    const trunk = reach(buildKapok(KAPOK), (point) => point.y > 2.6 && point.y < 6);
    expect(trunk).toBeLessThanOrEqual(KAPOK.trunkRadius + 0.05);
    expect(trunk).toBeGreaterThan(KAPOK.trunkRadius * 0.5);
  });

  it("spreads great roots like walls out over the ground, each with a wall Milo bumps into", () => {
    expect(reach(buildKapok(KAPOK), (point) => point.y < 0.5)).toBeGreaterThan(KAPOK.trunkRadius + 1.4);
    const walls = kapokRootWalls(KAPOK);
    expect(walls.length).toBeGreaterThanOrEqual(8);
    for (const wall of walls) {
      // Taller than Milo can step up, but never higher than the root it stands in.
      expect(wall.halfHeight * 2).toBeGreaterThan(0.5);
      expect(wall.y + wall.halfHeight).toBeLessThan(2.6);
      expect(Math.hypot(wall.x, wall.z) + wall.halfLength).toBeLessThan(KAPOK.trunkRadius + 3);
    }
  });

  it("leaves room between two roots for the gem, with no root and no wall in the way", () => {
    const tree = buildKapok(KAPOK);
    for (const point of corners(tree)) {
      if (point.y > 1.6) continue;
      expect(Math.hypot(point.x - kapokGem.x, point.z - kapokGem.z)).toBeGreaterThan(0.75);
    }
    for (const wall of kapokRootWalls(KAPOK)) {
      // The nearest a wall's middle line comes to the gem, less half its thickness.
      const along = new THREE.Vector3(Math.cos(wall.angle), 0, Math.sin(wall.angle));
      const fromMiddle = kapokGem.clone().sub(new THREE.Vector3(wall.x, 0, wall.z));
      const t = Math.max(-wall.halfLength, Math.min(wall.halfLength, fromMiddle.dot(along)));
      const nearest = fromMiddle.sub(along.multiplyScalar(t));
      expect(nearest.length() - wall.halfThickness).toBeGreaterThan(0.8);
    }
  });

  it("paints the kapok's crown green itself: drawn on its own, it has no tree colour to take on", () => {
    const tree = buildKapok(KAPOK);
    expect(traitsOf(tree).tinted).toBe(0);
    const colors = tree.attributes.color;
    let green = 0;
    for (let i = 0; i < colors.count; i++) if (colors.getY(i) > colors.getX(i) && colors.getY(i) > colors.getZ(i)) green++;
    expect(green).toBeGreaterThan(colors.count * 0.3);
  });
});

describe("the small plants of Jungle Falls", () => {
  it("keeps a fern below a bunny's chin, green from the instance, swaying", () => {
    const fern = buildFern();
    expect(bounds(fern).max.y).toBeLessThan(0.9);
    expect(bounds(fern).max.y).toBeGreaterThan(0.35);
    expect(reach(fern)).toBeLessThan(0.95);
    expect(traitsOf(fern).tinted).toBe(traitsOf(fern).count);
    expect(traitsOf(fern).swaying).toBeGreaterThan(traitsOf(fern).count * 0.3);
  });

  it("grows a flower not much higher than the ferns, with petals painted white for a colour of its own", () => {
    const flower = buildFlower();
    expect(bounds(flower).max.y).toBeLessThan(0.9);
    expect(bounds(flower).max.y).toBeGreaterThan(0.35);
    const { tinted, count } = traitsOf(flower);
    expect(tinted).toBeGreaterThan(5);
    expect(tinted).toBeLessThan(count);
  });

  it("rounds a leafy bush about as big as the jungle counts on, and gives it a green of its own", () => {
    const bush = buildBush();
    expect(bounds(bush).max.y).toBeLessThanOrEqual(BUSH_SIZE.height + 0.02);
    expect(bounds(bush).max.y).toBeGreaterThan(BUSH_SIZE.height * 0.85);
    expect(reach(bush)).toBeLessThanOrEqual(BUSH_SIZE.reach + 0.02);
    expect(reach(bush)).toBeGreaterThan(BUSH_SIZE.reach * 0.8);
    expect(bounds(bush).min.y).toBeLessThan(-0.05);
    expect(traitsOf(bush).tinted).toBeGreaterThan(traitsOf(bush).count * 0.5);
  });

  it("grows cattails taller than the ferns by the water", () => {
    const reeds = buildReeds();
    expect(bounds(reeds).max.y).toBeGreaterThan(1.1);
    expect(bounds(reeds).max.y).toBeLessThan(1.9);
    expect(reach(reeds)).toBeLessThan(0.6);
  });

  it("lays a lily pad flat on the water, about a hop wide, and stands a pink flower on it", () => {
    const pad = bounds(buildLilyPad());
    expect(pad.max.y - pad.min.y).toBeLessThan(0.03);
    expect(reach(buildLilyPad())).toBeGreaterThan(0.4);
    expect(reach(buildLilyPad())).toBeLessThan(0.75);
    const flower = bounds(buildLilyFlower());
    expect(flower.min.y).toBeGreaterThanOrEqual(0);
    expect(flower.max.y).toBeGreaterThan(0.15);
    expect(reach(buildLilyFlower())).toBeLessThan(0.35);
  });

  it("puts moss on top of every rock and leaves its sides grey for a stone colour of its own", () => {
    const rock = buildRock();
    const colors = rock.attributes.color;
    const traits = rock.attributes.traits;
    const top = bounds(rock).max.y;
    let moss = 0;
    corners(rock).forEach((point, i) => {
      if (point.y > top * 0.8) {
        // The moss keeps its own green.
        expect(traits.getX(i)).toBeLessThan(0.5);
        expect(colors.getY(i)).toBeGreaterThan(colors.getX(i));
        moss++;
      } else if (point.y < 0) {
        expect(traits.getX(i)).toBeGreaterThan(0.5);
      }
    });
    expect(moss).toBeGreaterThan(5);
  });

  it("grows the giant leaves twice as tall as a bunny, wide enough for a pup to hide under", () => {
    const clump = buildLeafClump();
    expect(bounds(clump).max.y).toBeGreaterThan(1.7);
    expect(bounds(clump).max.y).toBeLessThan(2.4);
    expect(reach(clump)).toBeGreaterThan(1.3);
    expect(reach(clump)).toBeLessThan(2.2);
    for (const spec of GIANT_LEAVES) expect(bounds(clump).max.y * spec.scale, spec.id).toBeLessThan(2.7);
    expect(traitsOf(clump).swaying).toBeGreaterThan(traitsOf(clump).count * 0.4);
  });
});

describe("the things Milo climbs and bounces on in Jungle Falls", () => {
  it("cuts each tree stump exactly as high and as wide as the step Milo hops onto", () => {
    for (const step of [...HUT_STUMPS, ...EAST_STUMPS]) {
      const stump = buildStump(step);
      expect(bounds(stump).max.y, step.id).toBeCloseTo(step.height, 2);
      expect(bounds(stump).min.y, step.id).toBeLessThan(-0.3);
      expect(reach(stump, (point) => point.y > step.height - 0.05), step.id).toBeGreaterThan(step.radius - 0.12);
      expect(reach(stump), step.id).toBeLessThan(step.radius + 0.12);
    }
  });

  it("makes each stump of a flight one hop higher than the last", () => {
    for (const flight of STUMP_FLIGHTS) {
      const heights = flight.map((step) => bounds(buildStump(step)).max.y);
      for (let i = 1; i < heights.length; i++) expect(heights[i] - heights[i - 1]).toBeCloseTo(0.8, 2);
    }
  });

  it("lays a stepping stone from the bed of the plunge pool to just above the water", () => {
    for (const step of POOL_STONES) {
      const stone = buildPoolStone(step);
      expect(bounds(stone).max.y, step.id).toBeCloseTo(step.height, 2);
      expect(bounds(stone).min.y, step.id).toBeLessThanOrEqual(0);
      expect(reach(stone, (point) => point.y > step.height - 0.05), step.id).toBeGreaterThan(step.radius - 0.15);
      expect(reach(stone), step.id).toBeLessThan(step.radius + 0.1);
    }
  });

  it("makes a giant flower exactly as high as the springy middle Milo lands on, and nearly as wide", () => {
    FLOWERS.forEach((spec, i) => {
      const model = buildBigFlower(spec, i);
      expect(bounds(model).max.y, spec.id).toBeCloseTo(spec.capHeight, 2);
      expect(reach(model, (point) => point.y > spec.capHeight - 0.06), spec.id).toBeGreaterThan(spec.capRadius * 0.85);
      expect(reach(model), spec.id).toBeLessThan(spec.capRadius + 1);
      expect(bounds(model).min.y, spec.id).toBeLessThan(-0.1);
    });
  });

  it("spreads each giant flower's petals well out past its springy middle, so it looks like a flower and not a cake", () => {
    FLOWERS.forEach((spec, i) => {
      const petals = paintedIn(buildBigFlower(spec, i), BIG_FLOWER.petals[i]);
      expect(Math.max(...petals.map((point) => Math.hypot(point.x, point.z))), spec.id).toBeGreaterThan(spec.capRadius * 1.6);
    });
  });

  it("gives each giant flower petals of its own colour", () => {
    FLOWERS.forEach((spec, i) => {
      const model = buildBigFlower(spec, i);
      expect(paintedIn(model, BIG_FLOWER.petals[i]).length, spec.id).toBeGreaterThan(20);
      for (const other of BIG_FLOWER.petals) {
        if (other !== BIG_FLOWER.petals[i]) expect(paintedIn(model, other).length, `${spec.id} ${other}`).toBe(0);
      }
    });
  });
});

describe("the landmarks of Jungle Falls", () => {
  it("keeps the hut on stilts inside the round wall Milo bumps into, roof and all", () => {
    const hut = buildHut();
    expect(reach(hut)).toBeLessThanOrEqual(HOME.radius);
    expect(reach(hut)).toBeGreaterThan(HOME.radius * 0.75);
    expect(bounds(hut).max.y).toBeCloseTo(HUT_HEIGHT, 1);
    expect(HUT_HEIGHT).toBeGreaterThan(3.2);
    expect(bounds(hut).min.y).toBeLessThan(-0.1);
    // Up on its stilts: its floor is higher than Milo's head.
    expect(HUT_FLOOR).toBeGreaterThan(0.9);
    // Its walls stand inside the wall Milo bumps into, and nearly as far out.
    const walls = (point: THREE.Vector3) => point.y > HUT_FLOOR + 0.3 && point.y < HUT_FLOOR + 1.2 && point.z < 0;
    expect(reach(hut, walls)).toBeLessThan(HUT_WALL + 0.05);
    expect(reach(hut, walls)).toBeGreaterThan(HUT_WALL - 0.45);
  });

  it("puts the door of the hut at the front, where Milo comes from, with a ladder down to the ground", () => {
    const points = corners(buildHut());
    const below = points.filter((point) => point.y > HUT_FLOOR && point.y < HUT_FLOOR + 1.8);
    const front = Math.max(...below.map((point) => point.z));
    const back = -Math.min(...below.map((point) => point.z));
    expect(front).toBeGreaterThan(back + 0.15);
    // The ladder stands on the ground in front of the hut.
    const ladderFoot = points.filter((point) => point.y < 0.2 && point.z > HUT_WALL * 0.8);
    expect(ladderFoot.length).toBeGreaterThan(4);
  });

  it("puts a box Milo bumps into round every part of the porch and the ladder that stands out in front of the walls", () => {
    const inside = (point: THREE.Vector3) =>
      HUT_FRONT.some(
        (box) => Math.abs(point.x) <= box.half + 0.06 && point.z >= box.from - 0.06 && point.z <= box.to + 0.06 && point.y <= box.top + 0.06,
      );
    const outside = corners(buildHut()).filter((point) => point.y < HUT_FLOOR + 0.6 && Math.hypot(point.x, point.z) > HUT_WALL && point.z > 0 && !inside(point));
    expect(outside.length).toBe(0);
    for (const box of HUT_FRONT) expect(Math.hypot(box.half, box.to)).toBeLessThan(HOME.radius);
  });

  it("builds Lulu's warm pool as wide as the place it lies in, with room for five pups to float", () => {
    const pool = buildWarmPool(WARM_POOL.radius);
    expect(reach(pool)).toBeLessThan(WARM_POOL.radius + 0.45);
    expect(reach(pool)).toBeGreaterThan(WARM_POOL.radius - 0.2);
    expect(bounds(pool).max.y).toBeLessThan(0.45);
    for (const bed of PUP_BEDS) {
      const x = bed.x - WARM_POOL.x;
      const z = bed.z - WARM_POOL.z;
      for (const point of corners(pool)) {
        if (Math.hypot(point.x - x, point.z - z) < 0.4) expect(point.y).toBeLessThan(0.15);
      }
    }
  });

  it("builds every mossy boulder as tall and as wide as the boulder Milo bumps into", () => {
    for (const spec of MOSSY_BOULDERS) {
      const model = buildMossyBoulder(spec);
      expect(bounds(model).max.y, spec.id).toBeLessThanOrEqual(spec.height + 0.25);
      expect(bounds(model).max.y, spec.id).toBeGreaterThan(spec.height - 0.15);
      expect(reach(model), spec.id).toBeLessThan(spec.radius + 0.2);
      expect(reach(model, (point) => point.y < 0.4), spec.id).toBeGreaterThan(spec.radius * 0.8);
      expect(bounds(model).min.y, spec.id).toBeLessThan(-0.1);
    }
  });
});

describe("the rope bridges and the waterfall", () => {
  it("hangs each rope bridge's planks along the dip of its deck, from one bank to the other", () => {
    for (const bridge of BRIDGES) {
      const model = buildRopeBridge(bridge);
      const points = corners(model);
      // The planks in the middle sit at the middle of the deck, which dips a little.
      const middle = points.filter((point) => Math.abs(point.z) < 0.4 && Math.abs(point.x) < 0.8);
      expect(Math.max(...middle.map((point) => point.y)), bridge.id).toBeCloseTo(bridgeDeckHeight(bridge, 0), 1);
      expect(bounds(model).min.z, bridge.id).toBeLessThan(-bridge.length / 2 + 0.3);
      expect(bounds(model).max.z, bridge.id).toBeGreaterThan(bridge.length / 2 - 0.3);
      expect(Math.max(bounds(model).max.x, -bounds(model).min.x), bridge.id).toBeLessThan(bridge.width / 2 + 0.25);
    }
  });

  it("strings a rope along each side where the rail Milo leans on is, sagging between the posts", () => {
    for (const bridge of BRIDGES) {
      const model = buildRopeBridge(bridge);
      const rail = bridge.width / 2 - 0.14;
      for (const side of [-1, 1]) {
        const ropes = corners(model).filter((point) => Math.abs(point.x - side * rail) < 0.12 && Math.abs(point.z) < 0.5);
        const above = Math.max(...ropes.map((point) => point.y)) - bridgeDeckHeight(bridge, 0);
        expect(above, `${bridge.id} ${side}`).toBeGreaterThan(0.55);
        expect(above, `${bridge.id} ${side}`).toBeLessThan(1.1);
      }
    }
  });

  it("curves the waterfall from the rim of the plateau down into the plunge pool", () => {
    const sheet = buildFallsSheet();
    const box = bounds(sheet);
    expect(box.max.x - box.min.x).toBeCloseTo(FALLS.width, 0);
    expect(box.min.z).toBeLessThan(FALLS.z + 0.6);
    expect(box.max.z).toBeGreaterThan(FALLS.landZ - 0.6);
    // Every point of the sheet is on the curve the water follows, give or take its ripples.
    for (const point of corners(sheet)) expect(Math.abs(point.y - fallsHeight(point.z)), `${point.z}`).toBeLessThan(0.3);
  });

  it("lets the waterfall pass well over Milo's head on the path behind the water", () => {
    const sheet = corners(buildFallsSheet());
    for (const p of PATHS[2]) {
      const ground = terrainHeight(p.x, p.z);
      for (const point of sheet) {
        if (Math.abs(point.z - p.z) < 1 && Math.abs(point.x - p.x) < 1) expect(point.y - ground).toBeGreaterThan(2.5);
      }
    }
  });
});

describe("the rock face under the waterfall", () => {
  it("is bare rock only on the steep face under the falls, not on the gentle sides or the top of the plateau", () => {
    expect(bareRock(FALLS.x, FALLS.z + 4)).toBeGreaterThan(0.9);
    expect(bareRock(FALLS.x, FALLS.z - 6)).toBe(0);
    expect(bareRock(FALLS.x - 22, FALLS.z - 12)).toBe(0);
    expect(bareRock(FALLS.x, FALLS.z - 30)).toBe(0);
  });

  it("covers the face with rock lying just above the ground, clear of the trail along its foot", () => {
    const points = corners(buildCliffFace());
    expect(points.length).toBeGreaterThan(600);
    for (const p of points) {
      const lift = p.y - terrainHeight(p.x, p.z);
      expect(lift, `${p.x}, ${p.z}`).toBeGreaterThan(0.03);
      expect(lift, `${p.x}, ${p.z}`).toBeLessThan(0.35);
      // Milo walks the trail behind the water on the grass, not through the rock.
      expect(pathDistance(p.x, p.z), `${p.x}, ${p.z}`).toBeGreaterThan(1.2);
    }
    // Right under the rim the water leaps from, and on either side of it.
    const near = (x: number, z: number) => points.some((p) => Math.hypot(p.x - x, p.z - z) < 1);
    expect(near(FALLS.x, FALLS.z + 4)).toBe(true);
    expect(near(FALLS.x - 6, FALLS.z + 4)).toBe(true);
    expect(near(FALLS.x + 6, FALLS.z + 4)).toBe(true);
  });

  it("breaks the rock into flat facets of several colours, so it reads crisp and not as a soft smear", () => {
    const face = buildCliffFace();
    expect(face.index).toBeNull();
    const colours = face.attributes.color;
    const seen = new Set<string>();
    const key = (i: number) => [colours.getX(i), colours.getY(i), colours.getZ(i)].map((c) => c.toFixed(3)).join();
    for (let i = 0; i < colours.count; i += 3) {
      expect(key(i + 1)).toBe(key(i));
      expect(key(i + 2)).toBe(key(i));
      seen.add(key(i));
    }
    expect(seen.size).toBeGreaterThanOrEqual(4);
  });

  it("faces every facet of the rock up and out of the hill, towards the light", () => {
    const face = buildCliffFace();
    const positions = face.attributes.position;
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < positions.count; i += 3) {
      a.fromBufferAttribute(positions, i);
      b.fromBufferAttribute(positions, i + 1);
      c.fromBufferAttribute(positions, i + 2);
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      expect(normal.y).toBeGreaterThan(0.2);
    }
  });
});

describe("where the waterfall begins and ends", () => {
  it("lets no rock come up through the falling water", () => {
    // The water is drawn 15 cm above the curve it follows, and ripples: a hand's breadth of it stays over every spot of the rock.
    const rock = corners(buildCliffFace());
    const spot = new THREE.Vector3();
    let highest = -Infinity;
    for (let i = 0; i < rock.length; i += 3) {
      for (let u = 0; u <= 6; u++) {
        for (let v = 0; u + v <= 6; v++) {
          spot.copy(rock[i]).multiplyScalar(6 - u - v).addScaledVector(rock[i + 1], u).addScaledVector(rock[i + 2], v).divideScalar(6);
          if (Math.abs(spot.x - FALLS.x) <= FALLS.width / 2 && spot.z >= FALLS.z) highest = Math.max(highest, spot.y - fallsHeight(spot.z));
        }
      }
    }
    expect(highest).toBeGreaterThan(-0.5);
    expect(highest).toBeLessThan(0.05);
  });

  it("has a pool on the plateau with an uneven rim of foam and deep water in the middle, in its basin and no wider", () => {
    const pool = buildSkyPool();
    const { position, color } = pool.attributes;
    const far = Array.from({ length: position.count }, (_, i) => Math.hypot(position.getX(i), position.getZ(i)));
    /** How far out the water reaches, whichever way. */
    const reaches = new Map<number, number>();
    far.forEach((f, i) => {
      const way = Math.round(Math.atan2(position.getZ(i), position.getX(i)) * 100);
      if (f > 1) reaches.set(way, Math.max(f, reaches.get(way) ?? 0));
    });
    const rim = [...reaches.values()];
    expect(rim.length).toBeGreaterThan(18);
    expect(Math.max(...far)).toBeLessThanOrEqual(SKY_POOL_WATER.radius);
    expect(Math.min(...rim)).toBeGreaterThan(SKY_POOL_WATER.radius * 0.88);
    expect(Math.max(...rim) - Math.min(...rim)).toBeGreaterThan(0.15);
    const light = (i: number) => color.getX(i) + color.getY(i) + color.getZ(i);
    expect(light(far.indexOf(Math.max(...far)))).toBeGreaterThan(light(far.indexOf(Math.min(...far))) + 0.8);
    const normals = pool.attributes.normal;
    for (let i = 0; i < normals.count; i++) expect(normals.getY(i)).toBeGreaterThan(0.99);
    // And every face looks up: seen from above, a face the other way round is not there at all.
    const at = corners(pool.toNonIndexed());
    for (let i = 0; i < at.length; i += 3) expect(at[i + 1].clone().sub(at[i]).cross(at[i + 2].clone().sub(at[i])).y).toBeGreaterThan(0);
    expect(triangles(pool)).toBeLessThan(200);
  });

  it("lays stones round that pool but not in the stream, and along the foot of the rock but not on the trail", () => {
    const places = restingPlaces();
    const byPool = places.filter((p) => Math.hypot(p.x - SKY_POOL_WATER.x, p.z - SKY_POOL_WATER.z) < SKY_POOL_WATER.radius + 1);
    expect(byPool.length).toBeGreaterThanOrEqual(8);
    for (const p of byPool) expect(p.z < SKY_POOL_WATER.z || Math.abs(p.x - FALLS.x) > 2).toBe(true);
    const byRock = places.filter((p) => !byPool.includes(p));
    expect(byRock.length).toBeGreaterThanOrEqual(6);
    for (const p of byRock) {
      expect(pathDistance(p.x, p.z)).toBeGreaterThan(1.8);
      expect(Math.abs(p.x - FALLS.x)).toBeGreaterThan(FALLS.width / 2 + 0.5);
    }
    expect(triangles(buildRestingStones())).toBeLessThan(600);
    // They are drawn with the ledges, in one piece.
    expect(triangles(buildFallsRock())).toBe(triangles(buildCliffFace()) + triangles(buildRestingStones()));
  });
});

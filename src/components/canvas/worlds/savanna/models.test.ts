import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  BAOBAB,
  CALF_BEDS,
  DRUMS,
  EAST_ROCKS,
  HOLE_STONES,
  HOME,
  MUD_POOL,
  SOUTH_ROCKS,
  TALL_GRASS,
  TERMITE_TOWERS,
} from "@/game/world/savanna/layout";
import { BUSH_SIZE, getScenery, TREE_SIZE, TREE_TRUNK, type TreeKind } from "@/game/world/savanna/scenery";
import { TREES } from "./palette";
import {
  buildBaobab,
  buildBush,
  buildDrum,
  buildFlower,
  buildHoleStone,
  buildHut,
  buildLilyFlower,
  buildLilyPad,
  buildMudPool,
  buildReeds,
  buildRock,
  buildRockPile,
  buildTallGrass,
  buildTermiteTower,
  buildTree,
  buildTuft,
  HUT_EAVES,
  HUT_HEIGHT,
  HUT_WALL,
  TREE_CROWN,
} from "./models";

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

const KINDS: readonly TreeKind[] = ["acacia", "baobab", "palm"];
const ROCK_STEPS = [...SOUTH_ROCKS, ...EAST_ROCKS];

describe("how much there is to draw in Sunny Savanna", () => {
  it("keeps a tree under 420 triangles: well over a hundred stand on the island, and each is drawn again for its shadow", () => {
    for (const kind of KINDS) expect(triangles(buildTree(kind)), kind).toBeLessThanOrEqual(420);
  });

  it("draws everything that is scattered over the island in under 100,000 triangles, though it is the biggest island yet", () => {
    const scenery = getScenery();
    const tree = { acacia: triangles(buildTree("acacia")), baobab: triangles(buildTree("baobab")), palm: triangles(buildTree("palm")) };
    let total = 0;
    for (const each of [...scenery.trees, ...scenery.groveTrees]) total += tree[each.kind];
    total += triangles(buildBush()) * scenery.bushes.length;
    total += triangles(buildTuft()) * scenery.tufts.length;
    total += triangles(buildFlower()) * scenery.flowers.length;
    total += triangles(buildReeds()) * scenery.reeds.length;
    total += triangles(buildRock()) * scenery.rocks.length;
    total += triangles(buildLilyPad()) * scenery.lilies.length;
    total += triangles(buildLilyFlower()) * scenery.lilies.filter((lily) => lily.flower).length;
    expect(total).toBeLessThan(100_000);
  });

  it("keeps the small plants small: there are hundreds of them", () => {
    expect(triangles(buildTuft())).toBeLessThanOrEqual(20);
    expect(triangles(buildFlower())).toBeLessThanOrEqual(48);
    expect(triangles(buildReeds())).toBeLessThanOrEqual(80);
    expect(triangles(buildLilyPad())).toBeLessThanOrEqual(20);
    expect(triangles(buildBush())).toBeLessThanOrEqual(180);
  });

  it("keeps the things that stand in one place modest too", () => {
    for (const step of ROCK_STEPS) expect(triangles(buildRockPile(step)), step.id).toBeLessThan(400);
    for (const step of HOLE_STONES) expect(triangles(buildHoleStone(step)), step.id).toBeLessThan(200);
    for (const drum of DRUMS) expect(triangles(buildDrum(drum)), drum.id).toBeLessThan(1500);
    for (const tower of TERMITE_TOWERS) expect(triangles(buildTermiteTower(tower)), tower.id).toBeLessThan(700);
    expect(triangles(buildHut())).toBeLessThan(3200);
    expect(triangles(buildMudPool(MUD_POOL.radius))).toBeLessThan(1200);
    expect(triangles(buildBaobab(BAOBAB))).toBeLessThan(1600);
    expect(triangles(buildTallGrass())).toBeLessThan(400);
  });
});

describe("the trees of Sunny Savanna", () => {
  it("grows no tree wider or taller than the savanna counts on, where it keeps the play mats in view", () => {
    for (const kind of KINDS) {
      const tree = buildTree(kind);
      const size = TREE_SIZE[kind];
      expect(bounds(tree).max.y, `${kind} height`).toBeLessThanOrEqual(size.height + 0.02);
      expect(reach(tree, (point) => point.y > 0.5), `${kind} reach`).toBeLessThanOrEqual(size.reach + 0.02);
    }
  });

  it("grows every tree nearly as big as the savanna thinks it is, so the shade on the ground is under real leaves", () => {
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

  it("holds the crowns of acacias and palms high above Milo's head, so the camera sees under them", () => {
    for (const kind of ["acacia", "palm"] as const) {
      expect(reach(buildTree(kind), (point) => point.y < 2.6), kind).toBeLessThan(0.6);
    }
  });

  it("spreads an acacia's crown flat and wide, like an umbrella", () => {
    const acacia = buildTree("acacia");
    const crown = corners(acacia).filter((point) => Math.hypot(point.x, point.z) > TREE_SIZE.acacia.reach * 0.6);
    expect(crown.length).toBeGreaterThan(20);
    // The wide part of the crown is all up high, and no deeper than a bunny is tall.
    const lowest = Math.min(...crown.map((point) => point.y));
    expect(lowest).toBeGreaterThan(TREE_SIZE.acacia.height - 1.5);
  });

  it("paints every crown grey, so each tree can have a green of its own, and lets it sway in the breeze", () => {
    for (const kind of KINDS) {
      const tree = buildTree(kind);
      const colors = tree.attributes.color;
      const traits = tree.attributes.traits;
      for (let i = 0; i < traits.count; i++) {
        if (traits.getX(i) <= 0.5) continue;
        // Grey: red, green and blue alike.
        expect(Math.abs(colors.getX(i) - colors.getY(i)), kind).toBeLessThan(0.01);
        expect(Math.abs(colors.getY(i) - colors.getZ(i)), kind).toBeLessThan(0.01);
      }
      const { tinted, swaying, count } = traitsOf(tree);
      expect(tinted, kind).toBeGreaterThan(count * 0.35);
      expect(swaying, kind).toBeGreaterThan(count * 0.3);
    }
  });

  it("builds the big baobab as fat, as wide and as tall as the savanna plans it", () => {
    const tree = buildBaobab(BAOBAB);
    expect(bounds(tree).max.y).toBeLessThanOrEqual(BAOBAB.height + 0.02);
    expect(bounds(tree).max.y).toBeGreaterThan(BAOBAB.height * 0.9);
    expect(reach(tree)).toBeLessThanOrEqual(BAOBAB.reach + 0.02);
    expect(reach(tree)).toBeGreaterThan(BAOBAB.reach * 0.85);
    // Its trunk is as thick as a hut, and just as thick as the post Milo bumps into.
    expect(reach(tree, (point) => point.y < 0.9)).toBeLessThan(BAOBAB.trunkRadius + 0.16);
    expect(reach(tree, (point) => point.y < 0.9)).toBeGreaterThan(BAOBAB.trunkRadius - 0.12);
    expect(bounds(tree).min.y).toBeLessThan(-0.15);
  });

  it("paints the big baobab's crown green itself: drawn on its own, it has no tree colour to take on", () => {
    const tree = buildBaobab(BAOBAB, TREES[0]);
    expect(traitsOf(tree).tinted).toBe(0);
    // Bark and leaves only: no corner is left the plain grey or white that a tree colour would have tinted.
    const colors = tree.attributes.color;
    let green = 0;
    let grey = 0;
    for (let i = 0; i < colors.count; i++) {
      const [r, g, b] = [colors.getX(i), colors.getY(i), colors.getZ(i)];
      if (g > r && g > b) green++;
      if (Math.abs(r - g) < 0.02 && Math.abs(g - b) < 0.02) grey++;
    }
    expect(grey).toBe(0);
    expect(green).toBeGreaterThan(colors.count * 0.3);
  });
});

describe("the small plants of Sunny Savanna", () => {
  it("keeps a tuft of golden grass below a bunny's knee, and lets it sway", () => {
    const tuft = buildTuft();
    expect(bounds(tuft).max.y).toBeLessThan(0.85);
    expect(bounds(tuft).max.y).toBeGreaterThan(0.45);
    expect(traitsOf(tuft).tinted).toBe(traitsOf(tuft).count);
    expect(traitsOf(tuft).swaying).toBeGreaterThan(traitsOf(tuft).count * 0.3);
  });

  it("grows a flower not much higher than the grass, with petals painted white for a colour of its own", () => {
    const flower = buildFlower();
    expect(bounds(flower).max.y).toBeLessThan(0.8);
    expect(bounds(flower).max.y).toBeGreaterThan(0.35);
    const { tinted, count } = traitsOf(flower);
    expect(tinted).toBeGreaterThan(5);
    expect(tinted).toBeLessThan(count);
  });

  it("rounds a thorn bush about as big as the savanna counts on, and gives it a green of its own", () => {
    const bush = buildBush();
    expect(bounds(bush).max.y).toBeLessThanOrEqual(BUSH_SIZE.height + 0.02);
    expect(bounds(bush).max.y).toBeGreaterThan(BUSH_SIZE.height * 0.85);
    expect(reach(bush)).toBeLessThanOrEqual(BUSH_SIZE.reach + 0.02);
    expect(reach(bush)).toBeGreaterThan(BUSH_SIZE.reach * 0.8);
    expect(bounds(bush).min.y).toBeLessThan(-0.05);
    expect(traitsOf(bush).tinted).toBeGreaterThan(traitsOf(bush).count * 0.5);
  });

  it("grows reeds taller than the grass, with dark heads on top", () => {
    const reeds = buildReeds();
    expect(bounds(reeds).max.y).toBeGreaterThan(1.1);
    expect(bounds(reeds).max.y).toBeLessThan(1.9);
    expect(reach(reeds)).toBeLessThan(0.6);
  });

  it("lays a lily pad flat on the water, about a hop wide, and stands a flower on it", () => {
    const pad = bounds(buildLilyPad());
    expect(pad.max.y - pad.min.y).toBeLessThan(0.03);
    expect(reach(buildLilyPad())).toBeGreaterThan(0.4);
    expect(reach(buildLilyPad())).toBeLessThan(0.7);
    const flower = bounds(buildLilyFlower());
    expect(flower.min.y).toBeGreaterThanOrEqual(0);
    expect(flower.max.y).toBeGreaterThan(0.15);
    expect(reach(buildLilyFlower())).toBeLessThan(0.35);
  });

  it("makes a clump of tall grass as tall as two bunnies, for a star and a calf to hide in", () => {
    const grass = buildTallGrass();
    expect(bounds(grass).max.y).toBeGreaterThan(1.7);
    expect(bounds(grass).max.y).toBeLessThan(2.4);
    expect(reach(grass)).toBeLessThan(1.6);
    // Bigger clumps stand in the savanna, but none so big that it hides the way through.
    for (const clump of TALL_GRASS) expect(bounds(grass).max.y * clump.scale, clump.id).toBeLessThan(2.7);
  });
});

describe("the things Milo climbs and bounces on in Sunny Savanna", () => {
  it("piles flat rocks exactly as high and as wide as the step Milo hops onto", () => {
    for (const step of ROCK_STEPS) {
      const pile = buildRockPile(step);
      expect(bounds(pile).max.y, step.id).toBeCloseTo(step.height, 2);
      // The foot goes down into the ground, so no gap shows on a slope.
      expect(bounds(pile).min.y, step.id).toBeLessThan(-0.3);
      expect(reach(pile, (point) => point.y > step.height - 0.05), step.id).toBeGreaterThan(step.radius - 0.12);
      expect(reach(pile), step.id).toBeLessThan(step.radius + 0.12);
    }
  });

  it("makes each pile of a flight one hop higher than the last", () => {
    for (const flight of [SOUTH_ROCKS, EAST_ROCKS]) {
      const heights = flight.map((step) => bounds(buildRockPile(step)).max.y);
      for (let i = 1; i < heights.length; i++) expect(heights[i] - heights[i - 1]).toBeCloseTo(0.8, 2);
    }
  });

  it("lays a stepping stone from the bed of the watering hole to just above the water", () => {
    for (const step of HOLE_STONES) {
      const stone = buildHoleStone(step);
      expect(bounds(stone).max.y, step.id).toBeCloseTo(step.height, 2);
      expect(bounds(stone).min.y, step.id).toBeLessThanOrEqual(0);
      expect(reach(stone, (point) => point.y > step.height - 0.05), step.id).toBeGreaterThan(step.radius - 0.15);
      expect(reach(stone), step.id).toBeLessThan(step.radius + 0.1);
    }
  });

  it("makes a big drum exactly as high as the springy top Milo lands on, and nearly as wide", () => {
    for (const drum of DRUMS) {
      const model = buildDrum(drum);
      expect(bounds(model).max.y, drum.id).toBeCloseTo(drum.capHeight, 2);
      expect(reach(model, (point) => point.y > drum.capHeight - 0.04), drum.id).toBeGreaterThan(drum.capRadius * 0.85);
      expect(reach(model), drum.id).toBeLessThan(drum.capRadius + 0.3);
      expect(bounds(model).min.y, drum.id).toBeLessThan(-0.1);
    }
  });

  it("paints no two big drums alike", () => {
    const [first, second] = DRUMS.map((drum) => buildDrum(drum));
    const a = first.attributes.color;
    const b = second.attributes.color;
    let different = a.count !== b.count;
    for (let i = 0; !different && i < a.count; i++) different = Math.abs(a.getX(i) - b.getX(i)) > 0.01 || Math.abs(a.getZ(i) - b.getZ(i)) > 0.01;
    expect(different).toBe(true);
  });
});

describe("the landmarks of Sunny Savanna", () => {
  it("keeps the grass hut inside the round wall Milo bumps into, roof and all", () => {
    const hut = buildHut();
    expect(reach(hut)).toBeLessThanOrEqual(HOME.radius);
    expect(reach(hut)).toBeGreaterThan(HOME.radius * 0.75);
    expect(bounds(hut).max.y).toBeCloseTo(HUT_HEIGHT, 1);
    // Taller than Milo can ever jump, with a pointed roof, and its foot in the ground.
    expect(HUT_HEIGHT).toBeGreaterThan(3.2);
    expect(bounds(hut).min.y).toBeLessThan(-0.1);
    // The round wall is solid: the post Milo bumps into is as wide as the wall itself.
    expect(reach(hut, (point) => point.y > 0.3 && point.y < HUT_EAVES - 0.3 && point.z < 0)).toBeLessThan(HUT_WALL + 0.05);
    expect(reach(hut, (point) => point.y > 0.3 && point.y < HUT_EAVES - 0.3 && point.z < 0)).toBeGreaterThan(HUT_WALL - 0.2);
  });

  it("puts the door of the grass hut at the front, where Milo comes from, under the eaves of the roof", () => {
    const below = corners(buildHut()).filter((point) => point.y < HUT_EAVES - 0.1);
    const front = Math.max(...below.map((point) => point.z));
    const back = -Math.min(...below.map((point) => point.z));
    // The door, its frame and the doorstep stand out towards +z.
    expect(front).toBeGreaterThan(back + 0.15);
  });

  it("builds the mud pool as wide as the place it lies in, flat enough for five calves to lie down in", () => {
    const pool = buildMudPool(MUD_POOL.radius);
    expect(reach(pool)).toBeLessThan(MUD_POOL.radius + 0.45);
    expect(reach(pool)).toBeGreaterThan(MUD_POOL.radius - 0.2);
    expect(bounds(pool).max.y).toBeLessThan(0.35);
    // Nothing stands where a calf lies down.
    for (const bed of CALF_BEDS) {
      const x = bed.x - MUD_POOL.x;
      const z = bed.z - MUD_POOL.z;
      for (const point of corners(pool)) {
        if (Math.hypot(point.x - x, point.z - z) < 0.4) expect(point.y).toBeLessThan(0.12);
      }
    }
  });

  it("builds each termite tower as tall and as wide as the tower Milo walks around", () => {
    for (const tower of TERMITE_TOWERS) {
      const model = buildTermiteTower(tower);
      expect(bounds(model).max.y, tower.id).toBeCloseTo(tower.height, 1);
      expect(reach(model), tower.id).toBeLessThan(tower.radius + 0.1);
      expect(reach(model, (point) => point.y < 0.6), tower.id).toBeGreaterThan(tower.radius * 0.8);
      expect(bounds(model).min.y, tower.id).toBeLessThan(-0.1);
    }
  });
});

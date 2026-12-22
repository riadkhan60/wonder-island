import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { HAY_STEPS, LEAF_PILES, PUMPKIN_CART, WINDMILL } from "@/game/world/meadow/layout";
import { APPLE_TREE_SIZE, getScenery, MAPLE_SIZE, type MapleKind } from "@/game/world/meadow/scenery";
import { flatLeaf } from "../../lib/leaves";
import {
  BALE,
  buildAppleTree,
  buildBale,
  buildFallenLeaf,
  buildFloatingLeaf,
  buildGiantPumpkin,
  buildHayStack,
  buildLeafPile,
  buildMaple,
  buildPumpkinCart,
  buildPumpkinHouse,
  buildRock,
  buildScarecrow,
  buildSmallPumpkin,
  buildTuft,
  buildWindmill,
  buildWindmillSails,
  cartBed,
  GIANT_PUMPKIN_HEIGHT,
  HOUSE_HEIGHT,
  MAPLE_STRETCH,
  windmillHub,
  WINDMILL_SAIL,
} from "./models";

const triangles = (geometry: THREE.BufferGeometry) =>
  (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** The furthest any point near a height is from the upright line through the middle. */
function reachAt(geometry: THREE.BufferGeometry, y: number, slack: number): number {
  const positions = geometry.attributes.position;
  let reach = 0;
  for (let i = 0; i < positions.count; i++) {
    if (Math.abs(positions.getY(i) - y) <= slack) reach = Math.max(reach, Math.hypot(positions.getX(i), positions.getZ(i)));
  }
  return reach;
}

const KINDS: readonly MapleKind[] = ["broad", "tall", "young"];

describe("how much there is to draw in Maple Meadow", () => {
  it("keeps a maple under 760 triangles: a hundred of them stand on the island, and each is drawn again for its shadow", () => {
    for (const kind of KINDS) expect(triangles(buildMaple(kind)), kind).toBeLessThanOrEqual(760);
    expect(triangles(buildAppleTree())).toBeLessThanOrEqual(800);
  });

  it("draws everything that is scattered over the island in under 100,000 triangles", () => {
    const scenery = getScenery();
    const maples = { broad: triangles(buildMaple("broad")), tall: triangles(buildMaple("tall")), young: triangles(buildMaple("young")) };
    let total = 0;
    for (const maple of scenery.maples) total += maples[maple.kind];
    total += triangles(buildAppleTree()) * scenery.appleTrees.length;
    total += triangles(buildFallenLeaf()) * (scenery.leaves.length + scenery.floaters.length);
    total += triangles(buildRock()) * scenery.rocks.length;
    total += triangles(buildTuft()) * scenery.tufts.length;
    total += triangles(buildSmallPumpkin()) * scenery.pumpkins.length;
    total += triangles(buildBale()) * scenery.bales.length;
    expect(total).toBeLessThan(100_000);
  });

  it("keeps a leaf in the grass to a dozen triangles: there are hundreds of them", () => {
    expect(triangles(buildFallenLeaf())).toBeLessThanOrEqual(12);
  });

  it("keeps the things that stand in one place modest too", () => {
    expect(triangles(buildPumpkinHouse())).toBeLessThan(3600);
    expect(triangles(buildWindmill(WINDMILL.radius)) + triangles(buildWindmillSails())).toBeLessThan(3200);
    expect(triangles(buildScarecrow())).toBeLessThan(2400);
    expect(triangles(buildPumpkinCart(PUMPKIN_CART))).toBeLessThan(2800);
    expect(triangles(buildGiantPumpkin())).toBeLessThan(900);
    for (const pile of LEAF_PILES) expect(triangles(buildLeafPile(pile))).toBeLessThan(1300);
    for (const step of HAY_STEPS) expect(triangles(buildHayStack(step))).toBeLessThan(700);
  });
});

describe("the models of Maple Meadow", () => {
  it("grows no tree wider or taller than the meadow counts on, where it keeps the play mats in view", () => {
    const reach = (geometry: THREE.BufferGeometry) => {
      const box = bounds(geometry);
      return reachAt(geometry, (box.max.y + box.min.y) / 2, box.max.y - box.min.y);
    };
    for (const kind of KINDS) {
      const maple = buildMaple(kind);
      expect(reach(maple), kind).toBeLessThanOrEqual(MAPLE_SIZE[kind].reach);
      // Some maples are stretched taller than others; the tallest still fits.
      expect(bounds(maple).max.y * MAPLE_STRETCH.most, kind).toBeLessThanOrEqual(MAPLE_SIZE[kind].height);
      // The sizes are not far too big either: open ground is only kept where a tree would really be in the way.
      expect(reach(maple), kind).toBeGreaterThan(MAPLE_SIZE[kind].reach * 0.85);
      expect(bounds(maple).max.y * MAPLE_STRETCH.most, kind).toBeGreaterThan(MAPLE_SIZE[kind].height * 0.9);
    }
    const apple = buildAppleTree();
    expect(reach(apple)).toBeLessThanOrEqual(APPLE_TREE_SIZE.reach);
    expect(bounds(apple).max.y).toBeLessThanOrEqual(APPLE_TREE_SIZE.height);
  });

  it("stacks the hay exactly as high and as wide as the step Milo hops onto", () => {
    for (const step of HAY_STEPS) {
      const stack = buildHayStack(step);
      const box = bounds(stack);
      expect(box.max.y, step.id).toBeGreaterThanOrEqual(step.height);
      expect(box.max.y, step.id).toBeLessThan(step.height + 0.03);
      // The top is as wide as the place he can stand on, and nothing sticks out much further.
      expect(reachAt(stack, step.height, 0.05), step.id).toBeGreaterThan(step.radius * 0.97);
      expect(reachAt(stack, step.height, 0.05), step.id).toBeLessThan(step.radius * 1.06);
      // It goes down into the ground, so no gap shows on a slope.
      expect(box.min.y, step.id).toBeLessThan(-0.2);
    }
  });

  it("stacks one more bale for every step", () => {
    const counts = HAY_STEPS.map((step) => triangles(buildHayStack(step)));
    expect(counts[1]).toBeGreaterThan(counts[0]);
    expect(counts[2]).toBeGreaterThan(counts[1]);
  });

  it("heaps the leaves just as high as the springy top Milo lands on", () => {
    for (const pile of LEAF_PILES) {
      const heap = buildLeafPile(pile);
      const box = bounds(heap);
      expect(box.max.y, pile.id).toBeGreaterThan(pile.capHeight - 0.03);
      expect(box.max.y, pile.id).toBeLessThan(pile.capHeight + 0.12);
      // Wide enough at the height where he lands that he never seems to stand on air.
      expect(reachAt(heap, pile.capHeight * 0.75, 0.2), pile.id).toBeGreaterThan(pile.capRadius * 0.8);
      // It goes down into the ground, so no gap shows on a slope.
      expect(box.min.y, pile.id).toBeLessThan(-0.15);
    }
  });

  it("makes no two piles of leaves alike", () => {
    const [a, b] = LEAF_PILES.map((pile) => Array.from(buildLeafPile(pile).attributes.position.array.slice(-60)));
    expect(a).not.toEqual(b);
  });

  it("lays a bale on its side, as long and as round as its collider", () => {
    const box = bounds(buildBale());
    expect(box.max.x - box.min.x).toBeCloseTo(BALE.length, 1);
    expect(box.max.y).toBeGreaterThan(BALE.radius * 1.8);
    expect(box.max.y).toBeLessThan(BALE.radius * 2.05);
    expect(box.max.z).toBeCloseTo(BALE.radius, 1);
    expect(box.min.y).toBeGreaterThan(-0.2);
  });

  it("lays a fallen leaf flat on the ground, lit from above", () => {
    const leaf = buildFallenLeaf();
    const box = bounds(leaf);
    expect(box.max.y - box.min.y).toBeLessThan(1e-6);
    expect(box.max.x - box.min.x).toBeCloseTo(1, 1);
    const normals = leaf.attributes.normal;
    for (let i = 0; i < normals.count; i++) expect(normals.getY(i)).toBe(1);
    // Painted grey: its colour comes from the instance.
    expect(leaf.attributes.traits.getX(0)).toBe(1);
    expect(triangles(flatLeaf("full"))).toBeGreaterThan(triangles(flatLeaf("simple")));
  });

  it("lets a leaf on the pond drift a little, and shows every notch of it", () => {
    const leaf = buildFloatingLeaf();
    const box = bounds(leaf);
    expect(box.max.y - box.min.y).toBeLessThan(1e-6);
    expect(leaf.attributes.traits.getX(0)).toBe(1);
    expect(leaf.attributes.traits.getY(0)).toBeGreaterThan(0);
    expect(buildFallenLeaf().attributes.traits.getY(0)).toBe(0);
    expect(triangles(leaf)).toBeGreaterThan(triangles(buildFallenLeaf()));
  });

  it("turns the windmill's sails well clear of the ground, and in front of the tower", () => {
    const hub = windmillHub(WINDMILL.radius);
    const sails = bounds(buildWindmillSails());
    expect(sails.max.y).toBeCloseTo(WINDMILL_SAIL, 1);
    expect(sails.min.y).toBeCloseTo(-WINDMILL_SAIL, 1);
    expect(sails.max.x).toBeCloseTo(WINDMILL_SAIL, 1);
    // High enough that a bunny on the hilltop walks under them.
    expect(hub[1] - WINDMILL_SAIL).toBeGreaterThan(1.6);
    // The tower is narrower than the sails are far out, all the way down their sweep.
    // (Below the axle, that is: the axle itself has to reach them.)
    const tower = buildWindmill(WINDMILL.radius);
    for (let y = hub[1] - WINDMILL_SAIL; y < hub[1] - 0.4; y += 0.5) {
      expect(reachAt(tower, y, 0.26)).toBeLessThan(hub[2] + sails.min.z - 0.05);
    }
  });

  it("builds the windmill no wider than the room it was given", () => {
    const box = bounds(buildWindmill(WINDMILL.radius));
    expect(reachAt(buildWindmill(WINDMILL.radius), 0.4, 0.3)).toBeLessThan(WINDMILL.radius * 1.2);
    expect(box.max.y).toBeGreaterThan(6);
  });

  it("keeps the pumpkin house inside the round wall Milo bumps into, door and all", () => {
    const house = buildPumpkinHouse();
    const box = bounds(house);
    expect(box.max.y).toBeGreaterThan(HOUSE_HEIGHT);
    for (let y = 0.3; y < HOUSE_HEIGHT; y += 0.4) expect(reachAt(house, y, 0.2), `at ${y}`).toBeLessThan(2.6);
  });

  it("loads the cart inside its own boards", () => {
    const bed = cartBed(PUMPKIN_CART);
    const box = bounds(buildPumpkinCart(PUMPKIN_CART));
    expect(box.max.z).toBeLessThanOrEqual(PUMPKIN_CART.length / 2 + 0.05);
    expect(box.min.z).toBeGreaterThanOrEqual(-PUMPKIN_CART.length / 2 - 0.05);
    expect(bed.middle - bed.length / 2).toBeGreaterThanOrEqual(-PUMPKIN_CART.length / 2 - 1e-6);
    expect(bed.top).toBeGreaterThan(1);
    expect(box.min.y).toBeGreaterThan(-0.1);
  });

  it("grows a giant pumpkin one unit wide, to be scaled to each one's size", () => {
    const box = bounds(buildGiantPumpkin());
    expect(box.max.z).toBeCloseTo(1, 2);
    expect(GIANT_PUMPKIN_HEIGHT).toBeGreaterThan(1.4);
    expect(box.max.y).toBeGreaterThan(GIANT_PUMPKIN_HEIGHT);
  });

  it("paints every crown grey, so each maple can have a colour of its own", () => {
    for (const kind of KINDS) {
      const maple = buildMaple(kind);
      const traits = maple.attributes.traits;
      const positions = maple.attributes.position;
      let tinted = 0;
      for (let i = 0; i < traits.count; i++) {
        // Everything above the trunk takes the colour; nothing at the foot does.
        if (traits.getX(i) === 1) tinted++;
        if (positions.getY(i) < 0.5) expect(traits.getX(i)).toBe(0);
      }
      expect(tinted).toBeGreaterThan(traits.count * 0.7);
    }
  });
});

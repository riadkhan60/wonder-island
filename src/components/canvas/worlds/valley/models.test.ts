import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ARCH, EAST_PILLARS, FOUNTAINS, HOME, LAKE_STONES, NEST, TRIKE_BEDS, WEST_PILLARS } from "@/game/world/valley/layout";
import { getScenery, TREE_SIZE, type TreeKind } from "@/game/world/valley/scenery";
import {
  BOULDER_HEIGHT,
  buildArch,
  buildBoulder,
  buildEggHouse,
  buildFlower,
  buildFountain,
  buildGiantEgg,
  buildGiantFern,
  buildLakeStone,
  buildLilyFlower,
  buildLilyPad,
  buildNest,
  buildPillar,
  buildReeds,
  buildRock,
  buildSmallFern,
  buildTree,
  buildTuft,
  EGG_HOUSE_HEIGHT,
  GIANT_EGG_HEIGHT,
  TREE_TRUNK,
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

const KINDS: readonly TreeKind[] = ["palm", "cycad", "pine"];

describe("how much there is to draw in Dino Valley", () => {
  it("keeps a tree under 420 triangles: nearly two hundred stand on the island, and each is drawn again for its shadow", () => {
    for (const kind of KINDS) expect(triangles(buildTree(kind)), kind).toBeLessThanOrEqual(420);
  });

  it("draws everything that is scattered over the island in under 100,000 triangles, though the island is twice as big", () => {
    const scenery = getScenery();
    const tree = { palm: triangles(buildTree("palm")), cycad: triangles(buildTree("cycad")), pine: triangles(buildTree("pine")) };
    let total = 0;
    for (const each of [...scenery.trees, ...scenery.groveTrees]) total += tree[each.kind];
    total += triangles(buildSmallFern()) * scenery.ferns.length;
    total += triangles(buildFlower()) * scenery.flowers.length;
    total += triangles(buildTuft()) * scenery.tufts.length;
    total += triangles(buildReeds()) * scenery.reeds.length;
    total += triangles(buildRock()) * scenery.rocks.length;
    total += triangles(buildLilyPad()) * scenery.lilyPads.length;
    total += triangles(buildLilyFlower()) * scenery.lilyPads.filter((pad) => pad.flower).length;
    expect(total).toBeLessThan(100_000);
  });

  it("keeps the small plants small: there are hundreds of them", () => {
    expect(triangles(buildSmallFern())).toBeLessThanOrEqual(48);
    expect(triangles(buildFlower())).toBeLessThanOrEqual(48);
    expect(triangles(buildTuft())).toBeLessThanOrEqual(20);
    expect(triangles(buildReeds())).toBeLessThanOrEqual(80);
    expect(triangles(buildLilyPad())).toBeLessThanOrEqual(20);
  });

  it("keeps the things that stand in one place modest too", () => {
    for (const step of [...WEST_PILLARS, ...EAST_PILLARS]) expect(triangles(buildPillar(step)), step.id).toBeLessThan(400);
    for (const step of LAKE_STONES) expect(triangles(buildLakeStone(step)), step.id).toBeLessThan(200);
    for (const fountain of FOUNTAINS) expect(triangles(buildFountain(fountain)), fountain.id).toBeLessThan(1500);
    expect(triangles(buildEggHouse())).toBeLessThan(3200);
    expect(triangles(buildNest(NEST.radius))).toBeLessThan(1800);
    expect(triangles(buildArch(ARCH))).toBeLessThan(1800);
    expect(triangles(buildGiantEgg())).toBeLessThan(700);
    expect(triangles(buildBoulder())).toBeLessThan(500);
    expect(triangles(buildGiantFern())).toBeLessThan(600);
  });
});

describe("the trees of Dino Valley", () => {
  it("grows no tree wider or taller than the valley counts on, where it keeps the play mats in view", () => {
    for (const kind of KINDS) {
      const tree = buildTree(kind);
      const size = TREE_SIZE[kind];
      expect(bounds(tree).max.y, `${kind} height`).toBeLessThanOrEqual(size.height + 0.02);
      expect(reach(tree, (point) => point.y > 0.5), `${kind} reach`).toBeLessThanOrEqual(size.reach + 0.02);
    }
  });

  it("grows every tree nearly as big as the valley thinks it is, so the shade on the ground is under real leaves", () => {
    for (const kind of KINDS) {
      const tree = buildTree(kind);
      const size = TREE_SIZE[kind];
      expect(bounds(tree).max.y, `${kind} height`).toBeGreaterThan(size.height * 0.88);
      expect(reach(tree), `${kind} reach`).toBeGreaterThan(size.reach * 0.85);
    }
  });

  it("stands every tree with its foot in the ground", () => {
    for (const kind of KINDS) expect(bounds(buildTree(kind)).min.y, kind).toBeLessThan(-0.15);
  });

  it("keeps the foot of every trunk as slim as the post Milo bumps into", () => {
    for (const kind of KINDS) {
      // The colliders are posts 0.3 wide for a tree of scale 1, times each kind's own share.
      const post = 0.3 * TREE_TRUNK[kind];
      expect(reach(buildTree(kind), (point) => point.y < 0.9), kind).toBeLessThan(post + 0.16);
      expect(reach(buildTree(kind), (point) => point.y < 0.9), kind).toBeGreaterThan(post - 0.12);
    }
  });

  it("holds the crowns of palms and pines high above Milo's head, so the camera sees under them", () => {
    for (const kind of ["palm", "pine"] as const) {
      expect(reach(buildTree(kind), (point) => point.y < 2.6), kind).toBeLessThan(0.6);
    }
  });

  it("paints every crown grey, so each tree can have a green of its own, and lets it sway in the breeze", () => {
    for (const kind of KINDS) {
      const tree = buildTree(kind);
      const traits = tree.attributes.traits;
      const colors = tree.attributes.color;
      let tinted = 0;
      let swaying = 0;
      for (let i = 0; i < traits.count; i++) {
        if (traits.getX(i) > 0.5) {
          tinted++;
          // Grey: red, green and blue alike.
          expect(Math.abs(colors.getX(i) - colors.getY(i)), kind).toBeLessThan(0.01);
          expect(Math.abs(colors.getY(i) - colors.getZ(i)), kind).toBeLessThan(0.01);
        }
        if (traits.getY(i) > 0.01) swaying++;
      }
      expect(tinted, kind).toBeGreaterThan(traits.count * 0.4);
      expect(swaying, kind).toBeGreaterThan(traits.count * 0.3);
    }
  });
});

describe("the small plants of Dino Valley", () => {
  it("keeps a little fern below a bunny's knee, and a flower not much higher", () => {
    expect(bounds(buildSmallFern()).max.y).toBeLessThan(0.75);
    expect(bounds(buildSmallFern()).max.y).toBeGreaterThan(0.3);
    expect(bounds(buildFlower()).max.y).toBeLessThan(0.8);
    expect(bounds(buildFlower()).max.y).toBeGreaterThan(0.35);
  });

  it("paints the petals of a flower white, so each flower can have a colour of its own", () => {
    const flower = buildFlower();
    const traits = flower.attributes.traits;
    let tinted = 0;
    for (let i = 0; i < traits.count; i++) if (traits.getX(i) > 0.5) tinted++;
    expect(tinted).toBeGreaterThan(5);
    expect(tinted).toBeLessThan(traits.count);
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

  it("makes a giant fern as tall as two bunnies", () => {
    const fern = bounds(buildGiantFern());
    expect(fern.max.y).toBeGreaterThan(1.7);
    expect(fern.max.y).toBeLessThan(2.4);
    expect(reach(buildGiantFern())).toBeLessThan(2.2);
  });
});

describe("the things Milo climbs and bounces on in Dino Valley", () => {
  it("builds a stone pillar exactly as high and as wide as the step Milo hops onto", () => {
    for (const step of [...WEST_PILLARS, ...EAST_PILLARS]) {
      const pillar = buildPillar(step);
      expect(bounds(pillar).max.y, step.id).toBeCloseTo(step.height, 2);
      // The foot goes down into the ground, so no gap shows on a slope.
      expect(bounds(pillar).min.y, step.id).toBeLessThan(-0.3);
      // Six-sided: its corners touch the round post Milo stands on.
      expect(reach(pillar, (point) => point.y > step.height - 0.05), step.id).toBeGreaterThan(step.radius - 0.12);
      expect(reach(pillar), step.id).toBeLessThan(step.radius + 0.12);
    }
  });

  it("makes each pillar of a flight one hop higher than the last", () => {
    const heights = WEST_PILLARS.map((step) => bounds(buildPillar(step)).max.y);
    for (let i = 1; i < heights.length; i++) expect(heights[i] - heights[i - 1]).toBeCloseTo(0.8, 2);
  });

  it("lays a stepping stone from the bed of the lake to just above the water", () => {
    for (const step of LAKE_STONES) {
      const stone = buildLakeStone(step);
      expect(bounds(stone).max.y, step.id).toBeCloseTo(step.height, 2);
      expect(bounds(stone).min.y, step.id).toBeLessThanOrEqual(0);
      expect(reach(stone, (point) => point.y > step.height - 0.05), step.id).toBeGreaterThan(step.radius - 0.15);
      expect(reach(stone), step.id).toBeLessThan(step.radius + 0.1);
    }
  });

  it("heaps the bubbles of a fountain just as high as the springy top Milo lands on", () => {
    for (const fountain of FOUNTAINS) {
      const model = buildFountain(fountain);
      expect(bounds(model).max.y, fountain.id).toBeCloseTo(fountain.capHeight, 2);
      // The heap is nearly as wide as the springy top, and the ring of stones round it marks the edge.
      expect(reach(model, (point) => point.y > fountain.capHeight * 0.55), fountain.id).toBeGreaterThan(fountain.capRadius * 0.55);
      expect(reach(model), fountain.id).toBeLessThan(fountain.capRadius + 0.3);
    }
  });

  it("makes no two fountains alike", () => {
    const [first, second] = FOUNTAINS.map((fountain) => buildFountain(fountain));
    const a = first.attributes.color;
    const b = second.attributes.color;
    let different = a.count !== b.count;
    for (let i = 0; !different && i < a.count; i++) different = Math.abs(a.getX(i) - b.getX(i)) > 0.01 || Math.abs(a.getZ(i) - b.getZ(i)) > 0.01;
    expect(different).toBe(true);
  });
});

describe("the landmarks of Dino Valley", () => {
  it("keeps the egg house inside the round wall Milo bumps into, door, steps and all", () => {
    const house = buildEggHouse();
    expect(reach(house)).toBeLessThanOrEqual(HOME.radius);
    expect(reach(house)).toBeGreaterThan(HOME.radius * 0.75);
    expect(bounds(house).max.y).toBeCloseTo(EGG_HOUSE_HEIGHT, 1);
    // Taller than it is wide, as an egg is, and its foot is in the ground.
    expect(EGG_HOUSE_HEIGHT).toBeGreaterThan(3);
    expect(bounds(house).min.y).toBeLessThan(-0.1);
  });

  it("puts the door of the egg house at the front, where Milo comes from", () => {
    const house = bounds(buildEggHouse());
    // The door, its frame and the doorstep stand out towards +z.
    expect(house.max.z).toBeGreaterThan(-house.min.z + 0.15);
  });

  it("builds the nest as wide as the place it stands in, with a low rim and room inside for five beds", () => {
    const nest = buildNest(NEST.radius);
    expect(reach(nest, (point) => point.y > 0.1)).toBeLessThan(NEST.radius + 0.45);
    expect(reach(nest, (point) => point.y > 0.1)).toBeGreaterThan(NEST.radius - 0.2);
    expect(bounds(nest).max.y).toBeLessThan(0.75);
    expect(bounds(nest).max.y).toBeGreaterThan(0.3);
    // Nothing stands where a little one lies down.
    for (const bed of TRIKE_BEDS) {
      const x = bed.x - NEST.x;
      const z = bed.z - NEST.z;
      for (const point of corners(nest)) {
        if (Math.hypot(point.x - x, point.z - z) < 0.4) expect(point.y).toBeLessThan(0.16);
      }
    }
  });

  it("stands the legs of the arch where Milo bumps into them, and leaves room to walk and jump under it", () => {
    const arch = buildArch(ARCH);
    const opening = ARCH.span / 2 - ARCH.legRadius - 0.1;
    let stoneOverTrail = false;
    for (const point of corners(arch)) {
      // Under the arch the trail is clear, as wide as the gap between the two posts Milo bumps into.
      if (Math.abs(point.x) < opening) {
        expect(point.y).toBeGreaterThan(ARCH.height - 0.02);
        stoneOverTrail = true;
      }
      // Below the top stones, everything belongs to a leg and stays near its post.
      if (point.y < ARCH.height - 0.6) {
        expect(Math.abs(Math.abs(point.x) - ARCH.span / 2)).toBeLessThan(ARCH.legRadius + 0.2);
        expect(Math.abs(point.z)).toBeLessThan(ARCH.legRadius + 0.2);
      }
    }
    expect(stoneOverTrail).toBe(true);
    // The top stones are thick enough to look as if they will stay up for ever.
    expect(bounds(arch).max.y).toBeGreaterThan(ARCH.height + 0.6);
    expect(bounds(arch).max.y).toBeLessThan(ARCH.height + 2);
    expect(bounds(arch).min.y).toBeLessThan(-0.2);
  });

  it("lays a giant egg and a big round rock one unit wide, to be scaled to each one's size", () => {
    const egg = buildGiantEgg();
    expect(reach(egg)).toBeGreaterThan(0.95);
    expect(reach(egg)).toBeLessThan(1.06);
    expect(bounds(egg).max.y).toBeCloseTo(GIANT_EGG_HEIGHT, 1);
    expect(GIANT_EGG_HEIGHT).toBeGreaterThan(1.3);
    const rock = buildBoulder();
    expect(reach(rock)).toBeGreaterThan(0.95);
    expect(reach(rock)).toBeLessThan(1.12);
    expect(bounds(rock).max.y).toBeCloseTo(BOULDER_HEIGHT, 1);
    expect(BOULDER_HEIGHT).toBeLessThan(1);
  });

  it("paints the spots of a giant egg white, so each egg can have spots of its own colour, and leaves the shell alone", () => {
    const egg = buildGiantEgg();
    const traits = egg.attributes.traits;
    const positions = egg.attributes.position;
    const corner = (i: number) => new THREE.Vector3().fromBufferAttribute(positions, egg.index ? egg.index.getX(i) : i);
    const tint = (i: number) => traits.getX(egg.index ? egg.index.getX(i) : i);
    // How much of the egg's skin takes the colour, measured by the size of its triangles.
    let all = 0;
    let tinted = 0;
    for (let i = 0; i < triangles(egg) * 3; i += 3) {
      const size = new THREE.Triangle(corner(i), corner(i + 1), corner(i + 2)).getArea();
      all += size;
      if (tint(i) > 0.5 && tint(i + 1) > 0.5 && tint(i + 2) > 0.5) tinted += size;
    }
    // Spots you can see from far away, on a shell that stays cream-white.
    expect(tinted / all).toBeGreaterThan(0.05);
    expect(tinted / all).toBeLessThan(0.3);
  });
});

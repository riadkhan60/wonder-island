import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BUSH_SIZE, FLOWER_TINTS, getScenery, TREE_KINDS, TREE_SIZE, TREE_TINTS, TUFT_TINTS } from "@/game/world/airfield/scenery";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, facesOf, floating, holes, out, paintedIn, reach as widest, ready, triangles } from "@/test/models";
import { buildBush, buildFlower, buildPebble, buildRock, buildTree, buildTuft } from "./growing";
import { BARK, BUSHES, FLOWERS, GROUND, LEAVES, PAVING, TUFTS } from "./palette";
import { groupScenery, placeBush, placeFlower, placeRock, placeTree, placeTuft } from "./placing";
import { buildTrunks } from "./solids";

/** How far a model reaches between two heights. */
const wideBetween = (geometry: THREE.BufferGeometry, low: number, high: number) => widest(corners(geometry).filter((p) => p.y >= low && p.y <= high));

describe("the trees of the airfield", () => {
  it.each(TREE_KINDS)("grow a %s as wide and as high as the world says, on a trunk Milo can walk round", (kind) => {
    const tree = buildTree(kind);
    ready(tree);
    const { reach, height, trunk } = TREE_SIZE[kind];
    const points = corners(tree);
    const { min, max } = bounds(points);
    expect(widest(points)).toBeLessThan(reach + 0.05);
    expect(widest(points)).toBeGreaterThan(reach * 0.88);
    expect(max.y).toBeLessThan(height + 0.05);
    expect(max.y).toBeGreaterThan(height * 0.96);
    expect(min.y).toBeLessThan(-0.25);
    // Nothing but the trunk where Milo's head goes.
    expect(widest(points.filter((p) => p.y < 1.4))).toBeLessThan(trunk + 0.05);
    // There are more than sixty of them, and the near ones are drawn again for their shadows.
    expect(triangles(tree)).toBeLessThan(445);
    expect(holes(tree, 500)).toEqual([]);
    // Every bough and twig grows out of the rest of the tree.
    expect(floating(tree)).toEqual([]);
  });

  it("are easy to tell apart: a pine is a spire, an oak is broad, and a birch is slim, on a white trunk with dark marks", () => {
    const [pine, oak, birch] = (["pine", "oak", "birch"] as const).map(buildTree);
    const tiers = [2, 3.5, 5, 6.3].map((y) => wideBetween(pine, y, y + 1.2));
    for (let i = 1; i < tiers.length; i++) expect(tiers[i]).toBeLessThan(tiers[i - 1] * 0.95);
    expect(wideBetween(oak, 2.6, 4)).toBeGreaterThan(TREE_SIZE.oak.reach * 0.88);
    expect(wideBetween(birch, 0, 9)).toBeLessThan(wideBetween(oak, 0, 9) * 0.65);
    for (const wood of [BARK.pine, BARK.oak]) expect(lightness(wood)).toBeLessThan(lightness(BARK.birch) - 0.25);
    expect(paintedIn(birch, BARK.birch).length).toBeGreaterThan(0);
    const marks = paintedIn(birch, BARK.mark);
    expect(marks.length).toBeGreaterThan(8);
    expect(lightness(BARK.mark)).toBeLessThan(lightness(BARK.birch) - 0.4);
    // The marks are on the bark: no further from it than a hand is thick, and never under it.
    const bark = new THREE.Mesh(birch, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    for (const mark of marks) {
      const away = new THREE.Vector3(mark.x, 0, mark.z).normalize();
      const hits = new THREE.Raycaster(new THREE.Vector3(away.x * 3, mark.y, away.z * 3), away.clone().negate()).intersectObject(bark);
      expect(out(mark)).toBeGreaterThan(Math.min(...hits.filter((hit) => out(hit.point) < 0.3).map((hit) => out(hit.point))) - 0.012);
      expect(out(mark)).toBeLessThan(TREE_SIZE.birch.trunk + 0.03);
    }
  });

  it("have leaves in three shades each, that stand out from the grass they grow in, over bark that keeps its own colour", () => {
    for (const kind of TREE_KINDS) {
      expect(LEAVES[kind]).toHaveLength(TREE_TINTS);
      expect(new Set(LEAVES[kind]).size).toBe(TREE_TINTS);
      for (const leaf of LEAVES[kind]) for (const grass of [GROUND.grass, GROUND.grassDeep, GROUND.hill]) expect(apart(leaf, grass), `${kind} ${leaf}`).toBeGreaterThan(0.05);
      const tree = buildTree(kind);
      const { position, traits } = tree.attributes;
      for (let i = 0; i < position.count; i++) {
        // What is low is trunk, and is never tinted; whatever reaches out further than it is leaves, and is.
        const low = position.getY(i) < 1.4;
        const far = Math.hypot(position.getX(i), position.getZ(i)) > TREE_SIZE[kind].reach * 0.75;
        if (low) expect(traits.getX(i)).toBe(0);
        if (far) expect(traits.getX(i)).toBe(1);
      }
    }
    // Pines are darkest, birches lightest.
    const light = (kind: (typeof TREE_KINDS)[number]) => Math.max(...LEAVES[kind].map(lightness));
    expect(light("pine")).toBeLessThan(light("oak"));
    expect(light("oak")).toBeLessThan(light("birch"));
  });
});

it("stops Milo at every tree's trunk, down to the lowest ground round it", () => {
  const trunks = buildTrunks();
  const { trees } = getScenery();
  expect(trunks).toHaveLength(trees.length);
  trunks.forEach((trunk, i) => {
    const tree = trees[i];
    expect([trunk.x, trunk.z]).toEqual([tree.x, tree.z]);
    if (trunk.shape !== "drum") throw new Error("a trunk is round");
    expect(trunk.radius).toBeCloseTo(TREE_SIZE[tree.kind].trunk * tree.scale, 5);
    expect(trunk.y - trunk.half).toBeLessThan(tree.y - 0.2);
    // Higher than anything he can hop onto, and up into the leaves.
    expect(trunk.y + trunk.half).toBeGreaterThan(tree.y + 2.4);
  });
});

describe("what grows low and lies about", () => {
  it("is small, painted, rooted in the ground, and good to look at from every side", () => {
    const bush = buildBush();
    ready(bush);
    expect(widest(corners(bush))).toBeLessThan(BUSH_SIZE.reach + 0.03);
    expect(widest(corners(bush))).toBeGreaterThan(BUSH_SIZE.reach * 0.85);
    expect(bounds(corners(bush)).max.y).toBeLessThan(BUSH_SIZE.height + 0.03);
    expect(bounds(corners(bush)).max.y).toBeGreaterThan(BUSH_SIZE.height * 0.9);
    expect(triangles(bush)).toBeLessThan(210);
    // There are a hundred and seventy clumps of flowers, and more tufts than that.
    expect(triangles(buildFlower())).toBeLessThan(56);
    expect(triangles(buildTuft())).toBeLessThan(20);
    for (const thing of [buildRock(), buildPebble(), buildTuft(), buildFlower()]) {
      ready(thing);
      expect(triangles(thing)).toBeLessThan(90);
      expect(bounds(corners(thing)).min.y).toBeLessThan(0.01);
    }
    for (const thing of [bush, buildRock(), buildPebble(), buildTuft()]) expect(holes(thing, 300)).toEqual([]);
    for (const thing of [bush, buildTuft(), buildFlower()]) expect(floating(thing)).toEqual([]);
    // The roses are out on the leaves for all to see, not in among them.
    const look = new THREE.Mesh(bush, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const middle = new THREE.Vector3(0, BUSH_SIZE.height * 0.42, 0);
    for (const petal of paintedIn(bush, BARK.rose, BARK.roseLight)) {
      const way = petal.clone().sub(middle).normalize();
      const [first] = new THREE.Raycaster(petal.clone().addScaledVector(way, 3), way.clone().negate()).intersectObject(look);
      expect(petal.distanceTo(middle)).toBeGreaterThan(first.point.distanceTo(middle) - 0.03);
    }
    expect(BUSHES).toHaveLength(3);
    expect(TUFTS).toHaveLength(TUFT_TINTS);
    expect(FLOWERS).toHaveLength(FLOWER_TINTS);
  });

  it("has flowers in colours that show on the grass and are told apart, and none of them Buttercup's yellow", () => {
    FLOWERS.forEach((flower, i) => {
      for (const grass of [GROUND.grass, GROUND.grassDeep, GROUND.hill]) expect(apart(flower, grass), flower).toBeGreaterThan(0.14);
      for (const other of FLOWERS.slice(0, i)) expect(apart(flower, other), `${flower} ${other}`).toBeGreaterThan(0.1);
      expect(apart(flower, PAVING.petal), flower).toBeGreaterThan(0.15);
    });
    // The heads take the colour they are given, and look up at whoever comes by; the stalks stay green.
    const flower = buildFlower();
    const { position, traits } = flower.attributes;
    const tinted = Array.from({ length: position.count }, (_, i) => i).filter((i) => traits.getX(i) === 1);
    expect(tinted.length).toBeGreaterThan(30);
    for (const i of tinted) expect(position.getY(i)).toBeGreaterThan(0.2);
    const heads = facesOf(flower).filter((_, i) => traits.getX(flower.index ? flower.index.getX(i * 3) : i * 3) === 1);
    for (const face of heads) expect(face.looks.y).toBeGreaterThan(0.6);
  });

  it("nods in the breeze, from the root up: grass more than flowers", () => {
    const sway = (thing: THREE.BufferGeometry, low: number, high: number) => {
      const { position, traits } = thing.attributes;
      return Math.max(...Array.from({ length: position.count }, (_, i) => i).filter((i) => position.getY(i) >= low && position.getY(i) < high).map((i) => traits.getY(i)));
    };
    for (const thing of [buildTuft(), buildFlower()]) {
      expect(sway(thing, -1, 0.02)).toBeLessThan(0.01);
      expect(sway(thing, 0.3, 1)).toBeGreaterThan(0.03);
      expect(sway(thing, 0.3, 1)).toBeLessThan(0.2);
    }
    expect(sway(buildTuft(), 0.3, 1)).toBeGreaterThan(sway(buildFlower(), 0.3, 1));
  });

  it("is each put where the world has it, in its own size and colour", () => {
    const { trees, boulders, pebbles } = groupScenery();
    const { bushes, tufts, flowers, rocks } = getScenery();
    expect(TREE_KINDS.reduce((sum, kind) => sum + trees[kind].length, 0)).toBe(getScenery().trees.length);
    expect(boulders.length + pebbles.length).toBe(rocks.length);
    const colour = new THREE.Color();
    const placed = <T,>(thing: T, place: (thing: T, object: THREE.Object3D, colour: THREE.Color, index: number) => void, index = 0) => {
      const object = new THREE.Object3D();
      place(thing, object, colour.set("#ffffff"), index);
      return object;
    };
    for (const kind of TREE_KINDS) {
      for (const tree of trees[kind]) {
        const { position, rotation, scale } = placed(tree, placeTree);
        expect([position.x, position.y, position.z, rotation.y, scale.x, scale.y]).toEqual([tree.x, tree.y, tree.z, tree.yaw, tree.scale, tree.scale]);
        expect(`#${colour.getHexString()}`).toBe(LEAVES[kind][tree.tint]);
      }
    }
    bushes.forEach((bush, i) => {
      const { position, scale } = placed(bush, placeBush, i);
      expect([position.x, position.z, scale.y]).toEqual([bush.x, bush.z, bush.scale]);
      // On a slope a bush stands at the lowest ground under its foot.
      expect(position.y).toBeLessThanOrEqual(bush.y);
      expect(position.y).toBeGreaterThan(bush.y - 0.5);
      expect(BUSHES).toContain(`#${colour.getHexString()}`);
    });
    for (const rock of boulders) {
      const { position, scale } = placed(rock, placeRock);
      expect([position.x, position.y, position.z]).toEqual([rock.x, rock.y, rock.z]);
      expect(scale.x).toBeCloseTo(rock.scale, 9);
      expect(scale.y / scale.x).toBeCloseTo(rock.squash, 5);
    }
    for (const [things, place, tints] of [[tufts, placeTuft, TUFTS], [flowers, placeFlower, FLOWERS]] as const) {
      for (const thing of things) {
        // Sunk a little, so that nothing of it begins in the air on a slope.
        const { position } = placed(thing, place);
        expect(position.y).toBeLessThan(thing.y);
        expect(position.y).toBeGreaterThan(thing.y - 0.15);
        expect(`#${colour.getHexString()}`).toBe(tints[thing.tint]);
      }
    }
  });
});

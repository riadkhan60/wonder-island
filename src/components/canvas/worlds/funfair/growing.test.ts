import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { fairRideOff, startFairRide } from "@/game/logic/fairRides";
import { CAROUSEL, LANTERN_POLES, NPCS, STANDING, STARS } from "@/game/world/funfair/layout";
import { CAROUSEL_RING, SLIDE_CUSHION } from "@/game/world/funfair/rides";
import { nearestOnRun, runHalf } from "@/game/world/funfair/run";
import { BUSH_SIZE, FLOWER_TINTS, getScenery, TREE_KINDS, TREE_SIZE, TREE_TINTS, TUFT_TINTS } from "@/game/world/funfair/scenery";
import { PATH_HALF } from "@/game/world/funfair/sites";
import { pathDistance, terrainHeight } from "@/game/world/funfair/terrain";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, reach as widest, ready, triangles } from "@/test/models";
import { buildBush, buildFlower, buildPebble, buildRock, buildTree, buildTreeLights, buildTuft } from "./growing";
import { footLamp, joined } from "./kit";
import { BUSHES, FLOWERS, GROUND, LEAVES, TUFTS } from "./palette";
import { buildPathLamps, groupScenery, PATH_LAMPS, placeFlower, placeRock, placeTree, placeTuft } from "./placing";
import { buildTrunks } from "./solids";

describe("the trees of the fair", () => {
  it.each(TREE_KINDS)("grow a %s as wide and as high as the world says, on a trunk Milo can walk round", (kind) => {
    const tree = buildTree(kind);
    ready(tree);
    const { reach, height, trunk } = TREE_SIZE[kind];
    const points = corners(tree);
    const { min, max } = bounds(points);
    expect(widest(points)).toBeLessThan(reach + 0.05);
    expect(widest(points)).toBeGreaterThan(reach * 0.88);
    expect(max.y).toBeLessThan(height + 0.05);
    expect(max.y).toBeGreaterThan(height * 0.94);
    expect(min.y).toBeLessThan(-0.15);
    // Nothing but the trunk where Milo's head goes.
    expect(widest(points.filter((p) => p.y > 0.4 && p.y < 1.3))).toBeLessThan(trunk + 0.12);
    // There are nearly eighty of them, and the near ones are drawn again for their shadows.
    expect(triangles(tree)).toBeLessThan(385);
  });

  it("have leaves in three shades each, that stand out from the grass they grow in", () => {
    for (const kind of TREE_KINDS) {
      expect(LEAVES[kind]).toHaveLength(TREE_TINTS);
      for (const leaf of LEAVES[kind]) for (const grass of [GROUND.grass, GROUND.grassDeep]) expect(apart(leaf, grass)).toBeGreaterThan(0.05);
    }
    // The blossom is no green at all.
    for (const petal of LEAVES.blossom) expect(lightness(petal)).toBeGreaterThan(lightness(LEAVES.poplar[0]));
  });

  it("carry little lanterns in the blossom, hanging among it and not off in the air", () => {
    const { glow, solid } = joined(buildTreeLights());
    ready(glow!);
    // Their strings are drawn with the tree itself.
    expect(solid).toBeNull();
    const crown = new THREE.Mesh(buildTree("blossom"), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    for (const p of corners(glow!)) {
      expect(Math.hypot(p.x, p.z)).toBeLessThan(TREE_SIZE.blossom.reach);
      const above = new THREE.Raycaster(p.clone(), new THREE.Vector3(0, 1, 0)).intersectObject(crown);
      expect(above.length).toBeGreaterThan(0);
    }
    expect(bounds(corners(glow!)).min.y).toBeGreaterThan(1.55);
    expect(triangles(glow!)).toBeLessThan(190);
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
    expect(trunk.y - trunk.half).toBeLessThan(tree.y);
    expect(trunk.y + trunk.half).toBeGreaterThan(tree.y + 3);
  });
});

describe("what grows low and lies about", () => {
  it("is small, painted, and rooted in the ground", () => {
    const bush = buildBush();
    ready(bush);
    expect(widest(corners(bush))).toBeLessThan(BUSH_SIZE.reach + 0.03);
    expect(bounds(corners(bush)).max.y).toBeLessThan(BUSH_SIZE.height + 0.03);
    expect(triangles(bush)).toBeLessThan(200);
    // There are a hundred and seventy clumps of flowers.
    expect(triangles(buildFlower())).toBeLessThan(64);
    for (const thing of [buildRock(), buildPebble(), buildTuft(), buildFlower()]) {
      ready(thing);
      expect(triangles(thing)).toBeLessThan(90);
      expect(bounds(corners(thing)).min.y).toBeLessThan(0.01);
    }
    expect(BUSHES).toHaveLength(3);
    expect(TUFTS).toHaveLength(TUFT_TINTS);
    expect(FLOWERS).toHaveLength(FLOWER_TINTS);
  });

  it("is each put where the world has it, in its own size and colour", () => {
    const { trees, boulders, pebbles } = groupScenery();
    const { tufts, flowers, rocks } = getScenery();
    expect(TREE_KINDS.reduce((sum, kind) => sum + trees[kind].length, 0)).toBe(getScenery().trees.length);
    expect(boulders.length + pebbles.length).toBe(rocks.length);
    const [object, colour] = [new THREE.Object3D(), new THREE.Color()];
    for (const kind of TREE_KINDS) {
      for (const tree of trees[kind]) {
        placeTree(tree, object, colour);
        expect([object.position.x, object.position.z, object.scale.y]).toEqual([tree.x, tree.z, tree.scale]);
        expect(`#${colour.getHexString()}`).toBe(LEAVES[kind][tree.tint]);
      }
    }
    placeRock(boulders[0], object, colour, 0);
    expect(object.scale.y / object.scale.x).toBeCloseTo(boulders[0].squash, 5);
    for (const [things, place, tints] of [[tufts, placeTuft, TUFTS], [flowers, placeFlower, FLOWERS]] as const) {
      for (const thing of things.slice(0, 40)) {
        place(thing, object, colour);
        expect(object.position.y).toBeLessThanOrEqual(thing.y);
        expect(object.position.y).toBeGreaterThan(thing.y - 0.15);
        expect(`#${colour.getHexString()}`).toBe(tints[thing.tint]);
      }
    }
  });
});

describe("the little lamps along the paths", () => {
  it("line the paths on both sides, on the grass beside them and never on them or in the run", () => {
    expect(PATH_LAMPS.length).toBeGreaterThan(40);
    expect(PATH_LAMPS.length).toBeLessThan(130);
    for (const lamp of PATH_LAMPS) {
      const beside = pathDistance(lamp.x, lamp.z);
      expect(beside).toBeGreaterThan(PATH_HALF + 0.3);
      expect(beside).toBeLessThan(PATH_HALF + 1);
      const run = nearestOnRun(lamp.x, lamp.z);
      if (run) expect(run.distance).toBeGreaterThan(runHalf(run.way, run.along) + 0.8);
      expect(lamp.y).toBeCloseTo(terrainHeight(lamp.x, lamp.z), 5);
      expect(lamp.y).toBeGreaterThan(0.6);
      for (const thing of STANDING) expect(Math.hypot(lamp.x - thing.x, lamp.z - thing.z)).toBeGreaterThan(thing.radius + 0.4);
      for (const npc of NPCS) expect(Math.hypot(lamp.x - npc.x, lamp.z - npc.z)).toBeGreaterThan(1.6);
      for (const star of STARS) expect(Math.hypot(lamp.x - star.x, lamp.z - star.z)).toBeGreaterThan(0.8);
    }
    for (let i = 0; i < PATH_LAMPS.length; i++) for (let k = 0; k < i; k++) expect(Math.hypot(PATH_LAMPS[i].x - PATH_LAMPS[k].x, PATH_LAMPS[i].z - PATH_LAMPS[k].z)).toBeGreaterThan(2.2);
    // They keep away from the poles, which have lanterns enough.
    for (const pole of LANTERN_POLES) for (const lamp of PATH_LAMPS) expect(Math.hypot(lamp.x - pole.x, lamp.z - pole.z)).toBeGreaterThan(1.2);
  });

  it("leave the ground free where Milo gets off the rides: past the slide's cushion, and anywhere round the carousel", () => {
    const off = fairRideOff(startFairRide("helter", { x: 0, y: 0, z: 0, yaw: 0 }, 0), 5);
    for (const lamp of PATH_LAMPS) {
      expect(Math.hypot(lamp.x - off.x, lamp.z - off.z), "off the slide").toBeGreaterThan(1);
      expect(Math.hypot(lamp.x - SLIDE_CUSHION.x, lamp.z - SLIDE_CUSHION.z), "the cushion").toBeGreaterThan(SLIDE_CUSHION.radius + 0.4);
      expect(Math.hypot(lamp.x - CAROUSEL.x, lamp.z - CAROUSEL.z), "round the carousel").toBeGreaterThan(CAROUSEL_RING.off + 0.6);
    }
  });

  it("are no higher than Milo's knee, and stand on the ground", () => {
    const { solid, glow } = joined(footLamp("gold"));
    ready(solid!);
    ready(glow!);
    const { min, max } = bounds([...corners(solid!), ...corners(glow!)]);
    expect(min.y).toBeLessThan(-0.03);
    expect(max.y).toBeLessThan(0.62);
    const all = joined(buildPathLamps());
    expect(triangles(all.solid!) + triangles(all.glow!)).toBeLessThan(12_000);
    for (const lamp of PATH_LAMPS) expect(corners(all.glow!).some((p) => Math.hypot(p.x - lamp.x, p.z - lamp.z) < 0.2 && p.y > lamp.y && p.y < lamp.y + 0.5)).toBe(true);
  });
});

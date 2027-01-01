import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FLOWER_KINDS, FLOWER_SIZE, getScenery, GRASS_SIZE, REED_SIZE } from "@/game/world/garden/scenery";
import { PATHS, PATH_HALF_WIDTH } from "@/game/world/garden/sites";
import { pathsDistance } from "@/game/world/curves";
import { terrainHeight } from "@/game/world/garden/terrain";
import { bounds, corners, triangles } from "@/test/models";
import { strokes } from "@/test/strokes";
import { buildClover, buildFlowerHead, buildGrassClump, buildPavingStone, buildReed, buildRock, buildStem, buildTuft, SWAY } from "./models";
import { layPaving, placeGrass, placeHead, placePaving, placeStem } from "./placing";

const box = (geometry: THREE.BufferGeometry) => bounds(corners(geometry));

describe("the flowers of Dewdrop Garden", () => {
  it("open their heads as wide and as tall as the rules of the garden say", () => {
    for (const kind of FLOWER_KINDS) {
      const { min, max } = box(buildFlowerHead(kind));
      const size = FLOWER_SIZE[kind];
      expect(max.x, kind).toBeLessThanOrEqual(size.reach * 1.12);
      expect(max.x, kind).toBeGreaterThan(size.reach * 0.8);
      expect(-min.y, kind).toBeLessThanOrEqual(size.below * 1.4);
      expect(max.y, kind).toBeLessThanOrEqual(size.above * 1.15);
    }
  });

  it("stand on a stem that ends inside their head, whatever the flower", () => {
    const stem = box(buildStem());
    expect(stem.max.y).toBeCloseTo(1, 1);
    for (const flower of getScenery().flowers) {
      const [foot, head] = [new THREE.Object3D(), new THREE.Object3D()];
      placeStem(flower, foot);
      placeHead(flower, head, new THREE.Color());
      const top = foot.position.y + foot.scale.y;
      expect(top).toBeCloseTo(head.position.y, 5);
      expect(foot.position.y).toBeLessThan(terrainHeight(flower.x, flower.z));
    }
  });

  it("sway with the tops of their stems, all of one head together, and keep their feet still", () => {
    const stem = buildStem();
    const y = stem.attributes.position;
    const traits = stem.attributes.traits;
    for (let i = 0; i < y.count; i++) {
      if (y.getY(i) > 0.999) expect(traits.getY(i)).toBeCloseTo(SWAY.flower, 2);
      if (y.getY(i) < 0.001) expect(traits.getY(i)).toBeCloseTo(0, 5);
    }
    for (const kind of FLOWER_KINDS) {
      const head = buildFlowerHead(kind).attributes.traits;
      for (let i = 0; i < head.count; i++) expect(head.getY(i)).toBeCloseTo(SWAY.flower, 5);
    }
  });

  it("take their own colour in the petals only: the stem stays green", () => {
    const share = (geometry: THREE.BufferGeometry) => {
      const traits = geometry.attributes.traits;
      let tinted = 0;
      for (let i = 0; i < traits.count; i++) if (traits.getX(i) > 0.5) tinted++;
      return tinted / traits.count;
    };
    expect(share(buildStem())).toBe(0);
    for (const kind of FLOWER_KINDS) {
      expect(share(buildFlowerHead(kind)), kind).toBeGreaterThan(0.5);
      expect(share(buildFlowerHead(kind)), kind).toBeLessThan(1);
    }
  });

  it("keep the leaves of the grown ones above Milo's ears", () => {
    const lowest = Math.min(...getScenery().flowers.map((f) => f.height).filter((height) => height > 4));
    const leaves = corners(buildStem()).filter((p) => Math.hypot(p.x, p.z) > 0.6);
    expect(Math.min(...leaves.map((p) => p.y)) * lowest).toBeGreaterThan(2.2);
  });
});

describe("the grass, the reeds and what lies between them", () => {
  it("grows blades from a foot as wide as what stops Milo, arching no further than they may", () => {
    const clump = corners(buildGrassClump());
    const low = clump.filter((p) => p.y < 0.02);
    expect(Math.max(...low.map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(GRASS_SIZE.foot + 0.12);
    expect(Math.max(...clump.map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(GRASS_SIZE.reach + 0.25);
    const { max } = box(buildGrassClump());
    expect(max.y).toBeGreaterThan(0.95);
    expect(max.y).toBeLessThan(1.05);
  });

  it("stands reeds with a velvet head at their top", () => {
    const { max } = box(buildReed());
    expect(max.y).toBeCloseTo(1, 1);
    expect(REED_SIZE.headRadius).toBeGreaterThan(REED_SIZE.stem);
  });

  it("tells the shader of each plant and stone how it is painted, and keeps each cheap to draw", () => {
    const all = { stem: buildStem(), grass: buildGrassClump(), reed: buildReed(), rock: buildRock(), tuft: buildTuft(), clover: buildClover(), stone: buildPavingStone() };
    for (const [name, geometry] of Object.entries(all)) {
      expect(geometry.attributes.color, name).toBeDefined();
      expect(geometry.attributes.traits, name).toBeDefined();
      expect(triangles(geometry), name).toBeLessThan(180);
    }
    for (const kind of FLOWER_KINDS) expect(triangles(buildFlowerHead(kind)), kind).toBeLessThan(680);
  });

  it("gives a clump the colour of its own tint", () => {
    const [a, b] = [new THREE.Color(), new THREE.Color()];
    const clump = getScenery().grass[0];
    placeGrass({ ...clump, tint: 0 }, new THREE.Object3D(), a);
    placeGrass({ ...clump, tint: 1 }, new THREE.Object3D(), b);
    expect(a.equals(b)).toBe(false);
  });
});

describe("the paving stones", () => {
  const stones = layPaving();

  it("are each a stone by itself: none is painted with the rows and joints of a wall", () => {
    for (const { size } of stones.slice(0, 20)) expect(strokes(buildPavingStone(), [size, 1, size]).map(({ picture }) => picture)).not.toContain("stone");
  });

  it("lie all along the paths, on dry land and never one on another", () => {
    expect(stones.length).toBeGreaterThan(200);
    for (const stone of stones) {
      expect(pathsDistance(PATHS, stone.x, stone.z)).toBeLessThan(PATH_HALF_WIDTH);
      expect(stone.y).toBeGreaterThan(0.5);
    }
    stones.forEach((a, i) => stones.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.45 * (a.size + b.size))));
  }, 20000);

  it("show their tops on every slope, and are thin enough to walk over", () => {
    const top = box(buildPavingStone()).max.y;
    expect(top).toBeLessThan(0.1);
    const object = new THREE.Object3D();
    for (const stone of stones) {
      object.scale.set(1, 1, 1);
      placePaving(stone, object, new THREE.Color());
      object.updateMatrix();
      for (const [x, z] of [[0.42, 0], [-0.42, 0], [0, 0.42], [0, -0.42]]) {
        const edge = new THREE.Vector3(x, 0.06, z).applyMatrix4(object.matrix);
        expect(edge.y - terrainHeight(edge.x, edge.z)).toBeGreaterThan(-0.03);
      }
    }
  });
});

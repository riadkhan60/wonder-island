import { describe, expect, it } from "vitest";
import { poseAt } from "../track";
import { SNOW_LINE } from "./config";
import { SKY_CLEARANCE, SKY_CORRIDOR, SKY_TRACK } from "./courses";
import { buildClearZones, GEMS, GROVE, STARS } from "./layout";
import { runCover } from "./run";
import { generateScenery, getScenery, PINE_WOOD, TREE_LINE, TREE_SIZE } from "./scenery";
import { LAKE, PATHS } from "./sites";
import { pathDistance, snowCover, terrainHeight, terrainSlopeDegrees } from "./terrain";

type Spot = { x: number; z: number };
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const scenery = getScenery();
const { trees, rocks, flowers, drifts, bamboo } = scenery;
const conifers = trees.filter((t) => t.kind !== "birch");

describe("the mountain's scenery", () => {
  it("grows the same woods every time, and different woods from a different seed", () => {
    expect(generateScenery()).toEqual(scenery);
    expect(generateScenery(7).trees).not.toEqual(trees);
  });

  it("grows plenty of trees, of three kinds", () => {
    expect(trees.length).toBeGreaterThanOrEqual(160);
    expect(trees.length).toBeLessThanOrEqual(175);
    for (const kind of ["fir", "spruce", "birch"] as const) expect(trees.filter((t) => t.kind === kind).length, kind).toBeGreaterThan(25);
  });

  it("grows birches only low down, and puts snow only on the conifers high up or in snowy places", () => {
    for (const tree of trees.filter((t) => t.kind === "birch")) {
      expect(tree.y).toBeLessThan(4.5);
      expect(tree.snowy).toBe(false);
    }
    for (const tree of conifers) {
      expect(tree.snowy).toBe(tree.y > SNOW_LINE - 2.5 || snowCover(tree.x, tree.z, tree.y) > 0.25);
    }
    expect(conifers.filter((t) => t.snowy).length).toBeGreaterThan(5);
  });

  it("keeps every tree below the tree line, on dry ground, off the sled run and the trails, and out of every clearing", () => {
    const zones = buildClearZones();
    for (const tree of trees) {
      const where = `${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`;
      expect(tree.y, where).toBeLessThanOrEqual(TREE_LINE);
      expect(tree.y, where).toBeGreaterThan(0.9);
      expect(runCover(tree.x, tree.z), where).toBe(0);
      expect(pathDistance(tree.x, tree.z), where).toBeGreaterThanOrEqual(3.4);
      expect(apart(tree, LAKE), where).toBeGreaterThan(LAKE.radius + 3);
      for (const zone of zones) expect(apart(tree, zone), `${where} in a clearing`).toBeGreaterThanOrEqual(zone.radius);
    }
  });

  it("keeps every treetop out of the way of Skye's flight, however low and wide a child steers her", () => {
    const loop = Array.from({ length: Math.ceil(SKY_TRACK.length * 2) }, (_, i) => poseAt(SKY_TRACK, i / 2));
    for (const tree of trees) {
      const reach = TREE_SIZE[tree.kind].reach * tree.scale + SKY_CORRIDOR.side + SKY_CLEARANCE.side;
      const treetop = tree.y + TREE_SIZE[tree.kind].height * tree.scale;
      for (const p of loop) {
        if (apart(p, tree) < reach) expect(treetop, `${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`).toBeLessThan(p.y - SKY_CORRIDOR.down - SKY_CLEARANCE.below);
      }
    }
  });

  it("grows a pine wood in the north-west, round the star and the gem whose hints say they are among the pines", () => {
    for (const spot of [STARS.find((s) => s.id === "peaks-star-pines")!, GEMS.find((g) => g.id === "peaks-gem-pines")!]) {
      expect(apart(spot, PINE_WOOD)).toBeLessThan(PINE_WOOD.radius);
      expect(conifers.filter((t) => apart(t, spot) < 6).length).toBeGreaterThanOrEqual(3);
    }
  });

  it("rings Ruby's grove with bamboo, leaving a clearing in the middle and a way in from her trail", () => {
    expect(bamboo.length).toBeGreaterThanOrEqual(14);
    const trailEnd = PATHS[4][PATHS[4].length - 1];
    const door = Math.atan2(trailEnd.x - GROVE.x, trailEnd.z - GROVE.z);
    for (const clump of bamboo) {
      expect(apart(clump, GROVE)).toBeGreaterThan(3.4);
      expect(apart(clump, GROVE)).toBeLessThan(GROVE.radius + 1.1);
      const turn = Math.atan2(clump.x - GROVE.x, clump.z - GROVE.z) - door;
      expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))).toBeGreaterThan(0.5);
    }
    const middle = STARS.find((s) => s.id === "peaks-star-bamboo")!;
    expect(apart(middle, GROVE)).toBeLessThan(0.01);
  });

  it("rests boulders on ground gentle enough for them to stay put, off the sled run and the trails", () => {
    const boulders = rocks.filter((r) => r.solid);
    expect(boulders.length).toBeGreaterThan(25);
    expect(rocks.length - boulders.length).toBeGreaterThan(40);
    for (const rock of boulders) {
      expect(terrainSlopeDegrees(rock.x, rock.z)).toBeLessThanOrEqual(32);
      expect(runCover(rock.x, rock.z)).toBe(0);
      expect(pathDistance(rock.x, rock.z)).toBeGreaterThanOrEqual(2.5);
    }
  });

  it("grows flowers only on green ground, and heaps snow drifts only on the snow, off the sled run", () => {
    expect(flowers.length).toBeGreaterThan(100);
    for (const flower of flowers) expect(snowCover(flower.x, flower.z, terrainHeight(flower.x, flower.z))).toBeLessThanOrEqual(0.1);
    expect(drifts.length).toBeGreaterThan(10);
    for (const drift of drifts) {
      expect(snowCover(drift.x, drift.z)).toBeGreaterThanOrEqual(0.9);
      expect(runCover(drift.x, drift.z)).toBe(0);
    }
  });
});

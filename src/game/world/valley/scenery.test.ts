import { describe, expect, it } from "vitest";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { coversMat } from "../matView";
import { WORLD } from "./config";
import {
  ARCH,
  BOULDERS,
  buildClearZones,
  CHIMES,
  FOUNTAINS,
  GEMS,
  GIANT_EGGS,
  GIANT_FERNS,
  GROVE,
  HOME,
  LAKE_STONES,
  NEST,
  NPCS,
  STARS,
  STEPS,
  TRIKES,
} from "./layout";
import { FLOWER_TINTS, generateScenery, GROVE_TREE_SCALE, TREE_SIZE, TREE_TINTS, type TreeInstance } from "./scenery";
import { LAKE, MOUNTAIN, RIVER, SPAWN, STATIONS } from "./sites";
import { lakeDistance, mountainDistance, pathDistance, riverDistance, terrainHeight } from "./terrain";

const scenery = generateScenery();
const zones = buildClearZones();
const SEEDS = [undefined, 7, 2024] as const;

type Spot = { x: number; z: number };
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const grown = (tree: TreeInstance) => ({
  x: tree.x,
  z: tree.z,
  reach: TREE_SIZE[tree.kind].reach * tree.scale,
  height: TREE_SIZE[tree.kind].height * tree.scale,
});
/** Everything small that lies or grows on the ground. */
const groundCover = (s: ReturnType<typeof generateScenery>) => [...s.ferns, ...s.flowers, ...s.tufts, ...s.reeds, ...s.rocks];

describe("valley scenery", () => {
  it("is deterministic for a seed and different for another seed", () => {
    expect(generateScenery(123)).toEqual(generateScenery(123));
    const a = generateScenery(123).trees.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    const b = generateScenery(456).trees.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    expect(a).not.toEqual(b);
  });

  it("grows palms, cycads and pines in every shade of green, with open meadow in between", () => {
    // About twice the trees of a small island, for an island twice the size.
    expect(scenery.trees.length).toBeGreaterThanOrEqual(150);
    expect(scenery.trees.length).toBeLessThanOrEqual(215);
    expect(new Set(scenery.trees.map((t) => t.kind))).toEqual(new Set(["palm", "cycad", "pine"]));
    expect(new Set(scenery.trees.map((t) => t.tint)).size).toBe(TREE_TINTS);
    // Woods in every quarter of the island, not all in one corner.
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      expect(scenery.trees.filter((t) => t.x * sx > 0 && t.z * sz > 0).length, `quarter ${sx},${sz}`).toBeGreaterThanOrEqual(15);
    }
  });

  it("plants the ring of tall trees around the gem behind Benny, whatever the seed", () => {
    const gem = GEMS.find((g) => g.id === "valley-gem-trees")!;
    for (const seed of SEEDS) {
      const { groveTrees, trees } = generateScenery(seed);
      expect(groveTrees.length, `seed ${seed}`).toBe(GROVE.trees);
      for (const tree of groveTrees) {
        expect(tree.kind).toBe("pine");
        // Taller than any tree that grew by itself.
        expect(tree.scale, `seed ${seed}`).toBeGreaterThanOrEqual(GROVE_TREE_SCALE);
        for (const other of trees) expect(tree.scale * TREE_SIZE.pine.height).toBeGreaterThan(other.scale * TREE_SIZE[other.kind].height);
        expect(Math.abs(apart(tree, GROVE) - GROVE.radius), `seed ${seed}`).toBeLessThan(0.5);
        expect(tree.y).toBeCloseTo(terrainHeight(tree.x, tree.z), 5);
        expect(apart(tree, gem), `seed ${seed}`).toBeGreaterThan(2.6);
      }
      // Trees on every side of the gem, so it really is in the ring.
      expect(groveTrees.some((t) => t.x < gem.x), `seed ${seed}`).toBe(true);
      expect(groveTrees.some((t) => t.x > gem.x), `seed ${seed}`).toBe(true);
      expect(groveTrees.some((t) => t.z < gem.z), `seed ${seed}`).toBe(true);
      expect(groveTrees.some((t) => t.z > gem.z), `seed ${seed}`).toBe(true);
      // A gap wide enough to walk in through, between every two neighbours.
      for (let i = 0; i < groveTrees.length; i++) {
        for (let j = i + 1; j < groveTrees.length; j++) expect(apart(groveTrees[i], groveTrees[j]), `seed ${seed}`).toBeGreaterThan(3);
      }
    }
  });

  it("only plants trees on dry ground, at ground level, back from the river and the lake", () => {
    for (const tree of scenery.trees) {
      expect(terrainHeight(tree.x, tree.z)).toBeGreaterThan(0.9);
      expect(tree.y).toBeCloseTo(terrainHeight(tree.x, tree.z), 5);
      expect(riverDistance(tree.x, tree.z)).toBeGreaterThan(RIVER.halfWidth + RIVER.bank);
      expect(lakeDistance(tree.x, tree.z)).toBeGreaterThan(LAKE.radius + LAKE.bank);
    }
  });

  it("leaves the upper half of Bubble Mountain bare, so it is seen from all over the valley", () => {
    for (const tree of scenery.trees) {
      expect(mountainDistance(tree.x, tree.z), `${tree.x.toFixed(1)},${tree.z.toFixed(1)}`).toBeGreaterThan(MOUNTAIN.radius * 0.6);
    }
    // But its foot is green.
    expect(scenery.trees.filter((t) => mountainDistance(t.x, t.z) < MOUNTAIN.radius + 6).length).toBeGreaterThanOrEqual(8);
  });

  it("keeps trees out of clearings, off the trails and away from every star, gem and friend", () => {
    for (const tree of [...scenery.trees, ...scenery.groveTrees]) {
      for (const zone of zones) {
        if (scenery.groveTrees.includes(tree) && zone.x === GROVE.x && zone.z === GROVE.z) continue;
        expect(apart(tree, zone), `${tree.kind} at ${tree.x.toFixed(1)},${tree.z.toFixed(1)}`).toBeGreaterThanOrEqual(zone.radius);
      }
    }
    // Far enough back that no crown hangs over a trail, where the camera follows Milo.
    for (const tree of scenery.trees) expect(pathDistance(tree.x, tree.z)).toBeGreaterThanOrEqual(3.4);
  });

  it("leaves open ground around everything Milo jumps on, so a child can see the way up", () => {
    for (const seed of SEEDS) {
      const { trees, groveTrees } = generateScenery(seed);
      for (const spot of [...FOUNTAINS, ...STEPS]) {
        for (const tree of [...trees, ...groveTrees]) {
          expect(apart(tree, spot), `seed ${seed}, ${spot.id}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("leaves the camera's first look at Milo open: nothing tall stands behind the landing place", () => {
    // The camera starts behind Milo, up to twelve steps back on an upright phone.
    const back = { x: SPAWN.x - Math.sin(SPAWN.yaw) * 12, z: SPAWN.z - Math.cos(SPAWN.yaw) * 12 };
    const fromView = (x: number, z: number) => {
      const dx = back.x - SPAWN.x;
      const dz = back.z - SPAWN.z;
      const along = Math.min(1, Math.max(0, ((x - SPAWN.x) * dx + (z - SPAWN.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - (SPAWN.x + dx * along), z - (SPAWN.z + dz * along));
    };
    for (const seed of [...SEEDS, 31337]) {
      const { trees, rocks } = generateScenery(seed);
      for (const tree of trees) expect(fromView(tree.x, tree.z), `seed ${seed}`).toBeGreaterThanOrEqual(4);
      for (const rock of rocks.filter((r) => r.solid)) expect(fromView(rock.x, rock.z), `seed ${seed}`).toBeGreaterThanOrEqual(4);
    }
  });

  it("keeps every crown and every tree's shadow off the four play mats, whatever the seed", () => {
    const mats = NPCS.flatMap((friend) => (friend.stage ? [friend.stage] : []));
    expect(mats.length).toBe(4);
    for (const seed of [...SEEDS, 31337]) {
      const { trees, groveTrees } = generateScenery(seed);
      for (const mat of mats) {
        for (const tree of [...trees, ...groveTrees]) {
          expect(coversMat(mat, grown(tree)), `seed ${seed}: the ${tree.kind} at ${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`).toBe(false);
        }
      }
    }
  });

  it("leaves room to walk between any two trees", () => {
    const trees = [...scenery.trees, ...scenery.groveTrees];
    for (let i = 0; i < trees.length; i++) {
      for (let j = i + 1; j < trees.length; j++) expect(apart(trees[i], trees[j])).toBeGreaterThanOrEqual(2.8);
    }
  });

  it("covers the ground with little ferns, flowers of every colour and tufts of grass", () => {
    expect(scenery.ferns.length).toBeGreaterThanOrEqual(150);
    expect(scenery.ferns.length).toBeLessThanOrEqual(230);
    expect(scenery.flowers.length).toBeGreaterThanOrEqual(110);
    expect(scenery.flowers.length).toBeLessThanOrEqual(180);
    expect(scenery.tufts.length).toBeGreaterThanOrEqual(130);
    expect(scenery.tufts.length).toBeLessThanOrEqual(200);
    expect(new Set(scenery.flowers.map((f) => f.tint)).size).toBe(FLOWER_TINTS);
    for (const item of [...scenery.ferns, ...scenery.flowers, ...scenery.tufts]) {
      expect(terrainHeight(item.x, item.z)).toBeGreaterThan(0.9);
      expect(item.y).toBeCloseTo(terrainHeight(item.x, item.z), 5);
      expect(pathDistance(item.x, item.z)).toBeGreaterThanOrEqual(1.2);
    }
    // Ferns like the shade: most of them grow near a tree.
    const shaded = scenery.ferns.filter((fern) => scenery.trees.some((tree) => apart(tree, fern) < 4.5));
    expect(shaded.length / scenery.ferns.length).toBeGreaterThan(0.6);
  });

  it("stands reeds at the water's edge, along the river and around the lake", () => {
    expect(scenery.reeds.length).toBeGreaterThanOrEqual(45);
    expect(scenery.reeds.length).toBeLessThanOrEqual(80);
    for (const reed of scenery.reeds) {
      const height = terrainHeight(reed.x, reed.z);
      // Feet wet or nearly wet, never out in the deep.
      expect(height).toBeGreaterThan(-0.3);
      expect(height).toBeLessThan(0.7);
      expect(reed.y).toBeCloseTo(height, 5);
      const byRiver = riverDistance(reed.x, reed.z) < RIVER.halfWidth + RIVER.bank;
      const byLake = lakeDistance(reed.x, reed.z) < LAKE.radius + LAKE.bank;
      expect(byRiver || byLake).toBe(true);
    }
    expect(scenery.reeds.filter((r) => lakeDistance(r.x, r.z) < LAKE.radius + LAKE.bank).length).toBeGreaterThanOrEqual(12);
    expect(scenery.reeds.filter((r) => lakeDistance(r.x, r.z) > LAKE.radius + LAKE.bank + 3).length).toBeGreaterThanOrEqual(20);
  });

  it("keeps the reeds off the bridges' ends and away from the stepping stones", () => {
    for (const seed of SEEDS) {
      for (const reed of generateScenery(seed).reeds) {
        expect(pathDistance(reed.x, reed.z), `seed ${seed}`).toBeGreaterThanOrEqual(3);
        for (const stone of LAKE_STONES) expect(apart(reed, stone), `seed ${seed}`).toBeGreaterThanOrEqual(stone.radius + 1.5);
      }
    }
  });

  it("floats lily pads on the lake, a few of them in flower, none under a stepping stone or the star", () => {
    const star = STARS.find((s) => s.id === "valley-star-lake")!;
    for (const seed of SEEDS) {
      const { lilyPads } = generateScenery(seed);
      expect(lilyPads.length, `seed ${seed}`).toBeGreaterThanOrEqual(12);
      expect(lilyPads.length, `seed ${seed}`).toBeLessThanOrEqual(20);
      expect(lilyPads.some((pad) => pad.flower), `seed ${seed}`).toBe(true);
      expect(lilyPads.some((pad) => !pad.flower), `seed ${seed}`).toBe(true);
      for (const pad of lilyPads) {
        expect(terrainHeight(pad.x, pad.z), `seed ${seed}`).toBeLessThan(-0.15);
        expect(lakeDistance(pad.x, pad.z), `seed ${seed}`).toBeLessThan(LAKE.radius);
        for (const stone of LAKE_STONES) expect(apart(pad, stone), `seed ${seed}`).toBeGreaterThanOrEqual(stone.radius + 0.9);
        expect(apart(pad, star), `seed ${seed}`).toBeGreaterThanOrEqual(1.6);
      }
      for (let i = 0; i < lilyPads.length; i++) {
        for (let j = i + 1; j < lilyPads.length; j++) expect(apart(lilyPads[i], lilyPads[j]), `seed ${seed}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("plants little gardens beside the trails: ferns, flowers of one colour, a tuft and a stone close together", () => {
    for (const seed of SEEDS) {
      const { ferns, flowers, tufts, rocks } = generateScenery(seed);
      const close = <T extends { x: number; z: number }>(things: readonly T[], at: { x: number; z: number }) => things.filter((thing) => apart(thing, at) < 2.4);
      const gardens = rocks.filter((rock) => rock.scale === 0.38 && close(ferns, rock).length >= 3 && close(flowers, rock).length >= 3 && close(tufts, rock).length >= 1);
      expect(gardens.length, `seed ${seed}`).toBeGreaterThanOrEqual(6);
      for (const garden of gardens) expect(pathDistance(garden.x, garden.z), `seed ${seed}`).toBeLessThan(6);
    }
  });

  it("draws every one of those gardens whole on Low and Medium too, where a phone starts", () => {
    for (const { tier, decorDensity } of Object.values(QUALITY_PRESETS)) {
      const drawn = <T,>(things: readonly T[]) => things.slice(0, Math.round(things.length * decorDensity));
      const pebbles = scenery.rocks.filter((rock) => !rock.solid);
      const middles = pebbles.filter((rock) => rock.scale === 0.38);
      expect(middles.length).toBeGreaterThanOrEqual(8);
      for (const stone of middles) {
        const near = (things: readonly { x: number; z: number }[]) => drawn(things).filter((thing) => apart(thing, stone) < 2.4).length;
        const what = `${tier}: the garden at ${stone.x.toFixed(1)}, ${stone.z.toFixed(1)}`;
        expect(drawn(pebbles), what).toContain(stone);
        expect(near(scenery.ferns), what).toBeGreaterThanOrEqual(3);
        expect(near(scenery.flowers), what).toBeGreaterThanOrEqual(3);
        expect(near(scenery.tufts), what).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("keeps the play mats and the singing stones free of plants and rocks", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      for (const id of ["stella", "rory", "benny", "annie"] as const) {
        const station = STATIONS[id];
        for (const item of groundCover(s)) expect(apart(item, station), `seed ${seed}, ${id}`).toBeGreaterThanOrEqual(station.inner);
      }
      for (const chime of CHIMES) {
        for (const item of groundCover(s)) expect(apart(item, chime), `seed ${seed}, ${chime.id}`).toBeGreaterThanOrEqual(chime.radius + 0.4);
      }
    }
  });

  it("grows nothing inside the things that stand on the ground", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      for (const item of groundCover(s)) {
        expect(apart(item, HOME), `seed ${seed}: the egg house`).toBeGreaterThanOrEqual(HOME.radius + 0.3);
        expect(apart(item, NEST), `seed ${seed}: the nest`).toBeGreaterThanOrEqual(NEST.radius + 0.3);
        expect(apart(item, ARCH), `seed ${seed}: the arch`).toBeGreaterThanOrEqual(ARCH.span / 2 + ARCH.legRadius + 0.3);
        for (const thing of [...GIANT_EGGS, ...BOULDERS, ...STEPS]) {
          expect(apart(item, thing), `seed ${seed}: ${thing.id}`).toBeGreaterThanOrEqual(thing.radius + 0.3);
        }
        for (const fountain of FOUNTAINS) expect(apart(item, fountain), `seed ${seed}: ${fountain.id}`).toBeGreaterThanOrEqual(fountain.capRadius + 0.5);
        for (const fern of GIANT_FERNS) expect(apart(item, fern), `seed ${seed}: ${fern.id}`).toBeGreaterThanOrEqual(0.8);
        for (const little of TRIKES) expect(apart(item, little), `seed ${seed}: ${little.id}`).toBeGreaterThanOrEqual(1.2);
        for (const tree of s.groveTrees) expect(apart(item, tree), `seed ${seed}: a tall tree`).toBeGreaterThanOrEqual(0.7);
      }
    }
  });

  it("never blocks a trail or a clearing with a boulder", () => {
    const boulders = scenery.rocks.filter((r) => r.solid);
    expect(boulders.length).toBeGreaterThanOrEqual(16);
    expect(boulders.length).toBeLessThanOrEqual(30);
    expect(scenery.rocks.filter((r) => !r.solid).length).toBeGreaterThanOrEqual(50);
    for (const rock of boulders) {
      for (const zone of zones) expect(apart(rock, zone)).toBeGreaterThanOrEqual(zone.radius);
      expect(pathDistance(rock.x, rock.z)).toBeGreaterThanOrEqual(2.2);
      expect(terrainHeight(rock.x, rock.z)).toBeGreaterThan(0.9);
      // Room to walk round it, and between it and a tree.
      for (const tree of [...scenery.trees, ...scenery.groveTrees]) expect(apart(rock, tree)).toBeGreaterThanOrEqual(2.2);
    }
    // Some of them lie on the mountain, which would look empty without them.
    expect(boulders.filter((r) => mountainDistance(r.x, r.z) < MOUNTAIN.radius).length).toBeGreaterThanOrEqual(4);
  });

  it("keeps everything that stands on the ground on the island", () => {
    const standing = [...scenery.trees, ...scenery.groveTrees, ...groundCover(scenery)];
    for (const item of standing) expect(terrainHeight(item.x, item.z)).toBeGreaterThan(WORLD.deepWaterLimit);
  });
});

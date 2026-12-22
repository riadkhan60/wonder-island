import { describe, expect, it } from "vitest";
import { coversMat } from "../matView";
import { WORLD } from "./config";
import {
  buildClearZones,
  CHIMES,
  EAST_STUMPS,
  FALLS,
  FLOWERS,
  GIANT_LEAVES,
  HOME,
  HUT_STUMPS,
  KAPOK,
  MOSSY_BOULDERS,
  NPCS,
  PALM_RING,
  POOL_STONES,
  PUPS,
  SKY_POOL_WATER,
  STARS,
  STEPS,
  WARM_POOL,
} from "./layout";
import {
  BUSH_SIZE,
  BUSH_TINTS,
  FLOWER_TINTS,
  generateScenery,
  PALM_COAST,
  RING_PALM_SCALE,
  TREE_SIZE,
  TREE_TINTS,
  type JungleTreeInstance,
} from "./scenery";
import { PLATEAU, POOL, RIVER, SPAWN, STATIONS } from "./sites";
import { coastRadius, pathDistance, plateauDistance, poolDistance, poolReach, riverDistance, terrainHeight } from "./terrain";

const scenery = generateScenery();
const zones = buildClearZones();
const SEEDS = [undefined, 7, 2024] as const;

const RIVER_REACH = RIVER.halfWidth + RIVER.bank;

type Spot = { x: number; z: number };
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const grown = (tree: JungleTreeInstance) => ({
  x: tree.x,
  z: tree.z,
  reach: TREE_SIZE[tree.kind].reach * tree.scale,
  height: TREE_SIZE[tree.kind].height * tree.scale,
});
/** How far a point is outside the dry bank of the plunge pool (negative inside it). */
const fromPool = (x: number, z: number) => poolDistance(x, z) - poolReach(x, z);
/** How far a point is from the bank of the river or the plunge pool. */
const fromWater = (x: number, z: number) => Math.min(riverDistance(x, z) - RIVER_REACH, fromPool(x, z));
/** 0 in the middle of the island, 1 where the land ends. */
const towardsCoast = (x: number, z: number) => Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
/** Everything small that lies or grows on the ground. */
const groundCover = (s: ReturnType<typeof generateScenery>) => [...s.ferns, ...s.flowers, ...s.reeds, ...s.rocks];

/** Samples the dry land of the island every two steps. */
function dryLand(): Spot[] {
  const land: Spot[] = [];
  for (let x = -90; x <= 90; x += 2) {
    for (let z = -95; z <= 90; z += 2) if (terrainHeight(x, z) >= 1) land.push({ x, z });
  }
  return land;
}

describe("jungle scenery", () => {
  it("is deterministic for a seed and different for another seed", () => {
    expect(generateScenery(123)).toEqual(generateScenery(123));
    const a = generateScenery(123).trees.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    const b = generateScenery(456).trees.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    expect(a).not.toEqual(b);
  });

  it("grows big jungle trees most of all, with banana plants and palms, in every shade of green", () => {
    expect(scenery.trees.length).toBeGreaterThanOrEqual(160);
    expect(scenery.trees.length).toBeLessThanOrEqual(176);
    expect(new Set(scenery.trees.map((t) => t.kind))).toEqual(new Set(["canopy", "banana", "palm"]));
    const canopy = scenery.trees.filter((t) => t.kind === "canopy").length;
    expect(canopy / scenery.trees.length).toBeGreaterThan(0.5);
    expect(new Set(scenery.trees.map((t) => t.tint)).size).toBe(TREE_TINTS);
    // Trees in every quarter of the island, not all in one corner.
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      expect(scenery.trees.filter((t) => t.x * sx > 0 && t.z * sz > 0).length, `quarter ${sx},${sz}`).toBeGreaterThanOrEqual(25);
    }
  });

  it("grows thick: most of the land is in the shade of a tree, with a few sunny glades between", () => {
    const land = dryLand();
    for (const seed of SEEDS) {
      const { trees, ringPalms } = generateScenery(seed);
      const all = [...trees, ...ringPalms, KAPOK];
      const nearest = land.map((p) => Math.min(...all.map((t) => apart(t, p))));
      const shaded = nearest.filter((d) => d < 6).length / land.length;
      const open = nearest.filter((d) => d >= 8).length / land.length;
      expect(shaded, `seed ${seed}`).toBeGreaterThan(0.55);
      expect(open, `seed ${seed}`).toBeGreaterThan(0.08);
      expect(open, `seed ${seed}`).toBeLessThan(0.3);
    }
  });

  it("grows palms only by the water and along the beach, and banana plants only inland", () => {
    for (const seed of SEEDS) {
      for (const tree of generateScenery(seed).trees) {
        const where = `seed ${seed}: the ${tree.kind} at ${tree.x.toFixed(1)},${tree.z.toFixed(1)}`;
        const byWater = fromWater(tree.x, tree.z) < 5.5 + 1e-6;
        const byBeach = towardsCoast(tree.x, tree.z) > PALM_COAST - 1e-6;
        if (tree.kind === "palm") expect(byWater || byBeach, where).toBe(true);
        if (tree.kind === "banana") expect(byWater || byBeach, where).toBe(false);
      }
    }
    // Palms line the river and the plunge pool.
    expect(scenery.trees.filter((t) => t.kind === "palm" && fromWater(t.x, t.z) < 5.5).length).toBeGreaterThanOrEqual(8);
  });

  it("plants the ring of tall palms around the star west of the waterfall, whatever the seed", () => {
    const star = STARS.find((s) => s.id === "jungle-star-palms")!;
    for (const seed of SEEDS) {
      const { ringPalms, trees } = generateScenery(seed);
      expect(ringPalms.length, `seed ${seed}`).toBe(PALM_RING.trees);
      for (const tree of ringPalms) {
        expect(tree.kind).toBe("palm");
        expect(tree.scale, `seed ${seed}`).toBeGreaterThanOrEqual(RING_PALM_SCALE);
        // Taller than any palm that grew by itself.
        for (const other of trees.filter((t) => t.kind === "palm")) expect(tree.scale).toBeGreaterThan(other.scale);
        expect(Math.abs(apart(tree, PALM_RING) - PALM_RING.radius), `seed ${seed}`).toBeLessThan(0.5);
        expect(tree.y).toBeCloseTo(terrainHeight(tree.x, tree.z), 5);
        expect(apart(tree, star), `seed ${seed}`).toBeGreaterThan(2.6);
      }
      // Palms on every side of the star, so it really is in the ring.
      expect(ringPalms.some((t) => t.x < star.x), `seed ${seed}`).toBe(true);
      expect(ringPalms.some((t) => t.x > star.x), `seed ${seed}`).toBe(true);
      expect(ringPalms.some((t) => t.z < star.z), `seed ${seed}`).toBe(true);
      expect(ringPalms.some((t) => t.z > star.z), `seed ${seed}`).toBe(true);
      // A gap wide enough to walk in through, between every two neighbours.
      for (let i = 0; i < ringPalms.length; i++) {
        for (let j = i + 1; j < ringPalms.length; j++) expect(apart(ringPalms[i], ringPalms[j]), `seed ${seed}`).toBeGreaterThan(3);
      }
    }
  });

  it("only plants trees on dry ground, at ground level, back from the river and the plunge pool", () => {
    for (const tree of scenery.trees) {
      expect(terrainHeight(tree.x, tree.z)).toBeGreaterThan(0.9);
      expect(tree.y).toBeCloseTo(terrainHeight(tree.x, tree.z), 5);
      expect(riverDistance(tree.x, tree.z)).toBeGreaterThan(RIVER_REACH);
      expect(fromPool(tree.x, tree.z)).toBeGreaterThan(0);
    }
  });

  it("keeps trees and bushes out of clearings, off the trails and away from every star, gem, friend and birdhouse", () => {
    for (const thing of [...scenery.trees, ...scenery.bushes]) {
      for (const zone of zones) {
        expect(apart(thing, zone), `${thing.x.toFixed(1)},${thing.z.toFixed(1)}`).toBeGreaterThanOrEqual(zone.radius);
      }
    }
    // Only the ring's own clearing has trees in it.
    for (const tree of scenery.ringPalms) {
      for (const zone of zones) {
        if (zone.x === PALM_RING.x && zone.z === PALM_RING.z) continue;
        expect(apart(tree, zone)).toBeGreaterThanOrEqual(zone.radius);
      }
    }
    // Far enough back that no crown hangs over a trail, where the camera follows Milo.
    for (const tree of scenery.trees) expect(pathDistance(tree.x, tree.z)).toBeGreaterThanOrEqual(3.4);
    for (const bush of scenery.bushes) expect(pathDistance(bush.x, bush.z)).toBeGreaterThanOrEqual(2.4);
  });

  it("leaves the cliff under the waterfall bare, so the water is seen from all round", () => {
    for (const seed of SEEDS) {
      const { trees, bushes, rocks } = generateScenery(seed);
      for (const thing of [...trees, ...bushes, ...rocks.filter((r) => r.solid)]) {
        const underFalls = Math.abs(thing.x - FALLS.x) < FALLS.width / 2 + 2 && thing.z > FALLS.z - 1 && thing.z < FALLS.landZ;
        expect(underFalls, `seed ${seed}: ${thing.x.toFixed(1)},${thing.z.toFixed(1)}`).toBe(false);
      }
    }
  });

  it("leaves open ground around everything Milo jumps on, so a child can see the way up", () => {
    for (const seed of SEEDS) {
      const { trees, ringPalms, bushes } = generateScenery(seed);
      for (const spot of [...FLOWERS, ...HUT_STUMPS, ...EAST_STUMPS]) {
        for (const thing of [...trees, ...ringPalms, ...bushes]) {
          expect(apart(thing, spot), `seed ${seed}, ${spot.id}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("gives the great kapok room to spread its branches", () => {
    for (const seed of SEEDS) {
      const { trees, bushes } = generateScenery(seed);
      for (const tree of trees) expect(apart(tree, KAPOK), `seed ${seed}`).toBeGreaterThanOrEqual(KAPOK.reach + 3);
      for (const bush of bushes) expect(apart(bush, KAPOK), `seed ${seed}`).toBeGreaterThanOrEqual(KAPOK.reach + 1.5);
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
      const { trees, bushes, rocks } = generateScenery(seed);
      for (const thing of [...trees, ...bushes, ...rocks.filter((r) => r.solid)]) {
        expect(fromView(thing.x, thing.z), `seed ${seed}`).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it("keeps every crown, every bush and every shadow off the four play mats, whatever the seed", () => {
    const mats = NPCS.flatMap((friend) => (friend.stage ? [friend.stage] : []));
    expect(mats.length).toBe(4);
    for (const seed of [...SEEDS, 31337]) {
      const { trees, ringPalms, bushes } = generateScenery(seed);
      for (const mat of mats) {
        for (const tree of [...trees, ...ringPalms]) {
          expect(coversMat(mat, grown(tree)), `seed ${seed}: the ${tree.kind} at ${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`).toBe(false);
        }
        for (const bush of bushes) {
          const size = { x: bush.x, z: bush.z, reach: BUSH_SIZE.reach * bush.scale, height: BUSH_SIZE.height * bush.scale };
          expect(coversMat(mat, size), `seed ${seed}: the bush at ${bush.x.toFixed(1)}, ${bush.z.toFixed(1)}`).toBe(false);
        }
      }
    }
  });

  it("leaves room to walk between any two trees, and round every bush", () => {
    const trees = [...scenery.trees, ...scenery.ringPalms];
    for (let i = 0; i < trees.length; i++) {
      for (let j = i + 1; j < trees.length; j++) expect(apart(trees[i], trees[j])).toBeGreaterThanOrEqual(2.8);
    }
    for (let i = 0; i < scenery.bushes.length; i++) {
      for (let j = i + 1; j < scenery.bushes.length; j++) expect(apart(scenery.bushes[i], scenery.bushes[j])).toBeGreaterThanOrEqual(2.8);
      for (const tree of trees) expect(apart(scenery.bushes[i], tree)).toBeGreaterThanOrEqual(2.2);
    }
  });

  it("grows leafy bushes under the trees", () => {
    expect(scenery.bushes.length).toBeGreaterThanOrEqual(70);
    expect(scenery.bushes.length).toBeLessThanOrEqual(84);
    expect(new Set(scenery.bushes.map((b) => b.tint)).size).toBe(BUSH_TINTS);
    for (const bush of scenery.bushes) {
      expect(terrainHeight(bush.x, bush.z)).toBeGreaterThan(0.9);
      expect(bush.y).toBeCloseTo(terrainHeight(bush.x, bush.z), 5);
      expect(riverDistance(bush.x, bush.z)).toBeGreaterThanOrEqual(RIVER_REACH);
      expect(fromPool(bush.x, bush.z)).toBeGreaterThanOrEqual(0);
    }
    const trees = [...scenery.trees, ...scenery.ringPalms, KAPOK];
    const shaded = scenery.bushes.filter((bush) => trees.some((tree) => apart(tree, bush) < 6.5));
    expect(shaded.length / scenery.bushes.length).toBeGreaterThan(0.75);
  });

  it("carpets the jungle floor with ferns, even up the plateau's gentle sides", () => {
    expect(scenery.ferns.length).toBeGreaterThanOrEqual(280);
    expect(scenery.ferns.length).toBeLessThanOrEqual(330);
    for (const fern of scenery.ferns) {
      expect(terrainHeight(fern.x, fern.z)).toBeGreaterThan(1);
      expect(fern.y).toBeCloseTo(terrainHeight(fern.x, fern.z), 5);
      expect(pathDistance(fern.x, fern.z)).toBeGreaterThanOrEqual(1.5);
    }
    const onSlopes = scenery.ferns.filter((f) => {
      const d = plateauDistance(f.x, f.z);
      return d > PLATEAU.topRadius && d < PLATEAU.topRadius + PLATEAU.run;
    });
    expect(onSlopes.length).toBeGreaterThanOrEqual(15);
  });

  it("dots flowers of every colour about, more of them near the water than anywhere else", () => {
    expect(scenery.flowers.length).toBeGreaterThanOrEqual(80);
    expect(scenery.flowers.length).toBeLessThanOrEqual(100);
    expect(new Set(scenery.flowers.map((f) => f.tint)).size).toBe(FLOWER_TINTS);
    for (const flower of scenery.flowers) {
      expect(terrainHeight(flower.x, flower.z)).toBeGreaterThan(0.9);
      expect(flower.y).toBeCloseTo(terrainHeight(flower.x, flower.z), 5);
      expect(pathDistance(flower.x, flower.z)).toBeGreaterThanOrEqual(1.2);
    }
    // The share of flowers near the water is well over the share of land that is.
    const land = dryLand();
    const wetLand = land.filter((p) => fromWater(p.x, p.z) < 8).length / land.length;
    const wetFlowers = scenery.flowers.filter((f) => fromWater(f.x, f.z) < 8).length / scenery.flowers.length;
    expect(wetFlowers).toBeGreaterThan(wetLand * 1.5);
  });

  it("stands reeds at the water's edge, along the river and around the plunge pool", () => {
    expect(scenery.reeds.length).toBeGreaterThanOrEqual(50);
    expect(scenery.reeds.length).toBeLessThanOrEqual(62);
    for (const reed of scenery.reeds) {
      const height = terrainHeight(reed.x, reed.z);
      // Feet wet or nearly wet, never out in the deep.
      expect(height).toBeGreaterThan(-0.3);
      expect(height).toBeLessThan(0.7);
      expect(reed.y).toBeCloseTo(height, 5);
      const byRiver = riverDistance(reed.x, reed.z) < RIVER_REACH;
      const byPool = fromPool(reed.x, reed.z) < 0;
      expect(byRiver || byPool).toBe(true);
    }
    expect(scenery.reeds.filter((r) => fromPool(r.x, r.z) < 0).length).toBeGreaterThanOrEqual(12);
    expect(scenery.reeds.filter((r) => poolDistance(r.x, r.z) > POOL.radius + POOL.bank + 3).length).toBeGreaterThanOrEqual(20);
  });

  it("keeps the reeds off the trails, away from the stepping stones and out of the waterfall's splash", () => {
    for (const seed of SEEDS) {
      for (const reed of generateScenery(seed).reeds) {
        expect(pathDistance(reed.x, reed.z), `seed ${seed}`).toBeGreaterThanOrEqual(3);
        for (const stone of POOL_STONES) expect(apart(reed, stone), `seed ${seed}`).toBeGreaterThanOrEqual(stone.radius + 1.5);
        expect(apart(reed, { x: FALLS.x, z: FALLS.landZ }), `seed ${seed}`).toBeGreaterThanOrEqual(FALLS.width / 2);
      }
    }
  });

  it("floats water lilies on the plunge pool, a few of them in flower, none under a stone, the star or the falling water", () => {
    const star = STARS.find((s) => s.id === "jungle-star-pool")!;
    for (const seed of SEEDS) {
      const { lilies } = generateScenery(seed);
      expect(lilies.length, `seed ${seed}`).toBeGreaterThanOrEqual(8);
      expect(lilies.length, `seed ${seed}`).toBeLessThanOrEqual(12);
      expect(lilies.some((lily) => lily.flower), `seed ${seed}`).toBe(true);
      expect(lilies.some((lily) => !lily.flower), `seed ${seed}`).toBe(true);
      for (const lily of lilies) {
        expect(terrainHeight(lily.x, lily.z), `seed ${seed}`).toBeLessThan(-0.15);
        expect(poolDistance(lily.x, lily.z), `seed ${seed}`).toBeLessThan(POOL.radius);
        for (const stone of POOL_STONES) expect(apart(lily, stone), `seed ${seed}`).toBeGreaterThanOrEqual(stone.radius + 0.9);
        expect(apart(lily, star), `seed ${seed}`).toBeGreaterThanOrEqual(1.6);
        const underFalls = Math.abs(lily.x - FALLS.x) < FALLS.width / 2 && Math.abs(lily.z - FALLS.landZ) < 2;
        expect(underFalls, `seed ${seed}`).toBe(false);
      }
      for (let i = 0; i < lilies.length; i++) {
        for (let j = i + 1; j < lilies.length; j++) expect(apart(lilies[i], lilies[j]), `seed ${seed}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("keeps the play mats and the singing logs free of plants and rocks", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      const everything = [...groundCover(s), ...s.bushes];
      for (const id of ["cleo", "toby", "fern", "sasha", "chimes"] as const) {
        const station = STATIONS[id];
        for (const item of everything) expect(apart(item, station), `seed ${seed}, ${id}`).toBeGreaterThanOrEqual(station.inner);
      }
      for (const log of CHIMES) {
        for (const item of everything) expect(apart(item, log), `seed ${seed}, ${log.id}`).toBeGreaterThanOrEqual(log.radius + 0.4);
      }
    }
  });

  it("grows nothing inside the things that stand on the ground", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      for (const item of groundCover(s)) {
        expect(apart(item, HOME), `seed ${seed}: the hut`).toBeGreaterThanOrEqual(HOME.radius + 0.3);
        expect(apart(item, WARM_POOL), `seed ${seed}: the warm pool`).toBeGreaterThanOrEqual(WARM_POOL.radius + 0.3);
        expect(apart(item, KAPOK), `seed ${seed}: the kapok`).toBeGreaterThanOrEqual(KAPOK.trunkRadius + 0.3);
        expect(apart(item, SKY_POOL_WATER), `seed ${seed}: the sky pool`).toBeGreaterThanOrEqual(SKY_POOL_WATER.radius + 0.3);
        for (const thing of [...MOSSY_BOULDERS, ...STEPS]) {
          expect(apart(item, thing), `seed ${seed}: ${thing.id}`).toBeGreaterThanOrEqual(thing.radius + 0.3);
        }
        for (const f of FLOWERS) expect(apart(item, f), `seed ${seed}: ${f.id}`).toBeGreaterThanOrEqual(f.capRadius + 0.5);
        for (const clump of GIANT_LEAVES) expect(apart(item, clump), `seed ${seed}: ${clump.id}`).toBeGreaterThanOrEqual(0.8);
        for (const little of PUPS) expect(apart(item, little), `seed ${seed}: ${little.id}`).toBeGreaterThanOrEqual(1.2);
        for (const tree of s.ringPalms) expect(apart(item, tree), `seed ${seed}: a ring palm`).toBeGreaterThanOrEqual(0.7);
      }
      // A bush is wider, so it stands back by its own reach.
      for (const bush of s.bushes) {
        const reach = BUSH_SIZE.reach * bush.scale + 0.3;
        expect(apart(bush, HOME), `seed ${seed}: the hut`).toBeGreaterThanOrEqual(HOME.radius + reach);
        expect(apart(bush, WARM_POOL), `seed ${seed}: the warm pool`).toBeGreaterThanOrEqual(WARM_POOL.radius + reach);
        for (const thing of [...MOSSY_BOULDERS, ...STEPS]) {
          expect(apart(bush, thing), `seed ${seed}: ${thing.id}`).toBeGreaterThanOrEqual(thing.radius + reach);
        }
        for (const f of FLOWERS) expect(apart(bush, f), `seed ${seed}: ${f.id}`).toBeGreaterThanOrEqual(f.capRadius + reach);
        for (const little of PUPS) expect(apart(bush, little), `seed ${seed}: ${little.id}`).toBeGreaterThanOrEqual(reach + 0.5);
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
      // Room to walk round it, and between it and a tree or a bush.
      for (const plant of [...scenery.trees, ...scenery.ringPalms, ...scenery.bushes]) expect(apart(rock, plant)).toBeGreaterThanOrEqual(2.2);
    }
    // Some of them broke off the plateau's rim long ago and lie on its sides.
    const fallen = boulders.filter((r) => {
      const d = plateauDistance(r.x, r.z);
      return d > PLATEAU.topRadius && d < PLATEAU.topRadius + PLATEAU.run;
    });
    expect(fallen.length).toBeGreaterThanOrEqual(4);
  });

  it("keeps everything that stands on the ground on the island", () => {
    const standing = [...scenery.trees, ...scenery.ringPalms, ...scenery.bushes, ...groundCover(scenery)];
    for (const item of standing) expect(terrainHeight(item.x, item.z)).toBeGreaterThan(WORLD.deepWaterLimit);
    for (const lily of scenery.lilies) expect(terrainHeight(lily.x, lily.z)).toBeGreaterThan(WORLD.deepWaterLimit);
  });
});

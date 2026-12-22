import { describe, expect, it } from "vitest";
import { coversMat } from "../matView";
import { WORLD } from "./config";
import {
  BAOBAB,
  buildClearZones,
  CALVES,
  CHIMES,
  DRINKING_POOLS,
  DRUMS,
  EAST_ROCKS,
  GROVE,
  HOLE_STONES,
  HOME,
  MUD_POOL,
  NPCS,
  SOUTH_ROCKS,
  STARS,
  STEPS,
  TALL_GRASS,
  TERMITE_TOWERS,
} from "./layout";
import {
  BUSH_SIZE,
  BUSH_TINTS,
  FLOWER_TINTS,
  generateScenery,
  GROVE_TREE_SCALE,
  PALM_COAST,
  TREE_SIZE,
  TREE_TINTS,
  type SavannaTreeInstance,
} from "./scenery";
import { LAKE, RIVER, SPAWN, STATIONS, TABLE_ROCK } from "./sites";
import { coastRadius, lakeDistance, pathDistance, riverDistance, rockDistance, terrainHeight } from "./terrain";

const scenery = generateScenery();
const zones = buildClearZones();
const SEEDS = [undefined, 7, 2024] as const;

const RIVER_REACH = RIVER.halfWidth + RIVER.bank;
const LAKE_REACH = LAKE.radius + LAKE.bank;
/** Nothing grows on Table Rock above its ledge. */
const TREE_LINE = TABLE_ROCK.ledge.radius + TABLE_ROCK.ledge.width;

type Spot = { x: number; z: number };
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const grown = (tree: SavannaTreeInstance) => ({
  x: tree.x,
  z: tree.z,
  reach: TREE_SIZE[tree.kind].reach * tree.scale,
  height: TREE_SIZE[tree.kind].height * tree.scale,
});
/** How far a point is from the bank of the river or the watering hole. */
const fromWater = (x: number, z: number) => Math.min(riverDistance(x, z) - RIVER_REACH, lakeDistance(x, z) - LAKE_REACH);
/** 0 in the middle of the island, 1 where the land ends. */
const towardsCoast = (x: number, z: number) => Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
/** Everything small that lies or grows on the ground. */
const groundCover = (s: ReturnType<typeof generateScenery>) => [...s.tufts, ...s.flowers, ...s.reeds, ...s.rocks];

describe("savanna scenery", () => {
  it("is deterministic for a seed and different for another seed", () => {
    expect(generateScenery(123)).toEqual(generateScenery(123));
    const a = generateScenery(123).trees.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    const b = generateScenery(456).trees.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    expect(a).not.toEqual(b);
  });

  it("grows acacias most of all, with little baobabs and palms, in every shade of green", () => {
    expect(scenery.trees.length).toBeGreaterThanOrEqual(110);
    expect(scenery.trees.length).toBeLessThanOrEqual(128);
    expect(new Set(scenery.trees.map((t) => t.kind))).toEqual(new Set(["acacia", "baobab", "palm"]));
    const acacias = scenery.trees.filter((t) => t.kind === "acacia").length;
    expect(acacias / scenery.trees.length).toBeGreaterThan(0.5);
    expect(new Set(scenery.trees.map((t) => t.tint)).size).toBe(TREE_TINTS);
    // Trees in every quarter of the island, not all in one corner.
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      expect(scenery.trees.filter((t) => t.x * sx > 0 && t.z * sz > 0).length, `quarter ${sx},${sz}`).toBeGreaterThanOrEqual(15);
    }
  });

  it("leaves wide stretches of open grassland between the trees", () => {
    for (const seed of SEEDS) {
      const { trees, groveTrees } = generateScenery(seed);
      let dry = 0;
      let open = 0;
      for (let x = -80; x <= 80; x += 2) {
        for (let z = -80; z <= 80; z += 2) {
          if (terrainHeight(x, z) < 1) continue;
          dry++;
          if (![...trees, ...groveTrees].some((tree) => apart(tree, { x, z }) < 8)) open++;
        }
      }
      expect(open / dry, `seed ${seed}`).toBeGreaterThan(0.12);
    }
  });

  it("grows palms only by the water and along the beach, and little baobabs only inland", () => {
    for (const seed of SEEDS) {
      for (const tree of generateScenery(seed).trees) {
        const where = `seed ${seed}: the ${tree.kind} at ${tree.x.toFixed(1)},${tree.z.toFixed(1)}`;
        const byWater = fromWater(tree.x, tree.z) < 5.5 + 1e-6;
        const byBeach = towardsCoast(tree.x, tree.z) > PALM_COAST - 1e-6;
        if (tree.kind === "palm") expect(byWater || byBeach, where).toBe(true);
        if (tree.kind === "baobab") expect(byWater || byBeach, where).toBe(false);
      }
    }
    // Palms line the river and the watering hole.
    expect(scenery.trees.filter((t) => t.kind === "palm" && fromWater(t.x, t.z) < 5.5).length).toBeGreaterThanOrEqual(10);
  });

  it("plants the ring of big acacias around the star behind Gigi, whatever the seed", () => {
    const star = STARS.find((s) => s.id === "savanna-star-acacias")!;
    for (const seed of SEEDS) {
      const { groveTrees, trees } = generateScenery(seed);
      expect(groveTrees.length, `seed ${seed}`).toBe(GROVE.trees);
      for (const tree of groveTrees) {
        expect(tree.kind).toBe("acacia");
        expect(tree.scale, `seed ${seed}`).toBeGreaterThanOrEqual(GROVE_TREE_SCALE);
        // Bigger than any acacia that grew by itself.
        for (const other of trees.filter((t) => t.kind === "acacia")) expect(tree.scale).toBeGreaterThan(other.scale);
        expect(Math.abs(apart(tree, GROVE) - GROVE.radius), `seed ${seed}`).toBeLessThan(0.5);
        expect(tree.y).toBeCloseTo(terrainHeight(tree.x, tree.z), 5);
        expect(apart(tree, star), `seed ${seed}`).toBeGreaterThan(2.6);
      }
      // Trees on every side of the star, so it really is in the ring.
      expect(groveTrees.some((t) => t.x < star.x), `seed ${seed}`).toBe(true);
      expect(groveTrees.some((t) => t.x > star.x), `seed ${seed}`).toBe(true);
      expect(groveTrees.some((t) => t.z < star.z), `seed ${seed}`).toBe(true);
      expect(groveTrees.some((t) => t.z > star.z), `seed ${seed}`).toBe(true);
      // A gap wide enough to walk in through, between every two neighbours.
      for (let i = 0; i < groveTrees.length; i++) {
        for (let j = i + 1; j < groveTrees.length; j++) expect(apart(groveTrees[i], groveTrees[j]), `seed ${seed}`).toBeGreaterThan(3);
      }
    }
  });

  it("only plants trees on dry ground, at ground level, back from the river and the watering hole", () => {
    for (const tree of scenery.trees) {
      expect(terrainHeight(tree.x, tree.z)).toBeGreaterThan(0.9);
      expect(tree.y).toBeCloseTo(terrainHeight(tree.x, tree.z), 5);
      expect(riverDistance(tree.x, tree.z)).toBeGreaterThan(RIVER_REACH);
      expect(lakeDistance(tree.x, tree.z)).toBeGreaterThan(LAKE_REACH);
    }
  });

  it("leaves Table Rock bare above its ledge, so it is seen from all over the savanna", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      for (const thing of [...s.trees, ...s.bushes]) {
        expect(rockDistance(thing.x, thing.z), `seed ${seed}: ${thing.x.toFixed(1)},${thing.z.toFixed(1)}`).toBeGreaterThanOrEqual(TREE_LINE);
      }
    }
    // But trees stand round its foot,
    expect(scenery.trees.filter((t) => rockDistance(t.x, t.z) < TABLE_ROCK.radius + 6).length).toBeGreaterThanOrEqual(8);
    // and the golden grass climbs it, all the way to the flat top, which stays bare.
    expect(scenery.tufts.filter((t) => rockDistance(t.x, t.z) < TREE_LINE).length).toBeGreaterThanOrEqual(15);
    expect(scenery.tufts.filter((t) => rockDistance(t.x, t.z) < TABLE_ROCK.topRadius)).toEqual([]);
  });

  it("keeps trees and bushes out of clearings, off the trails and away from every star, gem, friend and drinking pool", () => {
    for (const thing of [...scenery.trees, ...scenery.bushes]) {
      for (const zone of zones) {
        expect(apart(thing, zone), `${thing.x.toFixed(1)},${thing.z.toFixed(1)}`).toBeGreaterThanOrEqual(zone.radius);
      }
    }
    // Only the ring's own clearing has trees in it.
    for (const tree of scenery.groveTrees) {
      for (const zone of zones) {
        if (zone.x === GROVE.x && zone.z === GROVE.z) continue;
        expect(apart(tree, zone)).toBeGreaterThanOrEqual(zone.radius);
      }
    }
    // Far enough back that no crown hangs over a trail, where the camera follows Milo.
    for (const tree of scenery.trees) expect(pathDistance(tree.x, tree.z)).toBeGreaterThanOrEqual(3.4);
    for (const bush of scenery.bushes) expect(pathDistance(bush.x, bush.z)).toBeGreaterThanOrEqual(2.4);
    // Every drinking pool stands in the open, where a child can see the bird waiting by it.
    for (const pool of DRINKING_POOLS) {
      for (const tree of scenery.trees) expect(apart(tree, pool), pool.id).toBeGreaterThanOrEqual(3.8);
    }
  });

  it("leaves open ground around everything Milo jumps on, so a child can see the way up", () => {
    for (const seed of SEEDS) {
      const { trees, groveTrees, bushes } = generateScenery(seed);
      for (const spot of [...DRUMS, ...SOUTH_ROCKS, ...EAST_ROCKS]) {
        for (const thing of [...trees, ...groveTrees, ...bushes]) {
          expect(apart(thing, spot), `seed ${seed}, ${spot.id}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("gives the old baobab room to spread its crown", () => {
    for (const seed of SEEDS) {
      const { trees, bushes } = generateScenery(seed);
      for (const tree of trees) expect(apart(tree, BAOBAB), `seed ${seed}`).toBeGreaterThanOrEqual(BAOBAB.reach + 4);
      for (const bush of bushes) expect(apart(bush, BAOBAB), `seed ${seed}`).toBeGreaterThanOrEqual(BAOBAB.reach + 1.5);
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
      const { trees, groveTrees, bushes } = generateScenery(seed);
      for (const mat of mats) {
        for (const tree of [...trees, ...groveTrees]) {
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
    const trees = [...scenery.trees, ...scenery.groveTrees];
    for (let i = 0; i < trees.length; i++) {
      for (let j = i + 1; j < trees.length; j++) expect(apart(trees[i], trees[j])).toBeGreaterThanOrEqual(2.8);
    }
    for (let i = 0; i < scenery.bushes.length; i++) {
      for (let j = i + 1; j < scenery.bushes.length; j++) expect(apart(scenery.bushes[i], scenery.bushes[j])).toBeGreaterThanOrEqual(2.8);
      for (const tree of [...trees, BAOBAB]) expect(apart(scenery.bushes[i], tree)).toBeGreaterThanOrEqual(2.2);
    }
  });

  it("dots thorn bushes over the grass, most of them in the shade of a tree", () => {
    expect(scenery.bushes.length).toBeGreaterThanOrEqual(45);
    expect(scenery.bushes.length).toBeLessThanOrEqual(64);
    expect(new Set(scenery.bushes.map((b) => b.tint)).size).toBe(BUSH_TINTS);
    for (const bush of scenery.bushes) {
      expect(terrainHeight(bush.x, bush.z)).toBeGreaterThan(0.9);
      expect(bush.y).toBeCloseTo(terrainHeight(bush.x, bush.z), 5);
      expect(riverDistance(bush.x, bush.z)).toBeGreaterThanOrEqual(RIVER_REACH);
      expect(lakeDistance(bush.x, bush.z)).toBeGreaterThanOrEqual(LAKE_REACH);
    }
    const trees = [...scenery.trees, ...scenery.groveTrees, BAOBAB];
    const shaded = scenery.bushes.filter((bush) => trees.some((tree) => apart(tree, bush) < 6.5));
    expect(shaded.length / scenery.bushes.length).toBeGreaterThan(0.6);
  });

  it("covers the ground with golden tufts and flowers of every colour, the flowers mostly near water", () => {
    expect(scenery.tufts.length).toBeGreaterThanOrEqual(250);
    expect(scenery.tufts.length).toBeLessThanOrEqual(340);
    expect(scenery.flowers.length).toBeGreaterThanOrEqual(70);
    expect(scenery.flowers.length).toBeLessThanOrEqual(90);
    expect(new Set(scenery.flowers.map((f) => f.tint)).size).toBe(FLOWER_TINTS);
    for (const item of [...scenery.tufts, ...scenery.flowers]) {
      expect(terrainHeight(item.x, item.z)).toBeGreaterThan(0.9);
      expect(item.y).toBeCloseTo(terrainHeight(item.x, item.z), 5);
      expect(pathDistance(item.x, item.z)).toBeGreaterThanOrEqual(1.2);
    }
    // Only about a fifth of the land is this near the water, but more than a third of the flowers are.
    const byWater = scenery.flowers.filter((f) => fromWater(f.x, f.z) < 8);
    expect(byWater.length / scenery.flowers.length).toBeGreaterThan(0.35);
  });

  it("stands reeds at the water's edge, along the river and around the watering hole", () => {
    expect(scenery.reeds.length).toBeGreaterThanOrEqual(50);
    expect(scenery.reeds.length).toBeLessThanOrEqual(70);
    for (const reed of scenery.reeds) {
      const height = terrainHeight(reed.x, reed.z);
      // Feet wet or nearly wet, never out in the deep.
      expect(height).toBeGreaterThan(-0.3);
      expect(height).toBeLessThan(0.7);
      expect(reed.y).toBeCloseTo(height, 5);
      const byRiver = riverDistance(reed.x, reed.z) < RIVER_REACH;
      const byHole = lakeDistance(reed.x, reed.z) < LAKE_REACH;
      expect(byRiver || byHole).toBe(true);
    }
    expect(scenery.reeds.filter((r) => lakeDistance(r.x, r.z) < LAKE_REACH).length).toBeGreaterThanOrEqual(12);
    expect(scenery.reeds.filter((r) => lakeDistance(r.x, r.z) > LAKE_REACH + 3).length).toBeGreaterThanOrEqual(20);
  });

  it("keeps the reeds off the bridges' ends and away from the stepping stones", () => {
    for (const seed of SEEDS) {
      for (const reed of generateScenery(seed).reeds) {
        expect(pathDistance(reed.x, reed.z), `seed ${seed}`).toBeGreaterThanOrEqual(3);
        for (const stone of HOLE_STONES) expect(apart(reed, stone), `seed ${seed}`).toBeGreaterThanOrEqual(stone.radius + 1.5);
      }
    }
  });

  it("floats water lilies on the watering hole, a few of them in flower, none under a stepping stone or the star", () => {
    const star = STARS.find((s) => s.id === "savanna-star-hole")!;
    for (const seed of SEEDS) {
      const { lilies } = generateScenery(seed);
      expect(lilies.length, `seed ${seed}`).toBeGreaterThanOrEqual(8);
      expect(lilies.length, `seed ${seed}`).toBeLessThanOrEqual(12);
      expect(lilies.some((lily) => lily.flower), `seed ${seed}`).toBe(true);
      expect(lilies.some((lily) => !lily.flower), `seed ${seed}`).toBe(true);
      for (const lily of lilies) {
        expect(terrainHeight(lily.x, lily.z), `seed ${seed}`).toBeLessThan(-0.15);
        expect(lakeDistance(lily.x, lily.z), `seed ${seed}`).toBeLessThan(LAKE.radius);
        for (const stone of HOLE_STONES) expect(apart(lily, stone), `seed ${seed}`).toBeGreaterThanOrEqual(stone.radius + 0.9);
        expect(apart(lily, star), `seed ${seed}`).toBeGreaterThanOrEqual(1.6);
      }
      for (let i = 0; i < lilies.length; i++) {
        for (let j = i + 1; j < lilies.length; j++) expect(apart(lilies[i], lilies[j]), `seed ${seed}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("keeps the play mats and the little drums free of plants and rocks", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      const everything = [...groundCover(s), ...s.bushes];
      for (const id of ["gigi", "hugo", "zara", "mika", "chimes"] as const) {
        const station = STATIONS[id];
        for (const item of everything) expect(apart(item, station), `seed ${seed}, ${id}`).toBeGreaterThanOrEqual(station.inner);
      }
      for (const drum of CHIMES) {
        for (const item of everything) expect(apart(item, drum), `seed ${seed}, ${drum.id}`).toBeGreaterThanOrEqual(drum.radius + 0.4);
      }
    }
  });

  it("grows nothing inside the things that stand on the ground", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      for (const item of groundCover(s)) {
        expect(apart(item, HOME), `seed ${seed}: the grass hut`).toBeGreaterThanOrEqual(HOME.radius + 0.3);
        expect(apart(item, MUD_POOL), `seed ${seed}: the mud pool`).toBeGreaterThanOrEqual(MUD_POOL.radius + 0.3);
        expect(apart(item, BAOBAB), `seed ${seed}: the old baobab`).toBeGreaterThanOrEqual(BAOBAB.trunkRadius + 0.3);
        for (const thing of [...TERMITE_TOWERS, ...STEPS]) {
          expect(apart(item, thing), `seed ${seed}: ${thing.id}`).toBeGreaterThanOrEqual(thing.radius + 0.3);
        }
        for (const drum of DRUMS) expect(apart(item, drum), `seed ${seed}: ${drum.id}`).toBeGreaterThanOrEqual(drum.capRadius + 0.5);
        for (const clump of TALL_GRASS) expect(apart(item, clump), `seed ${seed}: ${clump.id}`).toBeGreaterThanOrEqual(0.8);
        for (const little of CALVES) expect(apart(item, little), `seed ${seed}: ${little.id}`).toBeGreaterThanOrEqual(1.2);
        for (const tree of s.groveTrees) expect(apart(item, tree), `seed ${seed}: a big acacia`).toBeGreaterThanOrEqual(0.7);
      }
      // A bush is wider, so it stands back by its own reach.
      for (const bush of s.bushes) {
        const reach = BUSH_SIZE.reach * bush.scale + 0.3;
        expect(apart(bush, HOME), `seed ${seed}: the grass hut`).toBeGreaterThanOrEqual(HOME.radius + reach);
        expect(apart(bush, MUD_POOL), `seed ${seed}: the mud pool`).toBeGreaterThanOrEqual(MUD_POOL.radius + reach);
        for (const thing of [...TERMITE_TOWERS, ...STEPS]) {
          expect(apart(bush, thing), `seed ${seed}: ${thing.id}`).toBeGreaterThanOrEqual(thing.radius + reach);
        }
        for (const drum of DRUMS) expect(apart(bush, drum), `seed ${seed}: ${drum.id}`).toBeGreaterThanOrEqual(drum.capRadius + reach);
        for (const little of CALVES) expect(apart(bush, little), `seed ${seed}: ${little.id}`).toBeGreaterThanOrEqual(reach + 0.5);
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
      for (const plant of [...scenery.trees, ...scenery.groveTrees, ...scenery.bushes]) expect(apart(rock, plant)).toBeGreaterThanOrEqual(2.2);
    }
    // Some of them rolled off Table Rock long ago and lie on its lower slopes.
    const fallen = boulders.filter((r) => rockDistance(r.x, r.z) > TREE_LINE && rockDistance(r.x, r.z) < TABLE_ROCK.radius);
    expect(fallen.length).toBeGreaterThanOrEqual(4);
  });

  it("keeps everything that stands on the ground on the island", () => {
    const standing = [...scenery.trees, ...scenery.groveTrees, ...scenery.bushes, ...groundCover(scenery)];
    for (const item of standing) expect(terrainHeight(item.x, item.z)).toBeGreaterThan(WORLD.deepWaterLimit);
    for (const lily of scenery.lilies) expect(terrainHeight(lily.x, lily.z)).toBeGreaterThan(WORLD.deepWaterLimit);
  });
});

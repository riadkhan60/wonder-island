import { describe, expect, it } from "vitest";
import { coversMat } from "../matView";
import { WORLD } from "./config";
import { buildClearZones, GIANT_PUMPKINS, HAY_STEPS, HOGLETS, LEAF_PILES, NPCS, ORCHARD, PUMPKIN_CART, STARS } from "./layout";
import { APPLE_TREE_SIZE, generateScenery, LEAF_TINTS, MAPLE_SIZE, MAPLE_TINTS } from "./scenery";
import { BROOK, POND, SPAWN, STATIONS } from "./sites";
import { brookDistance, pathDistance, pondDistance, terrainHeight } from "./terrain";

const scenery = generateScenery();
const zones = buildClearZones();
const SEEDS = [undefined, 7, 2024] as const;

describe("meadow scenery", () => {
  it("is deterministic for a seed and different for another seed", () => {
    expect(generateScenery(123)).toEqual(generateScenery(123));
    const a = generateScenery(123).maples.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    const b = generateScenery(456).maples.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    expect(a).not.toEqual(b);
  });

  it("grows maples of all three shapes in every autumn colour, with open meadow in between", () => {
    expect(scenery.maples.length).toBeGreaterThanOrEqual(70);
    expect(scenery.maples.length).toBeLessThanOrEqual(120);
    expect(new Set(scenery.maples.map((t) => t.kind))).toEqual(new Set(["broad", "tall", "young"]));
    expect(new Set(scenery.maples.map((t) => t.tint)).size).toBe(MAPLE_TINTS);
  });

  it("plants the ring of apple trees around the star in the east, whatever the seed", () => {
    const star = STARS.find((s) => s.id === "meadow-star-orchard")!;
    const pickle = HOGLETS.find((h) => h.id === "pickle")!;
    for (const seed of SEEDS) {
      const { appleTrees } = generateScenery(seed);
      // Two have made way for a child who comes from the path: the star shows between the others.
      expect(appleTrees.length, `seed ${seed}`).toBeGreaterThanOrEqual(ORCHARD.trees - 2);
      for (const tree of appleTrees) {
        const away = Math.hypot(tree.x - ORCHARD.x, tree.z - ORCHARD.z);
        expect(Math.abs(away - ORCHARD.radius), `seed ${seed}`).toBeLessThan(0.5);
        expect(terrainHeight(tree.x, tree.z), `seed ${seed}`).toBeGreaterThan(0.95);
        expect(tree.y).toBeCloseTo(terrainHeight(tree.x, tree.z), 5);
        // Pickle peeks out between two of the trees, and the star hangs in the open middle.
        expect(Math.hypot(tree.x - pickle.x, tree.z - pickle.z), `seed ${seed}`).toBeGreaterThan(1.6);
        expect(Math.hypot(tree.x - star.x, tree.z - star.z), `seed ${seed}`).toBeGreaterThan(2.8);
      }
      // Trees on every side of the star, so it really is under them.
      expect(appleTrees.some((t) => t.x < star.x), `seed ${seed}`).toBe(true);
      expect(appleTrees.some((t) => t.x > star.x), `seed ${seed}`).toBe(true);
      expect(appleTrees.some((t) => t.z < star.z), `seed ${seed}`).toBe(true);
      expect(appleTrees.some((t) => t.z > star.z), `seed ${seed}`).toBe(true);
    }
  });

  it("only plants maples on dry ground, at ground level, back from the brook and the pond", () => {
    for (const tree of scenery.maples) {
      expect(terrainHeight(tree.x, tree.z)).toBeGreaterThan(0.9);
      expect(tree.y).toBeCloseTo(terrainHeight(tree.x, tree.z), 5);
      expect(brookDistance(tree.x, tree.z)).toBeGreaterThan(BROOK.halfWidth + BROOK.bank);
      expect(pondDistance(tree.x, tree.z)).toBeGreaterThan(POND.radius + POND.bank);
    }
  });

  it("keeps maples out of clearings, off the trails and away from every star and friend", () => {
    for (const tree of scenery.maples) {
      for (const zone of zones) {
        expect(Math.hypot(tree.x - zone.x, tree.z - zone.z)).toBeGreaterThanOrEqual(zone.radius);
      }
      // Far enough back that no crown hangs over a trail, where the camera follows Milo.
      expect(pathDistance(tree.x, tree.z)).toBeGreaterThanOrEqual(3.4);
    }
  });

  it("leaves open ground around everything Milo jumps on, so a child can see the way up", () => {
    for (const seed of SEEDS) {
      const { maples, appleTrees } = generateScenery(seed);
      for (const spot of [...LEAF_PILES, ...HAY_STEPS]) {
        for (const tree of [...maples, ...appleTrees]) {
          expect(Math.hypot(tree.x - spot.x, tree.z - spot.z), `seed ${seed}, ${spot.id}`).toBeGreaterThanOrEqual(4.5);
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
      const { maples, rocks, bales } = generateScenery(seed);
      for (const tree of maples) expect(fromView(tree.x, tree.z), `seed ${seed}`).toBeGreaterThanOrEqual(4);
      for (const rock of rocks.filter((r) => r.solid)) expect(fromView(rock.x, rock.z), `seed ${seed}`).toBeGreaterThanOrEqual(4);
      for (const bale of bales) expect(fromView(bale.x, bale.z), `seed ${seed}`).toBeGreaterThanOrEqual(4);
    }
  });

  it("keeps every crown and every tree's shadow off the two play mats, whatever the seed", () => {
    const mats = NPCS.flatMap((friend) => (friend.stage ? [friend.stage] : []));
    expect(mats.length).toBe(2);
    for (const seed of [...SEEDS, 31337]) {
      const { maples, appleTrees } = generateScenery(seed);
      for (const mat of mats) {
        for (const tree of maples) {
          const size = MAPLE_SIZE[tree.kind];
          const grown = { x: tree.x, z: tree.z, reach: size.reach * tree.scale, height: size.height * tree.scale };
          expect(coversMat(mat, grown), `seed ${seed}: the ${tree.kind} maple at ${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`).toBe(false);
        }
        for (const tree of appleTrees) {
          const grown = { x: tree.x, z: tree.z, reach: APPLE_TREE_SIZE.reach * tree.scale, height: APPLE_TREE_SIZE.height * tree.scale };
          expect(coversMat(mat, grown), `seed ${seed}: an apple tree`).toBe(false);
        }
      }
    }
  });

  it("leaves room to walk between any two trees", () => {
    const trees = [...scenery.maples, ...scenery.appleTrees];
    for (let i = 0; i < trees.length; i++) {
      for (let j = i + 1; j < trees.length; j++) {
        expect(Math.hypot(trees[i].x - trees[j].x, trees[i].z - trees[j].z)).toBeGreaterThanOrEqual(2.8);
      }
    }
  });

  it("carpets the ground with fallen leaves of every colour, most of them under the trees", () => {
    expect(scenery.leaves.length).toBeGreaterThanOrEqual(380);
    expect(scenery.leaves.length).toBeLessThanOrEqual(520);
    expect(new Set(scenery.leaves.map((l) => l.tint)).size).toBe(LEAF_TINTS);
    for (const leaf of scenery.leaves) {
      expect(terrainHeight(leaf.x, leaf.z)).toBeGreaterThan(0.3);
      expect(leaf.y).toBeCloseTo(terrainHeight(leaf.x, leaf.z), 5);
    }
    const trees = [...scenery.maples, ...scenery.appleTrees];
    const underTree = scenery.leaves.filter((leaf) => trees.some((t) => Math.hypot(t.x - leaf.x, t.z - leaf.z) < 4.2));
    expect(underTree.length / scenery.leaves.length).toBeGreaterThan(0.6);
  });

  it("plants tufts of dry golden grass on dry ground", () => {
    expect(scenery.tufts.length).toBeGreaterThanOrEqual(70);
    for (const tuft of scenery.tufts) expect(terrainHeight(tuft.x, tuft.z)).toBeGreaterThan(1);
  });

  it("grows little pumpkins in Rosie's patch and nowhere they would be in the way", () => {
    const star = STARS.find((s) => s.id === "meadow-star-pumpkins")!;
    for (const seed of SEEDS) {
      const { pumpkins } = generateScenery(seed);
      const inPatch = pumpkins.filter((p) => Math.hypot(p.x - star.x, p.z - star.z) < 9);
      expect(inPatch.length, `seed ${seed}`).toBeGreaterThanOrEqual(14);
      expect(pumpkins.length, `seed ${seed}`).toBeLessThanOrEqual(40);
      for (const pumpkin of pumpkins) {
        expect(terrainHeight(pumpkin.x, pumpkin.z), `seed ${seed}`).toBeGreaterThan(0.9);
        expect(pathDistance(pumpkin.x, pumpkin.z), `seed ${seed}`).toBeGreaterThanOrEqual(1.6);
        // Not under the star, not inside a giant pumpkin, not under the cart, not on a hoglet.
        expect(Math.hypot(pumpkin.x - star.x, pumpkin.z - star.z), `seed ${seed}`).toBeGreaterThanOrEqual(1.4);
        for (const giant of GIANT_PUMPKINS) {
          expect(Math.hypot(pumpkin.x - giant.x, pumpkin.z - giant.z), `seed ${seed}`).toBeGreaterThanOrEqual(giant.radius + 0.5);
        }
        expect(Math.hypot(pumpkin.x - PUMPKIN_CART.x, pumpkin.z - PUMPKIN_CART.z), `seed ${seed}`).toBeGreaterThanOrEqual(PUMPKIN_CART.length / 2 + 0.5);
        for (const little of HOGLETS) {
          expect(Math.hypot(pumpkin.x - little.x, pumpkin.z - little.z), `seed ${seed}`).toBeGreaterThanOrEqual(1.2);
        }
      }
    }
  });

  it("keeps the play mats free of leaves, pumpkins, rocks, bales and grass", () => {
    for (const id of ["sadie", "rosie"] as const) {
      const station = STATIONS[id];
      for (const item of [...scenery.leaves, ...scenery.pumpkins, ...scenery.rocks, ...scenery.bales, ...scenery.tufts]) {
        expect(Math.hypot(item.x - station.x, item.z - station.z)).toBeGreaterThanOrEqual(station.inner);
      }
    }
  });

  it("never blocks a trail or clearing with a boulder or a hay bale", () => {
    const solid = [...scenery.rocks.filter((r) => r.solid), ...scenery.bales];
    expect(scenery.rocks.filter((r) => r.solid).length).toBeGreaterThan(6);
    expect(scenery.bales.length).toBeGreaterThanOrEqual(5);
    expect(scenery.bales.length).toBeLessThanOrEqual(9);
    for (const item of solid) {
      for (const zone of zones) {
        expect(Math.hypot(item.x - zone.x, item.z - zone.z)).toBeGreaterThanOrEqual(zone.radius);
      }
      expect(pathDistance(item.x, item.z)).toBeGreaterThanOrEqual(2.2);
      expect(terrainHeight(item.x, item.z)).toBeGreaterThan(0.9);
    }
    // Room to walk round every bale, and between a bale and a tree.
    for (const bale of scenery.bales) {
      for (const tree of [...scenery.maples, ...scenery.appleTrees]) {
        expect(Math.hypot(bale.x - tree.x, bale.z - tree.z)).toBeGreaterThanOrEqual(2.6);
      }
    }
  });

  it("floats a few leaves on the pond", () => {
    expect(scenery.floaters.length).toBeGreaterThanOrEqual(8);
    expect(scenery.floaters.length).toBeLessThanOrEqual(16);
    for (const leaf of scenery.floaters) {
      expect(terrainHeight(leaf.x, leaf.z)).toBeLessThan(-0.15);
      expect(pondDistance(leaf.x, leaf.z)).toBeLessThan(POND.radius);
    }
  });

  it("keeps everything that stands on the ground on the island", () => {
    const standing = [
      ...scenery.maples,
      ...scenery.appleTrees,
      ...scenery.leaves,
      ...scenery.rocks,
      ...scenery.tufts,
      ...scenery.pumpkins,
      ...scenery.bales,
    ];
    for (const item of standing) {
      expect(terrainHeight(item.x, item.z)).toBeGreaterThan(WORLD.deepWaterLimit);
    }
  });
});

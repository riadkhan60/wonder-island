import { describe, expect, it } from "vitest";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { coversMat } from "../matView";
import {
  buildClearZones,
  BUGGY,
  CHIMES,
  DISH,
  FLAG,
  GARDEN,
  GIANT_CRYSTALS,
  HOME,
  LAUNCH_PADS,
  MICE,
  MOON_ROCKS,
  MUSIC_BOX,
  NPCS,
  PICNIC,
  POOL_STONES,
  SPOON,
  STANDING_STONES,
  STARS,
  STEPS,
  TELESCOPE,
  TOWERS,
  TRAMPOLINES,
} from "./layout";
import { CRYSTAL_TINTS, generateScenery, SPIRE_SIZE, SPROUT_TINTS, type SpireInstance } from "./scenery";
import { BIG_CRATER, CRATER_SKIRT, CRATERS, POOL, SPAWN, STATIONS } from "./sites";
import { coastRadius, craterDistance, pathDistance, poolDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

const scenery = generateScenery();
const zones = buildClearZones();
const SEEDS = [undefined, 7, 2024] as const;

type Spot = { x: number; z: number };
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const where = (p: Spot) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`;
const grown = (spire: SpireInstance) => ({
  x: spire.x,
  z: spire.z,
  reach: SPIRE_SIZE[spire.kind].reach * spire.scale,
  height: SPIRE_SIZE[spire.kind].height * spire.scale,
});
/** 0 in the middle of the moon, 1 where the land ends. */
const towardsCoast = (p: Spot) => Math.hypot(p.x, p.z) / coastRadius(Math.atan2(p.z, p.x));
/** Everything small that lies or grows in the dust. */
const groundCover = (s: ReturnType<typeof generateScenery>) => [...s.sprouts, ...s.rocks.filter((r) => !r.solid)];
/** Everything tall or heavy that came by itself: what Milo walks round. */
const obstacles = (s: ReturnType<typeof generateScenery>) => [...s.spires, ...s.rocks.filter((r) => r.solid)];
/** The clearings that stay bare: the four play mats and the singing crystals. */
const BARE = [STATIONS.luna, STATIONS.cosmo, STATIONS.nova, STATIONS.dusty, STATIONS.chimes];

/** Samples the dry land of the moon every two steps. */
function dryLand(): Spot[] {
  const land: Spot[] = [];
  for (let x = -90; x <= 90; x += 2) {
    for (let z = -95; z <= 90; z += 2) if (terrainHeight(x, z) >= 1) land.push({ x, z });
  }
  return land;
}

describe("moon scenery", () => {
  it("is deterministic for a seed and different for another seed", () => {
    expect(generateScenery(123)).toEqual(generateScenery(123));
    const a = generateScenery(123).spires.slice(-5).map(where);
    const b = generateScenery(456).spires.slice(-5).map(where);
    expect(a).not.toEqual(b);
  });

  it("stands spires of moon rock all over the moon, with glowing crystals among them", () => {
    expect(scenery.spires.length).toBeGreaterThanOrEqual(60);
    expect(scenery.spires.length).toBeLessThanOrEqual(72);
    expect(new Set(scenery.spires.map((s) => s.kind))).toEqual(new Set(["rock", "crystal"]));
    const rock = scenery.spires.filter((s) => s.kind === "rock").length;
    expect(rock / scenery.spires.length).toBeGreaterThan(0.5);
    expect(new Set(scenery.spires.filter((s) => s.kind === "crystal").map((s) => s.tint)).size).toBe(CRYSTAL_TINTS);
    // Something in every quarter of the moon, not all in one corner.
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      expect(scenery.spires.filter((s) => s.x * sx > 0 && s.z * sz > 0).length, `quarter ${sx},${sz}`).toBeGreaterThanOrEqual(8);
    }
  });

  it("stays open: from most of the moon Milo sees far, with nothing tall nearby", () => {
    const land = dryLand();
    for (const seed of SEEDS) {
      const { spires } = generateScenery(seed);
      const nearest = land.map((p) => Math.min(...spires.map((s) => apart(s, p))));
      expect(nearest.filter((d) => d >= 6).length / land.length, `seed ${seed}`).toBeGreaterThan(0.6);
    }
  });

  it("grows glowing crystals round the garden of giant ones, whatever the seed", () => {
    for (const seed of SEEDS) {
      const { spires } = generateScenery(seed);
      const near = spires.filter((s) => apart(s, GARDEN) < 18);
      expect(near.length, `seed ${seed}`).toBeGreaterThanOrEqual(6);
      expect(near.filter((s) => s.kind === "crystal").length / near.length, `seed ${seed}`).toBeGreaterThan(0.7);
      // None so close that it could be mistaken for one of the five giants, or block the way in.
      for (const spire of spires) expect(apart(spire, GARDEN), `seed ${seed}`).toBeGreaterThanOrEqual(GARDEN.radius + 2.4);
    }
  });

  it("only stands spires on dry, fairly level ground, at ground level", () => {
    for (const spire of scenery.spires) {
      expect(terrainHeight(spire.x, spire.z), where(spire)).toBeGreaterThan(0.9);
      expect(spire.y).toBeCloseTo(terrainHeight(spire.x, spire.z), 5);
      expect(terrainSlopeDegrees(spire.x, spire.z), where(spire)).toBeLessThanOrEqual(24);
    }
  });

  it("keeps spires and big rocks out of clearings, off the trails and away from every star, gem, friend and toy rocket", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      for (const thing of obstacles(s)) {
        for (const zone of zones) expect(apart(thing, zone), `seed ${seed}: ${where(thing)}`).toBeGreaterThanOrEqual(zone.radius);
      }
      for (const spire of s.spires) expect(pathDistance(spire.x, spire.z), `seed ${seed}`).toBeGreaterThanOrEqual(3);
      for (const rock of s.rocks.filter((r) => r.solid)) expect(pathDistance(rock.x, rock.z), `seed ${seed}`).toBeGreaterThanOrEqual(2.5);
    }
  });

  it("leaves open ground around everything Milo jumps on, so a child can see the way up", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      for (const spot of TRAMPOLINES) {
        for (const thing of obstacles(s)) expect(apart(thing, spot), `seed ${seed}, ${spot.id}`).toBeGreaterThanOrEqual(4.5);
      }
      // Two steps clear of the foot of each tower, all the way round.
      for (const [base] of TOWERS) {
        for (const thing of obstacles(s)) expect(apart(thing, base), `seed ${seed}, ${base.id}`).toBeGreaterThanOrEqual(base.radius + 2);
      }
    }
  });

  it("leaves the floor of the Big Crater and the gap in its wall bare", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      for (const thing of obstacles(s)) {
        expect(craterDistance(thing.x, thing.z), `seed ${seed}: ${where(thing)}`).toBeGreaterThanOrEqual(BIG_CRATER.floorRadius + 1);
        const inGap = Math.abs(thing.x - BIG_CRATER.x) < 4 && thing.z > BIG_CRATER.z && thing.z < BIG_CRATER.z + BIG_CRATER.footRadius;
        expect(inGap, `seed ${seed}: ${where(thing)}`).toBe(false);
      }
    }
  });

  it("leaves the little craters as the ground shaped them: nothing tall stands in one or on its rim", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      for (const crater of CRATERS) {
        for (const thing of obstacles(s)) expect(apart(thing, crater), `seed ${seed}, ${crater.id}`).toBeGreaterThanOrEqual(crater.radius + 1);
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
      for (const thing of obstacles(generateScenery(seed))) expect(fromView(thing.x, thing.z), `seed ${seed}`).toBeGreaterThanOrEqual(4);
    }
  });

  it("keeps every spire, every big rock and every shadow off the four play mats, whatever the seed", () => {
    const mats = NPCS.flatMap((friend) => (friend.stage ? [friend.stage] : []));
    expect(mats.length).toBe(4);
    for (const seed of [...SEEDS, 31337]) {
      const s = generateScenery(seed);
      for (const mat of mats) {
        for (const spire of s.spires) expect(coversMat(mat, grown(spire)), `seed ${seed}: the ${spire.kind} at ${where(spire)}`).toBe(false);
        for (const rock of s.rocks.filter((r) => r.solid)) {
          expect(coversMat(mat, { x: rock.x, z: rock.z, reach: rock.scale, height: rock.scale * 1.4 }), `seed ${seed}: the rock at ${where(rock)}`).toBe(false);
        }
      }
    }
  });

  it("leaves room to walk between any two spires, and round every big rock", () => {
    const { spires } = scenery;
    const rocks = scenery.rocks.filter((r) => r.solid);
    for (let i = 0; i < spires.length; i++) {
      for (let j = i + 1; j < spires.length; j++) expect(apart(spires[i], spires[j])).toBeGreaterThanOrEqual(4);
    }
    for (let i = 0; i < rocks.length; i++) {
      for (let j = i + 1; j < rocks.length; j++) expect(apart(rocks[i], rocks[j])).toBeGreaterThanOrEqual(5);
      for (const spire of spires) expect(apart(rocks[i], spire)).toBeGreaterThanOrEqual(2.4 + rocks[i].scale);
    }
  });

  it("scatters big moon rocks, some of them on the outside of the Big Crater's wall, and pebbles everywhere", () => {
    const rocks = scenery.rocks.filter((r) => r.solid);
    const pebbles = scenery.rocks.filter((r) => !r.solid);
    expect(rocks.length).toBeGreaterThanOrEqual(26);
    expect(rocks.length).toBeLessThanOrEqual(34);
    expect(pebbles.length).toBeGreaterThanOrEqual(80);
    const onWall = rocks.filter((r) => craterDistance(r.x, r.z) > BIG_CRATER.crestRadius && craterDistance(r.x, r.z) < BIG_CRATER.footRadius);
    expect(onWall.length).toBeGreaterThanOrEqual(4);
    for (const rock of scenery.rocks) {
      expect(rock.y).toBeCloseTo(terrainHeight(rock.x, rock.z), 5);
      expect(rock.squash).toBeGreaterThan(0.5);
      expect(rock.squash).toBeLessThanOrEqual(0.9);
    }
    for (const rock of rocks) {
      expect(terrainHeight(rock.x, rock.z)).toBeGreaterThan(0.9);
      expect(rock.scale).toBeGreaterThanOrEqual(0.8);
    }
    for (const pebble of pebbles) expect(pebble.scale).toBeLessThanOrEqual(0.4);
  });

  it("presses little craters into the dust all over the plain: on level ground, clear of the trails and of each other", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      expect(s.craterlets.length, `seed ${seed}`).toBeGreaterThanOrEqual(80);
      expect(s.craterlets.length, `seed ${seed}`).toBeLessThanOrEqual(94);
      for (const [i, c] of s.craterlets.entries()) {
        const what = `seed ${seed}: the little crater at ${where(c)}`;
        expect(c.y, what).toBeCloseTo(terrainHeight(c.x, c.z), 5);
        expect(c.y, what).toBeGreaterThan(1);
        expect(terrainSlopeDegrees(c.x, c.z), what).toBeLessThanOrEqual(7);
        // Its far rim is on level ground too, so it lies flat in the dust all round.
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          expect(Math.abs(terrainHeight(c.x + dx * c.scale, c.z + dz * c.scale) - c.y), what).toBeLessThan(0.22);
        }
        expect(c.scale, what).toBeGreaterThanOrEqual(0.6);
        expect(c.scale, what).toBeLessThanOrEqual(1.6);
        expect(pathDistance(c.x, c.z), what).toBeGreaterThanOrEqual(c.scale + 1.2);
        for (const zone of zones) expect(apart(c, zone), what).toBeGreaterThanOrEqual(zone.radius + c.scale * 0.5);
        for (const crater of CRATERS) expect(apart(c, crater), what).toBeGreaterThanOrEqual(crater.radius * CRATER_SKIRT + c.scale);
        for (const other of s.craterlets.slice(i + 1)) expect(apart(c, other), what).toBeGreaterThanOrEqual(c.scale + other.scale + 0.8);
        for (const thing of obstacles(s)) expect(apart(c, thing), what).toBeGreaterThanOrEqual(c.scale + thing.scale + 0.3);
        expect(poolDistance(c.x, c.z), what).toBeGreaterThanOrEqual(POOL.radius + POOL.bank + c.scale);
      }
    }
  });

  it("leaves hardly a bare stretch on the plain, on Low and Medium either, where only some of the little craters are drawn", () => {
    const plain = dryLand().filter(({ x, z }) => terrainSlopeDegrees(x, z) < 6.5 && craterDistance(x, z) > BIG_CRATER.footRadius && Math.hypot(x, z) < coastRadius(Math.atan2(z, x)) * 0.84);
    for (const [tier, most] of [["low", 0.08], ["medium", 0.03], ["high", 0.02]] as const) {
      const drawn = scenery.craterlets.slice(0, Math.round(scenery.craterlets.length * QUALITY_PRESETS[tier].decorDensity));
      const things = [...drawn, ...obstacles(scenery)];
      const bare = plain.filter((spot) => things.every((thing) => apart(thing, spot) > 9));
      expect(bare.length / plain.length, tier).toBeLessThan(most);
    }
  });

  it("grows star sprouts in every colour, most of them round the rims of the little craters", () => {
    expect(scenery.sprouts.length).toBeGreaterThanOrEqual(110);
    expect(scenery.sprouts.length).toBeLessThanOrEqual(130);
    expect(new Set(scenery.sprouts.map((s) => s.tint)).size).toBe(SPROUT_TINTS);
    const byCrater = scenery.sprouts.filter((s) => CRATERS.some((c) => apart(s, c) < c.radius * 2));
    expect(byCrater.length / scenery.sprouts.length).toBeGreaterThan(0.4);
    for (const sprout of scenery.sprouts) {
      expect(sprout.y).toBeCloseTo(terrainHeight(sprout.x, sprout.z), 5);
      expect(sprout.y).toBeGreaterThan(0.9);
      expect(terrainSlopeDegrees(sprout.x, sprout.z)).toBeLessThanOrEqual(24);
    }
    for (let i = 0; i < scenery.sprouts.length; i++) {
      for (let j = i + 1; j < scenery.sprouts.length; j++) expect(apart(scenery.sprouts[i], scenery.sprouts[j])).toBeGreaterThanOrEqual(0.9);
    }
  });

  it("keeps sprouts and pebbles off the trails, the play mats and the singing crystals", () => {
    for (const seed of SEEDS) {
      for (const thing of groundCover(generateScenery(seed))) {
        expect(pathDistance(thing.x, thing.z), `seed ${seed}: ${where(thing)}`).toBeGreaterThanOrEqual(1.3);
        for (const station of BARE) expect(apart(thing, station), `seed ${seed}: ${station.id}`).toBeGreaterThanOrEqual(station.inner + 0.4);
      }
    }
  });

  it("puts nothing small where something hand-placed stands", () => {
    for (const seed of SEEDS) {
      for (const thing of groundCover(generateScenery(seed))) {
        const what = `seed ${seed}: ${where(thing)}`;
        expect(apart(thing, HOME), what).toBeGreaterThanOrEqual(HOME.radius + 0.5);
        expect(apart(thing, PICNIC), what).toBeGreaterThanOrEqual(PICNIC.radius + 0.5);
        expect(apart(thing, MUSIC_BOX), what).toBeGreaterThanOrEqual(1.2);
        for (const step of STEPS) expect(apart(thing, step), what).toBeGreaterThanOrEqual(step.radius + 0.5);
        for (const t of TRAMPOLINES) expect(apart(thing, t), what).toBeGreaterThanOrEqual(t.capRadius + 0.7);
        for (const crystal of CHIMES) expect(apart(thing, crystal), what).toBeGreaterThanOrEqual(crystal.radius + 0.6);
        for (const big of [...MOON_ROCKS, ...STANDING_STONES, ...GIANT_CRYSTALS, DISH, SPOON, BUGGY, TELESCOPE, FLAG]) {
          expect(apart(thing, big), what).toBeGreaterThanOrEqual(big.radius + 0.5);
        }
        for (const little of MICE) expect(apart(thing, little), what).toBeGreaterThanOrEqual(1.4);
        for (const pad of LAUNCH_PADS) expect(apart(thing, pad), what).toBeGreaterThanOrEqual(1.4);
      }
    }
  });

  it("floats little stars on the Star Pool, clear of the stepping stones and of the star in its middle", () => {
    const star = STARS.find((s) => s.id === "moon-star-pool")!;
    for (const seed of SEEDS) {
      const { poolStars } = generateScenery(seed);
      expect(poolStars.length, `seed ${seed}`).toBeGreaterThanOrEqual(9);
      expect(poolStars.length, `seed ${seed}`).toBeLessThanOrEqual(12);
      for (const [i, p] of poolStars.entries()) {
        expect(terrainHeight(p.x, p.z), `seed ${seed}`).toBeLessThan(-0.15);
        expect(poolDistance(p.x, p.z), `seed ${seed}`).toBeLessThan(POOL.radius);
        for (const stone of POOL_STONES) expect(apart(p, stone), `seed ${seed}`).toBeGreaterThanOrEqual(stone.radius + 1);
        expect(apart(p, star), `seed ${seed}`).toBeGreaterThanOrEqual(1.8);
        for (const other of poolStars.slice(i + 1)) expect(apart(p, other), `seed ${seed}`).toBeGreaterThanOrEqual(1.1);
      }
    }
  });

  it("keeps the shores bare: where the dust runs down into the sea of stars, nothing tall stands", () => {
    for (const seed of SEEDS) {
      for (const thing of obstacles(generateScenery(seed))) expect(towardsCoast(thing), `seed ${seed}: ${where(thing)}`).toBeLessThan(0.93);
    }
  });
});

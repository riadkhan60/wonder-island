import { describe, expect, it } from "vitest";
import { coversMat } from "../matView";
import { SWIM } from "./config";
import {
  ANCHOR,
  ARCH,
  ARCH_PILLARS,
  BALLOON,
  BRAIN_CORALS,
  buildClearZones,
  CHEST,
  CHIMES,
  CLAMS,
  DEN,
  FINISH_FLAG,
  GANGPLANK,
  GIANT_ANEMONES,
  HELMET,
  HOME,
  MAST,
  MUSIC_BOX,
  NPCS,
  NURSERY,
  SEAHORSES,
  SHIP,
  STARS,
  STEPS,
  TABLE_CORALS,
  VENTS,
} from "./layout";
import {
  CORAL_KINDS,
  CORAL_SIZE,
  CORAL_TINTS,
  generateScenery,
  JELLY_TINTS,
  KELP_SIZE,
  KELP_TRAIL,
  SHELL_TINTS,
  type CoralInstance,
  type KelpInstance,
} from "./scenery";
import { KELP_FOREST, PATHS, RIDGE, SPAWN, STATIONS } from "./sites";
import { coastRadius, pathDistance, ridgeDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

const scenery = generateScenery();
const zones = buildClearZones();
const SEEDS = [undefined, 7, 2024] as const;

type Spot = { x: number; z: number };
type Scenery = ReturnType<typeof generateScenery>;
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const where = (p: Spot) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`;
const grownCoral = (coral: CoralInstance) => ({
  x: coral.x,
  z: coral.z,
  reach: CORAL_SIZE[coral.kind].reach * coral.scale,
  height: CORAL_SIZE[coral.kind].height * coral.scale,
});
const grownKelp = (kelp: KelpInstance) => ({ x: kelp.x, z: kelp.z, reach: KELP_SIZE.reach * kelp.scale, height: KELP_SIZE.height * kelp.scale });
/** 0 in the middle of the reef, 1 where the sand ends. */
const towardsEdge = (p: Spot) => Math.hypot(p.x, p.z) / coastRadius(Math.atan2(p.z, p.x));
/** Everything small that lies or grows on the sand. */
const groundCover = (s: Scenery) => [...s.shells, ...s.grass, ...s.rocks.filter((r) => !r.solid)];
/** Everything Milo bumps into that came by itself: corals and big rocks. */
const obstacles = (s: Scenery) => [...s.corals, ...s.sisters, ...s.rocks.filter((r) => r.solid)];
/** Everything tall that came by itself: what could hide something, or get in the camera's way. */
const tallThings = (s: Scenery) => [...obstacles(s), ...s.kelp];
/** The clearings that stay bare: the four play mats and the singing shells. */
const BARE = [STATIONS.otis, STATIONS.opal, STATIONS.della, STATIONS.polly, STATIONS.chimes];
const inForest = (p: Spot) => apart(p, KELP_FOREST) < KELP_FOREST.radius;

/** How far a point is from a trail. */
function distanceToTrail(trail: readonly Spot[], p: Spot): number {
  let best = Infinity;
  for (let i = 0; i + 1 < trail.length; i++) {
    const a = trail[i];
    const b = trail[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t)));
  }
  return best;
}

/** How far a point is from the ship's keel, the line from the tip of its bow to its stern. */
function distanceToShip(p: Spot): number {
  const bow = { x: SHIP.x + SHIP.bow * SHIP.dirX, z: SHIP.z + SHIP.bow * SHIP.dirZ };
  const stern = { x: SHIP.x + SHIP.sternTo * SHIP.dirX, z: SHIP.z + SHIP.sternTo * SHIP.dirZ };
  return distanceToTrail([bow, stern], p);
}

/** True under the ship's hull, from the tip of its bow to its flat stern, with a little room to spare all round. */
function underHull(p: Spot, spare: number): boolean {
  const along = (p.x - SHIP.x) * SHIP.dirX + (p.z - SHIP.z) * SHIP.dirZ;
  const across = (p.x - SHIP.x) * SHIP.dirZ - (p.z - SHIP.z) * SHIP.dirX;
  return along > SHIP.bow - spare && along < SHIP.sternTo + spare && Math.abs(across) < SHIP.halfBeam + spare;
}

/** How far a point is from the middle line of the gangplank. */
function distanceToGangplank(p: Spot): number {
  const half = GANGPLANK.length / 2;
  const foot = { x: GANGPLANK.x - GANGPLANK.dirX * half, z: GANGPLANK.z - GANGPLANK.dirZ * half };
  const head = { x: GANGPLANK.x + GANGPLANK.dirX * half, z: GANGPLANK.z + GANGPLANK.dirZ * half };
  return distanceToTrail([foot, head], p);
}

/** Samples the sand of the reef every two steps. */
function reefFloor(): Spot[] {
  const floor: Spot[] = [];
  for (let x = -90; x <= 90; x += 2) {
    for (let z = -90; z <= 90; z += 2) if (terrainHeight(x, z) >= 1) floor.push({ x, z });
  }
  return floor;
}

describe("reef scenery", () => {
  it("is deterministic for a seed and different for another seed", () => {
    expect(generateScenery(123)).toEqual(generateScenery(123));
    const a = generateScenery(123).corals.slice(-5).map(where);
    const b = generateScenery(456).corals.slice(-5).map(where);
    expect(a).not.toEqual(b);
  });

  it("grows corals of four kinds all over the reef, in every colour", () => {
    expect(scenery.corals.length).toBeGreaterThanOrEqual(64);
    expect(scenery.corals.length).toBeLessThanOrEqual(74);
    expect(new Set(scenery.corals.map((c) => c.kind))).toEqual(new Set(CORAL_KINDS));
    for (const kind of CORAL_KINDS) {
      expect(scenery.corals.filter((c) => c.kind === kind).length, kind).toBeGreaterThanOrEqual(14);
      // Every kind comes in every colour.
      expect(new Set(scenery.corals.filter((c) => c.kind === kind).map((c) => c.tint)).size, kind).toBe(CORAL_TINTS);
    }
    // Something in every quarter of the reef, not all in one corner.
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      expect(scenery.corals.filter((c) => c.x * sx > 0 && c.z * sz > 0).length, `quarter ${sx},${sz}`).toBeGreaterThanOrEqual(8);
    }
  });

  it("gives nearly every coral a little garden: two or three small sisters of other kinds and colours close round it", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      const gardens = s.corals.map((mother) => s.sisters.filter((c) => apart(c, mother) < 2.3));
      expect(gardens.filter((g) => g.length >= 2).length / gardens.length, `seed ${seed}`).toBeGreaterThan(0.85);
      expect(gardens.filter((g, i) => g.length > 0 && g.every((c) => c.kind === s.corals[i].kind || c.tint === s.corals[i].tint)), `seed ${seed}`).toEqual([]);
      for (const sister of s.sisters) {
        expect(Math.min(...s.gardens.map((garden) => apart(garden, sister))), `seed ${seed}: ${where(sister)}`).toBeLessThan(2.3);
        // Milo sees over all of them.
        expect(CORAL_SIZE[sister.kind].height * sister.scale).toBeLessThanOrEqual(1.5);
        expect(sister.scale).toBeGreaterThanOrEqual(0.35);
        expect(sister.scale).toBeLessThanOrEqual(0.6);
        expect(sister.y).toBeCloseTo(terrainHeight(sister.x, sister.z), 5);
      }
    }
  });

  it("is a garden all over: from nearly everywhere on the open sand there is one within twelve steps", () => {
    const floor = reefFloor().filter((p) => towardsEdge(p) < 0.85 && !inForest(p));
    for (const seed of SEEDS) {
      const { gardens } = generateScenery(seed);
      const near = floor.filter((p) => gardens.some((garden) => apart(garden, p) < 12));
      expect(near.length / floor.length, `seed ${seed}`).toBeGreaterThan(0.93);
    }
  });

  it("lets no sister grow through another coral, a rock, a stalk of kelp or a shell", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      const base = (c: CoralInstance) => CORAL_SIZE[c.kind].base * c.scale;
      for (const [i, sister] of s.sisters.entries()) {
        for (const other of [...s.corals, ...s.sisters.slice(i + 1)]) expect(apart(sister, other), `seed ${seed}: ${where(sister)}`).toBeGreaterThan(base(sister) + base(other));
        for (const rock of s.rocks) expect(apart(sister, rock), `seed ${seed}: ${where(sister)}`).toBeGreaterThan(base(sister) + rock.scale);
        for (const kelp of s.kelp) expect(apart(sister, kelp), `seed ${seed}: ${where(sister)}`).toBeGreaterThan(1);
        for (const small of [...s.shells, ...s.grass]) expect(apart(sister, small), `seed ${seed}: ${where(sister)}`).toBeGreaterThan(base(sister) + 0.2);
      }
    }
  });

  it("stays open: from most of the reef Milo sees far, with no coral nearby", () => {
    const floor = reefFloor();
    for (const seed of SEEDS) {
      const { corals } = generateScenery(seed);
      const nearest = floor.map((p) => Math.min(...corals.map((c) => apart(c, p))));
      expect(nearest.filter((d) => d >= 6).length / floor.length, `seed ${seed}`).toBeGreaterThan(0.55);
    }
  });

  it("covers the sides of the coral ridge in coral, whatever the seed, and leaves its top to walk along", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      const onRidge = s.corals.filter((c) => ridgeDistance(c.x, c.z) < RIDGE.footWidth);
      expect(onRidge.length, `seed ${seed}`).toBeGreaterThanOrEqual(14);
      for (const thing of obstacles(s)) expect(ridgeDistance(thing.x, thing.z), `seed ${seed}: ${where(thing)}`).toBeGreaterThanOrEqual(2.4);
    }
  });

  it("only grows corals on sand that is not too steep, at the height of the sand", () => {
    for (const coral of scenery.corals) {
      expect(terrainHeight(coral.x, coral.z), where(coral)).toBeGreaterThan(0.9);
      expect(coral.y).toBeCloseTo(terrainHeight(coral.x, coral.z), 5);
      const onRidge = ridgeDistance(coral.x, coral.z) < RIDGE.footWidth;
      expect(terrainSlopeDegrees(coral.x, coral.z), where(coral)).toBeLessThanOrEqual(onRidge ? 34 : 22);
      expect(coral.scale).toBeGreaterThanOrEqual(0.8);
      expect(coral.scale).toBeLessThanOrEqual(1.25);
    }
  });

  it("keeps corals, kelp and big rocks out of clearings, off the trails and away from every star, gem, friend and sleepy clam", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      for (const thing of tallThings(s)) {
        for (const zone of zones) expect(apart(thing, zone), `seed ${seed}: ${where(thing)}`).toBeGreaterThanOrEqual(zone.radius);
      }
      for (const coral of s.corals) expect(pathDistance(coral.x, coral.z), `seed ${seed}`).toBeGreaterThanOrEqual(3.2);
      for (const sister of s.sisters) expect(pathDistance(sister.x, sister.z), `seed ${seed}`).toBeGreaterThanOrEqual(2.2);
      for (const rock of s.rocks.filter((r) => r.solid)) expect(pathDistance(rock.x, rock.z), `seed ${seed}`).toBeGreaterThanOrEqual(2.5);
      for (const kelp of s.kelp) expect(pathDistance(kelp.x, kelp.z), `seed ${seed}`).toBeGreaterThanOrEqual(2.1);
    }
  });

  it("leaves open sand around everything Milo jumps on, so a child can see the way up", () => {
    for (const seed of SEEDS) {
      const s = generateScenery(seed);
      for (const v of VENTS) {
        for (const thing of tallThings(s)) expect(apart(thing, v), `seed ${seed}, ${v.id}`).toBeGreaterThanOrEqual(4.6);
      }
      for (const step of STEPS) {
        for (const thing of tallThings(s)) expect(apart(thing, step), `seed ${seed}, ${step.id}`).toBeGreaterThanOrEqual(step.radius + 2.2);
      }
    }
  });

  it("leaves the sunken ship lying on open sand, from the tip of its bow to its stern, and its gangplank too", () => {
    for (const seed of SEEDS) {
      for (const thing of tallThings(generateScenery(seed))) {
        expect(distanceToShip(thing), `seed ${seed}: ${where(thing)}`).toBeGreaterThanOrEqual(SHIP.halfBeam + 3);
        expect(distanceToGangplank(thing), `seed ${seed}: ${where(thing)}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("leaves the camera's first look at Milo open: nothing tall stands behind the landing place", () => {
    // The camera starts behind Milo, up to twelve steps back on an upright phone.
    const back = { x: SPAWN.x - Math.sin(SPAWN.yaw) * 12, z: SPAWN.z - Math.cos(SPAWN.yaw) * 12 };
    for (const seed of [...SEEDS, 31337]) {
      for (const thing of tallThings(generateScenery(seed))) expect(distanceToTrail([SPAWN, back], thing), `seed ${seed}`).toBeGreaterThanOrEqual(4);
    }
  });

  it("keeps every coral, every stalk of kelp, every big rock and every shadow off the four play mats, whatever the seed", () => {
    const mats = NPCS.flatMap((friend) => (friend.stage ? [friend.stage] : []));
    expect(mats.length).toBe(4);
    for (const seed of [...SEEDS, 31337]) {
      const s = generateScenery(seed);
      for (const mat of mats) {
        for (const coral of [...s.corals, ...s.sisters]) expect(coversMat(mat, grownCoral(coral)), `seed ${seed}: the ${coral.kind} coral at ${where(coral)}`).toBe(false);
        for (const kelp of s.kelp) expect(coversMat(mat, grownKelp(kelp)), `seed ${seed}: the kelp at ${where(kelp)}`).toBe(false);
        for (const rock of s.rocks.filter((r) => r.solid)) {
          expect(coversMat(mat, { x: rock.x, z: rock.z, reach: rock.scale, height: rock.scale * 1.4 }), `seed ${seed}: the rock at ${where(rock)}`).toBe(false);
        }
      }
    }
  });

  it("leaves room to walk between any two corals, and round every big rock", () => {
    const { corals } = scenery;
    const rocks = scenery.rocks.filter((r) => r.solid);
    for (let i = 0; i < corals.length; i++) {
      for (let j = i + 1; j < corals.length; j++) expect(apart(corals[i], corals[j])).toBeGreaterThanOrEqual(3.6);
    }
    for (let i = 0; i < rocks.length; i++) {
      for (let j = i + 1; j < rocks.length; j++) expect(apart(rocks[i], rocks[j])).toBeGreaterThanOrEqual(5);
      for (const tall of [...corals, ...scenery.kelp]) expect(apart(rocks[i], tall)).toBeGreaterThanOrEqual(2.4 + rocks[i].scale);
      for (const sister of scenery.sisters) expect(apart(rocks[i], sister)).toBeGreaterThanOrEqual(1.4 + rocks[i].scale);
    }
  });

  it("fills the kelp forest with kelp, whatever the seed, except in the clearing in its middle and on the trail in", () => {
    for (const seed of SEEDS) {
      const { kelp } = generateScenery(seed);
      const forest = kelp.filter(inForest);
      expect(forest.length, `seed ${seed}`).toBeGreaterThanOrEqual(55);
      expect(forest.length, `seed ${seed}`).toBeLessThanOrEqual(70);
      for (const stalk of forest) {
        expect(apart(stalk, KELP_FOREST), `seed ${seed}: ${where(stalk)}`).toBeGreaterThanOrEqual(KELP_FOREST.clearing + 0.8);
        expect(distanceToTrail(KELP_TRAIL, stalk), `seed ${seed}: ${where(stalk)}`).toBeGreaterThanOrEqual(2.1);
      }
      // Kelp on every side of the clearing, so it feels like the middle of a forest.
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const side = forest.filter((k) => (k.x - KELP_FOREST.x) * sx > 0 && (k.z - KELP_FOREST.z) * sz > 0);
        expect(side.length, `seed ${seed}, side ${sx},${sz}`).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it("leads the trail into the forest between two walls of kelp", () => {
    expect(KELP_TRAIL).toBe(PATHS[6]);
    const end = KELP_TRAIL[KELP_TRAIL.length - 1];
    expect(apart(end, KELP_FOREST)).toBeLessThan(KELP_FOREST.clearing + 1.5);
    const beside = scenery.kelp.filter((k) => distanceToTrail(KELP_TRAIL, k) < 4.5);
    expect(beside.filter((k) => k.x < KELP_FOREST.x - 0.4).length).toBeGreaterThanOrEqual(3);
    expect(beside.filter((k) => k.x > KELP_FOREST.x - 0.4).length).toBeGreaterThanOrEqual(3);
  });

  it("grows kelp as tall as a house, rooted in the sand, and never up to the top of the water", () => {
    for (const stalk of scenery.kelp) {
      expect(stalk.y).toBeCloseTo(terrainHeight(stalk.x, stalk.z), 5);
      expect(stalk.y, where(stalk)).toBeGreaterThan(0.9);
      expect(terrainSlopeDegrees(stalk.x, stalk.z), where(stalk)).toBeLessThanOrEqual(24);
      expect(KELP_SIZE.height * stalk.scale).toBeGreaterThan(5);
      // Milo can always swim over the top of it.
      expect(stalk.y + KELP_SIZE.height * stalk.scale, where(stalk)).toBeLessThan(SWIM.ceiling - 2);
    }
    for (let i = 0; i < scenery.kelp.length; i++) {
      for (let j = i + 1; j < scenery.kelp.length; j++) expect(apart(scenery.kelp[i], scenery.kelp[j])).toBeGreaterThanOrEqual(1.5);
    }
  });

  it("leaves the star in the middle of the kelp forest in open water, with the kelp all round it", () => {
    const star = STARS.find((s) => s.id === "reef-star-kelp")!;
    for (const seed of SEEDS) {
      for (const stalk of generateScenery(seed).kelp) {
        expect(apart(stalk, star) - KELP_SIZE.reach * stalk.scale, `seed ${seed}`).toBeGreaterThan(2.4);
      }
    }
  });

  it("grows only a few little stands of kelp outside the forest, well away from the play mats", () => {
    const mats = NPCS.flatMap((friend) => (friend.stage ? [friend.stage] : []));
    for (const seed of SEEDS) {
      const outside = generateScenery(seed).kelp.filter((k) => !inForest(k));
      expect(outside.length, `seed ${seed}`).toBeGreaterThanOrEqual(8);
      expect(outside.length, `seed ${seed}`).toBeLessThanOrEqual(24);
      for (const stalk of outside) {
        for (const mat of mats) expect(apart(stalk, mat), `seed ${seed}: ${where(stalk)}`).toBeGreaterThanOrEqual(16);
      }
    }
  });

  it("scatters big rocks and pebbles over the sand", () => {
    const rocks = scenery.rocks.filter((r) => r.solid);
    const pebbles = scenery.rocks.filter((r) => !r.solid);
    expect(rocks.length).toBeGreaterThanOrEqual(20);
    expect(rocks.length).toBeLessThanOrEqual(26);
    expect(pebbles.length).toBeGreaterThanOrEqual(70);
    for (const rock of scenery.rocks) {
      expect(rock.y).toBeCloseTo(terrainHeight(rock.x, rock.z), 5);
      expect(rock.squash).toBeGreaterThan(0.5);
      expect(rock.squash).toBeLessThanOrEqual(0.9);
    }
    for (const rock of rocks) {
      expect(terrainHeight(rock.x, rock.z)).toBeGreaterThan(0.9);
      expect(rock.scale).toBeGreaterThanOrEqual(0.8);
      expect(terrainSlopeDegrees(rock.x, rock.z)).toBeLessThanOrEqual(18);
      // The kelp forest is the kelp's own.
      expect(apart(rock, KELP_FOREST)).toBeGreaterThanOrEqual(KELP_FOREST.radius + 1);
    }
    for (const pebble of pebbles) expect(pebble.scale).toBeLessThanOrEqual(0.4);
  });

  it("lays seashells and starfish on the sand, in every colour, with room between them", () => {
    expect(scenery.shells.length).toBeGreaterThanOrEqual(100);
    expect(scenery.shells.length).toBeLessThanOrEqual(120);
    const shells = scenery.shells.filter((s) => s.kind === "shell");
    const starfish = scenery.shells.filter((s) => s.kind === "starfish");
    expect(shells.length).toBeGreaterThan(starfish.length);
    expect(starfish.length).toBeGreaterThanOrEqual(30);
    expect(new Set(shells.map((s) => s.tint)).size).toBe(SHELL_TINTS);
    expect(new Set(starfish.map((s) => s.tint)).size).toBe(SHELL_TINTS);
    for (const shell of scenery.shells) {
      expect(shell.y).toBeCloseTo(terrainHeight(shell.x, shell.z), 5);
      expect(shell.y).toBeGreaterThan(0.5);
      expect(terrainSlopeDegrees(shell.x, shell.z)).toBeLessThanOrEqual(24);
    }
    for (let i = 0; i < scenery.shells.length; i++) {
      for (let j = i + 1; j < scenery.shells.length; j++) expect(apart(scenery.shells[i], scenery.shells[j])).toBeGreaterThanOrEqual(1.4);
    }
    // None half under a coral, a stalk of kelp or a big rock.
    for (const shell of scenery.shells) {
      for (const thing of tallThings(scenery).filter((t) => !scenery.sisters.includes(t as CoralInstance))) expect(apart(shell, thing), where(shell)).toBeGreaterThanOrEqual(thing.scale + 0.5);
    }
  });

  it("grows sea grass in tufts, thickest round the kelp forest and Simon's nursery", () => {
    expect(scenery.grass.length).toBeGreaterThanOrEqual(120);
    expect(scenery.grass.length).toBeLessThanOrEqual(140);
    const meadows = scenery.grass.filter((g) => apart(g, KELP_FOREST) < KELP_FOREST.radius + 7 || apart(g, NURSERY) < 11);
    expect(meadows.length / scenery.grass.length).toBeGreaterThan(0.4);
    expect(scenery.grass.filter((g) => apart(g, NURSERY) < 11).length).toBeGreaterThanOrEqual(12);
    for (const tuft of scenery.grass) {
      expect(tuft.y).toBeCloseTo(terrainHeight(tuft.x, tuft.z), 5);
      expect(tuft.y).toBeGreaterThan(0.9);
      expect(terrainSlopeDegrees(tuft.x, tuft.z)).toBeLessThanOrEqual(22);
    }
    for (let i = 0; i < scenery.grass.length; i++) {
      for (let j = i + 1; j < scenery.grass.length; j++) expect(apart(scenery.grass[i], scenery.grass[j])).toBeGreaterThanOrEqual(0.95);
    }
  });

  it("keeps shells, sea grass and pebbles off the trails, the play mats and the singing shells", () => {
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
        expect(apart(thing, NURSERY), what).toBeGreaterThanOrEqual(NURSERY.radius + 0.5);
        expect(apart(thing, MUSIC_BOX), what).toBeGreaterThanOrEqual(1.2);
        expect(apart(thing, BALLOON), what).toBeGreaterThanOrEqual(1.6);
        for (const step of STEPS) expect(apart(thing, step), what).toBeGreaterThanOrEqual(step.radius + 0.5);
        for (const v of VENTS) expect(apart(thing, v), what).toBeGreaterThanOrEqual(v.capRadius + 0.7);
        for (const shell of CHIMES) expect(apart(thing, shell), what).toBeGreaterThanOrEqual(shell.radius + 0.6);
        for (const big of [...BRAIN_CORALS, ...ARCH_PILLARS, ...GIANT_ANEMONES, DEN, FINISH_FLAG, ANCHOR, CHEST, HELMET, MAST]) {
          expect(apart(thing, big), what).toBeGreaterThanOrEqual(big.radius + 0.5);
        }
        for (const little of SEAHORSES) expect(apart(thing, little), what).toBeGreaterThanOrEqual(1.4);
        for (const clam of CLAMS) expect(apart(thing, clam), what).toBeGreaterThanOrEqual(1.4);
        // Nothing pokes up through the ship's hull or its gangplank.
        expect(underHull(thing, 0.5), what).toBe(false);
        expect(distanceToGangplank(thing), what).toBeGreaterThanOrEqual(GANGPLANK.width / 2 + 0.5);
      }
    }
  });

  it("drifts jellyfish high in the water, in every colour, a little swarm of them round the star among them", () => {
    const star = STARS.find((s) => s.id === "reef-star-jellies")!;
    for (const seed of SEEDS) {
      const { jellies } = generateScenery(seed);
      expect(jellies.length, `seed ${seed}`).toBeGreaterThanOrEqual(10);
      expect(jellies.length, `seed ${seed}`).toBeLessThanOrEqual(13);
      expect(new Set(jellies.map((j) => j.tint)).size, `seed ${seed}`).toBe(JELLY_TINTS);
      expect(jellies.filter((j) => apart(j, star) < 8).length, `seed ${seed}`).toBeGreaterThanOrEqual(4);
      for (const [i, jelly] of jellies.entries()) {
        const what = `seed ${seed}: the jellyfish at ${where(jelly)}`;
        // High above Milo's head as he walks, and over the sand, not out over the deep.
        expect(terrainHeight(jelly.x, jelly.z), what).toBeGreaterThan(0.9);
        expect(jelly.y - terrainHeight(jelly.x, jelly.z), what).toBeGreaterThanOrEqual(6);
        expect(jelly.y, what).toBeLessThanOrEqual(SWIM.ceiling + 1.5);
        for (const other of jellies.slice(i + 1)) expect(Math.hypot(jelly.x - other.x, jelly.y - other.y, jelly.z - other.z), what).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("keeps the jellyfish out of the way: far from every play mat, and never in front of a star to swim up to", () => {
    const mats = NPCS.flatMap((friend) => (friend.stage ? [friend.stage] : []));
    const high = STARS.filter((s) => s.y - terrainHeight(s.x, s.z) > 5);
    expect(high.length).toBeGreaterThanOrEqual(9);
    for (const seed of [...SEEDS, 31337]) {
      for (const jelly of generateScenery(seed).jellies) {
        const what = `seed ${seed}: the jellyfish at ${where(jelly)}`;
        for (const mat of mats) expect(apart(jelly, mat), what).toBeGreaterThanOrEqual(16);
        for (const star of high) expect(Math.hypot(jelly.x - star.x, jelly.y - star.y, jelly.z - star.z), `${what} vs ${star.id}`).toBeGreaterThanOrEqual(2.6);
        expect(apart(jelly, MAST), what).toBeGreaterThanOrEqual(3);
        expect(apart(jelly, ARCH), what).toBeGreaterThanOrEqual(ARCH.span);
        // None hangs over the table corals, where Milo hops from one to the next.
        for (const table of TABLE_CORALS) expect(apart(jelly, table), what).toBeGreaterThanOrEqual(table.radius + 2);
      }
    }
  });

  it("keeps the edge of the reef bare: where the sand runs down into the deep, nothing tall stands", () => {
    for (const seed of SEEDS) {
      for (const thing of tallThings(generateScenery(seed))) expect(towardsEdge(thing), `seed ${seed}: ${where(thing)}`).toBeLessThan(0.9);
    }
  });
});

import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { bridgeDeckHeight, LOG_TOP } from "../props";
import type { BridgeSpec } from "../types";
import { WORLD } from "./config";
import {
  BIRDHOUSES,
  BRIDGES,
  buildClearZones,
  CHIME_ARC,
  CHIMES,
  EAST_STUMPS,
  FALLS,
  fallsHeight,
  FLOWERS,
  GEMS,
  GIANT_LEAVES,
  HOME,
  HUT_STUMPS,
  KAPOK,
  MOSSY_BOULDERS,
  NPCS,
  PALM_RING,
  POOL_STONES,
  PUP_BEDS,
  PUPS,
  SKY_POOL_WATER,
  STARS,
  STEPS,
  supportHeight,
  WARM_POOL,
} from "./layout";
import { HILLS, PATHS, PLATEAU, POOL, RIVER, SKY_POOL, SPAWN, STATIONS } from "./sites";
import { coastRadius, pathDistance, plateauDistance, poolDistance, riverDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const star = (id: string) => STARS.find((s) => s.id === id)!;
const gem = (id: string) => GEMS.find((g) => g.id === id)!;
const friend = (id: string) => NPCS.find((n) => n.id === id)!;
const pup = (id: string) => PUPS.find((p) => p.id === id)!;
/** 0 in the middle of the island, 1 where the land ends. */
const towardsCoast = (p: Spot) => Math.hypot(p.x, p.z) / coastRadius(Math.atan2(p.z, p.x));
const jumpHeight = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);
/** The trail behind the waterfall, along the foot of the cliff. */
const WALKWAY = PATHS[2];

/** A point `s` units along a bridge from its middle. */
function onBridge(bridge: BridgeSpec, s: number): Spot {
  return { x: bridge.x + bridge.dirX * s, z: bridge.z + bridge.dirZ * s };
}

/** True when the things stand on more than one side of a point, so it really is among them. */
function surrounds(things: readonly Spot[], middle: Spot): boolean {
  return (
    things.some((t) => t.x < middle.x) &&
    things.some((t) => t.x > middle.x) &&
    things.some((t) => t.z < middle.z) &&
    things.some((t) => t.z > middle.z)
  );
}

/** How far a point is from a trail, given as a list of points. */
function distanceToTrail(trail: readonly Spot[], p: Spot): number {
  let best = Infinity;
  for (let i = 0; i < trail.length - 1; i++) {
    const a = trail[i];
    const b = trail[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t)));
  }
  return best;
}

describe("the waterfall", () => {
  it("leaps off the south rim of the plateau, straight up from the plunge pool", () => {
    expect(FALLS.x).toBe(PLATEAU.x);
    expect(FALLS.x).toBe(POOL.x);
    expect(FALLS.z).toBeCloseTo(PLATEAU.z + PLATEAU.topRadius, 5);
    expect(FALLS.y).toBeCloseTo(terrainHeight(PLATEAU.x, PLATEAU.z), 1);
    expect(fallsHeight(FALLS.z)).toBeCloseTo(FALLS.y, 5);
  });

  it("lands in the water of the plunge pool, at the water's surface", () => {
    expect(fallsHeight(FALLS.landZ)).toBeCloseTo(WORLD.seaLevel, 5);
    for (const x of [FALLS.x - FALLS.width / 2, FALLS.x, FALLS.x + FALLS.width / 2]) {
      expect(terrainHeight(x, FALLS.landZ), `${x}`).toBeLessThan(WORLD.seaLevel - 0.3);
    }
    expect(poolDistance(FALLS.x, FALLS.landZ)).toBeLessThan(POOL.radius - 2);
  });

  it("falls in a curve, lower at every step away from the cliff", () => {
    let previous = Infinity;
    for (let z = FALLS.z; z <= FALLS.landZ; z += 0.5) {
      const y = fallsHeight(z);
      expect(y, `${z}`).toBeLessThanOrEqual(previous);
      previous = y;
    }
  });

  it("stays clear of the cliff all the way down, across its whole width", () => {
    for (let z = FALLS.z + 0.5; z <= FALLS.landZ; z += 0.25) {
      for (const x of [FALLS.x - FALLS.width / 2, FALLS.x, FALLS.x + FALLS.width / 2]) {
        expect(fallsHeight(z) - terrainHeight(x, z), `${x}, ${z}`).toBeGreaterThan(0.1);
      }
    }
  });

  it("passes high over the path behind it, so Milo walks underneath with room to spare", () => {
    for (let x = FALLS.x - FALLS.width / 2; x <= FALLS.x + FALLS.width / 2; x += 0.5) {
      // Where the path runs under this part of the falling water.
      let z = WALKWAY[0].z;
      for (let i = 0; i < WALKWAY.length - 1; i++) {
        const a = WALKWAY[i];
        const b = WALKWAY[i + 1];
        if (x >= a.x && x <= b.x) z = a.z + ((b.z - a.z) * (x - a.x)) / (b.x - a.x);
      }
      expect(fallsHeight(z) - terrainHeight(x, z), `${x}`).toBeGreaterThan(3);
    }
  });

  it("is fed by the little pool on top of the plateau, just behind the rim", () => {
    expect(SKY_POOL_WATER.x).toBe(FALLS.x);
    expect(FALLS.z - SKY_POOL_WATER.z).toBeGreaterThan(SKY_POOL_WATER.radius);
    expect(FALLS.z - SKY_POOL_WATER.z).toBeLessThan(SKY_POOL_WATER.radius + 3);
    // Its water lies in its dip: over the bottom, just below the ground round it.
    expect(SKY_POOL_WATER.y - terrainHeight(SKY_POOL.x, SKY_POOL.z)).toBeGreaterThan(0.2);
    expect(FALLS.y - SKY_POOL_WATER.y).toBeGreaterThan(0);
    expect(FALLS.y - SKY_POOL_WATER.y).toBeLessThan(0.3);
  });
});

describe("the two rope bridges", () => {
  it("carries the trail to Fern over the river, and the trail from Lulu to Sasha further down", () => {
    expect(BRIDGES.map((b) => b.id)).toEqual(["fern-bridge", "sasha-bridge"]);
    const [fern, sasha] = BRIDGES;
    expect(distanceToTrail(PATHS[5], fern)).toBeLessThan(0.8);
    expect(distanceToTrail(PATHS[10], sasha)).toBeLessThan(0.8);
    expect(sasha.x).toBeGreaterThan(fern.x + 20);
  });

  it("spans the river from one dry bank to the other, square across it", () => {
    for (const b of BRIDGES) {
      expect(riverDistance(b.x, b.z), b.id).toBeLessThan(0.5);
      expect(b.length / 2, b.id).toBeGreaterThanOrEqual(RIVER.halfWidth + RIVER.bank);
      for (const end of [-1, 1]) {
        const p = onBridge(b, (b.length / 2) * end);
        expect(terrainHeight(p.x, p.z), `${b.id} end ${end}`).toBeGreaterThan(0.9);
        // The trail meets the bridge at both of its ends.
        expect(pathDistance(p.x, p.z), `${b.id} end ${end}`).toBeLessThan(1);
      }
    }
  });

  it("sags a little in the middle, like a rope bridge, but stays well above the water", () => {
    for (const b of BRIDGES) {
      expect(b.arch, b.id).toBeLessThan(0);
      const middle = bridgeDeckHeight(b, 0.5);
      expect(middle, b.id).toBeLessThan((bridgeDeckHeight(b, 0) + bridgeDeckHeight(b, 1)) / 2);
      expect(middle - WORLD.seaLevel, b.id).toBeGreaterThan(0.8);
    }
  });

  it("holds a star above the middle of each deck", () => {
    for (const [b, id] of [
      [BRIDGES[0], "jungle-star-fern-bridge"],
      [BRIDGES[1], "jungle-star-sasha-bridge"],
    ] as const) {
      const s = star(id);
      expect(apart(s, b)).toBeLessThan(0.01);
      expect(s.y - bridgeDeckHeight(b, 0.5)).toBeGreaterThan(0.8);
      expect(s.y - bridgeDeckHeight(b, 0.5)).toBeLessThan(1.6);
    }
  });
});

describe("tree stumps and stepping stones", () => {
  it("has two flights of tree stumps, each one a hop higher than the last", () => {
    for (const flight of [HUT_STUMPS, EAST_STUMPS]) {
      let previous = flight[0].y;
      for (const step of flight) {
        const top = step.y + step.height;
        expect(top - previous, step.id).toBeGreaterThan(0.5);
        expect(top - previous, step.id).toBeLessThan(jumpHeight * 0.75);
        previous = top;
      }
      for (let i = 1; i < flight.length; i++) {
        expect(apart(flight[i], flight[i - 1]), flight[i].id).toBeLessThan(2.6);
        expect(apart(flight[i], flight[i - 1]), flight[i].id).toBeGreaterThan(flight[i].radius * 2);
      }
    }
    expect(HUT_STUMPS).toHaveLength(4);
    expect(EAST_STUMPS).toHaveLength(3);
  });

  it("stands the stumps on dry, level ground, well away from the water and the play mats", () => {
    for (const step of [...HUT_STUMPS, ...EAST_STUMPS]) {
      expect(step.y, step.id).toBeGreaterThan(1);
      expect(terrainSlopeDegrees(step.x, step.z), step.id).toBeLessThan(6);
      expect(riverDistance(step.x, step.z), step.id).toBeGreaterThan(RIVER.halfWidth + RIVER.bank + 3);
      expect(poolDistance(step.x, step.z), step.id).toBeGreaterThan(POOL.radius + POOL.bank + 3);
      for (const npc of NPCS) if (npc.stage) expect(apart(step, npc.stage), `${step.id} vs ${npc.id}`).toBeGreaterThan(10);
    }
  });

  it("puts the first flight a short walk from the hut, with a star above its tallest stump", () => {
    expect(apart(HUT_STUMPS[0], SPAWN)).toBeLessThan(20);
    const top = HUT_STUMPS[HUT_STUMPS.length - 1];
    const s = star("jungle-star-stumps");
    expect(apart(s, top)).toBeLessThan(0.01);
    expect(s.y).toBeGreaterThan(top.y + top.height + 1);
  });

  it("leaves a gem on top of the tallest stump in the east, past Sasha", () => {
    const top = EAST_STUMPS[EAST_STUMPS.length - 1];
    const g = gem("jungle-gem-stumps");
    expect(apart(g, top)).toBeLessThan(0.01);
    expect(g.y - (top.y + top.height)).toBeGreaterThan(0.5);
    expect(g.y - (top.y + top.height)).toBeLessThan(1.2);
    expect(top.x).toBeGreaterThan(STATIONS.sasha.x);
  });

  it("lays stepping stones from the bank of the plunge pool to its middle, just above the water", () => {
    expect(POOL_STONES).toHaveLength(5);
    expect(terrainHeight(POOL_STONES[0].x, POOL_STONES[0].z) + 0.8).toBeGreaterThan(WORLD.seaLevel);
    for (const stone of POOL_STONES) {
      const top = stone.y + stone.height;
      expect(top, stone.id).toBeCloseTo(WORLD.seaLevel + 0.32, 5);
      expect(stone.height, stone.id).toBeGreaterThan(0);
    }
    for (let i = 1; i < POOL_STONES.length; i++) {
      expect(apart(POOL_STONES[i], POOL_STONES[i - 1])).toBeLessThan(2);
      expect(poolDistance(POOL_STONES[i].x, POOL_STONES[i].z)).toBeLessThan(poolDistance(POOL_STONES[i - 1].x, POOL_STONES[i - 1].z));
    }
    expect(apart(POOL_STONES[POOL_STONES.length - 1], POOL)).toBeLessThan(0.01);
    // Away from where the river leaves the pool, and from where the waterfall lands.
    for (const stone of POOL_STONES.slice(0, 2)) expect(riverDistance(stone.x, stone.z), stone.id).toBeGreaterThan(5);
    for (const stone of POOL_STONES) expect(apart(stone, { x: FALLS.x, z: FALLS.landZ }), stone.id).toBeGreaterThan(FALLS.width / 2);
  });

  it("floats a star over the last stepping stone, in the middle of the plunge pool", () => {
    const s = star("jungle-star-pool");
    const last = POOL_STONES[POOL_STONES.length - 1];
    expect(apart(s, last)).toBeLessThan(0.01);
    expect(s.y).toBeGreaterThan(last.y + last.height + 1);
  });

  it("lists the tall stumps before the low stepping stones, so no step ever asks for more than one hop", () => {
    expect(STEPS.map((s) => s.id)).toEqual([...HUT_STUMPS, ...EAST_STUMPS, ...POOL_STONES].map((s) => s.id));
  });
});

describe("giant bouncy flowers", () => {
  it("grows four, on level ground away from the river and the plunge pool", () => {
    expect(FLOWERS).toHaveLength(4);
    for (const f of FLOWERS) {
      expect(terrainSlopeDegrees(f.x, f.z), f.id).toBeLessThan(6);
      expect(riverDistance(f.x, f.z), f.id).toBeGreaterThan(RIVER.halfWidth + RIVER.bank + 1.5);
      expect(poolDistance(f.x, f.z), f.id).toBeGreaterThan(POOL.radius + POOL.bank + 1.5);
    }
  });

  it("grows one near the hut, where Milo learns to bounce", () => {
    const home = FLOWERS.find((f) => f.id === "flower-home")!;
    expect(apart(home, SPAWN)).toBeLessThan(14);
  });

  it("grows one on top of the plateau, beside Toby's clearing", () => {
    const top = FLOWERS.find((f) => f.id === "flower-plateau")!;
    expect(plateauDistance(top.x, top.z) + top.capRadius).toBeLessThan(PLATEAU.topRadius - 1);
    expect(apart(top, STATIONS.toby)).toBeGreaterThan(STATIONS.toby.inner + top.capRadius);
    expect(top.y).toBeGreaterThan(PLATEAU.height + 1);
  });

  it("hangs a star high above every flower: too high for a jump, just right for a bounce", () => {
    for (const f of FLOWERS) {
      const s = STARS.find((st) => apart(st, f) < 0.01);
      expect(s, f.id).toBeDefined();
      // A jump from the ground beside the flower falls well short; a bounce off it gets there.
      const jumpApex = f.y + PLAYER.centerHeight + jumpHeight;
      const bounceApex = f.y + f.capHeight + PLAYER.centerHeight + (f.bounceSpeed * f.bounceSpeed) / (2 * PLAYER.gravity);
      expect(s!.y - jumpApex, f.id).toBeGreaterThan(PLAYER.collectRadius);
      expect(s!.y, f.id).toBeLessThan(bounceApex + PLAYER.collectRadius * 0.8);
    }
  });
});

describe("the singing logs", () => {
  const station = STATIONS.chimes;

  it("lays eight in an arc, their notes rising from west to east", () => {
    expect(CHIMES).toHaveLength(8);
    CHIMES.forEach((log, note) => expect(log.note).toBe(note));
    for (let i = 1; i < CHIMES.length; i++) expect(CHIMES[i].x).toBeGreaterThan(CHIMES[i - 1].x);
    for (const log of CHIMES) expect(log.z).toBeLessThanOrEqual(CHIME_ARC.z + 0.001);
  });

  it("spaces them one step apart, so walking along the arc plays them one by one", () => {
    for (let i = 1; i < CHIMES.length; i++) {
      const gap = apart(CHIMES[i], CHIMES[i - 1]);
      expect(gap).toBeGreaterThan(CHIMES[i].radius * 2);
      expect(gap).toBeLessThan(2.6);
    }
  });

  it("keeps every log on the flat ground of the clearing", () => {
    for (const log of CHIMES) {
      expect(apart(log, station), log.id).toBeLessThan(station.inner - log.radius);
      expect(log.y, log.id).toBeCloseTo(station.height, 1);
    }
  });

  it("points every log at the middle of the arc, like the keys of a xylophone, the longest log singing the lowest note", () => {
    for (const log of CHIMES) {
      // Along the log, as it lies after its turn round the upright.
      const along = { x: Math.cos(log.yaw ?? 0), z: -Math.sin(log.yaw ?? 0) };
      const out = { x: log.x - CHIME_ARC.x, z: log.z - CHIME_ARC.z };
      const length = Math.hypot(out.x, out.z);
      expect(Math.abs(along.x * out.x + along.z * out.z) / length, log.id).toBeCloseTo(1, 3);
    }
    for (let i = 1; i < CHIMES.length; i++) expect(CHIMES[i].stretch!, CHIMES[i].id).toBeLessThan(CHIMES[i - 1].stretch!);
    for (const log of CHIMES) {
      expect(log.stretch!, log.id).toBeGreaterThan(0.8);
      expect(log.stretch!, log.id).toBeLessThan(1.2);
    }
  });

  it("stands every log up out of the grass, for Milo to climb onto", () => {
    expect(LOG_TOP).toBeGreaterThan(0.18);
    for (const log of CHIMES) expect(log.top, log.id).toBe(LOG_TOP);
  });

  it("floats a star in the middle of the arc, clear of every log", () => {
    const s = star("jungle-star-logs");
    expect(apart(s, CHIME_ARC)).toBeLessThan(0.01);
    for (const log of CHIMES) expect(apart(s, log), log.id).toBeGreaterThan(log.radius + 1.5);
  });
});

describe("landmarks", () => {
  it("has the five jungle friends, each standing in their own clearing", () => {
    expect(NPCS.map((n) => n.id)).toEqual(["lulu", "cleo", "toby", "fern", "sasha"]);
    expect(NPCS.map((n) => n.species)).toEqual(["capybara", "chameleon", "toucan", "frog", "sloth"]);
    for (const npc of NPCS) {
      const station = STATIONS[npc.id as keyof typeof STATIONS];
      expect(apart(npc, station), npc.id).toBeLessThan(station.inner);
    }
  });

  it("puts Toby on top of the plateau and everyone else down on the jungle floor", () => {
    expect(plateauDistance(friend("toby").x, friend("toby").z)).toBeLessThan(PLATEAU.topRadius);
    for (const npc of NPCS) {
      if (npc.id === "toby") continue;
      expect(npc.y, npc.id).toBeLessThan(2.5);
    }
    expect(friend("toby").y).toBeGreaterThan(PLATEAU.height + 1);
  });

  it("lays Lulu's warm pool beside her, on the flat ground of her clearing, with a place in it for every pup", () => {
    const lulu = friend("lulu");
    expect(apart(WARM_POOL, lulu)).toBeGreaterThan(WARM_POOL.radius + 1);
    expect(apart(WARM_POOL, lulu)).toBeLessThan(WARM_POOL.radius + 3);
    expect(apart(WARM_POOL, STATIONS.lulu) + WARM_POOL.radius).toBeLessThan(STATIONS.lulu.inner + 0.5);
    expect(terrainSlopeDegrees(WARM_POOL.x, WARM_POOL.z)).toBeLessThan(2);
    expect(PUP_BEDS).toHaveLength(PUPS.length);
    for (const bed of PUP_BEDS) expect(apart(bed, WARM_POOL)).toBeLessThan(WARM_POOL.radius - 0.6);
    for (let i = 0; i < PUP_BEDS.length; i++) {
      for (let j = i + 1; j < PUP_BEDS.length; j++) expect(apart(PUP_BEDS[i], PUP_BEDS[j])).toBeGreaterThan(0.9);
    }
  });

  it("turns Lulu towards the trail that brings Milo to her", () => {
    const lulu = friend("lulu");
    const trailEnd = PATHS[7][PATHS[7].length - 1];
    const facing = { x: lulu.x + Math.sin(lulu.yaw), z: lulu.z + Math.cos(lulu.yaw) };
    expect(apart(facing, trailEnd)).toBeLessThan(apart(lulu, trailEnd));
  });

  it("stands the hut on stilts on dry ground beside the start, off the trail", () => {
    expect(HOME.y).toBeGreaterThan(1);
    expect(apart(HOME, SPAWN)).toBeLessThan(9);
    expect(pathDistance(HOME.x, HOME.z)).toBeGreaterThan(HOME.radius + 1);
  });

  it("grows the great kapok tree beside the main trail to the falls, with a gem among its roots", () => {
    expect(distanceToTrail(PATHS[0], KAPOK)).toBeGreaterThan(KAPOK.trunkRadius + 3);
    expect(distanceToTrail(PATHS[0], KAPOK)).toBeLessThan(KAPOK.reach + 6);
    expect(riverDistance(KAPOK.x, KAPOK.z)).toBeGreaterThan(RIVER.halfWidth + RIVER.bank + KAPOK.reach);
    expect(poolDistance(KAPOK.x, KAPOK.z)).toBeGreaterThan(POOL.radius + POOL.bank + KAPOK.reach);
    expect(terrainSlopeDegrees(KAPOK.x, KAPOK.z)).toBeLessThan(6);
    const g = gem("jungle-gem-kapok");
    expect(apart(g, KAPOK)).toBeGreaterThan(KAPOK.trunkRadius + 0.8);
    expect(apart(g, KAPOK)).toBeLessThan(KAPOK.reach);
  });

  it("makes the kapok the tallest tree in the jungle", () => {
    expect(KAPOK.height).toBeGreaterThan(10);
    expect(KAPOK.reach).toBeGreaterThan(5);
  });

  it("huddles mossy boulders round a gem, near Cleo", () => {
    const g = gem("jungle-gem-boulders");
    expect(surrounds(MOSSY_BOULDERS, g)).toBe(true);
    for (const b of MOSSY_BOULDERS) {
      expect(apart(b, g) - b.radius, b.id).toBeGreaterThan(1);
      expect(b.height, b.id).toBeGreaterThan(1.4);
      expect(terrainSlopeDegrees(b.x, b.z), b.id).toBeLessThan(10);
    }
    const nearest = NPCS.reduce((a, b) => (apart(g, a) <= apart(g, b) ? a : b));
    expect(nearest.id).toBe("cleo");
  });

  it("plants a ring of palm trees west of the waterfall, round a star, on dry ground", () => {
    const s = star("jungle-star-palms");
    expect(apart(s, PALM_RING)).toBeLessThan(0.01);
    expect(PALM_RING.x).toBeLessThan(FALLS.x - 20);
    expect(terrainSlopeDegrees(PALM_RING.x, PALM_RING.z)).toBeLessThan(6);
    for (let a = 0; a < PALM_RING.trees; a++) {
      const angle = PALM_RING.turn + (a * 2 * Math.PI) / PALM_RING.trees;
      const x = PALM_RING.x + Math.cos(angle) * PALM_RING.radius;
      const z = PALM_RING.z + Math.sin(angle) * PALM_RING.radius;
      expect(terrainHeight(x, z), `${a}`).toBeGreaterThan(1);
    }
    expect(plateauDistance(PALM_RING.x, PALM_RING.z)).toBeGreaterThan(PLATEAU.topRadius + PLATEAU.run);
  });

  it("grows giant leaves past Fern, round the star that hides there", () => {
    const s = star("jungle-star-leaves");
    expect(surrounds(GIANT_LEAVES, s)).toBe(true);
    for (const c of GIANT_LEAVES) {
      expect(apart(c, s), c.id).toBeGreaterThan(1.8);
      expect(apart(c, s), c.id).toBeLessThan(4.5);
      expect(terrainSlopeDegrees(c.x, c.z), c.id).toBeLessThan(10);
    }
    expect(s.z).toBeLessThan(STATIONS.fern.z - STATIONS.fern.inner);
  });
});

describe("stars all over the jungle", () => {
  it("puts one on top of each little hill", () => {
    for (const [hill, id] of [
      [HILLS[0], "jungle-star-lookout"],
      [HILLS[1], "jungle-star-sunrise"],
    ] as const) {
      expect(apart(star(id), hill)).toBeLessThan(0.01);
    }
  });

  it("puts one on each of the four shores", () => {
    const shores = ["jungle-star-south-shore", "jungle-star-east-shore", "jungle-star-west-shore", "jungle-star-north-shore"].map(star);
    for (const s of shores) {
      expect(towardsCoast(s), s.id).toBeGreaterThan(0.78);
      expect(terrainHeight(s.x, s.z), s.id).toBeGreaterThan(0.3);
    }
    const [south, east, west, north] = shores;
    expect(south.z).toBeGreaterThan(55);
    expect(east.x).toBeGreaterThan(55);
    expect(west.x).toBeLessThan(-55);
    expect(north.z).toBeLessThan(-55);
  });

  it("hides one behind the waterfall, on the path right under the falling water", () => {
    const s = star("jungle-star-behind-falls");
    expect(Math.abs(s.x - FALLS.x)).toBeLessThan(0.5);
    expect(pathDistance(s.x, s.z)).toBeLessThan(0.5);
    // Low enough to collect by walking, with the water well over Milo's head.
    expect(s.y - terrainHeight(s.x, s.z)).toBeLessThan(PLAYER.centerHeight + PLAYER.collectRadius);
    expect(fallsHeight(s.z) - s.y).toBeGreaterThan(1.5);
  });

  it("floats one over the little pool on top of the plateau", () => {
    const s = star("jungle-star-sky-pool");
    expect(apart(s, SKY_POOL)).toBeLessThan(0.01);
    expect(s.y - SKY_POOL_WATER.y).toBeGreaterThan(0.5);
    expect(s.y - terrainHeight(s.x, s.z)).toBeLessThan(PLAYER.centerHeight + PLAYER.collectRadius);
  });
});

describe("the gem hunt", () => {
  it("hides eight gems, each in a place with a name", () => {
    expect(GEMS.map((g) => g.id)).toEqual([
      "jungle-gem-hut",
      "jungle-gem-boulders",
      "jungle-gem-kapok",
      "jungle-gem-stumps",
      "jungle-gem-beach",
      "jungle-gem-river",
      "jungle-gem-warm-pool",
      "jungle-gem-plateau",
    ]);
  });

  it("hangs every gem low enough to pick up by walking into it", () => {
    for (const g of GEMS) {
      const floor = supportHeight(g.x, g.z);
      expect(g.y - floor, g.id).toBeGreaterThan(0.5);
      expect(g.y - floor, g.id).toBeLessThan(PLAYER.centerHeight + PLAYER.collectRadius * 0.6);
    }
  });

  it("tucks one behind the hut on stilts, out of sight from the start", () => {
    const g = gem("jungle-gem-hut");
    expect(g.z).toBeGreaterThan(HOME.z);
    expect(apart(g, HOME)).toBeLessThan(HOME.radius + 3);
    // Seen from the start, the hut stands between Milo and the gem.
    const toHut = Math.atan2(HOME.x - SPAWN.x, HOME.z - SPAWN.z);
    const toGem = Math.atan2(g.x - SPAWN.x, g.z - SPAWN.z);
    expect(Math.abs(toHut - toGem)).toBeLessThan(0.5);
    expect(apart(g, SPAWN)).toBeGreaterThan(apart(HOME, SPAWN));
  });

  it("drops one in the shallows where the river runs into the sea", () => {
    const g = gem("jungle-gem-river");
    expect(riverDistance(g.x, g.z)).toBeLessThan(RIVER.halfWidth + 1);
    expect(towardsCoast(g)).toBeGreaterThan(0.85);
    expect(terrainHeight(g.x, g.z)).toBeGreaterThan(WORLD.deepWaterLimit);
  });

  it("hides one on the little beach behind the plateau", () => {
    const g = gem("jungle-gem-beach");
    expect(towardsCoast(g)).toBeGreaterThan(0.8);
    expect(g.z).toBeLessThan(PLATEAU.z - PLATEAU.topRadius - 10);
    expect(terrainHeight(g.x, g.z)).toBeGreaterThan(0.3);
  });

  it("lays one beside Lulu's warm pool, outside it", () => {
    const g = gem("jungle-gem-warm-pool");
    expect(apart(g, WARM_POOL) - WARM_POOL.radius).toBeGreaterThan(0.5);
    expect(apart(g, WARM_POOL) - WARM_POOL.radius).toBeLessThan(2);
  });

  it("leaves one on top of the plateau, behind Toby", () => {
    const g = gem("jungle-gem-plateau");
    expect(plateauDistance(g.x, g.z)).toBeLessThan(PLATEAU.topRadius - 0.5);
    expect(g.z).toBeLessThan(friend("toby").z);
  });
});

describe("the places Lulu's pups wander to", () => {
  it("names her five pups", () => {
    expect(PUPS.map((p) => p.name)).toEqual(["Splish", "Splash", "Drip", "Drop", "Sploosh"]);
  });

  it("keeps them all out of the water, with nothing standing on top of them", () => {
    for (const p of PUPS) {
      expect(terrainHeight(p.x, p.z), p.id).toBeGreaterThan(0.8);
      expect(supportHeight(p.x, p.z), p.id).toBeCloseTo(terrainHeight(p.x, p.z), 5);
      for (const b of MOSSY_BOULDERS) expect(apart(p, b), `${p.id} vs ${b.id}`).toBeGreaterThan(b.radius + 1);
      for (const f of FLOWERS) expect(apart(p, f), `${p.id} vs ${f.id}`).toBeGreaterThan(f.capRadius + 1.5);
      for (const c of GIANT_LEAVES) expect(apart(p, c), `${p.id} vs ${c.id}`).toBeGreaterThan(1.9 * c.scale);
      expect(apart(p, KAPOK), p.id).toBeGreaterThan(KAPOK.trunkRadius + 2);
    }
  });

  it("lets Splish climb all the way up the plateau", () => {
    const splish = pup("splish");
    expect(plateauDistance(splish.x, splish.z)).toBeLessThan(PLATEAU.topRadius - 1);
  });

  it("lets Splash listen at the singing logs", () => {
    const splash = pup("splash");
    expect(apart(splash, STATIONS.chimes)).toBeLessThan(STATIONS.chimes.inner + 3);
    for (const log of CHIMES) expect(apart(splash, log), log.id).toBeGreaterThan(log.radius + 1.2);
  });

  it("lets Drip watch the waterfall from the edge of the plunge pool", () => {
    const drip = pup("drip");
    expect(poolDistance(drip.x, drip.z)).toBeLessThan(POOL.radius + POOL.bank + 1);
  });

  it("hides Drop among the giant leaves", () => {
    const drop = pup("drop");
    expect(Math.min(...GIANT_LEAVES.map((c) => apart(c, drop)))).toBeLessThan(3);
  });

  it("lets Sploosh play on the beach behind the hut", () => {
    const sploosh = pup("sploosh");
    expect(sploosh.z).toBeGreaterThan(HOME.z + 3);
    expect(towardsCoast(sploosh)).toBeGreaterThan(0.78);
  });
});

describe("keep-clear zones", () => {
  const zones = buildClearZones();
  const covered = (p: Spot, radius: number) => zones.some((z) => apart(z, p) + radius <= z.radius + 0.001);

  it("keep trees, bushes and rocks off the warm pool, the kapok, the boulders and the giant leaves", () => {
    expect(covered(WARM_POOL, WARM_POOL.radius)).toBe(true);
    expect(covered(KAPOK, KAPOK.reach)).toBe(true);
    for (const b of MOSSY_BOULDERS) expect(covered(b, b.radius), b.id).toBe(true);
    for (const c of GIANT_LEAVES) expect(covered(c, 1.2), c.id).toBe(true);
  });

  it("keep the singing logs, the palm ring, the sky pool and both ends of each bridge open", () => {
    for (const log of CHIMES) expect(covered(log, log.radius), log.id).toBe(true);
    expect(covered(PALM_RING, PALM_RING.radius)).toBe(true);
    expect(covered(SKY_POOL, SKY_POOL.radius + 1)).toBe(true);
    for (const b of BRIDGES) {
      for (const end of [-1, 1]) expect(covered(onBridge(b, (b.length / 2 + 1) * end), 1.5), `${b.id} ${end}`).toBe(true);
    }
  });

  it("keep the cliff under the waterfall and the path behind it open, so the water is seen from all round", () => {
    for (let z = FALLS.z; z <= FALLS.landZ; z += 0.5) expect(covered({ x: FALLS.x, z }, FALLS.width / 2), `${z}`).toBe(true);
    for (const p of WALKWAY) expect(covered(p, 2), `${p.x}`).toBe(true);
  });

  it("leave open ground around everything Milo climbs, bounces on, collects or hangs up", () => {
    for (const thing of [...HUT_STUMPS, ...EAST_STUMPS, ...FLOWERS]) expect(covered(thing, 3), thing.id).toBe(true);
    for (const thing of [...STARS, ...GEMS, ...PUPS]) expect(covered(thing, 1.5), thing.id).toBe(true);
    for (const house of BIRDHOUSES) expect(covered(house, 3), house.id).toBe(true);
  });
});

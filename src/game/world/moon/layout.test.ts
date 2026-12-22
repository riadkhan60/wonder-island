import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { bounceHeightIn, jumpHeightIn } from "@/game/logic/locomotion";
import { coversMat } from "../matView";
import { GRAVITY, WORLD } from "./config";
import {
  buildClearZones,
  BUGGY,
  CHIME_ARC,
  CHIMES,
  DISH,
  EAST_TOWER,
  FLAG,
  FLOAT_HEIGHT,
  GEMS,
  GIANT_CRYSTALS,
  HOME,
  HOME_TOWER,
  LAUNCH_PADS,
  MICE,
  MOON_ROCKS,
  NPCS,
  PICNIC,
  PICNIC_PLACES,
  POOL_STONES,
  SPOON,
  STANDING_STONES,
  STARS,
  STEPS,
  STONE_RING,
  supportHeight,
  TELESCOPE,
  TOWERS,
  TRAMPOLINES,
} from "./layout";
import { BIG_CRATER, CRATERS, HILLS, PATHS, POOL, SPAWN, STATIONS } from "./sites";
import { coastRadius, craterDistance, pathDistance, poolDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const star = (id: string) => STARS.find((s) => s.id === id)!;
const gem = (id: string) => GEMS.find((g) => g.id === id)!;
const friend = (id: string) => NPCS.find((n) => n.id === id)!;
const mouse = (id: string) => MICE.find((m) => m.id === id)!;
const crater = (id: string) => CRATERS.find((c) => c.id === id)!;
/** 0 in the middle of the moon, 1 where the land ends. */
const towardsCoast = (p: Spot) => Math.hypot(p.x, p.z) / coastRadius(Math.atan2(p.z, p.x));

/** The moon pulls half as hard as the islands do. */
const MOON = { gravity: GRAVITY };
const moonJump = jumpHeightIn(MOON);
const homeJump = jumpHeightIn({});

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

describe("low gravity", () => {
  it("lets Milo jump twice as high as at home", () => {
    expect(GRAVITY).toBe(0.5);
    expect(moonJump / homeJump).toBeCloseTo(2, 5);
  });
});

describe("moon towers and stepping stones", () => {
  type Tower = (typeof TOWERS)[number];
  const tops = (tower: Tower) => tower.map((tier) => tier.y + tier.height);

  /** The lowest and the highest ground Milo might stand on at the foot of a tower, all the way round it. */
  function groundRound(tower: Tower): { lowest: number; highest: number } {
    const [base] = tower;
    let lowest = Infinity;
    let highest = -Infinity;
    for (let out = 0; out <= 2; out += 0.5) {
      for (let turn = 0; turn < 24; turn++) {
        const angle = (turn / 24) * Math.PI * 2;
        const ground = terrainHeight(base.x + Math.cos(angle) * (base.radius + out), base.z + Math.sin(angle) * (base.radius + out));
        lowest = Math.min(lowest, ground);
        highest = Math.max(highest, ground);
      }
    }
    return { lowest, highest };
  }

  it("has two round towers of three tiers, each tier a big, floaty hop higher than the last", () => {
    expect(TOWERS).toEqual([HOME_TOWER, EAST_TOWER]);
    for (const tower of TOWERS) {
      expect(tower).toHaveLength(3);
      const [base] = tower;
      let previous = base.y;
      for (const tier of tower) {
        // One middle and one foot for the whole tower.
        expect(apart(tier, base), tier.id).toBeLessThan(0.001);
        expect(tier.y, tier.id).toBeCloseTo(base.y, 5);
        const top = tier.y + tier.height;
        // Too tall a step for a jump at home: up here it is an easy one.
        expect(top - previous, tier.id).toBeGreaterThan(homeJump * 1.2);
        expect(top - previous, tier.id).toBeLessThan(moonJump * 0.7);
        previous = top;
      }
    }
  });

  it("makes every tier a ledge all the way round the next one, wide enough to land on from any side", () => {
    for (const tower of TOWERS) {
      for (let i = 0; i < tower.length; i++) {
        const inside = tower[i + 1]?.radius ?? 0;
        expect(tower[i].radius - inside, tower[i].id).toBeGreaterThanOrEqual(PLAYER.radius * 3.5);
        expect(tower[i].radius - inside, tower[i].id).toBeLessThanOrEqual(2);
      }
    }
  });

  it("makes the tier after the next one a wall, so however far Milo floats he goes up one tier at a time", () => {
    // Pushing against a ledge rolls Milo up over its rim, which lifts him by as much as his own roundness. Allow for that, and a little more.
    const reach = moonJump + PLAYER.radius + 0.4;
    for (const tower of TOWERS) {
      const { lowest, highest } = groundRound(tower);
      const heights = tops(tower);
      // From the ground, wherever he stands: the first tier is an easy hop, the second is a wall.
      expect(heights[0] - lowest, tower[0].id).toBeLessThan(moonJump - 0.6);
      expect(heights[1] - highest, tower[1].id).toBeGreaterThan(reach);
      // From each tier: the same.
      for (let i = 0; i + 2 < heights.length; i++) expect(heights[i + 2] - heights[i], tower[i + 2].id).toBeGreaterThan(reach);
    }
  });

  it("stands the towers on dry, level ground, well away from the pool, the trails and the play mats", () => {
    for (const tower of TOWERS) {
      const [base] = tower;
      expect(base.y, base.id).toBeGreaterThan(1);
      const { lowest, highest } = groundRound(tower);
      // The foot of a tower goes half a step into the dust: the ground never drops away from it, nor rises far up its side.
      expect(base.y - lowest, base.id).toBeLessThan(0.3);
      expect(highest - base.y, base.id).toBeLessThan(0.3);
      expect(poolDistance(base.x, base.z), base.id).toBeGreaterThan(POOL.radius + POOL.bank + base.radius + 3);
      expect(pathDistance(base.x, base.z), base.id).toBeGreaterThan(base.radius + 2);
      expect(craterDistance(base.x, base.z), base.id).toBeGreaterThan(BIG_CRATER.footRadius + base.radius);
      for (const c of CRATERS) expect(apart(base, c), `${base.id} vs ${c.id}`).toBeGreaterThan(c.radius + base.radius + 2);
      for (const npc of NPCS) if (npc.stage) expect(apart(base, npc.stage), `${base.id} vs ${npc.id}`).toBeGreaterThan(10 + base.radius);
      for (const t of TRAMPOLINES) expect(apart(base, t), `${base.id} vs ${t.id}`).toBeGreaterThan(base.radius + t.capRadius + 2);
    }
  });

  it("puts the first tower a short walk from the rocket, with a star just above its top", () => {
    expect(apart(HOME_TOWER[0], SPAWN)).toBeLessThan(22);
    const top = HOME_TOWER[HOME_TOWER.length - 1];
    const s = star("moon-star-tower");
    expect(apart(s, top)).toBeLessThan(0.01);
    // Above Milo's head when he stands on the top, and low enough to catch as he floats over it.
    expect(s.y - (top.y + top.height)).toBeGreaterThan(1);
    expect(s.y - (top.y + top.height)).toBeLessThan(PLAYER.centerHeight + PLAYER.collectRadius - 0.4);
  });

  it("leaves a gem on top of the tower in the east, past Dusty", () => {
    const top = EAST_TOWER[EAST_TOWER.length - 1];
    const g = gem("moon-gem-tower");
    expect(apart(g, top)).toBeLessThan(0.01);
    expect(g.y - (top.y + top.height)).toBeGreaterThan(0.5);
    expect(g.y - (top.y + top.height)).toBeLessThan(1.2);
    expect(top.x).toBeGreaterThan(STATIONS.dusty.x);
  });

  it("lays stepping stones from the bank of the Star Pool to its middle, just above the stars", () => {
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
  });

  it("starts the stepping stones on the side of the pool the trail passes", () => {
    const first = POOL_STONES[0];
    expect(distanceToTrail(PATHS[7], first)).toBeLessThan(7);
    expect(first.x).toBeLessThan(POOL.x);
  });

  it("floats a star over the last stepping stone, in the middle of the Star Pool", () => {
    const s = star("moon-star-pool");
    const last = POOL_STONES[POOL_STONES.length - 1];
    expect(apart(s, last)).toBeLessThan(0.01);
    expect(s.y).toBeGreaterThan(last.y + last.height + 1);
  });

  it("lists the tall towers before the low stepping stones", () => {
    expect(STEPS.map((s) => s.id)).toEqual([...HOME_TOWER, ...EAST_TOWER, ...POOL_STONES].map((s) => s.id));
  });
});

describe("trampolines", () => {
  it("sets up four, on level ground away from the Star Pool", () => {
    expect(TRAMPOLINES).toHaveLength(4);
    for (const t of TRAMPOLINES) {
      expect(terrainSlopeDegrees(t.x, t.z), t.id).toBeLessThan(6);
      expect(poolDistance(t.x, t.z), t.id).toBeGreaterThan(POOL.radius + POOL.bank + 1.5);
      expect(craterDistance(t.x, t.z), t.id).toBeGreaterThan(BIG_CRATER.footRadius);
      for (const c of CRATERS) expect(apart(t, c), `${t.id} vs ${c.id}`).toBeGreaterThan(c.radius + t.capRadius + 1);
    }
  });

  it("sets one up near the rocket, where Milo learns to bounce", () => {
    const home = TRAMPOLINES.find((t) => t.id === "trampoline-home")!;
    expect(apart(home, SPAWN)).toBeLessThan(14);
  });

  it("is low enough to step up onto with the smallest hop", () => {
    for (const t of TRAMPOLINES) expect(t.capHeight, t.id).toBeLessThan(homeJump * 0.5);
  });

  it("hangs a star high above every trampoline: too high even for a moon jump, just right for a bounce", () => {
    for (const t of TRAMPOLINES) {
      const s = STARS.find((st) => apart(st, t) < 0.01);
      expect(s, t.id).toBeDefined();
      // A jump from the ground beside the trampoline falls well short; a bounce off it gets there.
      const jumpApex = t.y + PLAYER.centerHeight + moonJump;
      const bounceApex = t.y + t.capHeight + PLAYER.centerHeight + bounceHeightIn(MOON, t.bounceSpeed);
      expect(s!.y - jumpApex, t.id).toBeGreaterThan(PLAYER.collectRadius);
      expect(s!.y, t.id).toBeLessThan(bounceApex - PLAYER.collectRadius * 0.5);
    }
  });
});

describe("stars that float up high", () => {
  const floating = ["moon-star-trail", "moon-star-little-crater"].map(star);

  it("floats two stars out of reach of a jump at home, and within easy reach of a moon jump", () => {
    for (const s of floating) {
      const floor = supportHeight(s.x, s.z);
      expect(s.y - floor, s.id).toBeCloseTo(FLOAT_HEIGHT, 5);
      // The middle of Milo's body must come within his reach of the star.
      expect(s.y - (floor + PLAYER.centerHeight + homeJump), s.id).toBeGreaterThan(PLAYER.collectRadius);
      expect(s.y - (floor + PLAYER.centerHeight + moonJump), s.id).toBeLessThan(0);
    }
  });

  it("floats one over the main trail, where every child passes under it", () => {
    const s = star("moon-star-trail");
    expect(distanceToTrail(PATHS[0], s)).toBeLessThan(0.6);
    expect(s.z).toBeLessThan(SPAWN.z - 20);
  });

  it("floats the other over the middle of a little crater", () => {
    const s = star("moon-star-little-crater");
    expect(apart(s, crater("crater-south-west"))).toBeLessThan(0.01);
  });
});

describe("the singing crystals", () => {
  const station = STATIONS.chimes;

  it("lays eight in an arc, their notes rising from west to east", () => {
    expect(CHIMES).toHaveLength(8);
    CHIMES.forEach((crystal, note) => expect(crystal.note).toBe(note));
    for (let i = 1; i < CHIMES.length; i++) expect(CHIMES[i].x).toBeGreaterThan(CHIMES[i - 1].x);
    for (const crystal of CHIMES) expect(crystal.z).toBeLessThanOrEqual(CHIME_ARC.z + 0.001);
  });

  it("spaces them one step apart, so walking along the arc plays them one by one", () => {
    for (let i = 1; i < CHIMES.length; i++) {
      const gap = apart(CHIMES[i], CHIMES[i - 1]);
      expect(gap).toBeGreaterThan(CHIMES[i].radius * 2);
      expect(gap).toBeLessThan(2.6);
    }
  });

  it("keeps every crystal on the flat ground of the clearing", () => {
    for (const crystal of CHIMES) {
      expect(apart(crystal, station), crystal.id).toBeLessThan(station.inner - crystal.radius);
      expect(crystal.y, crystal.id).toBeCloseTo(station.height, 1);
    }
  });

  it("lays them flat in the dust, to walk over without a hop", () => {
    for (const crystal of CHIMES) {
      expect(crystal.top, crystal.id).toBeUndefined();
      expect(crystal.stretch, crystal.id).toBeUndefined();
    }
  });

  it("floats a star in the middle of the arc, clear of every crystal", () => {
    const s = star("moon-star-crystals");
    expect(apart(s, CHIME_ARC)).toBeLessThan(0.01);
    for (const crystal of CHIMES) expect(apart(s, crystal), crystal.id).toBeGreaterThan(crystal.radius + 1.5);
  });
});

describe("landmarks", () => {
  it("has the five moon friends, each standing in their own clearing", () => {
    expect(NPCS.map((n) => n.id)).toEqual(["mimi", "luna", "cosmo", "nova", "dusty"]);
    expect(NPCS.map((n) => n.species)).toEqual(["mouse", "cat", "dog", "cow", "sheep"]);
    expect(NPCS.map((n) => n.name)).toEqual(["Mimi the Mouse", "Luna the Cat", "Cosmo the Dog", "Nova the Cow", "Dusty the Sheep"]);
    for (const npc of NPCS) {
      const station = STATIONS[npc.id as keyof typeof STATIONS];
      expect(apart(npc, station), npc.id).toBeLessThan(station.inner);
    }
  });

  it("puts Cosmo on the floor of the Big Crater and everyone else out on the plain", () => {
    expect(craterDistance(friend("cosmo").x, friend("cosmo").z)).toBeLessThan(BIG_CRATER.floorRadius);
    for (const npc of NPCS) {
      if (npc.id === "cosmo") continue;
      expect(npc.y, npc.id).toBeLessThan(2.5);
      expect(craterDistance(npc.x, npc.z), npc.id).toBeGreaterThan(BIG_CRATER.footRadius);
    }
    expect(friend("cosmo").y).toBeGreaterThan(3);
  });

  it("spreads Mimi's picnic blanket beside her, on the flat ground of her clearing, with a place on it for every little mouse", () => {
    const mimi = friend("mimi");
    expect(apart(PICNIC, mimi)).toBeGreaterThan(PICNIC.radius + 1);
    expect(apart(PICNIC, mimi)).toBeLessThan(PICNIC.radius + 3);
    expect(apart(PICNIC, STATIONS.mimi) + PICNIC.radius).toBeLessThan(STATIONS.mimi.inner + 0.5);
    expect(terrainSlopeDegrees(PICNIC.x, PICNIC.z)).toBeLessThan(2);
    expect(PICNIC_PLACES).toHaveLength(MICE.length);
    for (const place of PICNIC_PLACES) expect(apart(place, PICNIC)).toBeLessThan(PICNIC.radius - 0.4);
    for (let i = 0; i < PICNIC_PLACES.length; i++) {
      for (let j = i + 1; j < PICNIC_PLACES.length; j++) expect(apart(PICNIC_PLACES[i], PICNIC_PLACES[j])).toBeGreaterThan(0.9);
    }
    // The big cheese stands in the middle of the blanket: every mouse sits round it, not in it.
    for (const place of PICNIC_PLACES) expect(apart(place, PICNIC)).toBeGreaterThan(0.9);
  });

  it("turns Mimi towards the trail that brings Milo to her", () => {
    const mimi = friend("mimi");
    const trailEnd = PATHS[6][PATHS[6].length - 1];
    const facing = { x: mimi.x + Math.sin(mimi.yaw), z: mimi.z + Math.cos(mimi.yaw) };
    expect(apart(facing, trailEnd)).toBeLessThan(apart(mimi, trailEnd));
  });

  it("lands Milo's rocket on dry ground beside the start, off the trail", () => {
    expect(HOME.y).toBeGreaterThan(1);
    expect(apart(HOME, SPAWN)).toBeLessThan(9);
    expect(pathDistance(HOME.x, HOME.z)).toBeGreaterThan(HOME.radius + 1);
  });

  it("plants the flag on top of Flag Hill, beside the star that waits there", () => {
    const [flagHill] = HILLS;
    expect(flagHill.id).toBe("flag-hill");
    expect(apart(FLAG, flagHill)).toBeLessThan(flagHill.topRadius + 0.6);
    expect(apart(star("moon-star-flag"), flagHill)).toBeLessThan(0.01);
    expect(apart(FLAG, star("moon-star-flag"))).toBeGreaterThan(1.2);
    expect(FLAG.y).toBeGreaterThan(4);
  });

  it("stands Luna's telescope beside her, off her play mat and out of the camera's way", () => {
    const luna = friend("luna");
    expect(apart(TELESCOPE, luna)).toBeGreaterThan(TELESCOPE.radius + 1.5);
    expect(apart(TELESCOPE, luna)).toBeLessThan(6);
    expect(apart(TELESCOPE, STATIONS.luna)).toBeLessThan(STATIONS.luna.inner);
    expect(coversMat(luna.stage!, { x: TELESCOPE.x, z: TELESCOPE.z, reach: TELESCOPE.radius, height: TELESCOPE.height })).toBe(false);
  });

  it("parks the moon buggy on level ground between the trails, with a gem behind it", () => {
    expect(terrainSlopeDegrees(BUGGY.x, BUGGY.z)).toBeLessThan(6);
    expect(pathDistance(BUGGY.x, BUGGY.z)).toBeGreaterThan(BUGGY.radius + 3);
    const g = gem("moon-gem-buggy");
    expect(apart(g, BUGGY) - BUGGY.radius).toBeGreaterThan(0.8);
    expect(apart(g, BUGGY) - BUGGY.radius).toBeLessThan(2.5);
    // Behind it, as seen from the trail to Nova, which is the nearest way there.
    expect(distanceToTrail(PATHS[8], g)).toBeGreaterThan(distanceToTrail(PATHS[8], BUGGY));
  });

  it("leaves the dish and the spoon side by side, with a gem between them", () => {
    const g = gem("moon-gem-dish");
    expect(apart(DISH, SPOON)).toBeGreaterThan(DISH.radius + SPOON.radius + 2);
    expect(apart(DISH, SPOON)).toBeLessThan(7);
    expect(apart(g, DISH) - DISH.radius).toBeGreaterThan(0.8);
    expect(apart(g, SPOON) - SPOON.radius).toBeGreaterThan(0.8);
    // Between them: nearer to each than they are to one another.
    expect(apart(g, DISH)).toBeLessThan(apart(DISH, SPOON));
    expect(apart(g, SPOON)).toBeLessThan(apart(DISH, SPOON));
    for (const thing of [DISH, SPOON]) {
      expect(terrainSlopeDegrees(thing.x, thing.z)).toBeLessThan(8);
      expect(pathDistance(thing.x, thing.z)).toBeGreaterThan(thing.radius + 3);
    }
  });

  it("huddles moon rocks round a gem, near Luna", () => {
    const g = gem("moon-gem-rocks");
    expect(surrounds(MOON_ROCKS, g)).toBe(true);
    for (const b of MOON_ROCKS) {
      expect(apart(b, g) - b.radius, b.id).toBeGreaterThan(1);
      expect(b.height, b.id).toBeGreaterThan(1.4);
      expect(terrainSlopeDegrees(b.x, b.z), b.id).toBeLessThan(10);
    }
    const nearest = NPCS.reduce((a, b) => (apart(g, a) <= apart(g, b) ? a : b));
    expect(nearest.id).toBe("luna");
  });

  it("stands a ring of tall stones west of the Big Crater, round a star, with room to walk in between any two", () => {
    const s = star("moon-star-stones");
    expect(apart(s, STONE_RING)).toBeLessThan(0.01);
    expect(STANDING_STONES).toHaveLength(STONE_RING.stones);
    expect(surrounds(STANDING_STONES, s)).toBe(true);
    for (const stone of STANDING_STONES) {
      expect(Math.abs(apart(stone, STONE_RING) - STONE_RING.radius), stone.id).toBeLessThan(0.01);
      expect(stone.height, stone.id).toBeGreaterThan(2.4);
      expect(stone.y, stone.id).toBeGreaterThan(1);
      expect(terrainSlopeDegrees(stone.x, stone.z), stone.id).toBeLessThan(10);
    }
    for (let i = 0; i < STANDING_STONES.length; i++) {
      for (let j = i + 1; j < STANDING_STONES.length; j++) {
        const gap = apart(STANDING_STONES[i], STANDING_STONES[j]) - STANDING_STONES[i].radius - STANDING_STONES[j].radius;
        expect(gap, `${i} vs ${j}`).toBeGreaterThan(1.6);
      }
    }
    expect(craterDistance(STONE_RING.x, STONE_RING.z)).toBeGreaterThan(BIG_CRATER.footRadius + STONE_RING.radius);
    expect(STONE_RING.x).toBeLessThan(BIG_CRATER.x - 20);
  });

  it("grows giant crystals past Nova, round the star that hides there", () => {
    const s = star("moon-star-garden");
    expect(surrounds(GIANT_CRYSTALS, s)).toBe(true);
    for (const c of GIANT_CRYSTALS) {
      expect(apart(c, s), c.id).toBeGreaterThan(1.8);
      expect(apart(c, s), c.id).toBeLessThan(4.5);
      expect(terrainSlopeDegrees(c.x, c.z), c.id).toBeLessThan(10);
    }
    expect(s.z).toBeLessThan(STATIONS.nova.z - STATIONS.nova.inner);
    // The trail from Nova ends at the edge of the garden.
    const trailEnd = PATHS[10][PATHS[10].length - 1];
    expect(apart(trailEnd, s)).toBeLessThan(5);
  });
});

describe("stars all over the moon", () => {
  it("puts one on top of the little hill near the rocket", () => {
    expect(apart(star("moon-star-hill"), HILLS[1])).toBeLessThan(0.01);
  });

  it("puts one on each of the four shores of the sea of stars", () => {
    const shores = ["moon-star-south-shore", "moon-star-east-shore", "moon-star-west-shore", "moon-star-north-shore"].map(star);
    for (const s of shores) {
      expect(towardsCoast(s), s.id).toBeGreaterThan(0.8);
      expect(terrainHeight(s.x, s.z), s.id).toBeGreaterThan(0.3);
    }
    const [south, east, west, north] = shores;
    expect(south.z).toBeGreaterThan(55);
    expect(east.x).toBeGreaterThan(55);
    expect(west.x).toBeLessThan(-55);
    expect(north.z).toBeLessThan(-55);
  });

  it("hangs one in the gap in the Big Crater's wall, right on the trail", () => {
    const s = star("moon-star-gate");
    expect(Math.abs(craterDistance(s.x, s.z) - BIG_CRATER.crestRadius)).toBeLessThan(0.5);
    expect(pathDistance(s.x, s.z)).toBeLessThan(0.5);
    // Low enough to collect by walking.
    expect(s.y - terrainHeight(s.x, s.z)).toBeLessThan(PLAYER.centerHeight + PLAYER.collectRadius);
  });

  it("puts one on top of the Big Crater's wall, on the far side from the gap: the highest star on the moon", () => {
    const s = star("moon-star-wall");
    expect(Math.abs(craterDistance(s.x, s.z) - BIG_CRATER.crestRadius)).toBeLessThan(0.5);
    expect(s.z).toBeLessThan(BIG_CRATER.z - 10);
    const ground = terrainHeight(s.x, s.z);
    expect(ground).toBeGreaterThan(5.5);
    for (const other of STARS) {
      if (other === s || TRAMPOLINES.some((t) => apart(t, other) < 0.01) || other.id === "moon-star-tower") continue;
      expect(other.y, other.id).toBeLessThan(s.y);
    }
  });
});

describe("the gem hunt", () => {
  it("hides eight gems, each in a place with a name", () => {
    expect(GEMS.map((g) => g.id)).toEqual([
      "moon-gem-rocket",
      "moon-gem-rocks",
      "moon-gem-dish",
      "moon-gem-tower",
      "moon-gem-beach",
      "moon-gem-buggy",
      "moon-gem-picnic",
      "moon-gem-crater",
    ]);
  });

  it("hangs every gem low enough to pick up by walking into it", () => {
    for (const g of GEMS) {
      const floor = supportHeight(g.x, g.z);
      expect(g.y - floor, g.id).toBeGreaterThan(0.5);
      expect(g.y - floor, g.id).toBeLessThan(PLAYER.centerHeight + PLAYER.collectRadius * 0.6);
    }
  });

  it("tucks one behind the rocket, out of sight from the start", () => {
    const g = gem("moon-gem-rocket");
    expect(g.z).toBeGreaterThan(HOME.z);
    expect(apart(g, HOME)).toBeLessThan(HOME.radius + 3);
    // Seen from the start, the rocket stands between Milo and the gem.
    const toRocket = Math.atan2(HOME.x - SPAWN.x, HOME.z - SPAWN.z);
    const toGem = Math.atan2(g.x - SPAWN.x, g.z - SPAWN.z);
    expect(Math.abs(toRocket - toGem)).toBeLessThan(0.5);
    expect(apart(g, SPAWN)).toBeGreaterThan(apart(HOME, SPAWN));
  });

  it("hides one on the little beach behind the Big Crater", () => {
    const g = gem("moon-gem-beach");
    expect(towardsCoast(g)).toBeGreaterThan(0.8);
    expect(g.z).toBeLessThan(BIG_CRATER.z - BIG_CRATER.crestRadius - 10);
    expect(terrainHeight(g.x, g.z)).toBeGreaterThan(0.3);
  });

  it("lays one beside Mimi's picnic blanket, off it", () => {
    const g = gem("moon-gem-picnic");
    expect(apart(g, PICNIC) - PICNIC.radius).toBeGreaterThan(0.5);
    expect(apart(g, PICNIC) - PICNIC.radius).toBeLessThan(2);
  });

  it("leaves one at the back of the Big Crater's floor, behind Cosmo", () => {
    const g = gem("moon-gem-crater");
    expect(craterDistance(g.x, g.z)).toBeLessThan(BIG_CRATER.floorRadius + 0.5);
    expect(g.z).toBeLessThan(friend("cosmo").z - 4);
  });
});

describe("the toy rockets", () => {
  it("stands six on their launch pads, each in a place with a name", () => {
    expect(LAUNCH_PADS.map((p) => p.id)).toEqual([
      "moon-rocket-dish",
      "moon-rocket-rocks",
      "moon-rocket-dusty",
      "moon-rocket-mimi",
      "moon-rocket-hill",
      "moon-rocket-stones",
    ]);
  });

  it("gives every rocket open sky to fly up into", () => {
    for (const pad of LAUNCH_PADS) {
      for (const thing of [...MOON_ROCKS, ...STANDING_STONES, ...GIANT_CRYSTALS, DISH, TELESCOPE, HOME]) {
        expect(apart(pad, thing), pad.id).toBeGreaterThan(thing.radius + 1.5);
      }
    }
  });
});

describe("the places Mimi's little mice wander to", () => {
  it("names her five little mice", () => {
    expect(MICE.map((m) => m.name)).toEqual(["Nibble", "Squeak", "Whisker", "Crumb", "Cheddar"]);
  });

  it("keeps them all out of the sea of stars, with nothing standing on top of them", () => {
    for (const m of MICE) {
      expect(terrainHeight(m.x, m.z), m.id).toBeGreaterThan(0.8);
      expect(supportHeight(m.x, m.z), m.id).toBeCloseTo(terrainHeight(m.x, m.z), 5);
      for (const b of [...MOON_ROCKS, ...STANDING_STONES]) expect(apart(m, b), `${m.id} vs ${b.id}`).toBeGreaterThan(b.radius + 1);
      for (const t of TRAMPOLINES) expect(apart(m, t), `${m.id} vs ${t.id}`).toBeGreaterThan(t.capRadius + 1.5);
      for (const c of GIANT_CRYSTALS) expect(apart(m, c), `${m.id} vs ${c.id}`).toBeGreaterThan(c.radius + 0.9);
    }
  });

  it("lets Nibble climb all the way into the Big Crater", () => {
    const nibble = mouse("nibble");
    expect(craterDistance(nibble.x, nibble.z)).toBeLessThan(BIG_CRATER.floorRadius - 0.5);
    expect(apart(nibble, friend("cosmo").stage!)).toBeGreaterThan(5.5);
  });

  it("lets Squeak listen at the singing crystals", () => {
    const squeak = mouse("squeak");
    expect(apart(squeak, STATIONS.chimes)).toBeLessThan(STATIONS.chimes.inner + 3);
    for (const crystal of CHIMES) expect(apart(squeak, crystal), crystal.id).toBeGreaterThan(crystal.radius + 1.2);
  });

  it("lets Whisker look at the stars in the Star Pool, from its dry bank", () => {
    const whisker = mouse("whisker");
    expect(poolDistance(whisker.x, whisker.z)).toBeGreaterThan(POOL.radius + POOL.bank);
    expect(poolDistance(whisker.x, whisker.z)).toBeLessThan(POOL.radius + POOL.bank + 2.5);
  });

  it("hides Crumb among the giant crystals", () => {
    const crumb = mouse("crumb");
    expect(Math.min(...GIANT_CRYSTALS.map((c) => apart(c, crumb)))).toBeLessThan(3);
  });

  it("lets Cheddar play on the beach behind the rocket", () => {
    const cheddar = mouse("cheddar");
    expect(cheddar.z).toBeGreaterThan(HOME.z + 3);
    expect(towardsCoast(cheddar)).toBeGreaterThan(0.78);
  });
});

describe("keep-clear zones", () => {
  const zones = buildClearZones();
  const covered = (p: Spot, radius: number) => zones.some((z) => apart(z, p) + radius <= z.radius + 0.001);

  it("keep rocks and spires off the picnic, the dish, the spoon, the buggy, the telescope and the flag", () => {
    expect(covered(PICNIC, PICNIC.radius)).toBe(true);
    for (const thing of [DISH, SPOON, BUGGY, TELESCOPE, FLAG]) expect(covered(thing, thing.radius + 0.5)).toBe(true);
  });

  it("keep the moon rocks, the tall stones and the giant crystals to themselves", () => {
    for (const b of [...MOON_ROCKS, ...STANDING_STONES]) expect(covered(b, b.radius), b.id).toBe(true);
    expect(covered(STONE_RING, STONE_RING.radius)).toBe(true);
    for (const c of GIANT_CRYSTALS) expect(covered(c, c.radius), c.id).toBe(true);
  });

  it("keep the singing crystals, the Star Pool and the gap in the Big Crater's wall open", () => {
    for (const crystal of CHIMES) expect(covered(crystal, crystal.radius), crystal.id).toBe(true);
    expect(covered(POOL, POOL.radius + POOL.bank)).toBe(true);
    expect(covered({ x: BIG_CRATER.x, z: BIG_CRATER.z + BIG_CRATER.crestRadius }, 3)).toBe(true);
  });

  it("keep the whole floor of the Big Crater bare, for Cosmo's game", () => {
    expect(covered(BIG_CRATER, BIG_CRATER.floorRadius)).toBe(true);
  });

  it("leave open ground around everything Milo climbs, bounces on, collects or launches", () => {
    for (const t of TRAMPOLINES) expect(covered(t, 3), t.id).toBe(true);
    // Two steps of open ground all round the foot of each tower.
    for (const [base] of TOWERS) expect(covered(base, base.radius + 2), base.id).toBe(true);
    for (const thing of [...STARS, ...GEMS, ...MICE]) expect(covered(thing, 1.5), thing.id).toBe(true);
    for (const pad of LAUNCH_PADS) expect(covered(pad, 3), pad.id).toBe(true);
  });
});

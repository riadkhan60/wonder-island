/**
 * The gems hidden in the four small worlds in a later update. No keep-clear
 * zone was added for them (that would have moved every
 * tree that grows after it), so each hiding place is checked here against
 * the scenery as it grows today, and against the words of its own hint.
 */
import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import * as beach from "./beach/layout";
import { crowns, solids } from "./clearance";
import { SPAWN as BEACH_SPAWN } from "./beach/sites";
import * as forest from "./forest/layout";
import { POND as DUCK_POND, SPAWN as FOREST_SPAWN } from "./forest/sites";
import { pathDistance as forestPathDistance, terrainHeight as forestHeight } from "./forest/terrain";
import * as meadow from "./meadow/layout";
import { POND as QUIET_POND, SPAWN as MEADOW_SPAWN } from "./meadow/sites";
import { terrainHeight as meadowHeight } from "./meadow/terrain";
import * as snow from "./snow/layout";
import { LAKE, SPAWN as SNOW_SPAWN } from "./snow/sites";
import { onIce } from "./snow/terrain";
import type { TreasureSpec } from "./types";

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** How nearly `to` lies in the direction `ahead` as seen from `from`: 1 is straight ahead, -1 straight behind. */
function bearing(from: Spot, ahead: Spot, to: Spot): number {
  const a = { x: ahead.x - from.x, z: ahead.z - from.z };
  const b = { x: to.x - from.x, z: to.z - from.z };
  return (a.x * b.x + a.z * b.z) / (Math.hypot(a.x, a.z) * Math.hypot(b.x, b.z));
}

/** A point one step along the way something faces. */
const facing = (thing: Spot & { yaw: number }): Spot => ({ x: thing.x + Math.sin(thing.yaw), z: thing.z + Math.cos(thing.yaw) });

function find(gems: readonly TreasureSpec[], id: string): TreasureSpec {
  const gem = gems.find((g) => g.id === id);
  if (!gem) throw new Error(`no gem called ${id}`);
  return gem;
}

/** The house stands between the start and the gem, with room to walk around the back. */
function expectBehindHouse(gem: TreasureSpec, home: Spot & { radius: number }, spawn: Spot) {
  expect(apart(gem, home) - home.radius).toBeGreaterThan(1);
  expect(apart(gem, home) - home.radius).toBeLessThan(3);
  expect(apart(gem, spawn)).toBeGreaterThan(apart(home, spawn) + home.radius);
  expect(bearing(spawn, home, gem)).toBeGreaterThan(0.97);
}

/** Close enough to a bouncer to be found there, far enough not to be bounced past. */
function expectBeside(gem: TreasureSpec, bouncer: Spot & { capRadius: number }) {
  expect(apart(gem, bouncer) - bouncer.capRadius).toBeGreaterThan(0.8);
  expect(apart(gem, bouncer) - bouncer.capRadius).toBeLessThan(2.5);
}

/**
 * The four small worlds, with what a gem could be buried in or hidden under
 * (see clearance.ts). Pebbles and snow drifts are not on the list: neither is
 * solid, and neither is half as tall as a gem floats.
 */
const WORLDS = [
  { name: "Rainbow Forest", gems: forest.GEMS, support: forest.supportHeight, solids: () => solids("forest"), crowns: () => crowns("forest") },
  { name: "Snowflake Hills", gems: snow.GEMS, support: snow.supportHeight, solids: () => solids("snow"), crowns: () => crowns("snow") },
  { name: "Seashell Bay", gems: beach.GEMS, support: beach.supportHeight, solids: () => solids("beach"), crowns: () => crowns("beach") },
  { name: "Maple Meadow", gems: meadow.GEMS, support: meadow.supportHeight, solids: () => solids("meadow"), crowns: () => crowns("meadow") },
] as const;

describe.each(WORLDS.map((world) => [world.name, world] as const))("the hidden gems of %s", (_name, world) => {
  it("are five", () => {
    expect(world.gems).toHaveLength(5);
  });

  it("hang low enough to pick up by walking into them", () => {
    for (const gem of world.gems) {
      const above = gem.y - world.support(gem.x, gem.z);
      expect(above, gem.id).toBeGreaterThan(0.6);
      expect(above, gem.id).toBeLessThan(PLAYER.centerHeight + PLAYER.collectRadius * 0.7);
    }
  });

  it("have room around them: no tree, boulder, bush or hay bale stands over one", () => {
    const solids = world.solids();
    expect(solids.length).toBeGreaterThan(40);
    for (const gem of world.gems) {
      for (const solid of solids) {
        const where = `${gem.id} vs something at ${solid.x.toFixed(1)}, ${solid.z.toFixed(1)}`;
        expect(apart(gem, solid) - solid.reach, where).toBeGreaterThan(0.5);
      }
    }
  });

  it("have open sky above them: no tree's crown hangs over one", () => {
    const crowns = world.crowns();
    expect(crowns.length).toBeGreaterThan(40);
    for (const gem of world.gems) {
      for (const crown of crowns) {
        const where = `${gem.id} under a crown at ${crown.x.toFixed(1)}, ${crown.z.toFixed(1)}`;
        expect(apart(gem, crown) - crown.reach, where).toBeGreaterThan(0.3);
      }
    }
  });
});

describe("where the gems of Rainbow Forest hide", () => {
  const gem = (id: string) => find(forest.GEMS, id);

  it("names each place", () => {
    expect(forest.GEMS.map((g) => g.id)).toEqual([
      "forest-gem-house",
      "forest-gem-woods",
      "forest-gem-east",
      "forest-gem-pond",
      "forest-gem-stumps",
    ]);
  });

  it("tucks one behind Milo's house, out of sight from the start", () => {
    expectBehindHouse(gem("forest-gem-house"), forest.HOME, FOREST_SPAWN);
  });

  it("lays one beside each bouncy mushroom that has no star above it", () => {
    expectBeside(gem("forest-gem-woods"), forest.BOUNCE_MUSHROOMS[1]);
    expectBeside(gem("forest-gem-east"), forest.BOUNCE_MUSHROOMS[2]);
    expect(gem("forest-gem-woods").hint).toMatch(/woods|bridge/);
    expect(gem("forest-gem-east").hint).toMatch(/bouncy mushroom/);
  });

  it("lays one on the dry bank of the duck pond, on Bruno's side", () => {
    const g = gem("forest-gem-pond");
    const fromShore = apart(g, DUCK_POND) - DUCK_POND.radius - DUCK_POND.bank;
    expect(fromShore).toBeGreaterThan(0);
    expect(fromShore).toBeLessThan(2.5);
    expect(forestHeight(g.x, g.z)).toBeGreaterThan(1);
    const bruno = forest.NPCS.find((n) => n.id === "bruno")!;
    for (const other of forest.NPCS) expect(apart(g, bruno)).toBeLessThanOrEqual(apart(g, other));
  });

  it("lays one next to the smallest tree stump, at the end of the row where nobody climbs", () => {
    const g = gem("forest-gem-stumps");
    const smallest = forest.STUMPS.reduce((a, b) => (a.height < b.height ? a : b));
    const tallest = forest.STUMPS.reduce((a, b) => (a.height > b.height ? a : b));
    expect(apart(g, smallest) - smallest.radius).toBeGreaterThan(1);
    expect(apart(g, smallest) - smallest.radius).toBeLessThan(2.5);
    for (const stump of forest.STUMPS) expect(apart(g, smallest)).toBeLessThanOrEqual(apart(g, stump));
    // Beyond the end of the row, not in among the stumps.
    expect(apart(g, tallest)).toBeGreaterThan(apart(smallest, tallest) + 1.5);
    expect(g.hint).toMatch(/smallest tree stump/);
    expect(forestPathDistance(g.x, g.z)).toBeGreaterThan(5);
  });
});

describe("where the gems of Snowflake Hills hide", () => {
  const gem = (id: string) => find(snow.GEMS, id);

  it("names each place", () => {
    expect(snow.GEMS.map((g) => g.id)).toEqual([
      "snow-gem-igloo",
      "snow-gem-snowman",
      "snow-gem-north",
      "snow-gem-east",
      "snow-gem-ice",
    ]);
  });

  it("tucks one behind the igloo, out of sight from the start", () => {
    expectBehindHouse(gem("snow-gem-igloo"), snow.HOME, SNOW_SPAWN);
  });

  it("hides one behind the snowman that stands next to Penny", () => {
    const g = gem("snow-gem-snowman");
    const snowman = snow.SNOWMEN.find((s) => s.id === "snowman-penny")!;
    expect(apart(g, snowman)).toBeGreaterThan(1.5);
    expect(apart(g, snowman)).toBeLessThan(3);
    // The snowman looks the other way.
    expect(bearing(snowman, facing(snowman), g)).toBeLessThan(-0.9);
    const penny = snow.NPCS.find((n) => n.id === "penny")!;
    expect(apart(snowman, penny)).toBeLessThan(5);
  });

  it("lays one beside each snow tube that has no star above it", () => {
    expectBeside(gem("snow-gem-north"), snow.SNOW_TUBES[1]);
    expectBeside(gem("snow-gem-east"), snow.SNOW_TUBES[2]);
    expect(gem("snow-gem-north").hint).toMatch(/snow tube/);
    expect(gem("snow-gem-east").hint).toMatch(/snow tube/);
  });

  it("leaves one out on the ice, at the end of the lake farthest from the igloo", () => {
    const g = gem("snow-gem-ice");
    expect(onIce(g.x, g.z)).toBe(true);
    expect(g.y - LAKE.iceHeight).toBeCloseTo(0.9, 5);
    expect(LAKE.z - g.z).toBeGreaterThan(LAKE.radius * 0.8);
    expect(apart(g, SNOW_SPAWN)).toBeGreaterThan(apart(LAKE, SNOW_SPAWN) + LAKE.radius * 0.8);
  });
});

describe("where the gems of Seashell Bay hide", () => {
  const gem = (id: string) => find(beach.GEMS, id);

  it("names each place", () => {
    expect(beach.GEMS.map((g) => g.id)).toEqual([
      "beach-gem-hut",
      "beach-gem-boat",
      "beach-gem-west",
      "beach-gem-parasol",
      "beach-gem-east",
    ]);
  });

  it("tucks one behind the beach hut, out of sight from the start", () => {
    expectBehindHouse(gem("beach-gem-hut"), beach.HOME, BEACH_SPAWN);
  });

  it("lays one on the sand beside the rowing boat, clear of its planks", () => {
    const g = gem("beach-gem-boat");
    const boat = beach.ROWBOAT;
    expect(apart(g, boat)).toBeLessThan(3.5);
    // Across the boat, not along it: measured from the keel.
    const along = { x: Math.sin(boat.yaw), z: Math.cos(boat.yaw) };
    const across = Math.abs((g.x - boat.x) * along.z - (g.z - boat.z) * along.x);
    expect(across - boat.width / 2).toBeGreaterThan(0.8);
  });

  it("lays one beside each beach ball that has no star above it", () => {
    expectBeside(gem("beach-gem-west"), beach.BEACH_BALLS[1]);
    expectBeside(gem("beach-gem-east"), beach.BEACH_BALLS[2]);
    expect(gem("beach-gem-west").hint).toMatch(/beach ball/);
    expect(gem("beach-gem-east").hint).toMatch(/beach ball/);
  });

  it("hides one in the shade of the parasol on the east shore, clear of its pole", () => {
    const g = gem("beach-gem-parasol");
    const parasol = beach.PARASOLS.find((p) => p.id === "parasol-east")!;
    expect(apart(g, parasol)).toBeGreaterThan(0.9);
    expect(apart(g, parasol)).toBeLessThan(1.8);
  });
});

describe("where the gems of Maple Meadow hide", () => {
  const gem = (id: string) => find(meadow.GEMS, id);

  it("names each place", () => {
    expect(meadow.GEMS.map((g) => g.id)).toEqual([
      "meadow-gem-house",
      "meadow-gem-windmill",
      "meadow-gem-leaves",
      "meadow-gem-pond",
      "meadow-gem-hay",
    ]);
  });

  it("tucks one behind the pumpkin house, out of sight from the start", () => {
    expectBehindHouse(gem("meadow-gem-house"), meadow.HOME, MEADOW_SPAWN);
  });

  it("hides one behind the windmill, up on the hill, where the sails do not look", () => {
    const g = gem("meadow-gem-windmill");
    const mill = meadow.WINDMILL;
    expect(apart(g, mill) - mill.radius).toBeGreaterThan(1);
    expect(apart(g, mill) - mill.radius).toBeLessThan(2.5);
    expect(bearing(mill, facing(mill), g)).toBeLessThan(-0.9);
    expect(meadowHeight(g.x, g.z)).toBeGreaterThan(4);
  });

  it("lays one beside the pile of leaves in the west", () => {
    const g = gem("meadow-gem-leaves");
    const westPile = meadow.LEAF_PILES.reduce((a, b) => (a.x < b.x ? a : b));
    expectBeside(g, westPile);
    expect(g.hint).toMatch(/leaves/);
  });

  it("lays one on the east bank of the quiet pond", () => {
    const g = gem("meadow-gem-pond");
    const fromShore = apart(g, QUIET_POND) - QUIET_POND.radius - QUIET_POND.bank;
    expect(fromShore).toBeGreaterThan(0);
    expect(fromShore).toBeLessThan(2.5);
    expect(g.x - QUIET_POND.x).toBeGreaterThan(QUIET_POND.radius);
    expect(meadowHeight(g.x, g.z)).toBeGreaterThan(1);
  });

  it("hides one behind the hay bales, farther from the start than any of the stacks", () => {
    const g = gem("meadow-gem-hay");
    const nearest = Math.min(...meadow.HAY_STEPS.map((s) => apart(g, s) - s.radius));
    expect(nearest).toBeGreaterThan(1);
    expect(nearest).toBeLessThan(3);
    for (const stack of meadow.HAY_STEPS) expect(apart(g, MEADOW_SPAWN)).toBeGreaterThan(apart(stack, MEADOW_SPAWN));
  });
});

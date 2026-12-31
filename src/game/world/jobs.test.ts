/**
 * The places of the helping jobs, added to the first five worlds in a later
 * update. Like the gems before them they have no keep-clear zone of their own
 * there (a new one would move every tree that grows after it); Sunny Savanna
 * was grown with its job, and gives each place room of its own. Either way,
 * each place is checked here: against the scenery as it grows today, against
 * everything else a child comes to a place for, against the words of its own
 * hint, and for a way there on foot from where Milo starts.
 */
import { describe, expect, it } from "vitest";
import * as beach from "./beach/layout";
import { HILLS as BEACH_HILLS, LAGOON } from "./beach/sites";
import { crowns, solids } from "./clearance";
import * as forest from "./forest/layout";
import * as jungle from "./jungle/layout";
import { HILLS as JUNGLE_HILLS } from "./jungle/sites";
import { HILLS as FOREST_HILLS } from "./forest/sites";
import { slopeDegrees } from "./heights";
import * as meadow from "./meadow/layout";
import * as moon from "./moon/layout";
import { HILLS as MOON_HILLS } from "./moon/sites";
import { POND as QUIET_POND, SPAWN as MEADOW_SPAWN } from "./meadow/sites";
import * as reef from "./reef/layout";
import { HILLS as REEF_HILLS, KELP_FOREST } from "./reef/sites";
import * as snow from "./snow/layout";
import { HILLS as SNOW_HILLS, LAKE } from "./snow/sites";
import { WORLD_IDS, type JobKind, type JobSpotSpec, type World, type WorldId } from "./types";
import * as savanna from "./savanna/layout";
import { HILLS as SAVANNA_HILLS } from "./savanna/sites";
import * as valley from "./valley/layout";
import { MOUNTAIN } from "./valley/sites";
import { getWorld } from "./worlds";
import { apart, roomNeeded, walkableFromStart, type Spot } from "@/test/places";

const JOBS: Record<WorldId, { kind: JobKind; prefix: string }> = {
  forest: { kind: "water", prefix: "forest-flowers-" },
  snow: { kind: "light", prefix: "snow-lantern-" },
  beach: { kind: "build", prefix: "beach-castle-" },
  meadow: { kind: "plant", prefix: "meadow-patch-" },
  valley: { kind: "dig", prefix: "valley-fossil-" },
  savanna: { kind: "fill", prefix: "savanna-pool-" },
  jungle: { kind: "hang", prefix: "jungle-birdhouse-" },
  moon: { kind: "launch", prefix: "moon-rocket-" },
  reef: { kind: "wake", prefix: "reef-clam-" },
  peaks: { kind: "fly", prefix: "peaks-kite-" },
  canyon: { kind: "raise", prefix: "canyon-flag-" },
  town: { kind: "paint", prefix: "town-door-" },
  railway: { kind: "polish", prefix: "railway-bell-" },
  harbour: { kind: "mend", prefix: "harbour-net-" },
  garden: { kind: "prop", prefix: "garden-seedling-" },
  city: { kind: "wind", prefix: "city-robot-" },
  castle: { kind: "open", prefix: "castle-shutters-" },
  funfair: { kind: "pump", prefix: "funfair-animal-" },
  airfield: { kind: "spin", prefix: "airfield-pinwheel-" },
};

describe("the helping jobs", () => {
  it("give every place its own name, in every world", () => {
    const ids = WORLD_IDS.flatMap((id) => getWorld(id).job.spots.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe.each(WORLD_IDS.map((id) => [getWorld(id).name, getWorld(id)] as const))("the helping job in %s", (_name, world) => {
  const spots: readonly JobSpotSpec[] = world.job.spots;

  it("is one job, at six places named after the world", () => {
    expect(world.job.kind).toBe(JOBS[world.id].kind);
    expect(spots).toHaveLength(6);
    for (const spot of spots) expect(spot.id.startsWith(JOBS[world.id].prefix), spot.id).toBe(true);
  });

  it("sits each place on the ground", () => {
    for (const spot of spots) expect(spot.y, spot.id).toBeCloseTo(world.terrainHeight(spot.x, spot.z), 5);
  });

  it("puts every place on dry, level ground: never in water, on ice or up a slope", () => {
    for (const spot of spots) {
      expect(world.terrainHeight(spot.x, spot.z), spot.id).toBeGreaterThan(0.8);
      expect(world.slippery(spot.x, spot.z), spot.id).toBe(false);
      expect(slopeDegrees(world.terrainHeight, spot.x, spot.z), spot.id).toBeLessThan(16);
    }
  });

  it("keeps every place off the footpaths", () => {
    for (const spot of spots) expect(world.pathDistance(spot.x, spot.z), spot.id).toBeGreaterThan(1.8);
  });

  it("leaves room around every place: no tree, rock, bush or hay bale stands on one", () => {
    const all = solids(world.id);
    expect(all.length).toBeGreaterThan(40);
    for (const spot of spots) {
      for (const solid of all) {
        const where = `${spot.id} vs something at ${solid.x.toFixed(1)}, ${solid.z.toFixed(1)}`;
        expect(apart(spot, solid) - solid.reach, where).toBeGreaterThan(1);
      }
    }
  });

  it("leaves open sky above every place: no tree's crown hangs over one", () => {
    const all = crowns(world.id);
    expect(all.length).toBeGreaterThan(40);
    for (const spot of spots) {
      for (const crown of all) {
        const where = `${spot.id} under a crown at ${crown.x.toFixed(1)}, ${crown.z.toFixed(1)}`;
        expect(apart(spot, crown) - crown.reach, where).toBeGreaterThan(0.4);
      }
    }
  });

  it("is never in the way of a friend, a star, a gem, a little one or anything else to play with", () => {
    const rooms = roomNeeded(world);
    expect(rooms.length).toBeGreaterThan(30);
    for (const spot of spots) {
      for (const room of rooms) expect(apart(spot, room), `${spot.id} vs ${room.what}`).toBeGreaterThan(room.room);
    }
  });

  it("spreads the places over the island, so the job takes Milo all round it", () => {
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        expect(apart(spots[i], spots[j]), `${spots[i].id} vs ${spots[j].id}`).toBeGreaterThan(10);
      }
    }
  });

  it("can walk to every place from where Milo starts, without a hop", () => {
    const walkable = walkableFromStart(world);
    for (const spot of spots) expect(walkable(spot), spot.id).toBe(true);
    // Not everywhere, though: not into the house, and not out to sea.
    expect(walkable(world.home)).toBe(false);
    expect(walkable({ x: 0, z: world.coastRadius(Math.PI / 2) + 3 })).toBe(false);
  });

  it("gives every place a short hint to read aloud", () => {
    for (const spot of spots) {
      expect(spot.hint.length, spot.id).toBeGreaterThan(5);
      expect(spot.hint.length, spot.id).toBeLessThanOrEqual(60);
      expect(spot.hint, spot.id).toMatch(/^[A-Z].*\.$/);
    }
  });
});

function find(spots: readonly JobSpotSpec[], id: string): JobSpotSpec {
  const spot = spots.find((s) => s.id === id);
  if (!spot) throw new Error(`no place called ${id}`);
  return spot;
}

/** The friend nearest a place: the one its hint names. */
function nearestFriend(world: World, spot: Spot): string {
  return world.npcs.reduce((a, b) => (apart(spot, a) <= apart(spot, b) ? a : b)).id;
}

/** At the foot of a round hill: about where its slope ends, on the outside or just inside. */
function expectAtFoot(spot: Spot, hill: Spot & { radius: number }) {
  expect(apart(spot, hill) - hill.radius).toBeGreaterThan(-2.5);
  expect(apart(spot, hill) - hill.radius).toBeLessThan(2.5);
}

describe("the thirsty flowers of Rainbow Forest", () => {
  const world = getWorld("forest");
  const spot = (id: string) => find(forest.FLOWER_BEDS, id);

  it("names each place", () => {
    expect(forest.FLOWER_BEDS.map((s) => s.id)).toEqual([
      "forest-flowers-signpost",
      "forest-flowers-olive",
      "forest-flowers-hill",
      "forest-flowers-bruno",
      "forest-flowers-lookout",
      "forest-flowers-bridge",
    ]);
  });

  it("puts one next to the signpost", () => {
    expect(apart(spot("forest-flowers-signpost"), forest.SIGNPOST)).toBeLessThan(5);
  });

  it("puts one near Olive and one near Bruno, each nearer them than any other friend", () => {
    expect(nearestFriend(world, spot("forest-flowers-olive"))).toBe("olive");
    expect(spot("forest-flowers-olive").x).toBeLessThan(-15);
    expect(nearestFriend(world, spot("forest-flowers-bruno"))).toBe("bruno");
    expect(spot("forest-flowers-bruno").z).toBeLessThan(-15);
  });

  it("puts one at the foot of each hill", () => {
    const [sunny, lookout] = FOREST_HILLS;
    expect(sunny.id).toBe("sunny-hill");
    expect(lookout.id).toBe("lookout-knoll");
    expectAtFoot(spot("forest-flowers-hill"), sunny);
    expectAtFoot(spot("forest-flowers-lookout"), lookout);
  });

  it("puts one near the rainbow bridge, nearer it than the other bridge", () => {
    const [rainbow, willow] = forest.BRIDGES;
    expect(rainbow.id).toBe("rainbow-bridge");
    const s = spot("forest-flowers-bridge");
    expect(apart(s, rainbow)).toBeLessThan(rainbow.length / 2 + 5);
    expect(apart(s, rainbow)).toBeLessThan(apart(s, willow));
  });
});

describe("the dark ice lanterns of Snowflake Hills", () => {
  const world = getWorld("snow");
  const spot = (id: string) => find(snow.ICE_LANTERNS, id);

  it("names each place", () => {
    expect(snow.ICE_LANTERNS.map((s) => s.id)).toEqual([
      "snow-lantern-penny",
      "snow-lantern-snowman",
      "snow-lantern-finn",
      "snow-lantern-hill",
      "snow-lantern-ice",
      "snow-lantern-lake",
    ]);
  });

  it("puts one near Penny and one near Finn, in the north", () => {
    expect(nearestFriend(world, spot("snow-lantern-penny"))).toBe("penny");
    expect(nearestFriend(world, spot("snow-lantern-finn"))).toBe("finn");
    expect(spot("snow-lantern-finn").z).toBeLessThan(-15);
  });

  it("puts one next to the snowman farthest west", () => {
    const s = spot("snow-lantern-snowman");
    const west = snow.SNOWMEN.reduce((a, b) => (a.x < b.x ? a : b));
    for (const snowman of snow.SNOWMEN) expect(apart(s, west)).toBeLessThanOrEqual(apart(s, snowman));
    expect(apart(s, west)).toBeLessThan(5);
  });

  it("puts one at the foot of the big snowy hill", () => {
    const big = SNOW_HILLS.reduce((a, b) => (a.height > b.height ? a : b));
    expectAtFoot(spot("snow-lantern-hill"), big);
  });

  it("puts one next to the blocks of ice", () => {
    const s = spot("snow-lantern-ice");
    expect(Math.min(...snow.ICE_STEPS.map((step) => apart(s, step) - step.radius))).toBeLessThan(5);
  });

  it("puts one on the snowy bank of the frozen lake, not on the ice", () => {
    const s = spot("snow-lantern-lake");
    const fromShore = apart(s, LAKE) - LAKE.radius;
    expect(fromShore).toBeGreaterThan(1);
    expect(fromShore).toBeLessThan(LAKE.bank);
    expect(world.slippery(s.x, s.z)).toBe(false);
  });
});

describe("the sandcastles of Seashell Bay", () => {
  const world = getWorld("beach");
  const spot = (id: string) => find(beach.SAND_PILES, id);

  it("names each place", () => {
    expect(beach.SAND_PILES.map((s) => s.id)).toEqual([
      "beach-castle-towers",
      "beach-castle-dune",
      "beach-castle-west-point",
      "beach-castle-east-point",
      "beach-castle-lighthouse",
      "beach-castle-palms",
    ]);
  });

  it("puts one next to the sandcastle towers", () => {
    const s = spot("beach-castle-towers");
    expect(Math.min(...beach.CASTLE_STEPS.map((step) => apart(s, step) - step.radius))).toBeLessThan(4);
  });

  it("puts one at the foot of the big sand dune", () => {
    const dune = BEACH_HILLS.find((h) => h.id === "big-dune")!;
    expectAtFoot(spot("beach-castle-dune"), dune);
  });

  it("puts one out on each sandy point beside the lagoon, with water a short walk away on both sides", () => {
    const west = spot("beach-castle-west-point");
    const east = spot("beach-castle-east-point");
    expect(west.x).toBeLessThan(LAGOON.x - LAGOON.radiusX);
    expect(east.x).toBeGreaterThan(LAGOON.x + LAGOON.radiusX);
    const toWater = (s: Spot, step: number) => {
      for (let d = 0; d < 20; d += 0.5) if (world.terrainHeight(s.x + d * step, s.z) < 0) return d;
      return Infinity;
    };
    for (const s of [west, east]) {
      expect(Math.abs(s.z - LAGOON.z), s.id).toBeLessThan(LAGOON.radiusZ);
      expect(toWater(s, -1), `${s.id} to the west`).toBeLessThan(12);
      expect(toWater(s, 1), `${s.id} to the east`).toBeLessThan(12);
    }
  });

  it("puts one up on the hill, by the lighthouse", () => {
    const s = spot("beach-castle-lighthouse");
    expect(apart(s, beach.LIGHTHOUSE) - beach.LIGHTHOUSE.radius).toBeLessThan(3);
    expect(world.terrainHeight(s.x, s.z)).toBeGreaterThan(3);
  });

  it("puts one next to the palm trees", () => {
    const s = spot("beach-castle-palms");
    const grove = beach.PALM_GROVE;
    expect(apart(s, grove) - grove.radius).toBeGreaterThan(1);
    expect(apart(s, grove) - grove.radius).toBeLessThan(4);
  });
});

describe("the pumpkin patches of Maple Meadow", () => {
  const world = getWorld("meadow");
  const spot = (id: string) => find(meadow.SEED_PATCHES, id);

  it("names each place", () => {
    expect(meadow.SEED_PATCHES.map((s) => s.id)).toEqual([
      "meadow-patch-hay",
      "meadow-patch-sadie",
      "meadow-patch-windmill",
      "meadow-patch-rosie",
      "meadow-patch-orchard",
      "meadow-patch-cart",
    ]);
  });

  it("puts one in front of the hay bales: nearer where Milo starts than any of the stacks", () => {
    const s = spot("meadow-patch-hay");
    expect(Math.min(...meadow.HAY_STEPS.map((step) => apart(s, step) - step.radius))).toBeLessThan(5);
    for (const stack of meadow.HAY_STEPS) expect(apart(s, MEADOW_SPAWN)).toBeLessThan(apart(stack, MEADOW_SPAWN));
  });

  it("puts one near Sadie and one near Rosie, in the north", () => {
    expect(nearestFriend(world, spot("meadow-patch-sadie"))).toBe("sadie");
    expect(nearestFriend(world, spot("meadow-patch-rosie"))).toBe("rosie");
    expect(spot("meadow-patch-rosie").z).toBeLessThan(-15);
  });

  it("puts one between the windmill and the quiet pond", () => {
    const s = spot("meadow-patch-windmill");
    const detour = apart(meadow.WINDMILL, s) + apart(s, QUIET_POND) - apart(meadow.WINDMILL, QUIET_POND);
    expect(detour).toBeLessThan(1);
    expect(apart(s, QUIET_POND) - QUIET_POND.radius).toBeGreaterThan(2);
  });

  it("puts one by the apple trees, in the east", () => {
    const s = spot("meadow-patch-orchard");
    expect(apart(s, meadow.ORCHARD) - meadow.ORCHARD.radius).toBeLessThan(4);
    expect(s.x).toBeGreaterThan(20);
  });

  it("puts one next to the pumpkin cart", () => {
    const s = spot("meadow-patch-cart");
    expect(apart(s, meadow.PUMPKIN_CART) - meadow.PUMPKIN_CART.length / 2).toBeLessThan(4);
  });
});

describe("the buried fossils of Dino Valley", () => {
  const world = getWorld("valley");
  const spot = (id: string) => find(valley.FOSSIL_DIGS, id);

  it("names each place", () => {
    expect(valley.FOSSIL_DIGS.map((s) => s.id)).toEqual([
      "valley-fossil-eggs",
      "valley-fossil-trees",
      "valley-fossil-crater",
      "valley-fossil-rocks",
      "valley-fossil-rory",
      "valley-fossil-foot",
    ]);
  });

  it("puts one next to the giant spotted eggs", () => {
    const s = spot("valley-fossil-eggs");
    expect(Math.min(...valley.GIANT_EGGS.map((egg) => apart(s, egg) - egg.radius))).toBeLessThan(4);
  });

  it("puts one beside the ring of tall trees", () => {
    const s = spot("valley-fossil-trees");
    expect(apart(s, valley.GROVE) - valley.GROVE.radius).toBeLessThan(4);
  });

  it("puts one up on Bubble Mountain, on the rim of the crater", () => {
    const s = spot("valley-fossil-crater");
    const fromRim = apart(s, MOUNTAIN) - MOUNTAIN.crater.radius;
    expect(fromRim).toBeGreaterThan(0.5);
    expect(fromRim).toBeLessThan(3);
    expect(world.terrainHeight(s.x, s.z)).toBeGreaterThan(MOUNTAIN.height);
  });

  it("puts one near the big round rocks", () => {
    const s = spot("valley-fossil-rocks");
    expect(Math.min(...valley.BOULDERS.map((rock) => apart(s, rock) - rock.radius))).toBeLessThan(4.5);
  });

  it("puts one near Rory", () => {
    expect(nearestFriend(world, spot("valley-fossil-rory"))).toBe("rory");
  });

  it("puts one at the foot of Bubble Mountain", () => {
    expectAtFoot(spot("valley-fossil-foot"), MOUNTAIN);
  });
});

describe("the dry drinking pools of Sunny Savanna", () => {
  const world = getWorld("savanna");
  const spot = (id: string) => find(savanna.DRINKING_POOLS, id);

  it("names each place", () => {
    expect(savanna.DRINKING_POOLS.map((s) => s.id)).toEqual([
      "savanna-pool-towers",
      "savanna-pool-acacias",
      "savanna-pool-mika",
      "savanna-pool-baobab",
      "savanna-pool-zara",
      "savanna-pool-sunrise",
    ]);
  });

  it("puts one next to the termite towers", () => {
    const s = spot("savanna-pool-towers");
    expect(Math.min(...savanna.TERMITE_TOWERS.map((tower) => apart(s, tower) - tower.radius))).toBeLessThan(4);
  });

  it("puts one beside the ring of acacia trees", () => {
    const s = spot("savanna-pool-acacias");
    expect(apart(s, savanna.GROVE) - savanna.GROVE.radius).toBeLessThan(4);
  });

  it("puts one near Mika and one near Zara", () => {
    expect(nearestFriend(world, spot("savanna-pool-mika"))).toBe("mika");
    expect(nearestFriend(world, spot("savanna-pool-zara"))).toBe("zara");
  });

  it("puts one near the big baobab tree, outside its shade", () => {
    const fromTrunk = apart(spot("savanna-pool-baobab"), savanna.BAOBAB);
    expect(fromTrunk).toBeGreaterThan(savanna.BAOBAB.reach);
    expect(fromTrunk).toBeLessThan(savanna.BAOBAB.reach + 3);
  });

  it("puts one at the foot of the sunny hill", () => {
    expectAtFoot(spot("savanna-pool-sunrise"), SAVANNA_HILLS[1]);
  });
});

describe("the fallen birdhouses of Jungle Falls", () => {
  const world = getWorld("jungle");
  const spot = (id: string) => find(jungle.BIRDHOUSES, id);

  it("names each place", () => {
    expect(jungle.BIRDHOUSES.map((s) => s.id)).toEqual([
      "jungle-birdhouse-kapok",
      "jungle-birdhouse-boulders",
      "jungle-birdhouse-sasha",
      "jungle-birdhouse-lulu",
      "jungle-birdhouse-sunrise",
      "jungle-birdhouse-palms",
    ]);
  });

  it("puts one next to the mossy boulders", () => {
    const s = spot("jungle-birdhouse-boulders");
    expect(Math.min(...jungle.MOSSY_BOULDERS.map((b) => apart(s, b) - b.radius))).toBeLessThan(4);
  });

  it("puts one beside the ring of palm trees, outside the ring", () => {
    const s = spot("jungle-birdhouse-palms");
    expect(apart(s, jungle.PALM_RING) - jungle.PALM_RING.radius).toBeGreaterThan(3);
    expect(apart(s, jungle.PALM_RING) - jungle.PALM_RING.radius).toBeLessThan(4.5);
  });

  it("puts one near Sasha and one near Lulu", () => {
    expect(nearestFriend(world, spot("jungle-birdhouse-sasha"))).toBe("sasha");
    expect(nearestFriend(world, spot("jungle-birdhouse-lulu"))).toBe("lulu");
  });

  it("puts one near the big kapok tree, outside its shade", () => {
    const fromTrunk = apart(spot("jungle-birdhouse-kapok"), jungle.KAPOK);
    expect(fromTrunk).toBeGreaterThan(jungle.KAPOK.reach);
    expect(fromTrunk).toBeLessThan(jungle.KAPOK.reach + 3);
  });

  it("puts one at the foot of the sunny hill", () => {
    expectAtFoot(spot("jungle-birdhouse-sunrise"), JUNGLE_HILLS[1]);
  });
});

describe("the toy rockets of the Stardust Moon", () => {
  const world = getWorld("moon");
  const spot = (id: string) => find(moon.LAUNCH_PADS, id);

  it("stands every launch pad on level ground, so that none is half under the dust", () => {
    for (const { id, x, y, z } of moon.LAUNCH_PADS) {
      const rises = Array.from({ length: 16 }, (_, i) => world.terrainHeight(x + Math.cos(i * 0.3927) * 0.9, z + Math.sin(i * 0.3927) * 0.9) - y);
      expect(Math.max(...rises), id).toBeLessThan(0.06);
    }
  });

  it("names each place", () => {
    expect(moon.LAUNCH_PADS.map((s) => s.id)).toEqual([
      "moon-rocket-dish",
      "moon-rocket-rocks",
      "moon-rocket-dusty",
      "moon-rocket-mimi",
      "moon-rocket-hill",
      "moon-rocket-stones",
    ]);
  });

  it("puts one near the dish and the spoon, nearer the dish", () => {
    const s = spot("moon-rocket-dish");
    expect(apart(s, moon.DISH) - moon.DISH.radius).toBeLessThan(4.5);
    expect(apart(s, moon.DISH)).toBeLessThan(apart(s, moon.SPOON));
  });

  it("puts one next to the big moon rocks", () => {
    const s = spot("moon-rocket-rocks");
    expect(Math.min(...moon.MOON_ROCKS.map((b) => apart(s, b) - b.radius))).toBeLessThan(4);
  });

  it("puts one beside the ring of tall stones, outside the ring", () => {
    const s = spot("moon-rocket-stones");
    expect(apart(s, moon.STONE_RING) - moon.STONE_RING.radius).toBeGreaterThan(3);
    expect(apart(s, moon.STONE_RING) - moon.STONE_RING.radius).toBeLessThan(4.5);
  });

  it("puts one near Dusty and one near Mimi", () => {
    expect(nearestFriend(world, spot("moon-rocket-dusty"))).toBe("dusty");
    expect(nearestFriend(world, spot("moon-rocket-mimi"))).toBe("mimi");
  });

  it("puts one at the foot of the little hill", () => {
    expectAtFoot(spot("moon-rocket-hill"), MOON_HILLS[1]);
  });
});

describe("the sleepy clams of Sparkle Reef", () => {
  const world = getWorld("reef");
  const spot = (id: string) => find(reef.CLAMS, id);

  it("names each place", () => {
    expect(reef.CLAMS.map((s) => s.id)).toEqual([
      "reef-clam-chest",
      "reef-clam-corals",
      "reef-clam-mound",
      "reef-clam-simon",
      "reef-clam-sandy",
      "reef-clam-kelp",
    ]);
  });

  it("puts one near the treasure chest and the old helmet, nearer the chest", () => {
    const s = spot("reef-clam-chest");
    expect(apart(s, reef.CHEST) - reef.CHEST.radius).toBeLessThan(4.5);
    expect(apart(s, reef.CHEST)).toBeLessThan(apart(s, reef.HELMET));
  });

  it("puts one next to the big brain corals", () => {
    const s = spot("reef-clam-corals");
    expect(Math.min(...reef.BRAIN_CORALS.map((b) => apart(s, b) - b.radius))).toBeLessThan(4);
  });

  it("puts one on the flat top of the far mound, in the north", () => {
    const s = spot("reef-clam-mound");
    const far = REEF_HILLS[1];
    expect(far.z).toBeLessThan(-40);
    expect(apart(s, far)).toBeLessThan(far.topRadius);
    // Well above the sand around the mound: a child sees it from the trail to Della.
    expect(s.y - world.terrainHeight(far.x + far.radius + 2, far.z)).toBeGreaterThan(1.5);
  });

  it("puts one near Simon", () => {
    expect(nearestFriend(world, spot("reef-clam-simon"))).toBe("simon");
  });

  it("puts one at the foot of the sandy mound", () => {
    expectAtFoot(spot("reef-clam-sandy"), REEF_HILLS[0]);
  });

  it("puts one just outside the kelp forest, in open water", () => {
    const fromForest = apart(spot("reef-clam-kelp"), KELP_FOREST) - KELP_FOREST.radius;
    expect(fromForest).toBeGreaterThan(2);
    expect(fromForest).toBeLessThan(5);
  });
});

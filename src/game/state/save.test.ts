import { describe, expect, it } from "vitest";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { Meadow } from "@/game/chapter/flowers";
import { bringHome, createProgress, finishPicture, followMilo, keepFlowers, takePhotograph, type Progress } from "@/game/logic/progression";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { DEFAULT_SETTINGS, sanitizeProgress, sanitizeSettings, sanitizeWorld } from "./save";

/** Friendship Field after a short walk. */
const SOME_FLOWERS = ((meadow) => {
  for (let z = -40; z < 40; z++) meadow.tread(z / 2, z);
  return meadow.pack();
})(new Meadow());

const starIds = getWorld("forest").stars.map((s) => s.id);
const snowStarIds = getWorld("snow").stars.map((s) => s.id);
const ducklingIds = getWorld("forest").mission.littleOnes.map((d) => d.id);
const chickIds = getWorld("snow").mission.littleOnes.map((c) => c.id);
const beachStarIds = getWorld("beach").stars.map((s) => s.id);
const hatchlingIds = getWorld("beach").mission.littleOnes.map((h) => h.id);
const meadowStarIds = getWorld("meadow").stars.map((s) => s.id);
const hogletIds = getWorld("meadow").mission.littleOnes.map((h) => h.id);
const valleyStarIds = getWorld("valley").stars.map((s) => s.id);
const trikeIds = getWorld("valley").mission.littleOnes.map((t) => t.id);
const gemIds = getWorld("valley").hunt!.items.map((g) => g.id);
const flowerIds = getWorld("forest").job.spots.map((s) => s.id);
const fossilIds = getWorld("valley").job.spots.map((s) => s.id);
const lanternIds = getWorld("snow").job.spots.map((s) => s.id);
const savannaStarIds = getWorld("savanna").stars.map((s) => s.id);
const calfIds = getWorld("savanna").mission.littleOnes.map((c) => c.id);
const savannaGemIds = getWorld("savanna").hunt!.items.map((g) => g.id);
const poolIds = getWorld("savanna").job.spots.map((s) => s.id);
const jungleStarIds = getWorld("jungle").stars.map((s) => s.id);
const pupIds = getWorld("jungle").mission.littleOnes.map((p) => p.id);
const jungleGemIds = getWorld("jungle").hunt!.items.map((g) => g.id);
const birdhouseIds = getWorld("jungle").job.spots.map((s) => s.id);
const moonStarIds = getWorld("moon").stars.map((s) => s.id);
const mouseIds = getWorld("moon").mission.littleOnes.map((m) => m.id);
const moonGemIds = getWorld("moon").hunt!.items.map((g) => g.id);
const rocketIds = getWorld("moon").job.spots.map((s) => s.id);
const reefStarIds = getWorld("reef").stars.map((s) => s.id);
const seahorseIds = getWorld("reef").mission.littleOnes.map((s) => s.id);
const reefGemIds = getWorld("reef").hunt!.items.map((g) => g.id);
const clamIds = getWorld("reef").job.spots.map((s) => s.id);
const peaksStarIds = getWorld("peaks").stars.map((s) => s.id);
const cubIds = getWorld("peaks").mission.littleOnes.map((c) => c.id);
const peaksGemIds = getWorld("peaks").hunt!.items.map((g) => g.id);
const kiteIds = getWorld("peaks").job.spots.map((s) => s.id);
const canyonStarIds = getWorld("canyon").stars.map((s) => s.id);
const kitIds = getWorld("canyon").mission.littleOnes.map((k) => k.id);
const canyonGemIds = getWorld("canyon").hunt!.items.map((g) => g.id);
const flagIds = getWorld("canyon").job.spots.map((s) => s.id);
const townStarIds = getWorld("town").stars.map((s) => s.id);
const beaverKitIds = getWorld("town").mission.littleOnes.map((k) => k.id);
const townGemIds = getWorld("town").hunt!.items.map((g) => g.id);
const doorIds = getWorld("town").job.spots.map((s) => s.id);
const harbourStarIds = getWorld("harbour").stars.map((s) => s.id);
const pufflingIds = getWorld("harbour").mission.littleOnes.map((p) => p.id);
const harbourGemIds = getWorld("harbour").hunt!.items.map((g) => g.id);
const netIds = getWorld("harbour").job.spots.map((s) => s.id);
const gardenWorld = getWorld("garden");
const cityWorld = getWorld("city");
const castleWorld = getWorld("castle");
const fairWorld = getWorld("funfair");
const airfieldWorld = getWorld("airfield");

/** Fresh progress with some fields of one world's page replaced. */
function withPage(world: WorldId, page: Record<string, unknown>): Record<string, unknown> {
  const fresh = createProgress();
  return { ...fresh, [world]: { ...fresh[world], ...page } };
}

describe("sanitizeProgress", () => {
  it("returns fresh progress for anything that is not a save", () => {
    for (const junk of [null, undefined, 42, "hello", [], { stars: "nope" }, { forest: "nope", snow: 7 }]) {
      expect(sanitizeProgress(junk)).toEqual(createProgress());
    }
  });

  it("keeps a valid save exactly as it was", () => {
    const save = {
      forest: {
        stars: [starIds[0], starIds[3]],
        found: [ducklingIds[1]],
        mission: "active",
        puzzles: { colors: 2, shapes: 0 },
        treasures: [],
        jobs: [flowerIds[3], flowerIds[0]],
        tunes: 2,
      },
      snow: {
        stars: [snowStarIds[2]],
        found: [...chickIds],
        mission: "complete",
        puzzles: { counting: 3, sizes: 1 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      beach: {
        stars: [beachStarIds[9], beachStarIds[0]],
        found: [hatchlingIds[2]],
        mission: "active",
        puzzles: { patterns: 1, adding: 3 },
        treasures: [],
        jobs: [],
        tunes: 3,
      },
      meadow: {
        stars: [meadowStarIds[4], meadowStarIds[1], meadowStarIds[8]],
        found: [hogletIds[1], hogletIds[0]],
        mission: "active",
        puzzles: { letters: 2, sequence: 0 },
        treasures: [],
        jobs: [],
        tunes: 1,
      },
      valley: {
        stars: [valleyStarIds[19], valleyStarIds[0]],
        found: [trikeIds[4], trikeIds[1]],
        mission: "active",
        puzzles: { halves: 3, shadows: 0, subtracting: 1, mixing: 2 },
        treasures: [gemIds[6], gemIds[2]],
        jobs: [...fossilIds],
        tunes: 0,
      },
      savanna: {
        stars: [savannaStarIds[12], savannaStarIds[3]],
        found: [calfIds[3]],
        mission: "active",
        puzzles: { heights: 3, fives: 2, tracks: 0, solids: 1 },
        treasures: [savannaGemIds[7]],
        jobs: [poolIds[1], poolIds[5]],
        tunes: 1,
      },
      jungle: {
        stars: [jungleStarIds[7], jungleStarIds[19], jungleStarIds[0]],
        found: [pupIds[4], pupIds[0]],
        mission: "active",
        puzzles: { opposites: 3, weather: 1, growing: 0, clocks: 2 },
        treasures: [jungleGemIds[3]],
        jobs: [birdhouseIds[2]],
        tunes: 3,
      },
      moon: {
        stars: [moonStarIds[16], moonStarIds[2]],
        found: [mouseIds[2], mouseIds[4], mouseIds[0]],
        mission: "active",
        puzzles: { phases: 1, arrows: 3, teens: 0, lowercase: 2 },
        treasures: [moonGemIds[5], moonGemIds[0]],
        jobs: [rocketIds[4]],
        tunes: 2,
      },
      reef: {
        stars: [reefStarIds[19], reefStarIds[5], reefStarIds[0]],
        found: [seahorseIds[1], seahorseIds[3]],
        mission: "active",
        puzzles: { floating: 3, twos: 0, ordinals: 2, comparing: 1 },
        treasures: [reefGemIds[2]],
        jobs: [clamIds[0], clamIds[3]],
        tunes: 1,
      },
      peaks: {
        stars: [peaksStarIds[3], peaksStarIds[17]],
        found: [cubIds[0], cubIds[4]],
        mission: "active",
        puzzles: { racing: 3, flying: 1, climbing: 0, herding: 2 },
        treasures: [peaksGemIds[6]],
        jobs: [kiteIds[2], kiteIds[5]],
        tunes: 2,
      },
      canyon: {
        stars: [canyonStarIds[13], canyonStarIds[0], canyonStarIds[19]],
        found: [kitIds[3], kitIds[1]],
        mission: "active",
        puzzles: { laps: 3, gates: 1, jumps: 0, parcels: 2, parking: 3, skittles: 1 },
        treasures: [canyonGemIds[5], canyonGemIds[0]],
        jobs: [flagIds[4]],
        tunes: 1,
      },
      town: {
        stars: [townStarIds[7], townStarIds[2]],
        found: [beaverKitIds[0], beaverKitIds[4], beaverKitIds[2]],
        mission: "active",
        puzzles: { digging: 3, stacking: 2, bridging: 0, weighing: 1, rolling: 3, piping: 2 },
        treasures: [townGemIds[3]],
        jobs: [doorIds[1], doorIds[5]],
        tunes: 2,
      },
      railway: {
        stars: ["railway-star-mailbags"],
        found: ["conker", "dapple"],
        mission: "active",
        puzzles: { steaming: 1, coupling: 3, stopping: 2, shunting: 0, chiming: 3, routing: 1 },
        treasures: [],
        jobs: ["railway-bell-2", "railway-bell-6"],
        tunes: 1,
      },
      harbour: {
        stars: [harbourStarIds[11], harbourStarIds[4]],
        found: [pufflingIds[3], pufflingIds[1]],
        mission: "active",
        puzzles: { sailing: 2, charting: 3, paying: 1, sharing: 0, mooring: 3, tallying: 1 },
        treasures: [harbourGemIds[6]],
        jobs: [netIds[2], netIds[0]],
        tunes: 1,
      },
      garden: {
        stars: [gardenWorld.stars[3].id, gardenWorld.stars[13].id],
        found: ["smudge", "fleck"],
        mission: "active",
        puzzles: { skimming: 3, planting: 1, doubling: 0, mirroring: 2, slicing: 3, drumming: 1 },
        treasures: [gardenWorld.hunt!.items[7].id],
        jobs: [gardenWorld.job.spots[0].id, gardenWorld.job.spots[4].id],
        tunes: 1,
      },
      city: {
        stars: [cityWorld.stars[2].id, cityWorld.stars[17].id],
        found: ["gizmo", "widget"],
        mission: "active",
        puzzles: { hovering: 2, coding: 3, gearing: 1, wiring: 0, beaming: 3, sifting: 1 },
        treasures: [cityWorld.hunt!.items[6].id],
        jobs: [cityWorld.job.spots[1].id, cityWorld.job.spots[5].id],
        tunes: 2,
      },
      castle: {
        stars: [castleWorld.stars[2].id, castleWorld.stars[17].id],
        found: ["waffle", "dimple"],
        mission: "active",
        puzzles: { galloping: 2, reading: 3, spelling: 0, rhyming: 1, telling: 3, shelving: 2 },
        treasures: [castleWorld.hunt!.items[5].id],
        jobs: [castleWorld.job.spots[3].id, castleWorld.job.spots[1].id],
        tunes: 2,
      },
      funfair: {
        stars: [fairWorld.stars[0].id, fairWorld.stars[19].id],
        found: ["echo", "dusky"],
        mission: "active",
        puzzles: { marbling: 2, coasting: 3, putting: 1, tossing: 0, wheeling: 3, tiling: 1 },
        treasures: [fairWorld.hunt!.items[0].id, fairWorld.hunt!.items[7].id],
        jobs: [fairWorld.job.spots[1].id, fairWorld.job.spots[5].id],
        tunes: 2,
      },
      airfield: {
        stars: [airfieldWorld.stars[4].id, airfieldWorld.stars[18].id],
        found: ["flit", "puff", "gust"],
        mission: "active",
        puzzles: { zooming: 3, drawing: 1, posting: 2, spotting: 0, landing: 3, balancing: 1 },
        treasures: [airfieldWorld.hunt!.items[2].id],
        jobs: [airfieldWorld.job.spots[0].id, airfieldWorld.job.spots[4].id],
        tunes: 1,
      },
      chapter: { home: ["moon", "forest", "city"], photo: false, field: { followed: true, pictures: 3, open: SOME_FLOWERS } },
    };
    expect(sanitizeProgress(save)).toEqual(save);
  });

  it("drops unknown and duplicate stars", () => {
    const save = withPage("forest", { stars: [starIds[0], "star-hacked", starIds[0], 7] });
    expect(sanitizeProgress(save).forest.stars).toEqual([starIds[0]]);
  });

  it("drops a star written on the page of another world", () => {
    const save = withPage("snow", { stars: [starIds[0], snowStarIds[0]] });
    expect(sanitizeProgress(save).snow.stars).toEqual([snowStarIds[0]]);
  });

  it("clamps puzzle rounds into range and rounds fractions down", () => {
    expect(sanitizeProgress(withPage("forest", { puzzles: { colors: 99, shapes: -3 } })).forest.puzzles).toEqual({
      colors: 3,
      shapes: 0,
    });
    expect(sanitizeProgress(withPage("snow", { puzzles: { counting: 1.9, sizes: "2" } })).snow.puzzles).toEqual({
      counting: 1,
      sizes: 0,
    });
  });

  it("keeps only the puzzles that belong to a world", () => {
    const save = withPage("snow", { puzzles: { counting: 2, colors: 3 } });
    expect(sanitizeProgress(save).snow.puzzles).toEqual({ counting: 2, sizes: 0 });
  });

  it("repairs a mission that claims to be complete without all little ones", () => {
    const broken = withPage("snow", { mission: "complete", found: [chickIds[0]] });
    expect(sanitizeProgress(broken).snow.mission).toBe("active");
  });

  it("marks the mission as active when little ones were found but the status was lost", () => {
    const broken = withPage("forest", { mission: "banana", found: [ducklingIds[0]] });
    expect(sanitizeProgress(broken).forest.mission).toBe("active");
  });

  it("stores nothing personal: only the known worlds with their seven fields, the last chapter with its three and Friendship Field with its three survive", () => {
    const save = { ...withPage("forest", { name: "Sam", age: 6 }), location: "home" };
    const clean = sanitizeProgress(save);
    expect(Object.keys(clean).sort()).toEqual(["airfield", "beach", "canyon", "castle", "chapter", "city", "forest", "funfair", "garden", "harbour", "jungle", "meadow", "moon", "peaks", "railway", "reef", "savanna", "snow", "town", "valley"]);
    expect(Object.keys(clean.chapter).sort()).toEqual(["field", "home", "photo"]);
    const { field } = sanitizeProgress({ ...save, chapter: { field: { followed: true, pictures: 1, open: "", name: "Sam" } } }).chapter;
    expect(field).toEqual({ followed: true, pictures: 1, open: "" });
    for (const world of WORLD_IDS) {
      expect(Object.keys(clean[world]).sort(), world).toEqual(["found", "jobs", "mission", "puzzles", "stars", "treasures", "tunes"]);
    }
  });
});

describe("saves from before Snowflake Hills", () => {
  const oldSave = {
    stars: [starIds[0], starIds[3], starIds[5]],
    ducklings: [ducklingIds[0], ducklingIds[1], ducklingIds[2]],
    rescue: "complete",
    puzzles: { colors: 3, shapes: 1 },
  };

  it("become the Rainbow Forest page, with nothing lost", () => {
    expect(sanitizeProgress(oldSave).forest).toEqual({
      stars: oldSave.stars,
      found: oldSave.ducklings,
      mission: "complete",
      puzzles: { colors: 3, shapes: 1 },
      treasures: [],
      jobs: [],
      tunes: 0,
    });
  });

  it("start Snowflake Hills from the beginning", () => {
    expect(sanitizeProgress(oldSave).snow).toEqual(createProgress().snow);
  });

  it("are still repaired like any other save", () => {
    const broken = { ...oldSave, ducklings: [ducklingIds[0]], stars: [starIds[0], "star-hacked"] };
    const clean = sanitizeProgress(broken);
    expect(clean.forest.mission).toBe("active");
    expect(clean.forest.stars).toEqual([starIds[0]]);
  });
});

describe("saves from before Seashell Bay", () => {
  const twoWorlds = {
    forest: { stars: [starIds[0], starIds[1]], found: [...ducklingIds], mission: "complete", puzzles: { colors: 3, shapes: 2 } },
    snow: { stars: [snowStarIds[4]], found: [chickIds[0]], mission: "active", puzzles: { counting: 1, sizes: 0 } },
  };

  it("keep both of their pages exactly as they were", () => {
    const loaded = sanitizeProgress(twoWorlds);
    expect(loaded.forest).toEqual({ ...twoWorlds.forest, treasures: [], jobs: [], tunes: 0 });
    expect(loaded.snow).toEqual({ ...twoWorlds.snow, treasures: [], jobs: [], tunes: 0 });
  });

  it("start Seashell Bay from the beginning", () => {
    expect(sanitizeProgress(twoWorlds).beach).toEqual(createProgress().beach);
    expect(sanitizeProgress(twoWorlds).beach.puzzles).toEqual({ patterns: 0, adding: 0 });
  });
});

describe("the Seashell Bay page", () => {
  it("drops stars and little ones that belong to other worlds", () => {
    const save = withPage("beach", { stars: [starIds[0], beachStarIds[3]], found: [chickIds[0], hatchlingIds[1]] });
    const clean = sanitizeProgress(save).beach;
    expect(clean.stars).toEqual([beachStarIds[3]]);
    expect(clean.found).toEqual([hatchlingIds[1]]);
    expect(clean.mission).toBe("active");
  });

  it("keeps only its own two games", () => {
    const save = withPage("beach", { puzzles: { patterns: 2, adding: 7, counting: 3 } });
    expect(sanitizeProgress(save).beach.puzzles).toEqual({ patterns: 2, adding: 3 });
  });
});

describe("saves from before Maple Meadow", () => {
  const threeWorlds = {
    forest: { stars: [...starIds], found: [...ducklingIds], mission: "complete", puzzles: { colors: 3, shapes: 3 } },
    snow: { stars: [snowStarIds[4], snowStarIds[0]], found: [chickIds[2]], mission: "active", puzzles: { counting: 2, sizes: 0 } },
    beach: { stars: [beachStarIds[7]], found: [], mission: "not-started", puzzles: { patterns: 0, adding: 1 } },
  };

  it("keep all three of their pages exactly as they were", () => {
    const loaded = sanitizeProgress(threeWorlds);
    expect(loaded.forest).toEqual({ ...threeWorlds.forest, treasures: [], jobs: [], tunes: 0 });
    expect(loaded.snow).toEqual({ ...threeWorlds.snow, treasures: [], jobs: [], tunes: 0 });
    expect(loaded.beach).toEqual({ ...threeWorlds.beach, treasures: [], jobs: [], tunes: 0 });
  });

  it("start Maple Meadow from the beginning", () => {
    expect(sanitizeProgress(threeWorlds).meadow).toEqual(createProgress().meadow);
    expect(sanitizeProgress(threeWorlds).meadow.puzzles).toEqual({ letters: 0, sequence: 0 });
  });
});

describe("the Maple Meadow page", () => {
  it("drops stars and little ones that belong to other worlds", () => {
    const save = withPage("meadow", { stars: [beachStarIds[0], meadowStarIds[6]], found: [hatchlingIds[0], hogletIds[2]] });
    const clean = sanitizeProgress(save).meadow;
    expect(clean.stars).toEqual([meadowStarIds[6]]);
    expect(clean.found).toEqual([hogletIds[2]]);
    expect(clean.mission).toBe("active");
  });

  it("keeps only its own two games", () => {
    const save = withPage("meadow", { puzzles: { letters: 9, sequence: 1, adding: 3 } });
    expect(sanitizeProgress(save).meadow.puzzles).toEqual({ letters: 3, sequence: 1 });
  });
});

describe("saves from before Dino Valley", () => {
  // What the game wrote when it had four worlds: no page for the valley, and no list of treasures anywhere.
  const fourWorlds = {
    forest: { stars: [...starIds], found: [...ducklingIds], mission: "complete", puzzles: { colors: 3, shapes: 3 } },
    snow: { stars: [...snowStarIds], found: [...chickIds], mission: "complete", puzzles: { counting: 3, sizes: 3 } },
    beach: { stars: [beachStarIds[7], beachStarIds[2]], found: [hatchlingIds[1]], mission: "active", puzzles: { patterns: 2, adding: 1 } },
    meadow: { stars: [meadowStarIds[0]], found: [], mission: "not-started", puzzles: { letters: 0, sequence: 3 } },
  };

  it("keep all four of their pages, with nothing lost and empty lists of treasures and jobs, and no tunes, added", () => {
    const loaded = sanitizeProgress(fourWorlds);
    for (const world of ["forest", "snow", "beach", "meadow"] as const) {
      expect(loaded[world], world).toEqual({ ...fourWorlds[world], treasures: [], jobs: [], tunes: 0 });
    }
  });

  it("start Dino Valley from the beginning", () => {
    expect(sanitizeProgress(fourWorlds).valley).toEqual(createProgress().valley);
    expect(sanitizeProgress(fourWorlds).valley.puzzles).toEqual({ halves: 0, shadows: 0, subtracting: 0, mixing: 0 });
    expect(sanitizeProgress(fourWorlds).valley.treasures).toEqual([]);
  });
});

describe("saves from before Sunny Savanna", () => {
  // What the game wrote when it had five worlds: every page it knew, and none for the savanna.
  const fresh = createProgress();
  const fiveWorlds = {
    forest: { ...fresh.forest, stars: [...starIds], found: [...ducklingIds], mission: "complete", puzzles: { colors: 3, shapes: 3 } },
    snow: fresh.snow,
    beach: fresh.beach,
    meadow: { ...fresh.meadow, stars: [meadowStarIds[2]] },
    valley: { ...fresh.valley, stars: [valleyStarIds[5]], treasures: [gemIds[0]], jobs: [fossilIds[2]], tunes: 2 },
  };

  it("keep all five of their pages, with nothing lost", () => {
    const loaded = sanitizeProgress(fiveWorlds);
    for (const world of ["forest", "snow", "beach", "meadow", "valley"] as const) {
      expect(loaded[world], world).toEqual(fiveWorlds[world]);
    }
  });

  it("start Sunny Savanna from the beginning", () => {
    expect(sanitizeProgress(fiveWorlds).savanna).toEqual(createProgress().savanna);
    expect(sanitizeProgress(fiveWorlds).savanna.puzzles).toEqual({ heights: 0, fives: 0, tracks: 0, solids: 0 });
  });
});

describe("the Sunny Savanna page", () => {
  it("drops stars, calves, gems and pools that belong to other worlds or to no world", () => {
    const save = withPage("savanna", {
      stars: [valleyStarIds[0], savannaStarIds[19]],
      found: [trikeIds[0], calfIds[2], "calf-hacked"],
      treasures: [gemIds[3], savannaGemIds[4], savannaGemIds[4]],
      jobs: [fossilIds[0], poolIds[3]],
    });
    const clean = sanitizeProgress(save).savanna;
    expect(clean.stars).toEqual([savannaStarIds[19]]);
    expect(clean.found).toEqual([calfIds[2]]);
    expect(clean.treasures).toEqual([savannaGemIds[4]]);
    expect(clean.jobs).toEqual([poolIds[3]]);
    expect(clean.mission).toBe("active");
  });

  it("keeps only its own four games", () => {
    const save = withPage("savanna", { puzzles: { heights: 7, fives: 1.5, tracks: -1, solids: 3, mixing: 3 } });
    expect(sanitizeProgress(save).savanna.puzzles).toEqual({ heights: 3, fives: 1, tracks: 0, solids: 3 });
  });

  it("repairs a mission that claims to be complete with only four of the five calves", () => {
    const broken = withPage("savanna", { mission: "complete", found: calfIds.slice(1) });
    expect(sanitizeProgress(broken).savanna.mission).toBe("active");
    const whole = withPage("savanna", { mission: "complete", found: [...calfIds] });
    expect(sanitizeProgress(whole).savanna.mission).toBe("complete");
  });
});

describe("saves from before Jungle Falls", () => {
  // What the game wrote when it had six worlds: every page it knew, and none for the jungle.
  const fresh = createProgress();
  const sixWorlds = {
    forest: { ...fresh.forest, stars: [...starIds], found: [...ducklingIds], mission: "complete", puzzles: { colors: 3, shapes: 3 } },
    snow: fresh.snow,
    beach: { ...fresh.beach, stars: [beachStarIds[4]] },
    meadow: fresh.meadow,
    valley: { ...fresh.valley, treasures: [gemIds[2]], tunes: 1 },
    savanna: { ...fresh.savanna, stars: [savannaStarIds[0], savannaStarIds[11]], found: [calfIds[1]], mission: "active", jobs: [poolIds[0]] },
  };

  it("keep all six of their pages, with nothing lost", () => {
    const loaded = sanitizeProgress(sixWorlds);
    for (const world of ["forest", "snow", "beach", "meadow", "valley", "savanna"] as const) {
      expect(loaded[world], world).toEqual(sixWorlds[world]);
    }
  });

  it("start Jungle Falls from the beginning", () => {
    expect(sanitizeProgress(sixWorlds).jungle).toEqual(createProgress().jungle);
    expect(sanitizeProgress(sixWorlds).jungle.puzzles).toEqual({ opposites: 0, weather: 0, growing: 0, clocks: 0 });
  });
});

describe("the Jungle Falls page", () => {
  it("drops stars, pups, gems and birdhouses that belong to other worlds or to no world", () => {
    const save = withPage("jungle", {
      stars: [savannaStarIds[0], jungleStarIds[13]],
      found: [calfIds[0], pupIds[3], "pup-hacked"],
      treasures: [savannaGemIds[3], jungleGemIds[6], jungleGemIds[6]],
      jobs: [poolIds[0], birdhouseIds[5], "birdhouse-hacked"],
    });
    const clean = sanitizeProgress(save).jungle;
    expect(clean.stars).toEqual([jungleStarIds[13]]);
    expect(clean.found).toEqual([pupIds[3]]);
    expect(clean.treasures).toEqual([jungleGemIds[6]]);
    expect(clean.jobs).toEqual([birdhouseIds[5]]);
    expect(clean.mission).toBe("active");
  });

  it("keeps only its own four games", () => {
    const save = withPage("jungle", { puzzles: { opposites: 8, weather: 2.5, growing: -1, clocks: 3, solids: 3 } });
    expect(sanitizeProgress(save).jungle.puzzles).toEqual({ opposites: 3, weather: 2, growing: 0, clocks: 3 });
  });

  it("repairs a mission that claims to be complete with only four of the five pups", () => {
    const broken = withPage("jungle", { mission: "complete", found: pupIds.slice(0, 4) });
    expect(sanitizeProgress(broken).jungle.mission).toBe("active");
    const whole = withPage("jungle", { mission: "complete", found: [...pupIds] });
    expect(sanitizeProgress(whole).jungle.mission).toBe("complete");
  });
});

describe("saves from before Stardust Moon", () => {
  // What the game wrote when it had seven worlds: every page it knew, and none for the moon.
  const fresh = createProgress();
  const sevenWorlds = {
    forest: { ...fresh.forest, stars: [...starIds], found: [...ducklingIds], mission: "complete", puzzles: { colors: 3, shapes: 3 } },
    snow: { ...fresh.snow, jobs: [lanternIds[1]] },
    beach: fresh.beach,
    meadow: { ...fresh.meadow, stars: [meadowStarIds[6]] },
    valley: { ...fresh.valley, treasures: [gemIds[4]] },
    savanna: fresh.savanna,
    jungle: { ...fresh.jungle, stars: [jungleStarIds[2], jungleStarIds[15]], found: [pupIds[2]], mission: "active", tunes: 2 },
  };

  it("keep all seven of their pages, with nothing lost", () => {
    const loaded = sanitizeProgress(sevenWorlds);
    for (const world of ["forest", "snow", "beach", "meadow", "valley", "savanna", "jungle"] as const) {
      expect(loaded[world], world).toEqual(sevenWorlds[world]);
    }
  });

  it("start Stardust Moon from the beginning", () => {
    expect(sanitizeProgress(sevenWorlds).moon).toEqual(createProgress().moon);
    expect(sanitizeProgress(sevenWorlds).moon.puzzles).toEqual({ phases: 0, arrows: 0, teens: 0, lowercase: 0 });
  });
});

describe("saves from before Sparkle Reef", () => {
  // What the game wrote when it had eight worlds: every page it knew, and none for the reef.
  const fresh = createProgress();
  const eightWorlds = {
    forest: { ...fresh.forest, stars: [...starIds], found: [...ducklingIds], mission: "complete", puzzles: { colors: 3, shapes: 3 } },
    snow: { ...fresh.snow, jobs: [lanternIds[1]] },
    beach: fresh.beach,
    meadow: { ...fresh.meadow, stars: [meadowStarIds[6]] },
    valley: { ...fresh.valley, treasures: [gemIds[4]] },
    savanna: fresh.savanna,
    jungle: { ...fresh.jungle, stars: [jungleStarIds[2], jungleStarIds[15]], found: [pupIds[2]], mission: "active", tunes: 2 },
    moon: { ...fresh.moon, stars: [moonStarIds[3]], found: [...mouseIds], mission: "complete", jobs: [rocketIds[0], rocketIds[2]], tunes: 3 },
  };

  it("keep all eight of their pages, with nothing lost", () => {
    const loaded = sanitizeProgress(eightWorlds);
    for (const world of ["forest", "snow", "beach", "meadow", "valley", "savanna", "jungle", "moon"] as const) {
      expect(loaded[world], world).toEqual(eightWorlds[world]);
    }
  });

  it("start Sparkle Reef from the beginning", () => {
    expect(sanitizeProgress(eightWorlds).reef).toEqual(createProgress().reef);
    expect(sanitizeProgress(eightWorlds).reef.puzzles).toEqual({ floating: 0, twos: 0, ordinals: 0, comparing: 0 });
  });
});

describe("the Sparkle Reef page", () => {
  it("drops stars, baby seahorses, gems and clams that belong to other worlds or to no world", () => {
    const save = withPage("reef", {
      stars: [moonStarIds[0], reefStarIds[14]],
      found: [mouseIds[0], seahorseIds[4], "seahorse-hacked"],
      treasures: [moonGemIds[3], reefGemIds[6], reefGemIds[6]],
      jobs: [rocketIds[0], clamIds[5], "clam-hacked"],
    });
    const clean = sanitizeProgress(save).reef;
    expect(clean.stars).toEqual([reefStarIds[14]]);
    expect(clean.found).toEqual([seahorseIds[4]]);
    expect(clean.treasures).toEqual([reefGemIds[6]]);
    expect(clean.jobs).toEqual([clamIds[5]]);
    expect(clean.mission).toBe("active");
  });

  it("keeps only its own four games", () => {
    const save = withPage("reef", { puzzles: { floating: 9, twos: 1.5, ordinals: -2, comparing: 3, lowercase: 3, counting: 2 } });
    expect(sanitizeProgress(save).reef.puzzles).toEqual({ floating: 3, twos: 1, ordinals: 0, comparing: 3 });
  });

  it("repairs a mission that claims to be complete with only four of the five baby seahorses", () => {
    const broken = withPage("reef", { mission: "complete", found: seahorseIds.slice(0, 4) });
    expect(sanitizeProgress(broken).reef.mission).toBe("active");
    const whole = withPage("reef", { mission: "complete", found: [...seahorseIds] });
    expect(sanitizeProgress(whole).reef.mission).toBe("complete");
  });

  it("keeps a reef star off the page of the world before it", () => {
    const save = withPage("moon", { stars: [reefStarIds[0], moonStarIds[4]] });
    expect(sanitizeProgress(save).moon.stars).toEqual([moonStarIds[4]]);
  });
});

describe("saves from before Turbo Canyon", () => {
  // What the game wrote when it had ten worlds: every page it knew, and none for the canyon.
  const fresh = createProgress();
  const tenWorlds = {
    forest: { ...fresh.forest, stars: [...starIds], found: [...ducklingIds], mission: "complete", puzzles: { colors: 3, shapes: 3 } },
    snow: { ...fresh.snow, jobs: [lanternIds[1]] },
    beach: fresh.beach,
    meadow: { ...fresh.meadow, stars: [meadowStarIds[6]] },
    valley: { ...fresh.valley, treasures: [gemIds[4]] },
    savanna: fresh.savanna,
    jungle: { ...fresh.jungle, stars: [jungleStarIds[2], jungleStarIds[15]], found: [pupIds[2]], mission: "active", tunes: 2 },
    moon: { ...fresh.moon, stars: [moonStarIds[3]], found: [...mouseIds], mission: "complete", jobs: [rocketIds[0], rocketIds[2]], tunes: 3 },
    reef: { ...fresh.reef, stars: [reefStarIds[8]], treasures: [reefGemIds[1]], puzzles: { floating: 3, twos: 2, ordinals: 0, comparing: 0 } },
    peaks: { ...fresh.peaks, stars: [peaksStarIds[0], peaksStarIds[11]], found: [cubIds[2]], mission: "active", puzzles: { racing: 3, flying: 3, climbing: 1, herding: 0 }, jobs: [kiteIds[0]] },
  };

  it("keep all ten of their pages, with nothing lost", () => {
    const loaded = sanitizeProgress(tenWorlds);
    for (const world of ["forest", "snow", "beach", "meadow", "valley", "savanna", "jungle", "moon", "reef", "peaks"] as const) {
      expect(loaded[world], world).toEqual(tenWorlds[world]);
    }
  });

  it("start Turbo Canyon from the beginning, with all six of its games", () => {
    expect(sanitizeProgress(tenWorlds).canyon).toEqual(createProgress().canyon);
    expect(sanitizeProgress(tenWorlds).canyon.puzzles).toEqual({ laps: 0, gates: 0, jumps: 0, parcels: 0, parking: 0, skittles: 0 });
  });
});

describe("the Turbo Canyon page", () => {
  it("drops stars, kits, gems and flags that belong to other worlds or to no world", () => {
    const save = withPage("canyon", {
      stars: [peaksStarIds[0], canyonStarIds[14]],
      found: [cubIds[0], kitIds[4], "kit-hacked"],
      treasures: [peaksGemIds[3], canyonGemIds[6], canyonGemIds[6]],
      jobs: [kiteIds[0], flagIds[5], "flag-hacked"],
    });
    const clean = sanitizeProgress(save).canyon;
    expect(clean.stars).toEqual([canyonStarIds[14]]);
    expect(clean.found).toEqual([kitIds[4]]);
    expect(clean.treasures).toEqual([canyonGemIds[6]]);
    expect(clean.jobs).toEqual([flagIds[5]]);
    expect(clean.mission).toBe("active");
  });

  it("keeps only its own six games", () => {
    const save = withPage("canyon", { puzzles: { laps: 9, gates: 1.5, jumps: -2, parcels: 3, parking: "2", skittles: 2, racing: 3, counting: 2 } });
    expect(sanitizeProgress(save).canyon.puzzles).toEqual({ laps: 3, gates: 1, jumps: 0, parcels: 3, parking: 0, skittles: 2 });
  });

  it("repairs a mission that claims to be complete with only four of the five kits", () => {
    const broken = withPage("canyon", { mission: "complete", found: kitIds.slice(0, 4) });
    expect(sanitizeProgress(broken).canyon.mission).toBe("active");
    const whole = withPage("canyon", { mission: "complete", found: [...kitIds] });
    expect(sanitizeProgress(whole).canyon.mission).toBe("complete");
  });

  it("keeps a canyon star off the page of the world before it", () => {
    const save = withPage("peaks", { stars: [canyonStarIds[0], peaksStarIds[4]] });
    expect(sanitizeProgress(save).peaks.stars).toEqual([peaksStarIds[4]]);
  });

  it("saves nothing about the kart: where it was left is not kept from one visit to the next", () => {
    const save = withPage("canyon", { kart: { x: 4, z: 9, yaw: 1 }, driving: true });
    expect(Object.keys(sanitizeProgress(save).canyon).sort()).toEqual(["found", "jobs", "mission", "puzzles", "stars", "treasures", "tunes"]);
  });
});

describe("saves from before Builder's Town", () => {
  // What the game wrote when it had eleven worlds: every page it knew, and none for the town.
  const fresh = createProgress();
  const elevenWorlds = {
    forest: { ...fresh.forest, stars: [...starIds], found: [...ducklingIds], mission: "complete", puzzles: { colors: 3, shapes: 3 } },
    snow: { ...fresh.snow, jobs: [lanternIds[1]] },
    beach: fresh.beach,
    meadow: { ...fresh.meadow, stars: [meadowStarIds[6]] },
    valley: { ...fresh.valley, treasures: [gemIds[4]] },
    savanna: fresh.savanna,
    jungle: { ...fresh.jungle, stars: [jungleStarIds[2]], found: [pupIds[2]], mission: "active", tunes: 2 },
    moon: { ...fresh.moon, stars: [moonStarIds[3]], found: [...mouseIds], mission: "complete", jobs: [rocketIds[0], rocketIds[2]], tunes: 3 },
    reef: { ...fresh.reef, stars: [reefStarIds[8]], treasures: [reefGemIds[1]], puzzles: { floating: 3, twos: 2, ordinals: 0, comparing: 0 } },
    peaks: { ...fresh.peaks, stars: [peaksStarIds[0]], found: [cubIds[2]], mission: "active", puzzles: { racing: 3, flying: 3, climbing: 1, herding: 0 }, jobs: [kiteIds[0]] },
    canyon: {
      ...fresh.canyon,
      stars: [canyonStarIds[5], canyonStarIds[12]],
      found: [...kitIds],
      mission: "complete",
      puzzles: { laps: 3, gates: 2, jumps: 3, parcels: 0, parking: 1, skittles: 3 },
      treasures: [canyonGemIds[2]],
      jobs: [flagIds[3]],
      tunes: 1,
    },
  };

  it("keep all eleven of their pages, with nothing lost", () => {
    const loaded = sanitizeProgress(elevenWorlds);
    for (const world of ["forest", "snow", "beach", "meadow", "valley", "savanna", "jungle", "moon", "reef", "peaks", "canyon"] as const) {
      expect(loaded[world], world).toEqual(elevenWorlds[world]);
    }
  });

  it("start Dewdrop Garden from the beginning too, with all six of its games", () => {
    expect(sanitizeProgress(elevenWorlds).garden).toEqual(createProgress().garden);
    expect(sanitizeProgress(elevenWorlds).garden.puzzles).toEqual({ skimming: 0, planting: 0, doubling: 0, mirroring: 0, slicing: 0, drumming: 0 });
  });

  it("start Cogwheel City from the beginning too, with all six of its games", () => {
    expect(sanitizeProgress(elevenWorlds).city).toEqual(createProgress().city);
    expect(sanitizeProgress(elevenWorlds).city.puzzles).toEqual({ hovering: 0, coding: 0, gearing: 0, wiring: 0, beaming: 0, sifting: 0 });
  });

  it("start Storybook Castle from the beginning too, with all six of its games", () => {
    expect(sanitizeProgress(elevenWorlds).castle).toEqual(createProgress().castle);
    expect(sanitizeProgress(elevenWorlds).castle.puzzles).toEqual({ galloping: 0, reading: 0, spelling: 0, rhyming: 0, telling: 0, shelving: 0 });
  });

  it("start Lantern Fair from the beginning too, with all six of its games", () => {
    expect(sanitizeProgress(elevenWorlds).funfair).toEqual(createProgress().funfair);
    expect(sanitizeProgress(elevenWorlds).funfair.puzzles).toEqual({ marbling: 0, coasting: 0, putting: 0, tossing: 0, wheeling: 0, tiling: 0 });
  });

  it("start Skylark Airfield from the beginning too, with all six of its games", () => {
    expect(sanitizeProgress(elevenWorlds).airfield).toEqual(createProgress().airfield);
    expect(sanitizeProgress(elevenWorlds).airfield.puzzles).toEqual({ zooming: 0, drawing: 0, posting: 0, spotting: 0, landing: 0, balancing: 0 });
  });

  it("start Builder's Town from the beginning, with all six of its games", () => {
    expect(sanitizeProgress(elevenWorlds).town).toEqual(createProgress().town);
    expect(sanitizeProgress(elevenWorlds).town.puzzles).toEqual({ digging: 0, stacking: 0, bridging: 0, weighing: 0, rolling: 0, piping: 0 });
  });
});

describe("the Builder's Town page", () => {
  it("drops stars, kits, gems and doors that belong to other worlds or to no world", () => {
    const save = withPage("town", {
      stars: [canyonStarIds[0], townStarIds[14]],
      found: [kitIds[0], beaverKitIds[4], "kit-hacked"],
      treasures: [canyonGemIds[3], townGemIds[6], townGemIds[6]],
      jobs: [flagIds[0], doorIds[5], "door-hacked"],
    });
    const clean = sanitizeProgress(save).town;
    expect(clean.stars).toEqual([townStarIds[14]]);
    expect(clean.found).toEqual([beaverKitIds[4]]);
    expect(clean.treasures).toEqual([townGemIds[6]]);
    expect(clean.jobs).toEqual([doorIds[5]]);
    expect(clean.mission).toBe("active");
  });

  it("keeps only its own six games", () => {
    const save = withPage("town", { puzzles: { digging: 9, stacking: 1.5, bridging: -2, weighing: 3, rolling: "2", piping: 2, laps: 3, counting: 2 } });
    expect(sanitizeProgress(save).town.puzzles).toEqual({ digging: 3, stacking: 1, bridging: 0, weighing: 3, rolling: 0, piping: 2 });
  });

  it("repairs a mission that claims to be complete with only four of the five kits", () => {
    const broken = withPage("town", { mission: "complete", found: beaverKitIds.slice(0, 4) });
    expect(sanitizeProgress(broken).town.mission).toBe("active");
    const whole = withPage("town", { mission: "complete", found: [...beaverKitIds] });
    expect(sanitizeProgress(whole).town.mission).toBe("complete");
  });

  it("keeps a town star off the page of the world before it", () => {
    const save = withPage("canyon", { stars: [townStarIds[0], canyonStarIds[4]] });
    expect(sanitizeProgress(save).canyon.stars).toEqual([canyonStarIds[4]]);
  });

  it("saves nothing about the digger: where it was left, or what was in its bucket, is not kept from one visit to the next", () => {
    const save = withPage("town", { digger: { x: 4, z: 9, yaw: 1 }, driving: true, bucket: 3 });
    expect(Object.keys(sanitizeProgress(save).town).sort()).toEqual(["found", "jobs", "mission", "puzzles", "stars", "treasures", "tunes"]);
  });
});

describe("the Stardust Moon page", () => {
  it("drops stars, baby mice, gems and rockets that belong to other worlds or to no world", () => {
    const save = withPage("moon", {
      stars: [jungleStarIds[0], moonStarIds[11]],
      found: [pupIds[0], mouseIds[1], "mouse-hacked"],
      treasures: [jungleGemIds[3], moonGemIds[7], moonGemIds[7]],
      jobs: [birdhouseIds[0], rocketIds[5], "rocket-hacked"],
    });
    const clean = sanitizeProgress(save).moon;
    expect(clean.stars).toEqual([moonStarIds[11]]);
    expect(clean.found).toEqual([mouseIds[1]]);
    expect(clean.treasures).toEqual([moonGemIds[7]]);
    expect(clean.jobs).toEqual([rocketIds[5]]);
    expect(clean.mission).toBe("active");
  });

  it("keeps only its own four games", () => {
    const save = withPage("moon", { puzzles: { phases: 8, arrows: 2.5, teens: -1, lowercase: 3, clocks: 3, letters: 2 } });
    expect(sanitizeProgress(save).moon.puzzles).toEqual({ phases: 3, arrows: 2, teens: 0, lowercase: 3 });
  });

  it("repairs a mission that claims to be complete with only four of the five baby mice", () => {
    const broken = withPage("moon", { mission: "complete", found: mouseIds.slice(0, 4) });
    expect(sanitizeProgress(broken).moon.mission).toBe("active");
    const whole = withPage("moon", { mission: "complete", found: [...mouseIds] });
    expect(sanitizeProgress(whole).moon.mission).toBe("complete");
  });

  it("keeps a moon star off the page of the world before it", () => {
    const save = withPage("jungle", { stars: [moonStarIds[0], jungleStarIds[4]] });
    expect(sanitizeProgress(save).jungle.stars).toEqual([jungleStarIds[4]]);
  });
});

describe("the hidden gems of the four small worlds", () => {
  const forestGemIds = getWorld("forest").hunt!.items.map((g) => g.id);
  const meadowGemIds = getWorld("meadow").hunt!.items.map((g) => g.id);

  it("keeps the gems found in each world, and drops gems that belong to another world or to none", () => {
    const fresh = createProgress();
    const save = {
      ...fresh,
      forest: { ...fresh.forest, treasures: [forestGemIds[0], gemIds[1], meadowGemIds[2], forestGemIds[3], "gem-hacked"] },
      meadow: { ...fresh.meadow, treasures: [meadowGemIds[2], forestGemIds[1]] },
    };
    const clean = sanitizeProgress(save);
    expect(clean.forest.treasures).toEqual([forestGemIds[0], forestGemIds[3]]);
    expect(clean.meadow.treasures).toEqual([meadowGemIds[2]]);
    expect(clean.valley.treasures).toEqual([]);
  });
});

describe("the Dino Valley page", () => {
  it("drops stars, little ones and gems that belong to other worlds or to no world", () => {
    const save = withPage("valley", {
      stars: [beachStarIds[0], valleyStarIds[6]],
      found: [hogletIds[0], trikeIds[2]],
      treasures: [gemIds[1], "gem-hacked", gemIds[1], 7, valleyStarIds[0], gemIds[5]],
    });
    const clean = sanitizeProgress(save).valley;
    expect(clean.stars).toEqual([valleyStarIds[6]]);
    expect(clean.found).toEqual([trikeIds[2]]);
    expect(clean.treasures).toEqual([gemIds[1], gemIds[5]]);
    expect(clean.mission).toBe("active");
  });

  it("keeps a list of treasures that is not a list from breaking the page", () => {
    for (const junk of ["all of them", 8, null, { 0: gemIds[0] }]) {
      expect(sanitizeProgress(withPage("valley", { treasures: junk })).valley.treasures).toEqual([]);
    }
  });

  it("keeps only its own four games", () => {
    const save = withPage("valley", { puzzles: { halves: 9, shadows: 1, subtracting: -2, mixing: 2.7, letters: 3 } });
    expect(sanitizeProgress(save).valley.puzzles).toEqual({ halves: 3, shadows: 1, subtracting: 0, mixing: 2 });
  });

  it("repairs a mission that claims to be complete with only four of the five little ones", () => {
    const broken = withPage("valley", { mission: "complete", found: trikeIds.slice(0, 4) });
    expect(sanitizeProgress(broken).valley.mission).toBe("active");
    const whole = withPage("valley", { mission: "complete", found: [...trikeIds] });
    expect(sanitizeProgress(whole).valley.mission).toBe("complete");
  });

  it("keeps gems off the pages of worlds that have no hunt", () => {
    const save = withPage("forest", { treasures: [gemIds[0]] });
    expect(sanitizeProgress(save).forest.treasures).toEqual([]);
  });
});

describe("sanitizeWorld", () => {
  it("keeps a world that exists", () => {
    expect(sanitizeWorld("snow")).toBe("snow");
    expect(sanitizeWorld("forest")).toBe("forest");
    expect(sanitizeWorld("beach")).toBe("beach");
    expect(sanitizeWorld("meadow")).toBe("meadow");
    expect(sanitizeWorld("valley")).toBe("valley");
    expect(sanitizeWorld("savanna")).toBe("savanna");
    expect(sanitizeWorld("jungle")).toBe("jungle");
    expect(sanitizeWorld("moon")).toBe("moon");
    expect(sanitizeWorld("reef")).toBe("reef");
    expect(sanitizeWorld("peaks")).toBe("peaks");
    expect(sanitizeWorld("canyon")).toBe("canyon");
    expect(sanitizeWorld("town")).toBe("town");
  });

  it("goes back to Rainbow Forest for anything else", () => {
    for (const junk of [undefined, null, "mars", "Moon", "Reef", "ocean", "Canyon", "desert", "Town", "builders", 3, {}]) expect(sanitizeWorld(junk)).toBe("forest");
  });
});

describe("sanitizeSettings", () => {
  it("returns the defaults for junk", () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings("loud")).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps valid settings", () => {
    const settings = {
      music: 0.2,
      sound: 1,
      voice: false,
      quality: "low",
      musicOn: false,
      soundOn: true,
      openWorlds: true,
      walked: false,
      graphics: { newLook: true, off: ["alphaFoliage"] },
    };
    expect(sanitizeSettings(settings)).toEqual(settings);
  });

  it("shows the new look unless somebody has switched it off, also for settings saved before there was one", () => {
    expect(DEFAULT_SETTINGS.graphics).toEqual({ newLook: true, off: [] });
    const old = { music: 0.5, sound: 0.8, musicOn: true, soundOn: true, voice: true, quality: "auto", openWorlds: false, walked: true };
    expect(sanitizeSettings(old).graphics).toEqual({ newLook: true, off: [] });
    expect(sanitizeSettings({ ...old, graphics: { newLook: false, off: ["snow", "subsurface"] } }).graphics).toEqual({ newLook: false, off: ["subsurface"] });
  });

  it("clamps volumes and rejects unknown quality names", () => {
    const fixed = sanitizeSettings({ ...DEFAULT_SETTINGS, music: 7, sound: -1, quality: "ultra" });
    expect(fixed.music).toBe(1);
    expect(fixed.sound).toBe(0);
    expect(fixed.quality).toBe(DEFAULT_SETTINGS.quality);
  });

  it("keeps the worlds locked unless a grown-up opened them, also for settings saved before there were two", () => {
    expect(DEFAULT_SETTINGS.openWorlds).toBe(false);
    const old = { music: 0.5, sound: 0.8, musicOn: true, soundOn: true, voice: true, quality: "auto" };
    expect(sanitizeSettings(old).openWorlds).toBe(false);
    expect(sanitizeSettings({ ...old, openWorlds: "yes" }).openWorlds).toBe(false);
  });

  it("knows whether anybody has walked here before: nobody on a new device, and somebody where settings are older than that note", () => {
    expect(DEFAULT_SETTINGS.walked).toBe(false);
    expect(sanitizeSettings(undefined).walked).toBe(false);
    expect(sanitizeSettings({ music: 0.5, voice: true }).walked).toBe(true);
    expect(sanitizeSettings({ ...DEFAULT_SETTINGS, walked: true }).walked).toBe(true);
  });
});

describe("the helping jobs", () => {
  it("keeps the jobs done in each world, and drops places that belong to another world or to none", () => {
    const fresh = createProgress();
    const save = {
      ...fresh,
      forest: { ...fresh.forest, jobs: [flowerIds[5], fossilIds[1], flowerIds[5], "flowers-hacked", flowerIds[2], gemIds[0]] },
      snow: { ...fresh.snow, jobs: [lanternIds[0], flowerIds[1]] },
    };
    const clean = sanitizeProgress(save);
    expect(clean.forest.jobs).toEqual([flowerIds[5], flowerIds[2]]);
    expect(clean.snow.jobs).toEqual([lanternIds[0]]);
    expect(clean.valley.jobs).toEqual([]);
  });

  it("keeps a list of jobs that is not a list from breaking the page", () => {
    for (const junk of ["all of them", 6, { 0: flowerIds[0] }, null]) {
      const clean = sanitizeProgress(withPage("forest", { jobs: junk, stars: [starIds[2]] }));
      expect(clean.forest.jobs).toEqual([]);
      expect(clean.forest.stars).toEqual([starIds[2]]);
    }
  });

  it("loads every save from before the jobs with nothing done and nothing else changed", () => {
    const before = createProgress() as unknown as Record<WorldId, Record<string, unknown>>;
    const old: Record<string, unknown> = {};
    for (const world of WORLD_IDS) {
      const page: Record<string, unknown> = { ...before[world], stars: world === "beach" ? [beachStarIds[3]] : [] };
      delete page.jobs;
      old[world] = page;
    }
    const loaded = sanitizeProgress(old);
    expect(loaded.beach.stars).toEqual([beachStarIds[3]]);
    for (const world of WORLD_IDS) expect(loaded[world].jobs, world).toEqual([]);
  });
});

describe("the music box tunes", () => {
  it("keeps the tunes copied in each world", () => {
    const fresh = createProgress();
    const save = { ...fresh, snow: { ...fresh.snow, tunes: 2 }, valley: { ...fresh.valley, tunes: 3 } };
    const clean = sanitizeProgress(save);
    expect(clean.snow.tunes).toBe(2);
    expect(clean.valley.tunes).toBe(3);
    expect(clean.forest.tunes).toBe(0);
  });

  it("keeps the count of tunes between none and all three, in whole tunes", () => {
    const tunes = (value: unknown) => sanitizeProgress(withPage("meadow", { tunes: value })).meadow.tunes;
    expect(tunes(99)).toBe(3);
    expect(tunes(-4)).toBe(0);
    expect(tunes(2.8)).toBe(2);
    for (const junk of ["3", null, Number.NaN, Number.POSITIVE_INFINITY, [2], { tunes: 1 }]) expect(tunes(junk), String(junk)).toBe(0);
  });

  it("loads every save from before the music boxes with no tune copied and nothing else changed", () => {
    const before = createProgress() as unknown as Record<WorldId, Record<string, unknown>>;
    const old: Record<string, unknown> = {};
    for (const world of WORLD_IDS) {
      const page: Record<string, unknown> = { ...before[world], jobs: world === "snow" ? [lanternIds[2]] : [] };
      delete page.tunes;
      old[world] = page;
    }
    const loaded = sanitizeProgress(old);
    expect(loaded.snow.jobs).toEqual([lanternIds[2]]);
    for (const world of WORLD_IDS) expect(loaded[world].tunes, world).toBe(0);
  });
});

describe("the last chapter", () => {
  const home = GUEST_WORLDS as readonly string[];
  const chapter = (value: unknown) => sanitizeProgress({ ...createProgress(), chapter: value }).chapter;
  /** Friendship Field as it is before he has been there. */
  const field = { followed: false, pictures: 0, open: "" };

  it("keeps the islands that are home and the photograph", () => {
    expect(chapter({ home: ["reef", "forest"], photo: false })).toEqual({ home: ["reef", "forest"], photo: false, field });
    expect(chapter({ home, photo: true })).toEqual({ home, photo: true, field });
    const all = takePhotograph(GUEST_WORLDS.reduce(bringHome, createProgress()));
    expect(sanitizeProgress(JSON.parse(JSON.stringify(all)))).toEqual(all);
  });

  it("keeps only islands there are, each once, and no photograph without everybody", () => {
    expect(chapter({ home: ["reef", "reef", "airfield", "atlantis", 7, null, "toString"], photo: true })).toEqual({ home: ["reef"], photo: false, field });
    expect(chapter({ home: home.slice(1), photo: true }).photo).toBe(false);
    for (const photo of ["true", 1, null, {}]) expect(chapter({ home, photo }).photo).toBe(false);
  });

  it("begins at the beginning for every save from before it, and for anything that is no chapter", () => {
    const before: Partial<Progress> & Pick<Progress, "snow"> = createProgress();
    delete before.chapter;
    expect(sanitizeProgress({ ...before, snow: { ...before.snow, tunes: 2 } })).toEqual({ ...createProgress(), snow: { ...before.snow, tunes: 2 } });
    for (const junk of [undefined, null, 4, "sea", [], ["reef"], { home: "reef" }, { home: { 0: "reef" } }]) expect(chapter(junk), JSON.stringify(junk)).toEqual({ home: [], photo: false, field });
    // The oldest saves of all were one page, and have no chapter whatever comes with them.
    expect(sanitizeProgress({ stars: [starIds[0]], ducklings: [], rescue: "active", chapter: { home, photo: true } }).chapter).toEqual({ home: [], photo: false, field });
  });

  it("does not make a page of an island out of a chapter, nor the other way round", () => {
    const clean = sanitizeProgress({ ...createProgress(), forest: { ...createProgress().forest, home, photo: true } });
    expect(clean).toEqual(createProgress());
  });
});

describe("Friendship Field", () => {
  const field = (value: unknown, photo = true) => sanitizeProgress({ ...createProgress(), chapter: { home: [...GUEST_WORLDS], photo, field: value } }).chapter.field;

  it("keeps which flowers are open, how many pictures have opened, and that everybody has followed him", () => {
    expect(field({ followed: true, pictures: 2, open: SOME_FLOWERS })).toEqual({ followed: true, pictures: 2, open: SOME_FLOWERS });
    const mine = keepFlowers(finishPicture(followMilo(createProgress()), 0), SOME_FLOWERS);
    expect(sanitizeProgress(JSON.parse(JSON.stringify(mine)))).toEqual(mine);
  });

  it("keeps it also for a child who came there with a grown-up's switch, before the photograph", () => {
    expect(field({ followed: true, pictures: 1, open: SOME_FLOWERS }, false)).toEqual({ followed: true, pictures: 1, open: SOME_FLOWERS });
    const before = sanitizeProgress({ ...createProgress(), chapter: { field: { followed: true, pictures: 1, open: "" } } });
    expect(before.chapter).toEqual({ home: [], photo: false, field: { followed: true, pictures: 1, open: "" } });
  });

  it("begins with buds for every save from before it, and for anything that is no field", () => {
    const none = { followed: false, pictures: 0, open: "" };
    for (const junk of [undefined, null, 7, "field", [], {}, { followed: "yes", pictures: "3", open: 5 }, { followed: 1, pictures: -2, open: "not flowers!" }]) expect(field(junk), JSON.stringify(junk)).toEqual(none);
    for (const pictures of [NaN, Infinity, -1, "2", null]) expect(field({ pictures }).pictures, String(pictures)).toBe(0);
    expect(field({ pictures: 2.7 }).pictures).toBe(2);
    // Of what is broken only that is lost.
    expect(field({ followed: true, pictures: 4, open: SOME_FLOWERS.slice(5) })).toEqual({ followed: true, pictures: 4, open: "" });
    expect(field({ followed: true, pictures: 4, open: SOME_FLOWERS + SOME_FLOWERS })).toEqual({ followed: true, pictures: 4, open: "" });
  });
});

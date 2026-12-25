import { describe, expect, it } from "vitest";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import {
  BADGES,
  BADGE_ORDER,
  LEVELS,
  PUZZLE_ROUNDS,
  allFound,
  allJobsDone,
  allTreasuresFound,
  allTunesCopied,
  collectStar,
  collectTreasure,
  completeMission,
  completePuzzleRound,
  computeXp,
  copyTune,
  createProgress,
  describeRewards,
  doJob,
  earnedBadges,
  findLittleOne,
  goals,
  hasStarted,
  isPuzzleComplete,
  isWorldComplete,
  isWorldOpen,
  levelForXp,
  levelProgress,
  nextPuzzleRound,
  puzzleRounds,
  starsToOpen,
  startMission,
  totalStars,
  type Progress,
} from "./progression";
import { npcDialog } from "./dialogs";
import { MINIGAMES } from "./minigames";
import { TUNE_ROUNDS } from "./tunes";

const forest = getWorld("forest");
const snow = getWorld("snow");
const beach = getWorld("beach");
const meadow = getWorld("meadow");
const valley = getWorld("valley");
const savanna = getWorld("savanna");
const jungle = getWorld("jungle");
const moon = getWorld("moon");
const reef = getWorld("reef");
const starIds = forest.stars.map((s) => s.id);
const snowStarIds = snow.stars.map((s) => s.id);
const beachStarIds = beach.stars.map((s) => s.id);
const meadowStarIds = meadow.stars.map((s) => s.id);
const ducklingIds = forest.mission.littleOnes.map((d) => d.id);
const chickIds = snow.mission.littleOnes.map((c) => c.id);
const hatchlingIds = beach.mission.littleOnes.map((h) => h.id);
const hogletIds = meadow.mission.littleOnes.map((h) => h.id);
const valleyStarIds = valley.stars.map((s) => s.id);
const trikeIds = valley.mission.littleOnes.map((t) => t.id);
const gemIds = valley.hunt!.items.map((g) => g.id);
const forestGemIds = forest.hunt!.items.map((g) => g.id);
const savannaStarIds = savanna.stars.map((s) => s.id);
const calfIds = savanna.mission.littleOnes.map((c) => c.id);
const savannaGemIds = savanna.hunt!.items.map((g) => g.id);
const jungleStarIds = jungle.stars.map((s) => s.id);
const pupIds = jungle.mission.littleOnes.map((p) => p.id);
const jungleGemIds = jungle.hunt!.items.map((g) => g.id);
const moonStarIds = moon.stars.map((s) => s.id);
const mouseIds = moon.mission.littleOnes.map((m) => m.id);
const moonGemIds = moon.hunt!.items.map((g) => g.id);
const reefStarIds = reef.stars.map((s) => s.id);
const seahorseIds = reef.mission.littleOnes.map((s) => s.id);
const reefGemIds = reef.hunt!.items.map((g) => g.id);
const peaks = getWorld("peaks");
const peaksStarIds = peaks.stars.map((s) => s.id);
const cubIds = peaks.mission.littleOnes.map((c) => c.id);
const peaksGemIds = peaks.hunt!.items.map((g) => g.id);
const canyon = getWorld("canyon");
const canyonStarIds = canyon.stars.map((s) => s.id);
const kitIds = canyon.mission.littleOnes.map((k) => k.id);
const canyonGemIds = canyon.hunt!.items.map((g) => g.id);
const town = getWorld("town");
const townStarIds = town.stars.map((s) => s.id);
const beaverKitIds = town.mission.littleOnes.map((k) => k.id);
const townGemIds = town.hunt!.items.map((g) => g.id);

/** The four worlds that were finished and published before any gem was hidden in them. */
const SMALL_WORLDS = ["forest", "snow", "beach", "meadow"] as const;
const GEM_STICKERS = { forest: "forest-gems", snow: "snow-gems", beach: "beach-gems", meadow: "meadow-gems" } as const;
/** Every world, each with the helping job added to it in a later update, and its sticker. */
const WORLDS = ["forest", "snow", "beach", "meadow", "valley", "savanna", "jungle", "moon", "reef", "peaks", "canyon", "town", "railway", "harbour", "garden", "city", "castle", "funfair", "airfield"] as const;
const JOB_STICKERS = {
  forest: "forest-flowers",
  snow: "snow-lanterns",
  beach: "beach-castles",
  meadow: "meadow-pumpkins",
  valley: "valley-fossils",
  savanna: "savanna-pools",
  jungle: "jungle-birdhouses",
  moon: "moon-rockets",
  reef: "reef-clams",
  peaks: "peaks-kites",
  canyon: "canyon-flags",
  town: "town-doors",
  railway: "railway-bells",
  harbour: "harbour-nets",
  garden: "garden-seedlings",
  city: "city-robots",
  castle: "castle-windows",
  funfair: "funfair-animals",
  airfield: "airfield-pinwheels",
} as const;
/** Every world's music box, which came after its helping job, and the sticker for copying its three tunes. */
const TUNE_STICKERS = {
  forest: "forest-tunes",
  snow: "snow-tunes",
  beach: "beach-tunes",
  meadow: "meadow-tunes",
  valley: "valley-tunes",
  savanna: "savanna-tunes",
  jungle: "jungle-tunes",
  moon: "moon-tunes",
  reef: "reef-tunes",
  peaks: "peaks-tunes",
  canyon: "canyon-tunes",
  town: "town-tunes",
  railway: "railway-tunes",
  harbour: "harbour-tunes",
  garden: "garden-tunes",
  city: "city-tunes",
  castle: "castle-tunes",
  funfair: "funfair-tunes",
  airfield: "airfield-tunes",
} as const;

function withStars(count: number, base: Progress = createProgress()): Progress {
  return starIds.slice(0, count).reduce((p, id) => collectStar(p, id), base);
}

/** Rainbow Forest's ten stars and the first few of Snowflake Hills. */
function withSnowStars(count: number): Progress {
  return snowStarIds.slice(0, count).reduce((p, id) => collectStar(p, id), withStars(10));
}

/** Everything there is to do in one world. */
function finish(world: WorldId, base: Progress = createProgress()): Progress {
  const def = getWorld(world);
  let p = def.stars.reduce((acc, star) => collectStar(acc, star.id), base);
  for (const little of def.mission.littleOnes) p = findLittleOne(p, little.id);
  p = completeMission(p, world);
  for (const puzzle of def.puzzles) {
    for (let round = 1; round <= PUZZLE_ROUNDS; round++) p = completePuzzleRound(p, puzzle, round);
  }
  for (const treasure of def.hunt?.items ?? []) p = collectTreasure(p, treasure.id);
  for (const spot of def.job.spots) p = doJob(p, spot.id);
  for (let round = 0; round < TUNE_ROUNDS; round++) p = copyTune(p, world, round);
  return p;
}

/** The same progress with no gem found in one world, as in every save from before its gems were hidden. */
function withoutGems(progress: Progress, world: WorldId): Progress {
  return { ...progress, [world]: { ...progress[world], treasures: [] } };
}

/** The same progress with no job done in one world, as in every save from before the jobs were added. */
function withoutJobs(progress: Progress, world: WorldId): Progress {
  return { ...progress, [world]: { ...progress[world], jobs: [] } };
}

/** The same progress with no tune copied in one world, as in every save from before the music boxes. */
function withoutTunes(progress: Progress, world: WorldId): Progress {
  return { ...progress, [world]: { ...progress[world], tunes: 0 } };
}

/** All three tunes of one world, and nothing else. */
function onlyTunes(world: WorldId, base: Progress = createProgress()): Progress {
  return [0, 1, 2].reduce((p, round) => copyTune(p, world, round), base);
}

/** Every job of one world, and nothing else. */
function onlyJobs(world: WorldId, base: Progress = createProgress()): Progress {
  return getWorld(world).job.spots.reduce((p, spot) => doJob(p, spot.id), base);
}

/** Every gem of one world, and nothing else. */
function onlyGems(world: WorldId, base: Progress = createProgress()): Progress {
  return getWorld(world).hunt!.items.reduce((p, gem) => collectTreasure(p, gem.id), base);
}

/** The four small worlds, finished. */
function finishFour(): Progress {
  return finish("meadow", finish("beach", finish("snow", finish("forest"))));
}

/** Every star of the first three worlds: exactly enough to open Dino Valley. */
function thirtyStars(): Progress {
  return [...starIds, ...snowStarIds, ...beachStarIds].reduce((p, id) => collectStar(p, id), createProgress());
}

/** Every star of the four small worlds and the first few of Dino Valley. */
function withValleyStars(count: number): Progress {
  const forty = [...starIds, ...snowStarIds, ...beachStarIds, ...meadowStarIds].reduce((p, id) => collectStar(p, id), createProgress());
  return valleyStarIds.slice(0, count).reduce((p, id) => collectStar(p, id), forty);
}

/** The five worlds before Sunny Savanna, finished. */
function finishFive(): Progress {
  return finish("valley", finishFour());
}

/** The six worlds before Jungle Falls, finished. */
function finishSix(): Progress {
  return finish("savanna", finishFive());
}

/** The seven worlds before the Stardust Moon, finished. */
function finishSeven(): Progress {
  return finish("jungle", finishSix());
}

/** Every star of the four small worlds and of Dino Valley, and the first few of Sunny Savanna. */
function withSavannaStars(count: number): Progress {
  return savannaStarIds.slice(0, count).reduce((p, id) => collectStar(p, id), withValleyStars(20));
}

/** The eight worlds before Sparkle Reef, finished. */
function finishEight(): Progress {
  return finish("moon", finishSeven());
}

/** The nine worlds before Breezy Peaks, finished. */
function finishNine(): Progress {
  return finish("reef", finishEight());
}

/** The ten worlds before Turbo Canyon, finished. */
function finishTen(): Progress {
  return finish("peaks", finishNine());
}

/** The eleven worlds before Builder's Town, finished. */
function finishEleven(): Progress {
  return finish("canyon", finishTen());
}

/** The first twelve worlds, finished. */
function finishTwelve(): Progress {
  return finish("town", finishEleven());
}

/** The first thirteen worlds, finished. */
function finishThirteen(): Progress {
  return finish("railway", finishTwelve());
}

/** The first fourteen worlds, finished. */
function finishFourteen(): Progress {
  return finish("harbour", finishThirteen());
}

/** The first fifteen worlds, finished. */
function finishFifteen(): Progress {
  return finish("garden", finishFourteen());
}

/** The first sixteen worlds, finished. */
function finishSixteen(): Progress {
  return finish("city", finishFifteen());
}

/** The first seventeen worlds, finished. */
function finishSeventeen(): Progress {
  return finish("castle", finishSixteen());
}

/** The first eighteen worlds, finished. */
function finishEighteen(): Progress {
  return finish("funfair", finishSeventeen());
}

/** Every star of the six worlds before it, and the first few of Jungle Falls. */
function withJungleStars(count: number): Progress {
  return jungleStarIds.slice(0, count).reduce((p, id) => collectStar(p, id), withSavannaStars(20));
}

describe("fresh progress", () => {
  it("has an empty page for every world", () => {
    expect(createProgress()).toEqual({
      forest: { stars: [], found: [], mission: "not-started", puzzles: { colors: 0, shapes: 0 }, treasures: [], jobs: [], tunes: 0 },
      snow: { stars: [], found: [], mission: "not-started", puzzles: { counting: 0, sizes: 0 }, treasures: [], jobs: [], tunes: 0 },
      beach: { stars: [], found: [], mission: "not-started", puzzles: { patterns: 0, adding: 0 }, treasures: [], jobs: [], tunes: 0 },
      meadow: { stars: [], found: [], mission: "not-started", puzzles: { letters: 0, sequence: 0 }, treasures: [], jobs: [], tunes: 0 },
      valley: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { halves: 0, shadows: 0, subtracting: 0, mixing: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      savanna: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { heights: 0, fives: 0, tracks: 0, solids: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      jungle: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { opposites: 0, weather: 0, growing: 0, clocks: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      moon: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { phases: 0, arrows: 0, teens: 0, lowercase: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      reef: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { floating: 0, twos: 0, ordinals: 0, comparing: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      peaks: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { racing: 0, flying: 0, climbing: 0, herding: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      canyon: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { laps: 0, gates: 0, jumps: 0, parcels: 0, parking: 0, skittles: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      town: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { digging: 0, stacking: 0, bridging: 0, weighing: 0, rolling: 0, piping: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      railway: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { steaming: 0, coupling: 0, stopping: 0, shunting: 0, chiming: 0, routing: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      harbour: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { sailing: 0, charting: 0, paying: 0, sharing: 0, mooring: 0, tallying: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      garden: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { skimming: 0, planting: 0, doubling: 0, mirroring: 0, slicing: 0, drumming: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      city: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { hovering: 0, coding: 0, gearing: 0, wiring: 0, beaming: 0, sifting: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      castle: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { galloping: 0, reading: 0, spelling: 0, rhyming: 0, telling: 0, shelving: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      funfair: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { marbling: 0, coasting: 0, putting: 0, tossing: 0, wheeling: 0, tiling: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      airfield: {
        stars: [],
        found: [],
        mission: "not-started",
        puzzles: { zooming: 0, drawing: 0, posting: 0, spotting: 0, landing: 0, balancing: 0 },
        treasures: [],
        jobs: [],
        tunes: 0,
      },
      chapter: { home: [], photo: false, field: { followed: false, pictures: 0, open: "" } },
    });
  });
});

describe("collecting stars", () => {
  it("adds a star once, no matter how often it is touched", () => {
    const once = collectStar(createProgress(), starIds[0]);
    const twice = collectStar(once, starIds[0]);
    expect(once.forest.stars).toEqual([starIds[0]]);
    expect(twice).toBe(once);
  });

  it("writes each star on the page of the world it shines in", () => {
    const p = collectStar(collectStar(createProgress(), starIds[0]), snowStarIds[3]);
    expect(p.forest.stars).toEqual([starIds[0]]);
    expect(p.snow.stars).toEqual([snowStarIds[3]]);
    expect(totalStars(p)).toBe(2);
    const three = collectStar(p, beachStarIds[9]);
    expect(three.beach.stars).toEqual([beachStarIds[9]]);
    expect(totalStars(three)).toBe(3);
  });

  it("ignores ids that are not stars of any world", () => {
    const p = createProgress();
    expect(collectStar(p, "star-from-the-moon")).toBe(p);
  });

  it("does not mutate the progress it was given", () => {
    const p = createProgress();
    collectStar(p, starIds[0]);
    expect(p.forest.stars).toEqual([]);
  });
});

describe("missions", () => {
  it("starts when the friend asks for help", () => {
    expect(startMission(createProgress(), "forest").forest.mission).toBe("active");
    expect(startMission(createProgress(), "snow").snow.mission).toBe("active");
  });

  it("also starts by itself when Milo meets a little one first", () => {
    const p = findLittleOne(createProgress(), ducklingIds[0]);
    expect(p.forest.mission).toBe("active");
    expect(p.forest.found).toEqual([ducklingIds[0]]);
    expect(p.snow.mission).toBe("not-started");
  });

  it("counts each little one once and ignores strangers", () => {
    let p = findLittleOne(createProgress(), ducklingIds[0]);
    p = findLittleOne(p, ducklingIds[0]);
    p = findLittleOne(p, "ugly-duckling");
    expect(p.forest.found).toEqual([ducklingIds[0]]);
  });

  it("keeps the families apart", () => {
    const p = findLittleOne(createProgress(), chickIds[1]);
    expect(p.snow.found).toEqual([chickIds[1]]);
    expect(p.forest.found).toEqual([]);
    const turtle = findLittleOne(p, hatchlingIds[2]);
    expect(turtle.beach.found).toEqual([hatchlingIds[2]]);
    expect(turtle.beach.mission).toBe("active");
    expect(turtle.snow.found).toEqual([chickIds[1]]);
  });

  it("cannot be completed until all three are found", () => {
    let p = startMission(createProgress(), "snow");
    p = findLittleOne(p, chickIds[0]);
    p = findLittleOne(p, chickIds[1]);
    expect(allFound(p, "snow")).toBe(false);
    expect(completeMission(p, "snow").snow.mission).toBe("active");
    p = findLittleOne(p, chickIds[2]);
    expect(allFound(p, "snow")).toBe(true);
    expect(completeMission(p, "snow").snow.mission).toBe("complete");
  });

  it("needs all five little ones in Dino Valley", () => {
    let p = startMission(createProgress(), "valley");
    for (const id of trikeIds.slice(0, 4)) p = findLittleOne(p, id);
    expect(p.valley.found).toHaveLength(4);
    expect(allFound(p, "valley")).toBe(false);
    expect(completeMission(p, "valley").valley.mission).toBe("active");
    p = findLittleOne(p, trikeIds[4]);
    expect(allFound(p, "valley")).toBe(true);
    expect(completeMission(p, "valley").valley.mission).toBe("complete");
  });

  it("stays complete forever", () => {
    let p = createProgress();
    for (const id of ducklingIds) p = findLittleOne(p, id);
    p = completeMission(p, "forest");
    expect(startMission(p, "forest").forest.mission).toBe("complete");
    expect(findLittleOne(p, ducklingIds[0])).toBe(p);
  });
});

describe("treasures", () => {
  it("adds a gem once, no matter how often it is touched", () => {
    const once = collectTreasure(createProgress(), gemIds[2]);
    const twice = collectTreasure(once, gemIds[2]);
    expect(once.valley.treasures).toEqual([gemIds[2]]);
    expect(twice).toBe(once);
  });

  it("ignores ids that are not treasures of any world, stars included", () => {
    const p = createProgress();
    expect(collectTreasure(p, "gem-from-the-moon")).toBe(p);
    expect(collectTreasure(p, valleyStarIds[0])).toBe(p);
    // And a gem is not a star.
    expect(collectStar(p, gemIds[0])).toBe(p);
  });

  it("does not mutate the progress it was given, and touches nothing else on the page", () => {
    const p = createProgress();
    const q = collectTreasure(p, gemIds[0]);
    expect(p.valley.treasures).toEqual([]);
    expect(q.valley.stars).toEqual([]);
    expect(q.valley.mission).toBe("not-started");
    expect(q.forest).toBe(p.forest);
  });

  it("knows when the hunt is over", () => {
    let p = createProgress();
    for (const id of gemIds.slice(0, 7)) p = collectTreasure(p, id);
    expect(allTreasuresFound(p, "valley")).toBe(false);
    p = collectTreasure(p, gemIds[7]);
    expect(allTreasuresFound(p, "valley")).toBe(true);
    // Gems are counted world by world: none has been found in Rainbow Forest.
    expect(allTreasuresFound(p, "forest")).toBe(false);
  });

  it("writes the bonus gems of a small world on that world's page, and knows when all five are found", () => {
    const fresh = createProgress();
    let p = collectTreasure(fresh, forestGemIds[1]);
    expect(p.forest.treasures).toEqual([forestGemIds[1]]);
    expect(p.valley).toBe(fresh.valley);
    for (const id of forestGemIds.slice(0, 4)) p = collectTreasure(p, id);
    expect(allTreasuresFound(p, "forest")).toBe(false);
    p = collectTreasure(p, forestGemIds[4]);
    expect(allTreasuresFound(p, "forest")).toBe(true);
    expect(allTreasuresFound(p, "snow")).toBe(false);
  });
});

describe("puzzle rounds", () => {
  it("remembers the highest round finished", () => {
    let p = completePuzzleRound(createProgress(), "colors", 1);
    p = completePuzzleRound(p, "colors", 2);
    expect(puzzleRounds(p, "colors")).toBe(2);
    expect(puzzleRounds(p, "shapes")).toBe(0);
  });

  it("keeps every puzzle on the page of its own world", () => {
    const p = completePuzzleRound(createProgress(), "counting", 2);
    expect(p.snow.puzzles).toEqual({ counting: 2, sizes: 0 });
    expect(p.forest.puzzles).toEqual({ colors: 0, shapes: 0 });
    const q = completePuzzleRound(p, "adding", 1);
    expect(q.beach.puzzles).toEqual({ patterns: 0, adding: 1 });
    expect(q.snow.puzzles).toEqual({ counting: 2, sizes: 0 });
  });

  it("never goes backwards when an early round is replayed", () => {
    let p = completePuzzleRound(createProgress(), "shapes", 3);
    p = completePuzzleRound(p, "shapes", 1);
    expect(puzzleRounds(p, "shapes")).toBe(3);
    expect(isPuzzleComplete(p, "shapes")).toBe(true);
  });

  it("plays the round after the last one finished, and the first again once all are done", () => {
    let p = createProgress();
    expect(nextPuzzleRound(p, "herding")).toBe(1);
    for (let round = 1; round < PUZZLE_ROUNDS; round++) {
      p = completePuzzleRound(p, "herding", round);
      expect(nextPuzzleRound(p, "herding")).toBe(round + 1);
    }
    p = completePuzzleRound(p, "herding", PUZZLE_ROUNDS);
    expect(nextPuzzleRound(p, "herding")).toBe(1);
    expect(nextPuzzleRound(p, "climbing")).toBe(1);
  });

  it("clamps impossible round numbers", () => {
    expect(puzzleRounds(completePuzzleRound(createProgress(), "sizes", 99), "sizes")).toBe(PUZZLE_ROUNDS);
    expect(puzzleRounds(completePuzzleRound(createProgress(), "sizes", -4), "sizes")).toBe(0);
  });
});

describe("experience points", () => {
  it("starts at zero", () => {
    expect(computeXp(createProgress())).toBe(0);
  });

  it("gives 10 per star, in any world", () => {
    expect(computeXp(withStars(3))).toBe(30);
    expect(computeXp(collectStar(withStars(3), snowStarIds[0]))).toBe(40);
  });

  it("gives 5 per little one found and 30 more for bringing them home", () => {
    let p = findLittleOne(createProgress(), ducklingIds[0]);
    expect(computeXp(p)).toBe(5);
    p = findLittleOne(findLittleOne(p, ducklingIds[1]), ducklingIds[2]);
    expect(computeXp(p)).toBe(15);
    expect(computeXp(completeMission(p, "forest"))).toBe(45);
  });

  it("gives 10 per puzzle round and a 20 bonus for finishing a puzzle", () => {
    let p = completePuzzleRound(createProgress(), "counting", 2);
    expect(computeXp(p)).toBe(20);
    p = completePuzzleRound(p, "counting", 3);
    expect(computeXp(p)).toBe(50);
  });

  it("gives 5 per gem and 30 more for finding all eight", () => {
    let p = collectTreasure(createProgress(), gemIds[0]);
    expect(computeXp(p)).toBe(5);
    for (const id of gemIds.slice(1, 7)) p = collectTreasure(p, id);
    expect(computeXp(p)).toBe(35);
    expect(computeXp(collectTreasure(p, gemIds[7]))).toBe(70);
  });

  it("gives no points for the bonus gems of the four small worlds, so what a world is worth never changes", () => {
    for (const world of SMALL_WORLDS) {
      const gems = onlyGems(world);
      expect(gems[world].treasures, world).toHaveLength(5);
      expect(computeXp(gems), world).toBe(0);
    }
  });

  it("adds up to 525 for Dino Valley, more than twice a small world, which makes 1505 in all", () => {
    // 20 stars, 5 little ones and their mission, 4 games and 8 gems.
    expect(computeXp(finish("valley"))).toBe(200 + 25 + 30 + 200 + 70);
    expect(computeXp(finish("valley", finishFour()))).toBe(1505);
  });

  it("adds up to 525 for Sunny Savanna too, gems and all, which makes 2030 for the whole island", () => {
    // 20 stars, 5 calves and their mission, 4 games and 8 gems: its gems are not a bonus.
    expect(computeXp(finish("savanna"))).toBe(200 + 25 + 30 + 200 + 70);
    expect(computeXp(finish("savanna", finishFive()))).toBe(2030);
    const sevenGems = savannaGemIds.slice(0, 7).reduce((p, id) => collectTreasure(p, id), createProgress());
    expect(computeXp(sevenGems)).toBe(35);
    expect(computeXp(collectTreasure(sevenGems, savannaGemIds[7]))).toBe(70);
  });

  it("adds up to 525 for Jungle Falls as well, which makes 2555 for the whole island", () => {
    // 20 stars, 5 pups and their mission, 4 games and 8 gems.
    expect(computeXp(finish("jungle"))).toBe(200 + 25 + 30 + 200 + 70);
    expect(computeXp(finish("jungle", finishSix()))).toBe(2555);
  });

  it("adds up to 525 for the Stardust Moon too, which makes 3080 for the whole island", () => {
    // 20 stars, 5 baby mice and their mission, 4 games and 8 gems.
    expect(computeXp(finish("moon"))).toBe(200 + 25 + 30 + 200 + 70);
    expect(computeXp(finish("moon", finishSeven()))).toBe(3080);
  });

  it("adds up to 525 for Sparkle Reef as well, which makes 3605 for the whole of Wonder Island", () => {
    // 20 stars, 5 baby seahorses and their mission, 4 games and 8 gems.
    expect(computeXp(finish("reef"))).toBe(200 + 25 + 30 + 200 + 70);
    expect(computeXp(finish("reef", finishEight()))).toBe(3605);
  });

  it("adds up to 525 for Breezy Peaks too, which makes 4130 for the whole of Wonder Island", () => {
    // 20 stars, 5 red panda cubs and their mission, 4 games and 8 gems.
    expect(computeXp(finish("peaks"))).toBe(200 + 25 + 30 + 200 + 70);
    expect(computeXp(finish("peaks", finishNine()))).toBe(4130);
  });

  it("adds up to 625 for Turbo Canyon, which has six games, and that makes 4755 for the whole of Wonder Island", () => {
    // 20 stars, 5 fennec kits and their mission, 6 games and 8 gems.
    expect(computeXp(finish("canyon"))).toBe(200 + 25 + 30 + 300 + 70);
    expect(computeXp(finish("canyon", finishTen()))).toBe(4755);
    // The flags and the barrel tunes add nothing, as in every world.
    expect(computeXp(withoutTunes(withoutJobs(finish("canyon"), "canyon"), "canyon"))).toBe(625);
  });

  it("adds up to 625 for Builder's Town, which has six games too, and that makes 5380 for the first twelve worlds", () => {
    // 20 stars, 5 beaver kits and their mission, 6 games and 8 gems.
    expect(computeXp(finish("town"))).toBe(200 + 25 + 30 + 300 + 70);
    expect(computeXp(finish("town", finishEleven()))).toBe(5380);
    // The doors and the pipe tunes add nothing, as in every world.
    expect(computeXp(withoutTunes(withoutJobs(finish("town"), "town"), "town"))).toBe(625);
  });

  it("adds up to 625 for Puffin Harbour, which has six games as well, and that makes 6630 with the thirteen worlds before it", () => {
    // 20 stars, 5 pufflings and their mission, 6 games and 8 gems.
    expect(computeXp(finish("harbour"))).toBe(200 + 25 + 30 + 300 + 70);
    expect(computeXp(finishFourteen())).toBe(6630);
    // The nets and the float tunes add nothing, as in every world.
    expect(computeXp(withoutTunes(withoutJobs(finish("harbour"), "harbour"), "harbour"))).toBe(625);
  });

  it("adds up to 625 for Dewdrop Garden, which has six games as well, and that makes 7255 with the fourteen worlds before it", () => {
    // 20 stars, 5 buglets and their mission, 6 games and 8 gems.
    expect(computeXp(finish("garden"))).toBe(200 + 25 + 30 + 300 + 70);
    expect(computeXp(finishFifteen())).toBe(7255);
    // The seedlings and the toadstool tunes add nothing, as in every world.
    expect(computeXp(withoutTunes(withoutJobs(finish("garden"), "garden"), "garden"))).toBe(625);
  });

  it("adds up to 625 for Cogwheel City, which has six games as well, and that makes 7880 with the fifteen worlds before it", () => {
    // 20 stars, 5 joeys and their mission, 6 games and 8 gems.
    expect(computeXp(finish("city"))).toBe(200 + 25 + 30 + 300 + 70);
    expect(computeXp(finishSixteen())).toBe(7880);
    // The clockwork robots and the cog tunes add nothing, as in every world.
    expect(computeXp(withoutTunes(withoutJobs(finish("city"), "city"), "city"))).toBe(625);
  });

  it("adds up to 625 for Storybook Castle, which has six games as well, and that makes 8505 with the sixteen worlds before it", () => {
    // 20 stars, 5 dragonets and their mission, 6 games and 8 gems.
    expect(computeXp(finish("castle"))).toBe(200 + 25 + 30 + 300 + 70);
    expect(computeXp(finishSeventeen())).toBe(8505);
    // The windows and the cushion tunes add nothing, as in every world.
    expect(computeXp(withoutTunes(withoutJobs(finish("castle"), "castle"), "castle"))).toBe(625);
  });

  it("adds up to 625 for Lantern Fair, which has six games as well, and that makes 9130 with the seventeen worlds before it", () => {
    // 20 stars, 5 batlings and their mission, 6 games and 8 gems.
    expect(computeXp(finish("funfair"))).toBe(200 + 25 + 30 + 300 + 70);
    expect(computeXp(finishEighteen())).toBe(9130);
    // The soft animals and the lantern tunes add nothing, as in every world.
    expect(computeXp(withoutTunes(withoutJobs(finish("funfair"), "funfair"), "funfair"))).toBe(625);
  });

  it("adds up to 625 for Skylark Airfield, which has six games as well, and that makes 9755 for the nineteen islands", () => {
    // 20 stars, 5 gliders and their mission, 6 games and 8 gems.
    expect(computeXp(finish("airfield"))).toBe(200 + 25 + 30 + 300 + 70);
    expect(computeXp(finish("airfield", finishEighteen()))).toBe(9755);
    // The pinwheels and the propeller tunes add nothing, as in every world.
    expect(computeXp(withoutTunes(withoutJobs(finish("airfield"), "airfield"), "airfield"))).toBe(625);
  });

  it("adds up to 245 for each world and 980 for all four", () => {
    expect(computeXp(finish("forest"))).toBe(245);
    expect(computeXp(finish("snow"))).toBe(245);
    expect(computeXp(finish("beach"))).toBe(245);
    expect(computeXp(finish("meadow"))).toBe(245);
    expect(computeXp(finish("snow", finish("forest")))).toBe(490);
    expect(computeXp(finish("beach", finish("snow", finish("forest"))))).toBe(735);
    expect(computeXp(finish("meadow", finish("beach", finish("snow", finish("forest")))))).toBe(980);
  });
});

describe("levels", () => {
  it.each([
    [0, 1],
    [29, 1],
    [30, 2],
    [79, 2],
    [80, 3],
    [149, 3],
    [150, 4],
    [229, 4],
    [230, 5],
    [299, 5],
    [300, 6],
    [379, 6],
    [380, 7],
    [459, 7],
    [460, 8],
    [539, 8],
    [540, 9],
    [619, 9],
    [620, 10],
    [699, 10],
    [700, 11],
    [779, 11],
    [780, 12],
    [859, 12],
    [860, 13],
    [939, 13],
    [940, 14],
    [1029, 14],
    [1030, 15],
    [1119, 15],
    [1120, 16],
    [1209, 16],
    [1210, 17],
    [1299, 17],
    [1300, 18],
    [1399, 18],
    [1400, 19],
    [1499, 19],
    [1500, 20],
    [1589, 20],
    [1590, 21],
    [1679, 21],
    [1680, 22],
    [1769, 22],
    [1770, 23],
    [1859, 23],
    [1860, 24],
    [1939, 24],
    [1940, 25],
    [2019, 25],
    [2020, 26],
    [2109, 26],
    [2110, 27],
    [2199, 27],
    [2200, 28],
    [2289, 28],
    [2290, 29],
    [2379, 29],
    [2380, 30],
    [2459, 30],
    [2460, 31],
    [2539, 31],
    [2540, 32],
    [2639, 32],
    [2640, 33],
    [2729, 33],
    [2730, 34],
    [2819, 34],
    [2820, 35],
    [2909, 35],
    [2910, 36],
    [2989, 36],
    [2990, 37],
    [3069, 37],
    [3070, 38],
    [3169, 38],
    [3170, 39],
    [3259, 39],
    [3260, 40],
    [3349, 40],
    [3350, 41],
    [3439, 41],
    [3440, 42],
    [3519, 42],
    [3520, 43],
    [3599, 43],
    [3600, 44],
    [3694, 44],
    [3695, 45],
    [3784, 45],
    [3785, 46],
    [3874, 46],
    [3875, 47],
    [3964, 47],
    [3965, 48],
    [4044, 48],
    [4045, 49],
    [4124, 49],
    [4125, 50],
    [4234, 50],
    [4235, 51],
    [4339, 51],
    [4340, 52],
    [4444, 52],
    [4445, 53],
    [4549, 53],
    [4550, 54],
    [4649, 54],
    [4650, 55],
    [4749, 55],
    [4750, 56],
    [4859, 56],
    [4860, 57],
    [4959, 57],
    [4960, 58],
    [5064, 58],
    [5065, 59],
    [5164, 59],
    [5165, 60],
    [5269, 60],
    [5270, 61],
    [5374, 61],
    [5375, 62],
    [5484, 62],
    [5485, 63],
    [5584, 63],
    [5585, 64],
    [5690, 65],
    [5790, 66],
    [5895, 67],
    [5999, 67],
    [6000, 68],
    [6109, 68],
    [6110, 69],
    [6520, 73],
    [6624, 73],
    [6625, 74],
    [6734, 74],
    [6735, 75],
    [7145, 79],
    [7249, 79],
    [7250, 80],
    [7359, 80],
    [7360, 81],
    [7770, 85],
    [7874, 85],
    [7875, 86],
    [7984, 86],
    [7985, 87],
    [8395, 91],
    [8499, 91],
    [8500, 92],
    [8609, 92],
    [8610, 93],
    [9020, 97],
    [9124, 97],
    [9125, 98],
    [9234, 98],
    [9235, 99],
    [9645, 103],
    [9749, 103],
    [9750, 104],
    [9999, 104],
  ])("%i xp is level %i", (xp, level) => {
    expect(levelForXp(xp).level).toBe(level);
  });

  it("keeps the names children already earned in Rainbow Forest", () => {
    expect(LEVELS.slice(0, 5).map((l) => l.title)).toEqual([
      "Little Hopper",
      "Star Seeker",
      "Forest Friend",
      "Rainbow Ranger",
      "Wonder Hero",
    ]);
  });

  it("reports progress toward the next level", () => {
    expect(levelProgress(55)).toMatchObject({ level: 2, current: 25, needed: 50, fraction: 0.5 });
  });

  it("keeps the names children earned in Snowflake Hills too", () => {
    expect(LEVELS.slice(5, 8).map((l) => l.title)).toEqual(["Snow Scout", "Ice Explorer", "Island Champion"]);
  });

  it("keeps the names children earned in Seashell Bay as well", () => {
    expect(LEVELS.slice(8, 11).map((l) => l.title)).toEqual(["Sand Skipper", "Lagoon Captain", "Wonder Legend"]);
    expect(LEVELS.slice(8, 11).map((l) => l.xp)).toEqual([540, 620, 700]);
  });

  it("keeps the names children earned in Maple Meadow, whatever comes after", () => {
    expect(LEVELS.slice(11, 14).map((l) => l.title)).toEqual(["Leaf Leaper", "Harvest Helper", "Golden Explorer"]);
    expect(LEVELS.slice(11, 14).map((l) => l.xp)).toEqual([780, 860, 940]);
  });

  it("keeps the names children earned in Dino Valley, whatever comes after", () => {
    expect(LEVELS.slice(14, 20).map((l) => l.title)).toEqual([
      "Dino Buddy",
      "Bubble Bouncer",
      "Gem Finder",
      "Valley Voyager",
      "Mountain Master",
      "Master Explorer",
    ]);
    expect(LEVELS.slice(14, 20).map((l) => l.xp)).toEqual([1030, 1120, 1210, 1300, 1400, 1500]);
  });

  it("keeps the names children earned in Sunny Savanna, whatever comes after", () => {
    expect(LEVELS.slice(20, 26).map((l) => l.title)).toEqual([
      "Savanna Scout",
      "Grassland Guide",
      "Sunshine Wanderer",
      "Tall Grass Tracker",
      "Watering Hole Hero",
      "Grand Adventurer",
    ]);
    expect(LEVELS.slice(20, 26).map((l) => l.xp)).toEqual([1590, 1680, 1770, 1860, 1940, 2020]);
  });

  it("keeps the names children earned in Jungle Falls, whatever comes after", () => {
    expect(LEVELS.slice(26, 32).map((l) => l.title)).toEqual([
      "Jungle Jumper",
      "Vine Swinger",
      "Waterfall Wader",
      "Canopy Climber",
      "Rope Bridge Walker",
      "Legend of the Falls",
    ]);
    expect(LEVELS.slice(26, 32).map((l) => l.xp)).toEqual([2110, 2200, 2290, 2380, 2460, 2540]);
  });

  it("keeps the names children earned on the Stardust Moon, whatever comes after", () => {
    expect(LEVELS.slice(32, 38).map((l) => l.title)).toEqual([
      "Moon Hopper",
      "Crater Climber",
      "Stardust Catcher",
      "Rocket Rider",
      "Star Sailor",
      "Legend of the Moon",
    ]);
    expect(LEVELS.slice(32, 38).map((l) => l.xp)).toEqual([2640, 2730, 2820, 2910, 2990, 3070]);
  });

  it("keeps the names children earned on Sparkle Reef, whatever comes after", () => {
    expect(LEVELS.slice(38, 44).map((l) => l.title)).toEqual([
      "Reef Swimmer",
      "Coral Explorer",
      "Kelp Glider",
      "Shipwreck Scout",
      "Pearl Diver",
      "Legend of the Reef",
    ]);
    expect(LEVELS.slice(38, 44).map((l) => l.xp)).toEqual([3170, 3260, 3350, 3440, 3520, 3600]);
  });

  it("has six levels to reach on Breezy Peaks, the last for doing nearly all of it", () => {
    expect(LEVELS.slice(44, 50).map((l) => l.title)).toEqual([
      "Snow Sledder",
      "Cable Car Rider",
      "Eagle Flyer",
      "Summit Climber",
      "Lamb Leader",
      "Legend of the Peaks",
    ]);
    expect(LEVELS.slice(44, 50).map((l) => l.xp)).toEqual([3695, 3785, 3875, 3965, 4045, 4125]);
  });

  it("has six levels to reach in Turbo Canyon, the last for doing nearly all of it", () => {
    expect(LEVELS.slice(50, 56).map((l) => l.title)).toEqual([
      "Kart Driver",
      "Canyon Cruiser",
      "Ramp Jumper",
      "Sum Speedster",
      "Cup Racer",
      "Legend of the Canyon",
    ]);
    expect(LEVELS.slice(50, 56).map((l) => l.xp)).toEqual([4235, 4340, 4445, 4550, 4650, 4750]);
  });

  it("has six levels to reach in Builder's Town, the last for doing nearly all of it", () => {
    expect(LEVELS.slice(56, 62).map((l) => l.title)).toEqual([
      "Hard Hat",
      "Brick Layer",
      "Crane Spotter",
      "Plank Measurer",
      "Site Boss",
      "Hero of Builder's Town",
    ]);
    expect(LEVELS.slice(56, 62).map((l) => l.xp)).toEqual([4860, 4960, 5065, 5165, 5270, 5375]);
  });

  it("has six levels to reach in Whistle Junction, the last for doing nearly all of it", () => {
    expect(LEVELS.slice(62, 68).map((l) => l.title)).toEqual(["Ticket Puncher", "Bell Ringer", "Train Spotter", "Points Changer", "Station Boss", "Hero of Whistle Junction"]);
    expect(LEVELS.slice(62, 68).map((l) => l.xp)).toEqual([5485, 5585, 5690, 5790, 5895, 6000]);
  });

  it("has six levels to reach in Puffin Harbour, the last for doing nearly all of it", () => {
    expect(LEVELS.slice(68, 74).map((l) => l.title)).toEqual(["Deck Hand", "Rope Coiler", "Buoy Spotter", "Chart Reader", "Harbour Pilot", "Hero of Puffin Harbour"]);
    expect(LEVELS.slice(68, 74).map((l) => l.xp)).toEqual([6110, 6210, 6315, 6415, 6520, 6625]);
  });

  it("has six levels to reach in Dewdrop Garden, the last for doing nearly all of it", () => {
    expect(LEVELS.slice(74, 80).map((l) => l.xp)).toEqual([6735, 6835, 6940, 7040, 7145, 7250]);
    expect(LEVELS[74].xp).toBeGreaterThan(6630);
  });

  it("has six levels to reach in Cogwheel City, the last for doing nearly all of it", () => {
    expect(LEVELS.slice(80, 86).map((l) => l.title)).toEqual(["Cog Turner", "Spark Finder", "Order Giver", "Beam Bender", "Hover Racer", "Hero of Cogwheel City"]);
    expect(LEVELS.slice(80, 86).map((l) => l.xp)).toEqual([7360, 7460, 7565, 7665, 7770, 7875]);
    expect(LEVELS[80].xp).toBeGreaterThan(7255);
  });

  it("has six levels to reach in Storybook Castle, the last for doing nearly all of it", () => {
    expect(LEVELS.slice(86, 92).map((l) => l.title)).toEqual(["Pony Rider", "Maze Walker", "Bubble Rider", "Story Teller", "Royal Guest", "Hero of Storybook Castle"]);
    expect(LEVELS.slice(86, 92).map((l) => l.xp)).toEqual([7985, 8085, 8190, 8290, 8395, 8500]);
    expect(LEVELS[86].xp).toBeGreaterThan(7880);
  });

  it("has six levels to reach at Lantern Fair, the last for doing nearly all of it", () => {
    expect(LEVELS.slice(92, 98).map((l) => l.title)).toEqual(["Lantern Gazer", "Slide Whizzer", "Ball Runner", "Coaster Rider", "Wheel Watcher", "Hero of Lantern Fair"]);
    expect(LEVELS.slice(92, 98).map((l) => l.xp)).toEqual([8610, 8710, 8815, 8915, 9020, 9125]);
    expect(LEVELS[92].xp).toBeGreaterThan(8505);
  });

  it("has six levels to reach at Skylark Airfield, the last for doing nearly all of it", () => {
    expect(LEVELS.slice(98, 104).map((l) => l.title)).toEqual(["Runway Roller", "Wing Waver", "Cloud Hopper", "Loop Flyer", "Sky Captain", "Hero of Skylark Airfield"]);
    expect(LEVELS.slice(98, 104).map((l) => l.xp)).toEqual([9235, 9335, 9440, 9540, 9645, 9750]);
    expect(LEVELS[98].xp).toBeGreaterThan(9130);
  });

  it("gives every level a name of its own, each needing more than the one before", () => {
    expect(new Set(LEVELS.map((l) => l.title)).size).toBe(LEVELS.length);
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].level).toBe(i + 1);
      expect(LEVELS[i].xp).toBeGreaterThan(LEVELS[i - 1].xp);
    }
  });

  it("shows a full bar at the top level", () => {
    expect(levelProgress(10_000)).toMatchObject({ level: 105, needed: null, fraction: 1 });
    // Nineteen finished worlds are no longer the top, nor are eighteen, seventeen, sixteen, fifteen, fourteen or thirteen: there is a bar to fill again.
    expect(levelProgress(9130)).toMatchObject({ level: 98, current: 5, needed: 110 });
    expect(levelProgress(8505)).toMatchObject({ level: 92, current: 5, needed: 110 });
    expect(levelProgress(7880)).toMatchObject({ level: 86, current: 5, needed: 110 });
    expect(levelProgress(7255)).toMatchObject({ level: 80, current: 5, needed: 110 });
    expect(levelProgress(6630)).toMatchObject({ level: 74, current: 5, needed: 110 });
    expect(levelProgress(6005)).toMatchObject({ level: 68, current: 5, needed: 110 });
    // Nor are twelve.
    expect(levelProgress(5380)).toMatchObject({ level: 62, current: 5, needed: 110 });
    // Eleven finished worlds are no longer the top: there is a bar to fill again.
    expect(levelProgress(4755)).toMatchObject({ level: 56, current: 5, needed: 110 });
    // Ten finished worlds are no longer the top: there is a bar to fill again.
    expect(levelProgress(4130)).toMatchObject({ level: 50, current: 5, needed: 110 });
    // Nine finished worlds are no longer the top: there is a bar to fill again.
    expect(levelProgress(3605)).toMatchObject({ level: 44, current: 5, needed: 95 });
    // Eight finished worlds are no longer the top: there is a bar to fill again.
    expect(levelProgress(3080)).toMatchObject({ level: 38, current: 10, needed: 100 });
    // Seven finished worlds are no longer the top: there is a bar to fill again.
    expect(levelProgress(2555)).toMatchObject({ level: 32, current: 15, needed: 100 });
    // Six finished worlds are no longer the top: there is a bar to fill again.
    expect(levelProgress(2030)).toMatchObject({ level: 26, current: 10, needed: 90 });
    // Five finished worlds are no longer the top: there is a bar to fill again.
    expect(levelProgress(1505)).toMatchObject({ level: 20, current: 5, needed: 90 });
    // Four finished worlds are no longer the top: there is a bar to fill again.
    expect(levelProgress(980)).toMatchObject({ level: 14, current: 40, needed: 90 });
    expect(levelProgress(735)).toMatchObject({ level: 11, current: 35, needed: 80 });
    expect(levelProgress(490)).toMatchObject({ level: 8, current: 30, needed: 80 });
  });

  it("has a level to reach in every world, and the top one for finishing all nineteen", () => {
    expect(levelForXp(computeXp(finish("forest"))).title).toBe("Wonder Hero");
    const two = finish("snow", finish("forest"));
    expect(levelForXp(computeXp(two)).title).toBe("Island Champion");
    const three = finish("beach", two);
    expect(levelForXp(computeXp(three)).title).toBe("Wonder Legend");
    const four = finish("meadow", three);
    expect(levelForXp(computeXp(four)).title).toBe("Golden Explorer");
    const five = finish("valley", four);
    expect(levelForXp(computeXp(five)).title).toBe("Master Explorer");
    const six = finish("savanna", five);
    expect(levelForXp(computeXp(six)).title).toBe("Grand Adventurer");
    const seven = finish("jungle", six);
    expect(levelForXp(computeXp(seven)).title).toBe("Legend of the Falls");
    const eight = finish("moon", seven);
    expect(levelForXp(computeXp(eight)).title).toBe("Legend of the Moon");
    const nine = finish("reef", eight);
    expect(levelForXp(computeXp(nine)).title).toBe("Legend of the Reef");
    const ten = finish("peaks", nine);
    expect(levelForXp(computeXp(ten)).title).toBe("Legend of the Peaks");
    const eleven = finish("canyon", ten);
    expect(levelForXp(computeXp(eleven)).title).toBe("Legend of the Canyon");
    const twelve = finish("town", eleven);
    expect(levelForXp(computeXp(twelve)).title).toBe("Hero of Builder's Town");
    const thirteen = finish("railway", twelve);
    expect(computeXp(thirteen)).toBe(6005);
    expect(levelForXp(computeXp(thirteen)).title).toBe("Hero of Whistle Junction");
    const fourteen = finish("harbour", thirteen);
    expect(computeXp(fourteen)).toBe(6630);
    expect(levelForXp(computeXp(fourteen)).title).toBe("Hero of Puffin Harbour");
    const fifteen = finish("garden", fourteen);
    expect(computeXp(fifteen)).toBe(7255);
    expect(levelForXp(computeXp(fifteen)).title).toBe("Hero of Dewdrop Garden");
    const sixteen = finish("city", fifteen);
    expect(computeXp(sixteen)).toBe(7880);
    expect(levelForXp(computeXp(sixteen)).title).toBe("Hero of Cogwheel City");
    const seventeen = finish("castle", sixteen);
    expect(computeXp(seventeen)).toBe(8505);
    expect(levelForXp(computeXp(seventeen)).title).toBe("Hero of Storybook Castle");
    const eighteen = finish("funfair", seventeen);
    expect(computeXp(eighteen)).toBe(9130);
    expect(levelForXp(computeXp(eighteen)).title).toBe("Hero of Lantern Fair");
    const nineteen = finish("airfield", eighteen);
    expect(computeXp(nineteen)).toBe(9755);
    expect(levelForXp(computeXp(nineteen)).title).toBe("Hero of Skylark Airfield");
    expect(levelForXp(computeXp(nineteen)).level).toBe(104);
    expect(LEVELS).toHaveLength(105);
    expect(LEVELS[62].xp).toBeGreaterThan(computeXp(twelve));
    expect(LEVELS[67].xp).toBeGreaterThan(computeXp(thirteen) - 30);
    expect(LEVELS[68].xp).toBeGreaterThan(computeXp(thirteen));
    expect(LEVELS[73].xp).toBeGreaterThan(computeXp(fourteen) - 30);
    expect(LEVELS[74].xp).toBeGreaterThan(computeXp(fourteen));
    expect(LEVELS[79].xp).toBeGreaterThan(computeXp(fifteen) - 30);
    expect(LEVELS[80].xp).toBeGreaterThan(computeXp(fifteen));
    expect(LEVELS[85].xp).toBeGreaterThan(computeXp(sixteen) - 30);
    expect(LEVELS[86].xp).toBeGreaterThan(computeXp(sixteen));
    expect(LEVELS[91].xp).toBeGreaterThan(computeXp(seventeen) - 30);
    expect(LEVELS[92].xp).toBeGreaterThan(computeXp(seventeen));
    expect(LEVELS[97].xp).toBeGreaterThan(computeXp(eighteen) - 30);
    expect(LEVELS[98].xp).toBeGreaterThan(computeXp(eighteen));
    expect(LEVELS[103].xp).toBeGreaterThan(computeXp(nineteen) - 30);
    // The levels of a world can only be reached once the worlds before it are done.
    expect(LEVELS[8].xp).toBeGreaterThan(computeXp(two));
    expect(LEVELS[11].xp).toBeGreaterThan(computeXp(three));
    expect(LEVELS[14].xp).toBeGreaterThan(computeXp(four));
    expect(LEVELS[20].xp).toBeGreaterThan(computeXp(five));
    expect(LEVELS[26].xp).toBeGreaterThan(computeXp(six));
    expect(LEVELS[32].xp).toBeGreaterThan(computeXp(seven));
    expect(LEVELS[38].xp).toBeGreaterThan(computeXp(eight));
    expect(LEVELS[44].xp).toBeGreaterThan(computeXp(nine));
    expect(LEVELS[50].xp).toBeGreaterThan(computeXp(ten));
    expect(LEVELS[56].xp).toBeGreaterThan(computeXp(eleven));
    // Each of the five big worlds is big enough for six levels of its own, the last one for doing nearly all of it.
    expect(LEVELS[19].xp).toBeGreaterThan(computeXp(five) - 30);
    expect(LEVELS[25].xp).toBeGreaterThan(computeXp(six) - 30);
    expect(LEVELS[31].xp).toBeGreaterThan(computeXp(seven) - 30);
    expect(LEVELS[37].xp).toBeGreaterThan(computeXp(eight) - 30);
    expect(LEVELS[43].xp).toBeGreaterThan(computeXp(nine) - 30);
    expect(LEVELS[49].xp).toBeGreaterThan(computeXp(ten) - 30);
    expect(LEVELS[55].xp).toBeGreaterThan(computeXp(eleven) - 30);
    expect(LEVELS[61].xp).toBeGreaterThan(computeXp(twelve) - 30);
    // Whichever worlds a child finishes, the same levels are waiting.
    expect(levelForXp(computeXp(finish("beach", finish("forest")))).title).toBe("Island Champion");
    expect(levelForXp(computeXp(finish("meadow", finish("snow", finish("forest"))))).title).toBe("Wonder Legend");
  });
});

describe("badges", () => {
  it("starts with no badges", () => {
    expect(earnedBadges(createProgress())).toEqual([]);
  });

  it("awards star badges at 1, 5 and 10 stars", () => {
    expect(earnedBadges(withStars(1))).toEqual(["first-star"]);
    expect(earnedBadges(withStars(5))).toEqual(["first-star", "star-collector"]);
    expect(earnedBadges(withStars(10))).toEqual(["first-star", "star-collector", "super-star"]);
  });

  it("counts stars from every world for the star badges", () => {
    const p = snowStarIds.slice(0, 2).reduce((acc, id) => collectStar(acc, id), withStars(3));
    expect(earnedBadges(p)).toEqual(["first-star", "star-collector"]);
  });

  it("awards a badge for each finished activity, for the whole forest, for its hidden gems, its flowers and its tunes", () => {
    expect(earnedBadges(finish("forest"))).toEqual([
      "first-star",
      "star-collector",
      "super-star",
      "duck-hero",
      "color-wizard",
      "shape-master",
      "forest-champion",
      "forest-gems",
      "forest-flowers",
      "forest-tunes",
    ]);
  });

  it("awards eight more badges in Snowflake Hills", () => {
    const badges = earnedBadges(finish("snow", finish("forest")));
    expect(badges.slice(10)).toEqual([
      "snow-star",
      "chick-finder",
      "counting-star",
      "size-sorter",
      "snow-champion",
      "snow-gems",
      "snow-lanterns",
      "snow-tunes",
    ]);
  });

  it("gives the snow badges for snow deeds only", () => {
    const badges = earnedBadges(finish("forest"));
    for (const badge of ["snow-star", "chick-finder", "counting-star", "size-sorter", "snow-champion", "snow-gems", "snow-lanterns", "snow-tunes"]) {
      expect(badges).not.toContain(badge);
    }
  });

  it("awards eight more badges in Seashell Bay", () => {
    const badges = earnedBadges(finish("beach", finish("snow", finish("forest"))));
    expect(badges.slice(18)).toEqual([
      "beach-star",
      "turtle-friend",
      "pattern-pro",
      "adding-ace",
      "beach-champion",
      "beach-gems",
      "beach-castles",
      "beach-tunes",
    ]);
    expect(badges).toHaveLength(26);
  });

  it("awards eight more badges in Maple Meadow, which makes thirty-four in all", () => {
    const badges = earnedBadges(finish("meadow", finish("beach", finish("snow", finish("forest")))));
    expect(badges.slice(26)).toEqual([
      "meadow-star",
      "hoglet-helper",
      "letter-whiz",
      "number-detective",
      "meadow-champion",
      "meadow-gems",
      "meadow-pumpkins",
      "meadow-tunes",
    ]);
    expect(badges).toHaveLength(34);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 34));
  });

  it("gives a gem finder's sticker for all five hidden gems of a small world, and for nothing else", () => {
    for (const world of SMALL_WORLDS) {
      const ids = getWorld(world).hunt!.items.map((g) => g.id);
      const four = ids.slice(0, 4).reduce((p, id) => collectTreasure(p, id), createProgress());
      expect(earnedBadges(four), world).toEqual([]);
      expect(earnedBadges(collectTreasure(four, ids[4])), world).toEqual([GEM_STICKERS[world]]);
    }
  });

  it("keeps the champion's sticker of a small world for the stars, the little ones and the games: gems are not asked for", () => {
    for (const world of SMALL_WORLDS) {
      const badges = earnedBadges(withoutGems(finish(world), world));
      expect(badges, world).toContain(`${world}-champion`);
      expect(badges, world).not.toContain(GEM_STICKERS[world]);
    }
  });

  it("awards ten more badges in Dino Valley, which makes forty-four in all", () => {
    const badges = earnedBadges(finish("valley", finishFour()));
    expect(badges.slice(34)).toEqual([
      "valley-star",
      "dino-sitter",
      "egg-expert",
      "shadow-spotter",
      "take-away-ace",
      "color-mixer",
      "gem-hunter",
      "valley-champion",
      "valley-fossils",
      "valley-tunes",
    ]);
    expect(badges).toHaveLength(44);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 44));
  });

  it("awards ten more badges in Sunny Savanna, which makes fifty-four in all", () => {
    const badges = earnedBadges(finish("savanna", finishFive()));
    expect(badges.slice(44)).toEqual([
      "savanna-star",
      "calf-carer",
      "height-hero",
      "five-finder",
      "track-detective",
      "shape-hunter",
      "savanna-gems",
      "savanna-champion",
      "savanna-pools",
      "savanna-tunes",
    ]);
    expect(badges).toHaveLength(54);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 54));
  });

  it("awards ten more badges in Jungle Falls, which makes sixty-four in all", () => {
    const badges = earnedBadges(finish("jungle", finishSix()));
    expect(badges.slice(54)).toEqual([
      "jungle-star",
      "pup-pal",
      "opposite-ace",
      "weather-watcher",
      "growing-guide",
      "time-teller",
      "jungle-gems",
      "jungle-champion",
      "jungle-birdhouses",
      "jungle-tunes",
    ]);
    expect(badges).toHaveLength(64);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 64));
  });

  it("awards ten more badges on the Stardust Moon, which makes seventy-four in all", () => {
    const badges = earnedBadges(finish("moon", finishSeven()));
    expect(badges.slice(64)).toEqual([
      "moon-star",
      "mouse-minder",
      "moon-watcher",
      "way-finder",
      "twenty-counter",
      "letter-matcher",
      "moon-gems",
      "moon-champion",
      "moon-rockets",
      "moon-tunes",
    ]);
    expect(badges).toHaveLength(74);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 74));
  });

  it("awards ten more badges on Sparkle Reef, which makes eighty-four in all", () => {
    const badges = earnedBadges(finish("reef", finishEight()));
    expect(badges.slice(74)).toEqual([
      "reef-star",
      "seahorse-sitter",
      "float-finder",
      "pair-counter",
      "race-judge",
      "more-spotter",
      "reef-gems",
      "reef-champion",
      "reef-clams",
      "reef-tunes",
    ]);
    expect(badges).toHaveLength(84);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 84));
  });

  it("awards ten more badges on Breezy Peaks, which makes ninety-four in all", () => {
    const badges = earnedBadges(finish("peaks", finishNine()));
    expect(badges.slice(84)).toEqual([
      "peaks-star",
      "cub-keeper",
      "sled-racer",
      "sky-flyer",
      "abc-climber",
      "lamb-helper",
      "peaks-gems",
      "peaks-champion",
      "peaks-kites",
      "peaks-tunes",
    ]);
    expect(badges).toHaveLength(94);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 94));
  });

  it("awards twelve more badges in Turbo Canyon, one for each of its six games among them, which makes a hundred and six in all", () => {
    const badges = earnedBadges(finish("canyon", finishTen()));
    expect(badges.slice(94)).toEqual([
      "canyon-star",
      "kit-finder",
      "cup-racer",
      "sum-driver",
      "long-jumper",
      "special-delivery",
      "neat-parker",
      "skittle-striker",
      "canyon-gems",
      "canyon-champion",
      "canyon-flags",
      "canyon-tunes",
    ]);
    expect(badges).toHaveLength(106);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 106));
  });

  it("gives the canyon badges for canyon deeds only", () => {
    const badges = earnedBadges(finishTen());
    const canyonBadges = BADGE_ORDER.slice(94, 106);
    for (const badge of canyonBadges) expect(badges).not.toContain(badge);
    const kits = kitIds.reduce((p, id) => findLittleOne(p, id), createProgress());
    expect(earnedBadges(kits)).toEqual([]);
    expect(earnedBadges(completeMission(kits, "canyon"))).toEqual(["kit-finder"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "laps", 3))).toEqual(["cup-racer"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "gates", 3))).toEqual(["sum-driver"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "jumps", 3))).toEqual(["long-jumper"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "parcels", 3))).toEqual(["special-delivery"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "parking", 3))).toEqual(["neat-parker"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "skittles", 3))).toEqual(["skittle-striker"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "skittles", 2))).toEqual([]);
    expect(earnedBadges(onlyGems("canyon"))).toEqual(["canyon-gems"]);
    expect(earnedBadges(canyonGemIds.slice(0, 7).reduce((acc, id) => collectTreasure(acc, id), createProgress()))).toEqual([]);
    // Ten canyon stars are not all of them: this world has twenty.
    const ten = canyonStarIds.slice(0, 10).reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(ten)).toEqual(["first-star", "star-collector", "super-star"]);
    // Nor are nineteen: the sticker is for every one of them.
    const nineteen = canyonStarIds.slice(0, 19).reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(nineteen)).toEqual(["first-star", "star-collector", "super-star"]);
    const twenty = canyonStarIds.reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(twenty)).toEqual(["first-star", "star-collector", "super-star", "canyon-star"]);
    // The champion's badge asks for the stars, the kits, all six games and the gems; not for the flags or the tunes.
    const nearly = withoutTunes(withoutJobs(finish("canyon"), "canyon"), "canyon");
    expect(earnedBadges(nearly)).toContain("canyon-champion");
    expect(earnedBadges(nearly)).not.toContain("canyon-flags");
    expect(earnedBadges(nearly)).not.toContain("canyon-tunes");
  });

  it("says what every canyon badge is for, in words of its own", () => {
    const canyonBadges = BADGE_ORDER.slice(94, 106);
    expect(canyonBadges).toHaveLength(12);
    for (const badge of canyonBadges) {
      expect(BADGES[badge].id).toBe(badge);
      expect(BADGES[badge].description.length, badge).toBeGreaterThan(15);
      expect(BADGES[badge].icon.length, badge).toBeGreaterThan(0);
    }
    expect(new Set(BADGE_ORDER.map((badge) => BADGES[badge].title)).size).toBe(BADGE_ORDER.length);
    expect(new Set(canyonBadges.map((badge) => BADGES[badge].description)).size).toBe(12);
    // The title and the picture a child sees on each sticker's card.
    expect(canyonBadges.map((badge) => `${BADGES[badge].icon} ${BADGES[badge].title}`)).toEqual([
      "🌵 Canyon Star",
      "🦊 Kit Finder",
      "🏁 Cup Racer",
      "➕ Sum Driver",
      "🦘 Long Jumper",
      "📦 Special Delivery",
      "🅿️ Neat Parker",
      "🎳 Skittle Striker",
      "💎 Canyon Gem Finder",
      "🏜️ Turbo Canyon Champion",
      "🚩 Flag Raiser",
      "🎵 Canyon Music Maker",
    ]);
    expect(BADGES["canyon-champion"].title).toBe("Turbo Canyon Champion");
    expect(BADGES["canyon-star"].description).toMatch(/twenty/i);
    expect(BADGES["kit-finder"].description).toMatch(/kits/i);
    expect(BADGES["cup-racer"].description).toMatch(/lap/i);
    expect(BADGES["sum-driver"].description).toMatch(/sum/i);
    expect(BADGES["long-jumper"].description).toMatch(/twos.*tens/i);
    expect(BADGES["special-delivery"].description).toMatch(/north.*south.*east.*west/i);
    expect(BADGES["neat-parker"].description).toMatch(/tens and ones/i);
    expect(BADGES["skittle-striker"].description).toMatch(/ten.*twenty/i);
    expect(BADGES["canyon-gems"].description).toMatch(/eight gems/i);
    expect(BADGES["canyon-flags"].description).toMatch(/flag/i);
    expect(BADGES["canyon-tunes"].description).toMatch(/barrel/i);
  });

  it("awards twelve more badges in Builder's Town, one for each of its six games among them, which makes a hundred and eighteen by then", () => {
    const badges = earnedBadges(finish("town", finishEleven()));
    expect(badges.slice(106)).toEqual([
      "town-star",
      "lodge-helper",
      "digger-driver",
      "crane-captain",
      "bridge-builder",
      "just-the-same",
      "barrel-roller",
      "pipe-fitter",
      "town-gems",
      "town-champion",
      "town-doors",
      "town-tunes",
    ]);
    expect(badges).toHaveLength(118);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 118));
  });

  it("awards twelve more badges in Puffin Harbour, which makes a hundred and forty-two in all", () => {
    const badges = earnedBadges(finish("harbour", finishThirteen()));
    expect(badges.slice(130, 142)).toEqual([
      "harbour-star",
      "burrow-helper",
      "regatta-sailor",
      "chart-captain",
      "super-shopkeeper",
      "fair-sharer",
      "master-measurer",
      "tally-champion",
      "harbour-gems",
      "harbour-champion",
      "harbour-nets",
      "harbour-tunes",
    ]);
    expect(badges).toHaveLength(142);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 142));
    // And they are for harbour deeds only.
    for (const badge of BADGE_ORDER.slice(130, 142)) expect(earnedBadges(finishThirteen())).not.toContain(badge);
  });

  it("gives the town badges for town deeds only", () => {
    const badges = earnedBadges(finishEleven());
    const townBadges = BADGE_ORDER.slice(106, 118);
    for (const badge of townBadges) expect(badges).not.toContain(badge);
    const kits = beaverKitIds.reduce((p, id) => findLittleOne(p, id), createProgress());
    expect(earnedBadges(kits)).toEqual([]);
    expect(earnedBadges(completeMission(kits, "town"))).toEqual(["lodge-helper"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "digging", 3))).toEqual(["digger-driver"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "stacking", 3))).toEqual(["crane-captain"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "bridging", 3))).toEqual(["bridge-builder"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "weighing", 3))).toEqual(["just-the-same"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "rolling", 3))).toEqual(["barrel-roller"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "piping", 3))).toEqual(["pipe-fitter"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "piping", 2))).toEqual([]);
    expect(earnedBadges(onlyGems("town"))).toEqual(["town-gems"]);
    expect(earnedBadges(townGemIds.slice(0, 7).reduce((acc, id) => collectTreasure(acc, id), createProgress()))).toEqual([]);
    expect(earnedBadges(onlyJobs("town"))).toEqual(["town-doors"]);
    expect(earnedBadges(onlyTunes("town"))).toEqual(["town-tunes"]);
    // Nineteen town stars are not all of them: the sticker is for every one of the twenty.
    const nineteen = townStarIds.slice(0, 19).reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(nineteen)).toEqual(["first-star", "star-collector", "super-star"]);
    const twenty = townStarIds.reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(twenty)).toEqual(["first-star", "star-collector", "super-star", "town-star"]);
    // The champion's badge asks for the stars, the kits, all six games and the gems; not for the doors or the tunes.
    const nearly = withoutTunes(withoutJobs(finish("town"), "town"), "town");
    expect(earnedBadges(nearly)).toContain("town-champion");
    expect(earnedBadges(nearly)).not.toContain("town-doors");
    expect(earnedBadges(nearly)).not.toContain("town-tunes");
  });

  it("says what every town badge is for, in words of its own", () => {
    const townBadges = BADGE_ORDER.slice(106, 118);
    expect(townBadges).toHaveLength(12);
    for (const badge of townBadges) {
      expect(BADGES[badge].id).toBe(badge);
      expect(BADGES[badge].description.length, badge).toBeGreaterThan(15);
      expect(BADGES[badge].icon.length, badge).toBeGreaterThan(0);
    }
    expect(new Set(BADGE_ORDER.map((badge) => BADGES[badge].title)).size).toBe(BADGE_ORDER.length);
    expect(new Set(townBadges.map((badge) => BADGES[badge].description)).size).toBe(12);
    // The title and the picture a child sees on each sticker's card.
    expect(townBadges.map((badge) => `${BADGES[badge].icon} ${BADGES[badge].title}`)).toEqual([
      "🧱 Town Star",
      "🦫 Lodge Helper",
      "🚜 Digger Driver",
      "🏗️ Crane Captain",
      "🌉 Bridge Builder",
      "⚖️ Just the Same",
      "🛢️ Barrel Roller",
      "🚰 Pipe Fitter",
      "💎 Town Gem Finder",
      "🏘️ Builder's Town Champion",
      "🎨 Door Painter",
      "🎵 Town Music Maker",
    ]);
    expect(BADGES["town-star"].description).toMatch(/twenty/i);
    expect(BADGES["lodge-helper"].description).toMatch(/beaver kits/i);
    expect(BADGES["digger-driver"].description).toMatch(/count.*on to ten/i);
    expect(BADGES["crane-captain"].description).toMatch(/picture/i);
    expect(BADGES["bridge-builder"].description).toMatch(/measured/i);
    expect(BADGES["just-the-same"].description).toMatch(/just the same/i);
    expect(BADGES["barrel-roller"].description).toMatch(/ramp/i);
    expect(BADGES["pipe-fitter"].description).toMatch(/turned the pipes/i);
    expect(BADGES["town-gems"].description).toMatch(/eight gems in Builder's Town/i);
    expect(BADGES["town-champion"].description).toMatch(/everything in Builder's Town/);
    expect(BADGES["town-doors"].description).toMatch(/door/i);
    expect(BADGES["town-tunes"].description).toMatch(/pipe/i);
  });

  it("awards twelve more badges in Dewdrop Garden, which makes a hundred and fifty-four with those before them", () => {
    const badges = earnedBadges(finishFifteen());
    expect(badges).toHaveLength(154);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 154));
    const gardenBadges = BADGE_ORDER.slice(142, 154);
    expect(gardenBadges.map((badge) => BADGES[badge].title)).toEqual([
      "Garden Star",
      "Buglet Friend",
      "Pond Flyer",
      "Row Planter",
      "Double Dazzler",
      "Mirror Painter",
      "Cake Cutter",
      "Beat Keeper",
      "Garden Gem Finder",
      "Dewdrop Garden Champion",
      "Seedling Helper",
      "Garden Music Maker",
    ]);
    for (const badge of gardenBadges) {
      expect(earnedBadges(finishFourteen())).not.toContain(badge);
      expect(BADGES[badge].id).toBe(badge);
      expect(BADGES[badge].description.length, badge).toBeGreaterThan(15);
    }
  });

  it("gives the garden badges for garden deeds only, one for each", () => {
    const garden = getWorld("garden");
    const games = { skimming: "pond-flyer", planting: "row-planter", doubling: "double-dazzler", mirroring: "mirror-painter", slicing: "cake-cutter", drumming: "beat-keeper" } as const;
    for (const [game, badge] of Object.entries(games) as [keyof typeof games, (typeof games)[keyof typeof games]][]) {
      expect(earnedBadges(completePuzzleRound(createProgress(), game, 3)), game).toEqual([badge]);
      expect(earnedBadges(completePuzzleRound(createProgress(), game, 2)), game).toEqual([]);
    }
    const buglets = garden.mission.littleOnes.reduce((p, little) => findLittleOne(p, little.id), createProgress());
    expect(earnedBadges(completeMission(buglets, "garden"))).toEqual(["buglet-friend"]);
    expect(earnedBadges(onlyGems("garden"))).toEqual(["garden-gems"]);
    expect(earnedBadges(onlyJobs("garden"))).toEqual(["garden-seedlings"]);
    expect(earnedBadges(onlyTunes("garden"))).toEqual(["garden-tunes"]);
    const nineteen = garden.stars.slice(0, 19).reduce((p, star) => collectStar(p, star.id), createProgress());
    expect(earnedBadges(nineteen)).not.toContain("garden-star");
    expect(earnedBadges(collectStar(nineteen, garden.stars[19].id))).toContain("garden-star");
  });

  it("awards twelve more badges in Cogwheel City, which makes a hundred and sixty-six with those before them", () => {
    const badges = earnedBadges(finishSixteen());
    expect(badges).toHaveLength(166);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 166));
    const cityBadges = BADGE_ORDER.slice(154, 166);
    expect(cityBadges.map((badge) => BADGES[badge].title)).toEqual([
      "City Star",
      "Pocket Pal",
      "Canal Hopper",
      "Robot Guide",
      "Gear Master",
      "Lamp Lighter",
      "Beam Bouncer",
      "Rule Finder",
      "City Gem Finder",
      "Cogwheel City Champion",
      "Clockwork Helper",
      "City Music Maker",
    ]);
    for (const badge of cityBadges) {
      expect(earnedBadges(finishFifteen())).not.toContain(badge);
      expect(BADGES[badge].id).toBe(badge);
      expect(BADGES[badge].icon.length, badge).toBeGreaterThan(0);
      expect(BADGES[badge].description.length, badge).toBeGreaterThan(15);
    }
  });

  it("gives the city badges for city deeds only, one for each", () => {
    const city = getWorld("city");
    const games = { hovering: "canal-hopper", coding: "robot-guide", gearing: "gear-master", wiring: "lamp-lighter", beaming: "beam-bouncer", sifting: "rule-finder" } as const;
    for (const [game, badge] of Object.entries(games) as [keyof typeof games, (typeof games)[keyof typeof games]][]) {
      expect(earnedBadges(completePuzzleRound(createProgress(), game, 3)), game).toEqual([badge]);
      expect(earnedBadges(completePuzzleRound(createProgress(), game, 2)), game).toEqual([]);
    }
    const joeys = city.mission.littleOnes.reduce((p, little) => findLittleOne(p, little.id), createProgress());
    expect(earnedBadges(joeys)).toEqual([]);
    expect(earnedBadges(completeMission(joeys, "city"))).toEqual(["pocket-pal"]);
    expect(earnedBadges(onlyGems("city"))).toEqual(["city-gems"]);
    expect(earnedBadges(onlyJobs("city"))).toEqual(["city-robots"]);
    expect(earnedBadges(onlyTunes("city"))).toEqual(["city-tunes"]);
    const nineteen = city.stars.slice(0, 19).reduce((p, star) => collectStar(p, star.id), createProgress());
    expect(earnedBadges(nineteen)).not.toContain("city-star");
    expect(earnedBadges(collectStar(nineteen, city.stars[19].id))).toContain("city-star");
  });

  it("awards twelve more badges in Storybook Castle, which makes a hundred and seventy-eight with those before them", () => {
    const badges = earnedBadges(finishSeventeen());
    expect(badges).toHaveLength(178);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 178));
    const castleBadges = BADGE_ORDER.slice(166, 178);
    expect(castleBadges.map((badge) => BADGES[badge].title)).toEqual([
      "Castle Star",
      "Dragonet Friend",
      "Pony Star",
      "Royal Reader",
      "Stone Speller",
      "Rhyme Maker",
      "Story Weaver",
      "Book Keeper",
      "Castle Gem Finder",
      "Storybook Castle Champion",
      "Window Helper",
      "Castle Music Maker",
    ]);
    for (const badge of castleBadges) {
      expect(earnedBadges(finishSixteen())).not.toContain(badge);
      expect(BADGES[badge].id).toBe(badge);
      expect(BADGES[badge].description.length, badge).toBeGreaterThan(15);
    }
  });

  it("gives the castle badges for castle deeds only, one for each", () => {
    const castle = getWorld("castle");
    const games = { galloping: "pony-star", reading: "royal-reader", spelling: "stone-speller", rhyming: "rhyme-maker", telling: "story-weaver", shelving: "book-keeper" } as const;
    for (const [game, badge] of Object.entries(games) as [keyof typeof games, (typeof games)[keyof typeof games]][]) {
      expect(earnedBadges(completePuzzleRound(createProgress(), game, 3)), game).toEqual([badge]);
      expect(earnedBadges(completePuzzleRound(createProgress(), game, 2)), game).toEqual([]);
    }
    const dragonets = castle.mission.littleOnes.reduce((p, little) => findLittleOne(p, little.id), createProgress());
    expect(earnedBadges(dragonets)).toEqual([]);
    expect(earnedBadges(completeMission(dragonets, "castle"))).toEqual(["dragonet-friend"]);
    expect(earnedBadges(onlyGems("castle"))).toEqual(["castle-gems"]);
    expect(earnedBadges(onlyJobs("castle"))).toEqual(["castle-windows"]);
    expect(earnedBadges(onlyTunes("castle"))).toEqual(["castle-tunes"]);
    const nineteen = castle.stars.slice(0, 19).reduce((p, star) => collectStar(p, star.id), createProgress());
    expect(earnedBadges(nineteen)).not.toContain("castle-star");
    expect(earnedBadges(collectStar(nineteen, castle.stars[19].id))).toContain("castle-star");
  });

  it("awards twelve more badges at Lantern Fair, which makes a hundred and ninety with those before them", () => {
    const badges = earnedBadges(finishEighteen());
    expect(badges).toHaveLength(190);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 190));
    const fairBadges = BADGE_ORDER.slice(178, 190);
    expect(fairBadges.map((badge) => BADGES[badge].title)).toEqual([
      "Fair Star",
      "Batling Friend",
      "Marble Roller",
      "Coaster Builder",
      "Lantern Golfer",
      "Hoop Tosser",
      "Wheel Turner",
      "Stage Tiler",
      "Fair Gem Finder",
      "Lantern Fair Champion",
      "Animal Pumper",
      "Fair Music Maker",
    ]);
    for (const badge of fairBadges) {
      expect(earnedBadges(finishSeventeen())).not.toContain(badge);
      expect(BADGES[badge].id).toBe(badge);
      expect(BADGES[badge].description.length, badge).toBeGreaterThan(15);
    }
  });

  it("gives the fair's badges for deeds at the fair only, one for each", () => {
    const fair = getWorld("funfair");
    const games = { marbling: "marble-roller", coasting: "coaster-builder", putting: "lantern-golfer", tossing: "hoop-tosser", wheeling: "wheel-turner", tiling: "stage-tiler" } as const;
    for (const [game, badge] of Object.entries(games) as [keyof typeof games, (typeof games)[keyof typeof games]][]) {
      expect(earnedBadges(completePuzzleRound(createProgress(), game, 3)), game).toEqual([badge]);
      expect(earnedBadges(completePuzzleRound(createProgress(), game, 2)), game).toEqual([]);
    }
    const batlings = fair.mission.littleOnes.reduce((p, little) => findLittleOne(p, little.id), createProgress());
    expect(earnedBadges(completeMission(batlings, "funfair"))).toEqual(["batling-friend"]);
    expect(earnedBadges(onlyGems("funfair"))).toEqual(["funfair-gems"]);
    expect(earnedBadges(onlyJobs("funfair"))).toEqual(["funfair-animals"]);
    expect(earnedBadges(onlyTunes("funfair"))).toEqual(["funfair-tunes"]);
    const nineteen = fair.stars.slice(0, 19).reduce((p, star) => collectStar(p, star.id), createProgress());
    expect(earnedBadges(nineteen)).not.toContain("funfair-star");
    expect(earnedBadges(collectStar(nineteen, fair.stars[19].id))).toContain("funfair-star");
  });

  it("awards twelve more badges at Skylark Airfield, which makes two hundred and two for the nineteen islands", () => {
    const badges = earnedBadges(finish("airfield", finishEighteen()));
    expect(badges).toHaveLength(202);
    expect(badges).toEqual(BADGE_ORDER.slice(0, 202));
    const airfieldBadges = BADGE_ORDER.slice(190, 202);
    expect(airfieldBadges.map((badge) => BADGES[badge].title)).toEqual([
      "Airfield Star",
      "Glider Friend",
      "Ring Racer",
      "Sky Drawer",
      "Parcel Pilot",
      "Photo Flyer",
      "Tower Captain",
      "Level Loader",
      "Airfield Gem Finder",
      "Skylark Airfield Champion",
      "Pinwheel Spinner",
      "Airfield Music Maker",
    ]);
    for (const badge of airfieldBadges) {
      expect(earnedBadges(finishEighteen())).not.toContain(badge);
      expect(BADGES[badge].id).toBe(badge);
      expect(BADGES[badge].icon.length, badge).toBeGreaterThan(0);
      expect(BADGES[badge].description.length, badge).toBeGreaterThan(15);
      expect(BADGES[badge].description.length, badge).toBeLessThanOrEqual(62);
    }
  });

  it("gives the airfield's badges for deeds at the airfield only, one for each, and by the name its friends use", () => {
    const airfield = getWorld("airfield");
    const games = { zooming: "ring-racer", drawing: "sky-drawer", posting: "parcel-pilot", spotting: "photo-flyer", landing: "tower-captain", balancing: "level-loader" } as const;
    for (const [game, badge] of Object.entries(games) as [keyof typeof games, (typeof games)[keyof typeof games]][]) {
      expect(earnedBadges(completePuzzleRound(createProgress(), game, 3)), game).toEqual([badge]);
      expect(earnedBadges(completePuzzleRound(createProgress(), game, 2)), game).toEqual([]);
      const praise = npcDialog(MINIGAMES[game].host, completePuzzleRound(createProgress(), game, 3)).lines[0];
      expect(praise, game).toContain(`You are a ${BADGES[badge].title.toLowerCase()}, Milo!`);
    }
    const gliders = airfield.mission.littleOnes.reduce((p, little) => findLittleOne(p, little.id), createProgress());
    expect(earnedBadges(gliders)).toEqual([]);
    expect(earnedBadges(completeMission(gliders, "airfield"))).toEqual(["glider-friend"]);
    expect(earnedBadges(onlyGems("airfield"))).toEqual(["airfield-gems"]);
    expect(earnedBadges(onlyJobs("airfield"))).toEqual(["airfield-pinwheels"]);
    expect(earnedBadges(onlyTunes("airfield"))).toEqual(["airfield-tunes"]);
    const nineteen = airfield.stars.slice(0, 19).reduce((p, star) => collectStar(p, star.id), createProgress());
    expect(earnedBadges(nineteen)).not.toContain("airfield-star");
    expect(earnedBadges(collectStar(nineteen, airfield.stars[19].id))).toContain("airfield-star");
  });

  it("gives the mountain badges for mountain deeds only", () => {
    const badges = earnedBadges(finishNine());
    const peaksBadges = BADGE_ORDER.slice(84, 94);
    for (const badge of peaksBadges) expect(badges).not.toContain(badge);
    const cubs = cubIds.reduce((p, id) => findLittleOne(p, id), createProgress());
    expect(earnedBadges(cubs)).toEqual([]);
    expect(earnedBadges(completeMission(cubs, "peaks"))).toEqual(["cub-keeper"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "racing", 3))).toEqual(["sled-racer"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "flying", 3))).toEqual(["sky-flyer"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "climbing", 3))).toEqual(["abc-climber"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "herding", 3))).toEqual(["lamb-helper"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "herding", 2))).toEqual([]);
    expect(earnedBadges(onlyGems("peaks"))).toEqual(["peaks-gems"]);
    expect(earnedBadges(peaksGemIds.slice(0, 7).reduce((acc, id) => collectTreasure(acc, id), createProgress()))).toEqual([]);
    // Ten mountain stars are not all of them: this world has twenty.
    const ten = peaksStarIds.slice(0, 10).reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(ten)).toEqual(["first-star", "star-collector", "super-star"]);
    const twenty = peaksStarIds.reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(twenty)).toEqual(["first-star", "star-collector", "super-star", "peaks-star"]);
  });

  it("says what every mountain badge is for, in words of its own", () => {
    const peaksBadges = BADGE_ORDER.slice(84, 94);
    expect(peaksBadges).toHaveLength(10);
    for (const badge of peaksBadges) {
      expect(BADGES[badge].id).toBe(badge);
      expect(BADGES[badge].description.length, badge).toBeGreaterThan(15);
      expect(BADGES[badge].icon.length, badge).toBeGreaterThan(0);
    }
    expect(new Set(BADGE_ORDER.map((badge) => BADGES[badge].title)).size).toBe(BADGE_ORDER.length);
    expect(BADGES["peaks-champion"].title).toBe("Breezy Peaks Champion");
    expect(BADGES["cub-keeper"].description).toMatch(/cubs/i);
    expect(BADGES["sled-racer"].description).toMatch(/left.*right/i);
    expect(BADGES["sky-flyer"].description).toMatch(/high.*low.*over.*under/i);
    expect(BADGES["abc-climber"].description).toMatch(/ABC/);
    expect(BADGES["lamb-helper"].description).toMatch(/lamb/i);
    expect(BADGES["peaks-kites"].description).toMatch(/kite/i);
  });

  it("gives the reef badges for reef deeds only", () => {
    const badges = earnedBadges(finishEight());
    const reefBadges = ["reef-star", "seahorse-sitter", "float-finder", "pair-counter", "race-judge", "more-spotter", "reef-gems", "reef-champion", "reef-clams", "reef-tunes"];
    for (const badge of reefBadges) expect(badges).not.toContain(badge);
    const seahorses = seahorseIds.reduce((p, id) => findLittleOne(p, id), createProgress());
    expect(earnedBadges(seahorses)).toEqual([]);
    expect(earnedBadges(completeMission(seahorses, "reef"))).toEqual(["seahorse-sitter"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "floating", 3))).toEqual(["float-finder"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "twos", 3))).toEqual(["pair-counter"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "ordinals", 3))).toEqual(["race-judge"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "comparing", 3))).toEqual(["more-spotter"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "comparing", 2))).toEqual([]);
    expect(earnedBadges(onlyGems("reef"))).toEqual(["reef-gems"]);
    expect(earnedBadges(reefGemIds.slice(0, 7).reduce((acc, id) => collectTreasure(acc, id), createProgress()))).toEqual([]);
    // Ten reef stars are not all of them: this world has twenty.
    const ten = reefStarIds.slice(0, 10).reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(ten)).toEqual(["first-star", "star-collector", "super-star"]);
    const twenty = reefStarIds.reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(twenty)).toEqual(["first-star", "star-collector", "super-star", "reef-star"]);
    // The moon's gems earn the moon's sticker, not the reef's.
    expect(earnedBadges(onlyGems("moon"))).toEqual(["moon-gems"]);
  });

  it("says what every reef badge is for, in words of its own", () => {
    const reefBadges = BADGE_ORDER.slice(74, 84);
    expect(reefBadges).toHaveLength(10);
    for (const badge of reefBadges) {
      expect(BADGES[badge].id).toBe(badge);
      expect(BADGES[badge].description.length, badge).toBeGreaterThan(15);
      expect(BADGES[badge].icon.length, badge).toBeGreaterThan(0);
    }
    expect(new Set(BADGE_ORDER.map((badge) => BADGES[badge].title)).size).toBe(BADGE_ORDER.length);
    expect(BADGES["reef-champion"].title).toBe("Sparkle Reef Champion");
    expect(BADGES["reef-clams"].description).toMatch(/clam/i);
    expect(BADGES["seahorse-sitter"].description).toMatch(/seahorse/i);
    expect(BADGES["float-finder"].description).toMatch(/float/i);
    expect(BADGES["pair-counter"].description).toMatch(/twos/i);
    expect(BADGES["race-judge"].description).toMatch(/first/i);
    expect(BADGES["more-spotter"].description).toMatch(/more/i);
  });

  it("gives the moon badges for moon deeds only", () => {
    const badges = earnedBadges(finishSeven());
    const moonBadges = ["moon-star", "mouse-minder", "moon-watcher", "way-finder", "twenty-counter", "letter-matcher", "moon-gems", "moon-champion", "moon-rockets", "moon-tunes"];
    for (const badge of moonBadges) expect(badges).not.toContain(badge);
    const mice = mouseIds.reduce((p, id) => findLittleOne(p, id), createProgress());
    expect(earnedBadges(mice)).toEqual([]);
    expect(earnedBadges(completeMission(mice, "moon"))).toEqual(["mouse-minder"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "phases", 3))).toEqual(["moon-watcher"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "arrows", 3))).toEqual(["way-finder"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "teens", 3))).toEqual(["twenty-counter"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "lowercase", 3))).toEqual(["letter-matcher"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "lowercase", 2))).toEqual([]);
    expect(earnedBadges(onlyGems("moon"))).toEqual(["moon-gems"]);
    expect(earnedBadges(moonGemIds.slice(0, 7).reduce((acc, id) => collectTreasure(acc, id), createProgress()))).toEqual([]);
    // Ten moon stars are not all of them: this world has twenty.
    const ten = moonStarIds.slice(0, 10).reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(ten)).toEqual(["first-star", "star-collector", "super-star"]);
    const twenty = moonStarIds.reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(twenty)).toEqual(["first-star", "star-collector", "super-star", "moon-star"]);
    // Jungle Falls' gems earn the jungle's sticker, not the moon's.
    expect(earnedBadges(onlyGems("jungle"))).toEqual(["jungle-gems"]);
  });

  it("says what every moon badge is for, in words of its own", () => {
    const moonBadges = BADGE_ORDER.slice(64, 74);
    for (const badge of moonBadges) {
      expect(BADGES[badge].id).toBe(badge);
      expect(BADGES[badge].description.length, badge).toBeGreaterThan(15);
      expect(BADGES[badge].icon.length, badge).toBeGreaterThan(0);
    }
    expect(new Set(BADGE_ORDER.map((badge) => BADGES[badge].title)).size).toBe(BADGE_ORDER.length);
    expect(BADGES["moon-champion"].title).toBe("Stardust Moon Champion");
    expect(BADGES["moon-rockets"].description).toMatch(/rocket/i);
    expect(BADGES["mouse-minder"].description).toMatch(/mice/i);
  });

  it("gives the jungle badges for jungle deeds only", () => {
    const badges = earnedBadges(finishSix());
    const jungleBadges = ["jungle-star", "pup-pal", "opposite-ace", "weather-watcher", "growing-guide", "time-teller", "jungle-gems", "jungle-champion", "jungle-birdhouses", "jungle-tunes"];
    for (const badge of jungleBadges) expect(badges).not.toContain(badge);
    const pups = pupIds.reduce((p, id) => findLittleOne(p, id), createProgress());
    expect(earnedBadges(pups)).toEqual([]);
    expect(earnedBadges(completeMission(pups, "jungle"))).toEqual(["pup-pal"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "opposites", 3))).toEqual(["opposite-ace"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "weather", 3))).toEqual(["weather-watcher"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "growing", 3))).toEqual(["growing-guide"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "clocks", 3))).toEqual(["time-teller"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "clocks", 2))).toEqual([]);
    expect(earnedBadges(onlyGems("jungle"))).toEqual(["jungle-gems"]);
    expect(earnedBadges(jungleGemIds.slice(0, 7).reduce((acc, id) => collectTreasure(acc, id), createProgress()))).toEqual([]);
    // Ten jungle stars are not all of them: this world has twenty.
    const ten = jungleStarIds.slice(0, 10).reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(ten)).toEqual(["first-star", "star-collector", "super-star"]);
    const twenty = jungleStarIds.reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(twenty)).toEqual(["first-star", "star-collector", "super-star", "jungle-star"]);
    // Sunny Savanna's gems earn the savanna's sticker, not the jungle's.
    expect(earnedBadges(onlyGems("savanna"))).toEqual(["savanna-gems"]);
  });

  it("gives the savanna badges for savanna deeds only", () => {
    const badges = earnedBadges(finishFive());
    for (const badge of ["savanna-star", "calf-carer", "height-hero", "five-finder", "track-detective", "shape-hunter", "savanna-gems", "savanna-champion", "savanna-pools", "savanna-tunes"]) {
      expect(badges).not.toContain(badge);
    }
    const calves = calfIds.reduce((p, id) => findLittleOne(p, id), createProgress());
    expect(earnedBadges(completeMission(calves, "savanna"))).toEqual(["calf-carer"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "heights", 3))).toEqual(["height-hero"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "fives", 3))).toEqual(["five-finder"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "tracks", 3))).toEqual(["track-detective"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "solids", 3))).toEqual(["shape-hunter"]);
    expect(earnedBadges(onlyGems("savanna"))).toEqual(["savanna-gems"]);
    expect(earnedBadges(savannaGemIds.slice(0, 7).reduce((acc, id) => collectTreasure(acc, id), createProgress()))).toEqual([]);
    // Ten savanna stars are not all of them: this world has twenty.
    const ten = savannaStarIds.slice(0, 10).reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(ten)).toEqual(["first-star", "star-collector", "super-star"]);
    const twenty = savannaStarIds.reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(twenty)).toEqual(["first-star", "star-collector", "super-star", "savanna-star"]);
    // Dino Valley's gems earn the valley's sticker, not the savanna's.
    expect(earnedBadges(onlyGems("valley"))).toEqual(["gem-hunter"]);
  });

  it("gives the valley badges for valley deeds only", () => {
    const badges = earnedBadges(finishFour());
    for (const badge of ["valley-star", "dino-sitter", "egg-expert", "shadow-spotter", "take-away-ace", "color-mixer", "gem-hunter", "valley-champion", "valley-fossils"]) {
      expect(badges).not.toContain(badge);
    }
    let p = createProgress();
    for (const id of trikeIds) p = findLittleOne(p, id);
    expect(earnedBadges(completeMission(p, "valley"))).toEqual(["dino-sitter"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "halves", 3))).toEqual(["egg-expert"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "shadows", 3))).toEqual(["shadow-spotter"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "subtracting", 3))).toEqual(["take-away-ace"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "mixing", 3))).toEqual(["color-mixer"]);
    const allGems = gemIds.reduce((acc, id) => collectTreasure(acc, id), createProgress());
    expect(earnedBadges(allGems)).toEqual(["gem-hunter"]);
    expect(earnedBadges(gemIds.slice(0, 7).reduce((acc, id) => collectTreasure(acc, id), createProgress()))).toEqual([]);
    // Ten valley stars are not all of them: this world has twenty.
    const ten = valleyStarIds.slice(0, 10).reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(ten)).toEqual(["first-star", "star-collector", "super-star"]);
    const twenty = valleyStarIds.reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(twenty)).toEqual(["first-star", "star-collector", "super-star", "valley-star"]);
  });

  it("gives the meadow badges for meadow deeds only", () => {
    const badges = earnedBadges(finish("beach", finish("snow", finish("forest"))));
    for (const badge of ["meadow-star", "hoglet-helper", "letter-whiz", "number-detective", "meadow-champion", "meadow-gems", "meadow-pumpkins"]) {
      expect(badges).not.toContain(badge);
    }
    let p = createProgress();
    for (const id of hogletIds) p = findLittleOne(p, id);
    expect(earnedBadges(completeMission(p, "meadow"))).toEqual(["hoglet-helper"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "letters", 3))).toEqual(["letter-whiz"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "sequence", 3))).toEqual(["number-detective"]);
    const tenStars = meadowStarIds.reduce((acc, id) => collectStar(acc, id), createProgress());
    expect(earnedBadges(tenStars)).toEqual(["first-star", "star-collector", "super-star", "meadow-star"]);
  });

  it("gives the beach badges for beach deeds only", () => {
    const badges = earnedBadges(finish("snow", finish("forest")));
    for (const badge of ["beach-star", "turtle-friend", "pattern-pro", "adding-ace", "beach-champion", "beach-gems", "beach-castles"]) {
      expect(badges).not.toContain(badge);
    }
    let p = createProgress();
    for (const id of hatchlingIds) p = findLittleOne(p, id);
    expect(earnedBadges(completeMission(p, "beach"))).toEqual(["turtle-friend"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "patterns", 3))).toEqual(["pattern-pro"]);
    expect(earnedBadges(completePuzzleRound(createProgress(), "adding", 3))).toEqual(["adding-ace"]);
  });

  it("has a title, a few kind words and a picture for every badge", () => {
    for (const id of BADGE_ORDER) {
      expect(BADGES[id].id).toBe(id);
      expect(BADGES[id].title.length).toBeGreaterThan(3);
      expect(BADGES[id].description).toMatch(/!$/);
      expect(BADGES[id].icon.length).toBeGreaterThan(0);
    }
    expect(new Set(BADGE_ORDER.map((id) => BADGES[id].title)).size).toBe(BADGE_ORDER.length);
  });
});

describe("finishing a world", () => {
  it("is only complete when stars, mission and both puzzles are done", () => {
    const full = finish("forest");
    expect(isWorldComplete(full, "forest")).toBe(true);
    expect(isWorldComplete(full, "snow")).toBe(false);
    const missingStar: Progress = { ...full, forest: { ...full.forest, stars: starIds.slice(0, 9) } };
    expect(isWorldComplete(missingStar, "forest")).toBe(false);
    const missingPuzzle: Progress = { ...full, forest: { ...full.forest, puzzles: { colors: 3, shapes: 2 } } };
    expect(isWorldComplete(missingPuzzle, "forest")).toBe(false);
  });
});

describe("finishing Dino Valley", () => {
  const full = finish("valley");

  it("takes stars, the mission, all four games and the gem hunt", () => {
    expect(isWorldComplete(full, "valley")).toBe(true);
    const missingGem: Progress = { ...full, valley: { ...full.valley, treasures: gemIds.slice(0, 7) } };
    expect(isWorldComplete(missingGem, "valley")).toBe(false);
    const missingStar: Progress = { ...full, valley: { ...full.valley, stars: valleyStarIds.slice(0, 19) } };
    expect(isWorldComplete(missingStar, "valley")).toBe(false);
    const missingGame: Progress = { ...full, valley: { ...full.valley, puzzles: { ...full.valley.puzzles, mixing: 2 } } };
    expect(isWorldComplete(missingGame, "valley")).toBe(false);
    const missingMission: Progress = { ...full, valley: { ...full.valley, mission: "active" } };
    expect(isWorldComplete(missingMission, "valley")).toBe(false);
  });

  it("asks nothing new of the four small worlds: their gems are a bonus", () => {
    for (const world of SMALL_WORLDS) {
      // A save from before the gems were hidden: everything done, no gem found.
      const noGems = withoutGems(finish(world), world);
      expect(noGems[world].treasures, world).toEqual([]);
      expect(isWorldComplete(noGems, world), world).toBe(true);
      expect(isWorldComplete(finish(world), world), world).toBe(true);
      // And the gems alone finish nothing.
      expect(isWorldComplete(onlyGems(world), world), world).toBe(false);
    }
  });
});

describe("finishing Sunny Savanna", () => {
  const full = finish("savanna");

  it("takes stars, the mission, all four games and the gem hunt", () => {
    expect(isWorldComplete(full, "savanna")).toBe(true);
    const missingGem: Progress = { ...full, savanna: { ...full.savanna, treasures: savannaGemIds.slice(0, 7) } };
    expect(isWorldComplete(missingGem, "savanna")).toBe(false);
    const missingStar: Progress = { ...full, savanna: { ...full.savanna, stars: savannaStarIds.slice(0, 19) } };
    expect(isWorldComplete(missingStar, "savanna")).toBe(false);
    const missingGame: Progress = { ...full, savanna: { ...full.savanna, puzzles: { ...full.savanna.puzzles, solids: 2 } } };
    expect(isWorldComplete(missingGame, "savanna")).toBe(false);
    const missingMission: Progress = { ...full, savanna: { ...full.savanna, mission: "active" } };
    expect(isWorldComplete(missingMission, "savanna")).toBe(false);
    expect(isWorldComplete(full, "valley")).toBe(false);
  });
});

describe("finishing Jungle Falls", () => {
  const full = finish("jungle");

  it("takes stars, the mission, all four games and the gem hunt", () => {
    expect(isWorldComplete(full, "jungle")).toBe(true);
    const missingGem: Progress = { ...full, jungle: { ...full.jungle, treasures: jungleGemIds.slice(0, 7) } };
    expect(isWorldComplete(missingGem, "jungle")).toBe(false);
    const missingStar: Progress = { ...full, jungle: { ...full.jungle, stars: jungleStarIds.slice(0, 19) } };
    expect(isWorldComplete(missingStar, "jungle")).toBe(false);
    const missingGame: Progress = { ...full, jungle: { ...full.jungle, puzzles: { ...full.jungle.puzzles, clocks: 2 } } };
    expect(isWorldComplete(missingGame, "jungle")).toBe(false);
    const missingMission: Progress = { ...full, jungle: { ...full.jungle, mission: "active" } };
    expect(isWorldComplete(missingMission, "jungle")).toBe(false);
    expect(isWorldComplete(full, "savanna")).toBe(false);
  });
});

describe("finishing the Stardust Moon", () => {
  const full = finish("moon");

  it("takes stars, the mission, all four games and the gem hunt", () => {
    expect(isWorldComplete(full, "moon")).toBe(true);
    const missingGem: Progress = { ...full, moon: { ...full.moon, treasures: moonGemIds.slice(0, 7) } };
    expect(isWorldComplete(missingGem, "moon")).toBe(false);
    const missingStar: Progress = { ...full, moon: { ...full.moon, stars: moonStarIds.slice(0, 19) } };
    expect(isWorldComplete(missingStar, "moon")).toBe(false);
    const missingGame: Progress = { ...full, moon: { ...full.moon, puzzles: { ...full.moon.puzzles, teens: 2 } } };
    expect(isWorldComplete(missingGame, "moon")).toBe(false);
    const missingMission: Progress = { ...full, moon: { ...full.moon, mission: "active" } };
    expect(isWorldComplete(missingMission, "moon")).toBe(false);
    expect(isWorldComplete(full, "jungle")).toBe(false);
  });

  it("does not wait for the rockets or the music box", () => {
    expect(isWorldComplete(withoutTunes(withoutJobs(full, "moon"), "moon"), "moon")).toBe(true);
  });
});

describe("finishing Sparkle Reef", () => {
  const full = finish("reef");

  it("takes stars, the mission, all four games and the gem hunt", () => {
    expect(isWorldComplete(full, "reef")).toBe(true);
    const missingGem: Progress = { ...full, reef: { ...full.reef, treasures: reefGemIds.slice(0, 7) } };
    expect(isWorldComplete(missingGem, "reef")).toBe(false);
    const missingStar: Progress = { ...full, reef: { ...full.reef, stars: reefStarIds.slice(0, 19) } };
    expect(isWorldComplete(missingStar, "reef")).toBe(false);
    const missingGame: Progress = { ...full, reef: { ...full.reef, puzzles: { ...full.reef.puzzles, ordinals: 2 } } };
    expect(isWorldComplete(missingGame, "reef")).toBe(false);
    const missingMission: Progress = { ...full, reef: { ...full.reef, mission: "active" } };
    expect(isWorldComplete(missingMission, "reef")).toBe(false);
    expect(isWorldComplete(full, "moon")).toBe(false);
  });

  it("does not wait for the sleepy clams or the music box", () => {
    expect(isWorldComplete(withoutTunes(withoutJobs(full, "reef"), "reef"), "reef")).toBe(true);
  });
});

describe("goals", () => {
  it("lists the eleven goals of Turbo Canyon, six of them games, then its gems, its flags and its tunes", () => {
    let p = collectStar(collectStar(createProgress(), canyonStarIds[4]), canyonStarIds[11]);
    p = findLittleOne(findLittleOne(findLittleOne(p, kitIds[0]), kitIds[2]), kitIds[4]);
    p = completePuzzleRound(p, "laps", 3);
    p = completePuzzleRound(p, "parcels", 2);
    p = completePuzzleRound(p, "skittles", 1);
    p = collectTreasure(collectTreasure(p, canyonGemIds[1]), canyonGemIds[6]);
    p = doJob(p, canyon.job.spots[3].id);
    p = copyTune(copyTune(p, "canyon", 0), "canyon", 1);
    const list = goals(p, "canyon");
    expect(list.map((g) => [g.id, g.current, g.total, g.done])).toEqual([
      ["stars", 2, 20, false],
      ["rescue", 3, 5, false],
      ["laps", 3, 3, true],
      ["gates", 0, 3, false],
      ["jumps", 0, 3, false],
      ["parcels", 2, 3, false],
      ["parking", 0, 3, false],
      ["skittles", 1, 3, false],
      ["hunt", 2, 8, false],
      ["job", 1, 6, false],
      ["tunes", 2, 3, false],
    ]);
    // What a child reads in the sticker book: each game is named after the friend who runs it.
    expect(list.map((g) => [g.icon, g.label])).toEqual([
      ["⭐", "Find the stars"],
      ["🦊", "Bring the kits home"],
      ["🏁", "Race Zola round the track"],
      ["➕", "Drive Ozzie's sum gates"],
      ["🦘", "Jump off Roxy's ramp"],
      ["📦", "Post Humphrey's parcels"],
      ["🅿️", "Park in Daisy's bays"],
      ["🎳", "Bowl Arlo's skittles"],
      ["💎", "Find the hidden gems"],
      ["🚩", "Raise the race flags"],
      ["🎵", "Copy the music box tunes"],
    ]);
    expect(goals(finish("canyon"), "canyon").every((g) => g.done)).toBe(true);
    // Every goal has words and a picture of its own.
    expect(new Set(list.map((g) => g.label)).size).toBe(list.length);
    expect(new Set(list.map((g) => g.icon)).size).toBe(list.length);
  });

  it("lists the eleven goals of Builder's Town, six of them games, then its gems, its doors and its tunes", () => {
    let p = collectStar(collectStar(collectStar(createProgress(), townStarIds[2]), townStarIds[9]), townStarIds[17]);
    p = findLittleOne(findLittleOne(p, beaverKitIds[1]), beaverKitIds[3]);
    p = completePuzzleRound(p, "digging", 3);
    p = completePuzzleRound(p, "bridging", 1);
    p = completePuzzleRound(p, "rolling", 2);
    p = collectTreasure(p, townGemIds[5]);
    p = doJob(doJob(p, town.job.spots[0].id), town.job.spots[5].id);
    p = copyTune(p, "town", 0);
    const list = goals(p, "town");
    expect(list.map((g) => [g.id, g.current, g.total, g.done])).toEqual([
      ["stars", 3, 20, false],
      ["rescue", 2, 5, false],
      ["digging", 3, 3, true],
      ["stacking", 0, 3, false],
      ["bridging", 1, 3, false],
      ["weighing", 0, 3, false],
      ["rolling", 2, 3, false],
      ["piping", 0, 3, false],
      ["hunt", 1, 8, false],
      ["job", 2, 6, false],
      ["tunes", 1, 3, false],
    ]);
    // What a child reads in the sticker book: each game is named after the friend who runs it.
    expect(list.map((g) => [g.icon, g.label])).toEqual([
      ["⭐", "Find the stars"],
      ["🦫", "Bring the beaver kits home"],
      ["🚜", "Fill Digby's trucks"],
      ["🏗️", "Build Nell's towers"],
      ["🌉", "Bridge Hazel's ditches"],
      ["⚖️", "Balance Mabel's scale"],
      ["🛢️", "Roll Sprout's barrels"],
      ["🚰", "Join Wilf's pipes"],
      ["💎", "Find the hidden gems"],
      ["🎨", "Paint the new doors"],
      ["🎵", "Copy the music box tunes"],
    ]);
    expect(goals(finish("town"), "town").every((g) => g.done)).toBe(true);
    // Every goal has words and a picture of its own.
    expect(new Set(list.map((g) => g.label)).size).toBe(list.length);
    expect(new Set(list.map((g) => g.icon)).size).toBe(list.length);
  });

  it("lists the eight goals of Breezy Peaks, then its gems, its kites and its tunes", () => {
    let p = collectStar(collectStar(createProgress(), peaksStarIds[2]), peaksStarIds[17]);
    p = findLittleOne(findLittleOne(p, cubIds[1]), cubIds[3]);
    p = completePuzzleRound(p, "racing", 3);
    p = completePuzzleRound(p, "herding", 1);
    p = collectTreasure(p, peaksGemIds[4]);
    p = doJob(doJob(p, peaks.job.spots[0].id), peaks.job.spots[2].id);
    p = copyTune(p, "peaks", 0);
    const list = goals(p, "peaks");
    expect(list.map((g) => [g.id, g.current, g.total, g.done])).toEqual([
      ["stars", 2, 20, false],
      ["rescue", 2, 5, false],
      ["racing", 3, 3, true],
      ["flying", 0, 3, false],
      ["climbing", 0, 3, false],
      ["herding", 1, 3, false],
      ["hunt", 1, 8, false],
      ["job", 2, 6, false],
      ["tunes", 1, 3, false],
    ]);
    expect(list[1].label).toMatch(/cubs/i);
    expect(list[2].label).toMatch(/Yuki/);
    expect(list[3].label).toMatch(/Skye/);
    expect(list[4].label).toMatch(/Gus/);
    expect(list[5].label).toMatch(/Lola/);
    expect(list[6].label).toMatch(/gem/i);
    expect(list[7].label).toMatch(/kite/i);
    expect(list[8].label).toMatch(/tune/i);
    expect(goals(finish("peaks"), "peaks").every((g) => g.done)).toBe(true);
    // Every goal has words and a picture of its own.
    expect(new Set(list.map((g) => g.label)).size).toBe(list.length);
    expect(new Set(list.map((g) => g.icon)).size).toBe(list.length);
  });

  it("lists the eight goals of Sparkle Reef, then its gems, its clams and its tunes", () => {
    let p = collectStar(collectStar(createProgress(), reefStarIds[3]), reefStarIds[18]);
    p = findLittleOne(findLittleOne(findLittleOne(p, seahorseIds[0]), seahorseIds[2]), seahorseIds[4]);
    p = completePuzzleRound(p, "twos", 3);
    p = completePuzzleRound(p, "comparing", 2);
    p = collectTreasure(collectTreasure(p, reefGemIds[1]), reefGemIds[6]);
    p = doJob(p, reef.job.spots[5].id);
    p = copyTune(copyTune(p, "reef", 0), "reef", 1);
    const list = goals(p, "reef");
    expect(list.map((g) => [g.id, g.current, g.total, g.done])).toEqual([
      ["stars", 2, 20, false],
      ["rescue", 3, 5, false],
      ["floating", 0, 3, false],
      ["twos", 3, 3, true],
      ["ordinals", 0, 3, false],
      ["comparing", 2, 3, false],
      ["hunt", 2, 8, false],
      ["job", 1, 6, false],
      ["tunes", 2, 3, false],
    ]);
    expect(list[1].label).toMatch(/seahorse/i);
    expect(list[2].label).toMatch(/Otis/);
    expect(list[3].label).toMatch(/Opal/);
    expect(list[4].label).toMatch(/Della/);
    expect(list[5].label).toMatch(/Polly/);
    expect(list[6].label).toMatch(/gem/i);
    expect(list[7].label).toMatch(/clam/i);
    expect(list[8].label).toMatch(/tune/i);
    expect(goals(finish("reef"), "reef").every((g) => g.done)).toBe(true);
    // Every goal has words and a picture of its own.
    expect(new Set(list.map((g) => g.label)).size).toBe(list.length);
    expect(new Set(list.map((g) => g.icon)).size).toBe(list.length);
  });

  it("lists the eight goals of the Stardust Moon, then its gems, its rockets and its tunes", () => {
    let p = collectStar(collectStar(collectStar(createProgress(), moonStarIds[0]), moonStarIds[7]), moonStarIds[19]);
    p = findLittleOne(findLittleOne(p, mouseIds[0]), mouseIds[3]);
    p = completePuzzleRound(p, "phases", 3);
    p = completePuzzleRound(p, "teens", 1);
    p = collectTreasure(p, moonGemIds[4]);
    p = doJob(doJob(p, moon.job.spots[1].id), moon.job.spots[2].id);
    p = copyTune(p, "moon", 0);
    const list = goals(p, "moon");
    expect(list.map((g) => [g.id, g.current, g.total, g.done])).toEqual([
      ["stars", 3, 20, false],
      ["rescue", 2, 5, false],
      ["phases", 3, 3, true],
      ["arrows", 0, 3, false],
      ["teens", 1, 3, false],
      ["lowercase", 0, 3, false],
      ["hunt", 1, 8, false],
      ["job", 2, 6, false],
      ["tunes", 1, 3, false],
    ]);
    expect(list[1].label).toMatch(/mice/i);
    expect(list[2].label).toMatch(/Luna/);
    expect(list[3].label).toMatch(/Cosmo/);
    expect(list[4].label).toMatch(/Nova/);
    expect(list[5].label).toMatch(/Dusty/);
    expect(list[6].label).toMatch(/gem/i);
    expect(list[7].label).toMatch(/rocket/i);
    expect(list[8].label).toMatch(/tune/i);
    expect(goals(finish("moon"), "moon").every((g) => g.done)).toBe(true);
    // Every goal has words and a picture of its own.
    expect(new Set(list.map((g) => g.label)).size).toBe(list.length);
    for (const goal of list) expect(goal.icon.length, goal.id).toBeGreaterThan(0);
  });

  it("lists the eight goals of Jungle Falls, then its gems, its birdhouses and its tunes", () => {
    let p = collectStar(collectStar(createProgress(), jungleStarIds[2]), jungleStarIds[11]);
    p = findLittleOne(p, pupIds[1]);
    p = completePuzzleRound(completePuzzleRound(p, "weather", 1), "weather", 2);
    p = completePuzzleRound(p, "clocks", 3);
    p = collectTreasure(collectTreasure(p, jungleGemIds[0]), jungleGemIds[7]);
    p = doJob(doJob(doJob(p, jungle.job.spots[0].id), jungle.job.spots[3].id), jungle.job.spots[5].id);
    p = copyTune(copyTune(p, "jungle", 0), "jungle", 1);
    const list = goals(p, "jungle");
    expect(list.map((g) => [g.id, g.current, g.total, g.done])).toEqual([
      ["stars", 2, 20, false],
      ["rescue", 1, 5, false],
      ["opposites", 0, 3, false],
      ["weather", 2, 3, false],
      ["growing", 0, 3, false],
      ["clocks", 3, 3, true],
      ["hunt", 2, 8, false],
      ["job", 3, 6, false],
      ["tunes", 2, 3, false],
    ]);
    expect(list[1].label).toMatch(/pups/i);
    expect(list[2].label).toMatch(/Cleo/);
    expect(list[3].label).toMatch(/Toby/);
    expect(list[4].label).toMatch(/Fern/);
    expect(list[5].label).toMatch(/Sasha/);
    expect(list[6].label).toMatch(/gem/i);
    expect(list[7].label).toMatch(/birdhouse/i);
    expect(list[8].label).toMatch(/tune/i);
    expect(goals(finish("jungle"), "jungle").every((g) => g.done)).toBe(true);
  });

  it("lists the eight goals of Sunny Savanna, then its gems, its drinking pools and its tunes", () => {
    let p = collectStar(createProgress(), savannaStarIds[3]);
    p = findLittleOne(findLittleOne(p, calfIds[0]), calfIds[4]);
    p = completePuzzleRound(p, "tracks", 1);
    p = collectTreasure(p, savannaGemIds[6]);
    p = doJob(p, savanna.job.spots[2].id);
    p = copyTune(p, "savanna", 0);
    const list = goals(p, "savanna");
    expect(list.map((g) => [g.id, g.current, g.total, g.done])).toEqual([
      ["stars", 1, 20, false],
      ["rescue", 2, 5, false],
      ["heights", 0, 3, false],
      ["fives", 0, 3, false],
      ["tracks", 1, 3, false],
      ["solids", 0, 3, false],
      ["hunt", 1, 8, false],
      ["job", 1, 6, false],
      ["tunes", 1, 3, false],
    ]);
    expect(list[1].label).toMatch(/calves/i);
    expect(list[2].label).toMatch(/Gigi/);
    expect(list[3].label).toMatch(/Hugo/);
    expect(list[4].label).toMatch(/Zara/);
    expect(list[5].label).toMatch(/Mika/);
    expect(list[6].label).toMatch(/gem/i);
    expect(list[7].label).toMatch(/pool/i);
    expect(list[8].label).toMatch(/tune/i);
    expect(goals(finish("savanna"), "savanna").every((g) => g.done)).toBe(true);
  });

  it("lists the eight goals of Dino Valley, the gem hunt and then the fossils last", () => {
    let p = collectStar(collectStar(createProgress(), valleyStarIds[0]), valleyStarIds[7]);
    p = findLittleOne(p, trikeIds[3]);
    p = completePuzzleRound(p, "shadows", 2);
    p = collectTreasure(collectTreasure(collectTreasure(p, gemIds[0]), gemIds[4]), gemIds[5]);
    const list = goals(p, "valley");
    expect(list.map((g) => [g.id, g.current, g.total, g.done])).toEqual([
      ["stars", 2, 20, false],
      ["rescue", 1, 5, false],
      ["halves", 0, 3, false],
      ["shadows", 2, 3, false],
      ["subtracting", 0, 3, false],
      ["mixing", 0, 3, false],
      ["hunt", 3, 8, false],
      ["job", 0, 6, false],
      ["tunes", 0, 3, false],
    ]);
    expect(list[1].label).toMatch(/dino/i);
    expect(list[2].label).toMatch(/Stella/);
    expect(list[3].label).toMatch(/Rory/);
    expect(list[4].label).toMatch(/Benny/);
    expect(list[5].label).toMatch(/Annie/);
    expect(list[6].label).toMatch(/gem/i);
    expect(list[7].label).toMatch(/fossil/i);
    expect(list[8].label).toMatch(/tune/i);
    expect(goals(finish("valley"), "valley").every((g) => g.done)).toBe(true);
  });

  it("lists the bonus hunt of a small world after its games, done once all five gems are found", () => {
    const ids = meadow.hunt!.items.map((g) => g.id);
    const hunt = (p: Progress) => goals(p, "meadow").find((g) => g.id === "hunt");
    let p = collectTreasure(collectTreasure(createProgress(), ids[0]), ids[3]);
    expect(hunt(p)).toMatchObject({ id: "hunt", current: 2, total: 5, done: false });
    p = onlyGems("meadow", p);
    expect(hunt(p)).toMatchObject({ id: "hunt", current: 5, total: 5, done: true });
    expect(hunt(p)!.label).toMatch(/gem/i);
    for (const world of SMALL_WORLDS) expect(goals(createProgress(), world).map((g) => g.id).slice(-3), world).toEqual(["hunt", "job", "tunes"]);
  });

  it("lists the helping job of every world after its games and gems, done once all six places are seen to", () => {
    const words = { forest: /flower/i, snow: /lantern/i, beach: /sandcastle/i, meadow: /pumpkin/i, valley: /fossil/i, savanna: /pool/i, jungle: /birdhouse/i, moon: /rocket/i, reef: /clam/i, peaks: /kite/i, canyon: /flag/i, town: /door/i, railway: /bell/i, harbour: /net/i, garden: /seedling/i, city: /robot/i, castle: /window/i, funfair: /animal/i, airfield: /pinwheel/i };
    for (const world of WORLDS) {
      const spots = getWorld(world).job.spots.map((s) => s.id);
      const job = (p: Progress) => goals(p, world).at(-2)!;
      expect(job(createProgress()), world).toMatchObject({ id: "job", current: 0, total: 6, done: false });
      expect(job(createProgress()).label, world).toMatch(words[world]);
      const two = doJob(doJob(createProgress(), spots[4]), spots[1]);
      expect(job(two), world).toMatchObject({ id: "job", current: 2, total: 6, done: false });
      expect(job(onlyJobs(world, two)), world).toMatchObject({ id: "job", current: 6, total: 6, done: true });
    }
  });

  it("lists the music box of every world last, done once its three tunes are copied", () => {
    for (const world of WORLDS) {
      const tunes = (p: Progress) => goals(p, world).at(-1)!;
      expect(tunes(createProgress()), world).toMatchObject({ id: "tunes", current: 0, total: 3, done: false });
      expect(tunes(createProgress()).label, world).toMatch(/tune/i);
      expect(tunes(copyTune(createProgress(), world, 0)), world).toMatchObject({ id: "tunes", current: 1, total: 3, done: false });
      expect(tunes(onlyTunes(world)), world).toMatchObject({ id: "tunes", current: 3, total: 3, done: true });
    }
  });

  it("lists the six goals of Rainbow Forest with their counts", () => {
    let p = withStars(4);
    p = findLittleOne(p, ducklingIds[0]);
    p = completePuzzleRound(p, "colors", 3);
    p = collectTreasure(p, forestGemIds[2]);
    expect(goals(p, "forest").map((g) => [g.id, g.current, g.total, g.done])).toEqual([
      ["stars", 4, 10, false],
      ["rescue", 1, 3, false],
      ["colors", 3, 3, true],
      ["shapes", 0, 3, false],
      ["hunt", 1, 5, false],
      ["job", 0, 6, false],
      ["tunes", 0, 3, false],
    ]);
  });

  it("lists the six goals of Snowflake Hills, named after its friends", () => {
    const p = completePuzzleRound(collectStar(createProgress(), snowStarIds[0]), "sizes", 1);
    const list = goals(p, "snow");
    expect(list.map((g) => [g.id, g.current, g.total, g.done])).toEqual([
      ["stars", 1, 10, false],
      ["rescue", 0, 3, false],
      ["counting", 0, 3, false],
      ["sizes", 1, 3, false],
      ["hunt", 0, 5, false],
      ["job", 0, 6, false],
      ["tunes", 0, 3, false],
    ]);
    expect(list[1].label).toMatch(/chick/i);
    expect(list[2].label).toMatch(/Finn/);
    expect(list[3].label).toMatch(/Wally/);
  });

  it("lists the six goals of Seashell Bay, named after its friends", () => {
    let p = collectStar(collectStar(createProgress(), beachStarIds[0]), beachStarIds[4]);
    p = findLittleOne(p, hatchlingIds[0]);
    p = completePuzzleRound(p, "patterns", 2);
    const list = goals(p, "beach");
    expect(list.map((g) => [g.id, g.current, g.total, g.done])).toEqual([
      ["stars", 2, 10, false],
      ["rescue", 1, 3, false],
      ["patterns", 2, 3, false],
      ["adding", 0, 3, false],
      ["hunt", 0, 5, false],
      ["job", 0, 6, false],
      ["tunes", 0, 3, false],
    ]);
    expect(list[1].label).toMatch(/turtle/i);
    expect(list[2].label).toMatch(/Coral/);
    expect(list[3].label).toMatch(/Mango/);
  });

  it("lists the six goals of Maple Meadow, named after its friends", () => {
    let p = collectStar(createProgress(), meadowStarIds[2]);
    p = findLittleOne(findLittleOne(p, hogletIds[0]), hogletIds[2]);
    p = completePuzzleRound(p, "sequence", 1);
    const list = goals(p, "meadow");
    expect(list.map((g) => [g.id, g.current, g.total, g.done])).toEqual([
      ["stars", 1, 10, false],
      ["rescue", 2, 3, false],
      ["letters", 0, 3, false],
      ["sequence", 1, 3, false],
      ["hunt", 0, 5, false],
      ["job", 0, 6, false],
      ["tunes", 0, 3, false],
    ]);
    expect(list[1].label).toMatch(/hoglet/i);
    expect(list[2].label).toMatch(/Sadie/);
    expect(list[3].label).toMatch(/Rosie/);
  });

  it("gives every goal a short label, so it fits on the smallest phone", () => {
    for (const world of WORLDS) {
      for (const goal of goals(createProgress(), world)) {
        expect(goal.label.length, goal.label).toBeLessThanOrEqual(26);
        expect(goal.icon.length).toBeGreaterThan(0);
      }
    }
  });

  it("marks the rescue goal done only once the little ones are home", () => {
    let p = createProgress();
    for (const id of ducklingIds) p = findLittleOne(p, id);
    expect(goals(p, "forest")[1].done).toBe(false);
    expect(goals(completeMission(p, "forest"), "forest")[1].done).toBe(true);
  });
});

describe("opening worlds", () => {
  it("has Rainbow Forest open from the start", () => {
    expect(isWorldOpen(createProgress(), "forest")).toBe(true);
    expect(starsToOpen(createProgress(), "forest")).toBe(0);
  });

  it("opens Snowflake Hills once five stars are found", () => {
    expect(isWorldOpen(withStars(4), "snow")).toBe(false);
    expect(starsToOpen(withStars(4), "snow")).toBe(1);
    expect(isWorldOpen(withStars(5), "snow")).toBe(true);
    expect(starsToOpen(withStars(9), "snow")).toBe(0);
  });

  it("opens Seashell Bay once twelve stars are found, wherever they were found", () => {
    expect(isWorldOpen(withStars(10), "beach")).toBe(false);
    expect(starsToOpen(withStars(10), "beach")).toBe(2);
    expect(isWorldOpen(withSnowStars(1), "beach")).toBe(false);
    expect(isWorldOpen(withSnowStars(2), "beach")).toBe(true);
    expect(starsToOpen(withSnowStars(7), "beach")).toBe(0);
    const mixed = snowStarIds.slice(0, 6).reduce((p, id) => collectStar(p, id), withStars(6));
    expect(isWorldOpen(mixed, "beach")).toBe(true);
  });

  it("opens Maple Meadow once twenty stars are found, wherever they were found", () => {
    expect(isWorldOpen(withSnowStars(9), "meadow")).toBe(false);
    expect(starsToOpen(withSnowStars(9), "meadow")).toBe(1);
    expect(isWorldOpen(withSnowStars(10), "meadow")).toBe(true);
    // Two worlds' worth of stars is enough: Seashell Bay may be left for later.
    const noSnow = beachStarIds.reduce((p, id) => collectStar(p, id), withStars(10));
    expect(isWorldOpen(noSnow, "meadow")).toBe(true);
    const mixed = [...snowStarIds.slice(0, 5), ...beachStarIds.slice(0, 4)].reduce((p, id) => collectStar(p, id), withStars(10));
    expect(starsToOpen(mixed, "meadow")).toBe(1);
  });

  it("opens Dino Valley once thirty stars are found, wherever they were found", () => {
    const thirty = thirtyStars();
    const twentyNine: Progress = { ...thirty, beach: { ...thirty.beach, stars: beachStarIds.slice(0, 9) } };
    expect(isWorldOpen(twentyNine, "valley")).toBe(false);
    expect(starsToOpen(twentyNine, "valley")).toBe(1);
    expect(isWorldOpen(thirty, "valley")).toBe(true);
    // Three worlds' worth of stars is enough: one of the four small worlds may be left for later.
    const noBeach = meadowStarIds.reduce((p, id) => collectStar(p, id), withSnowStars(10));
    expect(isWorldOpen(noBeach, "valley")).toBe(true);
    expect(starsToOpen(createProgress(), "valley")).toBe(30);
  });

  it("opens Sunny Savanna once forty-five stars are found, wherever they were found", () => {
    expect(isWorldOpen(withValleyStars(4), "savanna")).toBe(false);
    expect(starsToOpen(withValleyStars(4), "savanna")).toBe(1);
    expect(isWorldOpen(withValleyStars(5), "savanna")).toBe(true);
    // Dino Valley's twenty stars count as much as two small worlds: one and a half small worlds may be left for later.
    const valleyFirst = [...valleyStarIds, ...starIds, ...snowStarIds, ...beachStarIds.slice(0, 5)].reduce((p, id) => collectStar(p, id), createProgress());
    expect(isWorldOpen(valleyFirst, "savanna")).toBe(true);
    expect(starsToOpen(createProgress(), "savanna")).toBe(45);
    expect(isWorldOpen(thirtyStars(), "savanna")).toBe(false);
  });

  it("opens Jungle Falls once sixty stars are found, wherever they were found", () => {
    expect(isWorldOpen(withValleyStars(19), "jungle")).toBe(false);
    expect(starsToOpen(withValleyStars(19), "jungle")).toBe(1);
    expect(isWorldOpen(withValleyStars(20), "jungle")).toBe(true);
    expect(isWorldOpen(collectStar(withValleyStars(19), savannaStarIds[0]), "jungle")).toBe(true);
    // Sixty is three quarters of the eighty stars before it: a big world, or two small ones, may be left for later.
    const noValley = [...starIds, ...snowStarIds, ...beachStarIds, ...meadowStarIds, ...savannaStarIds].reduce((p, id) => collectStar(p, id), createProgress());
    expect(isWorldOpen(noValley, "jungle")).toBe(true);
    const noForestOrSnow = [...beachStarIds, ...meadowStarIds, ...valleyStarIds, ...savannaStarIds].reduce((p, id) => collectStar(p, id), createProgress());
    expect(isWorldOpen(noForestOrSnow, "jungle")).toBe(true);
    expect(starsToOpen(createProgress(), "jungle")).toBe(60);
    expect(isWorldOpen(withValleyStars(5), "jungle")).toBe(false);
  });

  it("opens the Stardust Moon once seventy-five stars are found, wherever they were found", () => {
    expect(isWorldOpen(withSavannaStars(14), "moon")).toBe(false);
    expect(starsToOpen(withSavannaStars(14), "moon")).toBe(1);
    expect(isWorldOpen(withSavannaStars(15), "moon")).toBe(true);
    expect(isWorldOpen(collectStar(withSavannaStars(14), jungleStarIds[0]), "moon")).toBe(true);
    // Seventy-five is three quarters of the hundred stars before it: a big world may be left for later.
    const noJungle = withSavannaStars(20);
    expect(totalStars(noJungle)).toBe(80);
    expect(isWorldOpen(noJungle, "moon")).toBe(true);
    const noValley = [...starIds, ...snowStarIds, ...beachStarIds, ...meadowStarIds, ...savannaStarIds, ...jungleStarIds].reduce(
      (p, id) => collectStar(p, id),
      createProgress(),
    );
    expect(isWorldOpen(noValley, "moon")).toBe(true);
    expect(starsToOpen(createProgress(), "moon")).toBe(75);
    // Sixty stars open Jungle Falls, and not yet the moon.
    expect(isWorldOpen(withValleyStars(20), "moon")).toBe(false);
    expect(starsToOpen(withValleyStars(20), "moon")).toBe(15);
  });

  it("opens Sparkle Reef once ninety stars are found, wherever they were found", () => {
    expect(isWorldOpen(withJungleStars(9), "reef")).toBe(false);
    expect(starsToOpen(withJungleStars(9), "reef")).toBe(1);
    expect(isWorldOpen(withJungleStars(10), "reef")).toBe(true);
    expect(isWorldOpen(collectStar(withJungleStars(9), moonStarIds[0]), "reef")).toBe(true);
    // Ninety is three quarters of the hundred and twenty stars before it: a big world and a small one may be left for later.
    const noMoon = withJungleStars(20);
    expect(totalStars(noMoon)).toBe(100);
    expect(isWorldOpen(noMoon, "reef")).toBe(true);
    const noForestOrValley = [...snowStarIds, ...beachStarIds, ...meadowStarIds, ...savannaStarIds, ...jungleStarIds, ...moonStarIds].reduce(
      (p, id) => collectStar(p, id),
      createProgress(),
    );
    expect(totalStars(noForestOrValley)).toBe(90);
    expect(isWorldOpen(noForestOrValley, "reef")).toBe(true);
    expect(starsToOpen(createProgress(), "reef")).toBe(90);
    // Seventy-five stars open the Stardust Moon, and not yet the reef.
    expect(isWorldOpen(withSavannaStars(15), "reef")).toBe(false);
    expect(starsToOpen(withSavannaStars(15), "reef")).toBe(15);
  });

  it("lets a grown-up open every world at once", () => {
    expect(isWorldOpen(createProgress(), "snow", true)).toBe(true);
    expect(isWorldOpen(createProgress(), "beach", true)).toBe(true);
    expect(isWorldOpen(createProgress(), "meadow", true)).toBe(true);
    expect(isWorldOpen(createProgress(), "valley", true)).toBe(true);
    expect(isWorldOpen(createProgress(), "savanna", true)).toBe(true);
    expect(isWorldOpen(createProgress(), "jungle", true)).toBe(true);
    expect(isWorldOpen(createProgress(), "moon", true)).toBe(true);
    expect(isWorldOpen(createProgress(), "reef", true)).toBe(true);
  });
});

describe("describeRewards", () => {
  it("reports nothing when nothing changed", () => {
    const p = withStars(2);
    expect(describeRewards(p, p)).toEqual([]);
  });

  it("reports xp and the first-star badge for the first star", () => {
    const before = createProgress();
    const after = collectStar(before, starIds[0]);
    expect(describeRewards(before, after)).toEqual([
      { type: "xp", amount: 10 },
      { type: "badge", badge: "first-star" },
    ]);
  });

  it("reports a level up when a star crosses the threshold", () => {
    const before = withStars(2);
    const after = collectStar(before, starIds[2]);
    expect(describeRewards(before, after)).toEqual([
      { type: "xp", amount: 10 },
      { type: "level-up", level: 2, title: "Star Seeker" },
    ]);
  });

  it("says the balloon is ready the moment the fifth star opens Snowflake Hills", () => {
    const before = withStars(4);
    const after = collectStar(before, starIds[4]);
    expect(describeRewards(before, after)).toContainEqual({ type: "world-open", world: "snow" });
    expect(describeRewards(after, collectStar(after, starIds[5]))).not.toContainEqual({ type: "world-open", world: "snow" });
  });

  it("says the balloon can fly to Seashell Bay the moment the twelfth star is found", () => {
    const before = withSnowStars(1);
    const after = collectStar(before, snowStarIds[1]);
    const rewards = describeRewards(before, after);
    expect(rewards).toContainEqual({ type: "world-open", world: "beach" });
    expect(rewards).not.toContainEqual({ type: "world-open", world: "snow" });
    expect(describeRewards(after, collectStar(after, snowStarIds[2]))).not.toContainEqual({ type: "world-open", world: "beach" });
  });

  it("reports the new levels of Seashell Bay as they are reached", () => {
    const two = finish("snow", finish("forest"));
    // 490 points so far: five beach stars make 540, which is level 9.
    const four = beachStarIds.slice(0, 4).reduce((p, id) => collectStar(p, id), two);
    const five = collectStar(four, beachStarIds[4]);
    expect(describeRewards(four, five)).toContainEqual({ type: "level-up", level: 9, title: LEVELS[8].title });
  });

  it("says the balloon can fly to Maple Meadow the moment the twentieth star is found", () => {
    const before = withSnowStars(9);
    const after = collectStar(before, snowStarIds[9]);
    const rewards = describeRewards(before, after);
    expect(rewards).toContainEqual({ type: "world-open", world: "meadow" });
    expect(rewards).not.toContainEqual({ type: "world-open", world: "beach" });
    expect(describeRewards(after, collectStar(after, beachStarIds[0]))).not.toContainEqual({ type: "world-open", world: "meadow" });
  });

  it("reports the new levels of Maple Meadow as they are reached", () => {
    const three = finish("beach", finish("snow", finish("forest")));
    // 735 points so far: five meadow stars make 785, which is level 12.
    const four = meadowStarIds.slice(0, 4).reduce((p, id) => collectStar(p, id), three);
    const five = collectStar(four, meadowStarIds[4]);
    expect(describeRewards(three, four).some((reward) => reward.type === "level-up")).toBe(false);
    expect(describeRewards(four, five)).toContainEqual({ type: "level-up", level: 12, title: LEVELS[11].title });
  });

  it("reports Maple Meadow as complete exactly when its last goal is finished", () => {
    const all = finish("meadow", finish("beach", finish("snow", finish("forest"))));
    const nearly: Progress = { ...all, meadow: { ...all.meadow, puzzles: { letters: 3, sequence: 2 } } };
    expect(isWorldComplete(nearly, "meadow")).toBe(false);
    const rewards = describeRewards(nearly, all);
    expect(rewards).toContainEqual({ type: "world-complete", world: "meadow" });
    expect(rewards).toContainEqual({ type: "badge", badge: "meadow-champion" });
    expect(rewards).toContainEqual({ type: "badge", badge: "number-detective" });
    expect(rewards).not.toContainEqual({ type: "world-complete", world: "beach" });
  });

  it("says the balloon can fly to Dino Valley the moment the thirtieth star is found", () => {
    const after = thirtyStars();
    const before: Progress = { ...after, beach: { ...after.beach, stars: beachStarIds.slice(0, 9) } };
    const rewards = describeRewards(before, after);
    expect(rewards).toContainEqual({ type: "world-open", world: "valley" });
    expect(rewards).not.toContainEqual({ type: "world-open", world: "meadow" });
    expect(describeRewards(after, collectStar(after, meadowStarIds[0]))).not.toContainEqual({ type: "world-open", world: "valley" });
  });

  it("reports the new levels of Dino Valley as they are reached", () => {
    const four = finishFour();
    // 980 points so far: five valley stars make 1030, which is level 15.
    const fourStars = valleyStarIds.slice(0, 4).reduce((p, id) => collectStar(p, id), four);
    const fiveStars = collectStar(fourStars, valleyStarIds[4]);
    expect(describeRewards(four, fourStars).some((reward) => reward.type === "level-up")).toBe(false);
    expect(describeRewards(fourStars, fiveStars)).toContainEqual({ type: "level-up", level: 15, title: LEVELS[14].title });
  });

  it("says the balloon can fly to Sunny Savanna the moment the forty-fifth star is found", () => {
    const before = withValleyStars(4);
    const after = collectStar(before, valleyStarIds[4]);
    const rewards = describeRewards(before, after);
    expect(rewards).toContainEqual({ type: "world-open", world: "savanna" });
    expect(rewards).not.toContainEqual({ type: "world-open", world: "valley" });
    expect(describeRewards(after, collectStar(after, valleyStarIds[5]))).not.toContainEqual({ type: "world-open", world: "savanna" });
  });

  it("reports the new levels of Sunny Savanna as they are reached", () => {
    const five = finishFive();
    // 1505 points so far: eight savanna stars make 1585, and the ninth makes 1595, which is level 21.
    const eight = savannaStarIds.slice(0, 8).reduce((p, id) => collectStar(p, id), five);
    const nine = collectStar(eight, savannaStarIds[8]);
    expect(describeRewards(five, eight).some((reward) => reward.type === "level-up")).toBe(false);
    expect(describeRewards(eight, nine)).toContainEqual({ type: "level-up", level: 21, title: LEVELS[20].title });
  });

  it("says the balloon can fly to Jungle Falls the moment the sixtieth star is found", () => {
    const before = withValleyStars(19);
    const after = collectStar(before, valleyStarIds[19]);
    const rewards = describeRewards(before, after);
    expect(rewards).toContainEqual({ type: "world-open", world: "jungle" });
    expect(rewards).not.toContainEqual({ type: "world-open", world: "savanna" });
    expect(describeRewards(after, collectStar(after, savannaStarIds[0]))).not.toContainEqual({ type: "world-open", world: "jungle" });
  });

  it("says the balloon can fly to the Stardust Moon the moment the seventy-fifth star is found", () => {
    const before = withSavannaStars(14);
    const after = collectStar(before, savannaStarIds[14]);
    const rewards = describeRewards(before, after);
    expect(rewards).toContainEqual({ type: "world-open", world: "moon" });
    expect(rewards).not.toContainEqual({ type: "world-open", world: "jungle" });
    expect(describeRewards(after, collectStar(after, savannaStarIds[15]))).not.toContainEqual({ type: "world-open", world: "moon" });
  });

  it("says the balloon can fly to Sparkle Reef the moment the ninetieth star is found", () => {
    const before = withJungleStars(9);
    const after = collectStar(before, jungleStarIds[9]);
    const rewards = describeRewards(before, after);
    expect(rewards).toContainEqual({ type: "world-open", world: "reef" });
    expect(rewards).not.toContainEqual({ type: "world-open", world: "moon" });
    expect(describeRewards(after, collectStar(after, jungleStarIds[10]))).not.toContainEqual({ type: "world-open", world: "reef" });
  });

  it("reports the new levels of Sparkle Reef as they are reached", () => {
    const eight = finishEight();
    // 3080 points so far: eight reef stars make 3160, and the ninth makes 3170, just what level 39 needs.
    const withEight = reefStarIds.slice(0, 8).reduce((p, id) => collectStar(p, id), eight);
    const withNine = collectStar(withEight, reefStarIds[8]);
    expect(describeRewards(eight, withEight).some((reward) => reward.type === "level-up")).toBe(false);
    expect(describeRewards(withEight, withNine)).toContainEqual({ type: "level-up", level: 39, title: "Reef Swimmer" });
  });

  it("reports Sparkle Reef as complete exactly when its last goal is finished, whichever goal that is", () => {
    const all = finish("reef", finishEight());
    const noGame: Progress = { ...all, reef: { ...all.reef, puzzles: { ...all.reef.puzzles, floating: 2 } } };
    const rewards = describeRewards(noGame, all);
    expect(rewards).toContainEqual({ type: "world-complete", world: "reef" });
    expect(rewards).toContainEqual({ type: "badge", badge: "float-finder" });
    expect(rewards).toContainEqual({ type: "badge", badge: "reef-champion" });
    expect(rewards).not.toContainEqual({ type: "world-complete", world: "moon" });
    const noSeahorse: Progress = { ...all, reef: { ...all.reef, mission: "active" } };
    expect(describeRewards(noSeahorse, all)).toContainEqual({ type: "world-complete", world: "reef" });
    expect(describeRewards(noSeahorse, all)).toContainEqual({ type: "badge", badge: "seahorse-sitter" });
    expect(describeRewards(noSeahorse, all)).not.toContainEqual({ type: "badge", badge: "float-finder" });
  });

  it("reports the new levels of the Stardust Moon as they are reached", () => {
    const seven = finishSeven();
    // 2555 points so far: eight moon stars make 2635, and the ninth makes 2645, which is past 2640 and so level 33.
    const eight = moonStarIds.slice(0, 8).reduce((p, id) => collectStar(p, id), seven);
    const nine = collectStar(eight, moonStarIds[8]);
    expect(describeRewards(seven, eight).some((reward) => reward.type === "level-up")).toBe(false);
    expect(describeRewards(eight, nine)).toContainEqual({ type: "level-up", level: 33, title: "Moon Hopper" });
  });

  it("reports the Stardust Moon as complete exactly when its last goal is finished, whichever goal that is", () => {
    const all = finish("moon", finishSeven());
    const noGame: Progress = { ...all, moon: { ...all.moon, puzzles: { ...all.moon.puzzles, arrows: 2 } } };
    const rewards = describeRewards(noGame, all);
    expect(rewards).toContainEqual({ type: "world-complete", world: "moon" });
    expect(rewards).toContainEqual({ type: "badge", badge: "way-finder" });
    expect(rewards).toContainEqual({ type: "badge", badge: "moon-champion" });
    expect(rewards).not.toContainEqual({ type: "world-complete", world: "jungle" });
    const noMouse: Progress = { ...all, moon: { ...all.moon, mission: "active" } };
    expect(describeRewards(noMouse, all)).toContainEqual({ type: "world-complete", world: "moon" });
    expect(describeRewards(noMouse, all)).toContainEqual({ type: "badge", badge: "mouse-minder" });
    expect(describeRewards(noMouse, all)).not.toContainEqual({ type: "badge", badge: "way-finder" });
  });

  it("reports the new levels of Jungle Falls as they are reached", () => {
    const six = finishSix();
    // 2030 points so far: seven jungle stars make 2100, and the eighth makes 2110, which is level 27.
    const seven = jungleStarIds.slice(0, 7).reduce((p, id) => collectStar(p, id), six);
    const eight = collectStar(seven, jungleStarIds[7]);
    expect(describeRewards(six, seven).some((reward) => reward.type === "level-up")).toBe(false);
    expect(describeRewards(seven, eight)).toContainEqual({ type: "level-up", level: 27, title: LEVELS[26].title });
  });

  it("reports Jungle Falls as complete exactly when its last goal is finished, whichever goal that is", () => {
    const all = finish("jungle", finishSix());
    const noGame: Progress = { ...all, jungle: { ...all.jungle, puzzles: { ...all.jungle.puzzles, growing: 2 } } };
    const rewards = describeRewards(noGame, all);
    expect(rewards).toContainEqual({ type: "world-complete", world: "jungle" });
    expect(rewards).toContainEqual({ type: "badge", badge: "growing-guide" });
    expect(rewards).toContainEqual({ type: "badge", badge: "jungle-champion" });
    expect(rewards).not.toContainEqual({ type: "world-complete", world: "savanna" });
    const noPup: Progress = { ...all, jungle: { ...all.jungle, mission: "active" } };
    expect(describeRewards(noPup, all)).toContainEqual({ type: "world-complete", world: "jungle" });
    expect(describeRewards(noPup, all)).toContainEqual({ type: "badge", badge: "pup-pal" });
    expect(describeRewards(noPup, all)).not.toContainEqual({ type: "badge", badge: "growing-guide" });
  });

  it("reports Sunny Savanna as complete exactly when its last goal is finished, whichever goal that is", () => {
    const all = finish("savanna", finishFive());
    const noGem: Progress = { ...all, savanna: { ...all.savanna, treasures: savannaGemIds.slice(1) } };
    const rewards = describeRewards(noGem, all);
    expect(rewards).toContainEqual({ type: "world-complete", world: "savanna" });
    expect(rewards).toContainEqual({ type: "badge", badge: "savanna-gems" });
    expect(rewards).toContainEqual({ type: "badge", badge: "savanna-champion" });
    expect(rewards).not.toContainEqual({ type: "world-complete", world: "valley" });
    const noCalf: Progress = { ...all, savanna: { ...all.savanna, mission: "active" } };
    expect(describeRewards(noCalf, all)).toContainEqual({ type: "world-complete", world: "savanna" });
    expect(describeRewards(noCalf, all)).toContainEqual({ type: "badge", badge: "calf-carer" });
    expect(describeRewards(noCalf, all)).not.toContainEqual({ type: "badge", badge: "savanna-gems" });
  });

  it("gives 5 points for a gem, and the Gem Hunter badge with the bonus for the last one", () => {
    const one = collectTreasure(createProgress(), gemIds[0]);
    expect(describeRewards(createProgress(), one)).toEqual([{ type: "xp", amount: 5 }]);
    const seven = gemIds.slice(0, 7).reduce((p, id) => collectTreasure(p, id), createProgress());
    const eight = collectTreasure(seven, gemIds[7]);
    // Seven gems are 35 points, already level 2; the eighth brings 5 and the bonus of 30.
    expect(describeRewards(seven, eight)).toEqual([
      { type: "xp", amount: 35 },
      { type: "badge", badge: "gem-hunter" },
    ]);
  });

  it("gives a sticker for the last bonus gem of a small world, and no points for any of them", () => {
    const fresh = createProgress();
    expect(describeRewards(fresh, collectTreasure(fresh, forestGemIds[0]))).toEqual([]);
    const four = forestGemIds.slice(0, 4).reduce((p, id) => collectTreasure(p, id), finish("snow"));
    expect(describeRewards(four, collectTreasure(four, forestGemIds[4]))).toEqual([{ type: "badge", badge: "forest-gems" }]);
  });

  it("does not finish a small world a second time when its bonus gems are found afterwards", () => {
    const done = withoutGems(finish("forest"), "forest");
    expect(describeRewards(done, onlyGems("forest", done))).toEqual([{ type: "badge", badge: "forest-gems" }]);
  });

  it("reports Dino Valley as complete exactly when its last goal is finished, whichever goal that is", () => {
    const all = finish("valley", finishFour());
    const noGem: Progress = { ...all, valley: { ...all.valley, treasures: gemIds.slice(1) } };
    const rewards = describeRewards(noGem, all);
    expect(rewards).toContainEqual({ type: "world-complete", world: "valley" });
    expect(rewards).toContainEqual({ type: "badge", badge: "gem-hunter" });
    expect(rewards).toContainEqual({ type: "badge", badge: "valley-champion" });
    expect(rewards).not.toContainEqual({ type: "world-complete", world: "meadow" });
    const noStar: Progress = { ...all, valley: { ...all.valley, stars: valleyStarIds.slice(1) } };
    expect(describeRewards(noStar, all)).toContainEqual({ type: "world-complete", world: "valley" });
    expect(describeRewards(noStar, all)).toContainEqual({ type: "badge", badge: "valley-star" });
    expect(describeRewards(noStar, all)).not.toContainEqual({ type: "badge", badge: "gem-hunter" });
  });

  it("reports a world as complete exactly when its last goal is finished", () => {
    const full = finish("forest");
    const before: Progress = { ...full, forest: { ...full.forest, stars: starIds.slice(0, 9) } };
    expect(describeRewards(before, full)).toContainEqual({ type: "world-complete", world: "forest" });
    expect(describeRewards(full, full)).toEqual([]);
    const both = finish("snow", full);
    const almost: Progress = { ...both, snow: { ...both.snow, mission: "active" } };
    expect(describeRewards(almost, both)).toContainEqual({ type: "world-complete", world: "snow" });
    expect(describeRewards(almost, both)).not.toContainEqual({ type: "world-complete", world: "forest" });
    const all = finish("beach", both);
    const nearly: Progress = { ...all, beach: { ...all.beach, puzzles: { patterns: 3, adding: 2 } } };
    expect(isWorldComplete(nearly, "beach")).toBe(false);
    expect(describeRewards(nearly, all)).toContainEqual({ type: "world-complete", world: "beach" });
    expect(describeRewards(nearly, all)).toContainEqual({ type: "badge", badge: "beach-champion" });
  });
});

describe("hasStarted", () => {
  it("is false for a world nothing has been done in", () => {
    expect(hasStarted(createProgress(), "forest")).toBe(false);
    expect(hasStarted(createProgress(), "snow")).toBe(false);
    expect(hasStarted(createProgress(), "beach")).toBe(false);
    expect(hasStarted(createProgress(), "meadow")).toBe(false);
    expect(hasStarted(createProgress(), "valley")).toBe(false);
    expect(hasStarted(createProgress(), "savanna")).toBe(false);
    expect(hasStarted(createProgress(), "jungle")).toBe(false);
    expect(hasStarted(createProgress(), "moon")).toBe(false);
    expect(hasStarted(createProgress(), "reef")).toBe(false);
  });

  it("is true after a star, a found little one, a mission or a puzzle round, in that world only", () => {
    expect(hasStarted(collectStar(createProgress(), snowStarIds[0]), "snow")).toBe(true);
    expect(hasStarted(collectStar(createProgress(), snowStarIds[0]), "forest")).toBe(false);
    expect(hasStarted(findLittleOne(createProgress(), ducklingIds[0]), "forest")).toBe(true);
    expect(hasStarted(startMission(createProgress(), "snow"), "snow")).toBe(true);
    expect(hasStarted(completePuzzleRound(createProgress(), "counting", 1), "snow")).toBe(true);
    expect(hasStarted(completePuzzleRound(createProgress(), "counting", 1), "forest")).toBe(false);
    expect(hasStarted(completePuzzleRound(createProgress(), "patterns", 1), "beach")).toBe(true);
    expect(hasStarted(completePuzzleRound(createProgress(), "patterns", 1), "snow")).toBe(false);
    expect(hasStarted(completePuzzleRound(createProgress(), "letters", 1), "meadow")).toBe(true);
    expect(hasStarted(completePuzzleRound(createProgress(), "letters", 1), "beach")).toBe(false);
    expect(hasStarted(findLittleOne(createProgress(), hogletIds[1]), "meadow")).toBe(true);
  });

  it("is true after a calf is found, in Sunny Savanna only", () => {
    expect(hasStarted(findLittleOne(createProgress(), calfIds[2]), "savanna")).toBe(true);
    expect(hasStarted(findLittleOne(createProgress(), calfIds[2]), "valley")).toBe(false);
    expect(hasStarted(completePuzzleRound(createProgress(), "solids", 1), "savanna")).toBe(true);
  });

  it("is true after a baby mouse is found, on the Stardust Moon only", () => {
    expect(hasStarted(findLittleOne(createProgress(), mouseIds[2]), "moon")).toBe(true);
    expect(hasStarted(findLittleOne(createProgress(), mouseIds[2]), "jungle")).toBe(false);
    expect(hasStarted(completePuzzleRound(createProgress(), "arrows", 1), "moon")).toBe(true);
    expect(hasStarted(completePuzzleRound(createProgress(), "arrows", 1), "jungle")).toBe(false);
    expect(hasStarted(doJob(createProgress(), moon.job.spots[0].id), "moon")).toBe(true);
  });

  it("is true after a baby seahorse is found, on Sparkle Reef only", () => {
    expect(hasStarted(findLittleOne(createProgress(), seahorseIds[3]), "reef")).toBe(true);
    expect(hasStarted(findLittleOne(createProgress(), seahorseIds[3]), "moon")).toBe(false);
    expect(hasStarted(completePuzzleRound(createProgress(), "twos", 1), "reef")).toBe(true);
    expect(hasStarted(completePuzzleRound(createProgress(), "twos", 1), "moon")).toBe(false);
    expect(hasStarted(doJob(createProgress(), reef.job.spots[0].id), "reef")).toBe(true);
    expect(hasStarted(collectTreasure(createProgress(), reefGemIds[0]), "reef")).toBe(true);
  });

  it("is true after a pup is found, in Jungle Falls only", () => {
    expect(hasStarted(findLittleOne(createProgress(), pupIds[4]), "jungle")).toBe(true);
    expect(hasStarted(findLittleOne(createProgress(), pupIds[4]), "savanna")).toBe(false);
    expect(hasStarted(completePuzzleRound(createProgress(), "opposites", 1), "jungle")).toBe(true);
    expect(hasStarted(completePuzzleRound(createProgress(), "opposites", 1), "savanna")).toBe(false);
  });

  it("is true after a gem too", () => {
    expect(hasStarted(collectTreasure(createProgress(), gemIds[3]), "valley")).toBe(true);
    expect(hasStarted(collectTreasure(createProgress(), gemIds[3]), "meadow")).toBe(false);
  });
});

describe("helping jobs", () => {
  const spotsOf = (world: WorldId) => getWorld(world).job.spots.map((s) => s.id);

  it("gives every world one job, done at six places, each with an id of its own", () => {
    expect(WORLDS.map((world) => getWorld(world).job.kind)).toEqual(["water", "light", "build", "plant", "dig", "fill", "hang", "launch", "wake", "fly", "raise", "paint", "polish", "mend", "prop", "wind", "open", "pump", "spin"]);
    const all = WORLDS.flatMap(spotsOf);
    expect(all).toHaveLength(114);
    expect(new Set(all).size).toBe(114);
    const elsewhere = WORLDS.flatMap((world) => {
      const def = getWorld(world);
      return [...def.stars, ...def.mission.littleOnes, ...(def.hunt?.items ?? [])].map((thing) => thing.id);
    });
    for (const id of all) expect(elsewhere).not.toContain(id);
  });

  it("does a job once, on the page of the world it is in", () => {
    const spot = spotsOf("beach")[2];
    const once = doJob(createProgress(), spot);
    expect(once.beach.jobs).toEqual([spot]);
    expect(doJob(once, spot)).toBe(once);
    const two = doJob(once, spotsOf("valley")[5]);
    expect(two.beach.jobs).toEqual([spot]);
    expect(two.valley.jobs).toEqual([spotsOf("valley")[5]]);
    expect(two.forest.jobs).toEqual([]);
  });

  it("ignores ids that are not job places, stars and gems included", () => {
    const fresh = createProgress();
    expect(doJob(fresh, "a-flower-on-the-moon")).toBe(fresh);
    expect(doJob(fresh, starIds[0])).toBe(fresh);
    expect(doJob(fresh, gemIds[0])).toBe(fresh);
  });

  it("knows when every job of a world is done", () => {
    for (const world of WORLDS) {
      const five = spotsOf(world).slice(0, 5).reduce((p, id) => doJob(p, id), createProgress());
      expect(allJobsDone(five, world), world).toBe(false);
      expect(allJobsDone(onlyJobs(world), world), world).toBe(true);
    }
    expect(allJobsDone(onlyJobs("forest"), "snow")).toBe(false);
  });

  it("gives no points, so what a world is worth never changes", () => {
    for (const world of WORLDS) expect(computeXp(onlyJobs(world)), world).toBe(0);
    expect(computeXp(withoutJobs(finish("valley"), "valley"))).toBe(computeXp(finish("valley")));
  });

  it("is never needed to finish a world, and finishes nothing on its own", () => {
    for (const world of WORLDS) {
      // A save from before the jobs were added: everything else done, no job.
      expect(isWorldComplete(withoutJobs(finish(world), world), world), world).toBe(true);
      expect(isWorldComplete(onlyJobs(world), world), world).toBe(false);
    }
  });

  it("gives each world's sticker for its sixth job, and nothing for the first five", () => {
    for (const world of WORLDS) {
      const ids = spotsOf(world);
      const five = ids.slice(0, 5).reduce((p, id) => doJob(p, id), createProgress());
      expect(earnedBadges(five), world).toEqual([]);
      expect(earnedBadges(doJob(five, ids[5])), world).toEqual([JOB_STICKERS[world]]);
      expect(describeRewards(five, doJob(five, ids[5])), world).toEqual([{ type: "badge", badge: JOB_STICKERS[world] }]);
    }
  });

  it("does not finish a world a second time when its jobs are done afterwards", () => {
    for (const world of WORLDS) {
      const done = withoutJobs(finish(world), world);
      expect(describeRewards(done, onlyJobs(world, done)), world).toEqual([{ type: "badge", badge: JOB_STICKERS[world] }]);
    }
  });

  it("files each job sticker after the world's other stickers: after its gems, and in the five big worlds after their champion's", () => {
    for (const world of SMALL_WORLDS) {
      expect(BADGE_ORDER.indexOf(JOB_STICKERS[world]), world).toBe(BADGE_ORDER.indexOf(GEM_STICKERS[world]) + 1);
    }
    expect(BADGE_ORDER.indexOf("valley-fossils")).toBe(BADGE_ORDER.indexOf("valley-champion") + 1);
    expect(BADGE_ORDER.indexOf("savanna-pools")).toBe(BADGE_ORDER.indexOf("savanna-champion") + 1);
    expect(BADGE_ORDER.indexOf("jungle-birdhouses")).toBe(BADGE_ORDER.indexOf("jungle-champion") + 1);
    expect(BADGE_ORDER.indexOf("moon-rockets")).toBe(BADGE_ORDER.indexOf("moon-champion") + 1);
    expect(BADGE_ORDER.indexOf("reef-clams")).toBe(BADGE_ORDER.indexOf("reef-champion") + 1);
  });

  it("counts as having started a world", () => {
    expect(hasStarted(doJob(createProgress(), spotsOf("snow")[0]), "snow")).toBe(true);
    expect(hasStarted(doJob(createProgress(), spotsOf("snow")[0]), "forest")).toBe(false);
  });
});

describe("the music box tunes", () => {
  it("counts the tunes copied, one by one, on the page of the world they are in", () => {
    const one = copyTune(createProgress(), "meadow", 0);
    expect(one.meadow.tunes).toBe(1);
    expect(one.forest.tunes).toBe(0);
    const two = copyTune(one, "meadow", 1);
    expect(two.meadow.tunes).toBe(2);
    expect(copyTune(two, "valley", 0).valley.tunes).toBe(1);
  });

  it("never counts a tune twice, and never takes one away", () => {
    const two = copyTune(copyTune(createProgress(), "snow", 0), "snow", 1);
    expect(copyTune(two, "snow", 0)).toBe(two);
    expect(copyTune(two, "snow", 1)).toBe(two);
  });

  it("counts nothing for a tune played just for fun, once all three are copied", () => {
    const all = onlyTunes("beach");
    expect(all.beach.tunes).toBe(TUNE_ROUNDS);
    expect(copyTune(all, "beach", TUNE_ROUNDS)).toBe(all);
    const fresh = createProgress();
    expect(copyTune(fresh, "beach", -1)).toBe(fresh);
  });

  it("knows when all three tunes of a world are copied", () => {
    for (const world of WORLDS) {
      expect(allTunesCopied(copyTune(copyTune(createProgress(), world, 0), world, 1), world), world).toBe(false);
      expect(allTunesCopied(onlyTunes(world), world), world).toBe(true);
    }
    expect(allTunesCopied(onlyTunes("forest"), "snow")).toBe(false);
  });

  it("gives no points, so what a world is worth never changes", () => {
    for (const world of WORLDS) expect(computeXp(onlyTunes(world)), world).toBe(0);
    expect(computeXp(withoutTunes(finish("valley"), "valley"))).toBe(computeXp(finish("valley")));
  });

  it("is never needed to finish a world, and finishes nothing on its own", () => {
    for (const world of WORLDS) {
      expect(isWorldComplete(withoutTunes(finish(world), world), world), world).toBe(true);
      expect(isWorldComplete(onlyTunes(world), world), world).toBe(false);
    }
  });

  it("gives each world's sticker for its third tune, and nothing for the first two", () => {
    for (const world of WORLDS) {
      const two = copyTune(copyTune(createProgress(), world, 0), world, 1);
      expect(earnedBadges(two), world).toEqual([]);
      expect(earnedBadges(copyTune(two, world, 2)), world).toEqual([TUNE_STICKERS[world]]);
      expect(describeRewards(two, copyTune(two, world, 2)), world).toEqual([{ type: "badge", badge: TUNE_STICKERS[world] }]);
    }
  });

  it("does not finish a world a second time when its tunes are copied afterwards", () => {
    for (const world of WORLDS) {
      const done = withoutTunes(finish(world), world);
      expect(describeRewards(done, onlyTunes(world, done)), world).toEqual([{ type: "badge", badge: TUNE_STICKERS[world] }]);
    }
  });

  it("files each tune sticker straight after the world's job sticker, with Skylark Airfield's last before those of the last chapter", () => {
    for (const world of WORLDS) {
      expect(BADGE_ORDER.indexOf(TUNE_STICKERS[world]), world).toBe(BADGE_ORDER.indexOf(JOB_STICKERS[world]) + 1);
      expect(BADGES[TUNE_STICKERS[world]].title, world).toMatch(/music/i);
    }
    expect(BADGE_ORDER.at(-7)).toBe("airfield-tunes");
  });

  it("counts as having started a world", () => {
    expect(hasStarted(copyTune(createProgress(), "beach", 0), "beach")).toBe(true);
    expect(hasStarted(copyTune(createProgress(), "beach", 0), "forest")).toBe(false);
  });
});

/**
 * Progress, rewards and levels for every world of Wonder Island.
 *
 * Progress is a tiny plain object, one page per world and one for the last
 * chapter, and every change goes through a pure function here. Experience points are always derived from
 * progress, so a save file can never disagree with itself.
 */
import { GUEST_WORLDS, TO_BRING_HOME, passengersOf, type GuestWorld } from "@/game/chapter/cast";
import { WORLD_IDS, type JobKind, type LittleKind, type PuzzleId, type TreasureKind, type WorldId } from "@/game/world/types";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { TUNE_ROUNDS } from "./tunes";

export type { PuzzleId } from "@/game/world/types";

export type MissionStatus = "not-started" | "active" | "complete";

/** What a child has done in one world. */
export interface WorldProgress {
  /** Ids of collected stars. */
  stars: string[];
  /** Ids of the little ones Milo has found. */
  found: string[];
  mission: MissionStatus;
  /** Rounds finished in each of this world's puzzles, 0..PUZZLE_ROUNDS. */
  puzzles: Partial<Record<PuzzleId, number>>;
  /** Ids of the hidden treasures Milo has found. Always empty in a world with nothing to hunt for. */
  treasures: string[];
  /** Ids of the places where Milo has done the world's helping job. */
  jobs: string[];
  /** Music box tunes copied, 0..TUNE_ROUNDS. */
  tunes: number;
}

/** What Friendship Field is like, where everybody follows Milo after the party. */
export interface FieldProgress {
  /** Whether they have all run after him. */
  followed: boolean;
  /** How many flower pictures have opened there. */
  pictures: number;
  /** Which flowers of the next one are open already, as the field packs them up (`chapter/flowers.ts`): nothing while there are only buds. */
  open: string;
}

/** How far a child has come in the last chapter, in which Milo fetches everybody to the party. */
export interface ChapterProgress {
  /** The islands whose friends are all at the airfield, in the order in which they came. */
  home: GuestWorld[];
  /** Whether the photograph of everybody has been taken. */
  photo: boolean;
  field: FieldProgress;
}

export type Progress = Record<WorldId, WorldProgress> & { chapter: ChapterProgress };

export const PUZZLE_ROUNDS = 3;

const STAR_WORLD = new Map<string, WorldId>();
const LITTLE_WORLD = new Map<string, WorldId>();
const PUZZLE_WORLD = new Map<PuzzleId, WorldId>();
const TREASURE_WORLD = new Map<string, WorldId>();
const JOB_WORLD = new Map<string, WorldId>();
for (const world of ALL_WORLDS) {
  for (const spot of world.job.spots) JOB_WORLD.set(spot.id, world.id);
  for (const treasure of world.hunt?.items ?? []) TREASURE_WORLD.set(treasure.id, world.id);
  for (const star of world.stars) STAR_WORLD.set(star.id, world.id);
  for (const little of world.mission.littleOnes) LITTLE_WORLD.set(little.id, world.id);
  for (const puzzle of world.puzzles) PUZZLE_WORLD.set(puzzle, world.id);
}

/** The world a puzzle is played in. */
export function worldOfPuzzle(puzzle: PuzzleId): WorldId {
  return PUZZLE_WORLD.get(puzzle)!;
}

export function createWorldProgress(world: WorldId): WorldProgress {
  const puzzles: Partial<Record<PuzzleId, number>> = {};
  for (const puzzle of getWorld(world).puzzles) puzzles[puzzle] = 0;
  return { stars: [], found: [], mission: "not-started", puzzles, treasures: [], jobs: [], tunes: 0 };
}

export function createProgress(): Progress {
  const progress = { chapter: { home: [], photo: false, field: { followed: false, pictures: 0, open: "" } } } as unknown as Progress;
  for (const id of WORLD_IDS) progress[id] = createWorldProgress(id);
  return progress;
}

function withWorld(progress: Progress, world: WorldId, page: WorldProgress): Progress {
  return { ...progress, [world]: page };
}

// ---------------------------------------------------------------------------
// Changes (each returns the same object when nothing changed)
// ---------------------------------------------------------------------------

export function collectStar(progress: Progress, starId: string): Progress {
  const world = STAR_WORLD.get(starId);
  if (!world) return progress;
  const page = progress[world];
  if (page.stars.includes(starId)) return progress;
  return withWorld(progress, world, { ...page, stars: [...page.stars, starId] });
}

export function startMission(progress: Progress, world: WorldId): Progress {
  const page = progress[world];
  if (page.mission !== "not-started") return progress;
  return withWorld(progress, world, { ...page, mission: "active" });
}

/** Finding a little one also starts the mission, in case Milo meets one before their grown-up. */
export function findLittleOne(progress: Progress, littleId: string): Progress {
  const world = LITTLE_WORLD.get(littleId);
  if (!world) return progress;
  const page = progress[world];
  if (page.mission === "complete" || page.found.includes(littleId)) return progress;
  return withWorld(progress, world, { ...page, mission: "active", found: [...page.found, littleId] });
}

export function allFound(progress: Progress, world: WorldId): boolean {
  return progress[world].found.length >= getWorld(world).mission.littleOnes.length;
}

export function completeMission(progress: Progress, world: WorldId): Progress {
  const page = progress[world];
  if (page.mission === "complete" || !allFound(progress, world)) return progress;
  return withWorld(progress, world, { ...page, mission: "complete" });
}

/** Rounds finished in a puzzle. */
export function puzzleRounds(progress: Progress, puzzle: PuzzleId): number {
  return progress[worldOfPuzzle(puzzle)].puzzles[puzzle] ?? 0;
}

export function completePuzzleRound(progress: Progress, puzzle: PuzzleId, round: number): Progress {
  const clamped = Math.max(0, Math.min(PUZZLE_ROUNDS, Math.floor(round)));
  if (clamped <= puzzleRounds(progress, puzzle)) return progress;
  const world = worldOfPuzzle(puzzle);
  const page = progress[world];
  return withWorld(progress, world, { ...page, puzzles: { ...page.puzzles, [puzzle]: clamped } });
}

export function isPuzzleComplete(progress: Progress, puzzle: PuzzleId): boolean {
  return puzzleRounds(progress, puzzle) >= PUZZLE_ROUNDS;
}

/** The round a puzzle starts at: the one after the last finished, or the first again once all are done. */
export function nextPuzzleRound(progress: Progress, puzzle: PuzzleId): number {
  return isPuzzleComplete(progress, puzzle) ? 1 : puzzleRounds(progress, puzzle) + 1;
}

export function collectTreasure(progress: Progress, treasureId: string): Progress {
  const world = TREASURE_WORLD.get(treasureId);
  if (!world) return progress;
  const page = progress[world];
  if (page.treasures.includes(treasureId)) return progress;
  return withWorld(progress, world, { ...page, treasures: [...page.treasures, treasureId] });
}

/** True once every hidden treasure of a world is found. A world with nothing to hunt for has no hunt to finish. */
export function allTreasuresFound(progress: Progress, world: WorldId): boolean {
  const hunt = getWorld(world).hunt;
  return hunt !== undefined && progress[world].treasures.length >= hunt.items.length;
}

/** Milo has done the world's job at one of its places: watered the flowers, lit the lantern... */
export function doJob(progress: Progress, spotId: string): Progress {
  const world = JOB_WORLD.get(spotId);
  if (!world) return progress;
  const page = progress[world];
  if (page.jobs.includes(spotId)) return progress;
  return withWorld(progress, world, { ...page, jobs: [...page.jobs, spotId] });
}

/** True once the job is done at every place in a world. */
export function allJobsDone(progress: Progress, world: WorldId): boolean {
  return progress[world].jobs.length >= getWorld(world).job.spots.length;
}

/**
 * Milo has copied one of the music box's tunes: round 0, 1 or 2. A tune played
 * just for fun, once all three are copied, counts for nothing.
 */
export function copyTune(progress: Progress, world: WorldId, round: number): Progress {
  const page = progress[world];
  if (!Number.isInteger(round) || round < 0 || round >= TUNE_ROUNDS || page.tunes > round) return progress;
  return withWorld(progress, world, { ...page, tunes: round + 1 });
}

/** True once all three of a world's tunes are copied. */
export function allTunesCopied(progress: Progress, world: WorldId): boolean {
  return progress[world].tunes >= TUNE_ROUNDS;
}

/** True once a child has done anything at all in a world. */
export function hasStarted(progress: Progress, world: WorldId): boolean {
  const page = progress[world];
  return (
    page.stars.length > 0 ||
    page.found.length > 0 ||
    page.treasures.length > 0 ||
    page.jobs.length > 0 ||
    page.tunes > 0 ||
    page.mission !== "not-started" ||
    Object.values(page.puzzles).some((rounds) => rounds > 0)
  );
}

/** Stars found in every world together. */
export function totalStars(progress: Progress): number {
  let stars = 0;
  for (const id of WORLD_IDS) stars += progress[id].stars.length;
  return stars;
}

// ---------------------------------------------------------------------------
// The last chapter
// ---------------------------------------------------------------------------

/** Everybody of an island has come along to the airfield. */
export function bringHome(progress: Progress, world: GuestWorld): Progress {
  const { chapter } = progress;
  if (!GUEST_WORLDS.includes(world) || chapter.home.includes(world)) return progress;
  return { ...progress, chapter: { ...chapter, home: [...chapter.home, world] } };
}

/** The photograph of everybody, for which everybody has to be there. */
export function takePhotograph(progress: Progress): Progress {
  if (progress.chapter.photo || !isEverybodyHome(progress)) return progress;
  return { ...progress, chapter: { ...progress.chapter, photo: true } };
}

/** How many animals Milo has fetched to the airfield. */
export function homeSoFar(progress: Progress): number {
  return progress.chapter.home.reduce((sum, world) => sum + passengersOf(world).length, 0);
}

export function isEverybodyHome(progress: Progress): boolean {
  return progress.chapter.home.length >= GUEST_WORLDS.length;
}

/** Suki asks for help with the party once her own gliders are home. A grown-up can open every world, and the last chapter with them. */
export function isChapterOpen(progress: Progress, everythingOpen = false): boolean {
  return everythingOpen || progress.airfield.mission === "complete";
}

export function isChapterComplete(progress: Progress): boolean {
  return progress.chapter.photo;
}

/** They all go to Friendship Field once they have been in the big photograph; or sooner, with a grown-up's switch. */
export function isFieldOpen(progress: Progress, everythingOpen = false): boolean {
  return everythingOpen || isChapterComplete(progress);
}

const inTheField = (progress: Progress, change: Partial<FieldProgress>): Progress => ({ ...progress, chapter: { ...progress.chapter, field: { ...progress.chapter.field, ...change } } });

/** Everybody has run after him. */
export function followMilo(progress: Progress): Progress {
  return progress.chapter.field.followed ? progress : inTheField(progress, { followed: true });
}

/** So far the field is in flower. */
export function keepFlowers(progress: Progress, open: string): Progress {
  return progress.chapter.field.open === open ? progress : inTheField(progress, { open });
}

/** The how-manieth picture, from 0, has opened. The next one begins with buds. */
export function finishPicture(progress: Progress, nth: number): Progress {
  return nth < progress.chapter.field.pictures ? progress : inTheField(progress, { pictures: nth + 1, open: "" });
}

// ---------------------------------------------------------------------------
// Experience and levels
// ---------------------------------------------------------------------------

export const XP = {
  star: 10,
  littleOne: 5,
  mission: 30,
  puzzleRound: 10,
  puzzleComplete: 20,
  treasure: 5,
  hunt: 30,
  island: 10,
  photograph: 65,
} as const;

/**
 * Experience from everything a child has done. The helping jobs and the music
 * box tunes are not counted: they came in a later update, and what a world is
 * worth never changes.
 */
export function computeXp(progress: Progress): number {
  let xp = 0;
  for (const world of ALL_WORLDS) {
    const page = progress[world.id];
    xp += page.stars.length * XP.star + page.found.length * XP.littleOne;
    if (page.mission === "complete") xp += XP.mission;
    for (const puzzle of world.puzzles) {
      xp += puzzleRounds(progress, puzzle) * XP.puzzleRound;
      if (isPuzzleComplete(progress, puzzle)) xp += XP.puzzleComplete;
    }
    // A bonus hunt gives no points: it was hidden in a later update, when the world could already be finished, and what that world is worth never changes.
    if (world.hunt?.bonus) continue;
    xp += page.treasures.length * XP.treasure;
    if (allTreasuresFound(progress, world.id)) xp += XP.hunt;
  }
  xp += progress.chapter.home.length * XP.island;
  if (progress.chapter.photo) xp += XP.photograph;
  return xp;
}

export interface LevelInfo {
  level: number;
  title: string;
  /** Experience needed to reach this level. */
  xp: number;
}

/**
 * A small world is worth 245 points (its hidden gems are a bonus and are not
 * counted), so the first five levels can be reached
 * in a single world, the next three need a second, the three after that a
 * third, and the three after those need all four. Dino Valley is worth 525
 * and has six levels of its own, the last one for doing nearly all of it, and
 * so have Sunny Savanna, Jungle Falls, the Stardust Moon, Sparkle Reef and
 * Breezy Peaks, worth 525 each. Turbo Canyon has six games where they have
 * four, so it is worth 625, and its six levels are a little further apart;
 * so are Builder's Town, Whistle Junction, Puffin Harbour, Dewdrop Garden,
 * Cogwheel City, Storybook Castle, Lantern Fair and Skylark Airfield, which
 * have six games too: 9755 for the nineteen islands. The last chapter gives
 * the 245 that make it ten thousand, and has the last level of all.
 * Names a child has already earned never change.
 */
export const LEVELS: readonly LevelInfo[] = [
  { level: 1, title: "Little Hopper", xp: 0 },
  { level: 2, title: "Star Seeker", xp: 30 },
  { level: 3, title: "Forest Friend", xp: 80 },
  { level: 4, title: "Rainbow Ranger", xp: 150 },
  { level: 5, title: "Wonder Hero", xp: 230 },
  { level: 6, title: "Snow Scout", xp: 300 },
  { level: 7, title: "Ice Explorer", xp: 380 },
  { level: 8, title: "Island Champion", xp: 460 },
  { level: 9, title: "Sand Skipper", xp: 540 },
  { level: 10, title: "Lagoon Captain", xp: 620 },
  { level: 11, title: "Wonder Legend", xp: 700 },
  { level: 12, title: "Leaf Leaper", xp: 780 },
  { level: 13, title: "Harvest Helper", xp: 860 },
  { level: 14, title: "Golden Explorer", xp: 940 },
  { level: 15, title: "Dino Buddy", xp: 1030 },
  { level: 16, title: "Bubble Bouncer", xp: 1120 },
  { level: 17, title: "Gem Finder", xp: 1210 },
  { level: 18, title: "Valley Voyager", xp: 1300 },
  { level: 19, title: "Mountain Master", xp: 1400 },
  { level: 20, title: "Master Explorer", xp: 1500 },
  { level: 21, title: "Savanna Scout", xp: 1590 },
  { level: 22, title: "Grassland Guide", xp: 1680 },
  { level: 23, title: "Sunshine Wanderer", xp: 1770 },
  { level: 24, title: "Tall Grass Tracker", xp: 1860 },
  { level: 25, title: "Watering Hole Hero", xp: 1940 },
  { level: 26, title: "Grand Adventurer", xp: 2020 },
  { level: 27, title: "Jungle Jumper", xp: 2110 },
  { level: 28, title: "Vine Swinger", xp: 2200 },
  { level: 29, title: "Waterfall Wader", xp: 2290 },
  { level: 30, title: "Canopy Climber", xp: 2380 },
  { level: 31, title: "Rope Bridge Walker", xp: 2460 },
  { level: 32, title: "Legend of the Falls", xp: 2540 },
  { level: 33, title: "Moon Hopper", xp: 2640 },
  { level: 34, title: "Crater Climber", xp: 2730 },
  { level: 35, title: "Stardust Catcher", xp: 2820 },
  { level: 36, title: "Rocket Rider", xp: 2910 },
  { level: 37, title: "Star Sailor", xp: 2990 },
  { level: 38, title: "Legend of the Moon", xp: 3070 },
  { level: 39, title: "Reef Swimmer", xp: 3170 },
  { level: 40, title: "Coral Explorer", xp: 3260 },
  { level: 41, title: "Kelp Glider", xp: 3350 },
  { level: 42, title: "Shipwreck Scout", xp: 3440 },
  { level: 43, title: "Pearl Diver", xp: 3520 },
  { level: 44, title: "Legend of the Reef", xp: 3600 },
  { level: 45, title: "Snow Sledder", xp: 3695 },
  { level: 46, title: "Cable Car Rider", xp: 3785 },
  { level: 47, title: "Eagle Flyer", xp: 3875 },
  { level: 48, title: "Summit Climber", xp: 3965 },
  { level: 49, title: "Lamb Leader", xp: 4045 },
  { level: 50, title: "Legend of the Peaks", xp: 4125 },
  { level: 51, title: "Kart Driver", xp: 4235 },
  { level: 52, title: "Canyon Cruiser", xp: 4340 },
  { level: 53, title: "Ramp Jumper", xp: 4445 },
  { level: 54, title: "Sum Speedster", xp: 4550 },
  { level: 55, title: "Cup Racer", xp: 4650 },
  { level: 56, title: "Legend of the Canyon", xp: 4750 },
  { level: 57, title: "Hard Hat", xp: 4860 },
  { level: 58, title: "Brick Layer", xp: 4960 },
  { level: 59, title: "Crane Spotter", xp: 5065 },
  { level: 60, title: "Plank Measurer", xp: 5165 },
  { level: 61, title: "Site Boss", xp: 5270 },
  { level: 62, title: "Hero of Builder's Town", xp: 5375 },
  { level: 63, title: "Ticket Puncher", xp: 5485 },
  { level: 64, title: "Bell Ringer", xp: 5585 },
  { level: 65, title: "Train Spotter", xp: 5690 },
  { level: 66, title: "Points Changer", xp: 5790 },
  { level: 67, title: "Station Boss", xp: 5895 },
  { level: 68, title: "Hero of Whistle Junction", xp: 6000 },
  { level: 69, title: "Deck Hand", xp: 6110 },
  { level: 70, title: "Rope Coiler", xp: 6210 },
  { level: 71, title: "Buoy Spotter", xp: 6315 },
  { level: 72, title: "Chart Reader", xp: 6415 },
  { level: 73, title: "Harbour Pilot", xp: 6520 },
  { level: 74, title: "Hero of Puffin Harbour", xp: 6625 },
  { level: 75, title: "Dew Catcher", xp: 6735 },
  { level: 76, title: "Leaf Lander", xp: 6835 },
  { level: 77, title: "Dragonfly Flyer", xp: 6940 },
  { level: 78, title: "Row Counter", xp: 7040 },
  { level: 79, title: "Drum Dancer", xp: 7145 },
  { level: 80, title: "Hero of Dewdrop Garden", xp: 7250 },
  { level: 81, title: "Cog Turner", xp: 7360 },
  { level: 82, title: "Spark Finder", xp: 7460 },
  { level: 83, title: "Order Giver", xp: 7565 },
  { level: 84, title: "Beam Bender", xp: 7665 },
  { level: 85, title: "Hover Racer", xp: 7770 },
  { level: 86, title: "Hero of Cogwheel City", xp: 7875 },
  { level: 87, title: "Pony Rider", xp: 7985 },
  { level: 88, title: "Maze Walker", xp: 8085 },
  { level: 89, title: "Bubble Rider", xp: 8190 },
  { level: 90, title: "Story Teller", xp: 8290 },
  { level: 91, title: "Royal Guest", xp: 8395 },
  { level: 92, title: "Hero of Storybook Castle", xp: 8500 },
  { level: 93, title: "Lantern Gazer", xp: 8610 },
  { level: 94, title: "Slide Whizzer", xp: 8710 },
  { level: 95, title: "Ball Runner", xp: 8815 },
  { level: 96, title: "Coaster Rider", xp: 8915 },
  { level: 97, title: "Wheel Watcher", xp: 9020 },
  { level: 98, title: "Hero of Lantern Fair", xp: 9125 },
  { level: 99, title: "Runway Roller", xp: 9235 },
  { level: 100, title: "Wing Waver", xp: 9335 },
  { level: 101, title: "Cloud Hopper", xp: 9440 },
  { level: 102, title: "Loop Flyer", xp: 9540 },
  { level: 103, title: "Sky Captain", xp: 9645 },
  { level: 104, title: "Hero of Skylark Airfield", xp: 9750 },
  { level: 105, title: "Hero of Wonder Island", xp: 10_000 },
];

export function levelForXp(xp: number): LevelInfo {
  let current = LEVELS[0];
  for (const level of LEVELS) {
    if (xp >= level.xp) current = level;
  }
  return current;
}

export interface LevelProgress {
  level: number;
  title: string;
  /** Experience earned inside the current level. */
  current: number;
  /** Experience the current level spans, or null at the top level. */
  needed: number | null;
  /** 0..1 fill of the level bar. */
  fraction: number;
}

export function levelProgress(xp: number): LevelProgress {
  const info = levelForXp(xp);
  const next = LEVELS.find((l) => l.level === info.level + 1);
  if (!next) return { level: info.level, title: info.title, current: xp - info.xp, needed: null, fraction: 1 };
  const needed = next.xp - info.xp;
  const current = xp - info.xp;
  return { level: info.level, title: info.title, current, needed, fraction: current / needed };
}

// ---------------------------------------------------------------------------
// Worlds: finishing them and opening the next one
// ---------------------------------------------------------------------------

/**
 * A bonus hunt is never asked for, and neither is a helping job or a music box
 * tune: a world that was finished before they came stays finished.
 */
export function isWorldComplete(progress: Progress, world: WorldId): boolean {
  const def = getWorld(world);
  const page = progress[world];
  return (
    page.stars.length >= def.stars.length &&
    page.mission === "complete" &&
    def.puzzles.every((puzzle) => isPuzzleComplete(progress, puzzle)) &&
    (def.hunt === undefined || def.hunt.bonus === true || allTreasuresFound(progress, world))
  );
}

/** Stars still missing before the balloon flies to a world. */
export function starsToOpen(progress: Progress, world: WorldId): number {
  return Math.max(0, getWorld(world).unlockStars - totalStars(progress));
}

/** True once a child may travel to a world. A grown-up can open every world in the settings. */
export function isWorldOpen(progress: Progress, world: WorldId, everythingOpen = false): boolean {
  return everythingOpen || starsToOpen(progress, world) === 0;
}

// ---------------------------------------------------------------------------
// Badges and goals
// ---------------------------------------------------------------------------

export type BadgeId =
  | "first-star"
  | "star-collector"
  | "super-star"
  | "duck-hero"
  | "color-wizard"
  | "shape-master"
  | "forest-champion"
  | "forest-gems"
  | "forest-flowers"
  | "forest-tunes"
  | "snow-star"
  | "chick-finder"
  | "counting-star"
  | "size-sorter"
  | "snow-champion"
  | "snow-gems"
  | "snow-lanterns"
  | "snow-tunes"
  | "beach-star"
  | "turtle-friend"
  | "pattern-pro"
  | "adding-ace"
  | "beach-champion"
  | "beach-gems"
  | "beach-castles"
  | "beach-tunes"
  | "meadow-star"
  | "hoglet-helper"
  | "letter-whiz"
  | "number-detective"
  | "meadow-champion"
  | "meadow-gems"
  | "meadow-pumpkins"
  | "meadow-tunes"
  | "valley-star"
  | "dino-sitter"
  | "egg-expert"
  | "shadow-spotter"
  | "take-away-ace"
  | "color-mixer"
  | "gem-hunter"
  | "valley-champion"
  | "valley-fossils"
  | "valley-tunes"
  | "savanna-star"
  | "calf-carer"
  | "height-hero"
  | "five-finder"
  | "track-detective"
  | "shape-hunter"
  | "savanna-gems"
  | "savanna-champion"
  | "savanna-pools"
  | "savanna-tunes"
  | "jungle-star"
  | "pup-pal"
  | "opposite-ace"
  | "weather-watcher"
  | "growing-guide"
  | "time-teller"
  | "jungle-gems"
  | "jungle-champion"
  | "jungle-birdhouses"
  | "jungle-tunes"
  | "moon-star"
  | "mouse-minder"
  | "moon-watcher"
  | "way-finder"
  | "twenty-counter"
  | "letter-matcher"
  | "moon-gems"
  | "moon-champion"
  | "moon-rockets"
  | "moon-tunes"
  | "reef-star"
  | "seahorse-sitter"
  | "float-finder"
  | "pair-counter"
  | "race-judge"
  | "more-spotter"
  | "reef-gems"
  | "reef-champion"
  | "reef-clams"
  | "reef-tunes"
  | "peaks-star"
  | "cub-keeper"
  | "sled-racer"
  | "sky-flyer"
  | "abc-climber"
  | "lamb-helper"
  | "peaks-gems"
  | "peaks-champion"
  | "peaks-kites"
  | "peaks-tunes"
  | "canyon-star"
  | "kit-finder"
  | "cup-racer"
  | "sum-driver"
  | "long-jumper"
  | "special-delivery"
  | "neat-parker"
  | "skittle-striker"
  | "canyon-gems"
  | "canyon-champion"
  | "canyon-flags"
  | "canyon-tunes"
  | "town-star"
  | "lodge-helper"
  | "digger-driver"
  | "crane-captain"
  | "bridge-builder"
  | "just-the-same"
  | "barrel-roller"
  | "pipe-fitter"
  | "town-gems"
  | "town-champion"
  | "town-doors"
  | "town-tunes"
  | "railway-star"
  | "fern-helper"
  | "engine-driver"
  | "train-builder"
  | "super-stopper"
  | "truck-matcher"
  | "clock-setter"
  | "route-planner"
  | "railway-gems"
  | "railway-champion"
  | "railway-bells"
  | "railway-tunes"
  | "harbour-star"
  | "burrow-helper"
  | "regatta-sailor"
  | "chart-captain"
  | "super-shopkeeper"
  | "fair-sharer"
  | "master-measurer"
  | "tally-champion"
  | "harbour-gems"
  | "harbour-champion"
  | "harbour-nets"
  | "harbour-tunes"
  | "garden-star"
  | "buglet-friend"
  | "pond-flyer"
  | "row-planter"
  | "double-dazzler"
  | "mirror-painter"
  | "cake-cutter"
  | "beat-keeper"
  | "garden-gems"
  | "garden-champion"
  | "garden-seedlings"
  | "garden-tunes"
  | "city-star"
  | "pocket-pal"
  | "canal-hopper"
  | "robot-guide"
  | "gear-master"
  | "lamp-lighter"
  | "beam-bouncer"
  | "rule-finder"
  | "city-gems"
  | "city-champion"
  | "city-robots"
  | "city-tunes"
  | "castle-star"
  | "dragonet-friend"
  | "pony-star"
  | "royal-reader"
  | "stone-speller"
  | "rhyme-maker"
  | "story-weaver"
  | "book-keeper"
  | "castle-gems"
  | "castle-champion"
  | "castle-windows"
  | "castle-tunes"
  | "funfair-star"
  | "batling-friend"
  | "marble-roller"
  | "coaster-builder"
  | "lantern-golfer"
  | "hoop-tosser"
  | "wheel-turner"
  | "stage-tiler"
  | "funfair-gems"
  | "funfair-champion"
  | "funfair-animals"
  | "funfair-tunes"
  | "airfield-star"
  | "glider-friend"
  | "ring-racer"
  | "sky-drawer"
  | "parcel-pilot"
  | "photo-flyer"
  | "tower-captain"
  | "level-loader"
  | "airfield-gems"
  | "airfield-champion"
  | "airfield-pinwheels"
  | "airfield-tunes"
  | "cloud-waker"
  | "parade-leader"
  | "everybodys-hero"
  | "wonder-family"
  | "follow-me"
  | "flower-painter";

export interface BadgeInfo {
  id: BadgeId;
  title: string;
  description: string;
  icon: string;
}

export const BADGES: Record<BadgeId, BadgeInfo> = {
  "first-star": { id: "first-star", title: "First Star", description: "You found your very first star!", icon: "⭐" },
  "star-collector": { id: "star-collector", title: "Star Collector", description: "Five stars found!", icon: "🌟" },
  "super-star": { id: "super-star", title: "Super Star", description: "Ten stars found!", icon: "💫" },
  "duck-hero": { id: "duck-hero", title: "Duckling Hero", description: "You brought the ducklings home!", icon: "🦆" },
  "color-wizard": { id: "color-wizard", title: "Color Wizard", description: "You sorted all the colors!", icon: "🎨" },
  "shape-master": { id: "shape-master", title: "Shape Master", description: "You fit every shape!", icon: "🔷" },
  "forest-champion": {
    id: "forest-champion",
    title: "Rainbow Forest Champion",
    description: "You finished everything in Rainbow Forest!",
    icon: "🌈",
  },
  "forest-gems": {
    id: "forest-gems",
    title: "Forest Gem Finder",
    description: "You found all five gems in Rainbow Forest!",
    icon: "💎",
  },
  "forest-flowers": {
    id: "forest-flowers",
    title: "Flower Helper",
    description: "You watered all the thirsty flowers!",
    icon: "🌷",
  },
  "forest-tunes": {
    id: "forest-tunes",
    title: "Forest Music Maker",
    description: "You copied all three music box tunes!",
    icon: "🎵",
  },
  "snow-star": { id: "snow-star", title: "Snow Star", description: "All ten snow stars found!", icon: "❄️" },
  "chick-finder": { id: "chick-finder", title: "Hide-and-Seek Hero", description: "You found all three chicks!", icon: "🐧" },
  "counting-star": { id: "counting-star", title: "Counting Star", description: "You counted every berry!", icon: "🔢" },
  "size-sorter": { id: "size-sorter", title: "Size Sorter", description: "You sorted small, medium and big!", icon: "🐟" },
  "snow-champion": {
    id: "snow-champion",
    title: "Snowflake Hills Champion",
    description: "You finished everything in Snowflake Hills!",
    icon: "⛄",
  },
  "snow-gems": {
    id: "snow-gems",
    title: "Snow Gem Finder",
    description: "You found all five gems in Snowflake Hills!",
    icon: "💎",
  },
  "snow-lanterns": {
    id: "snow-lanterns",
    title: "Lantern Lighter",
    description: "You lit every ice lantern!",
    icon: "🏮",
  },
  "snow-tunes": {
    id: "snow-tunes",
    title: "Snow Music Maker",
    description: "You copied all three music box tunes!",
    icon: "🎵",
  },
  "beach-star": { id: "beach-star", title: "Sea Star", description: "All ten beach stars found!", icon: "🌊" },
  "turtle-friend": {
    id: "turtle-friend",
    title: "Turtle Friend",
    description: "You brought the little turtles back!",
    icon: "🐢",
  },
  "pattern-pro": { id: "pattern-pro", title: "Pattern Pro", description: "You finished every row of shells!", icon: "🐚" },
  "adding-ace": { id: "adding-ace", title: "Adding Ace", description: "You added up all the coconuts!", icon: "🥥" },
  "beach-champion": {
    id: "beach-champion",
    title: "Seashell Bay Champion",
    description: "You finished everything in Seashell Bay!",
    icon: "🏖️",
  },
  "beach-gems": {
    id: "beach-gems",
    title: "Bay Gem Finder",
    description: "You found all five gems in Seashell Bay!",
    icon: "💎",
  },
  "beach-castles": {
    id: "beach-castles",
    title: "Castle Builder",
    description: "You built all six sandcastles!",
    icon: "🏰",
  },
  "beach-tunes": {
    id: "beach-tunes",
    title: "Bay Music Maker",
    description: "You copied all three music box tunes!",
    icon: "🎵",
  },
  "meadow-star": { id: "meadow-star", title: "Harvest Star", description: "All ten meadow stars found!", icon: "🍂" },
  "hoglet-helper": {
    id: "hoglet-helper",
    title: "Hedgehog Helper",
    description: "You brought the hoglets home!",
    icon: "🦔",
  },
  "letter-whiz": { id: "letter-whiz", title: "Letter Whiz", description: "You matched every first letter!", icon: "🔤" },
  "number-detective": {
    id: "number-detective",
    title: "Number Detective",
    description: "You found every missing number!",
    icon: "🎃",
  },
  "meadow-champion": {
    id: "meadow-champion",
    title: "Maple Meadow Champion",
    description: "You finished everything in Maple Meadow!",
    icon: "🍁",
  },
  "meadow-gems": {
    id: "meadow-gems",
    title: "Meadow Gem Finder",
    description: "You found all five gems in Maple Meadow!",
    icon: "💎",
  },
  "meadow-pumpkins": {
    id: "meadow-pumpkins",
    title: "Pumpkin Planter",
    description: "You planted every pumpkin seed!",
    icon: "🌱",
  },
  "meadow-tunes": {
    id: "meadow-tunes",
    title: "Meadow Music Maker",
    description: "You copied all three music box tunes!",
    icon: "🎵",
  },
  "valley-star": { id: "valley-star", title: "Dino Star", description: "All twenty valley stars found!", icon: "🦕" },
  "dino-sitter": {
    id: "dino-sitter",
    title: "Dino Sitter",
    description: "You brought the little dinosaurs home!",
    icon: "🦖",
  },
  "egg-expert": { id: "egg-expert", title: "Egg Expert", description: "You put every eggshell back together!", icon: "🥚" },
  "shadow-spotter": {
    id: "shadow-spotter",
    title: "Shadow Spotter",
    description: "You matched every dinosaur shadow!",
    icon: "🔦",
  },
  "take-away-ace": {
    id: "take-away-ace",
    title: "Take-Away Ace",
    description: "You counted what was left every time!",
    icon: "🍃",
  },
  "color-mixer": { id: "color-mixer", title: "Color Mixer", description: "You mixed every new color!", icon: "🖌️" },
  "gem-hunter": { id: "gem-hunter", title: "Gem Hunter", description: "You found all eight hidden gems!", icon: "💎" },
  "valley-champion": {
    id: "valley-champion",
    title: "Dino Valley Champion",
    description: "You finished everything in Dino Valley!",
    icon: "🌋",
  },
  "valley-fossils": {
    id: "valley-fossils",
    title: "Fossil Finder",
    description: "You dug up all six fossils!",
    icon: "🦴",
  },
  "valley-tunes": {
    id: "valley-tunes",
    title: "Valley Music Maker",
    description: "You copied all three music box tunes!",
    icon: "🎵",
  },
  "savanna-star": { id: "savanna-star", title: "Sunny Star", description: "All twenty savanna stars found!", icon: "☀️" },
  "calf-carer": {
    id: "calf-carer",
    title: "Calf Carer",
    description: "You brought the elephant calves home!",
    icon: "🐘",
  },
  "height-hero": {
    id: "height-hero",
    title: "Height Hero",
    description: "You found a tree just as tall as every giraffe!",
    icon: "🦒",
  },
  "five-finder": { id: "five-finder", title: "Five Finder", description: "You filled every melon tray to five!", icon: "🍉" },
  "track-detective": {
    id: "track-detective",
    title: "Track Detective",
    description: "You knew every animal by its footprints!",
    icon: "🐾",
  },
  "shape-hunter": {
    id: "shape-hunter",
    title: "Shape Hunter",
    description: "You found every 3D shape!",
    icon: "🎁",
  },
  "savanna-gems": {
    id: "savanna-gems",
    title: "Savanna Gem Finder",
    description: "You found all eight gems in Sunny Savanna!",
    icon: "💎",
  },
  "savanna-champion": {
    id: "savanna-champion",
    title: "Sunny Savanna Champion",
    description: "You finished everything in Sunny Savanna!",
    icon: "🌅",
  },
  "savanna-pools": {
    id: "savanna-pools",
    title: "Pool Filler",
    description: "You filled every drinking pool!",
    icon: "💧",
  },
  "savanna-tunes": {
    id: "savanna-tunes",
    title: "Savanna Music Maker",
    description: "You copied all three music box tunes!",
    icon: "🎵",
  },
  "jungle-star": { id: "jungle-star", title: "Jungle Star", description: "All twenty jungle stars found!", icon: "🌴" },
  "pup-pal": { id: "pup-pal", title: "Pup Pal", description: "You brought the capybara pups home!", icon: "🐾" },
  "opposite-ace": { id: "opposite-ace", title: "Opposite Ace", description: "You paired up every opposite!", icon: "🌗" },
  "weather-watcher": {
    id: "weather-watcher",
    title: "Weather Watcher",
    description: "You were ready for every kind of weather!",
    icon: "☂️",
  },
  "growing-guide": {
    id: "growing-guide",
    title: "Growing Guide",
    description: "You knew how seeds, frogs and butterflies grow!",
    icon: "🦋",
  },
  "time-teller": { id: "time-teller", title: "Time Teller", description: "You read every clock!", icon: "🕒" },
  "jungle-gems": {
    id: "jungle-gems",
    title: "Jungle Gem Finder",
    description: "You found all eight gems in Jungle Falls!",
    icon: "💎",
  },
  "jungle-champion": {
    id: "jungle-champion",
    title: "Jungle Falls Champion",
    description: "You finished everything in Jungle Falls!",
    icon: "🏞️",
  },
  "jungle-birdhouses": {
    id: "jungle-birdhouses",
    title: "Birdhouse Helper",
    description: "You hung up every fallen birdhouse!",
    icon: "🐦",
  },
  "jungle-tunes": {
    id: "jungle-tunes",
    title: "Jungle Music Maker",
    description: "You copied all three music box tunes!",
    icon: "🎵",
  },
  "moon-star": { id: "moon-star", title: "Moon Star", description: "All twenty moon stars found!", icon: "🌙" },
  "mouse-minder": {
    id: "mouse-minder",
    title: "Mouse Minder",
    description: "You brought the baby mice back to the picnic!",
    icon: "🐭",
  },
  "moon-watcher": {
    id: "moon-watcher",
    title: "Moon Watcher",
    description: "You know how the moon grows and shrinks!",
    icon: "🌓",
  },
  "way-finder": { id: "way-finder", title: "Way Finder", description: "You showed every buggy the way to its flag!", icon: "🧭" },
  "twenty-counter": {
    id: "twenty-counter",
    title: "Twenty Counter",
    description: "You counted on from ten, all the way to twenty!",
    icon: "✨",
  },
  "letter-matcher": {
    id: "letter-matcher",
    title: "Letter Matcher",
    description: "You matched every big letter with its small one!",
    icon: "🔡",
  },
  "moon-gems": {
    id: "moon-gems",
    title: "Moon Gem Finder",
    description: "You found all eight gems on Stardust Moon!",
    icon: "💎",
  },
  "moon-champion": {
    id: "moon-champion",
    title: "Stardust Moon Champion",
    description: "You finished everything on Stardust Moon!",
    icon: "🌕",
  },
  "moon-rockets": {
    id: "moon-rockets",
    title: "Rocket Launcher",
    description: "You launched every toy rocket!",
    icon: "🚀",
  },
  "moon-tunes": {
    id: "moon-tunes",
    title: "Moon Music Maker",
    description: "You copied all three music box tunes!",
    icon: "🎵",
  },
  "reef-star": { id: "reef-star", title: "Reef Star", description: "All twenty reef stars found!", icon: "🐠" },
  "seahorse-sitter": {
    id: "seahorse-sitter",
    title: "Seahorse Sitter",
    description: "You brought the baby seahorses back to the nursery!",
    icon: "🌊",
  },
  "float-finder": {
    id: "float-finder",
    title: "Float Finder",
    description: "You know what floats and what sinks!",
    icon: "⛵",
  },
  "pair-counter": {
    id: "pair-counter",
    title: "Pair Counter",
    description: "You counted in twos, all the way to ten!",
    icon: "✌️",
  },
  "race-judge": {
    id: "race-judge",
    title: "Race Judge",
    description: "You know who is first, second, third, fourth and fifth!",
    icon: "🏁",
  },
  "more-spotter": {
    id: "more-spotter",
    title: "More Spotter",
    description: "You can tell which heap has more!",
    icon: "⚖️",
  },
  "reef-gems": {
    id: "reef-gems",
    title: "Reef Gem Finder",
    description: "You found all eight gems on Sparkle Reef!",
    icon: "💎",
  },
  "reef-champion": {
    id: "reef-champion",
    title: "Sparkle Reef Champion",
    description: "You finished everything on Sparkle Reef!",
    icon: "🐬",
  },
  "reef-clams": {
    id: "reef-clams",
    title: "Clam Waker",
    description: "You woke every sleepy clam!",
    icon: "🐚",
  },
  "reef-tunes": {
    id: "reef-tunes",
    title: "Reef Music Maker",
    description: "You copied all three music box tunes!",
    icon: "🎵",
  },
  "peaks-star": { id: "peaks-star", title: "Peaks Star", description: "All twenty mountain stars found!", icon: "⛰️" },
  "cub-keeper": {
    id: "cub-keeper",
    title: "Cub Keeper",
    description: "You brought the red panda cubs home to the bamboo!",
    icon: "🎋",
  },
  "sled-racer": {
    id: "sled-racer",
    title: "Sled Racer",
    description: "You know your left from your right, even on a sled!",
    icon: "🛷",
  },
  "sky-flyer": {
    id: "sky-flyer",
    title: "Sky Flyer",
    description: "You know high and low, and over and under!",
    icon: "🦅",
  },
  "abc-climber": {
    id: "abc-climber",
    title: "ABC Climber",
    description: "You climbed the rock in ABC order!",
    icon: "🧗",
  },
  "lamb-helper": {
    id: "lamb-helper",
    title: "Lamb Helper",
    description: "You counted every lamb into its pen!",
    icon: "🐑",
  },
  "peaks-gems": {
    id: "peaks-gems",
    title: "Peaks Gem Finder",
    description: "You found all eight gems on Breezy Peaks!",
    icon: "💎",
  },
  "peaks-champion": {
    id: "peaks-champion",
    title: "Breezy Peaks Champion",
    description: "You finished everything on Breezy Peaks!",
    icon: "🏔️",
  },
  "peaks-kites": {
    id: "peaks-kites",
    title: "Kite Flyer",
    description: "You flew every kite up into the breeze!",
    icon: "🪁",
  },
  "peaks-tunes": {
    id: "peaks-tunes",
    title: "Peaks Music Maker",
    description: "You copied all three cowbell tunes!",
    icon: "🎵",
  },
  "canyon-star": { id: "canyon-star", title: "Canyon Star", description: "All twenty canyon stars found!", icon: "🌵" },
  "kit-finder": {
    id: "kit-finder",
    title: "Kit Finder",
    description: "You brought the fennec kits home to their den!",
    icon: "🦊",
  },
  "cup-racer": {
    id: "cup-racer",
    title: "Cup Racer",
    description: "You raced the Canyon Cup, lap after lap, to the chequered flag!",
    icon: "🏁",
  },
  "sum-driver": {
    id: "sum-driver",
    title: "Sum Driver",
    description: "You worked out every sum and drove through the right gate!",
    icon: "➕",
  },
  "long-jumper": {
    id: "long-jumper",
    title: "Long Jumper",
    description: "You can count in twos and in tens, all the way down the landing strip!",
    icon: "🦘",
  },
  "special-delivery": {
    id: "special-delivery",
    title: "Special Delivery",
    description: "You know north, south, east and west, and every turn between!",
    icon: "📦",
  },
  "neat-parker": {
    id: "neat-parker",
    title: "Neat Parker",
    description: "You know tens and ones, more and less, doubles and halves!",
    icon: "🅿️",
  },
  "skittle-striker": {
    id: "skittle-striker",
    title: "Skittle Striker",
    description: "You know the numbers that make ten, and the ones that make twenty!",
    icon: "🎳",
  },
  "canyon-gems": {
    id: "canyon-gems",
    title: "Canyon Gem Finder",
    description: "You found all eight gems in Turbo Canyon!",
    icon: "💎",
  },
  "canyon-champion": {
    id: "canyon-champion",
    title: "Turbo Canyon Champion",
    description: "You finished everything in Turbo Canyon!",
    icon: "🏜️",
  },
  "canyon-flags": {
    id: "canyon-flags",
    title: "Flag Raiser",
    description: "You raised every race flag round the track!",
    icon: "🚩",
  },
  "canyon-tunes": {
    id: "canyon-tunes",
    title: "Canyon Music Maker",
    description: "You copied all three barrel drum tunes!",
    icon: "🎵",
  },
  "town-star": { id: "town-star", title: "Town Star", description: "All twenty town stars found!", icon: "🧱" },
  "lodge-helper": {
    id: "lodge-helper",
    title: "Lodge Helper",
    description: "You brought the beaver kits home to the lodge!",
    icon: "🦫",
  },
  "digger-driver": {
    id: "digger-driver",
    title: "Digger Driver",
    description: "You counted every scoop, and counted on to ten!",
    icon: "🚜",
  },
  "crane-captain": {
    id: "crane-captain",
    title: "Crane Captain",
    description: "You built every tower just like the picture!",
    icon: "🏗️",
  },
  "bridge-builder": {
    id: "bridge-builder",
    title: "Bridge Builder",
    description: "You measured every ditch and found the plank that fits!",
    icon: "🌉",
  },
  "just-the-same": {
    id: "just-the-same",
    title: "Just the Same",
    description: "You made the scale level, just the same on both sides!",
    icon: "⚖️",
  },
  "barrel-roller": {
    id: "barrel-roller",
    title: "Barrel Roller",
    description: "You set the ramp just right and rolled into the cart!",
    icon: "🛢️",
  },
  "pipe-fitter": {
    id: "pipe-fitter",
    title: "Pipe Fitter",
    description: "You turned the pipes and joined the tap to the fountain!",
    icon: "🚰",
  },
  "town-gems": {
    id: "town-gems",
    title: "Town Gem Finder",
    description: "You found all eight gems in Builder's Town!",
    icon: "💎",
  },
  "town-champion": {
    id: "town-champion",
    title: "Builder's Town Champion",
    description: "You finished everything in Builder's Town!",
    icon: "🏘️",
  },
  "town-doors": {
    id: "town-doors",
    title: "Door Painter",
    description: "You painted every new door in town!",
    icon: "🎨",
  },
  "town-tunes": {
    id: "town-tunes",
    title: "Town Music Maker",
    description: "You copied all three singing pipe tunes!",
    icon: "🎵",
  },
  "railway-star": {
    id: "railway-star",
    title: "Railway Star",
    description: "All twenty railway stars found!",
    icon: "🚉",
  },
  "fern-helper": {
    id: "fern-helper",
    title: "Fern Helper",
    description: "You brought the fawns home to their ferns!",
    icon: "🦌",
  },
  "engine-driver": {
    id: "engine-driver",
    title: "Engine Driver",
    description: "You drove the loop, and braked for every bend!",
    icon: "🚂",
  },
  "train-builder": {
    id: "train-builder",
    title: "Train Builder",
    description: "You made a seat for everyone, with tens and ones!",
    icon: "🚃",
  },
  "super-stopper": {
    id: "super-stopper",
    title: "Super Stopper",
    description: "You stopped at every number on the line!",
    icon: "🛑",
  },
  "truck-matcher": {
    id: "truck-matcher",
    title: "Truck Matcher",
    description: "You found every pair that makes ten and twenty!",
    icon: "🔟",
  },
  "clock-setter": {
    id: "clock-setter",
    title: "Clock Setter",
    description: "You set the station clock for every train!",
    icon: "🕰️",
  },
  "route-planner": {
    id: "route-planner",
    title: "Route Planner",
    description: "You planned the way to every halt!",
    icon: "🗺️",
  },
  "railway-gems": {
    id: "railway-gems",
    title: "Railway Gem Finder",
    description: "You found all eight gems at Whistle Junction!",
    icon: "💎",
  },
  "railway-champion": {
    id: "railway-champion",
    title: "Whistle Junction Champion",
    description: "You finished everything at Whistle Junction!",
    icon: "🛤️",
  },
  "railway-bells": {
    id: "railway-bells",
    title: "Bell Polisher",
    description: "You polished every brass bell along the line!",
    icon: "🔔",
  },
  "railway-tunes": {
    id: "railway-tunes",
    title: "Railway Music Maker",
    description: "You copied all three singing sleeper tunes!",
    icon: "🎵",
  },
  "harbour-star": {
    id: "harbour-star",
    title: "Harbour Star",
    description: "All twenty harbour stars found!",
    icon: "⚓",
  },
  "burrow-helper": {
    id: "burrow-helper",
    title: "Burrow Helper",
    description: "You brought the pufflings home to the burrow!",
    icon: "🐧",
  },
  "regatta-sailor": {
    id: "regatta-sailor",
    title: "Regatta Sailor",
    description: "You sailed round every buoy in order!",
    icon: "⛵",
  },
  "chart-captain": {
    id: "chart-captain",
    title: "Chart Captain",
    description: "You found every square on the chart!",
    icon: "🗺️",
  },
  "super-shopkeeper": {
    id: "super-shopkeeper",
    title: "Super Shopkeeper",
    description: "You made every price and gave the right change!",
    icon: "🪙",
  },
  "fair-sharer": {
    id: "fair-sharer",
    title: "Fair Sharer",
    description: "You shared the crates so every boat had the same!",
    icon: "🤝",
  },
  "master-measurer": {
    id: "master-measurer",
    title: "Master Measurer",
    description: "You measured every boat from end to end!",
    icon: "📏",
  },
  "tally-champion": {
    id: "tally-champion",
    title: "Tally Champion",
    description: "You counted the catch in fives and read the chart!",
    icon: "📊",
  },
  "harbour-gems": {
    id: "harbour-gems",
    title: "Harbour Gem Finder",
    description: "You found all eight gems in Puffin Harbour!",
    icon: "💎",
  },
  "harbour-champion": {
    id: "harbour-champion",
    title: "Puffin Harbour Champion",
    description: "You finished everything in Puffin Harbour!",
    icon: "🏆",
  },
  "harbour-nets": {
    id: "harbour-nets",
    title: "Net Mender",
    description: "You mended every fishing net!",
    icon: "🎣",
  },
  "harbour-tunes": {
    id: "harbour-tunes",
    title: "Harbour Music Maker",
    description: "You copied all three singing float tunes!",
    icon: "🎵",
  },
  "garden-star": {
    id: "garden-star",
    title: "Garden Star",
    description: "All twenty garden stars found!",
    icon: "🌼",
  },
  "buglet-friend": {
    id: "buglet-friend",
    title: "Buglet Friend",
    description: "You brought the buglets home to their fluffy nest!",
    icon: "🐞",
  },
  "pond-flyer": {
    id: "pond-flyer",
    title: "Pond Flyer",
    description: "You flew every lap of the pond, up, down and round!",
    icon: "🪷",
  },
  "row-planter": {
    id: "row-planter",
    title: "Row Planter",
    description: "You planted equal rows and counted them in steps!",
    icon: "🌱",
  },
  "double-dazzler": {
    id: "double-dazzler",
    title: "Double Dazzler",
    description: "You made doubles and found halves in the dew!",
    icon: "💧",
  },
  "mirror-painter": {
    id: "mirror-painter",
    title: "Mirror Painter",
    description: "You painted wings to match, just like a mirror!",
    icon: "🦋",
  },
  "cake-cutter": {
    id: "cake-cutter",
    title: "Cake Cutter",
    description: "You cut halves and quarters that were just the same!",
    icon: "🍰",
  },
  "beat-keeper": {
    id: "beat-keeper",
    title: "Beat Keeper",
    description: "You kept the beat, and the rests, and made your own!",
    icon: "🥁",
  },
  "garden-gems": {
    id: "garden-gems",
    title: "Garden Gem Finder",
    description: "You found all eight gems in Dewdrop Garden!",
    icon: "💎",
  },
  "garden-champion": {
    id: "garden-champion",
    title: "Dewdrop Garden Champion",
    description: "You finished everything in Dewdrop Garden!",
    icon: "🌻",
  },
  "garden-seedlings": {
    id: "garden-seedlings",
    title: "Seedling Helper",
    description: "You propped up every drooping seedling!",
    icon: "🌿",
  },
  "garden-tunes": {
    id: "garden-tunes",
    title: "Garden Music Maker",
    description: "You copied all three toadstool tunes!",
    icon: "🎵",
  },
  "city-star": {
    id: "city-star",
    title: "City Star",
    description: "All twenty city stars found!",
    icon: "🔩",
  },
  "pocket-pal": {
    id: "pocket-pal",
    title: "Pocket Pal",
    description: "You brought the joeys home to their Copper Pot!",
    icon: "🐨",
  },
  "canal-hopper": {
    id: "canal-hopper",
    title: "Canal Hopper",
    description: "You raced round the city, and hopped over the canal!",
    icon: "🛸",
  },
  "robot-guide": {
    id: "robot-guide",
    title: "Robot Guide",
    description: "You laid orders in a row, and brought the robots home!",
    icon: "🤖",
  },
  "gear-master": {
    id: "gear-master",
    title: "Gear Master",
    description: "You joined the gears, and made them ring the bell!",
    icon: "⚙️",
  },
  "lamp-lighter": {
    id: "lamp-lighter",
    title: "Lamp Lighter",
    description: "You showed the spark a way there and back!",
    icon: "💡",
  },
  "beam-bouncer": {
    id: "beam-bouncer",
    title: "Beam Bouncer",
    description: "You bounced the light round corners to the flowers!",
    icon: "🔆",
  },
  "rule-finder": {
    id: "rule-finder",
    title: "Rule Finder",
    description: "You sorted by two rules at once, and found a secret one!",
    icon: "🗃️",
  },
  "city-gems": {
    id: "city-gems",
    title: "City Gem Finder",
    description: "You found all eight gems in Cogwheel City!",
    icon: "💎",
  },
  "city-champion": {
    id: "city-champion",
    title: "Cogwheel City Champion",
    description: "You finished everything in Cogwheel City!",
    icon: "🏙️",
  },
  "city-robots": {
    id: "city-robots",
    title: "Clockwork Helper",
    description: "You wound up every clockwork robot!",
    icon: "🔑",
  },
  "city-tunes": {
    id: "city-tunes",
    title: "City Music Maker",
    description: "You copied all three singing cog tunes!",
    icon: "🎵",
  },
  "castle-star": {
    id: "castle-star",
    title: "Castle Star",
    description: "All twenty castle stars found!",
    icon: "👑",
  },
  "dragonet-friend": {
    id: "dragonet-friend",
    title: "Dragonet Friend",
    description: "You brought the dragonets home to their warm nest!",
    icon: "🐲",
  },
  "pony-star": {
    id: "pony-star",
    title: "Pony Star",
    description: "You rode every lap of the Castle Gallop!",
    icon: "🐴",
  },
  "royal-reader": {
    id: "royal-reader",
    title: "Royal Reader",
    description: "You read every royal order, and did what it said!",
    icon: "📜",
  },
  "stone-speller": {
    id: "stone-speller",
    title: "Stone Speller",
    description: "You spelled your way across the moat!",
    icon: "🦢",
  },
  "rhyme-maker": {
    id: "rhyme-maker",
    title: "Rhyme Maker",
    description: "You hung up all the words that rhyme!",
    icon: "🦚",
  },
  "story-weaver": {
    id: "story-weaver",
    title: "Story Weaver",
    description: "You put every story in order!",
    icon: "🧵",
  },
  "book-keeper": {
    id: "book-keeper",
    title: "Book Keeper",
    description: "You put the books in the order of the alphabet!",
    icon: "📚",
  },
  "castle-gems": {
    id: "castle-gems",
    title: "Castle Gem Finder",
    description: "You found all eight gems in Storybook Castle!",
    icon: "💎",
  },
  "castle-champion": {
    id: "castle-champion",
    title: "Storybook Castle Champion",
    description: "You finished everything in Storybook Castle!",
    icon: "🏰",
  },
  "castle-windows": {
    id: "castle-windows",
    title: "Window Helper",
    description: "You opened every sleepy window!",
    icon: "🪟",
  },
  "castle-tunes": {
    id: "castle-tunes",
    title: "Castle Music Maker",
    description: "You copied all three singing cushion tunes!",
    icon: "🎵",
  },
  "funfair-star": {
    id: "funfair-star",
    title: "Fair Star",
    description: "All twenty stars of the fair found!",
    icon: "🎪",
  },
  "batling-friend": {
    id: "batling-friend",
    title: "Batling Friend",
    description: "You brought the batlings home to their sleeping rail!",
    icon: "🦇",
  },
  "marble-roller": {
    id: "marble-roller",
    title: "Marble Roller",
    description: "You rolled every race round the marble run!",
    icon: "🌀",
  },
  "coaster-builder": {
    id: "coaster-builder",
    title: "Coaster Builder",
    description: "You built coasters that go over every hill!",
    icon: "🎢",
  },
  "lantern-golfer": {
    id: "lantern-golfer",
    title: "Lantern Golfer",
    description: "You rolled the ball straight, off the wall and through the mill!",
    icon: "⛳",
  },
  "hoop-tosser": {
    id: "hoop-tosser",
    title: "Hoop Tosser",
    description: "You made every number with hoops, and more than one way!",
    icon: "⭕",
  },
  "wheel-turner": {
    id: "wheel-turner",
    title: "Wheel Turner",
    description: "You turned quarters, halves and whole turns!",
    icon: "🎡",
  },
  "stage-tiler": {
    id: "stage-tiler",
    title: "Stage Tiler",
    description: "You covered every floor and counted its squares!",
    icon: "🧩",
  },
  "funfair-gems": {
    id: "funfair-gems",
    title: "Fair Gem Finder",
    description: "You found all eight gems at Lantern Fair!",
    icon: "💎",
  },
  "funfair-champion": {
    id: "funfair-champion",
    title: "Lantern Fair Champion",
    description: "You finished everything at Lantern Fair!",
    icon: "🎠",
  },
  "funfair-animals": {
    id: "funfair-animals",
    title: "Animal Pumper",
    description: "You pumped up every soft animal!",
    icon: "🎈",
  },
  "funfair-tunes": {
    id: "funfair-tunes",
    title: "Fair Music Maker",
    description: "You copied all three lantern tunes!",
    icon: "🎵",
  },
  "airfield-star": {
    id: "airfield-star",
    title: "Airfield Star",
    description: "All twenty stars of the airfield found!",
    icon: "🛫",
  },
  "glider-friend": {
    id: "glider-friend",
    title: "Glider Friend",
    description: "You brought the gliders home to their nest in the pine!",
    icon: "🐿️",
  },
  "ring-racer": {
    id: "ring-racer",
    title: "Ring Racer",
    description: "You flew every race round the rings!",
    icon: "🛩️",
  },
  "sky-drawer": {
    id: "sky-drawer",
    title: "Sky Drawer",
    description: "You counted in jumps, and drew three pictures in the sky!",
    icon: "✏️",
  },
  "parcel-pilot": {
    id: "parcel-pilot",
    title: "Parcel Pilot",
    description: "You brought parcels all round the world!",
    icon: "🌍",
  },
  "photo-flyer": {
    id: "photo-flyer",
    title: "Photo Flyer",
    description: "You found every photo from high up in the air!",
    icon: "📷",
  },
  "tower-captain": {
    id: "tower-captain",
    title: "Tower Captain",
    description: "You called down the lowest, the highest and the ones between!",
    icon: "🗼",
  },
  "level-loader": {
    id: "level-loader",
    title: "Level Loader",
    description: "You loaded the big plane so that she stood level every time!",
    icon: "⚖️",
  },
  "airfield-gems": {
    id: "airfield-gems",
    title: "Airfield Gem Finder",
    description: "You found all eight gems at Skylark Airfield!",
    icon: "💎",
  },
  "airfield-champion": {
    id: "airfield-champion",
    title: "Skylark Airfield Champion",
    description: "You finished everything at Skylark Airfield!",
    icon: "✈️",
  },
  "airfield-pinwheels": {
    id: "airfield-pinwheels",
    title: "Pinwheel Spinner",
    description: "You sent every pinwheel spinning in the wind!",
    icon: "🌬️",
  },
  "airfield-tunes": {
    id: "airfield-tunes",
    title: "Airfield Music Maker",
    description: "You copied all three propeller tunes!",
    icon: "🎵",
  },
  "cloud-waker": {
    id: "cloud-waker",
    title: "Cloud Waker",
    description: "You woke up a sleepy cloud, and everybody hopped on!",
    icon: "☁️",
  },
  "parade-leader": {
    id: "parade-leader",
    title: "Parade Leader",
    description: "Nine clouds full of friends followed your plane!",
    icon: "🎏",
  },
  "everybodys-hero": {
    id: "everybodys-hero",
    title: "Everybody's Hero",
    description: "You brought all two hundred animals to the party!",
    icon: "🦸",
  },
  "wonder-family": {
    id: "wonder-family",
    title: "Wonder Island Family",
    description: "You are all together in the biggest photograph ever!",
    icon: "📸",
  },
  "follow-me": {
    id: "follow-me",
    title: "Follow Me!",
    description: "Everybody ran after you, all over Friendship Field!",
    icon: "🐾",
  },
  "flower-painter": {
    id: "flower-painter",
    title: "Flower Painter",
    description: "You all ran a green field into a picture of flowers!",
    icon: "🌼",
  },
};

/** Every badge, in the order they are usually earned. */
export const BADGE_ORDER = Object.keys(BADGES) as BadgeId[];

/** Badges in the order they are usually earned. */
export function earnedBadges(progress: Progress): BadgeId[] {
  const badges: BadgeId[] = [];
  const stars = totalStars(progress);
  if (stars >= 1) badges.push("first-star");
  if (stars >= 5) badges.push("star-collector");
  if (stars >= 10) badges.push("super-star");
  if (progress.forest.mission === "complete") badges.push("duck-hero");
  if (isPuzzleComplete(progress, "colors")) badges.push("color-wizard");
  if (isPuzzleComplete(progress, "shapes")) badges.push("shape-master");
  if (isWorldComplete(progress, "forest")) badges.push("forest-champion");
  if (allTreasuresFound(progress, "forest")) badges.push("forest-gems");
  if (allJobsDone(progress, "forest")) badges.push("forest-flowers");
  if (allTunesCopied(progress, "forest")) badges.push("forest-tunes");
  if (progress.snow.stars.length >= getWorld("snow").stars.length) badges.push("snow-star");
  if (progress.snow.mission === "complete") badges.push("chick-finder");
  if (isPuzzleComplete(progress, "counting")) badges.push("counting-star");
  if (isPuzzleComplete(progress, "sizes")) badges.push("size-sorter");
  if (isWorldComplete(progress, "snow")) badges.push("snow-champion");
  if (allTreasuresFound(progress, "snow")) badges.push("snow-gems");
  if (allJobsDone(progress, "snow")) badges.push("snow-lanterns");
  if (allTunesCopied(progress, "snow")) badges.push("snow-tunes");
  if (progress.beach.stars.length >= getWorld("beach").stars.length) badges.push("beach-star");
  if (progress.beach.mission === "complete") badges.push("turtle-friend");
  if (isPuzzleComplete(progress, "patterns")) badges.push("pattern-pro");
  if (isPuzzleComplete(progress, "adding")) badges.push("adding-ace");
  if (isWorldComplete(progress, "beach")) badges.push("beach-champion");
  if (allTreasuresFound(progress, "beach")) badges.push("beach-gems");
  if (allJobsDone(progress, "beach")) badges.push("beach-castles");
  if (allTunesCopied(progress, "beach")) badges.push("beach-tunes");
  if (progress.meadow.stars.length >= getWorld("meadow").stars.length) badges.push("meadow-star");
  if (progress.meadow.mission === "complete") badges.push("hoglet-helper");
  if (isPuzzleComplete(progress, "letters")) badges.push("letter-whiz");
  if (isPuzzleComplete(progress, "sequence")) badges.push("number-detective");
  if (isWorldComplete(progress, "meadow")) badges.push("meadow-champion");
  if (allTreasuresFound(progress, "meadow")) badges.push("meadow-gems");
  if (allJobsDone(progress, "meadow")) badges.push("meadow-pumpkins");
  if (allTunesCopied(progress, "meadow")) badges.push("meadow-tunes");
  if (progress.valley.stars.length >= getWorld("valley").stars.length) badges.push("valley-star");
  if (progress.valley.mission === "complete") badges.push("dino-sitter");
  if (isPuzzleComplete(progress, "halves")) badges.push("egg-expert");
  if (isPuzzleComplete(progress, "shadows")) badges.push("shadow-spotter");
  if (isPuzzleComplete(progress, "subtracting")) badges.push("take-away-ace");
  if (isPuzzleComplete(progress, "mixing")) badges.push("color-mixer");
  if (allTreasuresFound(progress, "valley")) badges.push("gem-hunter");
  if (isWorldComplete(progress, "valley")) badges.push("valley-champion");
  if (allJobsDone(progress, "valley")) badges.push("valley-fossils");
  if (allTunesCopied(progress, "valley")) badges.push("valley-tunes");
  if (progress.savanna.stars.length >= getWorld("savanna").stars.length) badges.push("savanna-star");
  if (progress.savanna.mission === "complete") badges.push("calf-carer");
  if (isPuzzleComplete(progress, "heights")) badges.push("height-hero");
  if (isPuzzleComplete(progress, "fives")) badges.push("five-finder");
  if (isPuzzleComplete(progress, "tracks")) badges.push("track-detective");
  if (isPuzzleComplete(progress, "solids")) badges.push("shape-hunter");
  if (allTreasuresFound(progress, "savanna")) badges.push("savanna-gems");
  if (isWorldComplete(progress, "savanna")) badges.push("savanna-champion");
  if (allJobsDone(progress, "savanna")) badges.push("savanna-pools");
  if (allTunesCopied(progress, "savanna")) badges.push("savanna-tunes");
  if (progress.jungle.stars.length >= getWorld("jungle").stars.length) badges.push("jungle-star");
  if (progress.jungle.mission === "complete") badges.push("pup-pal");
  if (isPuzzleComplete(progress, "opposites")) badges.push("opposite-ace");
  if (isPuzzleComplete(progress, "weather")) badges.push("weather-watcher");
  if (isPuzzleComplete(progress, "growing")) badges.push("growing-guide");
  if (isPuzzleComplete(progress, "clocks")) badges.push("time-teller");
  if (allTreasuresFound(progress, "jungle")) badges.push("jungle-gems");
  if (isWorldComplete(progress, "jungle")) badges.push("jungle-champion");
  if (allJobsDone(progress, "jungle")) badges.push("jungle-birdhouses");
  if (allTunesCopied(progress, "jungle")) badges.push("jungle-tunes");
  if (progress.moon.stars.length >= getWorld("moon").stars.length) badges.push("moon-star");
  if (progress.moon.mission === "complete") badges.push("mouse-minder");
  if (isPuzzleComplete(progress, "phases")) badges.push("moon-watcher");
  if (isPuzzleComplete(progress, "arrows")) badges.push("way-finder");
  if (isPuzzleComplete(progress, "teens")) badges.push("twenty-counter");
  if (isPuzzleComplete(progress, "lowercase")) badges.push("letter-matcher");
  if (allTreasuresFound(progress, "moon")) badges.push("moon-gems");
  if (isWorldComplete(progress, "moon")) badges.push("moon-champion");
  if (allJobsDone(progress, "moon")) badges.push("moon-rockets");
  if (allTunesCopied(progress, "moon")) badges.push("moon-tunes");
  if (progress.reef.stars.length >= getWorld("reef").stars.length) badges.push("reef-star");
  if (progress.reef.mission === "complete") badges.push("seahorse-sitter");
  if (isPuzzleComplete(progress, "floating")) badges.push("float-finder");
  if (isPuzzleComplete(progress, "twos")) badges.push("pair-counter");
  if (isPuzzleComplete(progress, "ordinals")) badges.push("race-judge");
  if (isPuzzleComplete(progress, "comparing")) badges.push("more-spotter");
  if (allTreasuresFound(progress, "reef")) badges.push("reef-gems");
  if (isWorldComplete(progress, "reef")) badges.push("reef-champion");
  if (allJobsDone(progress, "reef")) badges.push("reef-clams");
  if (allTunesCopied(progress, "reef")) badges.push("reef-tunes");
  if (progress.peaks.stars.length >= getWorld("peaks").stars.length) badges.push("peaks-star");
  if (progress.peaks.mission === "complete") badges.push("cub-keeper");
  if (isPuzzleComplete(progress, "racing")) badges.push("sled-racer");
  if (isPuzzleComplete(progress, "flying")) badges.push("sky-flyer");
  if (isPuzzleComplete(progress, "climbing")) badges.push("abc-climber");
  if (isPuzzleComplete(progress, "herding")) badges.push("lamb-helper");
  if (allTreasuresFound(progress, "peaks")) badges.push("peaks-gems");
  if (isWorldComplete(progress, "peaks")) badges.push("peaks-champion");
  if (allJobsDone(progress, "peaks")) badges.push("peaks-kites");
  if (allTunesCopied(progress, "peaks")) badges.push("peaks-tunes");
  if (progress.canyon.stars.length >= getWorld("canyon").stars.length) badges.push("canyon-star");
  if (progress.canyon.mission === "complete") badges.push("kit-finder");
  if (isPuzzleComplete(progress, "laps")) badges.push("cup-racer");
  if (isPuzzleComplete(progress, "gates")) badges.push("sum-driver");
  if (isPuzzleComplete(progress, "jumps")) badges.push("long-jumper");
  if (isPuzzleComplete(progress, "parcels")) badges.push("special-delivery");
  if (isPuzzleComplete(progress, "parking")) badges.push("neat-parker");
  if (isPuzzleComplete(progress, "skittles")) badges.push("skittle-striker");
  if (allTreasuresFound(progress, "canyon")) badges.push("canyon-gems");
  if (isWorldComplete(progress, "canyon")) badges.push("canyon-champion");
  if (allJobsDone(progress, "canyon")) badges.push("canyon-flags");
  if (allTunesCopied(progress, "canyon")) badges.push("canyon-tunes");
  if (progress.town.stars.length >= getWorld("town").stars.length) badges.push("town-star");
  if (progress.town.mission === "complete") badges.push("lodge-helper");
  if (isPuzzleComplete(progress, "digging")) badges.push("digger-driver");
  if (isPuzzleComplete(progress, "stacking")) badges.push("crane-captain");
  if (isPuzzleComplete(progress, "bridging")) badges.push("bridge-builder");
  if (isPuzzleComplete(progress, "weighing")) badges.push("just-the-same");
  if (isPuzzleComplete(progress, "rolling")) badges.push("barrel-roller");
  if (isPuzzleComplete(progress, "piping")) badges.push("pipe-fitter");
  if (allTreasuresFound(progress, "town")) badges.push("town-gems");
  if (isWorldComplete(progress, "town")) badges.push("town-champion");
  if (allJobsDone(progress, "town")) badges.push("town-doors");
  if (allTunesCopied(progress, "town")) badges.push("town-tunes");
  if (progress.railway.stars.length >= getWorld("railway").stars.length) badges.push("railway-star");
  if (progress.railway.mission === "complete") badges.push("fern-helper");
  if (isPuzzleComplete(progress, "steaming")) badges.push("engine-driver");
  if (isPuzzleComplete(progress, "coupling")) badges.push("train-builder");
  if (isPuzzleComplete(progress, "stopping")) badges.push("super-stopper");
  if (isPuzzleComplete(progress, "shunting")) badges.push("truck-matcher");
  if (isPuzzleComplete(progress, "chiming")) badges.push("clock-setter");
  if (isPuzzleComplete(progress, "routing")) badges.push("route-planner");
  if (allTreasuresFound(progress, "railway")) badges.push("railway-gems");
  if (isWorldComplete(progress, "railway")) badges.push("railway-champion");
  if (allJobsDone(progress, "railway")) badges.push("railway-bells");
  if (allTunesCopied(progress, "railway")) badges.push("railway-tunes");
  if (progress.harbour.stars.length >= getWorld("harbour").stars.length) badges.push("harbour-star");
  if (progress.harbour.mission === "complete") badges.push("burrow-helper");
  if (isPuzzleComplete(progress, "sailing")) badges.push("regatta-sailor");
  if (isPuzzleComplete(progress, "charting")) badges.push("chart-captain");
  if (isPuzzleComplete(progress, "paying")) badges.push("super-shopkeeper");
  if (isPuzzleComplete(progress, "sharing")) badges.push("fair-sharer");
  if (isPuzzleComplete(progress, "mooring")) badges.push("master-measurer");
  if (isPuzzleComplete(progress, "tallying")) badges.push("tally-champion");
  if (allTreasuresFound(progress, "harbour")) badges.push("harbour-gems");
  if (isWorldComplete(progress, "harbour")) badges.push("harbour-champion");
  if (allJobsDone(progress, "harbour")) badges.push("harbour-nets");
  if (allTunesCopied(progress, "harbour")) badges.push("harbour-tunes");
  if (progress.garden.stars.length >= getWorld("garden").stars.length) badges.push("garden-star");
  if (progress.garden.mission === "complete") badges.push("buglet-friend");
  if (isPuzzleComplete(progress, "skimming")) badges.push("pond-flyer");
  if (isPuzzleComplete(progress, "planting")) badges.push("row-planter");
  if (isPuzzleComplete(progress, "doubling")) badges.push("double-dazzler");
  if (isPuzzleComplete(progress, "mirroring")) badges.push("mirror-painter");
  if (isPuzzleComplete(progress, "slicing")) badges.push("cake-cutter");
  if (isPuzzleComplete(progress, "drumming")) badges.push("beat-keeper");
  if (allTreasuresFound(progress, "garden")) badges.push("garden-gems");
  if (isWorldComplete(progress, "garden")) badges.push("garden-champion");
  if (allJobsDone(progress, "garden")) badges.push("garden-seedlings");
  if (allTunesCopied(progress, "garden")) badges.push("garden-tunes");
  if (progress.city.stars.length >= getWorld("city").stars.length) badges.push("city-star");
  if (progress.city.mission === "complete") badges.push("pocket-pal");
  if (isPuzzleComplete(progress, "hovering")) badges.push("canal-hopper");
  if (isPuzzleComplete(progress, "coding")) badges.push("robot-guide");
  if (isPuzzleComplete(progress, "gearing")) badges.push("gear-master");
  if (isPuzzleComplete(progress, "wiring")) badges.push("lamp-lighter");
  if (isPuzzleComplete(progress, "beaming")) badges.push("beam-bouncer");
  if (isPuzzleComplete(progress, "sifting")) badges.push("rule-finder");
  if (allTreasuresFound(progress, "city")) badges.push("city-gems");
  if (isWorldComplete(progress, "city")) badges.push("city-champion");
  if (allJobsDone(progress, "city")) badges.push("city-robots");
  if (allTunesCopied(progress, "city")) badges.push("city-tunes");
  if (progress.castle.stars.length >= getWorld("castle").stars.length) badges.push("castle-star");
  if (progress.castle.mission === "complete") badges.push("dragonet-friend");
  if (isPuzzleComplete(progress, "galloping")) badges.push("pony-star");
  if (isPuzzleComplete(progress, "reading")) badges.push("royal-reader");
  if (isPuzzleComplete(progress, "spelling")) badges.push("stone-speller");
  if (isPuzzleComplete(progress, "rhyming")) badges.push("rhyme-maker");
  if (isPuzzleComplete(progress, "telling")) badges.push("story-weaver");
  if (isPuzzleComplete(progress, "shelving")) badges.push("book-keeper");
  if (allTreasuresFound(progress, "castle")) badges.push("castle-gems");
  if (isWorldComplete(progress, "castle")) badges.push("castle-champion");
  if (allJobsDone(progress, "castle")) badges.push("castle-windows");
  if (allTunesCopied(progress, "castle")) badges.push("castle-tunes");
  if (progress.funfair.stars.length >= getWorld("funfair").stars.length) badges.push("funfair-star");
  if (progress.funfair.mission === "complete") badges.push("batling-friend");
  if (isPuzzleComplete(progress, "marbling")) badges.push("marble-roller");
  if (isPuzzleComplete(progress, "coasting")) badges.push("coaster-builder");
  if (isPuzzleComplete(progress, "putting")) badges.push("lantern-golfer");
  if (isPuzzleComplete(progress, "tossing")) badges.push("hoop-tosser");
  if (isPuzzleComplete(progress, "wheeling")) badges.push("wheel-turner");
  if (isPuzzleComplete(progress, "tiling")) badges.push("stage-tiler");
  if (allTreasuresFound(progress, "funfair")) badges.push("funfair-gems");
  if (isWorldComplete(progress, "funfair")) badges.push("funfair-champion");
  if (allJobsDone(progress, "funfair")) badges.push("funfair-animals");
  if (allTunesCopied(progress, "funfair")) badges.push("funfair-tunes");
  if (progress.airfield.stars.length >= getWorld("airfield").stars.length) badges.push("airfield-star");
  if (progress.airfield.mission === "complete") badges.push("glider-friend");
  if (isPuzzleComplete(progress, "zooming")) badges.push("ring-racer");
  if (isPuzzleComplete(progress, "drawing")) badges.push("sky-drawer");
  if (isPuzzleComplete(progress, "posting")) badges.push("parcel-pilot");
  if (isPuzzleComplete(progress, "spotting")) badges.push("photo-flyer");
  if (isPuzzleComplete(progress, "landing")) badges.push("tower-captain");
  if (isPuzzleComplete(progress, "balancing")) badges.push("level-loader");
  if (allTreasuresFound(progress, "airfield")) badges.push("airfield-gems");
  if (isWorldComplete(progress, "airfield")) badges.push("airfield-champion");
  if (allJobsDone(progress, "airfield")) badges.push("airfield-pinwheels");
  if (allTunesCopied(progress, "airfield")) badges.push("airfield-tunes");
  if (progress.chapter.home.length >= 1) badges.push("cloud-waker");
  if (progress.chapter.home.length >= GUEST_WORLDS.length / 2) badges.push("parade-leader");
  if (isEverybodyHome(progress)) badges.push("everybodys-hero");
  if (isChapterComplete(progress)) badges.push("wonder-family");
  if (progress.chapter.field.followed) badges.push("follow-me");
  if (progress.chapter.field.pictures > 0) badges.push("flower-painter");
  return badges;
}

export type GoalId = "stars" | "rescue" | "hunt" | "job" | "tunes" | PuzzleId;

export interface Goal {
  id: GoalId;
  label: string;
  icon: string;
  current: number;
  total: number;
  done: boolean;
}

/** What several little ones of a kind are called: "2 of 3 ducklings found". */
export const LITTLE_ONES: Record<LittleKind, string> = {
  duckling: "ducklings",
  chick: "penguin chicks",
  hatchling: "baby turtles",
  hoglet: "hoglets",
  trike: "baby dinos",
  calf: "elephant calves",
  pup: "capybara pups",
  mouseling: "baby mice",
  seafoal: "baby seahorses",
  cub: "red panda cubs",
  kit: "fennec kits",
  beaverkit: "beaver kits",
  fawn: "fawns",
  puffling: "pufflings",
  buglet: "buglets",
  joey: "joeys",
  dragonet: "dragonets",
  batling: "batlings",
  glider: "sugar gliders",
};

/** What the treasures of a hunt are called. */
export const TREASURES: Record<TreasureKind, string> = {
  gem: "hidden gems",
};

const MISSION_GOALS: Record<LittleKind, { label: string; icon: string }> = {
  duckling: { label: "Bring the ducklings home", icon: "🦆" },
  chick: { label: "Find the hiding chicks", icon: "🐧" },
  hatchling: { label: "Bring the turtles back", icon: "🐢" },
  hoglet: { label: "Bring the hoglets home", icon: "🦔" },
  trike: { label: "Bring the baby dinos home", icon: "🦖" },
  calf: { label: "Bring the calves home", icon: "🐘" },
  pup: { label: "Bring the pups home", icon: "🐾" },
  mouseling: { label: "Bring the baby mice back", icon: "🐭" },
  seafoal: { label: "Bring the seahorses home", icon: "🌊" },
  cub: { label: "Bring the cubs home", icon: "🎋" },
  kit: { label: "Bring the kits home", icon: "🦊" },
  beaverkit: { label: "Bring the beaver kits home", icon: "🦫" },
  fawn: { label: "Bring the fawns home", icon: "🦌" },
  puffling: { label: "Bring the pufflings home", icon: "🐧" },
  buglet: { label: "Bring the buglets home", icon: "🐞" },
  joey: { label: "Bring the joeys home", icon: "🐨" },
  dragonet: { label: "Bring the dragonets home", icon: "🐲" },
  batling: { label: "Bring the batlings home", icon: "🦇" },
  glider: { label: "Bring the gliders home", icon: "🐿️" },
};

const PUZZLE_GOALS: Record<PuzzleId, { label: string; icon: string }> = {
  colors: { label: "Sort Olive's berries", icon: "🎨" },
  shapes: { label: "Solve Bruno's shapes", icon: "🔷" },
  counting: { label: "Count Finn's berries", icon: "🔢" },
  sizes: { label: "Sort Wally's fish", icon: "🐟" },
  patterns: { label: "Finish Coral's patterns", icon: "🐚" },
  adding: { label: "Add Mango's coconuts", icon: "🥥" },
  letters: { label: "Match Sadie's letters", icon: "🔤" },
  sequence: { label: "Find Rosie's numbers", icon: "🎃" },
  halves: { label: "Match Stella's eggshells", icon: "🥚" },
  shadows: { label: "Match Rory's shadows", icon: "🔦" },
  subtracting: { label: "Count Benny's leaves", icon: "🍃" },
  mixing: { label: "Mix Annie's colors", icon: "🖌️" },
  heights: { label: "Match Gigi's giraffes", icon: "🦒" },
  fives: { label: "Fill Hugo's melon trays", icon: "🍉" },
  tracks: { label: "Match Zara's tracks", icon: "🐾" },
  solids: { label: "Find Mika's shapes", icon: "🎁" },
  opposites: { label: "Pair Cleo's opposites", icon: "🌗" },
  weather: { label: "Pack for Toby's weather", icon: "☂️" },
  growing: { label: "Help Fern's things grow", icon: "🦋" },
  clocks: { label: "Read Sasha's clocks", icon: "🕒" },
  phases: { label: "Find Luna's moons", icon: "🌓" },
  arrows: { label: "Follow Cosmo's arrows", icon: "🧭" },
  teens: { label: "Count Nova's stars", icon: "✨" },
  lowercase: { label: "Match Dusty's letters", icon: "🔡" },
  floating: { label: "Try Otis's float test", icon: "⛵" },
  twos: { label: "Count Opal's pearls", icon: "✌️" },
  ordinals: { label: "Judge Della's fish race", icon: "🏁" },
  comparing: { label: "Compare Polly's trays", icon: "⚖️" },
  racing: { label: "Race with Yuki", icon: "🛷" },
  flying: { label: "Fly with Skye", icon: "🦅" },
  climbing: { label: "Climb Gus's rock", icon: "🧗" },
  herding: { label: "Pen Lola's lambs", icon: "🐑" },
  laps: { label: "Race Zola round the track", icon: "🏁" },
  gates: { label: "Drive Ozzie's sum gates", icon: "➕" },
  jumps: { label: "Jump off Roxy's ramp", icon: "🦘" },
  parcels: { label: "Post Humphrey's parcels", icon: "📦" },
  parking: { label: "Park in Daisy's bays", icon: "🅿️" },
  skittles: { label: "Bowl Arlo's skittles", icon: "🎳" },
  digging: { label: "Fill Digby's trucks", icon: "🚜" },
  stacking: { label: "Build Nell's towers", icon: "🏗️" },
  bridging: { label: "Bridge Hazel's ditches", icon: "🌉" },
  weighing: { label: "Balance Mabel's scale", icon: "⚖️" },
  rolling: { label: "Roll Sprout's barrels", icon: "🛢️" },
  piping: { label: "Join Wilf's pipes", icon: "🚰" },
  steaming: { label: "Race Freddie's cousins", icon: "🚂" },
  coupling: { label: "Fill Maggie's train", icon: "🚃" },
  stopping: { label: "Stop at Clyde's numbers", icon: "🛑" },
  shunting: { label: "Match Pippa's trucks", icon: "🔟" },
  chiming: { label: "Set Gilbert's clock", icon: "🕰️" },
  routing: { label: "Plan Angus's routes", icon: "🗺️" },
  sailing: { label: "Sail Gulliver's regatta", icon: "⛵" },
  charting: { label: "Find Sylvie's squares", icon: "🧭" },
  paying: { label: "Pay at Lottie's shop", icon: "🪙" },
  sharing: { label: "Share Winnie's crates", icon: "📦" },
  mooring: { label: "Measure Hector's boats", icon: "📏" },
  tallying: { label: "Tally Flora's catch", icon: "📊" },
  skimming: { label: "Fly Darcy's pond laps", icon: "🪷" },
  planting: { label: "Plant Anton's rows", icon: "🌱" },
  doubling: { label: "Double Ember's dew", icon: "💧" },
  mirroring: { label: "Match Bert's wings", icon: "🦋" },
  slicing: { label: "Share Barnaby's cake", icon: "🍰" },
  drumming: { label: "Drum with Griff", icon: "🥁" },
  hovering: { label: "Race in Jett's Cup", icon: "🛸" },
  coding: { label: "Guide Ada's robots", icon: "🤖" },
  gearing: { label: "Join Gordon's gears", icon: "⚙️" },
  wiring: { label: "Light Greta's lamps", icon: "💡" },
  beaming: { label: "Wake Iris's flowers", icon: "🔆" },
  sifting: { label: "Sort with Pascal", icon: "🗃️" },
  galloping: { label: "Ride Leo's gallop", icon: "🐴" },
  reading: { label: "Read Tabitha's orders", icon: "📜" },
  spelling: { label: "Spell Cordelia's words", icon: "🦢" },
  rhyming: { label: "Hang Percy's rhymes", icon: "🦚" },
  telling: { label: "Weave Walter's stories", icon: "🧵" },
  shelving: { label: "Tidy Pandora's shelf", icon: "📚" },
  marbling: { label: "Race on Paco's run", icon: "🌀" },
  coasting: { label: "Build Posy's coaster", icon: "🎢" },
  putting: { label: "Play Kiri's golf", icon: "⛳" },
  tossing: { label: "Make Tulip's numbers", icon: "⭕" },
  wheeling: { label: "Turn Wallace's wheel", icon: "🎡" },
  tiling: { label: "Tile Nina's stage", icon: "🧩" },
  zooming: { label: "Fly Amelia's rings", icon: "🛩️" },
  drawing: { label: "Draw Marco's pictures", icon: "✏️" },
  posting: { label: "Fly Stefan's post", icon: "🌍" },
  spotting: { label: "Find Quinn's photos", icon: "📷" },
  landing: { label: "Call Yasmin's planes", icon: "🗼" },
  balancing: { label: "Load Rufus's plane", icon: "⚖️" },
};

const HUNT_GOALS: Record<TreasureKind, { label: string; icon: string }> = {
  gem: { label: "Find the hidden gems", icon: "💎" },
};

const JOB_GOALS: Record<JobKind, { label: string; icon: string }> = {
  water: { label: "Water the thirsty flowers", icon: "🌷" },
  light: { label: "Light the ice lanterns", icon: "🏮" },
  build: { label: "Build the sandcastles", icon: "🏰" },
  plant: { label: "Plant the pumpkin seeds", icon: "🌱" },
  dig: { label: "Dig up the fossils", icon: "🦴" },
  fill: { label: "Fill the drinking pools", icon: "💧" },
  hang: { label: "Hang up the birdhouses", icon: "🐦" },
  launch: { label: "Launch the toy rockets", icon: "🚀" },
  wake: { label: "Wake the sleepy clams", icon: "🐚" },
  fly: { label: "Fly the kites", icon: "🪁" },
  raise: { label: "Raise the race flags", icon: "🚩" },
  paint: { label: "Paint the new doors", icon: "🎨" },
  polish: { label: "Polish the brass bells", icon: "🔔" },
  mend: { label: "Mend the fishing nets", icon: "🎣" },
  prop: { label: "Prop up the seedlings", icon: "🌿" },
  wind: { label: "Wind up the robots", icon: "🔑" },
  open: { label: "Open the windows", icon: "🪟" },
  pump: { label: "Pump up the soft animals", icon: "🎈" },
  spin: { label: "Spin the pinwheels", icon: "🌬️" },
};

/**
 * The things to do in a world, for the sticker book: seven in a small world
 * (its bonus gems, its helping job and its music box last), nine in each of
 * the six big ones (Dino Valley, Sunny Savanna, Jungle Falls, the Stardust
 * Moon, Sparkle Reef and Breezy Peaks), and eleven in Turbo Canyon and in
 * every world after it, which have six games each.
 */
export function goals(progress: Progress, world: WorldId): Goal[] {
  const def = getWorld(world);
  const page = progress[world];
  const hunt: Goal[] = def.hunt
    ? [
        {
          id: "hunt",
          ...HUNT_GOALS[def.hunt.kind],
          current: page.treasures.length,
          total: def.hunt.items.length,
          done: allTreasuresFound(progress, world),
        },
      ]
    : [];
  return [
    {
      id: "stars",
      label: "Find the stars",
      icon: "⭐",
      current: page.stars.length,
      total: def.stars.length,
      done: page.stars.length >= def.stars.length,
    },
    {
      id: "rescue",
      ...MISSION_GOALS[def.mission.kind],
      current: page.found.length,
      total: def.mission.littleOnes.length,
      done: page.mission === "complete",
    },
    ...def.puzzles.map((puzzle) => ({
      id: puzzle,
      ...PUZZLE_GOALS[puzzle],
      current: puzzleRounds(progress, puzzle),
      total: PUZZLE_ROUNDS,
      done: isPuzzleComplete(progress, puzzle),
    })),
    ...hunt,
    {
      id: "job",
      ...JOB_GOALS[def.job.kind],
      current: page.jobs.length,
      total: def.job.spots.length,
      done: allJobsDone(progress, world),
    },
    {
      id: "tunes",
      label: "Copy the music box tunes",
      icon: "🎵",
      current: page.tunes,
      total: TUNE_ROUNDS,
      done: allTunesCopied(progress, world),
    },
  ];
}

/** Something to do in the last chapter. */
export type ChapterGoal = Omit<Goal, "id"> & { id: "gather" | "photograph" | "picture" };

/** The things to do in the last chapter, for its own page in the sticker book. */
export function chapterGoals(progress: Progress): ChapterGoal[] {
  return [
    { id: "gather", label: "Fetch everybody to the party", icon: "☁️", current: homeSoFar(progress), total: TO_BRING_HOME, done: isEverybodyHome(progress) },
    { id: "photograph", label: "Take the big photograph", icon: "📷", current: progress.chapter.photo ? 1 : 0, total: 1, done: isChapterComplete(progress) },
    { id: "picture", label: "Open a flower picture", icon: "🌼", current: Math.min(1, progress.chapter.field.pictures), total: 1, done: progress.chapter.field.pictures > 0 },
  ];
}

// ---------------------------------------------------------------------------
// Rewards
// ---------------------------------------------------------------------------

export type RewardEvent =
  | { type: "xp"; amount: number }
  | { type: "level-up"; level: number; title: string }
  | { type: "badge"; badge: BadgeId }
  | { type: "world-open"; world: WorldId }
  | { type: "world-complete"; world: WorldId }
  /** Suki's gliders are home, and she knows what comes next. */
  | { type: "chapter-open" };

/** What the player earned between two progress snapshots, in celebration order. */
export function describeRewards(before: Progress, after: Progress): RewardEvent[] {
  if (before === after) return [];
  const events: RewardEvent[] = [];
  const xpBefore = computeXp(before);
  const xpAfter = computeXp(after);
  if (xpAfter > xpBefore) events.push({ type: "xp", amount: xpAfter - xpBefore });

  const levelBefore = levelForXp(xpBefore);
  const levelAfter = levelForXp(xpAfter);
  if (levelAfter.level > levelBefore.level) {
    events.push({ type: "level-up", level: levelAfter.level, title: levelAfter.title });
  }

  const had = new Set(earnedBadges(before));
  for (const badge of earnedBadges(after)) {
    if (!had.has(badge)) events.push({ type: "badge", badge });
  }

  for (const world of WORLD_IDS) {
    if (isWorldOpen(after, world) && !isWorldOpen(before, world)) events.push({ type: "world-open", world });
  }
  for (const world of WORLD_IDS) {
    if (isWorldComplete(after, world) && !isWorldComplete(before, world)) events.push({ type: "world-complete", world });
  }
  if (isChapterOpen(after) && !isChapterOpen(before)) events.push({ type: "chapter-open" });
  return events;
}

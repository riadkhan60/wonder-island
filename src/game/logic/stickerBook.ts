/**
 * The sticker book: which sticker is on which page, what each is still waiting
 * for, and which of them are new. When a sticker is earned is ruled in
 * `progression.ts`.
 */
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { BADGES, chapterGoals, goals, totalStars, type BadgeId, type ChapterGoal, type GoalId, type Progress } from "./progression";

/** Milo's own page, for what counts on all islands; one for each island; and one for the last chapter. */
export type BookPage = "milo" | WorldId | "rescue";

export const BOOK_PAGES: readonly BookPage[] = ["milo", ...WORLD_IDS, "rescue"];

/** Stars found anywhere, and how many of them each of these takes. */
const FOR_STARS = { "first-star": 1, "star-collector": 5, "super-star": 10 } as const satisfies Partial<Record<BadgeId, number>>;

/** What earns the stickers of an island. The one for the whole island is left out here, and comes last on its page. */
const FOR_GOALS: Readonly<Record<WorldId, Partial<Record<BadgeId, GoalId>>>> = {
  forest: {
    "duck-hero": "rescue", "color-wizard": "colors", "shape-master": "shapes", "forest-gems": "hunt", "forest-flowers": "job",
    "forest-tunes": "tunes",
  },
  snow: {
    "snow-star": "stars", "chick-finder": "rescue", "counting-star": "counting", "size-sorter": "sizes", "snow-gems": "hunt",
    "snow-lanterns": "job", "snow-tunes": "tunes",
  },
  beach: {
    "beach-star": "stars", "turtle-friend": "rescue", "pattern-pro": "patterns", "adding-ace": "adding", "beach-gems": "hunt",
    "beach-castles": "job", "beach-tunes": "tunes",
  },
  meadow: {
    "meadow-star": "stars", "hoglet-helper": "rescue", "letter-whiz": "letters", "number-detective": "sequence", "meadow-gems": "hunt",
    "meadow-pumpkins": "job", "meadow-tunes": "tunes",
  },
  valley: {
    "valley-star": "stars", "dino-sitter": "rescue", "egg-expert": "halves", "shadow-spotter": "shadows", "take-away-ace": "subtracting",
    "color-mixer": "mixing", "gem-hunter": "hunt", "valley-fossils": "job", "valley-tunes": "tunes",
  },
  savanna: {
    "savanna-star": "stars", "calf-carer": "rescue", "height-hero": "heights", "five-finder": "fives", "track-detective": "tracks",
    "shape-hunter": "solids", "savanna-gems": "hunt", "savanna-pools": "job", "savanna-tunes": "tunes",
  },
  jungle: {
    "jungle-star": "stars", "pup-pal": "rescue", "opposite-ace": "opposites", "weather-watcher": "weather", "growing-guide": "growing",
    "time-teller": "clocks", "jungle-gems": "hunt", "jungle-birdhouses": "job", "jungle-tunes": "tunes",
  },
  moon: {
    "moon-star": "stars", "mouse-minder": "rescue", "moon-watcher": "phases", "way-finder": "arrows", "twenty-counter": "teens",
    "letter-matcher": "lowercase", "moon-gems": "hunt", "moon-rockets": "job", "moon-tunes": "tunes",
  },
  reef: {
    "reef-star": "stars", "seahorse-sitter": "rescue", "float-finder": "floating", "pair-counter": "twos", "race-judge": "ordinals",
    "more-spotter": "comparing", "reef-gems": "hunt", "reef-clams": "job", "reef-tunes": "tunes",
  },
  peaks: {
    "peaks-star": "stars", "cub-keeper": "rescue", "sled-racer": "racing", "sky-flyer": "flying", "abc-climber": "climbing",
    "lamb-helper": "herding", "peaks-gems": "hunt", "peaks-kites": "job", "peaks-tunes": "tunes",
  },
  canyon: {
    "canyon-star": "stars", "kit-finder": "rescue", "cup-racer": "laps", "sum-driver": "gates", "long-jumper": "jumps",
    "special-delivery": "parcels", "neat-parker": "parking", "skittle-striker": "skittles", "canyon-gems": "hunt", "canyon-flags": "job",
    "canyon-tunes": "tunes",
  },
  town: {
    "town-star": "stars", "lodge-helper": "rescue", "digger-driver": "digging", "crane-captain": "stacking", "bridge-builder": "bridging",
    "just-the-same": "weighing", "barrel-roller": "rolling", "pipe-fitter": "piping", "town-gems": "hunt", "town-doors": "job",
    "town-tunes": "tunes",
  },
  railway: {
    "railway-star": "stars", "fern-helper": "rescue", "engine-driver": "steaming", "train-builder": "coupling", "super-stopper": "stopping",
    "truck-matcher": "shunting", "clock-setter": "chiming", "route-planner": "routing", "railway-gems": "hunt", "railway-bells": "job",
    "railway-tunes": "tunes",
  },
  harbour: {
    "harbour-star": "stars", "burrow-helper": "rescue", "regatta-sailor": "sailing", "chart-captain": "charting",
    "super-shopkeeper": "paying", "fair-sharer": "sharing", "master-measurer": "mooring", "tally-champion": "tallying",
    "harbour-gems": "hunt", "harbour-nets": "job", "harbour-tunes": "tunes",
  },
  garden: {
    "garden-star": "stars", "buglet-friend": "rescue", "pond-flyer": "skimming", "row-planter": "planting", "double-dazzler": "doubling",
    "mirror-painter": "mirroring", "cake-cutter": "slicing", "beat-keeper": "drumming", "garden-gems": "hunt", "garden-seedlings": "job",
    "garden-tunes": "tunes",
  },
  city: {
    "city-star": "stars", "pocket-pal": "rescue", "canal-hopper": "hovering", "robot-guide": "coding", "gear-master": "gearing",
    "lamp-lighter": "wiring", "beam-bouncer": "beaming", "rule-finder": "sifting", "city-gems": "hunt", "city-robots": "job",
    "city-tunes": "tunes",
  },
  castle: {
    "castle-star": "stars", "dragonet-friend": "rescue", "pony-star": "galloping", "royal-reader": "reading", "stone-speller": "spelling",
    "rhyme-maker": "rhyming", "story-weaver": "telling", "book-keeper": "shelving", "castle-gems": "hunt", "castle-windows": "job",
    "castle-tunes": "tunes",
  },
  funfair: {
    "funfair-star": "stars", "batling-friend": "rescue", "marble-roller": "marbling", "coaster-builder": "coasting",
    "lantern-golfer": "putting", "hoop-tosser": "tossing", "wheel-turner": "wheeling", "stage-tiler": "tiling", "funfair-gems": "hunt",
    "funfair-animals": "job", "funfair-tunes": "tunes",
  },
  airfield: {
    "airfield-star": "stars", "glider-friend": "rescue", "ring-racer": "zooming", "sky-drawer": "drawing", "parcel-pilot": "posting",
    "photo-flyer": "spotting", "tower-captain": "landing", "level-loader": "balancing", "airfield-gems": "hunt", "airfield-pinwheels": "job",
    "airfield-tunes": "tunes",
  },
};

/** The last chapter's, and Friendship Field's after it. */
const RESCUE = ["cloud-waker", "parade-leader", "everybodys-hero", "wonder-family", "follow-me", "flower-painter"] as const satisfies readonly BadgeId[];

const champion = (world: WorldId) => `${world}-champion` as BadgeId;

const STICKERS = {
  milo: Object.keys(FOR_STARS),
  ...Object.fromEntries(WORLD_IDS.map((world) => [world, [...Object.keys(FOR_GOALS[world]), champion(world)]])),
  rescue: RESCUE,
} as unknown as Readonly<Record<BookPage, readonly BadgeId[]>>;

const PAGE_OF = new Map(BOOK_PAGES.flatMap((page) => STICKERS[page].map((id) => [id, page] as const)));

export const stickersOn = (page: BookPage): readonly BadgeId[] => STICKERS[page];
export const pageOfSticker = (id: BadgeId): BookPage => PAGE_OF.get(id)!;

/** The page beside this one. The book goes round. */
export function pageAfter(page: BookPage, how: "next" | "previous"): BookPage {
  const count = BOOK_PAGES.length;
  return BOOK_PAGES[(BOOK_PAGES.indexOf(page) + (how === "next" ? 1 : count - 1)) % count];
}

// ---------------------------------------------------------------------------
// What a sticker is waiting for
// ---------------------------------------------------------------------------

export interface StickerClue {
  /** What to do for it, and where the next of several places is. */
  line: string;
  current: number;
  total: number;
}

const clue = (line: string, current: number, total: number): StickerClue => ({ line, current: Math.min(current, total), total });

/** Where the next one of an island's stars, gems or places to help is. Its games have the friend's name in what they are called. */
function whereNext(progress: Progress, world: WorldId, goal: GoalId): string | undefined {
  const { stars, hunt, job, music } = getWorld(world);
  const done = progress[world];
  const next = (places: readonly { id: string; hint: string }[], been: readonly string[]) => places.find(({ id }) => !been.includes(id))?.hint;
  if (goal === "stars") return next(stars, done.stars);
  if (goal === "hunt") return next(hunt?.items ?? [], done.treasures);
  if (goal === "job") return next(job.spots, done.jobs);
  return goal === "tunes" ? music.hint : undefined;
}

/** What makes an island's champion: see `isWorldComplete`. */
function neededGoals(progress: Progress, world: WorldId) {
  const forFun: readonly GoalId[] = getWorld(world).hunt?.bonus ? ["job", "tunes", "hunt"] : ["job", "tunes"];
  return goals(progress, world).filter(({ id }) => !forFun.includes(id));
}

function rescueClue(id: (typeof RESCUE)[number], progress: Progress): StickerClue {
  const { home, field } = progress.chapter;
  const goal = (wanted: ChapterGoal["id"]) => {
    const { label, current, total } = chapterGoals(progress).find((one) => one.id === wanted)!;
    return clue(`${label}!`, current, total);
  };
  if (id === "cloud-waker") return clue("Wake up a sleepy cloud!", home.length, 1);
  if (id === "parade-leader") return clue("Wake up nine sleepy clouds!", home.length, GUEST_WORLDS.length / 2);
  if (id === "everybodys-hero") return goal("gather");
  if (id === "wonder-family") return goal("photograph");
  if (id === "follow-me") return clue("Run all over Friendship Field!", field.followed ? 1 : 0, 1);
  return goal("picture");
}

export function clueOf(id: BadgeId, progress: Progress): StickerClue {
  const page = pageOfSticker(id);
  if (page === "milo") {
    const wanted = FOR_STARS[id as keyof typeof FOR_STARS];
    return clue(wanted === 1 ? "Find your very first star!" : `Find ${wanted === 5 ? "five" : "ten"} stars, on any island!`, totalStars(progress), wanted);
  }
  if (page === "rescue") return rescueClue(id as (typeof RESCUE)[number], progress);
  if (id === champion(page)) {
    const needed = neededGoals(progress, page);
    return clue(BADGES[id].description.replace("You finished", "Finish"), needed.filter(({ done }) => done).length, needed.length);
  }
  const { id: goal, label, current, total, done } = goals(progress, page).find((one) => one.id === FOR_GOALS[page][id])!;
  const where = whereNext(progress, page, goal);
  // All the little ones may have been found and not be home yet: then the last step is still to come.
  return clue(where ? `${label}! ${where}` : `${label}!`, done ? total : Math.min(current, total - 1), total);
}

/** The clue as it is read aloud. */
export const clueWords = ({ line, current, total }: StickerClue): string => (current > 0 ? `${line} ${current} of ${total} so far.` : line);

// ---------------------------------------------------------------------------
// What is new
// ---------------------------------------------------------------------------

export interface StickerNews {
  /** Stickers nobody has touched since they were won, the newest last. */
  fresh: readonly BadgeId[];
  /** Whether the book has not yet been open at the page of the newest. */
  unseen: boolean;
}

export const NO_NEWS: StickerNews = { fresh: [], unseen: false };

export const newsFrom = (news: StickerNews, won: readonly BadgeId[]): StickerNews =>
  won.length === 0 ? news : { fresh: [...news.fresh.filter((id) => !won.includes(id)), ...won], unseen: true };

const newest = ({ fresh }: StickerNews): BadgeId | undefined => fresh[fresh.length - 1];

/** The book is open at this page. */
export const wasLookedAt = (news: StickerNews, page: BookPage): StickerNews => {
  const last = newest(news);
  return news.unseen && last && pageOfSticker(last) === page ? { ...news, unseen: false } : news;
};

export const wasTouched = (news: StickerNews, id: BadgeId): StickerNews => (news.fresh.includes(id) ? { ...news, fresh: news.fresh.filter((one) => one !== id) } : news);

/** The one sticker of a page that glows: the newest that has not been touched. */
export function hasNews({ fresh }: StickerNews, page: BookPage): BadgeId | null {
  const here = fresh.filter((id) => pageOfSticker(id) === page);
  return here[here.length - 1] ?? null;
}

/** Where the book opens: at a new sticker nobody has seen in it yet, or else at the page of where Milo is. */
export function pageToOpenAt(news: StickerNews, here: BookPage): BookPage {
  const last = newest(news);
  return news.unseen && last ? pageOfSticker(last) : here;
}

/** Whatever was saved, by whichever version of the game: what is good of it. */
export function sanitizeNews(saved: unknown, earned: readonly BadgeId[]): StickerNews {
  const { fresh, unseen } = (saved ?? {}) as Partial<Record<keyof StickerNews, unknown>>;
  const good = Array.isArray(fresh) ? [...new Set(fresh.filter((id): id is BadgeId => earned.includes(id as BadgeId)))] : [];
  return good.length > 0 ? { fresh: good, unseen: unseen === true } : NO_NEWS;
}

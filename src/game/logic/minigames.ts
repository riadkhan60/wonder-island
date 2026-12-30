/**
 * The mini-games of Wonder Island, described as data. All twenty-eight are
 * sorting games: every piece belongs on the one target of the same kind.
 *
 * Rainbow Forest: Olive's colour matching and Bruno's shape sorting.
 * Snowflake Hills: Finn's counting and Wally's small, medium and big.
 * Seashell Bay: Coral's shell patterns and Mango's coconut sums.
 * Maple Meadow: Sadie's first letters and Rosie's missing numbers.
 * Dino Valley: Stella's eggshell halves, Rory's dinosaur shadows, Benny's
 * take-away branches and Annie's paint pots.
 * Sunny Savanna: Gigi's giraffes and trees, Hugo's melon trays, Zara's
 * animal tracks and Mika's 3D shapes.
 * Jungle Falls: Cleo's opposites, Toby's weather, Fern's life cycles and
 * Sasha's clocks.
 * Stardust Moon: Luna's moon shapes, Cosmo's arrows, Nova's numbers from
 * eleven to twenty and Dusty's big and small letters.
 * Sparkle Reef: Otis's float or sink, Opal's counting in twos, Della's
 * first, second and third, and Polly's which has more.
 */
import { clamp } from "@/game/core/math";
import { pick, randInt, shuffle, type Rng } from "@/game/core/rng";
import { SHELL_KINDS, type ShellKind } from "@/game/world/beach/shells";
import type { MatPuzzleId, NpcId } from "@/game/world/types";
import { PUZZLE_ROUNDS, type PuzzleId } from "./progression";
import type { PlaceResult, SortItem, SortRound, SortTarget } from "./sortingGame";

export type ColorKind = "red" | "yellow" | "blue" | "green";
export type ShapeKind = "circle" | "square" | "triangle" | "star" | "heart";
/** How many berries are on a plate, and the number on the tile it belongs to. */
export type NumberKind = "1" | "2" | "3" | "4" | "5";
export type SizeKind = "small" | "medium" | "big";
export type { ShellKind };
/** How many coconuts lie on a leaf in all, and the number on the tile it belongs to. */
export type SumKind = "2" | "3" | "4" | "5" | "6";

/**
 * The things of Sadie's letter game, by the letter each begins with. Every one
 * is a single word a small child knows, and begins with its letter's everyday
 * sound: A as in apple, never A as in acorn.
 */
export const LETTER_THINGS = {
  A: "apple",
  B: "bell",
  C: "carrot",
  E: "egg",
  H: "hat",
  K: "kite",
  L: "leaf",
  M: "mushroom",
  P: "pumpkin",
  S: "sun",
  U: "umbrella",
} as const;
/** The letter on a card, and the first letter of the thing that belongs on it. */
export type LetterKind = keyof typeof LETTER_THINGS;
export type ThingKind = (typeof LETTER_THINGS)[LetterKind];
export const LETTER_KINDS = Object.keys(LETTER_THINGS) as LetterKind[];
/** The number on a pumpkin, and the number missing from the row it belongs in. */
export type SequenceKind = "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10";

/** Stella's eggshells come in three colours and three patterns, which makes nine different eggs. */
export const EGG_COLORS = ["pink", "blue", "yellow"] as const;
export const EGG_PATTERNS = ["spots", "stripes", "zigzags"] as const;
export type EggColor = (typeof EGG_COLORS)[number];
export type EggPattern = (typeof EGG_PATTERNS)[number];
/** An eggshell by its colour and its pattern, as in "pink-spots". Both halves of one egg look the same. */
export type EggKind = `${EggColor}-${EggPattern}`;

/** The colour and the pattern of an eggshell. */
export function eggLook(kind: string): { color: EggColor; pattern: EggPattern } {
  const [color, pattern] = kind.split("-");
  return {
    color: EGG_COLORS.find((known) => known === color) ?? EGG_COLORS[0],
    pattern: EGG_PATTERNS.find((known) => known === pattern) ?? EGG_PATTERNS[0],
  };
}

/**
 * The dinosaurs of Rory's shadow game, the ones whose outlines differ most
 * first: a long neck, a row of plates and a big head come before the horns
 * and the tail club.
 */
export const DINO_KINDS = ["brontosaurus", "stegosaurus", "trex", "triceratops", "ankylosaurus"] as const;
export type DinoKind = (typeof DINO_KINDS)[number];
/** How many of them there are in each round. */
const DINO_ROUNDS: readonly number[] = [3, 4, 5];
/** What a shadow shows when it faces the other way from its dinosaur. */
export const SHADOW_TURNED = "turned";

/** How many leaves are left on a branch, and the number on the tile it belongs to. */
export type LeftKind = "0" | "1" | "2" | "3" | "4";
/** Leaves on one of Benny's branches at most: few enough to count on one hand. */
export const MOST_LEAVES = 5;
/** Benny's rounds: how many leaves can be left, and how many he eats from a branch at most. */
const TAKE_AWAY_ROUNDS: readonly { left: readonly LeftKind[]; mostEaten: number }[] = [
  { left: ["1", "2", "3"], mostEaten: 1 },
  { left: ["1", "2", "3", "4"], mostEaten: 2 },
  { left: ["0", "1", "2", "3", "4"], mostEaten: 3 },
];

/** The paints on Annie's palettes. */
export type PaintKind = "red" | "yellow" | "blue" | "white";
/** The colour a pot holds: what the two paints of a palette make together. "sky" is light blue. */
export type MixKind = "orange" | "green" | "purple" | "pink" | "sky";
export const MIX_RECIPES: Record<MixKind, readonly [PaintKind, PaintKind]> = {
  orange: ["red", "yellow"],
  green: ["yellow", "blue"],
  purple: ["red", "blue"],
  pink: ["red", "white"],
  sky: ["blue", "white"],
};
/** What each mixed colour is called aloud. */
export const MIX_WORDS: Record<MixKind, string> = {
  orange: "orange",
  green: "green",
  purple: "purple",
  pink: "pink",
  sky: "light blue",
};
/** First what red, yellow and blue make. White comes later: it makes a colour lighter. */
const MIX_ROUNDS: readonly (readonly MixKind[])[] = [
  ["orange", "green", "purple"],
  ["orange", "green", "purple", "pink"],
  ["orange", "green", "purple", "pink", "sky"],
];

/** Kinds used in each round, easiest first. */
const COLOR_ROUNDS: readonly (readonly ColorKind[])[] = [
  ["red", "blue"],
  ["red", "yellow", "blue"],
  ["red", "yellow", "blue", "green"],
];

const SHAPE_ROUNDS: readonly (readonly ShapeKind[])[] = [
  ["circle", "square", "triangle"],
  ["circle", "square", "triangle", "star"],
  ["circle", "square", "triangle", "star", "heart"],
];

const NUMBER_ROUNDS: readonly (readonly NumberKind[])[] = [
  ["1", "2", "3"],
  ["1", "2", "3", "4"],
  ["1", "2", "3", "4", "5"],
];

/** Sizes in each round, and how many fish there are of each. */
const SIZE_ROUNDS: readonly { kinds: readonly SizeKind[]; each: number }[] = [
  { kinds: ["small", "big"], each: 2 },
  { kinds: ["small", "medium", "big"], each: 1 },
  { kinds: ["small", "medium", "big"], each: 2 },
];

/** Berries per basket in the colour game. */
const BERRIES_PER_COLOR = 2;

/** Places in one of Coral's rows: five shells to look at, and one left open for the shell that comes next. */
export const PATTERN_PLACES = 6;
/** From the middle of one place in a row to the middle of the next. */
const PATTERN_PITCH = 0.4;

/**
 * Where a place of a row lies, measured from the middle of the row. Place 0 is
 * on the left; the open place is the last one, on the right.
 */
export function patternPlaceX(place: number): number {
  return (place - (PATTERN_PLACES - 1) / 2) * PATTERN_PITCH;
}

/**
 * The patterns of each round, one per row. A letter stands for a shell:
 * "AB" takes turns, "AAB" and "ABB" bring in a double, "ABC" uses three.
 */
const PATTERN_ROUNDS: readonly (readonly string[])[] = [
  ["AB", "AB", "AB"],
  ["AB", "AAB", "ABB"],
  ["AB", "AAB", "ABB", "ABC"],
];

/** The sums of each round. */
const SUM_ROUNDS: readonly (readonly SumKind[])[] = [
  ["2", "3", "4"],
  ["2", "3", "4", "5"],
  ["2", "3", "4", "5", "6"],
];

/** Coconuts in one pile at most: few enough to see at a glance. */
const BIGGEST_PILE = 3;

/** The letters every game of Sadie's begins with. */
const FIRST_LETTERS: readonly LetterKind[] = ["A", "B", "C"];
/** How many letter cards there are in each round. */
const LETTER_ROUNDS: readonly number[] = [3, 4, 5];

/** Places in one of Rosie's rows: three numbered pumpkins and one place left open. */
export const SEQUENCE_PLACES = 4;
/** What a row shows at its open place. */
export const SEQUENCE_GAP = "?";
/** From the middle of one place in a row to the middle of the next. */
const SEQUENCE_PITCH = 0.6;

/** Where a place of a row of numbers lies, measured from the middle of the row. Place 0 is on the left. */
export function sequencePlaceX(place: number): number {
  return (place - (SEQUENCE_PLACES - 1) / 2) * SEQUENCE_PITCH;
}

/** Which place of a row of numbers is the open one. */
export function sequenceGap(shows: readonly string[]): number {
  const place = shows.indexOf(SEQUENCE_GAP);
  return place < 0 ? SEQUENCE_PLACES - 1 : place;
}

/**
 * Rosie's rounds: how many rows, how far the numbers go, how many of the rows
 * count backwards, and whether the very first place of a row may be the open one.
 */
const SEQUENCE_ROUNDS: readonly { rows: number; highest: number; backward: number; firstPlaceOpen: boolean }[] = [
  { rows: 3, highest: 5, backward: 0, firstPlaceOpen: false },
  { rows: 4, highest: 10, backward: 0, firstPlaceOpen: true },
  { rows: 4, highest: 10, backward: 2, firstPlaceOpen: true },
];

/** How tall one of Gigi's giraffes is, and the tree it belongs by: 1 is the shortest. */
export type HeightKind = "1" | "2" | "3" | "4" | "5";
/** First three heights that differ a lot, then four, and at last all five, the closest together. */
const HEIGHT_ROUNDS: readonly (readonly HeightKind[])[] = [
  ["1", "3", "5"],
  ["1", "2", "4", "5"],
  ["1", "2", "3", "4", "5"],
];

/** How many melons one of Hugo's trays holds when it is full. */
export const TRAY_HOLES = 5;
/** How many more melons a tray needs to be full, and how many are on the plate that fills it. */
export type NeedKind = "1" | "2" | "3" | "4" | "5";
/**
 * Hugo's rounds, by how many more each tray needs. The last brings in the
 * empty tray, which takes a whole plate of five, and leaves out the easy one.
 */
const TRAY_ROUNDS: readonly (readonly NeedKind[])[] = [
  ["1", "2", "3"],
  ["1", "2", "3", "4"],
  ["2", "3", "4", "5"],
];
/** From the middle of one hole of a tray to the middle of the next. */
const TRAY_PITCH = 0.36;

/** Where a hole of a melon tray lies, measured from the middle of the tray. Hole 0 is on the left, and fills first. */
export function trayPlaceX(hole: number): number {
  return (hole - (TRAY_HOLES - 1) / 2) * TRAY_PITCH;
}

/**
 * The animals whose footprints Zara found, in the order they come in: first
 * three whose feet differ most, then four toes beside the elephant's round
 * feet, and at last a hoof split in two beside the zebra's whole one.
 */
export const TRACK_ANIMALS = ["elephant", "duck", "zebra", "hippo", "giraffe"] as const;
export type TrackKind = (typeof TRACK_ANIMALS)[number];
/** How many of them there are in each round. */
const TRACK_ROUNDS: readonly number[] = [3, 4, 5];

/**
 * Mika's wooden blocks, by their shape, and the thing a child knows that has
 * the same shape. The sphere, the cube and the cone come first; the cylinder
 * and then the pyramid, which are easy to mix up with them, come later.
 */
export const SOLID_THINGS = {
  sphere: "ball",
  cube: "present",
  cone: "party hat",
  cylinder: "drum",
  pyramid: "tent",
} as const;
export type SolidKind = keyof typeof SOLID_THINGS;
export const SOLID_KINDS = Object.keys(SOLID_THINGS) as SolidKind[];
/** How many of them there are in each round. */
const SOLID_ROUNDS: readonly number[] = [3, 4, 5];

/**
 * Cleo's pairs of opposites, each by its two words. The first three show one
 * thing two ways: a face, a glass and a door. The last three are two
 * different things, and pairing those takes knowing the words.
 */
export const OPPOSITE_PAIRS = {
  "happy-sad": ["happy", "sad"],
  "full-empty": ["full", "empty"],
  "open-shut": ["open", "shut"],
  "day-night": ["day", "night"],
  "hot-cold": ["hot", "cold"],
  "fast-slow": ["fast", "slow"],
} as const;
export type OppositeKind = keyof typeof OPPOSITE_PAIRS;
/** One side of a pair, as a card or a picture shows it. */
export type OppositeSide = (typeof OPPOSITE_PAIRS)[OppositeKind][number];
export const OPPOSITE_KINDS = Object.keys(OPPOSITE_PAIRS) as OppositeKind[];
/** What each side shows, as it is said aloud. */
const OPPOSITE_PICTURES: Record<OppositeSide, string> = {
  happy: "a happy face",
  sad: "a sad face",
  full: "a full glass",
  empty: "an empty glass",
  open: "an open door",
  shut: "a shut door",
  day: "the day",
  night: "the night",
  hot: "a hot drink",
  cold: "a cold snowman",
  fast: "a fast bunny",
  slow: "a slow snail",
};
const ONE_THING_PAIRS: readonly OppositeKind[] = ["happy-sad", "full-empty", "open-shut"];
const TWO_THING_PAIRS: readonly OppositeKind[] = ["day-night", "hot-cold", "fast-slow"];
/** Cleo's rounds: how many pairs show one thing two ways, and how many show two different things. */
const OPPOSITE_ROUNDS: readonly { oneThing: number; twoThings: number }[] = [
  { oneThing: 3, twoThings: 0 },
  { oneThing: 2, twoThings: 2 },
  { oneThing: 2, twoThings: 3 },
];

/** Toby's weather, in the order it comes into his game. */
export const WEATHER_KINDS = ["sunny", "rainy", "snowy", "windy"] as const;
export type WeatherKind = (typeof WEATHER_KINDS)[number];
/**
 * What a child takes out in each weather, two things each. The first of the
 * two is the one a small child knows best, and comes into the game first.
 */
export const WEATHER_THINGS = {
  "sun-hat": "sunny",
  sunglasses: "sunny",
  umbrella: "rainy",
  "rain-boots": "rainy",
  mittens: "snowy",
  sled: "snowy",
  kite: "windy",
  pinwheel: "windy",
} as const satisfies Record<string, WeatherKind>;
export type WeatherThing = keyof typeof WEATHER_THINGS;
export const WEATHER_THING_KINDS = Object.keys(WEATHER_THINGS) as WeatherThing[];
/** What each thing is called aloud. */
const WEATHER_THING_NAMES: Record<WeatherThing, string> = {
  "sun-hat": "a sun hat",
  sunglasses: "sunglasses",
  umbrella: "an umbrella",
  "rain-boots": "rain boots",
  mittens: "mittens",
  sled: "a sled",
  kite: "a kite",
  pinwheel: "a pinwheel",
};
/** Toby's rounds: how many kinds of weather, and how many things there are for each. */
const WEATHER_ROUNDS: readonly { weathers: number; each: number }[] = [
  { weathers: 3, each: 1 },
  { weathers: 3, each: 2 },
  { weathers: 4, each: 2 },
];

/**
 * How Fern's growing things grow, from the first stage to the last. Every
 * stage has a name of its own, so each picture belongs in one place only.
 */
export const LIFE_CYCLES = {
  flower: ["seed", "sprout", "bud", "flower"],
  frog: ["frogspawn", "tadpole", "froglet", "frog"],
  butterfly: ["egg", "caterpillar", "chrysalis", "butterfly"],
} as const;
export type LifeCycleKind = keyof typeof LIFE_CYCLES;
export type StageKind = (typeof LIFE_CYCLES)[LifeCycleKind][number];
export const LIFE_CYCLE_KINDS = Object.keys(LIFE_CYCLES) as LifeCycleKind[];
/** Each stage as it is said aloud: "a tadpole", "frogspawn". */
const STAGE_NAMES: Record<StageKind, string> = {
  seed: "a seed",
  sprout: "a sprout",
  bud: "a bud",
  flower: "a flower",
  frogspawn: "frogspawn",
  tadpole: "a tadpole",
  froglet: "a froglet",
  frog: "a frog",
  egg: "an egg",
  caterpillar: "a caterpillar",
  chrysalis: "a chrysalis",
  butterfly: "a butterfly",
};
/**
 * Fern's rounds: how many rows, and which places of a row may be left open.
 * First what each one grows into, then any stage after the first, and at last
 * any stage at all, with one life cycle shown twice.
 */
const GROWING_ROUNDS: readonly { rows: number; open: readonly number[] }[] = [
  { rows: 3, open: [3] },
  { rows: 3, open: [1, 2, 3] },
  { rows: 4, open: [0, 1, 2, 3] },
];

/** The hours on Sasha's clocks. */
export const CLOCK_HOURS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"] as const;
export type HourKind = (typeof CLOCK_HOURS)[number];
/** The times at which the hands stand in a straight line or a corner: the easiest to read. */
const QUARTER_HOURS: readonly HourKind[] = ["12", "3", "6", "9"];
/** How many clocks there are in each round. */
const CLOCK_ROUNDS: readonly number[] = [3, 4, 5];

/** How many hours apart two times are, round the clock whichever way is shorter. */
function hoursApart(a: string, b: string): number {
  const apart = Math.abs(Number(a) - Number(b)) % 12;
  return Math.min(apart, 12 - apart);
}

/**
 * The shapes the moon shows in a month, in the order they come round: it
 * grows from new to full, shrinks back again, and starts over.
 */
export const MOON_PHASES = [
  "new",
  "waxing-crescent",
  "first-quarter",
  "waxing-gibbous",
  "full",
  "waning-gibbous",
  "last-quarter",
  "waning-crescent",
] as const;
export type PhaseKind = (typeof MOON_PHASES)[number];

/**
 * How one shape of the moon looks: how much of it is lit, from none of it (0)
 * to all of it (1), and on which side. A growing moon is lit on the right and
 * a shrinking one on the left, as they are seen from the northern half of the
 * Earth.
 */
export function phaseLook(kind: PhaseKind): { lit: number; side: "left" | "right" } {
  const place = MOON_PHASES.indexOf(kind);
  const half = MOON_PHASES.length / 2;
  return { lit: (half - Math.abs(place - half)) / half, side: place > half ? "left" : "right" };
}

/** What each shape is called aloud. Two shapes that mirror each other share a name. */
const PHASE_NAMES: Record<PhaseKind, string> = {
  new: "a new moon",
  "waxing-crescent": "a crescent moon",
  "first-quarter": "a half moon",
  "waxing-gibbous": "a nearly full moon",
  full: "a full moon",
  "waning-gibbous": "a nearly full moon",
  "last-quarter": "a half moon",
  "waning-crescent": "a crescent moon",
};

/**
 * Where a row of four shapes may begin in the moon's month, by which way the
 * moon is going along it. A row that begins anywhere else turns round: past
 * the full moon, or past the new one.
 */
const GROWING_STARTS: readonly number[] = [0, 1];
const SHRINKING_STARTS: readonly number[] = [4, 5];
const TURNING_STARTS: readonly number[] = [2, 3, 6, 7];
const ANY_START: readonly number[] = MOON_PHASES.map((_, place) => place);
/**
 * Which way the moon is going along a row, by where the row begins: what is
 * said once the row is whole, and the hint after a wrong try.
 */
const GROWING_MOON = { whole: "The moon is growing!", hint: "Here the moon is growing." };
const SHRINKING_MOON = { whole: "The moon is shrinking!", hint: "Here the moon is shrinking." };
const PAST_FULL_MOON = { whole: "It grows, then it shrinks!", hint: "Here the moon gets full and then shrinks." };
const PAST_NEW_MOON = { whole: "It shrinks, then it grows!", hint: "Here the moon goes dark and then grows." };
const PHASE_TRENDS: readonly { whole: string; hint: string }[] = [
  GROWING_MOON,
  GROWING_MOON,
  PAST_FULL_MOON,
  PAST_FULL_MOON,
  SHRINKING_MOON,
  SHRINKING_MOON,
  PAST_NEW_MOON,
  PAST_NEW_MOON,
];

/**
 * Luna's rounds: where each row may begin, whether the first place of a row
 * may be the open one, and whether two of the loose moons may mirror each
 * other. First the moon only grows. Then it grows in one row and shrinks in
 * another, and how much is lit still tells every loose moon apart. At last it
 * turns round, and a child has to look which side is lit.
 */
const PHASE_ROUNDS: readonly { rows: readonly (readonly number[])[]; firstPlaceOpen: boolean; mirrors: boolean }[] = [
  { rows: [GROWING_STARTS, GROWING_STARTS, GROWING_STARTS], firstPlaceOpen: false, mirrors: false },
  { rows: [GROWING_STARTS, SHRINKING_STARTS, [...GROWING_STARTS, ...SHRINKING_STARTS]], firstPlaceOpen: false, mirrors: false },
  { rows: [TURNING_STARTS, ANY_START, ANY_START, ANY_START], firstPlaceOpen: true, mirrors: true },
];

/**
 * The ways one of Cosmo's arrows can point: the four straight ones first, and
 * then the four slanted ones, which lie between them.
 */
export const ARROW_WAYS = ["left", "right", "up", "down", "up-left", "up-right", "down-left", "down-right"] as const;
export type WayKind = (typeof ARROW_WAYS)[number];
/** The step each way takes on a card: x to the right, y up the card. */
export const WAY_STEPS: Record<WayKind, { x: -1 | 0 | 1; y: -1 | 0 | 1 }> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: 1 },
  down: { x: 0, y: -1 },
  "up-left": { x: -1, y: 1 },
  "up-right": { x: 1, y: 1 },
  "down-left": { x: -1, y: -1 },
  "down-right": { x: 1, y: -1 },
};
const STRAIGHT_WAYS: readonly WayKind[] = ["left", "right", "up", "down"];
const SLANTED_WAYS: readonly WayKind[] = ["up-left", "up-right", "down-left", "down-right"];
/** Each way as the buggy drives it, and as the place of the flag on a card. */
const WAY_WORDS: Record<WayKind, { drives: string; flag: string }> = {
  left: { drives: "left", flag: "to the left of the buggy" },
  right: { drives: "right", flag: "to the right of the buggy" },
  up: { drives: "up", flag: "above the buggy" },
  down: { drives: "down", flag: "below the buggy" },
  "up-left": { drives: "up and left", flag: "above the buggy, on the left" },
  "up-right": { drives: "up and right", flag: "above the buggy, on the right" },
  "down-left": { drives: "down and left", flag: "below the buggy, on the left" },
  "down-right": { drives: "down and right", flag: "below the buggy, on the right" },
};
/** Cosmo's rounds: how many of the cards have a straight way, and how many a slanted one. */
const ARROW_ROUNDS: readonly { straight: number; slanted: number }[] = [
  { straight: 3, slanted: 0 },
  { straight: 4, slanted: 0 },
  { straight: 2, slanted: 3 },
];

/** The numbers on Nova's tiles: ten and some more, up to two tens. */
export const TEEN_NUMBERS = ["11", "12", "13", "14", "15", "16", "17", "18", "19", "20"] as const;
export type TeenKind = (typeof TEEN_NUMBERS)[number];
/** How many stars fill one frame on a card: the ten that every one of Nova's numbers begins with. */
export const FRAME_STARS = 10;
/**
 * Nova's rounds: how many numbers come from the lower ones, up to `low`, and
 * how many from the ones above. First ten and only a few more, then up to
 * sixteen, and at last up to twenty, with most of the numbers past fifteen.
 */
const TEEN_ROUNDS: readonly { low: number; lower: number; higher: number }[] = [
  { low: 13, lower: 3, higher: 0 },
  { low: 16, lower: 4, higher: 0 },
  { low: 15, lower: 2, higher: 3 },
];

/**
 * The letters of Dusty's game, each capital with its small letter. Every one
 * of these small letters has a shape of its own, not just a smaller capital.
 */
export const SMALL_LETTERS = { A: "a", B: "b", D: "d", E: "e", G: "g", H: "h", M: "m", N: "n", R: "r", T: "t" } as const;
/** The letter on a card, and the capital of the small letter that belongs on it. */
export type CapitalKind = keyof typeof SMALL_LETTERS;
export const CAPITAL_KINDS = Object.keys(SMALL_LETTERS) as CapitalKind[];
/** The letters whose small shapes are easiest to tell from one another: Dusty's game begins with these. */
const EASY_CAPITALS: readonly CapitalKind[] = ["A", "E", "M", "T"];
/** A small b and a small d are each other in a mirror. Only the last round has both. */
const MIRROR_CAPITALS: readonly [CapitalKind, CapitalKind] = ["B", "D"];
/** How many letter cards there are in each round. */
const CAPITAL_ROUNDS: readonly number[] = [3, 4, 5];

/** Where a thing ends up when it is let go in the sea: up at the top of the water, or down on the sand. */
export const FLOAT_KINDS = ["floats", "sinks"] as const;
export type FloatKind = (typeof FLOAT_KINDS)[number];
/**
 * Otis's things, four that float and four that sink. The first of each four
 * are the ones a small child is surest of, and come into the game first.
 */
export const FLOAT_THINGS = {
  ball: "floats",
  duck: "floats",
  boat: "floats",
  leaf: "floats",
  rock: "sinks",
  anchor: "sinks",
  key: "sinks",
  coin: "sinks",
} as const satisfies Record<string, FloatKind>;
export type FloatThing = keyof typeof FLOAT_THINGS;
export const FLOAT_THING_KINDS = Object.keys(FLOAT_THINGS) as FloatThing[];
/** What each thing is called aloud. */
const FLOAT_THING_NAMES: Record<FloatThing, string> = {
  ball: "a beach ball",
  duck: "a rubber duck",
  boat: "a toy boat",
  leaf: "a leaf",
  rock: "a rock",
  anchor: "an anchor",
  key: "a key",
  coin: "a coin",
};
/** Otis's rounds: how many things there are that float, and as many that sink. */
const FLOAT_ROUNDS: readonly number[] = [2, 3, 4];

/** The numbers on Opal's tiles: what counting in twos lands on, up to ten. */
export const PAIR_NUMBERS = ["2", "4", "6", "8", "10"] as const;
export type PairKind = (typeof PAIR_NUMBERS)[number];
/** Opal's rounds: first the three smallest numbers, then on up to ten, at last all five. */
const PAIR_ROUNDS: readonly (readonly PairKind[])[] = [
  ["2", "4", "6"],
  ["4", "6", "8", "10"],
  ["2", "4", "6", "8", "10"],
];

/** The places in Della's races, from the winner back. */
export const RACE_PLACES = ["1", "2", "3", "4", "5"] as const;
export type PlaceKind = (typeof RACE_PLACES)[number];
/** The most fish there are in one race. */
export const RACE_LANES = RACE_PLACES.length;
/** How the place on a rosette is said. */
const PLACE_WORDS: Record<PlaceKind, string> = { "1": "first", "2": "second", "3": "third", "4": "fourth", "5": "fifth" };
/** Della's rounds: how many fish swim in the race, and how many of their places have a card. */
const RACE_ROUNDS: readonly { racers: number; cards: number }[] = [
  { racers: 3, cards: 3 },
  { racers: 4, cards: 4 },
  { racers: 5, cards: 4 },
];
/** From one fish in the file to the next, on a race card of life size. */
const RACE_PITCH = 0.34;
/**
 * Where on its card the fish in a place swims, measured from the middle of
 * the card. The finish flag stands at the left end and the fish swim towards
 * it in single file, so the winner is on the left: where a child starts to
 * count, and where a line of writing starts.
 */
export function racerX(place: number): number {
  return -0.78 + (place - 1) * RACE_PITCH;
}
/** Where on a race card the rosette goes: an open place at the right end, behind the last fish. */
export const ROSETTE_X = 1;

/** What one of Polly's trays has more of: starfish, shells, or just as many of each. */
export const MORE_KINDS = ["starfish", "shells", "same"] as const;
export type MoreKind = (typeof MORE_KINDS)[number];
/** The most there are of one thing on a tray. */
export const MOST_ON_TRAY = 6;
/** Trays for every sign. */
const TRAYS_PER_SIGN = 2;
/**
 * Polly's rounds: which signs there are, how many there are of one thing at
 * least and at most, and how far apart the two heaps on a tray are. First far
 * apart, so a look is enough; at last only one apart, and three things or
 * more in every heap, so both have to be counted.
 */
const MORE_ROUNDS: readonly { kinds: readonly MoreKind[]; least: number; most: number; apart: readonly [number, number] }[] = [
  { kinds: ["starfish", "shells"], least: 1, most: 5, apart: [3, 4] },
  { kinds: ["starfish", "shells", "same"], least: 1, most: 5, apart: [2, 3] },
  { kinds: ["starfish", "shells", "same"], least: 3, most: MOST_ON_TRAY, apart: [1, 1] },
];

export interface MinigameInfo {
  id: PuzzleId;
  host: NpcId;
  title: string;
  /** What a child practises, as the word that goes before "game": a color game, an adding game. */
  skill: string;
  /** The same for a grown-up, as words that can stand in a list: "matching colors". */
  practice: string;
  /** Read aloud when the game starts. */
  instruction: string;
  rounds: number;
  /** What the items and targets are called. */
  itemNoun: string;
  targetNoun: string;
}

export const MINIGAMES: Record<PuzzleId, MinigameInfo> = {
  colors: {
    id: "colors",
    host: "olive",
    title: "Rainbow Berries",
    skill: "color",
    practice: "matching colors",
    instruction: "Put each berry in the basket with the same color!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "berry",
    targetNoun: "basket",
  },
  shapes: {
    id: "shapes",
    host: "bruno",
    title: "Shape Puzzle",
    skill: "shape",
    practice: "recognising shapes",
    instruction: "Fit each shape into the hole that looks the same!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "block",
    targetNoun: "hole",
  },
  counting: {
    id: "counting",
    host: "finn",
    title: "Berry Count",
    skill: "counting",
    practice: "counting up to five things and matching them to a numeral",
    instruction: "Count the berries on each plate. Then put it on the same number!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "plate",
    targetNoun: "number",
  },
  sizes: {
    id: "sizes",
    host: "wally",
    title: "Small and Big",
    skill: "size",
    practice: "telling small, medium and big apart",
    instruction: "Put each fish in the bucket that is the same size!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "fish",
    targetNoun: "bucket",
  },
  patterns: {
    id: "patterns",
    host: "coral",
    title: "Shell Patterns",
    skill: "pattern",
    practice: "saying what comes next in a pattern",
    instruction: "Look at each row of shells. Then add the shell that comes next!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "shell",
    targetNoun: "row",
  },
  adding: {
    id: "adding",
    host: "mango",
    title: "Adding Coconuts",
    skill: "adding",
    practice: "adding two small piles (never more than six in all)",
    instruction: "Count all the coconuts on each leaf. Then put it on the same number!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "leaf",
    targetNoun: "number",
  },
  letters: {
    id: "letters",
    host: "sadie",
    title: "First Letters",
    skill: "letter",
    practice: "hearing the first sound of a word and matching it to its letter",
    instruction: "Put each thing on the card with its first letter!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "thing",
    targetNoun: "card",
  },
  sequence: {
    id: "sequence",
    host: "rosie",
    title: "Missing Numbers",
    skill: "missing-number",
    practice: "counting on and back to find a missing number up to ten",
    instruction: "Count along each row. Then add the pumpkin that is missing!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "pumpkin",
    targetNoun: "row",
  },
  halves: {
    id: "halves",
    host: "stella",
    title: "Egg Halves",
    skill: "matching",
    practice: "matching two halves by their color and pattern",
    instruction: "Find the top half of each egg. Look at the color and the pattern!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "top half",
    targetNoun: "bottom half",
  },
  shadows: {
    id: "shadows",
    host: "rory",
    title: "Dino Shadows",
    skill: "shadow",
    practice: "telling a shape by its outline",
    instruction: "Put each dinosaur on the shadow with the same shape!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "dinosaur",
    targetNoun: "shadow",
  },
  subtracting: {
    id: "subtracting",
    host: "benny",
    title: "Taking Away",
    skill: "take-away",
    practice: "taking some away from a small pile (never more than five to start with)",
    instruction: "Count the leaves left on each branch. Then put it on the same number!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "branch",
    targetNoun: "number",
  },
  mixing: {
    id: "mixing",
    host: "annie",
    title: "Mixing Colors",
    skill: "color-mixing",
    practice: "mixing two colors to make a new one",
    instruction: "Two paints make a new color. Put each pair on the pot they make!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "palette",
    targetNoun: "pot",
  },
  heights: {
    id: "heights",
    host: "gigi",
    title: "Just as Tall",
    skill: "measuring",
    practice: "comparing heights: taller, shorter and just as tall",
    instruction: "Put each giraffe by the tree that is just as tall!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "giraffe",
    targetNoun: "tree",
  },
  fives: {
    id: "fives",
    host: "hugo",
    title: "Melon Trays",
    skill: "make-five",
    practice: "finding how many more make five",
    instruction: "Count the empty holes on each tray. Then put on the plate that fills them!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "plate",
    targetNoun: "tray",
  },
  tracks: {
    id: "tracks",
    host: "zara",
    title: "Animal Tracks",
    skill: "animal-track",
    practice: "telling animals apart by their footprints",
    instruction: "Look at the footprints. Then put each animal on the tracks it made!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "animal",
    targetNoun: "tracks",
  },
  solids: {
    id: "solids",
    host: "mika",
    title: "Shape Hunt",
    skill: "3D-shape",
    practice: "naming 3D shapes and spotting them in everyday things",
    instruction: "Put each block by the thing that has the same shape!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "block",
    targetNoun: "thing",
  },
  opposites: {
    id: "opposites",
    host: "cleo",
    title: "Opposites",
    skill: "opposites",
    practice: "pairing opposites, such as day and night or hot and cold",
    instruction: "Put each picture on the card that shows its opposite!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "picture",
    targetNoun: "card",
  },
  weather: {
    id: "weather",
    host: "toby",
    title: "Ready for the Weather",
    skill: "weather",
    practice: "choosing what to take out on sunny, rainy, snowy and windy days",
    instruction: "Put each thing by the weather it is for!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "thing",
    targetNoun: "weather",
  },
  growing: {
    id: "growing",
    host: "fern",
    title: "How Things Grow",
    skill: "life-cycle",
    practice: "putting how a plant and an animal grow in order, from seed to flower and egg to butterfly",
    instruction: "Look at each row. Then add the picture that is missing!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "picture",
    targetNoun: "row",
  },
  clocks: {
    id: "clocks",
    host: "sasha",
    title: "What Time Is It?",
    skill: "clock",
    practice: "telling the time to the hour on a clock with hands",
    instruction: "Put each number by the clock whose short hand points to it!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "number",
    targetNoun: "clock",
  },
  phases: {
    id: "phases",
    host: "luna",
    title: "The Moon's Shapes",
    skill: "moon-shape",
    practice: "putting the shapes of the moon in order as it grows and shrinks",
    instruction: "The moon grows, and then it shrinks. Add the moon that is missing!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "moon",
    targetNoun: "row",
  },
  arrows: {
    id: "arrows",
    host: "cosmo",
    title: "Which Way?",
    skill: "direction",
    practice: "telling left, right, up and down apart, and following an arrow",
    instruction: "Which way is the flag? Give each buggy the arrow that points to it!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "arrow",
    targetNoun: "card",
  },
  teens: {
    id: "teens",
    host: "nova",
    title: "Ten and Some More",
    skill: "numbers-to-20",
    practice: "counting on from ten, and reading the numbers from 11 to 20",
    instruction: "Count on from ten! Then put each card of stars on its number.",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "card",
    targetNoun: "number",
  },
  lowercase: {
    id: "lowercase",
    host: "dusty",
    title: "Big and Small Letters",
    skill: "small-letter",
    practice: "matching capital letters with their small letters",
    instruction: "Every big letter has a small one. Put each small letter on its big letter!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "letter",
    targetNoun: "card",
  },
  floating: {
    id: "floating",
    host: "otis",
    title: "Float or Sink?",
    skill: "float-or-sink",
    practice: "guessing which things float and which things sink",
    instruction: "Does it float, or does it sink? Put each thing where it ends up!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "thing",
    targetNoun: "place",
  },
  twos: {
    id: "twos",
    host: "opal",
    title: "Two by Two",
    skill: "counting-in-twos",
    practice: "counting in twos up to ten",
    instruction: "Count the pearls two by two! Then put each tray on its number.",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "tray",
    targetNoun: "number",
  },
  ordinals: {
    id: "ordinals",
    host: "della",
    title: "The Fish Race",
    skill: "first-second-third",
    practice: "saying who is first, second, third, fourth and fifth in a line",
    instruction: "Count from the flag! Which place is the orange fish in? Give it its rosette.",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "rosette",
    targetNoun: "card",
  },
  comparing: {
    id: "comparing",
    host: "polly",
    title: "Which Has More?",
    skill: "more-or-fewer",
    practice: "comparing two heaps and saying which has more, or that they have just as many",
    instruction: "More starfish, or more shells? Put each tray by the sign for it!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "tray",
    targetNoun: "sign",
  },
  // The games of Breezy Peaks are played out on the mountain, not on a play mat:
  // a race down the sled run, a ride on an eagle, a climb and a round-up.
  racing: {
    id: "racing",
    host: "yuki",
    title: "Snowy Sled Race",
    skill: "left-and-right",
    practice: "telling left from right, and steering that way",
    instruction: "Listen for left or right, then steer your sled that way for a whoosh!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "sled",
    targetNoun: "fork",
  },
  flying: {
    id: "flying",
    host: "skye",
    title: "Flying with Skye",
    skill: "high-and-low",
    practice: "the words for where things are: high, low, over and under",
    instruction: "Fly high or low through the hoops, and over or under the clouds!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "eagle",
    targetNoun: "hoop",
  },
  climbing: {
    id: "climbing",
    host: "gus",
    title: "The ABC Climb",
    skill: "alphabet",
    practice: "saying the alphabet in order, letter after letter",
    instruction: "Climb the rock in ABC order! Which letter comes next?",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "hold",
    targetNoun: "letter",
  },
  herding: {
    id: "herding",
    host: "lola",
    title: "Lamb Round-Up",
    skill: "grouping",
    practice: "counting lambs into pens, and sorting them by their bells",
    instruction: "Walk behind the lambs to steer them into their pen. Count them in!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "lamb",
    targetNoun: "pen",
  },
  // The games of Turbo Canyon are all driven. Milo's kart has pedals and
  // steering of its own, and each game is played out on the island itself.
  laps: {
    id: "laps",
    host: "zola",
    title: "The Canyon Cup",
    skill: "driving",
    practice: "steering a kart, braking for the bends and counting laps",
    instruction: "Race round the track! Slow down for the bends, and count your laps.",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "kart",
    targetNoun: "lap",
  },
  gates: {
    id: "gates",
    host: "ozzie",
    title: "Sum Gates",
    skill: "sums",
    practice: "adding and taking away up to twenty, and the two, five and ten times tables",
    instruction: "Work out the sum, then drive through the gate with the answer!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "sum",
    targetNoun: "gate",
  },
  jumps: {
    id: "jumps",
    host: "roxy",
    title: "The Long Jump",
    skill: "distance",
    practice: "judging how far: a longer run-up makes a longer jump, counted in ones, twos and tens",
    instruction: "Pick a start line, zoom off the ramp and land on the right pad!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "jump",
    targetNoun: "pad",
  },
  parcels: {
    id: "parcels",
    host: "humphrey",
    title: "Parcel Post",
    skill: "compass",
    practice: "the eight points of the compass, and turning clockwise and anticlockwise",
    instruction: "Which way is the house? Drive each parcel to its mailbox!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "parcel",
    targetNoun: "house",
  },
  parking: {
    id: "parking",
    host: "daisy",
    title: "Park It!",
    skill: "place-value",
    practice: "tens and ones, ten more and one less, and doubles and halves",
    instruction: "Which bay has the answer? Drive in slowly and park neatly!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "kart",
    targetNoun: "bay",
  },
  skittles: {
    id: "skittles",
    host: "arlo",
    title: "Kart Skittles",
    skill: "number-bond",
    practice: "number bonds to ten and to twenty: how many fell, and how many are left",
    instruction: "Bump the skittles over! How many fell, and how many are left?",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "skittle",
    targetNoun: "number",
  },
  // The games of Builder's Town are played out on the building site: two in
  // the digger, and four at a machine whose big buttons Milo works.
  digging: {
    id: "digging",
    host: "digby",
    title: "Digger Dig",
    skill: "counting-on",
    practice: "counting scoops one at a time, and counting on to fill a truck of ten",
    instruction: "Scoop sand with the digger and fill the truck. Count the scoops!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "scoop",
    targetNoun: "truck",
  },
  stacking: {
    id: "stacking",
    host: "nell",
    title: "Crane Stack",
    skill: "building",
    practice: "building what is in a picture, block by block from the bottom up",
    instruction: "Swing the crane and lower the hook. Build what is in the picture!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "block",
    targetNoun: "tower",
  },
  bridging: {
    id: "bridging",
    host: "hazel",
    title: "Bridge Builder",
    skill: "length",
    practice: "measuring a gap and finding a plank just as long, or two planks that make the length together",
    instruction: "Drive to the ditch. Which plank fits across?",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "plank",
    targetNoun: "ditch",
  },
  weighing: {
    id: "weighing",
    host: "mabel",
    title: "Weighbridge",
    skill: "weighing",
    practice: "heavier, lighter and just the same: adding and taking away bricks until a scale is level",
    instruction: "Add bricks until the scale is level. Just the same!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "brick",
    targetNoun: "scale",
  },
  rolling: {
    id: "rolling",
    host: "sprout",
    title: "Ramp Roll",
    skill: "slope",
    practice: "slopes: a higher ramp rolls a barrel further, and a lower one not so far",
    instruction: "Set the ramp, then let the barrel go. Roll it into the cart!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "barrel",
    targetNoun: "cart",
  },
  piping: {
    id: "piping",
    host: "wilf",
    title: "Pipe Tunnels",
    skill: "path-joining",
    practice: "turning pieces a quarter turn at a time to join a path from one side to the other",
    instruction: "Tap the pipes to turn them. Join the tap to the fountain!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "pipe",
    targetNoun: "fountain",
  },
  // The games of Whistle Junction are played on the railway: two in the steam
  // engine, and four with big buttons.
  steaming: {
    id: "steaming",
    host: "freddie",
    title: "Loop Line Race",
    skill: "looking-ahead",
    practice: "looking ahead: slowing down in good time for a bend, and counting laps",
    instruction: "Drive round the loop. Brake for the bends, and whistle at the boards!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "lap",
    targetNoun: "line",
  },
  coupling: {
    id: "coupling",
    host: "maggie",
    title: "Tens and Ones Train",
    skill: "tens-and-ones",
    practice: "tens and ones: making any number up to 99 from coaches of ten and trucks of one",
    instruction: "A coach has ten seats, and a truck has one. Make a seat for everyone!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "seat",
    targetNoun: "train",
  },
  stopping: {
    id: "stopping",
    host: "clyde",
    title: "Stop at the Number",
    skill: "number-line",
    practice: "finding a number on a line from 0 to 100, by tens, by fives and in between",
    instruction: "Drive along the numbers. Brake in good time, and stop at the one I call!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "stop",
    targetNoun: "number",
  },
  shunting: {
    id: "shunting",
    host: "pippa",
    title: "Ten Truck Yard",
    skill: "making-ten",
    practice: "pairs of numbers that make ten, and pairs that make twenty",
    instruction: "Find the truck that goes with mine, and send it out!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "truck",
    targetNoun: "track",
  },
  chiming: {
    id: "chiming",
    host: "gilbert",
    title: "Station Clock",
    skill: "setting-clocks",
    practice: "setting the hands of a clock: o'clock, half past, quarter past and quarter to",
    instruction: "Set the clock to the time of the train. Then ring the bell!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "time",
    targetNoun: "clock",
  },
  routing: {
    id: "routing",
    host: "angus",
    title: "Plan the Route",
    skill: "planning",
    practice: "planning a route one step at a time before setting off, and trying another way round",
    instruction: "Lay an arrow for each turn of the track. Then send the train!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "arrow",
    targetNoun: "halt",
  },
  // The games of Puffin Harbour are played out in the bay and on the quay:
  // two sailed in the boat, and four with coins, crates and a tally board.
  sailing: {
    id: "sailing",
    host: "gulliver",
    title: "Harbour Regatta",
    skill: "sailing",
    practice: "following numbered buoys in order, and which way each lies by the compass",
    instruction: "Sail round the buoys in order. Follow the numbers!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "buoy",
    targetNoun: "lap",
  },
  charting: {
    id: "charting",
    host: "sylvie",
    title: "Captain's Compass",
    skill: "map",
    practice: "finding a square on a map by its letter and number, and by north, south, east and west",
    instruction: "Find the square on the chart, sail there and stop!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "square",
    targetNoun: "chart",
  },
  paying: {
    id: "paying",
    host: "lottie",
    title: "Harbour Shop",
    skill: "coin",
    practice: "making amounts with coins, using as few as can be, and giving change",
    instruction: "Put coins on the counter to make the price, then pay!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "coin",
    targetNoun: "price",
  },
  sharing: {
    id: "sharing",
    host: "winnie",
    title: "Fair Shares",
    skill: "sharing",
    practice: "sharing things out equally, and what is left over",
    instruction: "Share the crates so that every boat has the same!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "crate",
    targetNoun: "boat",
  },
  mooring: {
    id: "mooring",
    host: "hector",
    title: "Measure the Berth",
    skill: "how-long",
    practice: "measuring a length in crates laid end to end, and in smaller boxes",
    instruction: "Lay crates along the boat, end to end. How long is it?",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "crate",
    targetNoun: "boat",
  },
  tallying: {
    id: "tallying",
    host: "flora",
    title: "Tally the Catch",
    skill: "tally",
    practice: "keeping a tally in fives, and reading a picture chart",
    instruction: "Make a mark for each thing. Then read the chart!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "mark",
    targetNoun: "picture",
  },
  // The games of Dewdrop Garden: one flown on Shimmer the dragonfly, and five
  // at places of their own in the garden, worked with a few big buttons.
  skimming: {
    id: "skimming",
    host: "darcy",
    title: "Pond Laps",
    skill: "flying",
    practice: "steering in the air: left and right, up and down, forward, and looking ahead",
    instruction: "Fly round the pond through the rings of reed. Up, down and round!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "ring",
    targetNoun: "pond",
  },
  planting: {
    id: "planting",
    host: "anton",
    title: "Seed Rows",
    skill: "rows",
    practice: "equal rows and columns, counted in steps: three rows of five are five, ten, fifteen",
    instruction: "Make the rows, plant the seeds, and count them row by row!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "seed",
    targetNoun: "row",
  },
  doubling: {
    id: "doubling",
    host: "ember",
    title: "Double Dew",
    skill: "doubles",
    practice: "doubles and halves up to twenty: five and five make ten, and half of ten is five",
    instruction: "Two leaves, just the same. How many drops on both?",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "dewdrop",
    targetNoun: "leaf",
  },
  mirroring: {
    id: "mirroring",
    host: "bert",
    title: "Matching Wings",
    skill: "symmetry",
    practice: "symmetry: making one side match the other, like a picture in a mirror",
    instruction: "Paint the other wing to match, like a picture in a mirror!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "paint",
    targetNoun: "wing",
  },
  slicing: {
    id: "slicing",
    host: "barnaby",
    title: "Petal Cake",
    skill: "fractions",
    practice: "halves and quarters: equal parts of a whole, and two quarters the same as a half",
    instruction: "Slide the cutter, and cut the cake into parts that are just the same!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "slice",
    targetNoun: "cake",
  },
  drumming: {
    id: "drumming",
    host: "griff",
    title: "Beat and Rest",
    skill: "rhythm",
    practice: "beats and rests: hearing a pattern, tapping it back in time, and making one up",
    instruction: "Listen to the beat, then tap it back. Leave the rests quiet!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "beat",
    targetNoun: "drum",
  },
  hovering: {
    id: "hovering",
    host: "jett",
    title: "Hover Cup",
    skill: "gliding",
    practice: "looking ahead: turning in early for a wide, sliding bend, and hopping in time",
    instruction: "Glide round the city! Turn in early, and hop right over the canal!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "racer",
    targetNoun: "road",
  },
  coding: {
    id: "coding",
    host: "ada",
    title: "Robot Orders",
    skill: "coding",
    practice: "coding: putting orders in a row, doing them over again, and going on until something is in the way",
    instruction: "Lay the cards in a row and press Go. The robot does just what they say!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "card",
    targetNoun: "robot",
  },
  gearing: {
    id: "gearing",
    host: "gordon",
    title: "Gear Train",
    skill: "gears",
    practice: "gears: how they reach one another, which way each one turns, and how fast a small one goes round",
    instruction: "Fill the pegs with gears that touch, and then turn the handle!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "gear",
    targetNoun: "peg",
  },
  wiring: {
    id: "wiring",
    host: "greta",
    title: "Bright Sparks",
    skill: "circuits",
    practice: "circuits: a way there and back for the spark, what lets it through, and what a switch does",
    instruction: "Show the spark a way from the battery to the lamp, and back again!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "link",
    targetNoun: "gap",
  },
  beaming: {
    id: "beaming",
    host: "iris",
    title: "Bounce the Beam",
    skill: "mirrors",
    practice: "light and mirrors: how a beam goes straight on, bounces off, and is shared in two",
    instruction: "Hold an arrow to turn the mirror, and send the light to the flower!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "mirror",
    targetNoun: "flower",
  },
  sifting: {
    id: "sifting",
    host: "pascal",
    title: "Sorting Machine",
    skill: "sorting-rules",
    practice: "sorting by two rules at once, and finding out a rule by watching what it does",
    instruction: "Things that fit the rule go in the left box, all the others in the right!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "thing",
    targetNoun: "box",
  },
  // The games of Storybook Castle, all about words: two ridden on Domino the
  // pony, and four played on foot about the castle.
  galloping: {
    id: "galloping",
    host: "leo",
    title: "The Castle Gallop",
    skill: "riding",
    practice: "judging pace: easing for a bend, jumping in good time, and reading the words canter and gallop",
    instruction: "Ride round the castle on Domino. Jump in good time!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "jump",
    targetNoun: "lap",
  },
  reading: {
    id: "reading",
    host: "tabitha",
    title: "Royal Orders",
    skill: "reading",
    practice: "reading a sentence and doing what it says: under, behind, between, next to, first and then",
    instruction: "Read the order, and do what it says on Domino!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "order",
    targetNoun: "place",
  },
  spelling: {
    id: "spelling",
    host: "cordelia",
    title: "Moat Letters",
    skill: "spelling",
    practice: "spelling short words, and letters that go in pairs, like st, sh, oo and ai",
    instruction: "Spell the picture! Hop from letter to letter across the moat.",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "letter",
    targetNoun: "word",
  },
  rhyming: {
    id: "rhyming",
    host: "percy",
    title: "Rhyme Banners",
    skill: "rhyming",
    practice: "words that rhyme, the odd one out, and changing a first letter to make a new word",
    instruction: "Say the words aloud, and listen for the rhymes!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "banner",
    targetNoun: "rhyme",
  },
  telling: {
    id: "telling",
    host: "walter",
    title: "The Story Tapestry",
    skill: "story",
    practice: "putting a story in order: first, then, after that and at last",
    instruction: "Read the pictures, and hang them up in the order they happen!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "picture",
    targetNoun: "story",
  },
  shelving: {
    id: "shelving",
    host: "pandora",
    title: "The Castle Library",
    skill: "ABC-order",
    practice: "putting words in the order of the alphabet, by their first letter and then by their second",
    instruction: "Put the books on the shelf in the order of the alphabet!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "book",
    targetNoun: "shelf",
  },
  // The games of Lantern Fair: one run in a big clear ball round the marble run,
  // and five at places of their own round the lake, worked with a few big buttons.
  marbling: {
    id: "marbling",
    host: "paco",
    title: "Marble Run Laps",
    skill: "rolling",
    practice: "using a slope: rolling down makes a ball quick, and a smooth way keeps it quick",
    instruction: "Run in your ball round the marble run. Downhill makes you quick!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "ball",
    targetNoun: "run",
  },
  coasting: {
    id: "coasting",
    host: "posy",
    title: "Build the Coaster",
    skill: "heights",
    practice: "putting heights in order, and finding that nothing rolls higher than where it started",
    instruction: "Help the car over every hill, all the way to the station!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "hill",
    targetNoun: "coaster",
  },
  putting: {
    id: "putting",
    host: "kiri",
    title: "Lantern Golf",
    skill: "aiming",
    practice: "aiming: how hard to push, how a ball leaves a wall, and what a quarter turn does",
    instruction: "Take aim, and roll the glowing ball into the hole!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "ball",
    targetNoun: "hole",
  },
  tossing: {
    id: "tossing",
    host: "tulip",
    title: "Hoop Toss",
    skill: "totals",
    practice: "adding several numbers to make a total, and finding more than one way to make it",
    instruction: "Toss hoops over the pegs, and make just the number I say!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "hoop",
    targetNoun: "peg",
  },
  wheeling: {
    id: "wheeling",
    host: "wallace",
    title: "The Big Wheel",
    skill: "turns",
    practice: "parts of a turn: a quarter, a half, three quarters and a whole one, both ways round",
    instruction: "A quarter, a half, or right round? Turn the big wheel!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "turn",
    targetNoun: "wheel",
  },
  tiling: {
    id: "tiling",
    host: "nina",
    title: "Tile the Stage",
    skill: "area",
    practice: "area: fitting shapes together with no gaps, and counting the squares they cover",
    instruction: "Turn the tiles and fill the stage, with no gaps. Then count the squares!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "tile",
    targetNoun: "stage",
  },
  // The games of Skylark Airfield: four flown in Milo's plane, and two played
  // on the ground, beside the tower and beside the big cargo plane.
  zooming: {
    id: "zooming",
    host: "amelia",
    title: "Ring Race",
    skill: "air-racing",
    practice: "steering left, right, up and down, and looking ahead to the next ring",
    instruction: "Fly through the rings, round and round. Down is quick, and up is slow!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "lap",
    targetNoun: "ring",
  },
  drawing: {
    id: "drawing",
    host: "marco",
    title: "Sky Drawing",
    skill: "counting-in-threes",
    practice: "counting on in twos from an odd number, in threes and in fours",
    instruction: "Fly from puff to puff in order, and draw a picture in the sky!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "puff",
    targetNoun: "picture",
  },
  posting: {
    id: "posting",
    host: "stefan",
    title: "World Post",
    skill: "continent",
    practice: "the seven continents: their names, their shapes and an animal that lives on each",
    instruction: "Fly over the World Garden. Let each parcel down on the right continent!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "parcel",
    targetNoun: "continent",
  },
  spotting: {
    id: "spotting",
    host: "quinn",
    title: "Photo Flight",
    skill: "bird's-eye-view",
    practice: "what things look like from straight above, as they do on a plan",
    instruction: "Look at the photo. Find the same thing down below, and take its picture!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "photo",
    targetNoun: "place",
  },
  landing: {
    id: "landing",
    host: "yasmin",
    title: "High and Low",
    skill: "hundreds",
    practice: "numbers in hundreds up to 1,000: the lowest, the highest and the one in between",
    instruction: "Each plane flies as high as its number. Call down the one I ask for!",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "plane",
    targetNoun: "runway",
  },
  balancing: {
    id: "balancing",
    host: "rufus",
    title: "Level Load",
    skill: "balance",
    practice: "balance: a crate further out counts for more than one close in",
    instruction: "Load the crates so that the big plane stands level. Near in, or far out?",
    rounds: PUZZLE_ROUNDS,
    itemNoun: "crate",
    targetNoun: "plane",
  },
};

/** The game a friend hosts, if any. */
export function minigameOfHost(npc: NpcId): PuzzleId | null {
  for (const game of Object.values(MINIGAMES)) {
    if (game.host === npc) return game.id;
  }
  return null;
}

/** `each` items of every kind, with ids like "berry-red-2". */
function itemsOf(noun: string, kinds: readonly string[], each: number): { id: string; kind: string }[] {
  return kinds.flatMap((kind) => Array.from({ length: each }, (_, i) => ({ id: `${noun}-${kind}-${i + 1}`, kind })));
}

/**
 * One of Coral's rows: the pattern repeated along the row, with the last place
 * left open. `missing` is the shell that belongs there; the pattern's other
 * letters become other shells.
 */
function patternRow(pattern: string, missing: ShellKind, rng: Rng): SortTarget {
  const lastLetter = pattern[(PATTERN_PLACES - 1) % pattern.length];
  const others = shuffle(rng, SHELL_KINDS.filter((shell) => shell !== missing));
  const shellOf = new Map<string, ShellKind>([[lastLetter, missing]]);
  for (const letter of pattern) {
    if (!shellOf.has(letter)) shellOf.set(letter, others[shellOf.size - 1]);
  }
  const row = Array.from({ length: PATTERN_PLACES }, (_, place) => shellOf.get(pattern[place % pattern.length])!);
  return { id: `row-${missing}`, kind: missing, shows: row.slice(0, -1) };
}

/** One of Mango's leaves: two piles that make `sum` together. */
function coconutLeaf(sum: SumKind, oneMore: boolean, rng: Rng): SortItem {
  const total = Number(sum);
  const splits: [number, number][] = [];
  for (let left = 1; left <= BIGGEST_PILE; left++) {
    const right = total - left;
    if (right < 1 || right > BIGGEST_PILE) continue;
    if (oneMore && left !== 1 && right !== 1) continue;
    splits.push([left, right]);
  }
  const [left, right] = pick(rng, splits);
  return { id: `leaf-${sum}`, kind: sum, shows: [String(left), String(right)] };
}

/**
 * One of Rosie's rows: four numbers that follow one another, with `missing`
 * left out. A row that counts backwards starts with its highest number.
 */
function numberRow(missing: number, highest: number, backward: boolean, firstPlaceOpen: boolean, rng: Rng): SortTarget {
  const starts: number[] = [];
  for (let start = Math.max(1, missing - SEQUENCE_PLACES + 1); start <= Math.min(missing, highest - SEQUENCE_PLACES + 1); start++) {
    const run = Array.from({ length: SEQUENCE_PLACES }, (_, i) => start + i);
    if (backward) run.reverse();
    if (firstPlaceOpen || run[0] !== missing) starts.push(start);
  }
  const start = pick(rng, starts);
  const run = Array.from({ length: SEQUENCE_PLACES }, (_, i) => start + i);
  if (backward) run.reverse();
  return {
    id: `row-${missing}`,
    kind: String(missing),
    shows: run.map((n) => (n === missing ? SEQUENCE_GAP : String(n))),
  };
}

/** The numbers that can be left out of a row: every one that leaves the row a place to put it. */
function missingNumbers(highest: number, firstPlaceOpen: boolean): number[] {
  const numbers: number[] = [];
  // Without the first place, the lowest number of the lowest row can never be the open one.
  for (let n = firstPlaceOpen ? 1 : 2; n <= highest; n++) numbers.push(n);
  return numbers;
}

/**
 * The eggs of one of Stella's rounds. First three that share nothing, so the
 * colour alone tells them apart. Then two colours with the same two patterns,
 * so a child has to look at both. At last five of the nine, with every colour
 * and every pattern among them.
 */
function eggsFor(index: number, rng: Rng): EggKind[] {
  const colors = shuffle(rng, EGG_COLORS);
  const patterns = shuffle(rng, EGG_PATTERNS);
  const egg = (color: number, pattern: number): EggKind => `${colors[color]}-${patterns[pattern]}`;
  const allDifferent = [egg(0, 0), egg(1, 1), egg(2, 2)];
  if (index === 0) return allDifferent;
  if (index === 1) return [egg(0, 0), egg(0, 1), egg(1, 0), egg(1, 1)];
  const others = shuffle(rng, [egg(0, 1), egg(0, 2), egg(1, 0), egg(1, 2), egg(2, 0), egg(2, 1)]);
  return [...allDifferent, ...others.slice(0, 2)];
}

/** One of Benny's branches: it had some leaves, he ate a few, and `left` are still on it. */
function nibbledBranch(left: LeftKind, mostEaten: number, rng: Rng): SortItem {
  const bites: number[] = [];
  for (let eaten = 1; eaten <= mostEaten; eaten++) {
    if (Number(left) + eaten <= MOST_LEAVES) bites.push(eaten);
  }
  const eaten = pick(rng, bites);
  return { id: `branch-${left}`, kind: left, shows: [String(Number(left) + eaten), String(eaten)] };
}

/** One of Annie's palettes: the two paints that make `makes`, either way round. */
function palette(makes: MixKind, rng: Rng): SortItem {
  const [first, second] = MIX_RECIPES[makes];
  return { id: `palette-${makes}`, kind: makes, shows: rng() < 0.5 ? [first, second] : [second, first] };
}

/**
 * One of Fern's rows: the stages of a life cycle in order, with the stage at
 * `open` left out. The picture of that stage is the one that belongs there.
 */
function growingRow(cycle: LifeCycleKind, open: number): SortTarget {
  const stages = LIFE_CYCLES[cycle];
  return {
    id: `row-${stages[open]}`,
    kind: stages[open],
    shows: stages.map((stage, place) => (place === open ? SEQUENCE_GAP : stage)),
  };
}

/**
 * The hours of one of Sasha's rounds. First the four whose hands stand in a
 * line or a corner; then any, with the short hands two hours apart at least;
 * and at last hours that follow one another, which look the most alike.
 */
function clockHours(index: number, count: number, rng: Rng): HourKind[] {
  if (index === 0) return shuffle(rng, QUARTER_HOURS).slice(0, count);
  if (index === 1) {
    const hours: HourKind[] = [];
    for (const hour of shuffle(rng, CLOCK_HOURS)) {
      if (hours.length < count && hours.every((other) => hoursApart(hour, other) >= 2)) hours.push(hour);
    }
    return hours;
  }
  // They may go on past twelve to one, the way the hand does.
  const first = randInt(rng, 0, CLOCK_HOURS.length - 1);
  return Array.from({ length: count }, (_, i) => CLOCK_HOURS[(first + i) % CLOCK_HOURS.length]);
}

/** The shape `places` on from the one a row begins with, going round the month. */
function phaseAt(start: number, place: number): PhaseKind {
  return MOON_PHASES[(start + place) % MOON_PHASES.length];
}

/** The same shape lit on the other side. The new moon and the full moon are their own. */
function mirrorPhase(kind: PhaseKind): PhaseKind {
  return MOON_PHASES[(MOON_PHASES.length - MOON_PHASES.indexOf(kind)) % MOON_PHASES.length];
}

/**
 * Which place to leave open in each of Luna's rows, so that every row is
 * missing a different shape, and so that no two missing shapes mirror each
 * other where `mirrors` says they must not. Every row has more shapes to
 * choose from than the rows before it can take away, so there is always a way.
 */
function openPlaces(starts: readonly number[], firstPlaceOpen: boolean, mirrors: boolean, rng: Rng): number[] {
  const taken: PhaseKind[] = [];
  const choose = (row: number): number[] | null => {
    if (row === starts.length) return [];
    const places = Array.from({ length: SEQUENCE_PLACES }, (_, place) => place).filter((place) => firstPlaceOpen || place > 0);
    for (const place of shuffle(rng, places)) {
      const missing = phaseAt(starts[row], place);
      if (taken.includes(missing) || (!mirrors && taken.includes(mirrorPhase(missing)))) continue;
      taken.push(missing);
      const rest = choose(row + 1);
      taken.pop();
      if (rest) return [place, ...rest];
    }
    return null;
  };
  return choose(0) ?? starts.map(() => SEQUENCE_PLACES - 1);
}

/** One of Luna's rows: four shapes of the moon that follow one another, with the one at `open` left out. */
function phaseRow(start: number, open: number): SortTarget {
  const missing = phaseAt(start, open);
  return {
    id: `row-${missing}`,
    kind: missing,
    shows: Array.from({ length: SEQUENCE_PLACES }, (_, place) => (place === open ? SEQUENCE_GAP : phaseAt(start, place))),
  };
}

/** Builds one round. `level` is 1-based and clamped to the playable range. */
/**
 * Polly's trays for one round: for every sign, two trays that belong by it,
 * no two alike. A tray shows its starfish and its shells, in that order.
 */
function moreTrays(index: number, rng: Rng): SortItem[] {
  const { kinds, least, most, apart } = MORE_ROUNDS[index];
  /** Every pair of a bigger and a smaller heap the round allows. */
  const uneven: [number, number][] = [];
  for (let small = least; small <= most; small++) {
    for (let big = small + apart[0]; big <= Math.min(most, small + apart[1]); big++) uneven.push([big, small]);
  }
  const even: [number, number][] = [];
  // Heaps of one are the same at a glance: just as many starts at two.
  for (let each = Math.max(2, least); each <= most; each++) even.push([each, each]);
  const trays: SortItem[] = [];
  for (const kind of kinds) {
    const pairs = shuffle(rng, kind === "same" ? even : uneven).slice(0, TRAYS_PER_SIGN);
    for (const [big, small] of pairs) {
      const [starfish, shells] = kind === "shells" ? [small, big] : [big, small];
      trays.push({ id: `tray-${starfish}-${shells}`, kind, shows: [String(starfish), String(shells)] });
    }
  }
  return trays;
}

export function buildRound(game: MatPuzzleId, level: number, rng: Rng): SortRound {
  const index = Math.max(0, Math.min(PUZZLE_ROUNDS - 1, Math.floor(level) - 1));
  switch (game) {
    case "colors": {
      const kinds = COLOR_ROUNDS[index];
      return {
        targets: shuffle(rng, kinds.map((kind) => ({ id: `basket-${kind}`, kind }))),
        items: shuffle(rng, itemsOf("berry", kinds, BERRIES_PER_COLOR)),
      };
    }
    case "shapes": {
      const kinds = SHAPE_ROUNDS[index];
      return {
        targets: shuffle(rng, kinds.map((kind) => ({ id: `hole-${kind}`, kind }))),
        items: shuffle(rng, kinds.map((kind) => ({ id: `block-${kind}`, kind }))),
      };
    }
    case "counting": {
      const kinds = NUMBER_ROUNDS[index];
      return {
        // The number tiles lie in a mixed-up row, so the answer is never simply "left to right".
        targets: shuffle(rng, kinds.map((kind) => ({ id: `number-${kind}`, kind }))),
        items: shuffle(rng, kinds.map((kind) => ({ id: `plate-${kind}`, kind }))),
      };
    }
    case "sizes": {
      const { kinds, each } = SIZE_ROUNDS[index];
      return {
        targets: shuffle(rng, kinds.map((kind) => ({ id: `bucket-${kind}`, kind }))),
        items: shuffle(rng, itemsOf("fish", kinds, each)),
      };
    }
    case "patterns": {
      const patterns = shuffle(rng, PATTERN_ROUNDS[index]);
      // Every row is missing a different shell, so each loose shell has exactly one home.
      const missing = shuffle(rng, SHELL_KINDS).slice(0, patterns.length);
      return {
        targets: patterns.map((pattern, i) => patternRow(pattern, missing[i], rng)),
        items: shuffle(rng, missing.map((kind) => ({ id: `shell-${kind}`, kind }))),
      };
    }
    case "adding": {
      const sums = SUM_ROUNDS[index];
      return {
        targets: shuffle(rng, sums.map((kind) => ({ id: `total-${kind}`, kind }))),
        // The first round only ever adds one more.
        items: shuffle(rng, sums.map((sum) => coconutLeaf(sum, index === 0, rng))),
      };
    }
    case "letters": {
      // First A, B and C. Then four letters that are new, and at last five from all of them.
      const others = LETTER_KINDS.filter((letter) => !FIRST_LETTERS.includes(letter));
      const pool = index === 0 ? FIRST_LETTERS : index === 1 ? others : LETTER_KINDS;
      const kinds = shuffle(rng, pool).slice(0, LETTER_ROUNDS[index]);
      return {
        targets: kinds.map((kind) => ({ id: `card-${kind}`, kind })),
        items: shuffle(rng, kinds.map((kind) => ({ id: `thing-${LETTER_THINGS[kind]}`, kind, shows: [LETTER_THINGS[kind]] }))),
      };
    }
    case "sequence": {
      const { rows, highest, backward, firstPlaceOpen } = SEQUENCE_ROUNDS[index];
      // Every row is missing a different number, so each loose pumpkin has exactly one home.
      const missing = shuffle(rng, missingNumbers(highest, firstPlaceOpen || backward > 0)).slice(0, rows);
      // Which of the rows count backwards.
      const countsDown = shuffle(rng, missing.map((_, i) => i < backward));
      return {
        targets: missing.map((n, i) => numberRow(n, highest, countsDown[i], firstPlaceOpen, rng)),
        items: shuffle(rng, missing.map((n) => ({ id: `pumpkin-${n}`, kind: String(n) }))),
      };
    }
    case "halves": {
      const eggs = eggsFor(index, rng);
      return {
        targets: shuffle(rng, eggs.map((kind) => ({ id: `bottom-${kind}`, kind }))),
        items: shuffle(rng, eggs.map((kind) => ({ id: `top-${kind}`, kind }))),
      };
    }
    case "shadows": {
      const dinos = DINO_KINDS.slice(0, DINO_ROUNDS[index]);
      // In the last round the shadows face the other way, so the shape itself has to be looked at.
      const shows = index === PUZZLE_ROUNDS - 1 ? [SHADOW_TURNED] : undefined;
      return {
        targets: shuffle(rng, dinos.map((kind) => (shows ? { id: `shadow-${kind}`, kind, shows } : { id: `shadow-${kind}`, kind }))),
        items: shuffle(rng, dinos.map((kind) => ({ id: `dino-${kind}`, kind }))),
      };
    }
    case "subtracting": {
      const { left, mostEaten } = TAKE_AWAY_ROUNDS[index];
      return {
        targets: shuffle(rng, left.map((kind) => ({ id: `left-${kind}`, kind }))),
        items: shuffle(rng, left.map((kind) => nibbledBranch(kind, mostEaten, rng))),
      };
    }
    case "mixing": {
      const colors = MIX_ROUNDS[index];
      return {
        targets: shuffle(rng, colors.map((kind) => ({ id: `pot-${kind}`, kind }))),
        items: shuffle(rng, colors.map((kind) => palette(kind, rng))),
      };
    }
    case "heights": {
      const heights = HEIGHT_ROUNDS[index];
      return {
        // The trees stand in a mixed-up line, so the answer is never simply "shortest first".
        targets: shuffle(rng, heights.map((kind) => ({ id: `tree-${kind}`, kind }))),
        items: shuffle(rng, heights.map((kind) => ({ id: `giraffe-${kind}`, kind }))),
      };
    }
    case "fives": {
      const needs = TRAY_ROUNDS[index];
      return {
        // A tray shows the melons already in it; it belongs with the plate of as many as it still needs.
        targets: shuffle(rng, needs.map((kind) => ({ id: `tray-${kind}`, kind, shows: [String(TRAY_HOLES - Number(kind))] }))),
        items: shuffle(rng, needs.map((kind) => ({ id: `melons-${kind}`, kind }))),
      };
    }
    case "tracks": {
      const animals = TRACK_ANIMALS.slice(0, TRACK_ROUNDS[index]);
      return {
        targets: shuffle(rng, animals.map((kind) => ({ id: `tracks-${kind}`, kind }))),
        items: shuffle(rng, animals.map((kind) => ({ id: `animal-${kind}`, kind }))),
      };
    }
    case "solids": {
      const solids = SOLID_KINDS.slice(0, SOLID_ROUNDS[index]);
      return {
        targets: shuffle(rng, solids.map((kind) => ({ id: `thing-${kind}`, kind, shows: [SOLID_THINGS[kind]] }))),
        items: shuffle(rng, solids.map((kind) => ({ id: `block-${kind}`, kind }))),
      };
    }
    case "opposites": {
      const { oneThing, twoThings } = OPPOSITE_ROUNDS[index];
      const pairs = [...shuffle(rng, ONE_THING_PAIRS).slice(0, oneThing), ...shuffle(rng, TWO_THING_PAIRS).slice(0, twoThings)];
      // Which side of each pair is on the card: the picture shows the other one.
      const sides = pairs.map((kind) => (rng() < 0.5 ? [...OPPOSITE_PAIRS[kind]] : [...OPPOSITE_PAIRS[kind]].reverse()));
      return {
        targets: shuffle(rng, pairs.map((kind, i) => ({ id: `card-${kind}`, kind, shows: [sides[i][0]] }))),
        items: shuffle(rng, pairs.map((kind, i) => ({ id: `picture-${kind}`, kind, shows: [sides[i][1]] }))),
      };
    }
    case "weather": {
      const { weathers, each } = WEATHER_ROUNDS[index];
      const kinds = WEATHER_KINDS.slice(0, weathers);
      const things = kinds.flatMap((weather) => WEATHER_THING_KINDS.filter((thing) => WEATHER_THINGS[thing] === weather).slice(0, each));
      return {
        targets: shuffle(rng, kinds.map((kind) => ({ id: `weather-${kind}`, kind }))),
        items: shuffle(rng, things.map((thing) => ({ id: `thing-${thing}`, kind: WEATHER_THINGS[thing], shows: [thing] }))),
      };
    }
    case "growing": {
      const { rows, open } = GROWING_ROUNDS[index];
      // A row for each life cycle, and in a round of four rows one of them again.
      const cycles = shuffle(rng, [...LIFE_CYCLE_KINDS, ...shuffle(rng, LIFE_CYCLE_KINDS)].slice(0, rows));
      // A life cycle shown twice leaves a different stage out each time, so each picture has exactly one home.
      const leftOut = new Map<LifeCycleKind, number[]>();
      const targets = cycles.map((cycle) => {
        const taken = leftOut.get(cycle) ?? [];
        const place = pick(rng, open.filter((p) => !taken.includes(p)));
        leftOut.set(cycle, [...taken, place]);
        return growingRow(cycle, place);
      });
      return {
        targets,
        items: shuffle(rng, targets.map((row) => ({ id: `picture-${row.kind}`, kind: row.kind }))),
      };
    }
    case "clocks": {
      const hours = clockHours(index, CLOCK_ROUNDS[index], rng);
      return {
        targets: shuffle(rng, hours.map((kind) => ({ id: `clock-${kind}`, kind }))),
        items: shuffle(rng, hours.map((kind) => ({ id: `number-${kind}`, kind }))),
      };
    }
    case "phases": {
      const { rows, firstPlaceOpen, mirrors } = PHASE_ROUNDS[index];
      // Each row shows a different stretch of the month, as long as there are stretches left to choose from.
      const starts: number[] = [];
      for (const from of rows) {
        const fresh = from.filter((start) => !starts.includes(start));
        starts.push(pick(rng, fresh.length > 0 ? fresh : from));
      }
      const mixed = shuffle(rng, starts);
      const open = openPlaces(mixed, firstPlaceOpen, mirrors, rng);
      const targets = mixed.map((start, row) => phaseRow(start, open[row]));
      return {
        targets,
        items: shuffle(rng, targets.map((row) => ({ id: `moon-${row.kind}`, kind: row.kind }))),
      };
    }
    case "arrows": {
      const { straight, slanted } = ARROW_ROUNDS[index];
      const ways = [...shuffle(rng, STRAIGHT_WAYS).slice(0, straight), ...shuffle(rng, SLANTED_WAYS).slice(0, slanted)];
      return {
        targets: shuffle(rng, ways.map((kind) => ({ id: `card-${kind}`, kind }))),
        items: shuffle(rng, ways.map((kind) => ({ id: `arrow-${kind}`, kind }))),
      };
    }
    case "teens": {
      const { low, lower, higher } = TEEN_ROUNDS[index];
      const numbers = [
        ...shuffle(rng, TEEN_NUMBERS.filter((number) => Number(number) <= low)).slice(0, lower),
        ...shuffle(rng, TEEN_NUMBERS.filter((number) => Number(number) > low)).slice(0, higher),
      ];
      return {
        // The number tiles lie in a mixed-up row, so the answer is never simply "left to right".
        targets: shuffle(rng, numbers.map((kind) => ({ id: `number-${kind}`, kind }))),
        // A card shows a full frame of ten, and the stars to count on from it.
        items: shuffle(
          rng,
          numbers.map((kind) => ({ id: `stars-${kind}`, kind, shows: [String(FRAME_STARS), String(Number(kind) - FRAME_STARS)] })),
        ),
      };
    }
    case "lowercase": {
      const [b, d] = MIRROR_CAPITALS;
      const others = CAPITAL_KINDS.filter((letter) => !EASY_CAPITALS.includes(letter));
      let letters: CapitalKind[];
      if (index === 0) letters = shuffle(rng, EASY_CAPITALS);
      // Of b and d, the second round has one at most: whichever comes later in the shuffle is left out.
      else if (index === 1) letters = shuffle(rng, others).filter((letter, i, all) => !(MIRROR_CAPITALS.includes(letter) && all.indexOf(letter === b ? d : b) < i));
      // The last round has both, and three more from all the rest.
      else letters = [b, d, ...shuffle(rng, CAPITAL_KINDS.filter((letter) => !MIRROR_CAPITALS.includes(letter)))];
      const kinds = letters.slice(0, CAPITAL_ROUNDS[index]);
      return {
        targets: shuffle(rng, kinds.map((kind) => ({ id: `card-${kind}`, kind }))),
        items: shuffle(rng, kinds.map((kind) => ({ id: `small-${SMALL_LETTERS[kind]}`, kind, shows: [SMALL_LETTERS[kind]] }))),
      };
    }
    case "floating": {
      const each = FLOAT_ROUNDS[index];
      const things = FLOAT_KINDS.flatMap((kind) => FLOAT_THING_KINDS.filter((thing) => FLOAT_THINGS[thing] === kind).slice(0, each));
      return {
        targets: shuffle(rng, FLOAT_KINDS.map((kind) => ({ id: `place-${kind}`, kind }))),
        items: shuffle(rng, things.map((thing) => ({ id: `thing-${thing}`, kind: FLOAT_THINGS[thing], shows: [thing] }))),
      };
    }
    case "twos": {
      const numbers = PAIR_ROUNDS[index];
      return {
        // The number tiles lie in a mixed-up row, so the answer is never simply "left to right".
        targets: shuffle(rng, numbers.map((kind) => ({ id: `number-${kind}`, kind }))),
        // A tray shows its pearls in pairs: half as many pairs as the number it belongs on.
        items: shuffle(rng, numbers.map((kind) => ({ id: `pairs-${kind}`, kind, shows: [String(Number(kind) / 2)] }))),
      };
    }
    case "ordinals": {
      const { racers, cards } = RACE_ROUNDS[index];
      const inRace = RACE_PLACES.slice(0, racers);
      // The last fish always has a card: its place is the newest word. The other cards are picked from the rest.
      const last = inRace[inRace.length - 1];
      const places = cards >= racers ? inRace : [last, ...shuffle(rng, inRace.slice(0, -1)).slice(0, cards - 1)];
      return {
        // Every card shows the whole race with one fish in orange: its kind is the place that fish is in.
        targets: shuffle(rng, places.map((kind) => ({ id: `race-${kind}`, kind, shows: [String(racers)] }))),
        items: shuffle(rng, places.map((kind) => ({ id: `rosette-${kind}`, kind }))),
      };
    }
    case "comparing": {
      const { kinds } = MORE_ROUNDS[index];
      return {
        targets: shuffle(rng, kinds.map((kind) => ({ id: `sign-${kind}`, kind }))),
        items: shuffle(rng, moreTrays(index, rng)),
      };
    }
  }
}

/** What is said first when a piece is in its place. "Great job!" and "You did it!" are kept for the end of a round. */
export const CHEERS = ["Yes!", "Wonderful!", "Just right!", "Hooray!", "That fits!", "Lovely!", "Good eyes!"] as const;
/** The short ones, for a line that is long already. */
const SHORT_CHEERS = ["Yes!", "Lovely!", "Hooray!"] as const;

/** One of `cheers`, but not the one that `last` began with. */
function cheerAfter(cheers: readonly string[], last: string, rng: Rng): string {
  return pick(rng, cheers.filter((cheer) => !last.startsWith(cheer)));
}

const NUMBER_WORDS: Record<string, string> = {
  "0": "zero",
  "1": "one",
  "2": "two",
  "3": "three",
  "4": "four",
  "5": "five",
  "6": "six",
  "7": "seven",
  "8": "eight",
  "9": "nine",
  "10": "ten",
  "11": "eleven",
  "12": "twelve",
  "13": "thirteen",
  "14": "fourteen",
  "15": "fifteen",
  "16": "sixteen",
  "17": "seventeen",
  "18": "eighteen",
  "19": "nineteen",
  "20": "twenty",
};

/** A pattern is easiest to hear when it is said by its colours. Each shell has its own. */
export const SHELL_COLOR_WORDS: Record<ShellKind, string> = {
  fan: "pink",
  starfish: "orange",
  snail: "blue",
  cone: "purple",
};

/** What gives each dinosaur's outline away: the thing to look for in its shadow. */
const DINO_SIGNS: Record<DinoKind, { name: string; has: string }> = {
  brontosaurus: { name: "A brontosaurus", has: "a very long neck" },
  stegosaurus: { name: "A stegosaurus", has: "plates on its back" },
  trex: { name: "A T-rex", has: "a big head and tiny arms" },
  triceratops: { name: "A triceratops", has: "three horns" },
  ankylosaurus: { name: "An ankylosaurus", has: "a club on its tail" },
};

function dinoSign(kind: string): { name: string; has: string } {
  return DINO_SIGNS[kind as DinoKind] ?? { name: "This dinosaur", has: "a shape of its own" };
}

/**
 * What each animal is called, what its feet are like, and what its footprints
 * show: the last is said after a wrong try, and names neither animal.
 */
const TRACK_SIGNS: Record<TrackKind, { name: string; feet: string; prints: string }> = {
  elephant: { name: "an elephant", feet: "An elephant has big round feet", prints: "These prints are big and round" },
  duck: { name: "a duck", feet: "A duck has webbed feet", prints: "These prints are webbed, with three toes" },
  zebra: { name: "a zebra", feet: "A zebra has one round hoof on each foot", prints: "These hoof prints are round" },
  hippo: { name: "a hippo", feet: "A hippo has four toes on each foot", prints: "These prints have four toes" },
  giraffe: { name: "a giraffe", feet: "A giraffe has hooves split in two", prints: "These hoof prints are split in two" },
};

function trackSign(kind: string): { name: string; feet: string; prints: string } {
  return TRACK_SIGNS[kind as TrackKind] ?? { name: "an animal", feet: "Every animal has feet of its own", prints: "These prints have a shape of their own" };
}

/** "a cylinder", "an ..."; every shape of Mika's begins with a consonant. */
function solidThing(kind: string): string {
  return SOLID_THINGS[kind as SolidKind] ?? "thing";
}

/** How many melons a tray already holds: what it shows, or else what its kind leaves room for. */
function melonsIn(kind: string, shows: readonly string[] | undefined): number {
  const shown = Number(shows?.[0]);
  return Number.isInteger(shown) ? shown : TRAY_HOLES - Number(kind);
}

function mixWord(kind: string): string {
  return MIX_WORDS[kind as MixKind] ?? kind;
}

/** "pink, blue, pink" for a row of shells. */
function chant(shells: readonly string[]): string {
  return shells.map((shell) => SHELL_COLOR_WORDS[shell as ShellKind] ?? shell).join(", ");
}

/** "Two, four, six" for 6: counting in twos aloud is how it sticks. */
function countInTwos(kind: string): string {
  const words = PAIR_NUMBERS.filter((number) => Number(number) <= Number(kind)).map((number) => NUMBER_WORDS[number]);
  return capitalize(words.join(", "));
}

/** "First, second, third" for the third place: counted from the flag, the way a child counts along the card. */
function countPlaces(kind: string): string {
  const words = RACE_PLACES.filter((place) => Number(place) <= Number(kind)).map((place) => PLACE_WORDS[place]);
  return capitalize(words.join(", "));
}

/** "three starfish and one shell": what a tray holds. Starfish are starfish however many there are. */
function heaps(starfish: number, shells: number): string {
  return `${NUMBER_WORDS[String(starfish)]} starfish and ${NUMBER_WORDS[String(shells)]} ${shells === 1 ? "shell" : "shells"}`;
}

/** What was picked up and where it was put down. */
export interface PlacementDetail {
  itemKind: string;
  targetKind: string;
  itemShows?: readonly string[];
  targetShows?: readonly string[];
  /** What was said of the last piece that found its place, so that the same cheer never comes twice running. */
  lastPraise?: string;
}

/** "One, two, three" for 3: counting aloud is how the number sticks. */
function countUpTo(kind: string): string {
  const words = Object.keys(NUMBER_WORDS)
    .filter((n) => Number(n) >= 1 && Number(n) <= Number(kind))
    .map((n) => NUMBER_WORDS[n]);
  return capitalize(words.join(", "));
}

/** "Three, four, five, six" for a row of numbers. The open place is said as `gap`. */
function countAlong(shows: readonly string[], gap: string): string {
  return capitalize(shows.map((shown) => (shown === SEQUENCE_GAP ? gap : (NUMBER_WORDS[shown] ?? shown))).join(", "));
}

/** "Egg, caterpillar, chrysalis, butterfly" for a row of growing things. The open place is said as `gap`. */
function growAlong(shows: readonly string[], gap: string): string {
  return capitalize(shows.map((shown) => (shown === SEQUENCE_GAP ? gap : shown)).join(", "));
}

/**
 * Which way the moon is going along a row of moons, `missing` being the shape
 * that belongs in its open place. Nothing for a row that is no stretch of the
 * moon's month.
 */
function moonTrend(shows: readonly string[], missing: string): { whole: string; hint: string } | null {
  const row = shows.map((shown) => (shown === SEQUENCE_GAP ? missing : shown));
  const start = MOON_PHASES.indexOf(row[0] as PhaseKind);
  if (start < 0 || row.some((shown, place) => shown !== phaseAt(start, place))) return null;
  return PHASE_TRENDS[start];
}

/**
 * What is said the moment a piece is picked up, or null where naming the
 * piece would give the answer away. Sadie's things are named, because the
 * word is what the first letter belongs to; Rosie's pumpkins and Sasha's
 * numbers are read out, for children who cannot read numerals yet. Benny's
 * branches and Annie's palettes say what they show, and leave the answer to
 * the child; so do Cleo's pictures, Toby's things and Fern's growing things,
 * Luna's moons, Cosmo's arrows and Nova's cards of stars. Dusty's small
 * letters stay unnamed: the name of a letter is the answer. Otis's things
 * are named, Opal's trays say their pairs, Della's rosettes their place and
 * Polly's trays their two heaps.
 */
export function pickUpLine(game: PuzzleId, item: Pick<SortItem, "kind" | "shows">): string | null {
  switch (game) {
    case "letters":
      return item.shows?.[0] ? capitalize(item.shows[0]) : null;
    case "sequence":
      return NUMBER_WORDS[item.kind] ? capitalize(NUMBER_WORDS[item.kind]) : null;
    case "subtracting": {
      const [had, eaten] = (item.shows ?? []).map((shown) => NUMBER_WORDS[shown]);
      return had && eaten ? `${capitalize(had)} take away ${eaten}…` : null;
    }
    case "mixing": {
      const [first, second] = item.shows ?? [];
      return first && second ? `${capitalize(first)} and ${second}…` : null;
    }
    case "tracks":
      // The animal's name, for children who do not know a hippo yet. Its footprints are left to find.
      return TRACK_SIGNS[item.kind as TrackKind] ? `${capitalize(trackSign(item.kind).name)}…` : null;
    case "solids":
      // The word for the shape, heard while the block is in hand.
      return SOLID_THINGS[item.kind as SolidKind] ? `A ${item.kind}…` : null;
    case "opposites": {
      // The word for what the picture shows. Its opposite is left to find.
      const picture = OPPOSITE_PICTURES[item.shows?.[0] as OppositeSide];
      return picture ? `${capitalize(picture)}…` : null;
    }
    case "weather": {
      const thing = WEATHER_THING_NAMES[item.shows?.[0] as WeatherThing];
      return thing ? `${capitalize(thing)}…` : null;
    }
    case "growing":
      return STAGE_NAMES[item.kind as StageKind] ? `${capitalize(STAGE_NAMES[item.kind as StageKind])}…` : null;
    case "clocks":
      // Read out for children who cannot read numerals yet.
      return (CLOCK_HOURS as readonly string[]).includes(item.kind) ? `${capitalize(NUMBER_WORDS[item.kind])} o'clock…` : null;
    case "phases":
      // The word for the shape. Where it comes in the month is left to find.
      return PHASE_NAMES[item.kind as PhaseKind] ? `${capitalize(PHASE_NAMES[item.kind as PhaseKind])}…` : null;
    case "arrows":
      // The word for the way, heard while the arrow is in hand.
      return WAY_WORDS[item.kind as WayKind] ? `This arrow points ${WAY_WORDS[item.kind as WayKind].drives}…` : null;
    case "teens": {
      // Ten and how many more: the number they make is left to the child.
      const [ten, more] = (item.shows ?? []).map((shown) => NUMBER_WORDS[shown]);
      return ten && more ? `${capitalize(ten)} and ${more}…` : null;
    }
    case "floating": {
      // The word for the thing. Where it ends up is left to the child.
      const thing = FLOAT_THING_NAMES[item.shows?.[0] as FloatThing];
      return thing ? `${capitalize(thing)}…` : null;
    }
    case "twos": {
      // How many pairs there are: the number they make is left to the child.
      const pairs = NUMBER_WORDS[item.shows?.[0] ?? ""];
      if (!pairs) return null;
      return `${capitalize(pairs)} ${item.shows?.[0] === "1" ? "pair" : "pairs"}…`;
    }
    case "ordinals":
      // Read out for children who cannot read "1st" or "3rd" yet.
      return PLACE_WORDS[item.kind as PlaceKind] ? `${capitalize(PLACE_WORDS[item.kind as PlaceKind])} place…` : null;
    case "comparing": {
      // Both heaps, counted. Which is more is left to the child.
      const [starfish, shells] = (item.shows ?? []).map(Number);
      return starfish && shells ? `${capitalize(heaps(starfish, shells))}…` : null;
    }
    default:
      return null;
  }
}

/**
 * A short spoken line for a placement. Wrong tries are never scolded: the
 * line simply names what the child picked, which is how they learn it.
 */
export function feedbackLine(
  game: MatPuzzleId,
  result: Exclude<PlaceResult, "ignored">,
  detail: PlacementDetail,
  rng: Rng = Math.random,
): string {
  if (result === "correct") {
    const cheer = cheerAfter(CHEERS, detail.lastPraise ?? "", rng);
    switch (game) {
      case "colors":
        return `${cheer} ${capitalize(detail.itemKind)} goes with ${detail.targetKind}!`;
      case "shapes":
        return `${cheer} That is a ${detail.itemKind}!`;
      case "counting":
        return detail.itemKind === "1"
          ? `${cheer} One berry!`
          : `${cheer} ${capitalize(NUMBER_WORDS[detail.itemKind])} berries! ${countUpTo(detail.itemKind)}.`;
      case "sizes":
        return `${cheer} A ${detail.itemKind} fish for the ${detail.targetKind} bucket!`;
      case "patterns":
        // The whole row, said aloud: hearing it repeat is how a pattern sticks.
        return `${cheer} ${capitalize(chant([...(detail.targetShows ?? []), detail.itemKind]))}!`;
      case "adding": {
        const [left, right] = detail.itemShows ?? [];
        const total = NUMBER_WORDS[detail.itemKind];
        return left && right
          ? `${cheer} ${capitalize(NUMBER_WORDS[left])} and ${NUMBER_WORDS[right]} make ${total}!`
          : `${cheer} That makes ${total}!`;
      }
      case "letters": {
        const thing = detail.itemShows?.[0];
        return thing ? `${cheer} ${detail.targetKind} is for ${thing}!` : `${cheer} That is the letter ${detail.targetKind}!`;
      }
      case "sequence":
        // The whole row, counted aloud with the missing number in its place.
        return `${cheer} ${countAlong(detail.targetShows ?? [], NUMBER_WORDS[detail.itemKind] ?? detail.itemKind)}!`;
      case "halves": {
        const { color, pattern } = eggLook(detail.itemKind);
        return `${cheer} ${capitalize(color)} with ${pattern}! Two halves make one egg!`;
      }
      case "shadows": {
        const { name, has } = dinoSign(detail.itemKind);
        return `${cheer} ${name} has ${has}!`;
      }
      case "subtracting": {
        const [had, eaten] = (detail.itemShows ?? []).map((shown) => NUMBER_WORDS[shown]);
        const left = NUMBER_WORDS[detail.itemKind];
        if (!had || !eaten) return `${cheer} That leaves ${left}!`;
        const takeAway = `${capitalize(had)} take away ${eaten} is ${left}`;
        return detail.itemKind === "0" ? `${cheer} ${takeAway}. None left!` : `${cheer} ${takeAway}!`;
      }
      case "mixing": {
        const [first, second] = detail.itemShows ?? [];
        const makes = mixWord(detail.itemKind);
        return first && second ? `${cheer} ${capitalize(first)} and ${second} make ${makes}!` : `${cheer} That makes ${makes}!`;
      }
      case "heights":
        return `${cheer} Just as tall as the tree! Yum, yum!`;
      case "fives": {
        const had = melonsIn(detail.targetKind, detail.targetShows);
        if (had === 0) return `${cheer} Five melons fill the whole tray!`;
        return `${cheer} ${capitalize(NUMBER_WORDS[String(had)])} and ${NUMBER_WORDS[detail.itemKind]} make five!`;
      }
      case "tracks":
        return `${cheer} ${trackSign(detail.itemKind).feet}!`;
      case "solids":
        return `${cheer} A ${solidThing(detail.itemKind)} is shaped like a ${detail.itemKind}!`;
      case "opposites": {
        // Said the way a pair of opposites is usually said, whichever side was on the card.
        const pair = OPPOSITE_PAIRS[detail.itemKind as OppositeKind];
        return pair ? `${cheer} ${capitalize(pair[0])} and ${pair[1]} are opposites!` : `${cheer} Those are opposites!`;
      }
      case "weather": {
        const thing = WEATHER_THING_NAMES[detail.itemShows?.[0] as WeatherThing];
        return thing ? `${cheer} ${capitalize(thing)} for a ${detail.targetKind} day!` : `${cheer} Ready for a ${detail.targetKind} day!`;
      }
      case "growing":
        // The whole life cycle, said in order with the missing picture in its place.
        return `${cheer} ${growAlong(detail.targetShows ?? [], detail.itemKind)}!`;
      case "clocks": {
        const hour = NUMBER_WORDS[detail.itemKind] ?? detail.itemKind;
        return `${cheer} The short hand is on ${hour}. ${capitalize(hour)} o'clock!`;
      }
      case "phases": {
        // The shape that was missing, and which way the moon is going along its row.
        const moon = `${cheer} ${capitalize(PHASE_NAMES[detail.itemKind as PhaseKind] ?? "that moon")}!`;
        const trend = moonTrend(detail.targetShows ?? [], detail.itemKind);
        return trend ? `${moon} ${trend.whole}` : moon;
      }
      case "arrows": {
        const way = WAY_WORDS[detail.itemKind as WayKind];
        return way ? `${cheer} The buggy drives ${way.drives} to its flag!` : `${cheer} That is the way to the flag!`;
      }
      case "teens": {
        const [ten, more] = (detail.itemShows ?? []).map((shown) => NUMBER_WORDS[shown]);
        const total = NUMBER_WORDS[detail.itemKind] ?? detail.itemKind;
        return ten && more ? `${cheer} ${capitalize(ten)} and ${more} make ${total}!` : `${cheer} That makes ${total}!`;
      }
      case "lowercase":
        return `${cheer} Big ${detail.targetKind} and small ${detail.itemShows?.[0] ?? detail.targetKind.toLowerCase()}!`;
      case "floating": {
        const thing = FLOAT_THING_NAMES[detail.itemShows?.[0] as FloatThing] ?? "it";
        const goes = detail.itemKind === "floats" ? "floats. Up it goes!" : "sinks. Down it goes!";
        return `${cheer} ${capitalize(thing)} ${goes}`;
      }
      case "twos": {
        const pairs = Number(detail.itemKind) / 2;
        const total = NUMBER_WORDS[detail.itemKind] ?? detail.itemKind;
        if (pairs === 1) return `${cheer} One pair makes two!`;
        // Counted in twos all the way up: hearing it is how counting in twos sticks.
        return `${cheer} ${countInTwos(detail.itemKind)}! ${capitalize(NUMBER_WORDS[String(pairs)] ?? String(pairs))} pairs make ${total}!`;
      }
      case "ordinals": {
        const place = PLACE_WORDS[detail.itemKind as PlaceKind];
        if (!place) return `${cheer} That is its place!`;
        if (detail.itemKind === "1") return `${cheer} The orange fish is first. It leads the race!`;
        // Counted from the flag, the way a child counts along the card. The count is long, so the cheer is a short one.
        return `${cheerAfter(SHORT_CHEERS, detail.lastPraise ?? "", rng)} ${countPlaces(detail.itemKind)}! ${capitalize(place)} place!`;
      }
      case "comparing": {
        const [starfish, shells] = (detail.itemShows ?? []).map(Number);
        if (detail.itemKind === "same") {
          const each = NUMBER_WORDS[String(starfish)];
          return each ? `${cheer} ${capitalize(each)} and ${each}. Just as many!` : `${cheer} Just as many!`;
        }
        const [more, fewer] = detail.itemKind === "starfish" ? [starfish, shells] : [shells, starfish];
        const what = detail.itemKind === "starfish" ? "starfish" : "shells";
        const counted = NUMBER_WORDS[String(more)] && NUMBER_WORDS[String(fewer)];
        return counted
          ? `${cheer} ${capitalize(NUMBER_WORDS[String(more)])} is more than ${NUMBER_WORDS[String(fewer)]}. More ${what}!`
          : `${cheer} More ${what}!`;
      }
    }
  }
  switch (game) {
    case "colors":
      return `That basket is ${detail.targetKind}. Try another one!`;
    case "shapes":
      return `That hole is a ${detail.targetKind}. Try another one!`;
    case "counting":
      return `That is the number ${NUMBER_WORDS[detail.targetKind]}. Count again and try another one!`;
    case "sizes":
      return `That bucket is ${detail.targetKind}. Try another one!`;
    case "patterns":
      // Said as far as the row goes, the way a teacher would, with the next shell left to find.
      return `${capitalize(chant(detail.targetShows ?? []))}… Try another one!`;
    case "adding":
      return `That is the number ${NUMBER_WORDS[detail.targetKind]}. Count both piles and try again!`;
    case "letters":
      return `That is the letter ${detail.targetKind}. Try another one!`;
    case "sequence":
      // Counted as far as the row goes, the way a teacher would, with the missing number left to find.
      return `${countAlong(detail.targetShows ?? [], "something")}… Try another one!`;
    case "halves": {
      const { color, pattern } = eggLook(detail.targetKind);
      return `That shell is ${color} with ${pattern}. Try another one!`;
    }
    case "shadows":
      // What to look for in the shadow, without naming either dinosaur.
      return `That shadow has ${dinoSign(detail.targetKind).has}. Try another one!`;
    case "subtracting":
      return `That is the number ${NUMBER_WORDS[detail.targetKind]}. Count the leaves and try again!`;
    case "mixing":
      return `That pot is ${mixWord(detail.targetKind)}. Try another one!`;
    case "heights":
      // Which way to look next: the child compares, and the next tree they pick is closer.
      return Number(detail.targetKind) > Number(detail.itemKind)
        ? "That tree is too tall for this giraffe. Try a shorter one!"
        : "That tree is too short for this giraffe. Try a taller one!";
    case "fives": {
      const empty = TRAY_HOLES - melonsIn(detail.targetKind, detail.targetShows);
      return `That tray has ${NUMBER_WORDS[String(empty)]} empty ${empty === 1 ? "hole" : "holes"}. Try another one!`;
    }
    case "tracks":
      // What the footprints show, without naming either animal.
      return `${trackSign(detail.targetKind).prints}. Try another one!`;
    case "solids":
      return `That ${solidThing(detail.targetKind)} is a ${detail.targetKind}. Try another one!`;
    case "opposites": {
      const picture = OPPOSITE_PICTURES[detail.targetShows?.[0] as OppositeSide];
      return picture ? `That card shows ${picture}. Try another one!` : "Look at that card again. Try another one!";
    }
    case "weather":
      return `That is a ${detail.targetKind} day. Try another one!`;
    case "growing":
      // Said as far as the row goes, the way a teacher would, with the missing picture left to find.
      return `${growAlong(detail.targetShows ?? [], "something")}… Try again!`;
    case "clocks":
      return `That clock says ${NUMBER_WORDS[detail.targetKind] ?? detail.targetKind} o'clock. Try another one!`;
    case "phases": {
      // Which way the moon is going along the row: the shape that fits in is left to find.
      const trend = moonTrend(detail.targetShows ?? [], detail.targetKind);
      return `${trend?.hint ?? "Look at that row again."} Try another one!`;
    }
    case "arrows": {
      // Where the flag is, in words: the arrow that points there is left to find.
      const way = WAY_WORDS[detail.targetKind as WayKind];
      return way ? `That flag is ${way.flag}. Try another one!` : "Look at that flag again. Try another one!";
    }
    case "teens":
      return `That number is ${NUMBER_WORDS[detail.targetKind] ?? detail.targetKind}. Count on from ten and try again!`;
    case "lowercase":
      return `That is a big ${detail.targetKind}. Try another one!`;
    case "floating":
      // What the place is for. The thing in hand is left for the child to think about.
      return detail.targetKind === "floats"
        ? "That is where things float. Try the other one!"
        : "That is where things sink. Try the other one!";
    case "twos":
      return `That is the number ${NUMBER_WORDS[detail.targetKind] ?? detail.targetKind}. Count in twos and try again!`;
    case "ordinals": {
      // The word for the place on the card the child chose: the rosette in hand is left to find its own.
      const place = PLACE_WORDS[detail.targetKind as PlaceKind];
      return place ? `On that card, the orange fish is ${place}. Try another one!` : "Count from the flag again. Try another one!";
    }
    case "comparing": {
      const sign = detail.targetKind === "same" ? "just as many" : `more ${detail.targetKind === "starfish" ? "starfish" : "shells"}`;
      return `That sign is for ${sign}. Count both and try again!`;
    }
  }
}

/** What each game is played with and where it goes, in a child's words. */
interface MatWords {
  /** One loose piece: "First pick up a berry!" */
  piece: string;
  /** The place the ring and the arrow are at: "Look for the basket with the ring!" */
  place: string;
}

const MAT_WORDS: Record<MatPuzzleId, MatWords> = {
  colors: { piece: "a berry", place: "basket" },
  shapes: { piece: "a shape", place: "hole" },
  counting: { piece: "a plate", place: "number" },
  sizes: { piece: "a fish", place: "bucket" },
  patterns: { piece: "a shell", place: "spot" },
  adding: { piece: "a leaf", place: "number" },
  letters: { piece: "one of the things", place: "letter" },
  sequence: { piece: "a pumpkin", place: "spot" },
  halves: { piece: "half an egg", place: "egg" },
  shadows: { piece: "a dinosaur", place: "shadow" },
  subtracting: { piece: "a branch", place: "number" },
  mixing: { piece: "two paints", place: "pot" },
  heights: { piece: "a giraffe", place: "tree" },
  fives: { piece: "a plate", place: "tray" },
  tracks: { piece: "an animal", place: "footprints" },
  solids: { piece: "a block", place: "thing" },
  opposites: { piece: "a picture", place: "card" },
  weather: { piece: "one of the things", place: "picture" },
  growing: { piece: "a picture", place: "spot" },
  clocks: { piece: "a number", place: "clock" },
  phases: { piece: "a moon", place: "spot" },
  arrows: { piece: "an arrow", place: "flag" },
  teens: { piece: "a card of stars", place: "number" },
  lowercase: { piece: "a small letter", place: "letter" },
  floating: { piece: "one of the things", place: "spot" },
  twos: { piece: "a tray", place: "number" },
  ordinals: { piece: "a rosette", place: "card" },
  comparing: { piece: "a tray", place: "sign" },
};

/** Said once a round to a child who touches a place with nothing in hand. */
export function pickFirstLine(game: MatPuzzleId): string {
  return `First pick up ${MAT_WORDS[game].piece}!`;
}

/**
 * Said after a second try that did not come out, as a ring and an arrow come
 * up at the right place. Only the ring is spoken of: some of the loose pieces
 * are arrows themselves.
 */
export function lookLine(game: MatPuzzleId): string {
  return `Look for the ${MAT_WORDS[game].place} with the ring!`;
}

/** Without its article: "beach ball" for "a beach ball". */
const bare = (name: string) => name.replace(/^an? /, "");

/**
 * Said after a third try and every one after it: what the piece in hand is,
 * and where it goes. `detail` is the piece and the place it belongs on.
 */
export function showLine(game: MatPuzzleId, { itemKind: kind, itemShows = [], targetShows = [] }: PlacementDetail): string {
  const number = NUMBER_WORDS[kind] ?? kind;
  switch (game) {
    case "colors":
      return `The ${kind} berry goes in the ${kind} basket!`;
    case "shapes":
      return `The ${kind} goes in the ${kind} hole!`;
    case "counting":
      return kind === "1" ? "One berry goes on the number one!" : `${capitalize(number)} berries go on the number ${number}!`;
    case "sizes":
      return `The ${kind} fish goes in the ${kind} bucket!`;
    case "patterns":
      return `The ${SHELL_COLOR_WORDS[kind as ShellKind] ?? "next"} shell comes next in the row with the ring!`;
    case "adding":
      return `${capitalize(itemShows.map((shown) => NUMBER_WORDS[shown] ?? shown).join(" and "))} make ${number}. Put it on the ${number}!`;
    case "letters":
      return `${capitalize(itemShows[0] ?? "it")} starts with ${kind}. Put it on the ${kind}!`;
    case "sequence":
      return `${countAlong(targetShows, number)}. Put the ${number} there!`;
    case "halves": {
      const { color, pattern } = eggLook(kind);
      return `${capitalize(color)} with ${pattern} goes on ${color} with ${pattern}!`;
    }
    case "shadows":
      return `The shadow with the ring has ${dinoSign(kind).has}!`;
    case "subtracting":
      return kind === "0" ? "No leaves are left. Put it on the zero!" : `${capitalize(number)} ${kind === "1" ? "leaf is" : "leaves are"} left. Put it on the ${number}!`;
    case "mixing":
      return `${capitalize(itemShows.join(" and "))} go on the ${mixWord(kind)} pot!`;
    case "heights":
      return "The tree with the ring is just as tall as this giraffe!";
    case "fives":
      return kind === "1" ? "One melon fills one empty hole!" : `${capitalize(number)} melons fill ${number} empty holes!`;
    case "tracks":
      return `${trackSign(kind).feet}. Put it there!`;
    case "solids":
      return `The ${kind} goes by the ${solidThing(kind)}!`;
    case "opposites": {
      const pair = OPPOSITE_PAIRS[kind as OppositeKind] ?? [];
      const shown = itemShows[0];
      const other = pair.find((side) => side !== shown);
      return shown && other ? `The opposite of ${shown} is ${other}!` : lookLine(game);
    }
    case "weather":
      return `${capitalize(WEATHER_THING_NAMES[itemShows[0] as WeatherThing] ?? "this")} for a ${kind} day. Put it there!`;
    case "growing":
      return `${capitalize(bare(STAGE_NAMES[kind as StageKind] ?? "this"))} goes in the row with the ring!`;
    case "clocks":
      return `The clock with the ring says ${number} o'clock!`;
    case "phases":
      return `The ${bare(PHASE_NAMES[kind as PhaseKind] ?? "moon")} goes in the row with the ring!`;
    case "arrows":
      return `This arrow points ${WAY_WORDS[kind as WayKind]?.drives ?? "there"}, to the flag with the ring!`;
    case "teens":
      return `${capitalize(itemShows.map((shown) => NUMBER_WORDS[shown] ?? shown).join(" and "))} make ${number}. Put it there!`;
    case "lowercase":
      return `Small ${itemShows[0] ?? kind.toLowerCase()} goes with big ${kind}!`;
    case "floating": {
      const thing = capitalize(FLOAT_THING_NAMES[itemShows[0] as FloatThing] ?? "it");
      return kind === "floats" ? `${thing} floats. Put it on the water!` : `${thing} sinks. Put it on the sand!`;
    }
    case "twos":
      return `${countInTwos(kind)}! Put it on the number ${number}!`;
    case "ordinals":
      return `On the card with the ring, the orange fish is ${PLACE_WORDS[kind as PlaceKind] ?? "there"}!`;
    case "comparing":
      return kind === "same" ? "Just as many! Put it by the sign with the ring." : `More ${kind === "starfish" ? "starfish" : "shells"}! Put it by the sign with the ring.`;
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ---------------------------------------------------------------------------
// Play mat layout
// ---------------------------------------------------------------------------

export interface StagePoint {
  x: number;
  z: number;
}

export interface StageLayout {
  /** Target spots, at the back of the mat (negative z). */
  targets: StagePoint[];
  /** Item home spots, at the front (positive z, nearest the camera). */
  items: StagePoint[];
  /** Size of the area the camera has to frame. */
  width: number;
  depth: number;
  /** How much bigger than life the targets are drawn. Long rows grow on a phone held upright. */
  targetScale: number;
  /** How far a target reaches to either side of its middle, as it is drawn. */
  targetReach: number;
  /** How much bigger than life the loose pieces are drawn. */
  itemScale: number;
  /** How far a loose piece reaches towards the camera from its middle, with a little free floor. */
  itemReach: number;
  /** How far around its middle a loose piece can be pressed. */
  itemTouch: number;
}

/** The play mat is a round rug; its coloured rim is the last 0.4 of this. */
export const MAT_RADIUS = 4.8;

/**
 * Who stands at the back of the mat while a game is on, measured from its
 * middle: the friend whose game it is, and Milo, who watches from beside them.
 */
export const STAGE_FRIEND: StagePoint = { x: 0, z: -3.5 };
export const STAGE_MILO: StagePoint = { x: 1.9, z: -3.25 };

/**
 * How one game's pieces are spread over the play mat. Most games share one
 * shape; long rows of shells, numbers, growing things, moons and racing
 * fish, and Mango's wide leaves, need more room.
 */
export interface StageShape {
  /** Room one target takes up from side to side, and from back to front. */
  targetWidth: number;
  targetDepth: number;
  /**
   * How far a long target reaches to either side of its middle: a press or a
   * drop anywhere along it counts as on it. 0 for a round target.
   */
  targetReach: number;
  /** From the middle of one target to the next, and from one row of targets to the next. */
  targetSpacing: number;
  targetRowSpacing: number;
  /** How many targets go side by side. */
  targetsPerRow: (count: number, portrait: boolean) => number;
  itemSpacing: number;
  itemRowSpacing: number;
  /**
   * For loose pieces that would be small on a phone: how wide and how deep the
   * biggest of them is, and how much bigger than life they are drawn on a wide
   * screen and on one held upright. They are set further apart where they must be.
   */
  piece?: { width: number; depth: number; wide: number; upright: number };
  /** How steeply the camera looks down on this mat, in radians, where that is not as on every other. */
  pitch?: number;
  /** How much bigger than life the targets are drawn, when the mat has room to spare. 1 if left out. */
  targetScale?: number;
  /**
   * For long targets, which get a line each on a phone held upright: how much
   * bigger they are drawn there, how far apart the lines are, and how many
   * loose pieces go side by side below them.
   */
  tall?: { targetScale: number; targetRowSpacing: number; itemsPerRow: number };
}

const DEFAULT_SHAPE: StageShape = {
  targetWidth: 1.6,
  targetDepth: 1.6,
  targetReach: 0,
  targetSpacing: 1.9,
  targetRowSpacing: 1.8,
  targetsPerRow: (count, portrait) => Math.min(portrait ? 3 : 5, count),
  itemSpacing: 1.35,
  itemRowSpacing: 1.3,
};

/** A long board with a row of things on it, one place of which is open. */
const ROW_SHAPE: StageShape = {
  ...DEFAULT_SHAPE,
  targetWidth: 2.5,
  targetDepth: 0.66,
  targetReach: 1.05,
  targetSpacing: 2.8,
  targetRowSpacing: 1.25,
  // A phone held upright stacks the rows like lines on a page; a wide screen has two columns of them.
  targetsPerRow: (_count, portrait) => (portrait ? 1 : 2),
  // A loose shell is 0.92 across, and so are a loose pumpkin and a picture of a growing thing.
  itemSpacing: 1.25,
  piece: { width: 0.96, depth: 0.96, wide: 1.25, upright: 1.25 },
  // Drawn as big as the mat allows: the shells in a row are then easy to tell apart, and the numbers easy to read.
  targetScale: 1.5,
  tall: { targetScale: 1.6, targetRowSpacing: 1.3, itemsPerRow: 4 },
};

/** Loose pieces that are longer than they are deep: a leaf with its stalk is 1.7 long, and so is a branch. */
const LONG_PIECE_SHAPE: StageShape = { ...DEFAULT_SHAPE, itemSpacing: 1.8 };

/** A shape whose loose pieces are `width` by `depth` at the most, and are drawn bigger than life. */
const bigger = (shape: StageShape, width: number, depth: number, wide: number, upright = wide): StageShape => ({
  ...shape,
  piece: { width, depth, wide, upright },
});

/**
 * Gigi's trees stand in one line, so their heights can be compared at a glance,
 * and so do her giraffes. The camera looks at them from the side, for from
 * above a tall giraffe looks just like a short one. A tree is narrow, so they
 * stand close, and trees and giraffes are drawn bigger by just as much.
 */
const TREE_LINE_SHAPE: StageShape = {
  ...DEFAULT_SHAPE,
  targetWidth: 1.1,
  targetDepth: 1.3,
  targetSpacing: 1.15,
  targetsPerRow: (count) => count,
  itemSpacing: 1.4,
  targetScale: 1.6,
  piece: { width: 0.8, depth: 0.25, wide: 1.6, upright: 1.6 },
  tall: { targetScale: 1.6, targetRowSpacing: 1.8, itemsPerRow: 5 },
  pitch: 0.45,
};

/**
 * Hugo's trays are long, two side by side on every screen. A plate of melons
 * is as long as the holes it fills, so trays and plates are drawn bigger by
 * just as much, and it needs the room.
 */
const TRAY_SHAPE: StageShape = {
  ...DEFAULT_SHAPE,
  targetWidth: 2.1,
  targetDepth: 0.62,
  targetReach: 0.85,
  targetSpacing: 2.35,
  targetRowSpacing: 1.25,
  targetsPerRow: (count) => Math.min(2, count),
  itemSpacing: 1.95,
  itemRowSpacing: 1.1,
  targetScale: 1.25,
  piece: { width: 1.85, depth: 0.55, wide: 1.25, upright: 1.25 },
  tall: { targetScale: 1.25, targetRowSpacing: 1.25, itemsPerRow: 2 },
};

/** Pieces as long as a dinosaur, which is 1.4 from nose to tail, or an elephant. */
const LONG_ANIMAL_SHAPE: StageShape = { ...DEFAULT_SHAPE, itemSpacing: 1.55 };

/** Nova's cards of stars are 1.4 wide and 1.25 deep: two frames of ten, one above the other. */
const STAR_CARD_SHAPE: StageShape = { ...DEFAULT_SHAPE, itemSpacing: 1.6, itemRowSpacing: 1.45 };

/** Opal's trays of pearls and Polly's trays of starfish and shells are 1.3 long. */
const WIDE_TRAY_SHAPE: StageShape = { ...DEFAULT_SHAPE, itemSpacing: 1.5 };

const STAGE_SHAPES: Partial<Record<PuzzleId, StageShape>> = {
  colors: bigger(DEFAULT_SHAPE, 0.8, 0.8, 1.4),
  shapes: bigger(DEFAULT_SHAPE, 1.25, 1.25, 1.15),
  sizes: bigger(DEFAULT_SHAPE, 1.1, 0.6, 1.7),
  patterns: ROW_SHAPE,
  adding: LONG_PIECE_SHAPE,
  letters: bigger(DEFAULT_SHAPE, 1, 1.05, 1.25),
  sequence: ROW_SHAPE,
  halves: bigger(DEFAULT_SHAPE, 1.05, 0.8, 1.2),
  shadows: bigger(LONG_ANIMAL_SHAPE, 1.4, 1.06, 1.2),
  subtracting: bigger(LONG_PIECE_SHAPE, 1.65, 0.83, 1.05, 1.3),
  mixing: bigger(DEFAULT_SHAPE, 1.12, 0.8, 1.15),
  heights: TREE_LINE_SHAPE,
  fives: TRAY_SHAPE,
  tracks: bigger(LONG_ANIMAL_SHAPE, 1.3, 0.6, 1.34, 1.7),
  solids: bigger(DEFAULT_SHAPE, 0.55, 0.55, 1.8),
  opposites: bigger(DEFAULT_SHAPE, 0.7, 0.7, 1.5),
  weather: bigger(DEFAULT_SHAPE, 1, 1.05, 1.25),
  growing: ROW_SHAPE,
  clocks: bigger(DEFAULT_SHAPE, 0.68, 0.68, 1.6),
  phases: ROW_SHAPE,
  arrows: bigger(DEFAULT_SHAPE, 0.84, 0.84, 1.3),
  teens: STAR_CARD_SHAPE,
  lowercase: bigger(DEFAULT_SHAPE, 1, 1, 1.15),
  floating: bigger(DEFAULT_SHAPE, 0.9, 0.9, 1.3),
  twos: bigger(WIDE_TRAY_SHAPE, 1.3, 0.56, 1.25),
  ordinals: ROW_SHAPE,
  comparing: bigger(WIDE_TRAY_SHAPE, 1.3, 0.54, 1.3),
};

/** The shape of a game's play mat. */
export function stageShape(game: PuzzleId): StageShape {
  return STAGE_SHAPES[game] ?? DEFAULT_SHAPE;
}

/**
 * How far to the side of a target's middle its piece goes. A round target
 * takes its piece in the middle; a row takes it at its open place, which is
 * the last one in a row of shells and can be any in a row of numbers, of
 * growing things or of moons. A melon tray takes its plate over the empty
 * holes, which are the last ones, and a race card takes its rosette at its
 * right end.
 */
export function targetFocusX(game: PuzzleId, target: Pick<SortTarget, "shows">): number {
  if (game === "patterns") return patternPlaceX(PATTERN_PLACES - 1);
  if (game === "sequence" || game === "growing" || game === "phases") return sequencePlaceX(sequenceGap(target.shows ?? []));
  if (game === "fives") {
    const had = clamp(Math.floor(Number(target.shows?.[0]) || 0), 0, TRAY_HOLES - 1);
    return (trayPlaceX(had) + trayPlaceX(TRAY_HOLES - 1)) / 2;
  }
  if (game === "ordinals") return ROSETTE_X;
  return 0;
}

/** Room one loose piece takes up, and the free edge around everything. */
const ITEM_WIDTH = 1.6;
/** Free cloth between one loose piece and the next, and beside the outermost, where they are drawn bigger than life. */
const PIECE_GAP = 0.2;
/** What the camera leaves in front of the middle of a loose piece of life size, and how far around it a finger may press. */
const PIECE_REACH = 0.75;
const PIECE_TOUCH = 0.66;
const EDGE = 0.5;
const MARGIN = 0.9;
/** From the front edge of the targets to the middle of the first row of loose pieces. */
const BLOCK_FREE = 0.9;
/** The friend at the back needs this much room in front of where they stand. */
const FRIEND_ROOM = 1;

function gridRows(count: number, perRow: number, spacing: number, rowSpacing: number): StagePoint[] {
  const points: StagePoint[] = [];
  const rows = Math.ceil(count / perRow);
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? count - row * perRow : perRow;
    const col = i - row * perRow;
    points.push({ x: (col - (inRow - 1) / 2) * spacing, z: row * rowSpacing });
  }
  return points;
}

/**
 * Arranges targets and items on the play mat. Portrait phones get fewer,
 * bigger columns so every piece stays easy to tap.
 */
export function layoutStage(
  targetCount: number,
  itemCount: number,
  aspect: number,
  shape: StageShape = DEFAULT_SHAPE,
): StageLayout {
  const portrait = aspect < 0.85;
  const tall = portrait ? shape.tall : undefined;
  const targetScale = tall?.targetScale ?? shape.targetScale ?? 1;
  const targetSpacing = shape.targetSpacing * targetScale;
  const targetRowSpacing = tall?.targetRowSpacing ?? shape.targetRowSpacing;
  const targetsPerRow = shape.targetsPerRow(targetCount, portrait);
  let itemsPerRow: number;
  if (!portrait) itemsPerRow = itemCount <= 5 ? itemCount : Math.ceil(itemCount / 2);
  // An upright phone has room for three side by side, and for four when that saves a whole row.
  else itemsPerRow = itemCount > 6 ? 4 : Math.min(tall?.itemsPerRow ?? 3, itemCount);

  const targets = gridRows(targetCount, targetsPerRow, targetSpacing, targetRowSpacing);
  const piece = shape.piece;
  const itemScale = piece ? (portrait ? piece.upright : piece.wide) : 1;
  const itemWidth = piece ? piece.width * itemScale : 0;
  const itemHalfDepth = piece ? (piece.depth * itemScale) / 2 : 0;
  const itemSpacing = Math.max(shape.itemSpacing, itemWidth + PIECE_GAP);
  const itemRowSpacing = Math.max(shape.itemRowSpacing, itemHalfDepth * 2 + PIECE_GAP);
  const items = gridRows(itemCount, itemsPerRow, itemSpacing, itemRowSpacing);

  const targetHalfDepth = (shape.targetDepth * targetScale) / 2;
  const blockGap = targetHalfDepth + Math.max(BLOCK_FREE, itemHalfDepth + PIECE_GAP);
  const targetDepth = (Math.ceil(targetCount / targetsPerRow) - 1) * targetRowSpacing;
  const itemDepth = (Math.ceil(itemCount / itemsPerRow) - 1) * itemRowSpacing;
  const total = targetDepth + blockGap + itemDepth;

  // Targets at the back, loose pieces in front, the whole arrangement in the middle of the mat.
  // A deep arrangement moves forward instead, so its back row stays off the friend's feet.
  const back = Math.max(-total / 2, STAGE_FRIEND.z + FRIEND_ROOM + targetHalfDepth);
  const forward = back + total / 2;
  for (const p of targets) p.z += back;
  for (const p of items) p.z += back + targetDepth + blockGap;

  const width =
    Math.max(
      (targetsPerRow - 1) * targetSpacing + shape.targetWidth * targetScale,
      (itemsPerRow - 1) * itemSpacing + (piece ? itemWidth + PIECE_GAP * 2 : ITEM_WIDTH),
    ) +
    EDGE * 2;
  return {
    targets,
    items,
    width,
    depth: total + forward * 2 + MARGIN * 2 + 0.6,
    targetScale,
    targetReach: shape.targetReach * targetScale,
    itemScale,
    itemReach: piece ? itemHalfDepth + PIECE_GAP : PIECE_REACH,
    itemTouch: Math.min(PIECE_TOUCH * itemScale, Math.max(PIECE_TOUCH, Math.min(itemSpacing, itemRowSpacing) / 2)),
  };
}

/**
 * How far a point of the play mat is from a target. Anywhere along a long
 * target counts as on it. Pass the layout, which knows how big the targets are
 * drawn on this screen.
 */
export function targetDistance(
  drawn: Pick<StageLayout, "targetReach">,
  target: StagePoint,
  x: number,
  z: number,
): number {
  return Math.hypot(Math.max(0, Math.abs(x - target.x) - drawn.targetReach), z - target.z);
}

/** A piece let go this close to the middle of its nearest place, or to the line of a long one, is meant for it... */
const DROP_REACH = 1.6;
/** ...and this close it is so even when it is closer still to where it lay. */
const DROP_SURE = 1.05;

/**
 * Which place a piece is meant for that is let go at (x, z), or -1 for none:
 * then it goes back to `home`, where it lay. Small fingers let go beside
 * things; but one that has hardly been moved is not meant for the row that
 * lies just behind it.
 */
export function dropTarget(drawn: Pick<StageLayout, "targets" | "targetReach">, home: StagePoint, x: number, z: number): number {
  let best = -1;
  let nearest: number = DROP_REACH;
  drawn.targets.forEach((target, i) => {
    const distance = targetDistance(drawn, target, x, z);
    if (distance >= nearest) return;
    best = i;
    nearest = distance;
  });
  return nearest < DROP_SURE || nearest < Math.hypot(x - home.x, z - home.z) ? best : -1;
}

// ---------------------------------------------------------------------------
// Which did the finger mean?
// ---------------------------------------------------------------------------

/** A spot on the screen, in pixels. */
export interface ScreenPoint {
  x: number;
  y: number;
}

/**
 * A piece that is held up floats, and from the camera it can hang right in
 * front of a basket. Given where the finger pressed and where the middle of
 * each appears on screen, says whether the basket (or hole) was meant.
 */
export function meansTarget(press: ScreenPoint, heldPiece: ScreenPoint, target: ScreenPoint): boolean {
  const toTarget = Math.hypot(press.x - target.x, press.y - target.y);
  const toPiece = Math.hypot(press.x - heldPiece.x, press.y - heldPiece.y);
  // A tie goes to the piece: putting it back down is never a wrong answer.
  return toTarget < toPiece;
}

/**
 * The point of the line from `a` to `b` that is nearest to `p`. A long target
 * such as a row of shells has no single middle to measure a press against, so
 * the press is measured against the nearest point along it.
 */
export function nearestOnSegment(p: ScreenPoint, a: ScreenPoint, b: ScreenPoint): ScreenPoint {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return { x: a.x, y: a.y };
  const along = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared, 0, 1);
  return { x: a.x + dx * along, y: a.y + dy * along };
}

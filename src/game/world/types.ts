/**
 * What every world of Wonder Island is made of. A world is plain data plus a
 * few pure functions; nothing here knows how it is drawn.
 *
 * Axes: +x is east, +z is south. Milo starts in the south looking north (-z).
 */
import type { HeightGrid } from "./heights";

export type WorldId = "forest" | "snow" | "beach" | "meadow" | "valley" | "savanna" | "jungle" | "moon" | "reef" | "peaks" | "canyon" | "town" | "railway" | "harbour" | "garden" | "city" | "castle" | "funfair" | "airfield";

/** In the order a child meets them. */
export const WORLD_IDS: readonly WorldId[] = ["forest", "snow", "beach", "meadow", "valley", "savanna", "jungle", "moon", "reef", "peaks", "canyon", "town", "railway", "harbour", "garden", "city", "castle", "funfair", "airfield"];

export type NpcId =
  | "olive"
  | "dottie"
  | "bruno"
  | "penny"
  | "finn"
  | "wally"
  | "tilly"
  | "coral"
  | "mango"
  | "hattie"
  | "sadie"
  | "rosie"
  | "tessa"
  | "stella"
  | "benny"
  | "rory"
  | "annie"
  | "ellie"
  | "gigi"
  | "hugo"
  | "zara"
  | "mika"
  | "lulu"
  | "cleo"
  | "toby"
  | "fern"
  | "sasha"
  | "mimi"
  | "luna"
  | "cosmo"
  | "nova"
  | "dusty"
  | "simon"
  | "otis"
  | "opal"
  | "della"
  | "polly"
  | "ruby"
  | "yuki"
  | "skye"
  | "gus"
  | "lola"
  | "juno"
  | "zola"
  | "ozzie"
  | "roxy"
  | "humphrey"
  | "daisy"
  | "arlo"
  | "bea"
  | "digby"
  | "nell"
  | "hazel"
  | "mabel"
  | "sprout"
  | "wilf"
  | "daphne"
  | "angus"
  | "maggie"
  | "clyde"
  | "gilbert"
  | "pippa"
  | "freddie"
  | "marnie"
  | "hector"
  | "sylvie"
  | "gulliver"
  | "lottie"
  | "flora"
  | "winnie"
  | "lacey"
  | "darcy"
  | "anton"
  | "barnaby"
  | "griff"
  | "bert"
  | "ember"
  | "kora"
  | "jett"
  | "ada"
  | "gordon"
  | "greta"
  | "iris"
  | "pascal"
  | "esme"
  | "leo"
  | "cordelia"
  | "percy"
  | "tabitha"
  | "walter"
  | "pandora"
  | "vera"
  | "paco"
  | "posy"
  | "kiri"
  | "tulip"
  | "wallace"
  | "nina"
  | "suki"
  | "amelia"
  | "marco"
  | "stefan"
  | "quinn"
  | "yasmin"
  | "rufus";
export type Species =
  | "owl"
  | "duck"
  | "bear"
  | "penguin"
  | "fox"
  | "walrus"
  | "turtle"
  | "crab"
  | "monkey"
  | "hedgehog"
  | "squirrel"
  | "raccoon"
  | "triceratops"
  | "stegosaurus"
  | "brontosaurus"
  | "trex"
  | "ankylosaurus"
  | "elephant"
  | "giraffe"
  | "hippo"
  | "zebra"
  | "meerkat"
  | "capybara"
  | "chameleon"
  | "toucan"
  | "frog"
  | "sloth"
  | "mouse"
  | "cat"
  | "dog"
  | "cow"
  | "sheep"
  | "seahorse"
  | "otter"
  | "octopus"
  | "dolphin"
  | "pufferfish"
  | "redpanda"
  | "snowleopard"
  | "eagle"
  | "goat"
  | "llama"
  | "fennec"
  | "cheetah"
  | "ostrich"
  | "kangaroo"
  | "camel"
  | "donkey"
  | "armadillo"
  | "beaver"
  | "badger"
  | "pelican"
  | "woodpecker"
  | "pig"
  | "hamster"
  | "mole"
  | "deer"
  | "moose"
  | "magpie"
  | "horse"
  | "rooster"
  | "porcupine"
  | "ferret"
  | "puffin"
  | "seal"
  | "heron"
  | "albatross"
  | "lobster"
  | "flamingo"
  | "manatee"
  | "ladybird"
  | "dragonfly"
  | "ant"
  | "bee"
  | "grasshopper"
  | "beetle"
  | "firefly"
  | "koala"
  | "lynx"
  | "crow"
  | "gorilla"
  | "gecko"
  | "lemur"
  | "platypus"
  | "dragon"
  | "lion"
  | "swan"
  | "peacock"
  | "tiger"
  | "wolf"
  | "panda"
  | "bat"
  | "pangolin"
  | "possum"
  | "kiwi"
  | "tapir"
  | "wombat"
  | "nightingale"
  | "sugarglider"
  | "goose"
  | "macaw"
  | "stork"
  | "quokka"
  | "yak"
  | "rhino";
export type PuzzleId =
  | "colors"
  | "shapes"
  | "counting"
  | "sizes"
  | "patterns"
  | "adding"
  | "letters"
  | "sequence"
  | "halves"
  | "mixing"
  | "subtracting"
  | "shadows"
  | "heights"
  | "fives"
  | "tracks"
  | "solids"
  | "opposites"
  | "weather"
  | "growing"
  | "clocks"
  | "phases"
  | "arrows"
  | "teens"
  | "lowercase"
  | "floating"
  | "twos"
  | "ordinals"
  | "comparing"
  | ActionGameId;

/**
 * The games of Breezy Peaks, played out in the world instead of on a play
 * mat: a sled race, a ride on an eagle, a climb up a rock and a round-up of
 * lambs. Each has three rounds, like every other game, and counts the same.
 */
export type PeaksGameId = "racing" | "flying" | "climbing" | "herding";

/**
 * The games of Turbo Canyon, all driven in Milo's kart: a lap race, number
 * gates round the circuit, a jump off a ramp, parcels to deliver by compass,
 * a car park of numbered bays and a lane of skittles. Three rounds each, like
 * every other game.
 */
export type DrivingGameId = "laps" | "gates" | "jumps" | "parcels" | "parking" | "skittles";

/**
 * The games of Builder's Town, played at the building site: two of them in
 * the digger (filling trucks with sand, and laying planks across the ditches
 * of the new road) and four at a machine whose big buttons Milo works (a
 * crane, a weighbridge, a ramp and a yard of pipes). Three rounds each, like
 * every other game.
 */
export type BuildingGameId = "digging" | "stacking" | "bridging" | "weighing" | "rolling" | "piping";

/**
 * The games of Whistle Junction, played on the railway: two at the regulator
 * of the engine (laps of the loop line, and stopping at a number on a track
 * marked from 0 to 100) and four with big buttons (coupling coaches of ten
 * and trucks of one, shunting trucks that make ten, setting the station
 * clock, and planning a route through the points). Three rounds each, like
 * every other game.
 */
export type RailwayGameId = "steaming" | "coupling" | "stopping" | "shunting" | "chiming" | "routing";

/**
 * The games of Puffin Harbour: two of them sailed in Milo's boat (laps round
 * the buoys, and finding squares of the chart) and four played on the quay
 * (paying with coins, sharing crates between boats, measuring a boat with
 * crates, and tallying what comes ashore). Three rounds each, like every
 * other game.
 */
export type HarbourGameId = "sailing" | "charting" | "paying" | "sharing" | "mooring" | "tallying";

/**
 * The games of Dewdrop Garden: laps of the pond flown on a dragonfly, and
 * five at a bench of the garden's own, worked with big buttons (seeds in
 * rows, dewdrops to double, a wing to match, a cake to share and a drum).
 * Three rounds each, like every other game.
 */
export type GardenGameId = "skimming" | "planting" | "doubling" | "mirroring" | "slicing" | "drumming";

/**
 * The games of Cogwheel City: a race of laps in Milo's hover racer, and five
 * at a workbench each, worked with big buttons (orders for a robot, gears on
 * their pegs, a loop of wire, mirrors to turn and a machine that sorts).
 * Three rounds each, like every other game.
 */
export type CityGameId = "hovering" | "coding" | "gearing" | "wiring" | "beaming" | "sifting";

/**
 * The games of Storybook Castle, all about words: two of them ridden on
 * Domino the pony (laps round the castle, reading the signs, and doing what
 * a written order says) and four on foot (stepping stones that spell a word,
 * banners that rhyme, a story to put in order, and books to put in the order
 * of the alphabet). Three rounds each, like every other game.
 */
export type CastleGameId = "galloping" | "reading" | "spelling" | "rhyming" | "telling" | "shelving";

/**
 * The games of Lantern Fair: laps of the marble run in a big clear ball, and
 * five at the fair's own stands (hills for a coaster in order, a ball putted
 * home over the green, hoops that add up, turns of the big wheel, and tiles
 * for the stage). Three rounds each, like every other game.
 */
export type FunfairGameId = "marbling" | "coasting" | "putting" | "tossing" | "wheeling" | "tiling";

/**
 * The games of Skylark Airfield: four of them flown in Milo's plane (laps in
 * the air, a picture drawn with smoke, parcels for the continents, and photos
 * taken from above) and two played on the ground (calling planes down by how
 * high they fly, and loading a big plane so that it stands level). Three
 * rounds each, like every other game.
 */
export type AirfieldGameId = "zooming" | "drawing" | "posting" | "spotting" | "landing" | "balancing";

/** A game played out in the world instead of on a play mat. */
export type ActionGameId = PeaksGameId | DrivingGameId | BuildingGameId | RailwayGameId | HarbourGameId | GardenGameId | CityGameId | CastleGameId | FunfairGameId | AirfieldGameId;

/** The games driven in the kart, in the order their friends are met. */
export const DRIVING_GAMES: readonly DrivingGameId[] = ["laps", "gates", "jumps", "parcels", "parking", "skittles"];

/** The games of the building site, in the order their friends are met. */
export const BUILDING_GAMES: readonly BuildingGameId[] = ["digging", "stacking", "bridging", "weighing", "rolling", "piping"];

/** The games of the garden, in the order their friends are met. */
export const GARDEN_GAMES: readonly GardenGameId[] = ["skimming", "planting", "doubling", "mirroring", "slicing", "drumming"];

/** True for a game of the garden. */
export function isGardenGame(id: PuzzleId): id is GardenGameId {
  return (GARDEN_GAMES as readonly string[]).includes(id);
}

/** The games of the city, in the order their friends are met. */
export const CITY_GAMES: readonly CityGameId[] = ["hovering", "coding", "gearing", "wiring", "beaming", "sifting"];

/** True for a game of the city. */
export function isCityGame(id: PuzzleId): id is CityGameId {
  return (CITY_GAMES as readonly string[]).includes(id);
}

/** True for a game driven in the hover racer. */
export function isHoverGame(id: PuzzleId): boolean {
  return id === "hovering";
}

/** The games of the castle, in the order their friends are met. */
export const CASTLE_GAMES: readonly CastleGameId[] = ["galloping", "reading", "spelling", "rhyming", "telling", "shelving"];

/** The castle games ridden on the pony. */
export const PONY_GAMES: readonly CastleGameId[] = ["galloping", "reading"];

/** True for a game of the castle. */
export function isCastleGame(id: PuzzleId): id is CastleGameId {
  return (CASTLE_GAMES as readonly string[]).includes(id);
}

/** True for a castle game ridden on the pony. */
export function isPonyGame(id: PuzzleId): boolean {
  return (PONY_GAMES as readonly string[]).includes(id);
}

/** The games of the fair, in the order their friends are met. */
export const FUNFAIR_GAMES: readonly FunfairGameId[] = ["marbling", "coasting", "putting", "tossing", "wheeling", "tiling"];

/** True for a game of the fair. */
export function isFunfairGame(id: PuzzleId): id is FunfairGameId {
  return (FUNFAIR_GAMES as readonly string[]).includes(id);
}

/** The games of the airfield, in the order their friends are met. */
export const AIRFIELD_GAMES: readonly AirfieldGameId[] = ["zooming", "drawing", "posting", "spotting", "landing", "balancing"];

/** The airfield games flown in the plane. */
export const PLANE_GAMES: readonly AirfieldGameId[] = ["zooming", "drawing", "posting", "spotting"];

/** True for a game of the airfield. */
export function isAirfieldGame(id: PuzzleId): id is AirfieldGameId {
  return (AIRFIELD_GAMES as readonly string[]).includes(id);
}

/** True for an airfield game flown in the plane. */
export function isPlaneGame(id: PuzzleId): boolean {
  return (PLANE_GAMES as readonly string[]).includes(id);
}

/** The building-site games played in the digger. */
export const DIGGER_GAMES: readonly BuildingGameId[] = ["digging", "bridging"];

/** True for a game of the building site. */
export function isBuildingGame(id: PuzzleId): id is BuildingGameId {
  return (BUILDING_GAMES as readonly string[]).includes(id);
}

/** True for a building-site game played in the digger. */
export function isDiggerGame(id: PuzzleId): boolean {
  return (DIGGER_GAMES as readonly string[]).includes(id);
}

/** The games of the railway, in the order their friends are met. */
export const RAILWAY_GAMES: readonly RailwayGameId[] = ["steaming", "coupling", "stopping", "shunting", "chiming", "routing"];

/** The railway games driven by the child, at the engine's regulator and brake. */
export const TRAIN_GAMES: readonly RailwayGameId[] = ["steaming", "stopping"];

/** True for a game of the railway. */
export function isRailwayGame(id: PuzzleId): id is RailwayGameId {
  return (RAILWAY_GAMES as readonly string[]).includes(id);
}

/** True for a railway game driven at the engine's regulator. */
export function isTrainGame(id: PuzzleId): boolean {
  return (TRAIN_GAMES as readonly string[]).includes(id);
}

/** The games of the harbour, in the order their friends are met. */
export const HARBOUR_GAMES: readonly HarbourGameId[] = ["sailing", "charting", "paying", "sharing", "mooring", "tallying"];

/** The harbour games sailed in the boat. */
export const BOAT_GAMES: readonly HarbourGameId[] = ["sailing", "charting"];

/** True for a game of the harbour. */
export function isHarbourGame(id: PuzzleId): id is HarbourGameId {
  return (HARBOUR_GAMES as readonly string[]).includes(id);
}

/** True for a harbour game sailed in the boat. */
export function isBoatGame(id: PuzzleId): boolean {
  return (BOAT_GAMES as readonly string[]).includes(id);
}

/** Every game played out in the world, in the order their friends are met. */
export const ACTION_GAMES: readonly ActionGameId[] = ["racing", "flying", "climbing", "herding", ...DRIVING_GAMES, ...BUILDING_GAMES, ...RAILWAY_GAMES, ...HARBOUR_GAMES, ...GARDEN_GAMES, ...CITY_GAMES, ...CASTLE_GAMES, ...FUNFAIR_GAMES, ...AIRFIELD_GAMES];

/** True for a game driven in the kart. */
export function isDrivingGame(id: PuzzleId): id is DrivingGameId {
  return (DRIVING_GAMES as readonly string[]).includes(id);
}

/** True for a game played out in the world rather than on a play mat. */
export function isActionGame(id: PuzzleId): id is ActionGameId {
  return (ACTION_GAMES as readonly string[]).includes(id);
}

/** A game played on a play mat. */
export type MatPuzzleId = Exclude<PuzzleId, ActionGameId>;
/** The little animals a mission is about. */
export type LittleKind = "duckling" | "chick" | "hatchling" | "hoglet" | "trike" | "calf" | "pup" | "mouseling" | "seafoal" | "cub" | "kit" | "beaverkit" | "fawn" | "puffling" | "buglet" | "joey" | "dragonet" | "batling" | "glider";
/** What a treasure hunt is about. */
export type TreasureKind = "gem";
/** What Milo walks on, away from water and ice. */
export type Ground = "grass" | "snow" | "sand" | "leaves" | "dust";
/** What a footstep lands on. */
export type Surface = Ground | "ice" | "water" | "mud";

export interface Point2 {
  x: number;
  z: number;
}

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** A straight run of fence, from one post to another. */
export interface FenceRun {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

export interface WorldConfig {
  /** Side length of the square terrain patch, centred on the origin. */
  size: number;
  /** Terrain cells per side. One cell per unit keeps the mesh light for phones. */
  segments: number;
  seaLevel: number;
  /** Average distance from the island centre to the underwater shelf edge. */
  islandRadius: number;
  /**
   * Milo wades through shallow water but never swims: ground lower than this
   * is simply out of bounds, which keeps him on the island without walls.
   */
  deepWaterLimit: number;
  /** Seed for everything procedural, so the island is identical on every device. */
  seed: number;
}

/** Yaw 0 faces +z (south); PI faces -z (north). */
export interface Spawn extends Point2 {
  yaw: number;
}

export interface Hill {
  id: string;
  x: number;
  z: number;
  radius: number;
  topRadius: number;
  height: number;
}

export interface Station extends Point2 {
  id: string;
  /** Fully flat inside this radius. */
  inner: number;
  /** Blends back into the natural ground at this radius. */
  outer: number;
  /** Ground height of the flat area. */
  height: number;
}

export interface BridgeSpec {
  id: string;
  /** Centre of the deck: over the middle of the river, or half way along a pier. */
  x: number;
  z: number;
  /** Unit vector along the deck. */
  dirX: number;
  dirZ: number;
  /** Rotation about Y that turns local +z along the deck. */
  yaw: number;
  length: number;
  width: number;
  /** Ground height at the two ends (s = -length/2 and +length/2). */
  startHeight: number;
  endHeight: number;
  /** Extra height of the arch in the middle. */
  arch: number;
}

/** Something round to hop onto: a tree stump, a block of ice, a sandcastle tower, a stack of hay bales. */
export interface StepSpec {
  id: string;
  x: number;
  z: number;
  /** Ground height under the step. */
  y: number;
  radius: number;
  height: number;
  /** Set for one far too high to jump onto: Milo lands on it from the back of a dragonfly, or comes to it by the letter tube, and hops down off it. */
  ride?: "flying" | "tube";
}

/** Ground that carries whoever stands on it: a moving pavement, `yaw` the way it goes, or a big wheel lying flat that turns. */
export type MoverSpec = Point3 & { id: string } & (
    | { kind: "belt"; yaw: number; halfWidth: number; halfLength: number; /** Metres a second. */ speed: number }
    | { kind: "wheel"; radius: number; /** Radians a second, above 0 the way a yaw grows. */ spin: number }
  );

/** A small cloud, thin and round, that holds whoever comes down on it. From below he goes up through it. */
export interface CloudSpec {
  id: string;
  x: number;
  z: number;
  /** Height of its top, where Milo stands. */
  y: number;
  radius: number;
}

/** A big fan lying in the grass, whose wind blows straight up and carries Milo with it. */
export interface FanSpec {
  id: string;
  x: number;
  z: number;
  /** Ground height. */
  y: number;
  radius: number;
  /** How high on the map the wind reaches: Milo's feet hang about there. */
  top: number;
}

/** Something springy that sends Milo flying (gently): a big mushroom, a snow tube, a beach ball, a pile of leaves. */
export interface BouncerSpec {
  id: string;
  x: number;
  z: number;
  /** Ground height under the bouncer. */
  y: number;
  capRadius: number;
  /** Height of the springy top above the ground. */
  capHeight: number;
  /** Upward speed Milo gets when he lands on it. */
  bounceSpeed: number;
}

export interface StarSpec {
  id: string;
  x: number;
  y: number;
  z: number;
  /** Short spoken hint for where this star hides. */
  hint: string;
  /**
   * Set for a star out of reach of a jump from the ground below it: one in
   * the sky that Milo catches as he flies past on the back of an eagle, or
   * one in the air past a ramp that he catches as his kart flies off it, or
   * over a street, as his racer hops; one out on the water that he catches
   * from his boat; one on the balcony that the letter tube goes to; one high
   * over a hedge that he catches as his pony leaps it; or one on a cloud that
   * the wind of a big fan carries him up to.
   */
  ride?: "flying" | "driving" | "sailing" | "tube" | "riding" | "fan";
  /** So much further off than usual it can be caught, in metres: for a star in the open sky, which nobody can steer at to the metre. */
  wide?: number;
}

export interface StageSpec {
  /** Centre of the play mat where the mini-game happens. */
  x: number;
  y: number;
  z: number;
}

export interface NpcSpec {
  id: NpcId;
  name: string;
  species: Species;
  x: number;
  y: number;
  z: number;
  /** Direction the friend faces while idle. */
  yaw: number;
  /** Play mat for this friend's mini-game, if they host one. */
  stage?: StageSpec;
}

/** A little animal that hides somewhere in the world and follows Milo once found. */
export interface LittleOneSpec {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
}

/** The helping mission of a world: find the little ones and bring them to their grown-up. */
export interface MissionSpec {
  host: NpcId;
  kind: LittleKind;
  littleOnes: readonly LittleOneSpec[];
  /** A bed for each little one, in a world where they have a nest to go home to; otherwise they gather beside their grown-up. */
  beds?: readonly Point2[];
  /** Set where they are of a kind that hangs: how high on the map the rail over their beds is that they hang from by their feet. */
  hang?: number;
}

/** Something small and shiny that hides without a beam of light: finding them all is a hunt of its own. */
export interface TreasureSpec {
  id: string;
  x: number;
  y: number;
  z: number;
  /** Short spoken hint for where this one hides. */
  hint: string;
}

/** The treasure hunt of a world. */
export interface HuntSpec {
  kind: TreasureKind;
  items: readonly TreasureSpec[];
  /**
   * Set for a hunt that was added to a world children may already have
   * finished. Its treasures are there to find and earn a sticker of their
   * own, but the world is finished without them and they give no points, so
   * nothing a child has earned ever changes.
   */
  bonus?: true;
}

/** A world's helping job: what Milo does at a handful of places, each of which changes for good once he has. */
export type JobKind = "water" | "light" | "build" | "plant" | "dig" | "fill" | "hang" | "launch" | "wake" | "fly" | "raise" | "paint" | "polish" | "mend" | "prop" | "wind" | "open" | "pump" | "spin";

/** Every kind of helping job: one to a world. */
export const JOB_KINDS: readonly JobKind[] = ["water", "light", "build", "plant", "dig", "fill", "hang", "launch", "wake", "fly", "raise", "paint", "polish", "mend", "prop", "wind", "open", "pump", "spin"];

/** One place where the job is waiting: a bed of thirsty flowers, a dark lantern, a pile of sand... */
export interface JobSpotSpec {
  id: string;
  x: number;
  /** Ground height. */
  y: number;
  z: number;
  /** Short spoken hint for where it is. */
  hint: string;
  /**
   * Which way what waits at the place faces, as a turn (it faces sin, cos),
   * where that matters: a new door lies pointing at the house it is for.
   * Without one, each place is turned its own way. Where a breeze blows, it is
   * the way it faces only until Milo has helped (a race flag hangs that way).
   */
  turn?: number;
}

/**
 * The helping job of a world. Jobs came in a later update, when saved games
 * could already exist, so, like a bonus hunt, they earn a sticker of their own
 * and no points, and a world is finished without them: nothing a child has
 * earned ever changes.
 */
export interface JobSpec {
  kind: JobKind;
  spots: readonly JobSpotSpec[];
  /**
   * Which way the breeze blows at the places, as a turn (it blows towards
   * sin, cos): a kite flies out that way from its peg, and one waiting in the
   * grass lies pointing that way. Without one, each place is turned its own way.
   */
  breeze?: number;
  /**
   * Set where what Milo has helped is good to bounce on ever after: the soft
   * animals at the fair, once they are pumped up. How far such a thing's
   * springy top reaches from its middle, how high it is, and how fast it
   * sends Milo up (see bouncers.ts).
   */
  bounce?: Pick<BouncerSpec, "capRadius" | "capHeight" | "bounceSpeed">;
}

/** A flat stone that sings a note when Milo steps on it. */
export interface ChimeSpec {
  id: string;
  x: number;
  z: number;
  /** Ground height under the stone. */
  y: number;
  radius: number;
  /** Which note of the scale it sings, counted from the lowest stone (0). */
  note: number;
  /** Which way a singing toy with a front and a back is turned round the upright: a log lies along it, a shell fans out that way. Round stones and drums need none. */
  yaw?: number;
  /** How much longer than its `radius` a long singing toy is: like a xylophone's, lower notes come from longer logs. */
  stretch?: number;
  /** How high above the ground the top of a singing toy Milo climbs onto (a log) stands; flat stones and drums need none. */
  top?: number;
}

/**
 * A world's music box. It plays a short tune, lighting up each singing stone
 * as its note sounds, and Milo copies the tune by hopping on the stones. It
 * came in the same later update as the jobs, so, like them, it earns a
 * sticker of its own and no points, and a world is finished without it.
 */
export interface MusicSpec extends Point3 {
  /** Which way the box faces: towards where Milo comes from, with its stones behind it. */
  yaw: number;
  /** Short spoken hint for where it is. */
  hint: string;
}

export interface HomeSpec extends Point3 {
  /** The door faces the spawn point. */
  yaw: number;
  radius: number;
}

/** The hot-air balloon that carries Milo from world to world. */
export interface BalloonSpec extends Point3 {
  /** How close Milo has to be to climb in. */
  radius: number;
}

/** A circle that procedural scenery must leave free. */
export interface ClearZone {
  x: number;
  z: number;
  radius: number;
}

/** How far behind Milo the camera is to begin with, and at the least and the most, in metres on a wide screen. */
export interface CameraRange {
  start: number;
  least: number;
  most: number;
  /** How many metres round him whatever hides him melts away. Left out where that is a share of the screen. */
  clear?: number;
}

/** Everything that defines one world. */
export interface WorldDef {
  id: WorldId;
  name: string;
  /** Stars, counted over every world, a child needs before the balloon flies here. */
  unlockStars: number;
  config: WorldConfig;
  ground: Ground;
  spawn: Spawn;
  /** Ground height at a world position. Sea level is 0. */
  terrainHeight(x: number, z: number): number;
  /** Distance from a point to the nearest footpath. */
  pathDistance(x: number, z: number): number;
  /** Distance from the centre to the coast in a direction. */
  coastRadius(angle: number): number;
  /** True where the ground is ice and Milo slides a little. */
  slippery(x: number, z: number): boolean;
  /**
   * How hard this world pulls things down, as a share of the usual. Left out
   * everywhere but on the moon, where it is a half: Milo jumps twice as high
   * and floats down slowly.
   */
  gravity?: number;
  /**
   * Set in a world that lies under the sea: Milo swims. Holding the jump
   * button paddles him up through the water and letting go lets him sink
   * slowly. His feet never rise above `ceiling`, a height in world units that
   * lies well below the waves, so he cannot leave the water.
   */
  swim?: { ceiling: number };
  /**
   * Set in a world where he can be high up in the air: Milo has a parachute
   * there. It opens by itself when he comes down from further up than any hop
   * or bounce takes him, and he floats down under it wherever he steers.
   */
  chute?: boolean;
  /**
   * How far down the camera looks when Milo arrives, in radians. Left out
   * where the usual view is best; on the moon it looks up a little more, so
   * the stars and the Earth are in the picture.
   */
  cameraPitch?: number;
  /**
   * The same for the first moments only: how far down it looks until Milo has
   * walked a few metres, where the best of the island is so high up that the
   * usual view cuts it off.
   */
  firstLook?: number;
  /** How far behind Milo the camera is. Left out where it is as on every island. */
  cameraRange?: CameraRange;
  stars: readonly StarSpec[];
  npcs: readonly NpcSpec[];
  mission: MissionSpec;
  /** The mini-games played here, in the order their friends are met. */
  puzzles: readonly PuzzleId[];
  /** Treasures to hunt for, in the worlds that have them. */
  hunt?: HuntSpec;
  /** Something to help with at a few places around the world. */
  job: JobSpec;
  /** Musical stepping stones. */
  chimes: readonly ChimeSpec[];
  /** What a child hears them called: "stones" in most worlds, "drums" where they are little drums, "logs" where they are hollow logs, "crystals" on the moon, "shells" under the sea, "bells" in the mountains, "barrels" in the canyon. */
  chimeWord: "stones" | "drums" | "logs" | "crystals" | "shells" | "bells" | "barrels" | "pipes" | "sleepers" | "floats" | "toadstools" | "cogs" | "cushions" | "lanterns" | "propellers";
  /** The music box that plays tunes for Milo to copy on the stones. */
  music: MusicSpec;
  bridges: readonly BridgeSpec[];
  steps: readonly StepSpec[];
  /** Ground that carries whoever stands on it, in the worlds that have some. */
  movers?: readonly MoverSpec[];
  /** Clouds to stand on, and the fans whose wind goes up to them, in the world that has them. */
  clouds?: readonly CloudSpec[];
  fans?: readonly FanSpec[];
  /**
   * Ground laid on the terrain, with edges too crisp for the height grid: how
   * high it lies at a point, or -Infinity where there is none. The
   * continents of the World Garden are such ground.
   */
  laidGround?(x: number, z: number): number;
  bouncers: readonly BouncerSpec[];
  home: HomeSpec;
  signpost: Point3;
  balloon: BalloonSpec;
  /** What the title screen camera circles around. */
  menuFocus: Point3;
  /**
   * How high the title screen camera flies. Left out where the usual height
   * is best; over the mountains it flies higher, so it clears the summit.
   */
  menuHeight?: number;
  /**
   * What Milo's feet land on at a point, in a world whose ground changes
   * underfoot: grass at the foot of a mountain and snow near its top. Left
   * out where the whole world is one `ground`.
   */
  groundAt?(x: number, z: number): Ground;
  /** The rides and courses of the games played out in the world, in the world that has them. */
  courses?: Courses;
  /** The kart circuit and the kart's parking place, in the world that is driven. */
  drive?: DriveSpec;
}

/** What a world that is driven has for its kart. */
export interface DriveSpec {
  /**
   * The circuit: where each pair of its straights would meet, with the
   * radius of the bend that rounds the corner off, and half the road's width.
   */
  circuit: {
    corners: readonly (Point2 & { radius: number })[];
    halfWidth: number;
  };
  /** Where the kart waits when nobody is driving it, and which way it points. */
  bay: Point3 & { yaw: number };
}

/** A line through the world, with the height of each of its points. */
export type Route = readonly Point3[];

/**
 * A fork in the sled run: a snowman, a rock or a little pine stands in the
 * middle of the run, which widens round it, and the sleds pass it on the left
 * or on the right.
 */
export interface ForkSpec {
  id: string;
  /** How far along the run its middle is. */
  at: number;
  /** What stands in the middle. */
  kind: "snowman" | "rock" | "pine";
}

/** The sled run of the sled race: a groove in the snow from the top of the mountain to the finish. */
export interface SledRunSpec {
  /** The middle of the run, from the start gate down to the finish line, as points on the ground. */
  line: readonly Point2[];
  /** Half the width of the run, and of the run where it widens round a fork. */
  halfWidth: number;
  forkHalfWidth: number;
  forks: readonly ForkSpec[];
  /** How far along the run the finish line is. Past it, the sleds slow to a stop. */
  finish: number;
}

/** Something in the sky that Milo and the eagle fly past high or low, or over or under. */
export interface SkySiteSpec {
  id: string;
  /** How far round the eagle's loop it is. */
  at: number;
  /** A pair of hoops, one high and one low; or something to fly over or under. */
  kind: "hoops" | "rainbow" | "cloud" | "arch";
}

/** The eagle's loop round the mountain, and what she flies past on the way. */
export interface SkyRouteSpec {
  /** The loop, as points in the sky. The last one joins back to the first. */
  loop: Route;
  sites: readonly SkySiteSpec[];
  /** Where the eagle perches, and takes off from and lands. */
  perch: Point3 & { yaw: number };
}

/** The climbing rock: a wall of handholds facing out from the mountain. */
export interface ClimbingWallSpec extends Point3 {
  /** The way the wall faces, towards where Milo stands to climb. */
  yaw: number;
  /** How wide the face is, and how high its top is above its foot. */
  width: number;
  height: number;
  /** How far apart the rows of handholds are, and the handholds in a row. */
  rowGap: number;
  columnGap: number;
}

/** A pen in the lambs' meadow: a little fenced yard with a gate on the meadow side. */
export interface PenSpec extends Point2 {
  id: string;
  /** Half its width and depth. */
  halfWidth: number;
  halfDepth: number;
}

/** The lambs' meadow and its pens. */
export interface PaddockSpec extends Point3 {
  /** Half its width (east to west) and depth (north to south). */
  halfWidth: number;
  halfDepth: number;
  /** The pens along its north side, their gates opening south into the meadow. */
  pens: readonly PenSpec[];
}

/** The cable car: a cabin that runs on a cable between a station in the village and one at the top. */
export interface CableCarSpec {
  /** The cable, from the bottom station's platform up to the top one's, over its towers. */
  cable: Route;
  /** Where Milo stands to get in at the bottom and at the top, and where he steps out. */
  bottom: Point3 & { yaw: number };
  top: Point3 & { yaw: number };
}

/** Everything built for the games of a world played out in it, and its cable car. */
export interface Courses {
  sledRun: SledRunSpec;
  skyRoute: SkyRouteSpec;
  climbingWall: ClimbingWallSpec;
  paddock: PaddockSpec;
  cableCar: CableCarSpec;
}

/** A world ready for play: its definition plus the lookups the game needs every frame. */
export interface World extends WorldDef {
  /** The one height grid shared by rendering, physics and game logic. */
  heightGrid(): HeightGrid;
  /** Runtime ground height (fast path). */
  groundHeight(x: number, z: number): number;
  /** Height of a step top, a bridge deck or laid ground at a point, or -Infinity where there is only bare ground. */
  propHeight(x: number, z: number): number;
  /** Height of the surface Milo would stand on at a point: the ground, a step or a bridge deck. */
  supportHeight(x: number, z: number): number;
  npc(id: NpcId): NpcSpec;
}

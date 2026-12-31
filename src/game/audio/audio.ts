/**
 * Sound effects and music. Every sound is a tiny synthesized MP3 (see
 * scripts/generate-sounds.mjs), played with Howler.
 *
 * Two rules keep the sound dependable. Both are about what Howler would
 * otherwise do by itself:
 *
 * - A player is only made from a sound the game already holds as data, so
 *   Howler never fetches a file. When a fetch of its own fails (a page opened
 *   straight from a disk, a frame without an origin, a network hiccup) it
 *   quietly plays that sound through an <audio> element instead.
 * - A player is only kept if it runs on the Web Audio engine.
 *
 * Played through <audio> elements, a volume or speed set right after play()
 * lands in a queue that nothing empties: effects stay at full volume and
 * finished players are never used again. So where the data or the engine is
 * missing the game stays silent, and Settings says so.
 */
import { Howl, Howler } from "howler";
import type { PlaceId, PlaceSound } from "./places";
import { soundUrl, toDataAddress } from "./soundFiles";

export type SfxId =
  | "star"
  | "jump"
  | "land"
  | "step"
  | "splash"
  | "tap"
  | "pick"
  | "correct"
  | "tryagain"
  | "win"
  | "levelup"
  | "peep"
  | "quack"
  | "hoot"
  | "bear"
  | "honk"
  | "yip"
  | "grunt"
  | "bounce"
  | "bubble"
  | "crunch"
  | "whoosh"
  | "sand"
  | "hum"
  | "click"
  | "ook"
  | "rustle"
  | "snuffle"
  | "chitter"
  | "churr"
  | "toot"
  | "coo"
  | "rawr"
  | "low"
  | "knock"
  | "gem"
  | "chime"
  | "pour"
  | "glow"
  | "pat"
  | "sprout"
  | "dig"
  | "trumpet"
  | "munch"
  | "blub"
  | "whinny"
  | "chirp"
  | "glug"
  | "squeak"
  | "blink"
  | "squawk"
  | "ribbit"
  | "yawn"
  | "tweet"
  | "patter"
  | "purr"
  | "woof"
  | "moo"
  | "baa"
  | "liftoff"
  | "neigh"
  | "eep"
  | "bloop"
  | "whistle"
  | "puff"
  | "pearl"
  | "paddle"
  | "kee"
  | "twitter"
  | "chuff"
  | "maa"
  | "hmm"
  | "flutter"
  | "swish"
  | "boop"
  | "callout"
  | "flap"
  | "clack"
  | "wobble"
  | "ding"
  | "slide"
  | "jingle"
  | "clunk"
  | "chatter"
  | "cheep"
  | "boom"
  | "cluck"
  | "grumble"
  | "heehaw"
  | "snort"
  | "hoist"
  | "rev"
  | "putter"
  | "bonk"
  | "zoom"
  | "thump"
  | "lap"
  | "nyoom"
  | "beep"
  | "dingdong"
  | "park"
  | "skittle"
  | "tailslap"
  | "huff"
  | "beakclap"
  | "rattat"
  | "oink"
  | "nibble"
  | "sniff"
  | "scoop"
  | "sandpour"
  | "winch"
  | "stack"
  | "plank"
  | "creak"
  | "rumble"
  | "gurgle"
  | "twist"
  | "fountain"
  | "tock"
  | "brush"
  | "bleat"
  | "dook"
  | "rattle"
  | "nicker"
  | "mumble"
  | "crow"
  | "bellow"
  | "polish"
  | "railWhistle"
  | "steamUp"
  | "steamDown"
  | "hiss"
  | "joints"
  | "turntable"
  | "coupling"
  | "shunt"
  | "tick"
  | "bong"
  | "arrr"
  | "ahoy"
  | "craw"
  | "snip"
  | "hoom"
  | "ork"
  | "gabble"
  | "mend"
  | "coin"
  | "stow"
  | "chalk"
  | "buoy"
  | "shipbell"
  | "tickle"
  | "whir"
  | "tictac"
  | "twinkle"
  | "brrm"
  | "bumble"
  | "zither"
  | "liftwings"
  | "foldwings"
  | "seed"
  | "drip"
  | "dab"
  | "slice"
  | "drum"
  | "twine"
  | "burr"
  | "mrrow"
  | "caw"
  | "hoho"
  | "gekko"
  | "lilt"
  | "wuffle"
  | "hoverUp"
  | "hoverDown"
  | "hop"
  | "cushion"
  | "boost"
  | "tubeIn"
  | "tubeOut"
  | "windup"
  | "card"
  | "bip"
  | "beepboop"
  | "gear"
  | "crank"
  | "cogbell"
  | "cuckoo"
  | "clip"
  | "flick"
  | "lever"
  | "spark"
  | "fizzle"
  | "glint"
  | "bloom"
  | "belt"
  | "plop"
  | "cityclock"
  | "burble"
  | "aroom"
  | "prrow"
  | "whoop"
  | "peeow"
  | "awoo"
  | "mip"
  | "shutters"
  | "whicker"
  | "patpat"
  | "apple"
  | "hoof"
  | "hoofcanter"
  | "hoofgallop"
  | "hoofland"
  | "bubbleon"
  | "bubbleoff"
  | "herald"
  | "stone"
  | "unroll"
  | "harp"
  | "page"
  | "shelve"
  | "flit"
  | "skitter"
  | "tutut"
  | "keewee"
  | "wheeoo"
  | "chortle"
  | "warble"
  | "inflate"
  | "ballin"
  | "ballout"
  | "organ"
  | "ratchet"
  | "trundle"
  | "putt"
  | "holed"
  | "hoopla"
  | "quarter"
  | "chirrup"
  | "ahonk"
  | "ara"
  | "clatter"
  | "skippity"
  | "hrumm"
  | "snorfle"
  | "pinwheel"
  | "propUp"
  | "propDown"
  | "takeoff"
  | "touchdown"
  | "looping"
  | "gust"
  | "chute"
  | "skyring"
  | "skypuff"
  | "pomp"
  | "camera"
  | "radio"
  | "skylark"
  | "snoreIn"
  | "snoreOut"
  | "cloudyawn"
  | "cloudup"
  | "cloudhop"
  | "hooray"
  | "manyfeet"
  | "softlight"
  | "theend"
  // Friendship Field: Milo's call, everybody's aww, and the bell of a flower that opens.
  | "followcall"
  | "aww"
  | "bluebell";

/**
 * Mix level of each effect, relative to the sound volume setting. The friends'
 * hellos are set by how loud each is on a phone's little speaker, all within
 * eight decibels: see `hellos.test.ts`.
 */
const SFX_LEVELS: Record<SfxId, number> = {
  star: 0.9,
  jump: 0.55,
  land: 0.7,
  step: 0.45,
  splash: 0.45,
  tap: 0.6,
  pick: 0.6,
  correct: 0.85,
  tryagain: 0.6,
  win: 0.9,
  levelup: 0.9,
  peep: 0.7,
  quack: 0.7,
  hoot: 0.75,
  bear: 0.8,
  honk: 0.7,
  yip: 0.7,
  grunt: 0.8,
  bounce: 0.75,
  bubble: 0.7,
  crunch: 0.4,
  whoosh: 0.7,
  sand: 0.4,
  hum: 0.8,
  click: 0.83,
  ook: 0.7,
  rustle: 0.4,
  snuffle: 0.5,
  chitter: 0.65,
  churr: 0.75,
  toot: 0.7,
  coo: 0.9,
  rawr: 0.7,
  low: 0.8,
  knock: 0.7,
  gem: 0.9,
  chime: 0.75,
  pour: 0.8,
  glow: 0.8,
  pat: 0.8,
  sprout: 0.8,
  dig: 0.8,
  trumpet: 0.7,
  munch: 0.74,
  blub: 0.88,
  whinny: 0.7,
  chirp: 0.45,
  glug: 0.8,
  squeak: 0.49,
  blink: 0.75,
  squawk: 0.65,
  ribbit: 0.75,
  yawn: 0.7,
  tweet: 0.8,
  patter: 0.46,
  purr: 0.75,
  woof: 0.7,
  moo: 0.8,
  baa: 0.7,
  liftoff: 0.8,
  neigh: 0.7,
  eep: 0.46,
  bloop: 0.75,
  whistle: 0.47,
  puff: 0.75,
  pearl: 0.8,
  // Milo paddles three times a second while the button is held: a soft swish, like a footstep.
  paddle: 0.3,
  kee: 0.52,
  twitter: 0.6,
  chuff: 0.86,
  maa: 0.7,
  hmm: 0.75,
  flutter: 0.8,
  // The mountain games' own sounds come every few seconds while a game is on: a little softer than a one-off.
  swish: 0.55,
  boop: 0.6,
  callout: 0.45,
  flap: 0.6,
  clack: 0.6,
  wobble: 0.6,
  ding: 0.85,
  slide: 0.6,
  jingle: 0.7,
  clunk: 0.75,
  chatter: 0.6,
  cheep: 0.46,
  boom: 0.75,
  cluck: 0.75,
  grumble: 0.88,
  heehaw: 0.65,
  snort: 0.75,
  hoist: 0.8,
  // The kart's own sounds come often while Milo drives: a little softer than a one-off.
  rev: 0.6,
  putter: 0.55,
  bonk: 0.55,
  zoom: 0.55,
  thump: 0.55,
  lap: 0.7,
  nyoom: 0.5,
  beep: 0.6,
  dingdong: 0.75,
  park: 0.7,
  skittle: 0.55,
  // Builder's Town. Its friends' hellos sit with the other friends'; the machines' sounds come with every press
  // of a lever, so they are softer; nothing here is louder than the canyon's loudest.
  tailslap: 0.7,
  huff: 0.75,
  beakclap: 0.75,
  rattat: 0.65,
  oink: 0.7,
  nibble: 0.49,
  sniff: 0.75,
  scoop: 0.65,
  sandpour: 0.6,
  winch: 0.5,
  stack: 0.6,
  plank: 0.6,
  creak: 0.55,
  rumble: 0.6,
  gurgle: 0.65,
  twist: 0.6,
  fountain: 0.75,
  tock: 0.6,
  brush: 0.75,
  bleat: 0.7,
  dook: 0.7,
  rattle: 0.85,
  nicker: 0.9,
  mumble: 0.75,
  crow: 0.6,
  bellow: 0.8,
  polish: 0.8,
  // The engine's own sounds come often while Milo drives it: a little softer than a one-off.
  railWhistle: 0.6,
  steamUp: 0.6,
  steamDown: 0.55,
  hiss: 0.45,
  joints: 0.4,
  turntable: 0.5,
  coupling: 0.6,
  shunt: 0.55,
  tick: 0.55,
  bong: 0.75,
  arrr: 0.75,
  ahoy: 0.7,
  craw: 0.68,
  snip: 0.76,
  hoom: 0.84,
  ork: 0.7,
  gabble: 0.7,
  mend: 0.8,
  coin: 0.6,
  stow: 0.6,
  chalk: 0.55,
  buoy: 0.65,
  shipbell: 0.75,
  tickle: 0.65,
  whir: 0.8,
  tictac: 0.65,
  twinkle: 0.7,
  brrm: 0.75,
  bumble: 0.7,
  zither: 0.68,
  liftwings: 0.65,
  foldwings: 0.6,
  seed: 0.6,
  drip: 0.6,
  dab: 0.55,
  slice: 0.65,
  drum: 0.75,
  twine: 0.75,
  // Cogwheel City. What sounds with every press or every step of a robot is softer than a one-off.
  burr: 0.8,
  mrrow: 0.7,
  caw: 0.65,
  hoho: 0.8,
  gekko: 0.65,
  lilt: 0.7,
  wuffle: 0.75,
  hoverUp: 0.6,
  hoverDown: 0.55,
  hop: 0.5,
  cushion: 0.45,
  boost: 0.55,
  tubeIn: 0.65,
  tubeOut: 0.65,
  windup: 0.75,
  card: 0.55,
  bip: 0.42,
  beepboop: 0.65,
  gear: 0.55,
  crank: 0.55,
  cogbell: 0.75,
  cuckoo: 0.7,
  clip: 0.55,
  flick: 0.55,
  lever: 0.6,
  spark: 0.5,
  fizzle: 0.5,
  glint: 0.5,
  bloom: 0.7,
  belt: 0.5,
  plop: 0.55,
  cityclock: 0.75,
  burble: 0.8,
  aroom: 0.77,
  prrow: 0.7,
  whoop: 0.7,
  peeow: 0.65,
  awoo: 0.7,
  mip: 0.7,
  shutters: 0.75,
  whicker: 0.65,
  patpat: 0.6,
  apple: 0.55,
  hoof: 0.35,
  hoofcanter: 0.4,
  hoofgallop: 0.42,
  hoofland: 0.55,
  bubbleon: 0.6,
  bubbleoff: 0.65,
  herald: 0.75,
  stone: 0.7,
  unroll: 0.55,
  harp: 0.6,
  page: 0.5,
  shelve: 0.6,
  flit: 0.55,
  skitter: 0.7,
  tutut: 0.7,
  keewee: 0.5,
  wheeoo: 0.48,
  chortle: 0.86,
  warble: 0.54,
  inflate: 0.8,
  ballin: 0.7,
  ballout: 0.65,
  organ: 0.7,
  ratchet: 0.5,
  trundle: 0.7,
  putt: 0.7,
  holed: 0.75,
  hoopla: 0.6,
  quarter: 0.65,
  // Skylark Airfield. A loop, a ring and a puff may come again and again, so they are softer than a one-off.
  chirrup: 0.55,
  ahonk: 0.75,
  ara: 0.6,
  clatter: 0.75,
  skippity: 0.55,
  hrumm: 0.75,
  snorfle: 0.75,
  pinwheel: 0.75,
  propUp: 0.65,
  propDown: 0.6,
  takeoff: 0.5,
  touchdown: 0.65,
  looping: 0.45,
  gust: 0.6,
  chute: 0.7,
  skyring: 0.55,
  skypuff: 0.6,
  pomp: 0.65,
  camera: 0.65,
  radio: 0.45,
  skylark: 0.7,
  // The last chapter. Snores, hops, two hundred friends' feet and the lights in the sky come again and again.
  snoreIn: 0.6,
  snoreOut: 0.6,
  cloudyawn: 0.6,
  cloudup: 0.55,
  cloudhop: 0.6,
  hooray: 0.75,
  manyfeet: 0.55,
  softlight: 0.45,
  theend: 0.75,
  followcall: 0.55,
  aww: 0.6,
  bluebell: 0.5,
};

/** Every effect, each of which plays once when something happens. */
export const SFX_IDS = Object.keys(SFX_LEVELS) as SfxId[];

/** One tune per world, and two for the last chapter: a lullaby over the wide sea, and a dance for the party. */
export type MusicId =
  | "music"
  | "music-snow"
  | "music-beach"
  | "music-meadow"
  | "music-valley"
  | "music-savanna"
  | "music-jungle"
  | "music-moon"
  | "music-reef"
  | "music-peaks"
  | "music-canyon"
  | "music-town"
  | "music-railway"
  | "music-harbour"
  | "music-garden"
  | "music-city"
  | "music-castle"
  | "music-funfair"
  | "music-airfield"
  | "music-sea"
  | "music-party"
  | "music-field";

/**
 * Each music file has one second of lead-in, then a seamless loop:
 * [start, length, repeat] in milliseconds (see scripts/generate-sounds.mjs).
 */
export const MUSIC_LOOPS: Record<MusicId, [number, number, boolean]> = {
  music: [1000, 40000, true],
  "music-snow": [1000, 24000, true],
  "music-beach": [1000, 38400, true],
  "music-meadow": [1000, 24000, true],
  "music-valley": [1000, 28800, true],
  "music-savanna": [1000, 24000, true],
  "music-jungle": [1000, 24000, true],
  "music-moon": [1000, 24000, true],
  "music-reef": [1000, 24000, true],
  "music-peaks": [1000, 24000, true],
  "music-canyon": [1000, 25600, true],
  "music-town": [1000, 30000, true],
  "music-railway": [1000, 24000, true],
  "music-harbour": [1000, 24000, true],
  "music-garden": [1000, 30000, true],
  "music-city": [1000, 28800, true],
  "music-castle": [1000, 28800, true],
  "music-funfair": [1000, 26400, true],
  "music-airfield": [1000, 26880, true],
  "music-sea": [1000, 35200, true],
  "music-party": [1000, 33600, true],
  "music-field": [1000, 48000, true],
};

/** The engines there are to hear: the kart's hum, the steam engine's chuffs, the hover racer's whirr and the little plane's purr, made alike; and, though they have none, the fair's big ball rolling along and everybody's feet as they run after Milo. */
export type EngineId = "engine" | "engine-steam" | "engine-hover" | "engine-ball" | "engine-plane" | "engine-feet";

/**
 * The kart's engine hums all the while Milo drives: a quarter of a second of
 * lead-in, then a seamless loop, [start, length, repeat] in milliseconds (see
 * scripts/generate-sounds.mjs). So do the others; and the loop of the feet is
 * longer, so that no single foot is known again.
 */
const ENGINE_LOOPS: Readonly<Record<EngineId, [number, number, boolean]>> = {
  engine: [250, 1280, true],
  "engine-steam": [250, 1280, true],
  "engine-hover": [250, 1280, true],
  "engine-ball": [250, 1280, true],
  "engine-plane": [250, 1280, true],
  "engine-feet": [250, 3840, true],
};
const ENGINES = Object.keys(ENGINE_LOOPS) as readonly EngineId[];

/** The engine's place in the mix at full speed: it hums on and on, so it sits under everything else. */
const ENGINE_LEVEL = 0.3;

/** How the kart's engine sounds: how fast its hum plays (1 is as it was made) and how loud it is, from 0 to 1. */
export interface EngineSound {
  /** Which engine it is: the kart's, unless it says so. */
  id?: EngineId;
  rate: number;
  volume: number;
}

/** Falling and running water, and the waves along a shore: a quarter of a second of lead-in and a loop, as with the engines (see scripts/generate-sounds.mjs). */
const PLACE_LOOPS: Readonly<Record<PlaceId, [number, number, boolean]>> = {
  "place-water": [250, 3840, true],
  "place-shore": [250, 7680, true],
};
const PLACE_IDS = Object.keys(PLACE_LOOPS) as readonly PlaceId[];

/** The place in the mix of a place at its loudest: under the tune, which is under all that happens. */
const PLACE_LEVEL = 0.26;
/** How long it takes to get as loud as it should be, or to fade away: longer than it is from one look at where Milo is to the next, so that it swells evenly. */
const PLACE_FADE_MS = 700;

export type SoundName = SfxId | MusicId | EngineId | PlaceId;

const isMusic = (name: SoundName): name is MusicId => name in MUSIC_LOOPS;
const isEngine = (name: SoundName): name is EngineId => (ENGINES as readonly SoundName[]).includes(name);

const isPlace = (name: SoundName): name is PlaceId => name in PLACE_LOOPS;

/** Every sound the game has: the effects, the music, the engines and the places. */
export const SOUND_NAMES: readonly SoundName[] = [...SFX_IDS, ...(Object.keys(MUSIC_LOOPS) as MusicId[]), ...ENGINES, ...PLACE_IDS];

/** After an effect has begun, the same one is not begun again for so long: at most three times a second, whatever asks for it. */
export const SAME_AGAIN_MS = 330;

/**
 * The effects that may come as fast as they are asked for, because each of
 * them counts: the notes of a run, what is counted or drummed aloud, what a
 * child's own finger does, and feet, on
 * land and in the water, which keep their own time.
 */
const EACH_COUNTS: ReadonlySet<SfxId> = new Set<SfxId>([
  ...(["chime", "bluebell", "cloudhop", "ding", "zither", "spark", "glint", "seed", "drip", "skyring", "skypuff", "coin", "skittle"] as const),
  ...(["tock", "tick", "drum", "bip", "chalk", "apple", "ratchet"] as const),
  ...(["tap", "pick", "click", "flick", "dab", "twist", "clip", "card"] as const),
  ...(["step", "crunch", "sand", "rustle", "hoof", "hoofcanter", "hoofgallop", "paddle"] as const),
]);

/**
 * What is heard on every island, and so is asked for before all the other
 * effects: a finger's tap first, then what Milo does by himself, what he
 * finds, and what every game sounds like.
 */
export const HEARD_EVERYWHERE: readonly SfxId[] = [
  ...(["tap", "jump", "land", "step", "sand", "crunch", "rustle", "splash"] as const),
  ...(["star", "gem", "chime", "bounce", "peep", "whoosh"] as const),
  ...(["pick", "correct", "tryagain", "win", "levelup"] as const),
];

/**
 * So many sound files are on their way at the same time. On a slow line what
 * is asked for all at once arrives all at once, at the end; but a phone that is
 * busy building the island gets round to asking for more only now and then, and
 * the line must not stand still meanwhile. A tune is as big as some thirty of
 * the others: so many of them are asked for with it, and hardly any more until
 * it is here, or it would never be.
 */
const AT_ONCE = { most: 48, withTune: 24, besideTune: 2 } as const;

const MUSIC_LEVEL = 0.55;
/** How much of that is left while a story is read, and how long it takes to get softer or louder. */
const QUIET = { level: 0.4, ms: 600 } as const;
/** While somebody says a line the tune takes half such a step back: soon, and it comes back slowly. */
const SAID = { level: 0.7, down: 200, up: 600 } as const;
const MUSIC_FADE_MS = 1500;

/** How long after a sound could not be read it is asked for again, in milliseconds: a tune by itself, and any other the next time it is wanted. */
export const AGAIN_MS = 15_000;

export interface AudioSettings {
  music: number;
  sound: number;
  musicOn: boolean;
  soundOn: boolean;
}

export interface PlayOptions {
  /** Extra volume factor, 0..1. */
  volume?: number;
  /** Playback speed; small random changes keep repeated sounds fresh. */
  rate?: number;
  /** Heard even right after the last one of its name: it keeps a time of its own, like a foot in the water. */
  each?: boolean;
}

/** The part of a Howler player the game uses. */
export interface Player {
  /** Starts the sound, or the named part of it. The number stands for this one playing of it. */
  play(part?: string): number;
  stop(): unknown;
  /** How loud it is just now, half way through a fade as well. */
  volume(): number;
  volume(volume: number, playing?: number): unknown;
  rate(rate: number, playing: number): unknown;
  fade(from: number, to: number, ms: number): unknown;
  /** "loaded" once the sound is unpacked. All that is asked of it before that is done at once then, and not in any order one can count on. */
  state(): string;
  once(event: "load", then: () => void): unknown;
  /** Stops the sound and lets go of the room it takes unpacked. The player is of no more use. */
  unload(): unknown;
}

interface PlayerOptions {
  volume?: number;
  sprite?: Record<string, [number, number, boolean]>;
}

/** What the sound needs from the browser. The tests hand in a stand-in. */
export interface AudioBrowser {
  /** A sound file as a data address, or null where this page cannot read it. One that is not wanted just now lets the game's code go first. */
  read(url: string, wantedNow: boolean): Promise<string | null>;
  /** A player for a sound held as data, or null where the browser has no Web Audio engine. */
  createPlayer(data: string, options?: PlayerOptions): Player | null;
  /** Silences or restores everything at once. */
  mute(muted: boolean): void;
}

const webBrowser: AudioBrowser = {
  async read(url, wantedNow) {
    try {
      const response = await fetch(url, { priority: wantedNow ? "auto" : "low" });
      if (!response.ok) return null;
      return toDataAddress(new Uint8Array(await response.arrayBuffer()));
    } catch {
      // Opened straight from a disk, shown in a frame without an origin, or the network has gone.
      return null;
    }
  },
  createPlayer(data, options) {
    // No engine at all: say so before Howler reaches for an <audio> element.
    if (typeof AudioContext === "undefined" && !("webkitAudioContext" in window)) return null;
    const howl = new Howl({ src: [data], format: ["mp3"], preload: true, ...options });
    if (Howler.usingWebAudio) return howl;
    // The engine is there but would not start.
    howl.unload();
    return null;
  },
  mute(muted) {
    Howler.mute(muted);
  },
};

/**
 * Plays the game's sounds. The effects and the engines are all read at the
 * start and held ready, so that each is heard the moment it is wanted: those
 * first that will be wanted first. The worlds' tunes are most of all there is
 * to read, and half a minute of music takes some five megabytes unpacked, so
 * a tune is read when Milo first comes to its world and only the one of the
 * world he is in is held ready.
 */
export class AudioManager {
  private readonly browser: AudioBrowser;
  /** Milliseconds since some moment. */
  private readonly clock: () => number;
  /** The sounds the game holds as data, each ready to become a player. */
  private data = new Map<SoundName, string>();
  private players = new Map<SoundName, Player>();
  /** The files that are being read. */
  private reading = new Set<SoundName>();
  /** How many have been asked for since a tune was. */
  private sinceTune = 0;
  /** Those that will be asked for as soon as others have come, in this order. */
  private queue: SoundName[] = [];
  /** What is heard on the island where Milo is, or is on his way to. */
  private nearby: readonly SoundName[] = [];
  /** When each of the short sounds turned out not to come, of those that could not be read. */
  private missed = new Map<SoundName, number>();
  /** Asks again for a tune that could not be read. */
  private again: ReturnType<typeof setTimeout> | undefined;
  private prepared = false;
  /** True once every file asked for at the start has come or has turned out not to. */
  private settled = false;
  /** Browsers only allow sound, and so players, once the player has touched the page. */
  private touched = false;
  /** False once the browser has turned out to have no Web Audio engine. */
  private engine = true;
  private listeners = new Set<() => void>();
  /** The tune that belongs to the world Milo is in. */
  private tune: MusicId = "music";
  /** The tune that is sounding right now, if any. */
  private playingTune: MusicId | null = null;
  private musicWanted = false;
  /** A story is being read, and the music plays softly. */
  private quiet = false;
  private said = false;
  /** How the kart's engine should sound, or null while nobody drives. */
  private engineWanted: EngineSound | null = null;
  /** The engine that is humming, and the one playing of its hum, while it hums. */
  private engineHum: { id: EngineId; playing: number } | null = null;
  /** What is to be heard of the place Milo is at, or null where all is quiet. */
  private placeWanted: PlaceSound | null = null;
  /** The places' sounds that are playing: which playing of it, how loud and how fast it was last told to be, and what stops it once it has faded away. */
  private places = new Map<PlaceId, { playing: number; volume: number; rate: number; ends?: ReturnType<typeof setTimeout> }>();
  /** When each effect last began. */
  private began = new Map<SfxId, number>();
  private settings: AudioSettings = { music: 0.5, sound: 0.8, musicOn: true, soundOn: true };

  constructor(browser: AudioBrowser = webBrowser, clock: () => number = () => performance.now()) {
    this.browser = browser;
    this.clock = clock;
  }

  /**
   * False where the game has to stay silent: not one sound could be read, or
   * the browser has no Web Audio engine. True for as long as that is not known.
   */
  get available(): boolean {
    if (!this.engine) return false;
    return this.data.size > 0 || !this.settled;
  }

  /** Calls back whenever `available` may have changed. Returns a function that ends the calls. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Takes sounds that travel inside the script (the plain-files build): data addresses by name. */
  embed(sounds: Readonly<Record<string, string>>): void {
    for (const name of SOUND_NAMES) {
      const data = sounds[name];
      if (data !== undefined) this.hold(name, data);
    }
  }

  /**
   * Reads the sound files the game does not hold yet, of the tunes only the
   * one of the world Milo is in. This makes no sound, so it need not wait for
   * a touch, and the first tap can already be heard. Safe to call more than
   * once.
   */
  prepare(): void {
    if (this.prepared) return;
    this.prepared = true;
    const inOrder = new Set<SoundName>([...HEARD_EVERYWHERE, ...this.nearby, ...SOUND_NAMES]);
    this.queue = [...inOrder].filter((name) => !isMusic(name) && !this.data.has(name));
    this.readTune();
    this.readOn();
  }

  /** Makes the players, at the first touch of the page. Safe to call more than once. */
  load(): void {
    if (this.touched) return;
    this.touched = true;
    this.prepare();
    for (const name of this.data.keys()) if (!isMusic(name)) this.makePlayer(name);
    this.syncMusic();
  }

  play(id: SfxId, options: PlayOptions = {}): void {
    if (!this.settings.soundOn || this.settings.sound <= 0) return;
    // Not here yet, or no sound on this page at all: an effect that would come late is better left out, but it is here for the next time.
    const player = this.players.get(id);
    if (!player) return this.askNow(id);
    if (!options.each && !EACH_COUNTS.has(id)) {
      const now = this.clock();
      if (now - (this.began.get(id) ?? -Infinity) < SAME_AGAIN_MS) return;
      this.began.set(id, now);
    }
    const playing = player.play();
    player.volume(SFX_LEVELS[id] * this.settings.sound * (options.volume ?? 1), playing);
    if (options.rate !== undefined) player.rate(options.rate, playing);
  }

  /** Starts (or keeps) the background music, if music is switched on. */
  startMusic(): void {
    this.musicWanted = true;
    this.syncMusic();
  }

  stopMusic(): void {
    this.musicWanted = false;
    this.syncMusic();
  }

  /** Lets the music play softly while a story is read, and as loud as before after it. */
  setQuiet(quiet: boolean): void {
    if (quiet === this.quiet) return;
    this.quiet = quiet;
    this.fadeMusic(QUIET.ms);
  }

  /** Lets the tune step back a little while a line is said, and come back after it. Where a story is read it is softer than that already. */
  setSaid(said: boolean): void {
    if (said === this.said) return;
    this.said = said;
    if (!this.quiet) this.fadeMusic(said ? SAID.down : SAID.up);
  }

  private fadeMusic(ms: number): void {
    const music = this.playingTune === null ? undefined : this.players.get(this.playingTune);
    // It may not be as loud or as soft yet as it was last asked to be.
    music?.fade(music.volume(), this.musicVolume(), ms);
  }

  /** Chooses the tune. If music is playing, the old tune stops and the new one fades in as soon as it is here. */
  setMusic(tune: MusicId): void {
    if (tune === this.tune) return;
    this.players.get(this.tune)?.unload();
    this.players.delete(this.tune);
    this.playingTune = null;
    this.tune = tune;
    this.readTune();
    this.syncMusic();
  }

  /** What is heard on the island where Milo is, or is on his way to: it is asked for before what is only heard elsewhere. */
  setNearby(sounds: readonly SoundName[]): void {
    this.nearby = sounds;
    this.askFirst(sounds);
  }

  /** Hums the kart's engine as fast and as loud as asked, the same hum from one call to the next, or stops it with null. */
  setEngine(engine: EngineSound | null): void {
    this.engineWanted = engine;
    this.syncEngine();
  }

  /** Lets the place Milo is at be heard as loud and as deep as asked, or fade away with null. It never begins or ends at once. */
  setPlace(place: PlaceSound | null): void {
    this.placeWanted = place;
    this.syncPlaces();
  }

  applySettings(settings: AudioSettings): void {
    const wasOn = this.musicVolume() > 0;
    this.settings = { ...settings };
    if (!wasOn) this.readTune();
    this.syncMusic();
    this.syncEngine();
    this.syncPlaces();
  }

  /** Silences everything while the tab is hidden. */
  setSuspended(suspended: boolean): void {
    this.browser.mute(suspended);
  }

  private read(name: SoundName, wantedNow = false): void {
    if (this.data.has(name) || this.reading.has(name)) return;
    this.reading.add(name);
    this.sinceTune = isMusic(name) ? 0 : this.sinceTune + 1;
    void this.browser.read(soundUrl(name), wantedNow).then((data) => {
      this.reading.delete(name);
      this.readOn();
      if (this.reading.size === 0) this.settled = true;
      if (data !== null) this.hold(name, data);
      else {
        this.announce();
        if (name === this.tune) this.readTuneLater();
        else if (!isMusic(name)) this.missed.set(name, this.clock());
      }
    });
  }

  /** Asks for this one there and then, if it has not been asked for yet: it would be heard now. Its turn in the row then passes without it. And one that could not be read a while ago is asked for once more. */
  private askNow(name: SoundName): void {
    if (this.queue.includes(name) || this.isMissing(name)) this.read(name, true);
  }

  /** Whether it could not be read, long enough ago for the network to be back. Where not one sound could be read, asking again will not change it. */
  private isMissing(name: SoundName): boolean {
    const since = this.missed.get(name);
    return since !== undefined && this.data.size > 0 && this.clock() - since >= AGAIN_MS;
  }

  /** Lets these come next, of those that have not been asked for yet. */
  private askFirst(names: readonly SoundName[]): void {
    if (this.queue.length === 0) return;
    const waiting = new Set(this.queue);
    this.queue = [...new Set([...names.filter((name) => waiting.has(name)), ...this.queue])];
  }

  /** Asks for the next files, as many as may be on their way now. */
  private readOn(): void {
    while (this.queue.length > 0 && this.mayAsk()) this.read(this.queue.shift()!);
  }

  /** Whether one more may be on its way. */
  private mayAsk(): boolean {
    const { size } = this.reading;
    if (!this.reading.has(this.tune)) return size < AT_ONCE.most;
    return size - 1 < AT_ONCE.besideTune || (this.sinceTune < AT_ONCE.withTune && size < AT_ONCE.most);
  }

  /** Reads the tune of the world Milo is in, unless the music is switched off. */
  private readTune(): void {
    if (this.prepared && this.musicVolume() > 0) this.read(this.tune, true);
  }

  /**
   * Asks for the tune again after a while, for as long as Milo is in its
   * world: the network may have been gone for no more than a moment. Not where
   * no sound at all can be read, which asking again will not change.
   */
  private readTuneLater(): void {
    clearTimeout(this.again);
    this.again = setTimeout(() => {
      if (this.available) this.readTune();
    }, AGAIN_MS);
  }

  private hold(name: SoundName, data: string): void {
    this.data.set(name, data);
    if (isMusic(name)) this.syncMusic();
    else this.makePlayer(name);
    this.announce();
  }

  private makePlayer(name: SoundName): void {
    if (!this.touched || !this.engine || this.players.has(name)) return;
    const data = this.data.get(name);
    if (data === undefined) return;
    const player = this.browser.createPlayer(
      data,
      isMusic(name)
        ? { volume: 0, sprite: { loop: MUSIC_LOOPS[name] } }
        : isEngine(name)
          ? { sprite: { loop: ENGINE_LOOPS[name] } }
          : isPlace(name)
            ? { volume: 0, sprite: { loop: PLACE_LOOPS[name] } }
            : undefined,
    );
    if (player === null) {
      this.engine = false;
      this.announce();
      return;
    }
    this.players.set(name, player);
    // The engine may have been asked for before its sound was here, and a tune before it was unpacked.
    if (isEngine(name)) this.syncEngine();
    else if (isMusic(name)) player.once("load", () => this.syncMusic());
    else if (isPlace(name)) {
      player.once("load", () => this.syncPlaces());
      this.syncPlaces();
    }
  }

  private announce(): void {
    for (const listener of this.listeners) listener();
  }

  private musicVolume(): number {
    return this.settings.musicOn ? this.settings.music * MUSIC_LEVEL * (this.quiet ? QUIET.level : this.said ? SAID.level : 1) : 0;
  }

  private syncEngine(): void {
    const wanted = this.settings.soundOn && this.settings.sound > 0 ? this.engineWanted : null;
    const id = wanted?.id ?? "engine";
    // No engine, or another one: the one that is humming stops first.
    if (this.engineHum !== null && (wanted === null || this.engineHum.id !== id)) {
      this.players.get(this.engineHum.id)?.stop();
      this.engineHum = null;
    }
    const player = this.players.get(id);
    if (wanted === null) return;
    // Not here yet: this runs again when its sound arrives.
    if (!player) return this.askNow(id);
    this.engineHum ??= { id, playing: player.play("loop") };
    player.volume(ENGINE_LEVEL * this.settings.sound * wanted.volume, this.engineHum.playing);
    player.rate(wanted.rate, this.engineHum.playing);
  }

  private syncPlaces(): void {
    const wanted = this.settings.soundOn && this.settings.sound > 0 ? this.placeWanted : null;
    if (wanted && !this.players.has(wanted.id)) this.askNow(wanted.id);
    for (const id of PLACE_IDS) {
      const player = this.players.get(id);
      // Not here yet, or still being unpacked: this runs again when it is.
      if (player?.state() !== "loaded") continue;
      let now = this.places.get(id);
      if (wanted?.id === id) {
        if (!now) {
          player.volume(0);
          now = { playing: player.play("loop"), volume: 0, rate: 1 };
          this.places.set(id, now);
        }
        clearTimeout(now.ends);
        now.ends = undefined;
        if (now.rate !== wanted.rate) player.rate(wanted.rate, now.playing);
        now.rate = wanted.rate;
        const volume = PLACE_LEVEL * this.settings.sound * wanted.volume;
        // It may not be as loud or as soft yet as it was last asked to be.
        if (now.volume !== volume) player.fade(player.volume(), volume, PLACE_FADE_MS);
        now.volume = volume;
      } else if (now && now.ends === undefined) {
        now.volume = 0;
        player.fade(player.volume(), 0, PLACE_FADE_MS);
        now.ends = setTimeout(() => {
          player.stop();
          this.places.delete(id);
        }, PLACE_FADE_MS);
      }
    }
  }

  private syncMusic(): void {
    const wanted = this.musicWanted && this.musicVolume() > 0 ? this.tune : null;

    if (wanted === null) {
      if (this.playingTune !== null) this.players.get(this.playingTune)?.stop();
      this.playingTune = null;
      return;
    }

    this.makePlayer(wanted);
    const music = this.players.get(wanted);
    // Not here yet, or still being unpacked: this runs again when it is.
    if (music?.state() !== "loaded") return;
    if (this.playingTune === wanted) {
      music.volume(this.musicVolume());
      return;
    }
    this.playingTune = wanted;
    music.stop();
    music.volume(0);
    music.play("loop");
    music.fade(0, this.musicVolume(), MUSIC_FADE_MS);
  }
}

export const audio = new AudioManager();

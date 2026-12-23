/**
 * Where everything is that the castle's four games of words are played with,
 * worked out from the state of the game alone: letters on the stones of the
 * moat, banners on Percy's line and beside his tower, the pictures of a story
 * under the tapestry and on it, and the books of the library. Where Milo
 * stands, what the camera looks at, and what a finger lands on follow from the
 * same places. Nothing here knows about React.
 */
import { viewAngle } from "@/game/config/player";
import type { ActivityGame } from "@/game/logic/activities";
import { libraryNext, libraryOpen, type LibraryState } from "@/game/logic/castleLibrary";
import { COLUMNS, ROWS, lettersNext, type LettersState } from "@/game/logic/moatLetters";
import { written } from "@/game/logic/lettering";
import { BANNERS, bannersNext, bannersOpen, type BannersState } from "@/game/logic/rhymeBanners";
import { tapestryNext, tapestryPicked, type TapestryState } from "@/game/logic/storyTapestry";
import { STORIES, storyPictures, type StoryLength } from "@/game/logic/storyWords";
import type { ShotRuntime } from "@/game/state/runtime";
import { BANNER_TOWER, STEPPING_STONES, STONE_COLUMNS, supportHeight } from "@/game/world/castle/layout";
import { CASTLE, HALL_SITE, LIBRARY_SITE } from "@/game/world/castle/sites";
import type { Point3 } from "@/game/world/types";
import { fitShot, type Frame } from "../town/playKit";
import { HOP_TIME, stoneDip } from "./stones";
import { BANNER, BOOK, FLAG, PART_SIZE, TALE, type Look } from "./wordModels";

export type WordGame = Extract<ActivityGame, { id: "spelling" | "rhyming" | "telling" | "shelving" }>;

export const isWordGame = (game: { id: string }): game is WordGame => ["spelling", "rhyming", "telling", "shelving"].includes(game.id);

/** One thing a game is played with. It keeps its key as it goes from place to place, and glides there. */
export interface Thing extends Point3 {
  key: string;
  look: Look;
  /** Turned about the upright, tipped forward and rolled, in that order. */
  yaw?: number;
  tip?: number;
  lean?: number;
  size?: number;
  /** How quickly it goes to its place, if not as quickly as the others. */
  pace?: number;
  /** Where it comes from when it is first seen; from its own place if nothing is said. */
  from?: Point3;
  /** Which of the places to choose from it is at, as they are counted on the buttons. */
  place?: number;
}

/** The most things there can be at once. */
export const mostThings = 24;

const NORTH = Math.PI;
const WEST = -Math.PI / 2;
/** Lying flat, to be read by someone who looks north. */
const FLAT = -Math.PI / 2;

/** How a thing that does not belong shakes: to and fro, and less and less. */
function shaking(played: number, shook: { place: number; at: number } | null, place: number): number {
  if (!shook || shook.place !== place) return 0;
  const t = (played - shook.at) / 0.8;
  return t >= 0 && t < 1 ? Math.sin(t * Math.PI * 5) * 0.17 * (1 - t) : 0;
}

/** The arrow of the help over a thing, and the gold edge behind the one that is picked out. */
const arrowOver = (x: number, y: number, z: number, place: number, size = 1): Thing => ({ key: "arrow", look: "pointer", x, y, z, size, place });

// ---------------------------------------------------------------------------
// Moat Letters
// ---------------------------------------------------------------------------

/** Where Milo waits on either bank. */
const NEAR_BANK = { x: -36.8, z: STONE_COLUMNS[1] } as const;
const FAR_BANK = { x: -26.75, z: STONE_COLUMNS[1] } as const;
/** The board on the far bank, between the water and the corner tower: it leans back towards whoever looks down on the stones. Where its foot stands, how far it leans, and how far up it the picture and the letters are. */
export const EASEL = { x: -24.85, z: 8.8, y: supportHeight(-24.85, 8.8) + 0.12, back: 0.66, wide: 2.5, high: 3.05, picture: 2.02, slots: 0.57, apart: 0.8, size: 0.82 } as const;

/** A spot on that board, `across` from its middle, `up` from its foot and `out` from its face. */
export function onEasel(across: number, up: number, out = 0): Point3 {
  const { x, y, z, back } = EASEL;
  return { x: x + across, y: y + up * Math.cos(back) + out * Math.sin(back), z: z - up * Math.sin(back) + out * Math.cos(back) };
}

/** The top of a stone, however far it has dipped. */
const stoneTop = (stone: number, down = 0): Point3 => {
  const { x, y, z, height } = STEPPING_STONES[stone];
  return { x, y: y + height - down, z };
};

/** How far each part of a word is from the word's middle, when it is written in one. */
function partsAcross(parts: readonly string[]): number[] {
  const { letters } = written(parts.join(""));
  let first = 0;
  return parts.map((part) => {
    const xs = letters.slice(first, first + part.length).flatMap((l) => l.strokes.flat().map(([x]) => x));
    first += part.length;
    return ((Math.min(...xs) + Math.max(...xs)) / 2) * PART_SIZE;
  });
}

/** When a word is spelled: how long he is glad about it on the far bank before he goes back for the next one, and how long each hop back takes. */
const BACK = { from: 2, hop: 0.34 } as const;
/** How high he hops. */
const HOP_HIGH = 0.75;

function letterThings(state: LettersState, keys: boolean): Thing[] {
  const things: Thing[] = [];
  const spelled = state.phase !== "play";
  const turn = state.right - (spelled ? 1 : 0);
  const since = state.played - state.moved;
  const game = { id: "spelling", state } as const;
  // The letters stay on the stones until he hops back over them.
  if (!spelled || since < BACK.from - 0.3)
    state.stones.forEach((row, r) =>
      row.forEach((letters, c) => {
        if (letters === "") return;
        const stone = r * COLUMNS + c;
        const top = stoneTop(stone, stoneDip(game, stone));
        things.push({ key: `stone-${turn}-${stone}`, look: `stone:${letters}`, x: top.x, y: top.y + 0.025, z: top.z, tip: FLAT, place: !spelled && r === state.across ? c : undefined });
      }),
    );
  things.push({ key: `picture-${turn}`, look: `card:${state.word}`, ...onEasel(0, EASEL.picture, 0.06), tip: -EASEL.back, size: EASEL.size });
  // What there is of the word. When it is whole its letters move together.
  const together = spelled && since > HOP_TIME * 2 ? partsAcross(state.parts) : null;
  state.parts.forEach((part, i) => {
    const known = i < state.across || (state.round === 3 && i !== 1);
    if (!known) return;
    const stone = i * COLUMNS + (state.way[i] ?? 1);
    things.push({ key: `part-${turn}-${i}`, look: `part:${part}`, ...onEasel(together ? together[i] : (i - 1) * EASEL.apart, EASEL.slots, 0.08), tip: -EASEL.back, from: stoneTop(stone) });
  });
  if (spelled) return things;
  const at = (column: number) => stoneTop(state.across * COLUMNS + column, stoneDip(game, state.across * COLUMNS + column));
  if (keys) things.push({ key: "picked", look: "halo:stone", ...at(state.pick), y: at(state.pick).y + 0.012, tip: FLAT, place: state.pick });
  const next = lettersNext(state);
  if (state.lit && next !== null) things.push(arrowOver(at(next).x, at(next).y + 0.95, at(next).z, next, 1.1));
  return things;
}

/** The stones and banks he goes over, by how many hops it is from the near bank: none, three stones, and the far bank. */
function wayPoint(state: LettersState, hops: number): Point3 {
  if (hops <= 0) return { ...NEAR_BANK, y: supportHeight(NEAR_BANK.x, NEAR_BANK.z) };
  if (hops > ROWS) return { ...FAR_BANK, y: supportHeight(FAR_BANK.x, FAR_BANK.z) };
  return stoneTop((hops - 1) * COLUMNS + (state.way[hops - 1] ?? 1));
}

/** Where the game has Milo, and whether he is in the middle of a hop. */
interface Hopping extends Point3 {
  air: boolean;
}

/** Milo on his way from one of those to another, `t` seconds after he set off, with so long for each hop. */
function hopping(state: LettersState, from: number, to: number, t: number, each: number): Hopping {
  const way = Math.sign(to - from);
  const hop = Math.max(0, Math.min(Math.abs(to - from), t / each));
  const done = Math.floor(hop);
  const [a, b] = [wayPoint(state, from + way * done), wayPoint(state, from + way * Math.ceil(hop))];
  const k = hop - done;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k + Math.sin(Math.PI * k) * HOP_HIGH, z: a.z + (b.z - a.z) * k, air: k > 1e-6 && k < 1 - 1e-6 };
}

function miloOnMoat(state: LettersState): Hopping & { yaw: number } {
  const t = state.played - state.moved;
  const over = state.across === ROWS;
  if (!over) {
    // Where only the middle is missing, he begins the word with a hop on its first stone.
    const at = state.way.length;
    return { ...hopping(state, Math.max(0, at - 1), at, t, HOP_TIME), yaw: 1.15 };
  }
  const from = state.round === 3 ? 1 : 2;
  if (state.phase === "rest" && t > BACK.from) return { ...hopping(state, ROWS + 1, 0, t - BACK.from, BACK.hop), yaw: -1.15 };
  // On the far bank he turns round to whoever is looking.
  return { ...hopping(state, from, ROWS + 1, t, HOP_TIME), yaw: t > (ROWS + 1 - from) * HOP_TIME ? 0.2 : 1.15 };
}

/** How Milo is seen on his way: where he is, whether he is in the air and how fast he is going up there, and how long ago he came down. */
export interface Leaping extends Point3 {
  air: boolean;
  rising: number;
  landed: number;
}

/**
 * Keeps Milo from being in one place at one moment and in another at the next.
 * A quick child has him set off again before he has landed, and one who goes
 * on at once brings him back for the next word: then he leaps from where he
 * was seen to where the game has him.
 */
export class Leap {
  /** How long such a leap takes, and the fastest he goes without one. */
  static readonly time = 0.45;
  static readonly quick = 14;
  private last: Point3 | null = null;
  private seen: Leaping = { x: 0, y: 0, z: 0, air: false, rising: 0, landed: 10 };
  private off: Point3 = { x: 0, y: 0, z: 0 };
  private left = 0;

  /** Begins afresh, wherever the game has him next. */
  reset(): void {
    this.last = null;
    this.left = 0;
  }

  /** Where he is seen, `dt` seconds after the last time, while the game has him at `target`. */
  follow(target: Point3 & { air?: boolean }, dt: number): Leaping {
    const { last, seen } = this;
    if (last && Math.hypot(target.x - last.x, target.y - last.y, target.z - last.z) > Leap.quick * dt + 0.02) {
      this.off = { x: seen.x - target.x, y: seen.y - target.y, z: seen.z - target.z };
      this.left = 1;
    } else this.left = Math.max(0, this.left - dt / Leap.time);
    this.last = { x: target.x, y: target.y, z: target.z };
    const { x, y, z } = this.off;
    const k = this.left * this.left * (3 - 2 * this.left);
    const high = Math.sin(Math.PI * this.left) * Math.min(1.6, Math.hypot(x, z) * 0.22);
    const at = { x: target.x + x * k, y: target.y + y * k + high, z: target.z + z * k };
    const air = this.left > 0 || (target.air ?? false);
    this.seen = { ...at, air, rising: air && last && dt > 0 ? (at.y - seen.y) / dt : 0, landed: air ? 0 : last ? seen.landed + dt : 10 };
    return this.seen;
  }
}

// ---------------------------------------------------------------------------
// Rhyme Banners
// ---------------------------------------------------------------------------

const YARD = supportHeight(BANNER_TOWER.x + 4, BANNER_TOWER.z);
/** The line the banners to choose from hang on, in front of the tower: how far out from it, how high, how far from one to the next, and how big they are there. */
export const LINE = { x: BANNER_TOWER.x + 5, z: BANNER_TOWER.z, y: YARD + 2.12, apart: 1.8, size: 0.84, flag: 1.1 } as const;
/** The tower's own banner, and the poles to either side of it for what has been found. */
export const ON_TOWER = { x: BANNER_TOWER.x + BANNER_TOWER.radius + 0.2, z: BANNER_TOWER.z, y: YARD + 4.95, size: 1.08 } as const;
export const POLES = { x: BANNER_TOWER.x + 1.5, y: YARD + 4.45, across: 3.15, size: 0.92 } as const;
/** Banners look east, into the courtyard, and are read from there. */
const EAST = Math.PI / 2;

/** Someone who looks west has the north on the right. */
const alongLine = (across: number) => LINE.z - across;
const offerAcross = (place: number) => (place - (BANNERS.offers - 1) / 2) * LINE.apart;

function bannerThings(state: BannersState, keys: boolean): Thing[] {
  const things: Thing[] = [];
  const resting = state.phase !== "play";
  const turn = state.right - (resting ? 1 : 0);
  const letters = state.task === "change";
  const size = letters ? LINE.flag : LINE.size;
  // While Percy says his verse the family sways to it.
  const sway = (i: number) => (resting ? Math.sin(state.played * 2.6 + i * 0.9) * 0.05 : 0);
  const onTower = { x: ON_TOWER.x, y: ON_TOWER.y, z: ON_TOWER.z, yaw: EAST, size: ON_TOWER.size, lean: sway(0) };
  const onPole = (i: number) => ({ x: POLES.x, y: POLES.y, z: alongLine((i === 0 ? -1 : 1) * POLES.across), yaw: EAST, size: POLES.size, lean: sway(i + 1) });
  const onLine = (place: number) => ({ x: LINE.x, y: LINE.y, z: alongLine(offerAcross(place)) });
  if (state.word !== "") {
    // A word made with a new letter comes up from where the letter hung, and the one before it moves over to a pole.
    const last = state.done[state.done.length - 1];
    things.push({ key: `word-${turn}-${state.word}`, look: `banner:${state.word}`, ...onTower, from: state.was.length ? onLine(last) : undefined });
    state.was.forEach((word, i) => things.push({ key: `word-${turn}-${word}`, look: `banner:${word}`, ...onPole(i) }));
  }
  state.offers.forEach((offer, place) => {
    const key = `offer-${turn}-${place}`;
    const found = state.done.indexOf(place);
    if (found < 0) {
      things.push({ key, look: letters ? `flag:${offer}` : `banner:${offer}`, ...onLine(place), yaw: EAST, size, lean: shaking(state.played, state.shook, place) + (state.task === "odd" ? sway(place) : 0), place });
    } else if (state.task === "odd") {
      // The one that does not belong comes down, and leans at the foot of the line beside Milo.
      things.push({ key, look: `banner:${offer}`, x: LINE.x + 0.5, y: YARD + 1.42, z: alongLine(offerAcross(BANNERS.offers - 1) + 1.45), yaw: EAST, size: 0.56, lean: 0.12 });
    } else if (!letters) things.push({ key, look: `banner:${offer}`, ...onPole(found) });
  });
  if (resting) return things;
  if (keys && bannersOpen(state)[state.pick]) things.push({ key: "picked", look: letters ? "halo:flag" : "halo:banner", x: LINE.x - 0.02, y: LINE.y + 0.1, z: alongLine(offerAcross(state.pick)), yaw: EAST, size, place: state.pick });
  const next = bannersNext(state);
  if (state.lit && next !== null) things.push(arrowOver(LINE.x + 0.4, LINE.y + 0.02, alongLine(offerAcross(next)), next, 0.8));
  return things;
}

// ---------------------------------------------------------------------------
// The Story Tapestry
// ---------------------------------------------------------------------------

const HALL_FLOOR = supportHeight(HALL_SITE.x, HALL_SITE.z);
/** The tapestry on the hall's back wall, and the line before it: how high the middles of the pictures are, how far from one to the next, and how big they are. */
export const TAPESTRY_AT = { x: HALL_SITE.x, z: CASTLE.north + CASTLE.thick / 2 + 0.3, y: HALL_FLOOR + 3.02, apart: 2.42, size: 1 } as const;
export const LOOSE = { x: HALL_SITE.x, z: HALL_SITE.z - 1.1, y: HALL_FLOOR + 0.95, apart: 2.08, size: 0.84 } as const;
/** The picture that is told just now: how far it comes forward out of the tapestry, and how big it is then. */
const TOLD = { ahead: 0.75, size: 1.22 } as const;

const placedAcross = (place: number, count: number, apart: number) => (place - (count - 1) / 2) * apart;
/** Someone who looks north has the east on the right. */
export const tapestryPlace = (place: number, count: number): Point3 => ({ x: TAPESTRY_AT.x + placedAcross(place, count, TAPESTRY_AT.apart), y: TAPESTRY_AT.y, z: TAPESTRY_AT.z });
export const loosePlace = (place: number, count: number): Point3 => ({ x: LOOSE.x + placedAcross(place, count, LOOSE.apart), y: LOOSE.y, z: LOOSE.z });

/** `line`: whether the pictures that are still to be hung hang on their line, or are on their buttons only. */
function storyThings(state: TapestryState, line: boolean): Thing[] {
  const things: Thing[] = [];
  const count = state.laid.length;
  const resting = state.phase !== "play";
  const turn = state.right - (resting ? 1 : 0);
  const story = STORIES.find((s) => s.id === state.story)!;
  const pictures = storyPictures(story, count as StoryLength);
  /** The picture that is being told comes forward out of the tapestry. */
  const told = resting && state.telling > 0 && state.phase !== "done" ? state.telling - 1 : -1;
  state.laid.forEach((picture, place) => {
    const look = `tale:${state.story}:${pictures[picture]}` as const;
    const key = `tale-${turn}-${picture}`;
    if (picture < state.hung) {
      const at = tapestryPlace(picture, count);
      things.push({ key, look, ...at, from: loosePlace(place, count), z: at.z + (picture === told ? TOLD.ahead : 0.03), size: picture === told ? TOLD.size : TAPESTRY_AT.size });
    } else if (line) things.push({ key, look, ...loosePlace(place, count), size: LOOSE.size, lean: shaking(state.played, state.shook, place), place });
  });
  if (told >= 0) things.push({ key: "told", look: "halo:tale", ...tapestryPlace(told, count), z: TAPESTRY_AT.z + TOLD.ahead - 0.03, size: TOLD.size });
  if (resting || !line) return things;
  // A picture is picked out first, so that its sentence can be read, and then hung: which one it is can always be seen.
  const place = tapestryPicked(state);
  if (place !== null) things.push({ key: "picked", look: "halo:tale", ...loosePlace(place, count), z: loosePlace(place, count).z - 0.02, size: LOOSE.size, place });
  const next = tapestryNext(state);
  if (state.lit && next !== null) things.push(arrowOver(loosePlace(next, count).x, LOOSE.y + 0.68, LOOSE.z + 0.3, next, 0.8));
  return things;
}

// ---------------------------------------------------------------------------
// The library
// ---------------------------------------------------------------------------

const LIBRARY_FLOOR = supportHeight(LIBRARY_SITE.x, LIBRARY_SITE.z);
/** Pandora's shelf across the middle of the room, and the trolley before it: where the books stand, and how far from one to the next. */
export const SHELF = { x: LIBRARY_SITE.x, z: LIBRARY_SITE.z - 2, y: LIBRARY_FLOOR + 2, apart: 1.62, closer: 1.5, wide: 8.1 } as const;
export const TROLLEY = { x: LIBRARY_SITE.x, z: LIBRARY_SITE.z + 0.3, y: LIBRARY_FLOOR + 0.42, apart: 1.5, size: 0.86 } as const;

const gapAcross = (gap: number, books: number) => (gap - books / 2) * SHELF.apart;

function bookThings(state: LibraryState, keys: boolean): Thing[] {
  const things: Thing[] = [];
  const resting = state.phase !== "play";
  const turn = state.right - (resting ? 1 : 0);
  const gap = state.task === "gap";
  const places = gap ? state.shelf.length : state.trolley.length;
  // When the one more has found its place, the others move up to make room for it.
  const apart = gap && resting ? SHELF.closer : SHELF.apart;
  state.shelf.forEach((book, i) => {
    things.push({ key: `book-${turn}-${book}`, look: `book:${book}`, x: SHELF.x + (i - (places - 1) / 2) * apart, y: SHELF.y, z: SHELF.z });
  });
  things.push({ key: "alphabet", look: "alphabet", x: SHELF.x, y: SHELF.y - 0.36, z: SHELF.z + 0.24 });
  const trolleyAt = (place: number) => ({ x: TROLLEY.x + (gap ? gapAcross(place, places) : (place - (places - 1) / 2) * TROLLEY.apart), y: TROLLEY.y, z: TROLLEY.z });
  if (resting) return things;
  if (gap) {
    // The book goes along under the shelf to the gap that is picked out, and a gold line shows where that is.
    things.push({ key: `book-${turn}-${state.trolley[0]}`, look: `book:${state.trolley[0]}`, ...trolleyAt(state.pick), size: TROLLEY.size, lean: shaking(state.played, state.shook, state.pick), place: state.pick });
    things.push({ key: "picked", look: "halo:gap", x: SHELF.x + gapAcross(state.pick, places), y: SHELF.y, z: SHELF.z + 0.16, place: state.pick });
  } else {
    state.trolley.forEach((book, place) => {
      if (book !== null) things.push({ key: `book-${turn}-${book}`, look: `book:${book}`, ...trolleyAt(place), size: TROLLEY.size, lean: shaking(state.played, state.shook, place), place });
    });
    if (keys && libraryOpen(state)[state.pick]) things.push({ key: "picked", look: "halo:book", ...trolleyAt(state.pick), size: TROLLEY.size, place: state.pick });
  }
  const next = libraryNext(state);
  if (state.lit && next !== null) {
    // Between two books its tip may come down a little: their words are lower.
    if (gap) things.push(arrowOver(SHELF.x + gapAcross(next, places), SHELF.y + BOOK.high - 0.28, SHELF.z + 0.3, next, 0.7));
    else things.push(arrowOver(trolleyAt(next).x, TROLLEY.y + BOOK.high * TROLLEY.size + 0.02, TROLLEY.z + 0.3, next, 0.7));
  }
  return things;
}

/** Everything a game is played with, where it is at this moment. `keys` says whether the child chooses with the keys, and has to see which one is picked out; `line` whether there is room for the line with a story's loose pictures. */
export function wordThings(game: WordGame, keys = false, line = true): Thing[] {
  switch (game.id) {
    case "spelling":
      return letterThings(game.state, keys);
    case "rhyming":
      return bannerThings(game.state, keys);
    case "telling":
      return storyThings(game.state, line);
    case "shelving":
      return bookThings(game.state, keys);
  }
}

// ---------------------------------------------------------------------------
// Milo and the camera
// ---------------------------------------------------------------------------

const standing = (x: number, z: number, yaw: number) => ({ x, z, y: supportHeight(x, z), yaw });

/** Where Milo is while a game is played: on his way over the stones, or beside what he plays with and never in front of it. */
export function miloAt(game: WordGame): Point3 & { yaw: number; air?: boolean } {
  switch (game.id) {
    case "spelling":
      return miloOnMoat(game.state);
    case "rhyming":
      return standing(LINE.x + 0.4, alongLine(offerAcross(BANNERS.offers - 1) + 2.7), 0.55);
    case "telling":
      return standing(HALL_SITE.x - 6, HALL_SITE.z + 0.7, 0.95);
    case "shelving":
      return standing(LIBRARY_SITE.x - 4.35, LIBRARY_SITE.z + 0.9, 0.95);
  }
}

/** What is up over a game and under it just now: each has a card of its own height, and buttons of its own. */
type Written = WordGame["id"] | "verse" | "told" | "gap";

function writtenOf(game: WordGame): Written {
  if (game.state.phase === "rest" && game.id === "rhyming") return "verse";
  if (game.state.phase === "rest" && game.id === "telling") return "told";
  return game.id === "shelving" && game.state.task === "gap" ? "gap" : game.id;
}

/**
 * How far down from the top of the screen the card reaches, and how far up
 * from the bottom the buttons do, in pixels, with a little air: a phone held
 * sideways, a phone held upright, a short one or one whose browser keeps its
 * bars on the screen, a tablet held upright, and a wide screen. They were
 * measured in the running game (tools/play/scenarios/games-fit.js); whoever
 * changes src/styles/castle.css measures them again.
 */
const ROOM: Readonly<Record<"sideways" | "upright" | "short" | "tablet" | "wide", Readonly<Record<Written, readonly [card: number, buttons: number]>>>> = {
  sideways: { spelling: [150, 107], rhyming: [150, 107], verse: [170, 97], telling: [150, 107], told: [150, 97], shelving: [174, 90], gap: [174, 103] },
  upright: { spelling: [260, 114], rhyming: [260, 203], verse: [320, 109], telling: [264, 229], told: [250, 109], shelving: [275, 185], gap: [271, 187] },
  short: { spelling: [260, 109], rhyming: [260, 158], verse: [300, 95], telling: [250, 187], told: [238, 95], shelving: [269, 155], gap: [269, 162] },
  tablet: { spelling: [353, 124], rhyming: [353, 163], verse: [370, 109], telling: [350, 229], told: [355, 109], shelving: [388, 99], gap: [388, 187] },
  wide: { spelling: [275, 124], rhyming: [275, 163], verse: [243, 109], telling: [248, 135], told: [243, 109], shelving: [279, 99], gap: [279, 119] },
};
/** On the narrowest phones what the card says takes a line or two more. */
const NARROW: { below: number; more: Partial<Record<Written, number>> } = { below: 344, more: { spelling: 31, verse: 53, telling: 46 } };
/** On a screen held upright the picture of a story that is told is on its card too, and makes it so much longer. */
const pageOn = (width: number, height: number): number => (width / height > 0.8 ? 0 : Math.max(72, Math.min(0.5 * height - 170, 0.6 * width, 288)));
/** On a computer the card of keys is under the buttons, but in a low window. */
const KEYS = { high: 58, from: 608 } as const;
/** However low the screen is, this share of its height is the game's: the card may lie over the top of it by a little. The tapestry alone, with its pictures in a row, does with less. */
const LEAST = { game: 0.24, told: 0.15 } as const;

type Shape = keyof typeof ROOM;

function shapeOf(width: number, height: number): Shape {
  if (width >= height) return height < 500 ? "sideways" : "wide";
  return width > 544 ? "tablet" : height < 608 ? "short" : "upright";
}

/** Whether the line with a story's loose pictures is there. On any but a wide screen it would only be a small copy of the buttons: without it the tapestry, where the story grows in its right order, is seen from much nearer. */
export const lineShown = (width: number, height: number): boolean => shapeOf(width, height) === "wide";

/**
 * The tapestry hangs far back in the hall, behind the little flags on its
 * front beam. From far off, on a narrow screen, it is seen whole only from
 * lower than it hangs; from near by, with the line of pictures before it,
 * from about as high as the middle of the two. Where the room for it is not
 * in the middle of the screen, the camera looks up or down by as much and
 * stays where it is.
 */
const level = (band: { top: number; bottom: number }, aspect: number, line: boolean): number => Math.atan(((band.top + band.bottom) / 2) * Math.tan((viewAngle(aspect) * Math.PI) / 360)) + (line ? 0.005 : -0.08);

function bandOf(written: Written, width: number, height: number): { top: number; bottom: number } {
  const shape = shapeOf(width, height);
  const [words, buttons] = ROOM[shape][written];
  const told = written === "told";
  const card = words + (told ? pageOn(width, height) : 0) + (width < NARROW.below ? NARROW.more[written] ?? 0 : 0);
  const foot = buttons + (shape === "wide" && height >= KEYS.from ? KEYS.high : 0);
  return { top: 1 - (2 * Math.min(card, height * (1 - (told ? LEAST.told : LEAST.game)) - foot)) / height, bottom: (2 * foot) / height - 1 };
}

const FRAMES: Readonly<Record<WordGame["id"], { yaw: number; pitch: number }>> = {
  // From high up in the south: the letters lie on their stones, and the word goes from left to right.
  spelling: { yaw: NORTH, pitch: 0.9 },
  rhyming: { yaw: WEST, pitch: 0.1 },
  // All but level: `level` below says how it is held so.
  telling: { yaw: NORTH, pitch: 0 },
  shelving: { yaw: NORTH, pitch: 0.12 },
};

/** What must lie between the words and the buttons, and what else must be on the screen at all. */
export function sightsOf(game: WordGame, line = true): { played: Point3[]; also: Point3[] } {
  const p = (x: number, y: number, z: number): Point3 => ({ x, y, z });
  const milo = miloAt(game);
  const also = game.id === "spelling" ? [p(NEAR_BANK.x - 0.3, 2, NEAR_BANK.z)] : [p(milo.x, milo.y + 1.4, milo.z), p(milo.x, milo.y, milo.z)];
  switch (game.id) {
    case "spelling": {
      const [first, last] = [stoneTop(0), stoneTop(ROWS * COLUMNS - 1)];
      const half = EASEL.wide / 2;
      return { played: [p(first.x - 0.8, first.y, first.z - 0.75), p(first.x - 0.8, first.y, last.z + 0.8), p(last.x, last.y, last.z + 0.8), onEasel(-half, EASEL.high), onEasel(half, EASEL.high), onEasel(half, 0.1)], also };
    }
    case "rhyming": {
      const [wide, foot] = game.state.task === "change" ? [(FLAG.wide / 2) * LINE.flag, FLAG.high * LINE.flag] : [(BANNER.wide / 2) * LINE.size, BANNER.high * LINE.size];
      const half = offerAcross(BANNERS.offers - 1) + wide;
      const side = POLES.across + (BANNER.wide / 2) * POLES.size;
      return {
        played: [-1, 1].flatMap((k) => [p(LINE.x, LINE.y - foot, alongLine(k * half)), p(POLES.x, POLES.y + 0.05, alongLine(k * side)), p(ON_TOWER.x, ON_TOWER.y + 0.05, alongLine(k))]),
        also,
      };
    }
    case "telling": {
      const count = game.state.laid.length;
      const half = placedAcross(count - 1, count, TAPESTRY_AT.apart) + TALE.wide / 2;
      const loose = placedAcross(count - 1, count, LOOSE.apart) + (TALE.wide / 2) * LOOSE.size;
      // Without the line, and while the story is told once more, there is only the tapestry to look at, with room for each picture to come forward in its turn.
      if (!line || game.state.phase === "rest") {
        const side = (TALE.wide / 2 + 0.06) * TOLD.size;
        const far = placedAcross(count - 1, count, TAPESTRY_AT.apart) + side;
        return { played: [-1, 1].flatMap((k) => [-1, 1].map((up) => p(TAPESTRY_AT.x + k * far, TAPESTRY_AT.y + up * side, TAPESTRY_AT.z + TOLD.ahead))), also };
      }
      return {
        played: [-1, 1].flatMap((k) => [
          p(TAPESTRY_AT.x + k * half, TAPESTRY_AT.y + TALE.wide / 2, TAPESTRY_AT.z),
          p(TAPESTRY_AT.x + k * half, TAPESTRY_AT.y, TAPESTRY_AT.z + 0.6),
          p(LOOSE.x + k * loose, LOOSE.y - (TALE.wide / 2) * LOOSE.size, LOOSE.z),
        ]),
        also,
      };
    }
    case "shelving": {
      const half = SHELF.wide / 2;
      // With room for the arrow over a gap.
      const top = SHELF.y + BOOK.high + (game.state.task === "gap" ? 0.42 : 0);
      return { played: [-1, 1].flatMap((k) => [p(SHELF.x + k * half, top, SHELF.z), p(SHELF.x + k * half * 0.95, TROLLEY.y - 0.05, TROLLEY.z + 0.15)]), also };
    }
  }
}

/** Looks at a game from the child's side, near enough to see everything it is played with. */
export function wordShot(game: WordGame, width: number, height: number, out: ShotRuntime): ShotRuntime {
  const aspect = width / height;
  const line = lineShown(width, height);
  const { played, also } = sightsOf(game, line);
  const written = writtenOf(game);
  const band = bandOf(written, width, height);
  const frame: Frame = { ...FRAMES[game.id], across: 0.94, ...band };
  if (game.id === "telling") frame.pitch = level(band, aspect, line);
  // On a phone the pictures of a story that is told are more to look at than Milo listening to it.
  return fitShot(played, aspect < 1 || (written === "told" && !line) ? [] : also, aspect, frame, out);
}

// ---------------------------------------------------------------------------
// A finger on the thing itself
// ---------------------------------------------------------------------------

/** The board a finger lands on in each game: the middle of it, how it is turned, and how big it is. */
export const TAP_BOARDS: Readonly<Record<WordGame["id"], Point3 & { yaw: number; tip: number; wide: number; high: number }>> = {
  spelling: { x: STEPPING_STONES[4].x, y: stoneTop(4).y + 0.03, z: STEPPING_STONES[4].z, yaw: 0, tip: FLAT, wide: 7, high: 7 },
  rhyming: { x: LINE.x + 0.03, y: LINE.y - 0.95, z: LINE.z, yaw: EAST, tip: 0, wide: LINE.apart * BANNERS.offers, high: 2.3 },
  telling: { x: LOOSE.x, y: LOOSE.y, z: LOOSE.z + 0.05, yaw: 0, tip: 0, wide: LOOSE.apart * 5, high: 1.9 },
  shelving: { x: SHELF.x, y: LIBRARY_FLOOR + 1.9, z: TROLLEY.z + 0.2, yaw: 0, tip: 0, wide: SHELF.wide + 0.2, high: 3.4 },
};

/** Which of the places to choose from a finger has landed on; −1 for none. On the moat it is any of the nine stones, row by row. */
export function tappedPlace(game: WordGame, at: Point3): number {
  const board = TAP_BOARDS[game.id];
  const across = game.id === "rhyming" ? board.z - at.z : at.x - board.x;
  if (game.id === "spelling") {
    const stone = STEPPING_STONES.findIndex((s) => Math.hypot(s.x - at.x, s.z - at.z) < 1.15);
    return stone;
  }
  if (Math.abs(across) > board.wide / 2 || Math.abs(at.y - board.y) > board.high / 2 + 0.05) return -1;
  const among = (count: number, apart: number) => {
    const place = Math.floor(across / apart + count / 2);
    return place >= 0 && place < count ? place : -1;
  };
  switch (game.id) {
    case "rhyming":
      return among(game.state.offers.length, LINE.apart);
    case "telling":
      return among(game.state.laid.length, LOOSE.apart);
    case "shelving":
      return game.state.task === "gap" ? among(game.state.shelf.length + 1, SHELF.apart) : among(game.state.trolley.length, TROLLEY.apart);
  }
}

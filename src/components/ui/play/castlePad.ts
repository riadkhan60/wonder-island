/**
 * What the screen shows to play Storybook Castle's games with: the letters,
 * banners, pictures and books to choose from, the card with what is there to
 * be read, the speaker that reads it out, and the keys and buttons Domino is
 * ridden with. Plain rules, no drawing.
 */
import { ACTIVITY_HOSTS, type ActivityGame, type ActivityPress } from "@/game/logic/activities";
import { TOLD_AGAIN } from "@/game/logic/castleGame";
import { atCastle, ponyGuide, type CastleActivity } from "@/game/logic/castleHub";
import { libraryNext, type LibraryState } from "@/game/logic/castleLibrary";
import { TAP_TO_READ, tapestryAsks } from "@/game/logic/castleWords";
import { GALLOP, jumpNow, placeNow, type GallopState } from "@/game/logic/gallopRace";
import { LETTERS, lettersNext, type LettersState } from "@/game/logic/moatLetters";
import { BANNERS, bannersNext, type BannersState } from "@/game/logic/rhymeBanners";
import { orderGoNow, orderJumpNow, orderNow, orderText, ordersGuide, type OrdersState } from "@/game/logic/royalOrders";
import { lineAt, tapestryNext, tapestryPicked, type TapestryState } from "@/game/logic/storyTapestry";
import { STORIES, storyPictures, verseLines, type StoryLength } from "@/game/logic/storyWords";
import type { PlayAction } from "@/game/state/gameStore";
import type { NpcId } from "@/game/world/types";
import { COURSE_LAP } from "@/game/world/castle/terrain";
import type { KeyHint, RaceCard, TaskCard } from "./actionPad";
import type { PadButton } from "./gardenPad";

type CastleGameId = CastleActivity["id"];

/** One thing to choose from. */
export interface CastlePick {
  at: number;
  /** What is written on it, a letter or a word; "" for a picture, and for a place that is empty now. */
  letters: string;
  /** The picture on it: a word's, or "seed:2" for one of a story's. */
  picture: string | null;
  /** What it is, said to who cannot see it. */
  label: string;
  /** Done with, and only keeping its place; the one to press, lit to help; or one like the others. */
  look: "plain" | "glow" | "away";
  /** Whether it is the one picked out. */
  picked: boolean;
}

export interface CastlePad {
  kind: "letters" | "banners" | "pictures" | "books" | "gaps" | "pony";
  /** Whether a press on what there is to choose from counts now. */
  ready: boolean;
  picks: CastlePick[];
  /** One each way, where what is picked out goes along a shelf. */
  along: { left: PadButton; right: PadButton } | null;
  go: PadButton | null;
  /** The books on a shelf from left to right, and one more that is to go among them, held now after so many of them. */
  shelf: { books: string[]; held: string; at: number } | null;
}

/** A part of the word on the card: its letters, or room for as many as `wide` while they are still to be found. */
export interface CardPart {
  letters: string;
  wide: number;
  /** The part that is asked about. */
  now: boolean;
}

/** The card with what a game asks. All of it is there to be read. */
export interface CastleCard {
  who: NpcId;
  ask: string | null;
  /** An order in its parts, a sentence of a story, or a verse. */
  lines: { text: string; done: boolean }[];
  /** The picture of the word, or the one that goes with the sentence of a story. */
  picture: string | null;
  word: CardPart[];
  /** The letters to mark in the alphabet; null where the card has none. */
  alphabet: string | null;
  /** The button that reads it all out; null where the game cannot speak. */
  speaker: "plain" | "glow" | null;
  /** Whether there is an arrow with the way to go. */
  way: boolean;
}

/** Domino's two buttons that can light up. */
export type Rein = "go" | "jump" | "left" | "right";

export interface CastleView {
  pad: CastlePad;
  card: CastleCard | null;
  /** Which of Domino's buttons is lit, as the one to press now. */
  rein: Rein | null;
  /** The keys, for the card shown with a keyboard: each for what it does in this round. */
  hints: KeyHint[];
}

/** Domino's keys: a word to go on, a word to stop, the way to go, and a word to jump. */
const RIDING_KEYS: readonly KeyHint[] = [
  { keys: ["↑"], what: "Go, Domino!" },
  { keys: ["↓"], what: "Whoa" },
  { keys: ["←", "→"], what: "Steer" },
  { keys: ["Space"], what: "Jump" },
];

/** The keys to choose with: to go along to a thing, and to take it. */
const choosing = (along: string, take: string): readonly KeyHint[] => [
  { keys: ["←", "→"], what: along },
  { keys: ["Space"], what: take },
];
const SHELVING = choosing("Pick a book", "Put it on the shelf");

/** The keys of each game, round by round where they do not do the same in all three. */
const KEYS: Record<CastleGameId, readonly (readonly KeyHint[])[]> = {
  galloping: [RIDING_KEYS],
  reading: [RIDING_KEYS],
  spelling: [
    [
      { keys: ["←", "↑", "↓", "→"], what: "Pick a stone" },
      { keys: ["Space"], what: "Hop" },
    ],
  ],
  rhyming: [choosing("Pick a banner", "Hang it up"), choosing("Pick a banner", "Take it down"), choosing("Pick a letter", "Try it")],
  telling: [choosing("Pick a picture", "Hang it up")],
  shelving: [SHELVING, choosing("Pick a gap", "Put the book in"), SHELVING],
};

/** The keys that play a round of one of the castle's games, on the card shown with a keyboard: a fresh copy, so that whoever is handed the card may change it. */
export function castleKeys(id: CastleGameId, round = 1): KeyHint[] {
  return (KEYS[id][round - 1] ?? KEYS[id][0]).map((hint) => ({ keys: [...hint.keys], what: hint.what }));
}

/** The keys to ride about with between the games, and the one to get down with while that is what E does. */
export function ponyHints(action: PlayAction | null): KeyHint[] {
  const riding = castleKeys("galloping");
  return action === "kart-out" ? [...riding, { keys: ["E"], what: "Hop down" }] : riding;
}

/** Letters by their names, one after the other: "sh" is S H. */
const spelt = (letters: string) => letters.toUpperCase().split("").join(" ");
const button = (press: ActivityPress, key: string, label: string, glow = false, ready = true): PadButton => ({ press, label, key, glow, ready });
const goOn = () => button("go", "Space", "Go on");
const part = (letters: string, now = false, wide = letters.length): CardPart => ({ letters, wide, now });
const line = (text: string, done = false) => ({ text, done });

const NOTHING: Omit<CastlePad, "kind"> = { ready: true, picks: [], along: null, go: null, shelf: null };
const BARE = { ask: null, lines: [], picture: null, word: [], alphabet: null, way: false } satisfies Partial<CastleCard>;
type Card = Omit<CastleCard, "who" | "speaker">;

function lettersPad(state: LettersState): CastlePad {
  if (state.phase !== "play") return { kind: "letters", ...NOTHING };
  const next = state.lit ? lettersNext(state) : null;
  const picks = state.stones[state.across].flatMap((letters, at): CastlePick[] =>
    letters === "" ? [] : [{ at, letters, picture: null, label: spelt(letters), look: at === next ? "glow" : "plain", picked: at === state.pick }],
  );
  // While he is in the air the row in front of him is already the next one: a second press of the same finger is not meant for it.
  return { ...NOTHING, kind: "letters", ready: state.across === 0 || state.played - state.moved >= LETTERS.hop, picks };
}

function lettersCard({ word, parts, across, round, phase }: LettersState): Card {
  const over = phase === "rest";
  const middle = round === 3;
  return {
    ...BARE,
    ask: over ? null : middle ? "Which letters go in the middle?" : "Spell the word in the picture!",
    picture: word,
    word: parts.map((letters, row) => (over || row < across || (middle && row !== 1) ? part(letters) : part("", row === across, letters.length))),
  };
}

function bannersPad(state: BannersState): CastlePad {
  const { task, offers, done, pick, lit, phase } = state;
  const kind = task === "change" ? "letters" : "banners";
  if (phase !== "play") return { ...NOTHING, kind, go: phase === "rest" ? goOn() : null };
  const next = lit ? bannersNext(state) : null;
  const picks = offers.map((letters, at): CastlePick => ({
    at,
    letters,
    picture: task === "change" ? null : letters,
    label: task === "change" ? spelt(letters) : letters,
    look: done.includes(at) ? "away" : at === next ? "glow" : "plain",
    picked: at === pick,
  }));
  return { ...NOTHING, kind, picks };
}

function bannersCard({ task, family, word, done, round, phase }: BannersState): Card {
  if (phase === "rest") return { ...BARE, lines: verseLines(family).map((text) => line(text)) };
  if (task === "odd") return { ...BARE, ask: "Three of these rhyme. Which is the odd one out?" };
  if (task === "hang") return { ...BARE, ask: BANNERS.find[round - 1] - done.length > 1 ? "Find two words that rhyme!" : "Find one more that rhymes!", picture: word, word: [part(word)] };
  const start = word.slice(0, word.length - family.length);
  return { ...BARE, ask: done.length === 0 ? "Change the first letter!" : "Now make one more!", picture: word, word: [part(start, true), part(family)] };
}

/** The names of a story's pictures in the order they are told, as many of its five as there are sentences. */
function pagesOf({ story, lines }: TapestryState): string[] {
  return storyPictures(STORIES.find((s) => s.id === story)!, lines.length as StoryLength).map((at) => `${story}:${at}`);
}

function tapestryPad(state: TapestryState): CastlePad {
  const { lines, laid, hung, lit, phase } = state;
  if (phase !== "play") return { ...NOTHING, kind: "pictures", go: phase === "rest" ? goOn() : null };
  const pages = pagesOf(state);
  const next = tapestryNext(state);
  const picked = tapestryPicked(state);
  const picks = laid.map((picture, at): CastlePick => ({
    at,
    letters: "",
    picture: pages[picture],
    label: `Picture ${at + 1}. ${lines[picture]}`,
    look: picture < hung ? "away" : lit && at === next && at !== picked ? "glow" : "plain",
    picked: at === picked,
  }));
  return { ...NOTHING, kind: "pictures", picks, go: button("go", "Space", "Hang it up", lit && picked === next, picked !== null) };
}

function tapestryCard(state: TapestryState): Card {
  const { story, lines, telling, phase } = state;
  // The whole story is told once more when all of it hangs: its name first, and then each picture's sentence. The picture stands with it, as on the page of a book; the first one is on the cover as well.
  if (phase === "rest") return { ...BARE, lines: [line(telling > 0 ? lines[telling - 1] : STORIES.find((s) => s.id === story)!.title)], picture: pagesOf(state)[Math.max(0, telling - 1)] };
  // Where the sentence is going to be it says how one is read, until there is one.
  return { ...BARE, ask: tapestryAsks(state), lines: [line(lineAt(state) || TAP_TO_READ)] };
}

function libraryPad(state: LibraryState): CastlePad {
  const { task, trolley, shelf, pick, lit, phase } = state;
  const kind = task === "gap" ? "gaps" : "books";
  if (phase !== "play") return { ...NOTHING, kind };
  const next = lit ? libraryNext(state) : null;
  if (task === "gap") {
    const along = {
      left: button("left", "←", "Further to the left", next !== null && next < pick, pick > 0),
      right: button("right", "→", "Further to the right", next !== null && next > pick, pick < shelf.length),
    };
    return { ...NOTHING, kind, along, go: button("go", "Space", "Put it here", next === pick), shelf: { books: [...shelf], held: trolley[0] ?? "", at: pick } };
  }
  const picks = trolley.map((book, at): CastlePick => ({ at, letters: book ?? "", picture: null, label: book ?? "", look: book === null ? "away" : at === next ? "glow" : "plain", picked: at === pick }));
  return { ...NOTHING, kind, picks };
}

/** The letters that tell where a book goes: the first of each, or the second where those that come soonest begin alike. */
function tellingLetters(books: readonly string[]): string {
  const first = books.map((book) => book[0]).sort()[0];
  const alike = books.filter((book) => book[0] === first);
  return (alike.length > 1 ? alike.map((book) => book[1]) : books.map((book) => book[0])).join("");
}

function libraryCard({ task, shelf, trolley, lit, phase }: LibraryState): Card | null {
  // Once they are all up there is nothing to look for: the shelf itself is there to be read.
  if (phase === "rest") return null;
  const books = trolley.filter((book): book is string => book !== null);
  const alphabet = lit ? tellingLetters(books) : "";
  // The book itself is beside the buttons, among those on the shelf.
  if (task === "gap") return { ...BARE, ask: "Where does this book go?", alphabet };
  const which = shelf.length === 0 ? "Which comes first" : "What comes next";
  return { ...BARE, ask: task === "second" ? `${which}? Look at the second letter too!` : `${which} in the alphabet?`, alphabet };
}

/** An order in as many parts as there are things to do, each ticked off once it is done. */
function ordersCard(state: OrdersState): Card {
  const lines = orderText(orderNow(state)).split(/(?<=,) /);
  return { ...BARE, lines: lines.map((text, at) => line(text, state.phase === "rest" || at < state.step)), way: ordersGuide(state) !== null };
}

function padOf(game: CastleActivity): CastlePad {
  switch (game.id) {
    case "galloping":
    case "reading":
      return { ...NOTHING, kind: "pony" };
    case "spelling":
      return lettersPad(game.state);
    case "rhyming":
      return bannersPad(game.state);
    case "telling":
      return tapestryPad(game.state);
    case "shelving":
      return libraryPad(game.state);
  }
}

function cardOf(game: Exclude<CastleActivity, { id: "galloping" }>): Card | null {
  switch (game.id) {
    case "reading":
      return ordersCard(game.state);
    case "spelling":
      return lettersCard(game.state);
    case "rhyming":
      return bannersCard(game.state);
    case "telling":
      return tapestryCard(game.state);
    case "shelving":
      return libraryCard(game.state);
  }
}

/** What Domino is waiting for: to jump what is coming, to go when she stands and he has been told how, or, for one who has lost the way, to be steered. */
function reinOf(game: CastleActivity): Rein | null {
  if (game.id !== "galloping" && game.id !== "reading") return null;
  const [jump, go] = game.id === "galloping" ? [jumpNow(game.state), game.state.waiting && game.state.phase === "race"] : [orderJumpNow(game.state), orderGoNow(game.state)];
  if (jump) return "jump";
  if (go) return "go";
  const { shown } = game.state;
  return shown === "on" ? null : shown;
}

/** What one of the castle's games shows on the screen right now, or null for the games of other worlds. `voice` is whether the game can speak. */
export function castleView(game: ActivityGame, voice: boolean): CastleView | null {
  if (!atCastle(game)) return null;
  const pad = padOf(game);
  const rein = reinOf(game);
  const hints = castleKeys(game.id, game.state.round);
  if (game.id === "galloping") return { pad, card: null, rein, hints };
  const { said, phase, lit, told, since } = game.state;
  const card = said && (phase === "play" || phase === "rest") ? cardOf(game) : null;
  // It lights up when the child has been asked once more and has still done nothing; once the help is lit, that is the one thing that glows.
  const askedAgain = told - since > TOLD_AGAIN / 2;
  // And in a round's first story whenever a sentence is there to be read: who cannot read yet has nothing else to go by.
  const toHear = game.id === "telling" && game.state.right === 0 && lineAt(game.state) !== "";
  const speaker = !voice ? null : phase === "play" && !lit && (askedAgain || toHear) ? "glow" : "plain";
  return { pad, card: card && { who: ACTIVITY_HOSTS[game.id], ...card, speaker }, rein, hints };
}

/** Leo's card for a rider who has lost the course; none otherwise, and none in the other games, whose card is `castleView`'s. */
export function castleTask(game: ActivityGame): TaskCard | null {
  return game.id === "galloping" && game.state.astray && game.state.phase === "race" ? { who: ACTIVITY_HOSTS.galloping, words: "This way round!", sum: null, way: true } : null;
}

/** Which way the arrow points from Domino, as a direction on the island: back to the course, or to what an order asks for, round whatever stands in between. Null while there is none. */
export function ponyWay(game: ActivityGame): number | null {
  if (game.id !== "galloping" && game.id !== "reading") return null;
  const to = ponyGuide(game);
  const { x, z } = game.state.pony.kart;
  return to && Math.atan2(to.x - x, to.z - z);
}

/** The lap and the place at the Castle Gallop. */
export function gallopCard(state: GallopState): RaceCard {
  const laps = GALLOP.laps[state.round - 1];
  // Lined up behind the start, he is about to begin the first lap; over the finish he has ridden the last.
  const lap = Math.min(laps, Math.max(1, 1 + Math.floor(state.progress / COURSE_LAP)));
  return { lap, laps, place: placeNow(state), karts: state.riders.length + 1, home: state.place !== null };
}

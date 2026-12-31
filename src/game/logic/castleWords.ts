/**
 * What the friends of Storybook Castle say as their games go: Leo calling the
 * jumps, Tabitha with her orders, Cordelia with a word to spell, Percy with
 * his rhymes, Walter with his stories and Pandora with the alphabet.
 *
 * These are games of reading, so what there is to be read is not said until
 * the child asks for it at the speaker, or help comes: an order, a banner, a
 * picture's sentence or a book's title. The word to be spelled is said, for
 * that is the question, but it is never written until it has been spelled. As
 * everywhere, a try that is not it is met with what happened and what to try.
 */
import { SHUTTERS } from "@/game/world/castle/layout";
import type { ActionWords } from "./actionWords";
import type { ActivityEvent, ActivityGame } from "./activities";
import { atCastle, type CastleActivity } from "./castleHub";
import type { LibraryEvent, LibraryState } from "./castleLibrary";
import type { GallopEvent } from "./gallopRace";
import { spelledSoFar, type LettersEvent, type LettersState } from "./moatLetters";
import { joinedLine, numberWord } from "./narration";
import type { BannersEvent, BannersState } from "./rhymeBanners";
import { orderNow, orderText, stepText, type OrderStep, type OrdersEvent, type OrdersState } from "./royalOrders";
import { STORIES, verseOf } from "./storyWords";
import { lineAt, tapestryNext, tapestryPicked, type TapestryEvent, type TapestryState } from "./storyTapestry";

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
/** The letters of a stone, or the first of a book, by their names. */
const named = (letters: string) => letters.toUpperCase().split("").join(" ");

const PLACES = ["First", "Second", "Third"] as const;

/** For one who has lost the course or the meadow. The arrow shows the way too, but nobody has to follow it by themselves: pressing Go is enough. Whoever presses it already is told to steer, by the arrow and the side that is lit, and not by words: those are out of date as soon as she has turned. */
const lostTheWay = (held = false) => `Domino knows the way back${held ? "! Follow the arrow!" : ". Just press Go!"}`;

function gallopWords(event: GallopEvent): ActionWords | null {
  switch (event.type) {
    case "ready":
      return { line: "Domino is ready. Are you?", tone: "call" };
    case "go":
      return { line: "Off we ride!", tone: "go" };
    // What is of the moment fades by itself: a jump that is coming, a lap begun, a friend passed, a bend taken wide.
    case "call":
      return { line: "Now jump!", tone: "go" };
    case "lap":
      return { line: event.left === 1 ? "One more lap to go!" : `${capitalised(numberWord(event.left))} laps to go!`, tone: "go" };
    case "passed":
      return { line: `You rode past ${capitalised(event.rider)}!`, tone: "good" };
    case "wide":
      return { line: "That was a tight bend! Ease off before the next.", tone: "go" };
    case "astray":
      return { line: lostTheWay(event.held), tone: "help" };
    case "waiting":
      return { line: "Press Go, and off she walks!", tone: "help" };
    case "finish": {
      const place = PLACES[event.place - 1];
      return { line: place ? `${place} over the line! What a ride!` : "All the way round! What a lovely ride!", tone: "cheer" };
    }
    // Her gaits, leaps and landings are seen and heard; a friend who is home is cheered by the others.
    case "pony":
    case "home":
    case "done":
      return null;
  }
}

const ORDERED = "Read the order, and do what it says!";
/** What was done, where the order asked for something else. */
const deed = (step: OrderStep) => (step.do === "jump" ? `That was the ${step.what}` : `That was ${stepText(step).replace("stop ", "")}`);

function orderWords(event: OrdersEvent, state: OrdersState): ActionWords | null {
  const text = orderText(orderNow(state));
  switch (event.type) {
    case "order":
      return { line: event.first ? ORDERED : "Here is another order!", tone: "call" };
    case "step":
      return { line: "That was the first part! What comes then?", tone: "good" };
    case "right":
      return { line: event.left > 0 ? "Just as the order said!" : "Just so! That was the last order!", tone: "good" };
    case "other":
      return { line: `${deed(event.did)}. Read it again!`, tone: "oops" };
    case "early":
      return { line: `${deed(event.did)}. That comes second!`, tone: "oops" };
    case "remind":
      // Once help is there, the order is read again; before that, the child is told how to hear it.
      return state.lit ? { line: "Follow the arrow!", say: `${text} Follow the arrow!`, tone: "help" } : { line: ORDERED, say: `${ORDERED} Or tap the speaker, and I will read it to you!`, tone: "help" };
    case "glow":
      return { line: "Follow the arrow!", say: `${text} Follow the arrow!`, tone: "help" };
    case "astray":
      return { line: lostTheWay(event.held), tone: "help" };
    case "finish":
      return { line: "Every order done! Hooray!", tone: "cheer" };
    case "pony":
    case "onward":
    case "done":
      return null;
  }
}

function letterWords(event: LettersEvent, { word, round, across }: LettersState): ActionWords | null {
  switch (event.type) {
    case "ask":
      if (event.lead) return { line: "Which letters go in the middle?", say: `The word is ${word}. Which letters go in the middle?`, tone: "call" };
      return { line: event.first ? "Spell the word in the picture!" : "Here is a new word!", say: `${event.first ? "Spell the word" : "Now spell the word"} ${word}!`, tone: "call" };
    case "plop":
      return { line: `That stone says ${named(event.letters)}. Try another!`, say: `That stone says ${named(event.letters)}. Try another for ${word}!`, tone: "oops" };
    case "far":
      return { line: "One stone at a time! Hop to the next row!", tone: "oops" };
    case "spelled":
      return { line: `${event.parts.map(named).join(", ")} spells ${event.word}!`, tone: "good" };
    case "remind": {
      if (round === 3) return { line: "Which letters go in the middle?", say: `Which letters go in the middle of ${word}?`, tone: "help" };
      const which = across === 0 ? "What comes first?" : "What comes next?";
      return { line: `Say the word slowly. ${which}`, say: `Say it slowly: ${word}. ${which}`, tone: "help" };
    }
    case "glow":
      return { line: "Look for the glowing stone!", tone: "help" };
    case "finish":
      return { line: "Every word spelled! Hooray!", tone: "cheer" };
    // Each letter rings as he lands on it.
    case "hop":
    case "onward":
    case "done":
      return null;
  }
}

function bannerWords(event: BannersEvent, { task, word }: BannersState): ActionWords | null {
  switch (event.type) {
    case "ask":
      if (event.task === "hang") return { line: `Find two words that rhyme with ${event.word}!`, tone: "call" };
      if (event.task === "odd") return { line: "Three of these rhyme. Which is the odd one out?", tone: "call" };
      return { line: `Change the first letter of ${event.word}. Make a new word!`, tone: "call" };
    case "up":
      return { line: `${capitalised(event.word)} rhymes with ${event.with}!${event.left > 0 ? " One more!" : ""}`, tone: "good" };
    case "down":
      return { line: `${capitalised(event.word)} is the odd one out!`, tone: "good" };
    case "apart":
      if (event.task === "hang") return { line: `Listen: ${event.with}, ${event.word}. Try another banner!`, tone: "oops" };
      if (event.task === "odd") return { line: `${capitalised(event.word)} rhymes with ${event.with}. Try another!`, tone: "oops" };
      return { line: `${capitalised(event.word)} is only a sound, unlike ${event.with}. Try another!`, tone: "oops" };
    case "verse":
      return { line: verseOf(event.family), tone: "call" };
    case "remind":
      if (task === "odd") return { line: "Say each word aloud. Which sounds different at the end?", tone: "help" };
      return { line: task === "hang" ? `Say each word aloud. Which sound like ${word}?` : `Try each letter in front of ${word.slice(1)}!`, tone: "help" };
    case "glow":
      return { line: task === "change" ? "Look for the glowing letter!" : "Look for the glowing banner!", tone: "help" };
    case "finish":
      return { line: "What a fine poem! Hooray!", tone: "cheer" };
    case "onward":
    case "done":
      return null;
  }
}

/** How a picture is read: said, and written where its sentence is going to be. */
export const TAP_TO_READ = "Tap a picture to read it!";

/**
 * What is asked for next. The sentences open with words of their own, "Then"
 * and "Next" and "After that", and only the one that is asked for is ever
 * named: "What comes next?" would send a child to the sentence with "Next" in
 * front, which is not always the one.
 */
export function tapestryAsks({ lines, hung }: TapestryState): string {
  return hung === 0 ? "Which comes first?" : hung === lines.length - 1 ? "Which comes at last?" : "Which one now?";
}

/** What there is to do with the pictures, for a child who has gone quiet: to read one, to hang the one that is picked out if it is right, or to look where the help is. */
function tapestryHelp(state: TapestryState): string {
  const picked = tapestryPicked(state);
  if (state.lit) return picked === tapestryNext(state) ? "That is the one! Tap it again to hang it up!" : "Look at the glowing picture!";
  if (picked === null) return `${TAP_TO_READ} ${tapestryAsks(state)}`;
  const { hung, lines } = state;
  return `If this one comes ${hung === 0 ? "first" : hung === lines.length - 1 ? "at last" : "now"}, tap it again to hang it up!`;
}

function tapestryWords(event: TapestryEvent, state: TapestryState): ActionWords | null {
  switch (event.type) {
    case "ask":
      return { line: event.first ? "Tap a picture to read it. Which comes first?" : "Here is another story! Which picture comes first?", tone: "call" };
    case "hang":
      // The whole story comes with the last one, and has its own word.
      if (event.left === 0) return null;
      if (event.picture === 0) return { line: "That is how it starts! What comes then?", tone: "good" };
      return { line: `Just so! ${tapestryAsks(state)}`, tone: "good" };
    case "later":
      return { line: `That comes later. ${tapestryAsks(state)}`, tone: "oops" };
    case "whole":
      return { line: "And that is how it ends! Now listen!", tone: "good" };
    case "tell":
      return { line: event.line, tone: "call" };
    case "remind":
    case "glow":
      return { line: tapestryHelp(state), tone: "help" };
    case "finish":
      return { line: "What lovely stories! Hooray!", tone: "cheer" };
    case "onward":
    case "done":
      return null;
  }
}

function libraryWords(event: LibraryEvent, { task }: LibraryState): ActionWords | null {
  switch (event.type) {
    case "ask":
      if (event.task === "gap") return { line: "Here is one more. Where does it go on the shelf?", tone: "call" };
      if (event.task === "second") return { line: "Some start the same. Then look at the second letter!", tone: "call" };
      return { line: "Which comes first in the alphabet?", tone: "call" };
    case "shelve":
      return { line: `${capitalised(event.book)}!${event.left > 0 ? " What comes next?" : ""}`, tone: "good" };
    case "later": {
      // Where both begin alike it is the second letter that tells.
      const at = event.book[0] === event.sooner[0] ? 1 : 0;
      return { line: `${at === 1 ? "Look at the second letters. " : ""}${named(event.sooner[at])} comes before ${named(event.book[at])}!`, tone: "oops" };
    }
    case "gap":
      return { line: `${named(event.book[0])} comes ${event.side} ${named(event.beside[0])}. Try further ${event.side === "before" ? "left" : "right"}!`, tone: "oops" };
    case "shelved":
      return { line: "All in the order of the alphabet!", tone: "good" };
    case "remind":
      if (task === "gap") return { line: "Look at its first letter. Find it in the alphabet!", tone: "help" };
      return { line: task === "second" ? "Do two start the same? Look at their second letters!" : "Look at the first letters. Which comes sooner?", tone: "help" };
    case "glow":
      return { line: task === "gap" ? "Look for the glowing place!" : "Look for the glowing one!", tone: "help" };
    case "finish":
      return { line: "What a tidy library! Hooray!", tone: "cheer" };
    case "onward":
    case "done":
      return null;
  }
}

/** While something glows, a child who is told again what there is to do is told to look for it. */
const pointed = <E extends { type: string }>(event: E, { lit }: { lit: boolean }): E | { type: "glow" } => (event.type === "remind" && lit ? { type: "glow" } : event);

/** The words for something that has just happened in one of the castle's games; null when nothing is said, and for the other worlds' games. */
export function castleWords(activity: ActivityEvent, game: ActivityGame): ActionWords | null {
  if (!atCastle(game)) return null;
  if (activity.game === "galloping" && game.id === "galloping") return gallopWords(activity.event);
  if (activity.game === "reading" && game.id === "reading") return orderWords(activity.event, game.state);
  if (activity.game === "spelling" && game.id === "spelling") return letterWords(pointed(activity.event, game.state), game.state);
  if (activity.game === "rhyming" && game.id === "rhyming") return bannerWords(pointed(activity.event, game.state), game.state);
  if (activity.game === "telling" && game.id === "telling") return tapestryWords(pointed(activity.event, game.state), game.state);
  if (activity.game === "shelving" && game.id === "shelving") return libraryWords(pointed(activity.event, game.state), game.state);
  return null;
}

/**
 * Whether what was said in one of the castle's games is still so, as the game stands
 * now. A line stays on the screen until something new is said, and that can be
 * a good while: "Press Go!" is taken away as soon as she walks, and a stone
 * that was not the next letter is no more spoken of once he has hopped on.
 * What a child was told again to do, in the words of `line`, holds for as long
 * as it would be said in the same words, and so does what was said of a
 * picture that glows: once it is picked out it is the button that does.
 */
export function castleStands(activity: ActivityEvent, game: ActivityGame | null, line: string): boolean {
  const pointsOut = activity.event.type === "remind" || (activity.game === "telling" && activity.event.type === "glow");
  if (pointsOut && game && atCastle(game)) return castleWords(activity, game)?.line === line;
  if (activity.game === "galloping" && game?.id === "galloping") {
    if (activity.event.type === "waiting") return game.state.waiting;
    return activity.event.type !== "astray" || game.state.astray;
  }
  if (activity.game === "reading" && game?.id === "reading") return activity.event.type !== "astray" || game.state.astray;
  if (activity.game !== "spelling" || game?.id !== "spelling") return true;
  const { event } = activity;
  if (event.type === "plop" || event.type === "far") return event.have === spelledSoFar(game.state);
  return event.type !== "glow" || game.state.lit;
}

/** Several words one after another, as a line to be said: "Dog, hat, sun." */
const listed = (words: readonly string[]) => `${capitalised(words.join(", "))}.`;

function wordsAt(game: CastleActivity): string | null {
  switch (game.id) {
    case "galloping":
      return null;
    case "reading":
      return orderText(orderNow(game.state));
    case "spelling":
      return `${capitalised(game.state.word)}!`;
    case "rhyming": {
      const { task, word, offers, done, family, phase } = game.state;
      if (phase === "rest") return verseOf(family);
      if (task === "change") return `${listed([word])} Change the first letter. Make a new word!`;
      const line = listed(offers.filter((_, at) => !done.includes(at)));
      return task === "odd" ? line : `${listed([word, ...done.map((at) => offers[at])])} ${line}`;
    }
    case "telling": {
      const { phase, story, lines, telling } = game.state;
      if (phase === "play") return lineAt(game.state) || `${TAP_TO_READ} ${tapestryAsks(game.state)}`;
      return telling > 0 ? lines[telling - 1] : `${STORIES.find((s) => s.id === story)!.title}.`;
    }
    case "shelving": {
      const { task, shelf, trolley, phase } = game.state;
      if (phase === "rest") return listed(shelf);
      const books = trolley.filter((book): book is string => book !== null);
      return task === "gap" ? `${listed(books)} On the shelf: ${shelf.join(", ")}.` : listed(books);
    }
  }
}

/** Whether the words for something are only a remark by the way, which waits for nobody and cuts nobody short: who is ridden past in the Gallop, or flown past in the Ring Race. */
export const byTheWay = (activity: ActivityEvent): boolean => (activity.game === "galloping" || activity.game === "zooming") && activity.event.type === "passed";

/** What is read aloud when the child asks for it, at the speaker or with E: what there is to be read on the card and the buttons. Null when there is nothing to read. */
export function readAloud(game: ActivityGame): string | null {
  if (!atCastle(game) || game.id === "galloping") return null;
  const { said, phase } = game.state;
  return !said || phase === "finish" || phase === "done" ? null : wordsAt(game);
}

/** What is read aloud at a window of the castle, for who asks: what stands on each of its shutters, and once they are open the word the two make. Null for every other job. */
export function shutterLine(spotId: string, open: boolean): string | null {
  const word = SHUTTERS.find((spot) => spot.id === spotId)?.word;
  if (!word) return null;
  return open ? joinedLine(spotId) : `${capitalised(word.left)}. ${capitalised(word.right)}.`;
}

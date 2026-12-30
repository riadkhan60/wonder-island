/**
 * What the friends of Puffin Harbour say as their games go: Gulliver calling
 * the buoys, Sylvie naming the squares of her chart, Lottie at her counter,
 * Winnie sharing out her crates, Hector measuring his boats and Flora keeping
 * her tally. As everywhere, the same words are shown and read aloud, and
 * nothing here ever says a child got it wrong: it says what happened, and
 * what to try.
 */
import type { ActionWords } from "./actionWords";
import type { ActivityEvent, ActivityGame } from "./activities";
import { squareName, type CompassClue, type Leg } from "./captainsCompass";
import { sharesHelp } from "./fairShares";
import { shopHelp, type ShopTask, type Ware } from "./harbourShop";
import { berthHelp, type Unit } from "./measureBerth";
import { numberWord } from "./narration";
import type { RegattaBoatId } from "./regatta";
import type { Catch, TallyQuestion } from "./tallyCatch";

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const count = (n: number, one: string, many = `${one}s`) => `${numberWord(n)} ${n === 1 ? one : many}`;

/** What the boats of the regatta are called. */
export const BOAT_NAMES: Record<RegattaBoatId, string> = { teacup: "Teacup", custard: "Custard", plum: "Plum" };
const PLACES = ["", "first", "second", "third", "fourth"] as const;

/** What the shop sells, with the word that goes before it. */
const WARES: Record<Ware, string> = { bread: "the bread", apple: "the apples", hat: "the hat", bucket: "the bucket", lantern: "the lantern", rope: "the rope" };
/** What comes ashore: one of it, all of it, and what is counted of it. */
export const CATCH_NAMES: Record<Catch, { one: string; many: string; counted: string }> = {
  biscuit: { one: "a fish biscuit", many: "fish biscuits", counted: "fish biscuits" },
  shell: { one: "a shell", many: "shells", counted: "shells" },
  weed: { one: "some seaweed", many: "seaweed", counted: "pieces of seaweed" },
};
const CATCHES: readonly Catch[] = ["biscuit", "shell", "weed"];

const legWords = (leg: Leg) => `${leg.count} ${leg.point}`;

/** Sylvie's clue: the square by its name, or the way to it from another. The clue stays up while the boat sails, so the square it starts from is named even where the boat lies in it. */
export function compassAskLine(clue: CompassClue): string {
  if (!clue.from) return `Sail to ${squareName(clue.square)}, and stop there!`;
  const way = clue.legs.map(legWords);
  return `From ${squareName(clue.from)}: ${way.slice(0, -1).join(", ")}, then ${way[way.length - 1]}!`;
}

/** The same said aloud, with the squares counted in words. In the second round the way starts from where the boat is. */
function compassAskSay(clue: CompassClue): string | undefined {
  if (!clue.from) return undefined;
  const way = clue.legs.map((leg) => `${count(leg.count, "square")} ${leg.point}`).join(", then ");
  return clue.legs.length === 2 ? `You are in ${squareName(clue.from)}. From there, sail ${way}, and stop!` : `Start from ${squareName(clue.from)} on the chart. Go ${way}. Which square is it? Sail there!`;
}

export function shopAskLine(task: ShopTask, ware: Ware, price: number, paid: number | null): string {
  if (task === "pay") return `Put down ${price} for ${WARES[ware]}!`;
  if (task === "fewest") return `${capitalised(WARES[ware])}: ${price}! Use as few coins as you can!`;
  return `${price} for ${WARES[ware]}. Here is ${paid}! Give the change!`;
}

export const shareAskLine = (crates: number, boats: number): string => `Share ${crates} crates between ${numberWord(boats)} boats!`;
const unitWords = (n: number, unit: Unit) => (unit === "crate" ? count(n, "crate") : count(n, "box", "boxes"));

export function tallyQuestionLine(question: TallyQuestion): string {
  switch (question.what) {
    case "most":
      return "Look at the chart. Which are there most of?";
    case "fewest":
      return "Look at the chart. Which are there fewest of?";
    case "many":
      return `How many ${CATCH_NAMES[CATCHES[question.of]].counted}? Count the pictures!`;
    case "more":
      return `How many more ${CATCH_NAMES[CATCHES[question.of]].counted} than ${CATCH_NAMES[CATCHES[question.than]].counted}?`;
  }
}

/** The words for something that happened in one of the harbour's games; none for what only makes a sound or moves a piece, or for an event of a game that is not the one being played. */
export function harbourWords(activity: ActivityEvent, game: ActivityGame): ActionWords | null {
  switch (activity.game) {
    case "sailing": {
      if (game.id !== "sailing") return null;
      const { event } = activity;
      switch (event.type) {
        case "ready":
          return { line: "Ready…", tone: "go" };
        case "steady":
          return { line: "Steady…", tone: "go" };
        case "go":
          return { line: `Sail away! Buoy ${event.next} is ${event.point}!`, tone: "go" };
        case "buoy":
          // A new lap has words of its own, and they name the buoy too.
          return event.next === 1 ? null : { line: `Buoy ${event.buoy}! Now ${event.next}, to the ${event.point}!`, tone: "good" };
        case "lap":
          return { line: event.last ? "Last lap! Round to buoy 1 again!" : `Lap ${event.lap}! Round to buoy 1 again!`, tone: "good" };
        case "astray":
          return { line: `That is buoy ${event.at}. Buoy ${event.next} is to the ${event.point}!`, tone: "oops" };
        case "hint":
          return { line: event.hint === "back" ? "Hold Brake, and sail out backwards!" : `Buoy ${event.next} is to the ${event.point}!`, tone: "help" };
        case "home":
          // Once Milo is home too, the cheer is his.
          return game.state.phase !== "race" ? null : { line: `${BOAT_NAMES[event.boat]} is home! Sail on, Milo!`, tone: "go" };
        case "finish":
          return { line: event.placing === 1 ? "First home! Hooray for Milo!" : `Home in ${PLACES[event.placing]} place! Hooray for Milo!`, tone: "cheer" };
        case "place":
        case "nudge":
        case "kart":
        case "done":
          return null;
      }
      break;
    }
    case "charting": {
      if (game.id !== "charting") return null;
      const { event } = activity;
      switch (event.type) {
        case "ask": {
          const say = compassAskSay(event.clue);
          return { line: compassAskLine(event.clue), ...(say ? { say } : {}), tone: "call" };
        }
        case "reached":
          return { line: `You found ${squareName(event.square)}!`, tone: "good" };
        case "other":
          return { line: `This is ${squareName(event.square)}. Look at the chart and sail on!`, tone: "oops" };
        case "glow":
          // A stop has just said which square this is; the light speaks for itself.
          return game.state.stops > 0 ? null : { line: "Look for the glowing square!", tone: "help" };
        case "lead":
          return { line: "Follow the arrow to the glowing square!", tone: "help" };
        case "finish":
          return { line: "Every square found! Hooray, Captain!", tone: "cheer" };
        case "kart":
        case "done":
          return null;
      }
      break;
    }
    case "paying": {
      if (game.id !== "paying") return null;
      const { event } = activity;
      switch (event.type) {
        case "ask":
          return { line: shopAskLine(event.task, event.ware, event.price, event.paid), tone: "call" };
        case "coin":
        case "back":
          return { line: event.total === 0 ? "The counter is empty!" : `${capitalised(numberWord(event.total))}!`, tone: "count" };
        case "nudge":
          return { line: event.why === "full" ? "The counter is full. Take one back!" : "Put a coin on the counter!", tone: "oops" };
        case "off": {
          const less = event.given < event.due;
          if (event.task === "change") return { line: `That makes ${event.given}. The change is ${less ? "more" : "less"}!`, tone: "oops" };
          return { line: `That makes ${event.given}. ${less ? "Put a little more" : "Take a little back"}!`, tone: "oops" };
        }
        case "many":
          return { line: `That makes ${event.given}! Can you do it with fewer coins?`, tone: "oops" };
        case "right":
          return { line: event.task === "change" ? `${capitalised(numberWord(event.due))} change! Thank you!` : `Just right! ${capitalised(numberWord(event.due))}!`, tone: "good" };
        case "glow":
          return { line: shopHelp(game.state) === "back" ? "Try the glowing button!" : shopHelp(game.state) === "pay" ? "That is it! Press the glowing button!" : "Try the glowing coin!", tone: "help" };
        case "finish":
          return { line: "What a good shopkeeper! Hooray!", tone: "cheer" };
        case "done":
          return null;
      }
      break;
    }
    case "sharing": {
      if (game.id !== "sharing") return null;
      const { event } = activity;
      switch (event.type) {
        case "ask":
          return { line: shareAskLine(event.crates, event.boats), tone: "call" };
        case "load":
        case "unload":
          return { line: `${capitalised(numberWord(event.crates))}!`, tone: "count" };
        case "nudge":
          return { line: event.why === "wharf" ? "The crates are all in the boats!" : event.why === "full" ? "This boat is full. Try another!" : "This boat is empty. Put one in!", tone: "oops" };
        case "uneven":
          return { line: `One boat has ${numberWord(event.most)}, and one has ${numberWord(event.least)}. Even them up!`, tone: "oops" };
        case "again":
          return { line: "All the same so far! There is one more each!", tone: "oops" };
        case "fair":
          return { line: "All fair!", tone: "good" };
        case "question":
          return { line: event.what === "each" ? "How many crates did each boat get?" : "How many are left over on the wharf?", tone: "call" };
        case "other":
          return { line: event.what === "each" ? "Count the crates in one boat!" : "Count the crates still on the wharf!", tone: "oops" };
        case "right":
          return { line: `${capitalised(numberWord(event.each))} each${event.left > 0 ? `, and ${numberWord(event.left)} left over` : ""}!`, tone: "good" };
        case "glow": {
          const next = sharesHelp(game.state);
          return { line: next?.do === "answer" ? "Try the glowing number!" : "Try the glowing button!", tone: "help" };
        }
        case "finish":
          return { line: "Fair shares for everyone! Hooray!", tone: "cheer" };
        case "at":
        case "done":
          return null;
      }
      break;
    }
    case "mooring": {
      if (game.id !== "mooring") return null;
      const { event } = activity;
      switch (event.type) {
        case "ask":
          if (event.unit === "box") return { line: `${capitalised(count(event.boat, "crate"))} long. How many boxes?`, tone: "call" };
          return { line: event.round === 2 ? "Two boats! How long is the first one?" : "How many crates long is this boat?", tone: "call" };
        case "lay":
        case "lift":
          return { line: event.laid === 0 ? "All picked up!" : `${capitalised(numberWord(event.laid))}!`, tone: "count" };
        case "nudge":
          return { line: event.why === "full" ? "That is a long row! Pick one up!" : "Lay the first one by the boat!", tone: "oops" };
        case "short":
          return { line: "The boat is longer than that. Lay some more!", tone: "oops" };
        case "long":
          return { line: "The row is longer than the boat. Pick some up!", tone: "oops" };
        case "measured":
          return { line: `${capitalised(unitWords(event.length, event.unit))} long!`, tone: "good" };
        case "boat":
          return { line: "Now measure the other boat!", tone: "call" };
        case "question": {
          if (event.what === "more") return { line: "How many crates longer is the long boat?", tone: "call" };
          return { line: game.state.unit === "box" ? "Smaller boxes, so more of them! Which berth?" : "Which berth is just as long?", tone: "call" };
        }
        case "other":
          if (event.what === "more") return { line: "Look at the two rows. Count the extra crates!", tone: "oops" };
          return { line: event.right === "more" ? "The boat needs a longer berth!" : "The boat needs a shorter berth!", tone: "oops" };
        case "right":
          return { line: event.what === "more" ? `${capitalised(count(event.answer, "crate"))} longer!` : "A perfect fit! Tie her up!", tone: "good" };
        case "glow":
          return { line: berthHelp(game.state)?.do === "answer" ? "Try the glowing number!" : "Try the glowing button!", tone: "help" };
        case "finish":
          return { line: "Every boat measured! Hooray!", tone: "cheer" };
        case "done":
          return null;
      }
      break;
    }
    case "tallying": {
      if (game.id !== "tallying") return null;
      const { event } = activity;
      switch (event.type) {
        case "ask":
          return { line: "Make a mark for each thing that comes ashore!", tone: "call" };
        case "mark":
          return { line: event.marks % 5 === 0 ? `${capitalised(numberWord(event.marks))}! The fifth mark goes across!` : `${capitalised(numberWord(event.marks))}!`, tone: "count" };
        case "other":
          return { line: `This is ${CATCH_NAMES[event.item].one}. Find its picture!`, tone: "oops" };
        case "chart":
          return { line: "All marked! Here is the chart!", tone: "good" };
        case "question":
          return { line: tallyQuestionLine(event.question), tone: "call" };
        case "wrong":
          return { line: event.question.what === "more" ? "Count the pictures that stick out further!" : "Look at the rows of pictures, and count!", tone: "oops" };
        case "right": {
          const { question } = event;
          if (question.what === "most" || question.what === "fewest") return { line: `Yes! ${question.what === "most" ? "Most" : "Fewest"}: ${CATCH_NAMES[CATCHES[event.answer]].many}!`, tone: "good" };
          return { line: `${capitalised(numberWord(event.answer))}${question.what === "more" ? " more" : ""}! That is it!`, tone: "good" };
        }
        case "glow":
          return { line: game.state.asking === null || game.state.questions[game.state.asking].what === "most" || game.state.questions[game.state.asking].what === "fewest" ? "Try the glowing picture!" : "Try the glowing number!", tone: "help" };
        case "finish":
          return { line: "The whole catch counted! Hooray!", tone: "cheer" };
        case "next":
        case "done":
          return null;
      }
      break;
    }
  }
  return null;
}

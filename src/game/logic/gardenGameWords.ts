/**
 * What the friends of Dewdrop Garden say as their games go: Darcy calling the
 * laps, Anton counting his rows, Ember saying her doubles, Bert praising each
 * butterfly, Barnaby sharing his cakes and Griff keeping the beat. As
 * everywhere, a try that is not it is met with what happened and what to try.
 */
import type { ActionWords } from "./actionWords";
import type { ActivityEvent, ActivityGame } from "./activities";
import type { DewEvent, DewPress } from "./doubleDew";
import { drumWaits, type DrumEvent, type DrumState, type DrumWant } from "./beatAndRest";
import type { WingEvent } from "./matchingWings";
import { numberWord } from "./narration";
import { sliceToward, type SliceEvent } from "./petalCake";
import type { LapsEvent, RingWay } from "./pondLaps";
import { PLANTING, type PlantAsk, type PlantEvent, type PlantPress, type PlantState } from "./seedRows";

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const some = (n: number, one: string, many = `${one}s`) => `${numberWord(n)} ${n === 1 ? one : many}`;
const rowsOf = (rows: number, each: number) => `${some(rows, "row")} of ${numberWord(each)}`;

const WAY_WORDS: Readonly<Record<RingWay, string>> = {
  up: "Go up for the glowing ring!",
  down: "Go down for the glowing ring!",
  left: "Turn left for the glowing ring!",
  right: "Turn right for the glowing ring!",
  ahead: "Straight on to the glowing ring!",
};

function lapsWords(event: LapsEvent): ActionWords | null {
  switch (event.type) {
    case "ready":
      return { line: "Up over the pond! Are you ready?", tone: "call" };
    case "go":
      return { line: "Off we fly! Through the rings!", tone: "go" };
    case "call":
      return { line: WAY_WORDS[event.way], tone: "help" };
    case "lap":
      return { line: event.left === 1 ? "One more lap to go!" : `${capitalised(some(event.left, "lap"))} to go!`, tone: "count" };
    case "astray":
      return { line: "The rings are back over the pond. Follow the arrow!", tone: "help" };
    case "waiting":
      return { line: "Go forward and follow the rings!", tone: "help" };
    case "finish":
      return { line: "All the way round! What lovely flying!", tone: "cheer" };
    // A ring sounds and sparkles, and one that is missed costs nothing, so nothing is said of it.
    case "ring":
    case "miss":
    case "fly":
    case "done":
      return null;
  }
}

/** What Anton asks for. */
export function plantAskLine(round: number, ask: PlantAsk): string {
  if (round === 1) return `Plant ${rowsOf(ask.rows, ask.each)}!`;
  if (round === 2) return `${capitalised(rowsOf(ask.rows, ask.each))}. How many seeds is that?`;
  return `${capitalised(some(ask.rows * ask.each, "seed"))}, ${numberWord(ask.each)} in each row. How many rows?`;
}

const PLANT_LIGHTS: Readonly<Record<PlantPress, string>> = {
  up: "Try one more row! Press the glowing button!",
  down: "Try one row less! Press the glowing button!",
  right: "Try more seeds in a row! Press the glowing button!",
  left: "Try fewer seeds in a row! Press the glowing button!",
  go: "Just so! Now press Plant!",
};

function plantOther(state: PlantState, event: Extract<PlantEvent, { type: "other" }>): string {
  if (state.round === 1) return `That is ${rowsOf(event.rows, event.each)}. Let's make ${rowsOf(event.ask.rows, event.ask.each)}!`;
  if (event.left > 0) return `${capitalised(some(event.left, "seed"))} left over. Try more rows!`;
  return "Too few seeds for so many rows. Try fewer rows!";
}

function plantWords(event: PlantEvent, state: PlantState): ActionWords | null {
  switch (event.type) {
    case "ask":
      return { line: plantAskLine(event.round, event), tone: "call" };
    case "row":
      return { line: `${capitalised(numberWord(event.total))}!`, tone: "count" };
    case "right":
      if (state.round === 3) return { line: `${capitalised(some(event.rows, "row"))}! Every seed has a place!`, tone: "good" };
      return { line: `${capitalised(rowsOf(event.rows, event.each))} make ${numberWord(event.total)}!`, tone: "good" };
    case "other":
      return { line: plantOther(state, event), tone: "oops" };
    case "slip":
      return { line: "Let's count the rows together!", tone: "oops" };
    case "nudge":
      if (event.why === "rows-most") return { line: `The patch holds ${some(PLANTING.mostRows, "row")}!`, tone: "oops" };
      if (event.why === "each-most") return { line: `A row holds ${some(PLANTING.mostEach, "seed")}!`, tone: "oops" };
      return { line: event.why === "rows-least" ? "One row is the fewest!" : "One seed is the fewest!", tone: "oops" };
    case "glow":
      return { line: event.press === null ? "Look for the glowing number!" : PLANT_LIGHTS[event.press], tone: "help" };
    case "finish":
      return { line: "What a fine patch! Hooray!", tone: "cheer" };
    // The rows laid out are there to see, and planting them is heard.
    case "set":
    case "plant":
    case "done":
      return null;
  }
}

const DEW_LIGHTS: Readonly<Record<DewPress, string>> = {
  up: "One more drop! Press the glowing button!",
  down: "One drop less! Press the glowing button!",
  right: "Roll a drop to the right! Press the glowing button!",
  left: "Roll a drop back to the left! Press the glowing button!",
  go: "The same on both! Now press Shine!",
};

function dewWords(event: DewEvent, round: number): ActionWords | null {
  switch (event.type) {
    case "ask":
      if (event.round === 1) return { line: `${capitalised(some(event.left, "drop"))} here. Make the other leaf the same!`, tone: "call" };
      if (event.round === 2) return { line: `${capitalised(numberWord(event.left))} and ${numberWord(event.left)}. How many drops are there on both?`, tone: "call" };
      return { line: `${capitalised(some(event.left, "drop"))}. Give each leaf half!`, tone: "call" };
    case "right":
      if (round === 3) return { line: `Half of ${numberWord(event.both)} is ${numberWord(event.one)}!`, tone: "good" };
      return { line: `Double ${numberWord(event.one)} is ${numberWord(event.both)}!`, tone: "good" };
    case "other":
      return { line: `${capitalised(numberWord(event.left))} here and ${numberWord(event.right)} there. Make them the same!`, tone: "oops" };
    case "slip":
      return { line: `Count both leaves: ${numberWord(event.one)}, and ${numberWord(event.one)} more!`, tone: "oops" };
    case "nudge":
      return { line: event.why === "empty" ? "That leaf is empty!" : "That leaf is full of drops!", tone: "oops" };
    case "glow":
      return { line: event.press === null ? "Look for the glowing number!" : DEW_LIGHTS[event.press], tone: "help" };
    case "finish":
      return { line: "How the dew shines! Hooray!", tone: "cheer" };
    case "drop":
    case "done":
      return null;
  }
}

function wingWords(event: WingEvent): ActionWords | null {
  switch (event.type) {
    case "ask":
      return { line: event.first ? "Paint this wing to match the other one!" : "A new butterfly! Make its wings match!", tone: "call" };
    case "match":
      return { line: "The wings match! Off it flies!", tone: "good" };
    case "glow":
      return { line: "Look at the glowing square!", tone: "help" };
    case "finish":
      return { line: "Every butterfly is flying! Hooray!", tone: "cheer" };
    case "move":
    case "paint":
    case "done":
      return null;
  }
}

const QUARTERS = ["nothing", "one quarter", "two quarters", "three quarters", "the whole cake"] as const;
const SHAPE_WORDS = { round: "round", square: "square", leaf: "leaf" } as const;

function sliceWords(event: SliceEvent, round: number): ActionWords | null {
  switch (event.type) {
    case "ask":
      if (event.round === 1) return { line: `A ${SHAPE_WORDS[event.shape]} cake! Cut it into two halves!`, tone: "call" };
      if (event.round === 2) return { line: "Turn the cutter to make four quarters!", tone: "call" };
      return { line: `Please may I have ${QUARTERS[event.want]}?`, tone: "call" };
    case "right":
      if (event.round === 1) return { line: "Two halves, just the same!", tone: "good" };
      if (event.round === 2) return { line: "Four quarters, all the same!", tone: "good" };
      return { line: event.want === 2 ? "Two quarters! That is a half!" : `${capitalised(QUARTERS[event.want])}! Thank you!`, tone: "good" };
    case "other":
      if (event.round === 1) return { line: `The ${event.bigger} part is bigger. Move the cutter that way!`, tone: "oops" };
      if (event.round === 2) return { line: `Some parts are bigger. Turn the cutter to the ${sliceToward(event)}!`, tone: "oops" };
      return { line: event.at === 0 ? `The plate is empty. Put ${QUARTERS[event.want]} on it!` : `That is ${QUARTERS[event.at]}. Let's make it ${QUARTERS[event.want]}!`, tone: "oops" };
    case "nudge":
      if (round === 3) return { line: "That is as far as the plate goes!", tone: "oops" };
      return { line: "That is as far as it goes. Try the other way!", tone: "oops" };
    case "glow":
      if (event.press === "go") return { line: round === 3 ? "Just so! Now press Serve!" : "Just so! Now press Cut!", tone: "help" };
      return { line: "Press the glowing button!", tone: "help" };
    case "finish":
      return { line: "Cake for everyone! Hooray!", tone: "cheer" };
    case "set":
    case "cut":
    case "done":
      return null;
  }
}

const DRUM_WANTS: Readonly<Record<DrumWant, string>> = {
  beat: "Tap a ring to make it a beat!",
  rest: "Tap a flower to make it a rest!",
  play: "Now press Play, to hear your row!",
};
const LIGHT_WAITS = "Listen! Then the light will wait for you.";

function drumWords(event: DrumEvent, state: DrumState): ActionWords | null {
  switch (event.type) {
    case "ask":
      if (event.round === 3) return { line: event.first ? "Make up a row of your own!" : "Make up one more!", tone: "call" };
      if (event.again) return { line: drumWaits(state) ? LIGHT_WAITS : "Listen once more!", tone: "call" };
      return { line: event.first ? "Listen to my drum!" : "Here is a new one!", tone: "call" };
    case "turn":
      return { line: "Your turn! Tap the drum!", tone: "go" };
    case "right":
      return { line: state.round === 3 ? "What a band!" : "You kept the beat!", tone: "good" };
    case "other":
      // Once the light is to wait for them, that is worth more than what went wrong.
      if (drumWaits(state)) return { line: LIGHT_WAITS, tone: "oops" };
      return { line: event.why === "rest" ? "A ring is a rest. Shh! Let's hear it again!" : "One tap for every flower. Let's hear it again!", tone: "oops" };
    case "nudge":
      return { line: event.why === "no-beat" ? "Put in a beat first!" : "Take one beat out, to make a rest!", tone: "oops" };
    case "remind":
      return { line: DRUM_WANTS[event.wants], tone: "help" };
    case "finish":
      return { line: "What a drummer! Hooray!", tone: "cheer" };
    // Over the drum nobody talks.
    case "band":
    case "hear":
    case "tap":
    case "move":
    case "set":
    case "done":
      return null;
  }
}

/** The words for something that has just happened in one of the garden's games; null when nothing is said, and for the other worlds' games. */
export function gardenWords(activity: ActivityEvent, game: ActivityGame): ActionWords | null {
  if (activity.game === "skimming" && game.id === "skimming") return lapsWords(activity.event);
  if (activity.game === "planting" && game.id === "planting") return plantWords(activity.event, game.state);
  if (activity.game === "doubling" && game.id === "doubling") return dewWords(activity.event, game.state.round);
  if (activity.game === "mirroring" && game.id === "mirroring") return wingWords(activity.event);
  if (activity.game === "slicing" && game.id === "slicing") return sliceWords(activity.event, game.state.round);
  if (activity.game === "drumming" && game.id === "drumming") return drumWords(activity.event, game.state);
  return null;
}

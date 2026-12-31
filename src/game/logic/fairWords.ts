/**
 * What the friends of Lantern Fair say as their games go: Paco calling the
 * laps of the marble run, Posy telling how high the car could climb, Kiri
 * counting the rings a ball fell short, Tulip adding up the hoops, Wallace
 * naming who is where on the big wheel, and Nina asking for the squares of
 * her stage. As everywhere, a try that is not it is met with what happened
 * and with what to try, and nobody is ever told that they are slow.
 *
 * When the help lights up nothing is said: what went before has just been
 * told, or was asked again a moment ago, and the light speaks for itself. If
 * it is still quiet then, the next reminder says to follow the light.
 */
import type { ActionWords } from "./actionWords";
import type { ActivityEvent, ActivityGame } from "./activities";
import type { Turn, WheelAsk, WheelEvent, WheelSpot, WheelState } from "./bigWheel";
import { coasterHelp, tooTall, type CoasterEvent, type CoasterState } from "./coasterHills";
import { hoopHelp, hoopTotal, tossStop, type HoopEvent, type HoopState } from "./hoopToss";
import { golfHelp, type GolfEvent, type GolfState, type Side } from "./lanternGolf";
import { READY_WORDS } from "./lapRace";
import type { MarbleEvent } from "./marbleRun";
import { numberWord } from "./narration";
import { roomLeft, stageHelp, type StageEvent, type StageState } from "./stageTiles";
import type { TileKind } from "./stageShapes";

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const some = (n: number, one: string, many = `${one}s`) => `${numberWord(n)} ${n === 1 ? one : many}`;
/** Everybody at the fair is called what their id says. */
const named = capitalised;
const PLACES = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"] as const;

// ---------------------------------------------------------------------------
// Paco: Marble Run Laps
// ---------------------------------------------------------------------------

function marbleWords(event: MarbleEvent): ActionWords | null {
  switch (event.type) {
    case "ready":
      return { line: READY_WORDS[0], tone: "go" };
    case "steady":
      return { line: READY_WORDS[1], tone: "go" };
    case "go":
      return { line: `${READY_WORDS[2]} ${capitalised(some(event.laps, "lap"))} of the marble run!`, tone: "go" };
    case "lap":
      return { line: event.last ? "Last lap! Round you go again!" : `Lap ${numberWord(event.lap)}! Keep on rolling!`, tone: "good" };
    case "fork":
      // The ball is there in a few seconds: which way to go comes first, and what for after it.
      if (event.tried === "run") return { line: "Straight on this time! Is it quicker over the grass?", tone: "call" };
      if (event.tried === "short") return { line: "Left this time! Is it quicker on the smooth run?", tone: "call" };
      return { line: "Straight on, or left? Which way is quicker?", tone: "call" };
    case "way":
      // It is only told once he has been both ways, and it is what his own two goes came to.
      if (event.quicker === "run") return { line: "The long way was quicker! It is smooth!", tone: "good" };
      if (event.quicker === "short") return { line: "The short way was quicker for you!", tone: "good" };
      return event.quicker === "same" ? { line: "Both ways took you just as long!", tone: "good" } : null;
    case "still":
      return { line: "Hold Go, and your ball rolls on!", tone: "help" };
    case "fewer":
      return { line: "Last lap! Roll on to the lantern arch!", tone: "good" };
    case "quick":
      return { line: "Whee! Rolling down makes you quick!", tone: "good" };
    case "place":
      // Only a place gained is told, and only one of the first three, as in the canyon.
      if (event.place >= event.was || event.place > 3) return null;
      return { line: event.place === 1 ? "You are in the lead!" : `Up to ${PLACES[event.place]} place!`, tone: "good" };
    case "home":
      return event.placing === 1 ? { line: `${named(event.who)} is home! Roll on, Milo!`, tone: "go" } : null;
    case "waiting":
      return { line: "Everybody is waiting at the arch!", tone: "go" };
    case "finish":
      if (event.placing === 1) return { line: "First home! Hooray for Milo!", tone: "cheer" };
      return { line: event.placing === event.racers ? "Home again! What a roll! Hooray for Milo!" : `Home in ${PLACES[event.placing]} place! Hooray for Milo!`, tone: "cheer" };
    // The balls touch softly, and the rolling has sounds of its own.
    case "nudge":
    case "kart":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Posy: Build the Coaster
// ---------------------------------------------------------------------------

function coasterAsk(round: number, first: boolean): string {
  if (round === 3) return first ? "How high must it start? Find the lowest start that works!" : "New hills! What is the lowest start that works?";
  if (!first) return "New hills! Help the car over every one of them!";
  return round === 1 ? "Put the hills in order, so the car gets over them all!" : "Five hills now! Put them so the car gets over them all!";
}

function coasterReminder(state: CoasterState): string {
  const next = coasterHelp(state);
  switch (next?.do) {
    case "send":
      return "Send the car! Press the glowing button!";
    case "drop":
      return "Put the hill down! Press the glowing button!";
    case "up":
      return "Start higher! Press the glowing button!";
    case "down":
      return "Start lower! Press the glowing button!";
    case "lift":
      return "Pick up the glowing hill!";
    case "carry":
      return "Carry the hill to the glowing place!";
  }
  if (state.round === 3) return "Raise the start or lower it, and send the car!";
  if (state.held) return "Carry the hill to its place, and put it down!";
  return tooTall(state.start, state.hills) === null ? "Send the car, and see how far it gets!" : "Pick up a hill, and carry it to its place!";
}

function coasterWords(event: CoasterEvent, state: CoasterState): ActionWords | null {
  switch (event.type) {
    case "ask":
      return { line: coasterAsk(event.round, event.first), tone: "call" };
    case "lift":
      return { line: `This hill is ${event.height} high!`, tone: "count" };
    case "start":
      return { line: `Start at ${event.start}!`, tone: "count" };
    case "nudge":
      return { line: event.why === "end" ? "That is the end of the track!" : `That is the ${event.why === "top" ? "highest" : "lowest"} it can start!`, tone: "oops" };
    case "send":
      return { line: "Off it goes!", tone: "go" };
    case "short":
      return { line: `It can climb ${event.reach} here. This hill is ${event.height}! ${state.round === 3 ? "Start higher!" : "Tall ones first!"}`, tone: "oops" };
    case "spare":
      return { line: "Over them all! Can it start a little lower?", tone: "oops" };
    case "right":
      return { line: state.round === 3 ? "Over them all, and just high enough!" : "Over every hill! Hooray!", tone: "good" };
    case "remind":
      return { line: coasterReminder(state), tone: "help" };
    case "finish":
      return { line: "The coaster is ready! All aboard, Milo!", tone: "cheer" };
    case "swap":
    case "show":
    case "drop":
    case "over":
    case "ride":
    case "off":
    case "glow":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Kiri: Lantern Golf
// ---------------------------------------------------------------------------

const OUT_WORDS: Readonly<Record<Side, string>> = { far: "at the back", right: "on the right", near: "at the front", left: "on the left" };

function golfAsk(event: Extract<GolfEvent, { type: "ask" }>): string {
  if (event.round === 1) return event.first ? "The arrow points at the hole. How hard must you push?" : "A new hole! Turn the arrow to it, and count the rings!";
  if (event.round === 2) return event.first ? "The mill is in the way. Roll the ball off the wall!" : "A new hole! Off which lamp does the ball get there?";
  return `The mill turns a quarter to the ${event.spin === 1 ? "right" : "left"}. Set the chute!`;
}

function golfReminder(state: GolfState): string {
  const next = golfHelp(state);
  if (next) {
    if (next.press === "go") return "Now roll it! Press the glowing button!";
    if (next.press === "up" || next.press === "down") return `Push ${next.press === "up" ? "harder" : "softer"}! Press the glowing button!`;
    return next.lamp !== null ? "Turn the arrow to the glowing lamp!" : "Turn the chute! Press the glowing button!";
  }
  if (state.round === 1) return "Turn the arrow to the hole, and count the rings!";
  return state.round === 2 ? "Pick a lamp on the wall, and roll the ball at it!" : "Set the chute, count the rings, and roll the ball!";
}

function golfWords(event: GolfEvent, state: GolfState): ActionWords | null {
  switch (event.type) {
    case "ask":
      return { line: golfAsk(event), tone: "call" };
    case "strength":
      return { line: `${capitalised(some(event.strength, "ring"))}!`, tone: "count" };
    case "nudge":
      return { line: event.why === "end" ? "That is the last lamp!" : `That is the ${event.why === "soft" ? "softest" : "hardest"} push!`, tone: "oops" };
    case "mill":
      return { line: "In it goes! And a quarter turn…", tone: "go" };
    case "short":
      return { line: `${capitalised(some(event.by, "ring"))} short of the hole! Push ${event.by > 2 ? "" : "a little "}harder!`, tone: "oops" };
    case "past":
      return { line: `${capitalised(some(event.by, "ring"))} past the hole! Push ${event.by > 2 ? "" : "a little "}softer!`, tone: "oops" };
    case "wide":
      return { line: `The hole is more to the ${event.turn}. Turn the arrow that way!`, tone: "oops" };
    case "bump":
      return { line: `The mill was in the way. Turn the arrow to the ${event.turn}!`, tone: "oops" };
    case "along":
      return { line: event.go === "nearer" ? "Too far along the wall! Pick a lamp nearer to you!" : "Too near to you! Pick a lamp further along the wall!", tone: "oops" };
    case "side":
      return { line: `Out ${OUT_WORDS[event.came]}! Turn the chute ${event.quarters === 2 ? "halfway round" : `a quarter to the ${event.turn}`}!`, tone: "oops" };
    case "right":
      return { line: state.round === 1 ? "In it goes! Just hard enough!" : state.round === 2 ? "Off the wall, and in it goes!" : "Through the mill, and in it goes!", tone: "good" };
    case "remind":
      return { line: golfReminder(state), tone: "help" };
    case "finish":
      return { line: "Every ball is in its hole! Hooray!", tone: "cheer" };
    // The arrow, the chute and the ball can be seen to move.
    case "aim":
    case "turn":
    case "putt":
    case "wall":
    case "out":
    case "glow":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Tulip: Hoop Toss
// ---------------------------------------------------------------------------

function hoopAsk(event: Extract<HoopEvent, { type: "ask" }>): string {
  if (event.round === 2) return `Make ${event.total} with just three hoops!`;
  if (event.again) return `Now make ${event.total} another way!`;
  return event.first ? `Make ${event.total}! Every hoop counts what its peg says!` : `Now make ${event.total}!`;
}

/** The pegs one after the other, as they are counted together: 5, 5 and 2. */
const together = (pegs: readonly number[]): string => (pegs.length === 1 ? `${pegs[0]}` : `${pegs.slice(0, -1).join(", ")} and ${pegs[pegs.length - 1]}`);

function hoopReminder(state: HoopState): string {
  const next = hoopHelp(state);
  if (next) return next.do === "take" ? "Take one back! Press the glowing button!" : "Toss a hoop over the glowing peg!";
  if (tossStop(state)) return "Take one back, and try another peg!";
  const sum = hoopTotal(state.over);
  return sum === 0 ? `Toss a hoop over a peg! We want ${state.total}!` : `That is ${sum} so far, and we want ${state.total}!`;
}

function hoopWords(event: HoopEvent, state: HoopState): ActionWords | null {
  switch (event.type) {
    case "ask":
      return { line: hoopAsk(event), tone: "call" };
    case "land": {
      const before = event.sum - event.peg;
      const sum = before === 0 ? `${event.peg}` : `${before} and ${event.peg} make ${event.sum}`;
      // The smallest peg is worth two: a single one that is still wanted can only be made by going back.
      return { line: event.left === 1 ? `${sum}! For one more, take one back!` : `${sum}!`, tone: "count" };
    }
    case "take":
      return { line: event.sum === 0 ? "All the pegs are free again!" : `Back to ${event.sum}!`, tone: "count" };
    case "nudge":
      if (event.why === "empty") return { line: "Toss a hoop first!", tone: "oops" };
      if (event.why === "three") return { line: "Three hoops are on. Take one back first!", tone: "oops" };
      return { line: event.why === "over" ? "That is too many already. Take one back first!" : "Take one back, and make it another way!", tone: "oops" };
    case "over":
      return { line: `That makes ${event.sum}. It is ${event.by} too many: take one back!`, tone: "oops" };
    case "short":
      return { line: `That makes ${event.sum}, and we want ${state.total}. Take one back!`, tone: "oops" };
    case "count":
      return { line: `${state.total}, with ${some(event.hoops, "hoop")}! Take ${event.hoops === 1 ? "it" : "one"} back, and make it with three!`, tone: "oops" };
    case "same":
      return { line: "The same hoops as before! Take one back, and try another!", tone: "oops" };
    case "right":
      return { line: event.pegs.length === 1 ? `${event.total}! Just right, with one hoop!` : `${together(event.pegs)} make ${event.total}! Just right!`, tone: "good" };
    case "remind":
      return { line: hoopReminder(state), tone: "help" };
    case "finish":
      return { line: "You made every number! Hooray!", tone: "cheer" };
    case "throw":
    case "glow":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Wallace: The Big Wheel
// ---------------------------------------------------------------------------

const TURN_NAMES = ["", "a quarter turn", "a half turn", "three quarter turns", "a whole turn"] as const;
const SPOT_WORDS: Readonly<Record<WheelSpot, string>> = { platform: "down here", left: "on the left", top: "at the top", right: "on the right" };

/** A turn by its size and its way, as the cards have it. */
export const turnWords = (turn: Turn): string => `${TURN_NAMES[turn.quarters]} ${turn.way === 1 ? "clockwise" : "anticlockwise"}`;

function wheelAskLine(round: number, first: boolean, ask: WheelAsk): string {
  if (ask.kind === "tell") return `${capitalised(turnWords(ask.turn))}! Who will be ${SPOT_WORDS[ask.spot]}?`;
  if (ask.kind === "round") return `${named(ask.who)} is here, and wants to go right round! How far?`;
  if (round === 2) return `Bring ${named(ask.who)} down here! How far, and which way round?`;
  return first ? `Bring ${named(ask.who)} down here! How far must the wheel turn?` : `Now bring ${named(ask.who)} down here! How far?`;
}

function wheelReminder(state: WheelState): string {
  const { ask, lit } = state;
  if (lit) return ask.kind === "tell" ? "Pick the glowing face!" : "Pick the glowing card!";
  if (ask.kind === "tell") return "Follow the cabins round with your eyes, and pick a face!";
  return ask.kind === "round" ? `Which card brings ${named(ask.who)} all the way round?` : `Which card brings ${named(ask.who)} down here?`;
}

function wheelWords(event: WheelEvent, state: WheelState): ActionWords | null {
  switch (event.type) {
    case "ask":
      return { line: wheelAskLine(event.round, event.first, event), tone: "call" };
    case "turn":
      return { line: `${capitalised(turnWords(event))}!`, tone: "go" };
    case "other":
      // Who is where after the turn is what is to be seen, whichever way it was asked.
      return { line: state.ask.kind === "tell" ? `Look: it is ${named(event.who)} ${SPOT_WORDS[event.spot]}!` : `Now ${named(event.who)} is ${SPOT_WORDS[event.spot]}. Let us go back and try again!`, tone: "oops" };
    case "right":
      if (state.ask.kind === "tell") return { line: `Yes, ${named(event.who)}! You saw it coming!`, tone: "good" };
      return { line: state.ask.kind === "round" ? "All the way round, and here again!" : `Here is ${named(event.who)}! Just far enough!`, tone: "good" };
    case "remind":
      return { line: wheelReminder(state), tone: "help" };
    case "finish":
      return { line: "Everybody had a lovely ride! Hooray!", tone: "cheer" };
    case "back":
    case "glow":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Nina: Tile the Stage
// ---------------------------------------------------------------------------

/** What each tile covers, said when it comes to hand. */
const TILE_WORDS: Readonly<Record<TileKind, string>> = {
  two: "This tile covers two squares!",
  three: "This tile covers three squares!",
  four: "This tile covers four squares!",
  corner: "A corner! It covers three squares!",
  half: "Half a square! Two halves make a whole one!",
};

function stageReminder(state: StageState): string {
  const next = stageHelp(state);
  if (state.step === "count") return next ? "Pick the glowing number!" : "Count the squares one by one, and pick the number!";
  if (!next) {
    const room = roomLeft(state);
    if (room === null) return "Take one up again, to make room for the next tile!";
    return room === "hand" ? "Move the tile to a free place, and lay it down!" : "This tile needs more room. Take another one!";
  }
  if (next.tile !== null) return "Take up the glowing tile again!";
  return next.press === "turn" ? "Turn the tile, and lay it on the glowing place!" : "Lay the tile on the glowing place!";
}

function stageWords(event: StageEvent, state: StageState): ActionWords | null {
  switch (event.type) {
    case "ask":
      if (event.again) return { line: `The same tiles make ${/^[aeiou]/.test(event.floor) ? "an" : "a"} ${event.floor} too! Can you see how?`, tone: "call" };
      return { line: event.first ? `Cover the whole ${event.floor} with these tiles!` : `Now cover the whole ${event.floor}!`, tone: "call" };
    case "hold":
      return { line: TILE_WORDS[event.kind], tone: "count" };
    case "lay":
      return event.left === 0 ? null : { line: `${capitalised(some(event.left, "tile"))} to go!`, tone: "count" };
    case "nudge":
      switch (event.why) {
        case "end":
          return { line: "That is the edge of the floor!", tone: "oops" };
        case "last":
          return { line: "This is the last tile!", tone: "oops" };
        case "edge":
          return { line: "It would hang over the edge there. Try another place!", tone: "oops" };
        case "room":
          return { line: "There is a tile there already. Try another place!", tone: "oops" };
        case "turn":
          return { line: "It would fit there if you turn it!", tone: "oops" };
      }
      break;
    case "stuck":
      return { line: "The next tile needs more room. Take one up again!", tone: "oops" };
    case "covered":
      return { line: "The whole floor is covered!", tone: "good" };
    case "question":
      return { line: `How many squares are there in the ${state.floor.name}?`, tone: "call" };
    case "other":
      return { line: `There are ${event.right === "more" ? "more" : "fewer"} than ${event.answer}. ${state.tiles.includes("half") ? "Two halves make one square!" : "Count them one by one!"}`, tone: "oops" };
    case "right":
      return { line: `${capitalised(some(event.squares, "square"))}! What a lovely ${state.floor.name}!`, tone: "good" };
    case "remind":
      return { line: stageReminder(state), tone: "help" };
    case "finish":
      return { line: "The stage is ready for the show! Hooray!", tone: "cheer" };
    case "turn":
    case "lift":
    case "glow":
    case "done":
      return null;
  }
  return null;
}

/** The words for something that happened in one of the fair's games; none for what only makes a sound or moves a piece, or for an event of a game that is not the one being played. */
export function fairWords(activity: ActivityEvent, game: ActivityGame): ActionWords | null {
  switch (activity.game) {
    case "marbling":
      return game.id === "marbling" ? marbleWords(activity.event) : null;
    case "coasting":
      return game.id === "coasting" ? coasterWords(activity.event, game.state) : null;
    case "putting":
      return game.id === "putting" ? golfWords(activity.event, game.state) : null;
    case "tossing":
      return game.id === "tossing" ? hoopWords(activity.event, game.state) : null;
    case "wheeling":
      return game.id === "wheeling" ? wheelWords(activity.event, game.state) : null;
    case "tiling":
      return game.id === "tiling" ? stageWords(activity.event, game.state) : null;
    default:
      return null;
  }
}

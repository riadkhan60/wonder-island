/**
 * What the friends of Whistle Junction say as their games go: Freddie
 * cheering his race on, Maggie counting seats, Clyde calling numbers, Pippa
 * adding up her crates, Gilbert reading his timetable, and Angus sending his
 * parcels. Shown on screen and read aloud, like the words of every game.
 *
 * Nobody here ever says a child got it wrong: they say what happened, and
 * what to try. Numbers are written in figures, which is how the child meets
 * them on the coaches, the line and the trucks.
 */
import type { ActionWords } from "./actionWords";
import type { ActivityEvent, ActivityGame } from "./activities";
import type { RailwayGameId } from "@/game/world/types";
import type { LoopRaceEvent } from "./loopRace";
import type { NumberStopEvent } from "./numberStop";
import type { RouteEvent, RoutePress } from "./routePlan";
import { timeFigures, timeWords, type ClockPress, type StationClockEvent } from "./stationClock";
import { friendsOf, type TensPress, type TensTrainEvent } from "./tensTrain";
import type { TenYardEvent } from "./tenYard";

const some = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`;
const capitalised = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const PLACES = ["first", "second", "third"] as const;

function raceWords(event: LoopRaceEvent): ActionWords | null {
  switch (event.type) {
    case "ready":
      return { line: `${event.laps} times round! Press Go when you are ready!`, tone: "call" };
    case "go":
      return { line: "Off we go! Brake for the bends!", again: "Hold Go to drive on!", tone: "go" };
    case "wobble":
      return event.told ? { line: "Wibble, wobble! Brake before the bend!", tone: "oops" } : null;
    case "clear":
      return { line: event.place === "tunnel" ? "Tunnel clear! Full steam ahead!" : "Crossing clear! Full steam ahead!", tone: "good" };
    case "ease":
      return { line: `Nice and slow. Next time, whistle for the ${event.place}!`, tone: "oops" };
    case "lap":
      return { line: event.left === 1 ? "Last time round!" : `${event.left} times round to go!`, tone: "count" };
    case "place":
      return event.up ? { line: event.place === 1 ? "You are in front!" : "You went past!", tone: "good" } : null;
    case "finish":
      return { line: event.place === 1 ? "You came first! Hooray!" : `You came ${PLACES[event.place - 1]}! What a drive! Hooray!`, tone: "cheer" };
    case "whistle":
    case "done":
      return null;
  }
}

/** Maggie's words for the friends to be seated: those waiting, and those aboard already. */
export function seatsAskLine(waiting: number, aboard: number): string {
  if (aboard > 0) return `${waiting} are by the clock, and ${aboard} more are by the crossing!`;
  return `${waiting} friends are waiting! Make ${waiting} seats!`;
}

const TENS_HELP: Readonly<Record<TensPress, string>> = {
  up: "Add a coach of ten!",
  down: "Take a coach off!",
  right: "Add a truck of one!",
  left: "Take a truck off!",
  go: "That is just enough. Blow the whistle!",
};

function seatWords(event: TensTrainEvent, state: { waiting: number; aboard: number; lit: boolean }): ActionWords | null {
  switch (event.type) {
    case "ask":
      return { line: seatsAskLine(event.waiting, event.aboard), tone: "call" };
    case "couple":
      return { line: `${event.seats}!`, tone: "count" };
    case "nudge": {
      const what = event.what === "coach" ? "coaches" : "trucks";
      return { line: event.why === "empty" ? `All the ${what} are off already!` : `That is all the ${what} we have!`, tone: "oops" };
    }
    case "right":
      return { line: `${event.seats} seats for ${friendsOf(state)} friends! All aboard!`, tone: "good" };
    case "slip": {
      const next = event.why === "few" ? `${event.friends} friends need more!` : `${event.friends} friends need fewer!`;
      return { line: `That is ${some(event.seats, "seat")}. ${next}`, tone: "oops" };
    }
    case "glow":
      return { line: TENS_HELP[event.press], tone: "help" };
    case "finish":
      return { line: "Everybody has a seat! Hooray!", tone: "cheer" };
    case "done":
      return null;
  }
}

function stopWords(event: NumberStopEvent): ActionWords | null {
  switch (event.type) {
    case "ask":
      return { line: event.first ? `Drive to ${event.number}, and stop there!` : `Now stop at ${event.number}!`, tone: "call" };
    case "right":
      return { line: `You stopped at ${event.number}!`, tone: "good" };
    case "slip":
      if (event.side === "before") return { line: `This is ${event.at}. Go on to ${event.target}!`, tone: "oops" };
      return { line: `This is ${event.at}. Hold Brake to back up to ${event.target}!`, tone: "oops" };
    case "glow":
      return { line: `Look for the glow at ${event.number}!`, tone: "help" };
    case "finish":
      return { line: "Every stop just right! Hooray!", tone: "cheer" };
    case "whistle":
    case "done":
      return null;
  }
}

function yardWords(event: TenYardEvent): ActionWords | null {
  switch (event.type) {
    case "ask":
      return { line: `My truck has ${event.front}. Which truck makes ${event.goal}?`, tone: "call" };
    case "move":
      return { line: `${event.truck}!`, tone: "count" };
    case "roll":
      return { line: "Here it comes!", tone: "go" };
    case "right":
      return { line: `${event.front} and ${event.truck} make ${event.goal}!`, tone: "good" };
    case "slip": {
      const next = event.makes < event.goal ? "Try a truck with more!" : "Try a truck with fewer!";
      return { line: `${event.front} and ${event.truck} make ${event.makes}. ${next}`, tone: "oops" };
    }
    case "glow":
      return { line: "Look for the glowing truck!", tone: "help" };
    case "finish":
      return { line: "Every truck has its partner! Hooray!", tone: "cheer" };
    case "nudge":
    case "done":
      return null;
  }
}

const CLOCK_HELP: Readonly<Record<ClockPress, string>> = {
  up: "Turn it on an hour!",
  down: "Turn it back an hour!",
  right: "Turn it on a little!",
  left: "Turn it back a little!",
  go: "That is the time. Ring the bell!",
};

function clockWords(event: StationClockEvent): ActionWords | null {
  switch (event.type) {
    case "ask":
      return { line: `${event.first ? "The train" : "The next train"} comes at ${timeWords(event.target)}!`, tone: "call" };
    case "turn":
      return { line: `${capitalised(timeWords(event.minutes))}.`, tone: "count" };
    case "right":
      return { line: `${capitalised(timeWords(event.minutes))}! Here comes the train!`, tone: "good" };
    case "slip":
      return { line: `It says ${timeWords(event.minutes)}. The train is at ${timeWords(event.target)}!`, tone: "oops" };
    case "glow":
      return { line: CLOCK_HELP[event.press], tone: "help" };
    case "finish":
      return { line: "Every train on time! Hooray!", tone: "cheer" };
    case "done":
      return null;
  }
}

const ROUTE_HELP: Readonly<Record<RoutePress, string>> = {
  left: "Lay the glowing arrow!",
  up: "Lay the glowing arrow!",
  right: "Lay the glowing arrow!",
  down: "Take the last arrow back!",
  go: "Your plan is ready. Send the train!",
};

const ROUTE_NUDGES: Readonly<Record<Extract<RouteEvent, { type: "nudge" }>["why"], string>> = {
  "no-way": "There is grass that way. Try another arrow!",
  shut: "That track is closed today. Go round another way!",
  whole: "Your plan is ready. Send the train!",
  change: "Take an arrow back first, then lay a new one!",
  short: "The plan needs another arrow first!",
  empty: "Lay an arrow for the train to follow!",
};

function routeWords(event: RouteEvent): ActionWords | null {
  switch (event.type) {
    case "ask":
      if (event.shut) return { line: `A parcel for halt ${event.halt}! Go round the closed track!`, tone: "call" };
      return { line: `${event.first ? "A" : "Another"} parcel for halt ${event.halt}! Lay the arrows!`, tone: "call" };
    case "lay":
      return event.left === 0 ? { line: "The plan is ready! Send the train!", tone: "count" } : null;
    case "nudge":
      return { line: ROUTE_NUDGES[event.why], tone: "oops" };
    case "send":
      return { line: "Off it goes, just as you planned!", tone: "go" };
    case "right":
      return { line: `Halt ${event.halt}! The parcel is there!`, tone: "good" };
    case "slip":
      return { line: `That plan went to halt ${event.at}. Change an arrow for halt ${event.halt}!`, tone: "oops" };
    case "glow":
      return { line: ROUTE_HELP[event.press], tone: "help" };
    case "finish":
      return { line: "Every parcel is there! Hooray!", tone: "cheer" };
    case "undo":
    case "done":
      return null;
  }
}

export type RailwayEvent = Extract<ActivityEvent, { game: RailwayGameId }>;

/** What is said about something that just happened in one of the railway's games, or null for things that pass quietly. */
export function railwayWords(activity: RailwayEvent, game: ActivityGame): ActionWords | null {
  switch (activity.game) {
    case "steaming":
      return raceWords(activity.event);
    case "coupling":
      return game.id === "coupling" ? seatWords(activity.event, game.state) : null;
    case "stopping":
      return stopWords(activity.event);
    case "shunting":
      return yardWords(activity.event);
    case "chiming":
      return clockWords(activity.event);
    case "routing":
      return routeWords(activity.event);
  }
}

/** The line of Gilbert's timetable for a train: its time in words, with the figures beneath. */
export const timetable = (minutes: number): { words: string; figures: string } => ({ words: capitalised(timeWords(minutes)), figures: timeFigures(minutes) });

/** What is said to a child who holds Go at the end of a siding, between the games. */
export const BUFFERS_LINE = "The end of the line! Hold Brake to go back!";

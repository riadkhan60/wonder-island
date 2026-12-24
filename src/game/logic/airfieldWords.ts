/**
 * What the friends of Skylark Airfield say as their games go: Amelia calling
 * the rings, Marco counting on from cloud to cloud, Stefan sending parcels
 * round the world, Quinn asking for a photo, Yasmin calling planes down from
 * the clouds, and Rufus loading his big plane. As everywhere, a try that is
 * not it is met with what happened and with what to try, and nobody is told
 * that they are slow, or that they have come in last.
 *
 * Whoever flies has their eyes on the sky: what is said in the race fits in
 * two short rows. When the help lights up nothing is said, as at the fair: if
 * it is still quiet a while later, the next reminder speaks of the glow.
 */
import { continent, type ContinentId } from "@/game/world/airfield/continents";
import { AIRFIELD_FRIENDS } from "@/game/world/airfield/layout";
import { wayOf, type CompassPoint } from "@/game/world/compass";
import type { ActionWords, WordsTone } from "./actionWords";
import type { ActivityEvent, ActivityGame } from "./activities";
import type { HighLowEvent, HighLowRule, HighLowState } from "./highLow";
import type { LevelLoadEvent, LevelLoadState } from "./levelLoad";
import { READY_WORDS } from "./lapRace";
import { numberWord } from "./narration";
import { photoTo, type PhotoFlightEvent, type PhotoFlightState, type PhotoThingId } from "./photoFlight";
import { RING_RACE, type RingRaceEvent, type RingRaceState, type RingWay } from "./ringRace";
import type { SkyDrawingEvent, SkyDrawingState } from "./skyDrawing";
import type { WorldPostEvent, WorldPostState } from "./worldPost";

const say = (line: string, tone: WordsTone): ActionWords => ({ line, tone });
const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const total = (steps: readonly number[]) => steps.reduce((all, step) => all + step, 0);
/** Everybody at the airfield is called what their id says. */
const named = capitalised;
const PLACES = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh"] as const;

// ---------------------------------------------------------------------------
// Amelia: Ring Race
// ---------------------------------------------------------------------------

/** Where the next ring is, as Amelia calls it and as it stands on her card. */
export const RING_CALLS: Readonly<Record<RingWay, string>> = {
  up: "Up to the next ring!",
  down: "Down to the next ring!",
  left: "Turn left for the next ring!",
  right: "Turn right for the next ring!",
  ahead: "Straight on to the next ring!",
};

function raceWords(event: RingRaceEvent, state: RingRaceState): ActionWords | null {
  switch (event.type) {
    case "ready":
      return say(`${READY_WORDS[0]} ${READY_WORDS[1]}`, "go");
    case "go":
      return say(`${READY_WORDS[2]} ${capitalised(numberWord(RING_RACE.laps[state.round - 1]))} laps round the island!`, "go");
    case "plane":
      if (event.event.type === "loop") return say("Loop the loop! Lovely flying!", "good");
      if (event.event.type === "waggle") return say("Loops need more room! Climb a little!", "help");
      return event.event.type === "edge" ? say("The wind turns you round!", "go") : null;
    case "ring":
      // What a ring is for is told at the first of them; after that only rows are.
      if (event.row === 1 && state.next === 1) return say("A ring gives you a push!", "good");
      return event.row === 3 || event.row % 5 === 0 ? say(`${capitalised(numberWord(event.row))} rings in a row!`, "good") : null;
    case "call":
      return say(RING_CALLS[event.way], "call");
    case "lap":
      if (event.left === 1) return say("Last lap! Round you go again!", "good");
      return say(`Lap ${numberWord(event.lap)} flown! ${capitalised(numberWord(event.left))} more to go!`, "good");
    case "passed":
      return say(`You flew past ${named(event.rider)}!`, "good");
    case "astray":
      return say("Follow the arrow back to the rings!", "help");
    case "waiting":
      return say("Steer her left and right, up and down!", "help");
    case "home":
      return event.place === 1 ? say(`${named(event.rider)} is home! Fly on, Milo!`, "go") : null;
    case "finish":
      if (event.place === 1) return say("First home! Hooray for Milo!", "cheer");
      return say(event.place > AIRFIELD_FRIENDS.length ? "Home again! What a flight! Hooray for Milo!" : `Home in ${PLACES[event.place]} place! Hooray for Milo!`, "cheer");
    // The next ring is already in front of him.
    case "miss":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Marco: Sky Drawing
// ---------------------------------------------------------------------------

const JUMPS: Record<number, string> = { 2: "twos", 3: "threes", 4: "fours" };

function drawingWords(event: SkyDrawingEvent, state: SkyDrawingState): ActionWords | null {
  switch (event.type) {
    case "ask":
      return say(`Start at ${event.from}, and count on in ${JUMPS[event.by]}! What will it be?`, "call");
    case "puff":
      return say(event.left === 0 ? `${event.n}! That is the last one!` : `${event.n}!`, "count");
    case "other":
      return say(event.after === null ? `That is ${event.n}. We start at ${event.next}!` : `That is ${event.n}. What is ${event.by} more than ${event.after}?`, "oops");
    case "remind": {
      const last = state.puffs.find((puff) => puff.step === state.next - 1);
      return say(state.lit || !last ? "Fly to the glowing number!" : `What is ${state.by} more than ${last.n}? Fly there!`, "help");
    }
    case "finish":
      return say(`You drew a ${state.figure} in the sky! Hooray!`, "cheer");
    case "glow":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Stefan: World Post
// ---------------------------------------------------------------------------

function postAsk({ clue, wanted, first }: Extract<WorldPostEvent, { type: "ask" }>): string {
  const { name, animal } = continent(wanted[0]);
  if (clue === "animal") return `${first ? "This parcel" : "The next one"} is for the ${animal}! Where does it live?`;
  if (clue === "shape") return first ? `A parcel for ${name}! Find its shape down below!` : `The next parcel is for ${name}!`;
  const [one, other] = wanted.map((id) => continent(id).name);
  return `${first ? "Two parcels" : "Two more"}: one for ${one}, one for ${other}!`;
}

/** Which way the nearest of the lawns that are wanted lies from another, as the child sees the garden: north is up. Antarctica lies along the whole foot of it, so from anywhere the way there is down. */
function lookFrom(at: ContinentId, wanted: readonly ContinentId[]): { to: ContinentId; way: string } {
  const here = continent(at).middle;
  const far = (id: ContinentId) => Math.hypot(continent(id).middle.x - here.x, continent(id).middle.z - here.z);
  const to = wanted.reduce((a, b) => (far(b) < far(a) ? b : a));
  if (to === "antarctica") return { to, way: "down" };
  const [x, z] = [continent(to).middle.x - here.x, continent(to).middle.z - here.z];
  if (Math.abs(x) >= Math.abs(z)) return { to, way: x > 0 ? "right" : "left" };
  return { to, way: z > 0 ? "down" : "up" };
}

function postReminder({ clue, lit, wanted }: WorldPostState): string {
  if (lit || wanted.length === 0) return "Fly over the glowing lawn, and let go!";
  const { name, animal } = continent(wanted[0]);
  return clue === "animal" ? `Where does the ${animal} live? Fly there, and let go!` : `Where is ${name}? Fly there, and let go!`;
}

function postWords(event: WorldPostEvent, state: WorldPostState): ActionWords | null {
  switch (event.type) {
    case "ask":
      return say(postAsk(event), "call");
    case "post":
      return say(`${continent(event.at).name}! ${event.left > 0 ? "Now the other parcel!" : `The ${event.animal} says thanks!`}`, "good");
    case "other": {
      const { to, way } = lookFrom(event.at, event.wanted);
      const { name, animal } = continent(event.at);
      // Where an animal lives is what is asked: that is for the child to find.
      return say(state.clue === "animal" ? `The ${animal} lives here. Look further ${way}!` : `That is ${name}. ${continent(to).name} is further ${way}!`, "oops");
    }
    case "splash":
      return say("Splash! Let it down over the land!", "oops");
    case "remind":
      return say(postReminder(state), "help");
    case "finish":
      return say("Every parcel is where it belongs! Hooray!", "cheer");
    case "drop":
    case "glow":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Quinn: Photo Flight
// ---------------------------------------------------------------------------

const THINGS: Partial<Record<PhotoThingId, string>> = {
  heart: "the heart of flowers",
  star: "the star of flowers",
  spiral: "the flower spiral",
  cargo: "the big cargo plane",
  pier: "the pier",
  lighthouse: "the lighthouse",
  "tent-round": "the round tent",
  "tent-square": "the square tent",
  "tent-corners": "the three-cornered tent",
};
const isPatchwork = (thing: PhotoThingId) => thing.startsWith("patch-");
const isTent = (thing: PhotoThingId) => thing.startsWith("tent-");
const called = (thing: PhotoThingId) => THINGS[thing] ?? "the patchwork";

function photoAsk({ thing, first }: Extract<PhotoFlightEvent, { type: "ask" }>): string {
  if (isPatchwork(thing)) return first ? "The photo is turned round! Which field is it?" : "This one is turned round, too! Which field is it?";
  if (isTent(thing)) return first ? "Three tents! Which one is this, seen from above?" : "And which tent is this, seen from above?";
  return first ? "I took this from up high. Can you find it?" : "And this photo? Where did I take it?";
}

/** Which way to fly, as on a map with north at the top. */
const WAYS: Record<CompassPoint, string> = {
  north: "further up",
  "north-east": "up and to the right",
  east: "further to the right",
  "south-east": "down and to the right",
  south: "further down",
  "south-west": "down and to the left",
  west: "further to the left",
  "north-west": "up and to the left",
};

function photoWords(event: PhotoFlightEvent): ActionWords | null {
  switch (event.type) {
    case "ask":
      return say(photoAsk(event), "call");
    case "snap":
      return say(isPatchwork(event.thing) ? "There it is: the very same field!" : `There it is: ${called(event.thing)}!`, "good");
    case "other":
      return say(isPatchwork(event.thing) && isPatchwork(event.wanted) ? "Here the four colors lie in another order!" : `That is ${called(event.thing)}. Look at the photo again!`, "oops");
    case "nothing":
      return say("Nothing in the frame yet! Fly over it, and click!", "oops");
    case "hint":
      return say(`It is ${WAYS[event.way]} from here!`, "help");
    case "finish":
      return say("Your album is full! Hooray!", "cheer");
    case "click":
    case "glow":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Yasmin: High and Low
// ---------------------------------------------------------------------------

const asked = (rule: HighLowRule) => (rule.kind === "between" ? `Which belongs between ${rule.low} and ${rule.high}?` : `Which is the ${rule.kind}?`);

function towerAsk({ rule, waiting, first }: Extract<HighLowEvent, { type: "ask" }>, round: number): string {
  // In the last round every question has planes of its own.
  if (round === 3) return `${first ? "Four planes" : "Four new planes"}! ${asked(rule)}`;
  if (first) return `Five planes ${round === 1 ? "want to land" : "are in the clouds"}. Call the ${rule.kind} one!`;
  return waiting === 1 ? "And the last one! Call it down!" : `Which is the ${rule.kind} now?`;
}

function towerReminder({ lit, planes, rule }: HighLowState): string {
  if (lit) return "Call the glowing plane!";
  if (planes.filter((plane) => !plane.landed).length === 1) return "One is still up there. Call it down!";
  return rule.kind === "between" ? `Which is more than ${rule.low} and less than ${rule.high}?` : `Look at the hundreds first! ${asked(rule)}`;
}

function towerWords(event: HighLowEvent, state: HighLowState): ActionWords | null {
  switch (event.type) {
    case "ask":
      return say(towerAsk(event, state.round), "call");
    case "land": {
      const { n, rule, left } = event;
      // Kept short, for a number of hundreds takes two seconds by itself. The two it lies between have just been named.
      if (rule.kind === "between") return say(`${n} is right in between!`, "good");
      // The last one of five is all there is left: it is no longer the lowest of any.
      return say(left === 0 ? `${n} is the last one! Down it comes!` : `${n} is the ${rule.kind}!`, "good");
    }
    case "other": {
      const { n, rule, look } = event;
      if (rule.kind !== "between") return say(`${n}? One of them flies ${look}!`, "oops");
      return say(look === "lower" ? `${n} is more than ${rule.high}. Look lower!` : `${n} is less than ${rule.low}. Look higher!`, "oops");
    }
    case "remind":
      return say(towerReminder(state), "help");
    case "finish":
      // In the last round one of each four was called down: the others still wait in their clouds.
      return say(`${state.round === 3 ? "You found all four!" : "All the planes are down!"} Hooray for the tower!`, "cheer");
    case "call":
    case "glow":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Rufus: Level Load
// ---------------------------------------------------------------------------

/** Where two crates stand, however they were put in. */
function atBoth(steps: readonly number[]): { same: boolean; low: number; high: number } {
  const [low, high] = [Math.min(...steps), Math.max(...steps)];
  return { same: low === high, low, high };
}

function loadAsk({ theirs, crates, first }: Extract<LevelLoadEvent, { type: "ask" }>): string {
  if (theirs.length > 1) {
    const { same, low, high } = atBoth(theirs);
    return `I have two crates, ${same ? `both at ${low}` : `at ${low} and ${high}`}. You have one!`;
  }
  if (crates > 1) return `Mine is at ${theirs[0]}. You have two crates!`;
  return `${first ? "My crate is" : "Now mine is"} at ${theirs[0]}. Where does yours go?`;
}

/** What holds up what, once she stands level: the rule the child has just found. */
function levelled(theirs: readonly number[], ours: readonly number[]): string {
  if (ours.length > theirs.length) {
    const { same, low, high } = atBoth(ours);
    return `Level! ${same ? `Two crates at ${low}` : `Crates at ${low} and ${high}`} hold up one at ${theirs[0]}!`;
  }
  if (ours.length === theirs.length) return "Level! Just as far out on both sides!";
  const { same, low, high } = atBoth(theirs);
  return `Level! One crate at ${ours[0]} holds up two${same ? ` at ${low}` : `, at ${low} and ${high}`}!`;
}

function loadWords(event: LevelLoadEvent, state: LevelLoadState): ActionWords | null {
  switch (event.type) {
    case "ask":
      return say(loadAsk(event), "call");
    case "put":
      // A crate that is one too many already is spoken of by itself.
      return event.left > 0 && total(state.ours) < total(state.theirs) ? say("One crate to go!", "count") : null;
    case "spare":
      return say(event.over ? "Your end is down already! Start nearer in!" : "Level already, with one to go! Start nearer in!", "oops");
    case "tips":
      return say(`The ${event.down} is down. Move ${state.crates === 1 ? "your crate" : "a crate"} ${event.go === "nearer" ? "nearer in" : "further out"}!`, "oops");
    case "level":
      return say(levelled(event.theirs, event.ours), "good");
    case "remind":
      return say(state.lit ? "Try the glowing place!" : "Further out counts for more! Where does it go?", "help");
    case "finish":
      return say("She stands level! Ready to fly! Hooray!", "cheer");
    case "take":
    case "move":
    case "glow":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------

/** The words for something that has just happened in one of the airfield's games; null when nothing is said, and for another game's events. */
export function airfieldWords(activity: ActivityEvent, game: ActivityGame): ActionWords | null {
  if (activity.game === "zooming" && game.id === "zooming") return raceWords(activity.event, game.state);
  if (activity.game === "drawing" && game.id === "drawing") return drawingWords(activity.event, game.state);
  if (activity.game === "posting" && game.id === "posting") return postWords(activity.event, game.state);
  if (activity.game === "spotting" && game.id === "spotting") return photoWords(activity.event);
  if (activity.game === "landing" && game.id === "landing") return towerWords(activity.event, game.state);
  if (activity.game === "balancing" && game.id === "balancing") return loadWords(activity.event, game.state);
  return null;
}

/** Whether the thing on the photo still lies that way from her. */
function stillThatWay(state: PhotoFlightState, way: CompassPoint): boolean {
  const { x, z } = photoTo(state);
  return state.phase === "play" && wayOf(x - state.plane.x, z - state.plane.z) === way;
}

/**
 * Whether what was said in one of the airfield's games is still so, as the
 * game stands now; `then` is how it stood when that was said. A ring that was
 * called is spoken of till it is behind him, the way to a photo's thing till
 * it lies another way, and what a load did till a crate is somewhere else.
 * What a child was told again to do holds for as long as it would be said in
 * the same words. Everything else stays.
 */
export function airfieldStands(activity: ActivityEvent, game: ActivityGame, line: string, then: ActivityGame | null): boolean {
  if (activity.game === "zooming" && game.id === "zooming") {
    const { type } = activity.event;
    if (type === "astray") return game.state.astray;
    if (type === "waiting") return game.state.idle > 0;
    return type !== "call" || then?.id !== "zooming" || game.state.next === then.state.next;
  }
  if (activity.game === "spotting" && game.id === "spotting") return activity.event.type !== "hint" || stillThatWay(game.state, activity.event.way);
  if (activity.game !== game.id) return true;
  if (activity.event.type === "remind" && isRemindedHere(game)) return game.state.phase === "play" && airfieldWords(activity, game)?.line === line;
  if (activity.game === "balancing" && game.id === "balancing" && then?.id === "balancing" && ["put", "spare", "tips"].includes(activity.event.type)) return game.state.ours.join() === then.state.ours.join();
  return true;
}

/** The games in which a quiet while is broken by the same question, asked again. */
const isRemindedHere = (game: ActivityGame): boolean => game.id === "drawing" || game.id === "posting" || game.id === "landing" || game.id === "balancing";

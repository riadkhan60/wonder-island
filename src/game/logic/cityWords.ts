/**
 * What the friends of Cogwheel City say as their games go: Jett calling the
 * bends, Ada reading out her cards, Gordon by his gears, Greta sending sparks
 * round her square, Iris waking the flowers and Pascal by his machine. As
 * everywhere, a try that is not it is met with what happened and what to try;
 * here it is a prototype, too.
 */
import type { CityGameId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import type { ActionWords, WordsTone } from "./actionWords";
import type { ActivityEvent, ActivityGame } from "./activities";
import { beamsHint, inTheDark, type BeamEvent, type BeamState } from "./beamCourt";
import { sparksHint, type LampId, type SparkEvent, type SparkState, type SparkThing } from "./brightSparks";
import { gearsHint, type GearEvent, type GearPrize, type GearState } from "./gearTrain";
import { HOVER_READY, type HoverCupEvent, type HoverHint, type HoverWay } from "./hoverCup";
import { numberWord } from "./narration";
import { ordersHint, type OrderCard, type OrdersEvent, type OrdersMiss, type OrdersState } from "./robotOrders";
import { sortHint, type SortEvent, type SortFeature, type SortRule, type SortState, type SortThing } from "./sortMachine";

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const some = (n: number, one: string, many = `${one}s`) => `${numberWord(n)} ${n === 1 ? one : many}`;
const say = (line: string, tone: WordsTone): ActionWords => ({ line, tone });

// ---------------------------------------------------------------------------
// The Hover Cup
// ---------------------------------------------------------------------------

const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth"];

const BENDS: Readonly<Record<HoverWay, string>> = {
  left: "Left bend! Turn in early!",
  right: "Right bend! Turn in early!",
  zigzag: "Zigzag! Left, then right, then left!",
};
const HOVER_HINTS: Readonly<Record<HoverHint, string>> = {
  go: "Hold Go, and off you glide!",
  back: "Hold Back, and glide out backwards!",
  turn: "Turn round! The race goes the other way!",
  road: "Follow the arrow, back to the road!",
};

function cupWords(event: HoverCupEvent): ActionWords | null {
  switch (event.type) {
    case "ready":
      return say(HOVER_READY[0], "go");
    case "steady":
      return say(HOVER_READY[1], "go");
    case "go":
      return say("Go! Off we glide!", "go");
    case "bend":
      return say(BENDS[event.way], "go");
    case "canal":
      return say("Here comes the canal! Press Hop!", "go");
    case "over":
      return say("Right over the water! What a hop!", "good");
    case "wet":
      return say("Splash! Water is slow. Hop over it next time!", "oops");
    case "lap":
      if (event.lap === 1) return null;
      return say(event.last ? "The last lap! Once more round the city!" : `Lap ${numberWord(event.lap)}! Round we go!`, "count");
    case "place": {
      // Told of only when somebody has been passed: a place that has gone again is no news.
      const friend = getWorld("city").npcs.find((npc) => npc.id === event.passed);
      return friend ? say(`Past ${friend.name.split(" ")[0]}! ${ORDINALS[event.place - 1]} now!`, "good") : null;
    }
    case "skipped":
      return say("That was a short cut! Begin this lap at the line!", "oops");
    case "hint":
      return say(HOVER_HINTS[event.hint], "help");
    case "flag":
      return say("The first one is home! On to the line!", "go");
    case "finish":
      return say(event.placing <= 3 ? `${ORDINALS[event.placing - 1]}! What a race!` : "Home! What a race round the city!", "cheer");
    // Bumps, hops and boosts are heard, and who else is home is seen.
    case "nudge":
    case "hover":
    case "home":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Robot Orders
// ---------------------------------------------------------------------------

/** A card, said aloud as it is laid. */
const CARD_WORDS: Readonly<Record<OrderCard, string>> = {
  forward: "Forward!",
  left: "Turn left!",
  right: "Turn right!",
  until: "On until something is in the way!",
};

function missWords(why: OrdersMiss, who: string): string {
  switch (why) {
    case "one":
      return "One is home! Now a row that suits them both!";
    case "still":
      return `${who} stayed just there. Try a card that goes on!`;
    case "beyond":
      return "Right past the mat! A fine prototype. Try fewer steps!";
    case "past":
      return "Right past the mat! A fine prototype. Change a card!";
    case "bump":
      return "Bump! Something was in the way. Turn before it!";
    case "elsewhere":
      return "A fine prototype! It ends somewhere else. Change a card!";
  }
}

function ordersWords(event: OrdersEvent, state: OrdersState): ActionWords | null {
  switch (event.type) {
    case "ask":
      if (event.round === 1) return say(event.first ? "Bring Tock to the mat! Lay the cards in a row!" : "A new yard! Bring Tock to the mat!", "call");
      if (event.round === 2) return say(event.first ? "Now Tock does your row three times over!" : "Another yard! The same row, three times over!", "call");
      return say(event.first ? "One row for Tock and Tick! Bring them both home!" : "Another yard! One row for Tock and Tick!", "call");
    case "remind":
      if (event.plain) {
        // The row is right as it stands, or there is no room for another card.
        const full = state.row.length >= state.board.slots;
        if (event.hint.kind === "go" || (full && state.round === 1)) return say(`Press Go, and see what ${state.board.robots.length > 1 ? "they do" : "Tock does"}!`, "help");
        if (state.round === 2) return say("Look for a short row that works three times over!", "help");
        if (state.round === 3) return say("Two robots, one row! Where will each of them go?", "help");
        return say(state.row.length === 0 ? "Tock does one card after the other. Lay the first!" : "Lay the next card, or press Go and see!", "help");
      }
      if (event.hint.kind === "go") return say("Now press Go!", "help");
      return say(event.hint.kind === "lay" ? "Lay the glowing card!" : "Take the glowing card back!", "help");
    case "lay":
      return say(CARD_WORDS[event.card], "count");
    case "nudge":
      return say(event.why === "full" ? "The row is full! Press Go, or take a card back!" : "Lay a card first!", "oops");
    case "right":
      if (state.round === 1) return say("Tock is home! Just what the cards said!", "good");
      return say(state.round === 2 ? "Home! One short row did it all!" : "Both of them home, with just one row!", "good");
    case "other":
      return say(missWords(event.why, state.board.robots.length > 1 ? "They" : "Tock"), "oops");
    case "finish":
      return say("What a fine row of orders! Thank you!", "cheer");
    // The card being done lights up, and the robot beeps along.
    case "pick":
    case "end":
    case "take":
    case "send":
    case "step":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// The Gear Train
// ---------------------------------------------------------------------------

const PRIZES: Readonly<Record<GearPrize, string>> = { windmill: "windmill", cuckoo: "cuckoo", roundabout: "roundabout" };
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${numberWord(n)} times`);

const GEAR_PLAIN: Readonly<Record<1 | 2 | 3, string>> = {
  1: "The gears have to touch, all the way along!",
  2: "Gears that touch turn opposite ways!",
  3: "Small gears go round faster than big ones!",
};

function gearWords(event: GearEvent, state: GearState): ActionWords | null {
  switch (event.type) {
    case "ask":
      if (event.wish) return say(`Ring the bell ${times(event.wish.rings)} in ${some(event.wish.turns, "turn")} of the handle!`, "call");
      if (event.round === 2) return say(event.first ? "Look at the arrow! Which way will the last gear turn?" : `${capitalised(some(event.length, "gear"))}! Which way will the last one turn?`, "call");
      return say(event.first ? `Pick gears that reach, all the way to the ${PRIZES[event.prize ?? "windmill"]}!` : `Now for the ${PRIZES[event.prize ?? "windmill"]}! Which gears will reach?`, "call");
    case "remind":
      if (event.plain) return say(GEAR_PLAIN[state.round], "help");
      return say(event.hint.kind === "go" ? "Now turn the handle!" : event.hint.kind === "way" ? "Press the glowing arrow!" : "Press the glowing button!", "help");
    case "put":
      return event.sits === "big" ? say("That one is too big to fit. Try a smaller one!", "oops") : null;
    case "nudge":
      if (event.why === "biggest") return say("That is the biggest one!", "oops");
      if (event.why === "empty") return say("That peg is empty already!", "oops");
      return say(event.why === "gear" ? "Put a gear on the last peg first!" : "First say which way! Press an arrow!", "oops");
    case "right":
      if (state.round === 1) return say("They all reach! Round it goes!", "good");
      return say(state.round === 2 ? "That way round, just as you said!" : "Just as often as it was to ring!", "good");
    case "other":
      if (event.why === "way") return say("The other way round! Gears that touch turn opposite ways!", "oops");
      if (event.why === "bell") {
        const seldom = event.rings * event.wish.turns < event.wish.rings * event.turns;
        const rang = event.rings === 0 ? "The bell is still waiting." : `It rang ${times(event.rings)}.`;
        return say(`${rang} Try a ${seldom ? "smaller" : "bigger"} gear!`, "oops");
      }
      if (event.why === "empty") return say("The train stops at the empty peg!", "oops");
      return say(event.why === "small" ? "There is a gap. Try a bigger gear!" : "That gear is too big for its peg. Try a smaller one!", "oops");
    case "finish":
      return say("What a train of gears! Thank you!", "cheer");
    // While the handle turns and the bell rings, nobody talks: the bell is to be heard and counted.
    case "pick":
    case "end":
    case "take":
    case "say":
    case "turn":
    case "round":
    case "ring":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Bright Sparks
// ---------------------------------------------------------------------------

const THINGS: Readonly<Record<SparkThing, string>> = {
  spoon: "spoon",
  key: "key",
  coin: "coin",
  clip: "paper clip",
  foil: "foil",
  cork: "cork",
  ribbon: "ribbon",
  peg: "wooden peg",
  duck: "rubber duck",
  marble: "glass marble",
};
/** What a thing out of Greta's box is called. */
export const thingName = (thing: SparkThing): string => THINGS[thing];
const SPARK_PLAIN: Readonly<Record<1 | 2 | 3, string>> = {
  1: "A spark sets off, and has to come back again!",
  2: "Put something in the gap, and press the big switch!",
  3: "Every switch is for something. Try one and see!",
};
const the = (lamps: readonly LampId[]) => lamps.map((lamp) => `the ${lamp}`).join(" and ");

function sparkAsk({ round, first, dark, slots, wish }: Extract<SparkEvent, { type: "ask" }>): string {
  if (round === 1) return first ? "A small toy battery! Show its spark a way there and back!" : "A new wire! Find the way there and back!";
  if (round === 3) return wish && wish.length > 1 ? "Light the star and the moon!" : `Light only ${the(wish ?? [])}! Try the switches!`;
  if (dark) return "Now keep the lamp dark! What stops a spark?";
  if (slots > 1) return "Two gaps now! What lets a spark through both?";
  return "What lets a spark through? Try the things in the box!";
}

function lampsMiss(lit: readonly LampId[], wish: readonly LampId[]): string {
  const missing = wish.filter((lamp) => !lit.includes(lamp));
  const extra = lit.filter((lamp) => !wish.includes(lamp));
  if (lit.length === 0) return "All dark still! Try another switch!";
  if (missing.length > 0 && extra.length > 0) return `That lit ${the(extra)}. Now for ${the(missing)}!`;
  return missing.length > 0 ? `${capitalised(the(missing))} is still dark. Try another switch!` : `${capitalised(the(extra))} is lit as well. Open a switch!`;
}

function sparkNudge(why: Extract<SparkEvent, { type: "nudge" }>["why"], round: number): string {
  if (why === "none-left") return "All the links are in. Take one out first!";
  // A gap for a thing is filled from the box, so whoever taps it while it is empty is told of that as well.
  if (why === "empty" || (why === "nothing" && round === 2)) return "First put something in the gap!";
  if (why === "there") return round === 1 ? "That gap is closed already!" : round === 2 ? "That is in the gap already!" : "That switch is closed already!";
  return round === 1 ? "That gap is open already!" : "That switch is open already!";
}

function sparkRight({ round, board, slots }: SparkState): string {
  if (round === 1) return "There and back! The lamp is lit!";
  if (round === 3) return board.wish && board.wish.length > 1 ? "The star and the moon, both lit!" : `Only ${the(board.wish ?? [])}, just as you wished!`;
  const names = slots.map((at) => (at === null ? "" : `the ${THINGS[board.things[at]]}`));
  if (board.dark) return `${capitalised(names[0])} stops the spark! The lamp stays dark!`;
  return `${capitalised(names.join(" and "))} ${names.length > 1 ? "let" : "lets"} the spark through!`;
}

function sparkWords(event: SparkEvent, state: SparkState): ActionWords | null {
  switch (event.type) {
    case "ask":
      return say(sparkAsk(event), "call");
    case "remind": {
      const { hint } = event;
      if (event.plain) return say(state.board.dark ? "Look for something that stops a spark!" : SPARK_PLAIN[state.round], "help");
      if (hint.kind === "go") return say("Now press the big switch!", "help");
      if (hint.kind === "thing") return say("Try the glowing thing!", "help");
      if (state.round === 2) return say("Take the glowing thing out again!", "help");
      const place = state.round === 1 ? "gap" : "switch";
      return say(hint.on ? `Close the glowing ${place}!` : `Open the glowing ${place} again!`, "help");
    }
    case "lay":
      return say(`${event.thing === "foil" ? "Some" : "A"} ${THINGS[event.thing]}!`, "count");
    case "nudge":
      return say(sparkNudge(event.why, state.round), "oops");
    case "right":
      return say(sparkRight(state), "good");
    case "other":
      if (event.why === "gap") return say(`The spark came to a gap on the way ${event.leg}!`, "oops");
      if (event.why === "thing") return say(`The spark stops at the ${THINGS[event.thing]}. Try something else!`, "oops");
      if (event.why === "lit") return say(`The ${THINGS[event.thing]} lets it through! What would stop a spark?`, "oops");
      return say(lampsMiss(event.lit, event.wish), "oops");
    case "finish":
      // True whatever is lit by then: a round may end with a lamp that was to stay dark.
      return say("You are a bright spark! Thank you!", "cheer");
    case "pick":
    case "end":
    case "put":
    case "take":
    case "lift":
    case "flick":
    case "throw":
    case "pass":
    case "stop":
    case "lamp":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// Bounce the Beam
// ---------------------------------------------------------------------------

const BEAM_PLAIN: Readonly<Record<1 | 2 | 3, string>> = {
  1: "Light goes straight on, and a mirror sends it off!",
  2: "The light bounces from mirror to mirror!",
  3: "The glass lets half of the light through!",
};

function beamWords(event: BeamEvent, state: BeamState): ActionWords | null {
  switch (event.type) {
    case "ask":
      if (event.round === 1) return say(event.flowers === 1 ? "A sleepy flower! Turn the mirror and wake it!" : `${capitalised(some(event.flowers, "sleepy flower"))}! Wake them one by one!`, "call");
      if (event.round === 2) {
        const takes = state.board.plan.length;
        const mirrors = capitalised(some(event.mirrors, "mirror"));
        return say(takes < event.mirrors ? `${mirrors}, but ${numberWord(takes)} will do! Pass the light along!` : `${mirrors}! Pass the light from one to the next!`, "call");
      }
      return say(event.first ? "This glass makes two beams! Wake both sisters together!" : "Two more sisters! They only open together!", "call");
    case "remind":
      if (event.plain) return say(BEAM_PLAIN[state.round], "help");
      if (event.hint.kind === "pick") return say("Press the glowing button for the next mirror!", "help");
      return say(event.hint.kind === "turn" ? "Hold the glowing arrow!" : "Hold it there! The flower is waking!", "help");
    case "dark":
      return say("This mirror waits for its light. Begin with another!", "help");
    case "half":
      return say("One sister has her light! Now for the other!", "good");
    case "wake":
      // The last one wakes with the words for the whole court; and the sisters wake at one moment.
      return event.left === 0 || state.round === 3 ? null : say(`Good morning! ${capitalised(numberWord(event.left))} more to wake!`, "good");
    case "right":
      return say(state.board.flowers.length === 1 ? "Good morning, little flower!" : "Good morning, everyone!", "good");
    case "finish":
      return say("The whole court is awake! How it shines!", "cheer");
    case "pick":
    case "end":
    case "catch":
    case "done":
      return null;
  }
}

// ---------------------------------------------------------------------------
// The Sorting Machine
// ---------------------------------------------------------------------------

/** The order that words for a thing are said in: a big, round, striped one with a bow. */
const SAID_FIRST: readonly SortFeature[] = ["big", "small", "round", "square", "pointed", "striped", "spotted", "bow"];
const inOrder = (rule: SortRule) => [...rule].sort((a, b) => Number(a.not) - Number(b.not) || SAID_FIRST.indexOf(a.is) - SAID_FIRST.indexOf(b.is));

/** A rule the way it is said: round and striped things; big things, but not spotted. */
export function ruleWords(rule: SortRule): string {
  const parts = inOrder(rule);
  const adjectives = parts.filter((part) => !part.not && part.is !== "bow").map((part) => part.is);
  const things = `${adjectives.length > 0 ? `${adjectives.join(" and ")} ` : ""}things${parts.some((part) => part.is === "bow" && !part.not) ? " with a bow" : ""}`;
  const but = parts.find((part) => part.not);
  return but ? `${things}, but ${but.is === "bow" ? "without a bow" : `not ${but.is}`}` : things;
}

/** What a thing is like, in one feature: "is round", "has a bow", "is without a bow". */
function likeness(thing: SortThing, { is }: SortRule[number]): string {
  if (is === "bow") return thing.bow ? "has a bow" : "is without a bow";
  if (is === "big" || is === "small") return `is ${thing.size}`;
  return `is ${is === "striped" || is === "spotted" ? thing.coat : thing.shape}`;
}
/** The parts of a rule that a thing fits, told together: "is round and striped", "is big and has a bow", "is round and not striped". */
const allOf = (rule: SortRule): string =>
  inOrder(rule)
    .map(({ is, not }, i, parts) => {
      if (not) return is === "bow" ? "without a bow" : `${i > 0 && parts[i - 1].is === "bow" ? "is " : ""}not ${is}`;
      if (is === "bow") return "has a bow";
      return i === 0 ? `is ${is}` : is;
    })
    .join(" and ");

function boxMiss(event: Extract<SortEvent, { why: "box" }>, rule: SortRule): string {
  if (event.yes) return `It ${allOf(rule)}, so it goes left!`;
  const lacks = event.misses[0];
  const held = rule.find((part) => part !== lacks && !part.not && !event.misses.includes(part));
  if (held) return `${held.is === "bow" ? "It has a bow" : capitalised(held.is)}, yes! But it ${likeness(event.thing, lacks)}, so it goes right!`;
  return `That one ${likeness(event.thing, lacks)}, so it goes right!`;
}

/** A thing that went the other way than a card would have it. */
function cardMiss(event: Extract<SortEvent, { why: "card" }>, card: SortRule): string {
  if (!event.yes) return `Look! It went right, and it ${allOf(card)}!`;
  const lacks = card.find((part) => (part.is === "bow" ? event.thing.bow : [event.thing.shape, event.thing.coat, event.thing.size].includes(part.is as never)) === part.not) ?? card[0];
  return `Look! It went left, and it ${likeness(event.thing, lacks)}!`;
}

function sortAsk(event: Extract<SortEvent, { type: "ask" }>): string {
  if (event.rule === null) return event.first ? "My machine has a secret rule! Pull the lever and watch!" : "A new secret rule! Pull the lever and watch!";
  const rule = capitalised(ruleWords(event.rule));
  if (event.round === 1) return event.first ? `Never mind the colors! ${rule} left, others right!` : `${rule} go left, all the others right!`;
  return event.rule.some((part) => part.not) ? `${rule}, go left!` : event.first ? `Two rules at once! ${rule} go left!` : `${rule} go left, all the others right!`;
}

function sortWords(event: SortEvent, state: SortState): ActionWords | null {
  const { rule, cards } = state.board;
  switch (event.type) {
    case "ask":
      return say(sortAsk(event), "call");
    case "remind":
      if (event.plain) {
        // More than one card can fit all that went left. Only the right one fits nothing that went right as well.
        if (state.round === 3) return say(event.hint.kind === "card" ? "Which card fits all on the left, and none on the right?" : "Pull the lever, and see which box it goes to!", "help");
        return say(`Left is for ${ruleWords(rule)}!${rule.some((part) => part.not) ? "" : " What about this one?"}`, "help");
      }
      return say(event.hint.kind === "box" ? "Press the glowing box!" : event.hint.kind === "lever" ? "Pull the glowing lever!" : "Take the glowing card!", "help");
    case "nudge":
      if (event.why === "which") return say("Left or right? Press one of the boxes!", "oops");
      if (event.why === "watch") return say("First watch a few things! Pull the lever!", "oops");
      return say(event.why === "all" ? "All of them are through. Which card is it?" : "That card is out already. Try another!", "oops");
    case "right":
      return say(state.round === 3 ? `That is it! ${capitalised(ruleWords(rule))} go left!` : "Every one is in its box!", "good");
    case "other":
      return say(event.why === "box" ? boxMiss(event, rule) : cardMiss(event, cards[event.card]), "oops");
    case "finish":
      return say("What sorting! My machine and I thank you!", "cheer");
    case "send":
    case "in":
    case "pick":
    case "end":
    case "choose":
    case "done":
      return null;
  }
}

/** The words for something that has just happened in one of the city's games; null when nothing is said, and for another game's events. */
export function cityWords(activity: ActivityEvent, game: ActivityGame): ActionWords | null {
  if (activity.game === "hovering" && game.id === "hovering") return cupWords(activity.event);
  if (activity.game === "coding" && game.id === "coding") return ordersWords(activity.event, game.state);
  if (activity.game === "gearing" && game.id === "gearing") return gearWords(activity.event, game.state);
  if (activity.game === "wiring" && game.id === "wiring") return sparkWords(activity.event, game.state);
  if (activity.game === "beaming" && game.id === "beaming") return beamWords(activity.event, game.state);
  if (activity.game === "sifting" && game.id === "sifting") return sortWords(activity.event, game.state);
  return null;
}

type AtBench = Exclude<Extract<ActivityGame, { id: CityGameId }>, { id: "hovering" }>;
const atBench = (game: ActivityGame): game is AtBench => game.id === "coding" || game.id === "gearing" || game.id === "wiring" || game.id === "beaming" || game.id === "sifting";

/** What the help says is next in a game at one of the benches. */
function nextAt(game: AtBench) {
  switch (game.id) {
    case "coding":
      return ordersHint(game.state);
    case "gearing":
      return gearsHint(game.state);
    case "wiring":
      return sparksHint(game.state);
    case "beaming":
      return beamsHint(game.state);
    case "sifting":
      return sortHint(game.state);
  }
}

/**
 * Whether what was said in one of the city's games is still so, as the game
 * stands now; `then` is how it stood when that was said. What a child was told
 * to do holds for as long as it can be done and they would be told so in the
 * same words, and what glows is spoken of only while it does. What a button
 * answered holds until they do something else. Everything else stays.
 */
export function cityStands(activity: ActivityEvent, game: ActivityGame, line: string, then: ActivityGame | null): boolean {
  if (activity.game === "hovering" && game.id === "hovering") return activity.event.type !== "hint" || game.state.hint === activity.event.hint;
  if (activity.game !== game.id || !atBench(game)) return true;
  const { event } = activity;
  const { state } = game;
  switch (event.type) {
    case "remind": {
      if (state.phase !== "play" || !("plain" in event) || (!event.plain && !state.lit)) return false;
      return cityWords({ ...activity, event: { ...event, hint: nextAt(game) } } as ActivityEvent, game)?.line === line;
    }
    case "nudge":
      return !then || !atBench(then) || state.since === then.state.since;
    case "dark":
      return game.id === "beaming" && "mirror" in event && game.state.pick === event.mirror && inTheDark(game.state, event.mirror);
    default:
      return true;
  }
}

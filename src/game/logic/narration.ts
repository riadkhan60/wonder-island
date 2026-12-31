/**
 * What the narrator says: short lines that are read aloud and, where a child
 * might want to see them too, shown on screen. One place, so the voice and the
 * words on the cards never disagree.
 */
import { isTicketOpen } from "@/game/chapter/chapter";
import type { JobKind, TreasureKind, WorldId } from "@/game/world/types";
import { SHUTTERS } from "@/game/world/castle/layout";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { hasStarted, isWorldOpen, starsToOpen, type Progress } from "./progression";
import { TUNE_ROUNDS } from "./tunes";

const FIRST_WELCOME: Record<WorldId, string> = {
  forest: "Welcome to Rainbow Forest! Find the shining stars, and help your animal friends.",
  snow: "Welcome to Snowflake Hills! Find the shining stars, and help your new friends in the snow.",
  beach: "Welcome to Seashell Bay! Find the shining stars, and help your new friends by the sea.",
  meadow: "Welcome to Maple Meadow! Find the shining stars, and help your new friends in the leaves.",
  valley: "Welcome to Dino Valley! Find the stars and the hidden gems, and help the dinosaurs.",
  savanna: "Welcome to Sunny Savanna! Find the stars and the hidden gems, and help the animals.",
  jungle: "Welcome to Jungle Falls! Find the stars and the hidden gems, and help the jungle animals.",
  // The moon pulls half as hard: the first thing a child should know there is how high Milo jumps.
  moon: "Welcome to Stardust Moon! Here you can jump twice as high. Find the stars and the gems!",
  // Under the sea Milo swims: the first thing a child should know there is how to go up.
  reef: "Welcome to Sparkle Reef! Hold the bubble button to swim up. Find the stars and the gems!",
  // The mountain's friends play their games out on its slopes and in its sky, not on play mats.
  peaks: "Welcome to Breezy Peaks! Race, fly and climb with new friends. Find the stars and gems!",
  // The canyon is for driving: the first thing a child should know there is that the kart is theirs.
  canyon: "Welcome to Turbo Canyon! Hop in the kart and drive. Find the stars and gems, and race!",
  // The town is for building: the digger is the child's to drive, and Bea's kits are out watching.
  town: "Welcome to Builder's Town! Hop in the digger and help build. Find stars, gems and Bea's kits!",
  // The railway is for driving on: the engine waits at the station, just over the crossing.
  railway: "Welcome to Whistle Junction! Hop in the engine and blow the whistle. Find the stars and gems!",
  // The harbour is for sailing: the boat is tied up at the jetty in front of the quay, and Marnie's pufflings are out looking at the boats.
  harbour: "Welcome to Puffin Harbour! Hop in the boat and sail. Find stars, gems and Marnie's pufflings!",
  // The garden is for flying: Shimmer is the child's to ride from the first moment.
  garden: "Welcome to Dewdrop Garden! Hop on Shimmer the dragonfly and fly. Find stars and gems!",
  // The city is for gliding: the hover racer waits in its bay by the hangar, a few steps from the start.
  city: "Welcome to Cogwheel City! Hop in the hover racer and glide. Find stars, gems and Kora's joeys!",
  // The castle is for riding, and for reading: Domino waits by the stables, not far from where Milo lands.
  castle: "Welcome to Storybook Castle! Ride Domino the pony, and jump the hedges. Find stars and gems!",
  // The fair is for rolling: the big see-through ball beside the way is the child's from the first moment.
  funfair: "Welcome to Lantern Fair! Hop in your ball and roll. Find the stars, the gems and the batlings!",
  // The airfield is for flying: the yellow plane on the apron is the child's, and is called by her name from the start.
  airfield: "Welcome to Skylark Airfield! Buttercup is your plane. Hop in and fly! Find the stars and gems!",
};

/**
 * Said when Milo arrives in a world: what to do the first time, a short hello
 * after that. The hello tells of the newest thing a child has not tried yet:
 * the world's job while it is not done anywhere, then its gems while none of
 * them is found. That is how a child who finished a world before its gems
 * were hidden or its jobs were added hears there is something new to do.
 */
export function welcomeLine(world: WorldId, progress: Progress, touch = true): string {
  // Whoever plays with keys has no button with bubbles on it.
  if (!hasStarted(progress, world)) return touch ? FIRST_WELCOME[world] : FIRST_WELCOME[world].replace("the bubble button", "Space");
  const def = getWorld(world);
  const page = progress[world];
  const hello = `Welcome back to ${def.name}!`;
  if (page.jobs.length === 0) return `${hello} ${JOB_WORDS[def.job.kind].waiting(capitalised(numberWord(def.job.spots.length)))}`;
  if (def.hunt === undefined || page.treasures.length > 0) return hello;
  return `${hello} ${capitalised(numberWord(def.hunt.items.length))} ${TREASURE_WORDS[def.hunt.kind].many} are hidden here. Can you find them?`;
}

// Up to twenty: the three big worlds have that many stars.
const NUMBER_WORDS = [
  ...["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"],
  ...["eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"],
];

/** A number the way it is read aloud; past twenty it stays a figure. */
export function numberWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

export function capitalised(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * A cheer for the first star of a world, the half-way star and the last one.
 * The stars in between have only their number said, by the way.
 */
export function starLine(count: number, total: number): string | null {
  if (count === total) return `All ${numberWord(total)} stars! You are a super star!`;
  if (count === 1) return `You found a star! Can you find all ${numberWord(total)}?`;
  if (count * 2 === total) return `${capitalised(numberWord(count))} stars! ${capitalised(numberWord(total - count))} more to go!`;
  return null;
}

/** Every other star says its number, if nobody is talking. */
export function starCount(count: number): string {
  return `${capitalised(numberWord(count))}!`;
}

/** What a card's words end with where it brings stickers that it is not called after; null where it brings none. */
export function stickersLine(titles: readonly string[]): string | null {
  if (titles.length === 0) return null;
  if (titles.length > 2) return `And ${numberWord(titles.length)} new stickers!`;
  const names = titles.map((title) => title.replace(/[.!?]+$/, "")).join(" and ");
  return titles.length === 1 ? `And a new sticker: ${names}!` : `And two new stickers: ${names}!`;
}

/** What a hidden treasure is called: one of them, several, and the child who found them all. */
const TREASURE_WORDS: Record<TreasureKind, { one: string; many: string; finder: string }> = {
  gem: { one: "a hidden gem", many: "gems", finder: "a gem hunter" },
};

/** The same three cheers for a world's hidden treasures: the first, the half-way one and the last. */
export function treasureLine(kind: TreasureKind, count: number, total: number): string | null {
  const words = TREASURE_WORDS[kind];
  if (count === total) return `All ${numberWord(total)} ${words.many}! You are ${words.finder}!`;
  if (count === 1) return `You found ${words.one}! Can you find all ${numberWord(total)}?`;
  if (count * 2 === total) return `${capitalised(numberWord(count))} ${words.many}! ${capitalised(numberWord(total - count))} more to go!`;
  return null;
}

/** How each helping job is talked about. A count is always written out as a word, as it is read aloud. */
const JOB_WORDS: Record<
  JobKind,
  {
    /** What the welcome back says while the job is not done anywhere. */
    waiting: (count: string) => string;
    /** Said when Milo comes up to a place where the job is waiting. */
    ask: string;
    /** The words on the button. */
    action: string;
    first: (total: string) => string;
    half: (count: string) => string;
    last: (total: string) => string;
  }
> = {
  water: {
    waiting: (n) => `${n} flower beds are thirsty. Can you water them?`,
    ask: "These flowers are thirsty. Can you water them?",
    action: "Water the flowers",
    first: (n) => `The flowers are blooming! Can you water all ${n} beds?`,
    half: (n) => `${n} flower beds watered! ${n} more to go!`,
    last: (n) => `All ${n} flower beds are blooming! Thank you for helping!`,
  },
  light: {
    waiting: (n) => `${n} ice lanterns have gone dark. Can you light them?`,
    ask: "This lantern has gone dark. Can you light it?",
    action: "Light the lantern",
    first: (n) => `The lantern is glowing! Can you light all ${n}?`,
    half: (n) => `${n} lanterns lit! ${n} more to go!`,
    last: (n) => `All ${n} lanterns are glowing! Thank you for helping!`,
  },
  build: {
    waiting: (n) => `${n} piles of sand are waiting. Can you build sandcastles?`,
    ask: "Here is a bucket of sand. Can you build a sandcastle?",
    action: "Build a sandcastle",
    first: (n) => `What a lovely sandcastle! Can you build all ${n}?`,
    half: (n) => `${n} sandcastles built! ${n} more to go!`,
    last: (n) => `All ${n} sandcastles are built! Thank you for helping!`,
  },
  plant: {
    waiting: (n) => `${n} pumpkin seeds are waiting. Can you plant them?`,
    ask: "Here is a pumpkin seed. Can you plant it?",
    action: "Plant the seed",
    first: (n) => `A pumpkin is growing! Can you plant all ${n} seeds?`,
    half: (n) => `${n} seeds planted! ${n} more to go!`,
    last: (n) => `All ${n} pumpkins are growing! Thank you for helping!`,
  },
  dig: {
    waiting: (n) => `${n} fossils are buried here. Can you dig them up?`,
    ask: "Something is buried here. Can you dig it up?",
    action: "Dig it up",
    first: (n) => `You found a fossil! Can you dig up all ${n}?`,
    half: (n) => `${n} fossils found! ${n} more to go!`,
    last: (n) => `All ${n} fossils found! You are a real fossil hunter!`,
  },
  fill: {
    waiting: (n) => `${n} drinking pools are dry. Can you fill them?`,
    ask: "This drinking pool is dry. Can you fill it?",
    action: "Fill the pool",
    first: (n) => `A bird came for a drink! Can you fill all ${n} pools?`,
    half: (n) => `${n} pools filled! ${n} more to go!`,
    last: (n) => `All ${n} pools are full! The animals say thank you!`,
  },
  hang: {
    waiting: (n) => `${n} birdhouses have fallen down. Can you hang them up?`,
    ask: "This birdhouse fell down. Can you hang it up?",
    action: "Hang it up",
    first: (n) => `A bird flew home! Can you hang up all ${n} birdhouses?`,
    half: (n) => `${n} birdhouses hung up! ${n} more to go!`,
    last: (n) => `All ${n} birdhouses are up! The birds say thank you!`,
  },
  launch: {
    waiting: (n) => `${n} toy rockets are waiting. Can you launch them?`,
    ask: "This toy rocket is ready. Can you launch it?",
    action: "Launch the rocket",
    first: (n) => `Whoosh, up it goes! Can you launch all ${n} rockets?`,
    half: (n) => `${n} rockets launched! ${n} more to go!`,
    last: (n) => `All ${n} rockets are up among the stars! Well done!`,
  },
  wake: {
    waiting: (n) => `${n} clams are fast asleep. Can you wake them?`,
    ask: "This clam is fast asleep. Can you wake it up?",
    action: "Wake the clam",
    first: (n) => `Look, a shiny pearl! Can you wake all ${n} clams?`,
    half: (n) => `${n} clams awake! ${n} more to go!`,
    last: (n) => `All ${n} clams are awake! See their pearls shine!`,
  },
  fly: {
    waiting: (n) => `${n} kites are lying in the grass. Can you fly them?`,
    ask: "This kite is lying in the grass. Can you fly it?",
    action: "Fly the kite",
    first: (n) => `Up it goes, high in the breeze! Can you fly all ${n} kites?`,
    half: (n) => `${n} kites flying! ${n} more to go!`,
    last: (n) => `All ${n} kites are flying! What a colorful sky!`,
  },
  raise: {
    waiting: (n) => `${n} race flags have slid down. Can you raise them?`,
    ask: "This flag has slid down its pole. Can you raise it?",
    action: "Raise the flag",
    first: (n) => `Up it goes, flapping in the wind! Can you raise all ${n} flags?`,
    half: (n) => `${n} flags raised! ${n} more to go!`,
    last: (n) => `All ${n} flags are flying! The canyon is ready to race!`,
  },
  paint: {
    waiting: (n) => `${n} new doors are still bare wood. Can you paint them?`,
    ask: "This new door is still bare wood. Can you paint it?",
    action: "Paint the door",
    first: (n) => `What a bright new door! Can you paint all ${n}?`,
    half: (n) => `${n} doors painted! ${n} more to go!`,
    last: (n) => `All ${n} doors are painted! The houses look lovely!`,
  },
  polish: {
    waiting: (n) => `${n} brass bells have gone dull. Can you polish them?`,
    ask: "This brass bell has gone dull. Can you polish it?",
    action: "Polish the bell",
    first: (n) => `What a shiny bell! Can you polish all ${n}?`,
    half: (n) => `${n} bells polished! ${n} more to go!`,
    last: (n) => `All ${n} bells are shining! Hear them ring along the line!`,
  },
  mend: {
    waiting: (n) => `${n} fishing nets have holes in them. Can you mend them?`,
    ask: "This fishing net has a hole in it. Can you mend it?",
    action: "Mend the net",
    first: (n) => `Good as new! Can you mend all ${n} nets?`,
    half: (n) => `${n} nets mended! ${n} more to go!`,
    last: (n) => `All ${n} nets are mended! The harbor says thank you!`,
  },
  prop: {
    waiting: (n) => `${n} seedlings are drooping. Can you prop them up?`,
    ask: "This seedling is drooping. Can you give it a twig to lean on?",
    action: "Prop it up",
    first: (n) => `Up it stands, with a flower on top! Can you prop up all ${n}?`,
    half: (n) => `${n} seedlings standing tall! ${n} more to go!`,
    last: (n) => `All ${n} seedlings are standing tall! What a pretty garden!`,
  },
  wind: {
    waiting: (n) => `${n} clockwork robots have run down. Can you wind them up?`,
    ask: "This clockwork robot has run down. Can you wind it up?",
    action: "Wind it up",
    first: (n) => `Tick, tock, it waves hello! Can you wind up all ${n} robots?`,
    half: (n) => `${n} robots wound up! ${n} more to go!`,
    last: (n) => `All ${n} robots are up and about! The city says thank you!`,
  },
  open: {
    waiting: (n) => `${n} windows are still asleep. Can you open them?`,
    ask: "This window is still asleep. Can you open its shutters?",
    action: "Open the shutters",
    first: (n) => `Good morning, window! Can you open all ${n}?`,
    half: (n) => `${n} windows open! ${n} more to go!`,
    last: (n) => `All ${n} windows are open! What a sunny castle!`,
  },
  pump: {
    waiting: (n) => `${n} soft animals are lying flat. Can you pump them up?`,
    ask: "This soft animal is lying flat. Can you pump it up?",
    action: "Pump it up",
    first: (n) => `Up it comes, and now you can bounce on it! Can you pump up all ${n}?`,
    half: (n) => `${n} animals pumped up! ${n} more to go!`,
    last: (n) => `All ${n} soft animals are up! Have a bounce on every one!`,
  },
  spin: {
    waiting: (n) => `${n} big pinwheels are standing still. Can you spin them?`,
    ask: "This pinwheel is standing still. Can you make it spin?",
    action: "Spin the pinwheel",
    first: (n) => `Round and round it goes! Can you spin all ${n}?`,
    half: (n) => `${n} pinwheels spinning! ${n} more to go!`,
    last: (n) => `All ${n} pinwheels are spinning! The wind loves it!`,
  },
};

/** The same three cheers for a world's helping job: the first place, the half-way one and the last one. */
export function jobLine(kind: JobKind, count: number, total: number): string | null {
  const words = JOB_WORDS[kind];
  if (count === total) return words.last(numberWord(total));
  if (count === 1) return words.first(numberWord(total));
  if (count * 2 === total) return words.half(capitalised(numberWord(count)));
  return null;
}

/** Read as a window's shutters open at the castle: the word on each, and the word the two make. Null for every other job. */
export function joinedLine(spotId: string): string | null {
  const word = SHUTTERS.find((spot) => spot.id === spotId)?.word;
  return word ? `${capitalised(word.left)}, ${word.right}. ${capitalised(word.left + word.right)}!` : null;
}

/** Said when Milo comes up to a place where the job is waiting: what is wrong, and what he can do. */
export function jobAsk(kind: JobKind): string {
  return JOB_WORDS[kind].ask;
}

/** So many places are still waiting for the job. */
export function jobsWaiting(kind: JobKind, left: number): string {
  return left === 1 ? "One more place needs your help." : JOB_WORDS[kind].waiting(capitalised(numberWord(left)));
}

/** What the button does there, in a few words. */
export function jobAction(kind: JobKind): string {
  return JOB_WORDS[kind].action;
}

/**
 * The name of the jump button. Under the sea, where holding it paddles Milo
 * upwards, it is Swim up; everywhere else, and in the grown-ups' notes, which
 * speak of every world at once, it is Jump.
 */
export function jumpAction(world?: WorldId): string {
  return world !== undefined && getWorld(world).swim ? "Swim up" : "Jump";
}

/** How to use the jump button on a touch screen, in a few words: held under the sea, tapped on land. */
export function jumpHint(world?: WorldId): string {
  return world !== undefined && getWorld(world).swim ? "Hold to swim up" : "Tap to jump";
}

/** Said as Milo comes up to the music box: copy its tune, or, once all are copied, play one more. */
export function musicAsk(allCopied: boolean): string {
  return allCopied ? "The music box! Shall we play another tune?" : "A music box! Can you copy its tune?";
}

/** The words on the button by the music box: to start a tune, or to hear the one being copied again. */
export function musicAction(copying: boolean): string {
  return copying ? "Hear it again" : "Play the music box";
}

/** Said as the music box starts a tune, or plays it again. */
export function tuneStartLine(round: number, again: boolean): string {
  if (again) return "Listen again!";
  if (round >= TUNE_ROUNDS) return "A tune just for fun. Listen!";
  return round === 0 ? "Listen!" : "A longer tune. Listen!";
}

/** Said once the music box has played its tune: hop on the stones, or on the drums, logs, crystals or shells where those sing instead. */
export function tuneTurnLine(world: WorldId): string {
  return `Your turn! Hop on the ${getWorld(world).chimeWord}.`;
}

/** Said after a wrong stone, before the box plays the same tune again. */
export const TUNE_OOPS = "Oops! Listen again.";

/** Said when a whole tune is copied. The third is cheered by its sticker instead. */
export function tuneCopiedLine(round: number): string | null {
  if (round >= TUNE_ROUNDS) return "What a lovely tune!";
  return round === TUNE_ROUNDS - 1 ? null : "You played it!";
}

/** Said when a duckling, a chick, a little turtle, a hoglet, a baby dinosaur, a calf, a pup or a baby seahorse starts to follow Milo. */
export function littleOneLine(name: string): string {
  return `You found ${name}! ${name} will follow you now.`;
}

/** Why the balloon cannot fly to a world yet, and what will change that. */
export function lockedLine(world: WorldId, starsMissing: number): string {
  return `${lockedNote(starsMissing)} to fly to ${getWorld(world).name}.`;
}

/** The same in few words, for the ticket of a closed world: the ticket itself names the world. */
export function lockedNote(starsMissing: number): string {
  return `Find ${starsMissing} more ${starsMissing === 1 ? "star" : "stars"}`;
}

/** Said once by the balloon, as Milo comes near, when it can fly somewhere new. */
export function readyLine(world: WorldId): string {
  return `The balloon is ready! Let's fly to ${getWorld(world).name}!`;
}

/** The question on the balloon's card. */
export const BALLOON_QUESTION = "Where shall we fly?";

/** What the last chapter still wants, for its ticket: the ticket itself names it. */
export const GLIDERS_FIRST = "Bring Suki's gliders home";

/** Said at a tap on the closed places of the last chapter and of Friendship Field. */
export const RESCUE_LOCKED = `${GLIDERS_FIRST}, and the Big Rescue opens!`;
export const FIELD_LOCKED = "Take the big photograph with everybody, and Friendship Field opens!";

/**
 * Read aloud when the balloon's card opens: the question as soon as there is
 * somewhere to fly, and what the next closed place still needs.
 */
export function balloonLine(progress: Progress, everythingOpen: boolean): string {
  const open = ALL_WORLDS.filter((world) => isWorldOpen(progress, world.id, everythingOpen));
  const closed = ALL_WORLDS.find((world) => !open.includes(world));
  if (!closed) return isTicketOpen(progress, everythingOpen) ? BALLOON_QUESTION : `${BALLOON_QUESTION} ${RESCUE_LOCKED}`;
  const missing = lockedLine(closed.id, starsToOpen(progress, closed.id));
  // With only the first world open the balloon has nowhere to go yet.
  return open.length > 1 ? `${BALLOON_QUESTION} ${missing}` : missing;
}

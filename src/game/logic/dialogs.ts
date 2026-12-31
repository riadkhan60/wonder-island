/**
 * What the animal friends say. Lines are short and simple so they work both
 * as speech bubbles and read aloud to children who cannot read yet.
 */
import { sukisScript } from "@/game/chapter/words";
import type { LittleOneSpec, NpcId, Point2, WorldId } from "@/game/world/types";
import { getWorld, worldOfNpc } from "@/game/world/worlds";
import { minigameOfHost } from "./minigames";
import { isUnderWay } from "./nextThing";
import { allFound, isChapterComplete, isPuzzleComplete, puzzleRounds, type Progress, type PuzzleId } from "./progression";

export type DialogAction =
  /** The speaker's mission begins. */
  | { type: "start-rescue" }
  /** The little ones are home: the speaker's mission is done. */
  | { type: "complete-rescue" }
  | { type: "start-puzzle"; puzzle: PuzzleId }
  /** In the last chapter: off he flies over the wide sea, to the party, or to Friendship Field. */
  | { type: "fly"; to: "sea" | "party" | "field" }
  /** At the party: everybody together for the big photograph. */
  | { type: "photograph" };

export interface DialogScript {
  speaker: NpcId;
  lines: string[];
  /** On the last line the friend and the picture look to a place that it tells of. */
  looks?: Point2;
  /** What happens when the child finishes listening. */
  action?: DialogAction;
  /** Label of the big button on the last line. */
  actionLabel?: string;
}

/** Where each little one likes to be, as a gentle spoken hint. */
const HIDING_HINTS: Record<string, string> = {
  pip: "Pip loves the flowers in the meadow, close to your balloon.",
  pop: "Pop likes the big red mushroom in the woods, over the rainbow bridge.",
  puddle: "Puddle loves the quiet beach, past Olive the Owl.",
  flip: "Flip likes to hide behind the tall blue blocks of ice.",
  flap: "Flap plays among the trees, on the far side of the frozen lake.",
  flop: "Flop likes the snowman with a red bucket, behind the little hill.",
  bubble: "Bubble loves the big sandcastles, by the blue beach umbrella.",
  pebble: "Pebble likes the little boat on the sand, past the lighthouse.",
  ripple: "Ripple likes the shade of the yellow beach umbrella.",
  prickle: "Prickle loves the cart of pumpkins, over the bridge.",
  tickle: "Tickle likes the big stacks of hay, near your pumpkin house.",
  pickle: "Pickle likes to peek out from the apple trees, past the giant pumpkins.",
  zig: "Zig likes the tall stone steps, near the giant spotted eggs.",
  zag: "Zag loves the singing stones, near Rory the Rex.",
  zip: "Zip likes to splash by the lake, past the giant spotted eggs.",
  zap: "Zap hides in the giant ferns, past Annie.",
  zoom: "Zoom runs by the sea, between your egg house and Rory.",
  peanut: "Peanut climbed right up to the top of Table Rock, the big flat hill.",
  biscuit: "Biscuit loves the little singing drums, near the big baobab tree.",
  tumble: "Tumble likes to splash at the watering hole, near Hugo.",
  popcorn: "Popcorn hides in the tall grass, on the way to Gigi.",
  button: "Button naps by the sea, just behind your grass hut.",
  splish: "Splish climbed right up to the top of the waterfall, near Toby.",
  splash: "Splash loves the singing logs, near the big kapok tree.",
  drip: "Drip likes to paddle in the pool under the waterfall.",
  drop: "Drop hides under the giant leaves, just behind Fern.",
  sploosh: "Sploosh naps on the beach, just behind your hut.",
  nibble: "Nibble hopped into the Big Crater, to play with Cosmo.",
  squeak: "Squeak loves the singing crystals, not far from your rocket.",
  whisker: "Whisker paddles in the Star Pool, on the side with the trampoline.",
  crumb: "Crumb hides among the giant crystals, past Nova.",
  cheddar: "Cheddar naps by the sea of stars, just behind your rocket.",
  fizz: "Fizz plays right by the front of the sunken ship.",
  curly: "Curly loves the singing shells, not far from your submarine.",
  wiggle: "Wiggle loves the giant clam and its shiny pearl.",
  twirl: "Twirl hides among the giant anemones, past Della.",
  swish: "Swish hides in the tall green kelp forest.",
  ginger: "Ginger plays by the trees, on the far side of the mountain lake.",
  nutmeg: "Nutmeg plays in the grass, between Gus the Goat and the sea.",
  toffee: "Toffee naps in the grass, behind the big hay bales.",
  cocoa: "Cocoa watches the sleds, just past the end of the sled run.",
  fudge: "Fudge went up to the top of the mountain. Take the zigzag trail, or the cable car!",
  dash: "Dash loves to paddle at the oasis pool, by the palm trees.",
  scoot: "Scoot hides behind the house with the brown roof, across the race track.",
  rally: "Rally plays behind the house with the pink roof.",
  bolt: "Bolt hides behind the house with the red roof.",
  whizz: "Whizz loves the big bouncy tire, near Arlo and his skittles.",
  birch: "Birch plays in the grass, between the digger shed and Sprout.",
  willow: "Willow plays in the grass, past the big sand pile.",
  rowan: "Rowan plays across the stream, past the singing pipes.",
  alder: "Alder watches Hazel's new road from behind the fence.",
  acorn: "Acorn plays in the grass, near Mabel and her weighbridge.",
  dapple: "Dapple loves the quiet seaside, far past the train yard.",
  thistle: "Thistle hides in the grass, between the singing sleepers and the viaduct.",
  heather: "Heather plays in the grass, past the heather hill.",
  conker: "Conker went far away, to the trees behind the number line.",
  bracken: "Bracken naps by the sea, past the singing sleepers.",
  sprat: "Sprat plays in the grass, between the harbor office and the boatyard.",
  minnow: "Minnow plays by the sea, far past the singing glass floats.",
  shrimp: "Shrimp plays by the trees, near Sylvie's chart room.",
  winkle: "Winkle plays in the grass, between Lottie's shop and the fish market.",
  cockle: "Cockle plays in the grass, close to the drawbridge.",
  fleck: "Fleck plays in the grass, not far from your teapot.",
  freckle: "Freckle is by the sea, close to the mossy hill.",
  smudge: "Smudge plays in the grass, between the fallen apple and the stream.",
  pippin: "Pippin went all the way around to the far side of the pond.",
  polka: "Polka plays in the grass, past Bert the Beetle.",
  widget: "Widget plays in the Glass Garden, by a big plant in a pot.",
  gadget: "Gadget is watching the racers, beside Jett's hangar.",
  gizmo: "Gizmo is by the race road, past the big gear in the park.",
  sprocket: "Sprocket is by Ada's workshop, next to the race road.",
  rivet: "Rivet is hiding behind the Tower of Mirrors.",
  toasty: "Toasty is inside the castle, near Walter the Wolf.",
  dimple: "Dimple is inside the castle, between Pandora and the pumpkins.",
  wisp: "Wisp plays outside the walls, between the moat and the stables.",
  cinder: "Cinder is inside the hedge maze.",
  waffle: "Waffle plays under the apple trees, at the foot of Orchard Hill.",
  dusky: "Dusky watches the balls roll, right by the lantern arch.",
  velvet: "Velvet plays in the grass, next to the big slide.",
  echo: "Echo plays by the sea, far past Tulip's hoops.",
  inky: "Inky plays by the sea, far past the big grassy dish.",
  tinsel: "Tinsel plays in the grass, right beside the coaster.",
  puff: "Puff sails between the windmill and the hedge that goes round and round.",
  gust: "Gust plays in the wind, between Suki and the striped tents.",
  breeze: "Breeze plays in the grass, between the blue hangar and the windmill.",
  flit: "Flit plays by the sea, past the fields of flowers.",
  drift: "Drift plays under the white birch trees, near the big cargo plane.",
};

const NONE_BEGUN: ReadonlySet<PuzzleId> = new Set();

const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five"] as const;

/** The lines only one friend would say. Everything else about a mission or a game is the same for all. */
interface MissionLines {
  ask: string[];
  askLabel: string;
  stillOut: string;
  reunion: string[];
  /** What is said from then on; Suki has something new to ask, which depends on how far the last chapter has come. */
  thanks: string[] | ((progress: Progress) => DialogScript);
}

interface PuzzleLines {
  invite: string[];
  again: string[];
}

const MISSIONS: Partial<Record<NpcId, MissionLines>> = {
  dottie: {
    ask: [
      "Quack! Hello, Milo!",
      "My three little ducklings wandered off into the forest.",
      "Can you find Pip, Pop and Puddle and bring them home?",
    ],
    askLabel: "I will help!",
    stillOut: "My three ducklings are still out there.",
    reunion: ["Quack, quack! My babies! You found them all!", "Thank you, Milo. You are a true friend!"],
    thanks: ["Thank you for bringing my ducklings home, Milo!", "Come and splash with us any time."],
  },
  penny: {
    ask: [
      "Hello, Milo! Brr, what a snowy day!",
      "My three chicks are playing hide-and-seek, and supper is ready.",
      "Can you find Flip, Flap and Flop for me?",
    ],
    askLabel: "I will find them!",
    stillOut: "My three chicks are still hiding.",
    reunion: ["There you are, my little ones! Supper is ready!", "Thank you, Milo. You are a super seeker!"],
    thanks: ["Thank you for finding my chicks, Milo!", "Come and slide on the ice with us any time."],
  },
  tilly: {
    ask: [
      "Hello, Milo! What a lovely sunny day!",
      "My three little turtles went exploring on the sand.",
      "Can you find Bubble, Pebble and Ripple and bring them back?",
    ],
    askLabel: "I will bring them!",
    stillOut: "My three little turtles are still exploring.",
    reunion: ["There you are, my little ones! Into the water we go!", "Thank you, Milo. You are a true beach hero!"],
    thanks: ["Thank you for bringing my little turtles back, Milo!", "Come and paddle in the lagoon any time."],
  },
  hattie: {
    ask: [
      "Snuffle, snuffle! Hello, Milo!",
      "My three little hoglets rolled off to play in the leaves.",
      "Can you find Prickle, Tickle and Pickle and bring them home?",
    ],
    askLabel: "I will look!",
    stillOut: "My three hoglets are still out playing.",
    reunion: ["There you are, my prickly little ones! Time for a nap!", "Thank you, Milo. You are a true helper!"],
    thanks: ["Thank you for bringing my hoglets home, Milo!", "Come and jump in the leaves with us any time."],
  },
  tessa: {
    ask: [
      "Honk, honk! Hello, Milo! Welcome to Dino Valley!",
      "My five little ones ran off to play, all over the valley.",
      "Can you find Zig, Zag, Zip, Zap and Zoom and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five little ones are still out playing.",
    reunion: ["Honk, honk! All five! Back into the nest you go!", "Thank you, Milo. You are a true dino friend!"],
    thanks: ["Thank you for bringing my little ones home, Milo!", "Come and play in our valley any time."],
  },
  ellie: {
    ask: [
      "Toot, toot! Hello, Milo! Welcome to Sunny Savanna!",
      "My five calves wandered off to explore, all over the savanna.",
      "Can you find Peanut, Biscuit, Tumble, Popcorn and Button and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five calves are still out exploring.",
    reunion: ["Toot, toot! All five! Into the mud pool you go!", "Thank you, Milo. You are a true savanna friend!"],
    thanks: ["Thank you for bringing my calves home, Milo!", "Come and splash in the mud pool any time."],
  },
  lulu: {
    ask: [
      "Squeak, squeak! Hello, Milo! Welcome to Jungle Falls!",
      "My five pups went off to play, all over the jungle.",
      "Can you find Splish, Splash, Drip, Drop and Sploosh and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five pups are still out playing.",
    reunion: ["Squeak, squeak! All five! Into the warm pool you go!", "Thank you, Milo. You are a true jungle friend!"],
    thanks: ["Thank you for bringing my pups home, Milo!", "Come and soak in the warm pool any time."],
  },
  mimi: {
    ask: [
      "Pitter, patter! Hello, Milo! Welcome to Stardust Moon!",
      "My five baby mice hopped away, just before our cheese picnic.",
      "Can you find Nibble, Squeak, Whisker, Crumb and Cheddar and bring them back?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five baby mice are still out hopping.",
    reunion: ["Pitter, patter! All five! Sit down, the cheese is ready!", "Thank you, Milo. You are a true moon friend!"],
    thanks: ["Thank you for bringing my baby mice back, Milo!", "Come and share our cheese picnic any time."],
  },
  simon: {
    ask: [
      "Blub, blub! Hello, Milo! Welcome to Sparkle Reef!",
      "I am a seahorse dad. My five babies drifted off, just before nap time.",
      "Can you find Fizz, Curly, Wiggle, Twirl and Swish and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five babies are still out on the reef.",
    reunion: ["Blub, blub! All five! Into your cradles, little ones!", "Thank you, Milo. You are a true reef friend!"],
    thanks: ["Thank you for bringing my babies home, Milo!", "Come and rock in the nursery any time."],
  },
  ruby: {
    ask: [
      "Huff, huff! Hello, Milo! Welcome to Breezy Peaks!",
      "My five cubs went off to play, all over the mountain.",
      "Can you find Ginger, Nutmeg, Toffee, Cocoa and Fudge and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five cubs are still out playing.",
    reunion: ["Huff, huff! All five! Into the bamboo for a cuddle!", "Thank you, Milo. You are a true mountain friend!"],
    thanks: ["Thank you for bringing my cubs home, Milo!", "Come and munch bamboo with us any time."],
  },
  juno: {
    ask: [
      "Yap, yap! Hello, Milo! Welcome to Turbo Canyon!",
      "My five kits ran off to watch the karts, all round the island.",
      "Can you find Dash, Scoot, Rally, Bolt and Whizz and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five kits are still out watching the karts.",
    reunion: ["Yap, yap! All five! Into the den, my little racers!", "Thank you, Milo. You are a true canyon friend!"],
    thanks: ["Thank you for bringing my kits home, Milo!", "Come and nap in our cool den any time."],
  },
  bea: {
    ask: [
      "Slap, slap! Hello, Milo! Welcome to Builder's Town!",
      "My five kits wandered off to watch the builders, all over town.",
      "Can you find Birch, Willow, Rowan, Alder and Acorn and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five kits are still out watching the builders.",
    reunion: ["Slap, slap! All five! Into the lodge, my little builders!", "Thank you, Milo. You are a true town friend!"],
    thanks: ["Thank you for bringing my kits home, Milo!", "Come and splash in our pond any time."],
  },
  daphne: {
    ask: [
      "Tippy-tap! Hello, Milo! Welcome to Whistle Junction!",
      "My five fawns wandered off to watch the trains, all along the line.",
      "Can you find Dapple, Thistle, Heather, Conker and Bracken and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five fawns are still out watching the trains.",
    reunion: ["Tippy-tap! All five! Into the ferns, my little ones!", "Thank you, Milo. You are a true railway friend!"],
    thanks: ["Thank you for bringing my fawns home, Milo!", "Come and rest in our ferns any time."],
  },
  marnie: {
    ask: [
      "Arr, arr! Hello, Milo! Welcome to Puffin Harbour!",
      "My five pufflings toddled off to look at the boats, all round the bay.",
      "Can you find Sprat, Minnow, Shrimp, Winkle and Cockle and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five pufflings are still out looking at the boats.",
    reunion: ["Arr, arr! All five! Into the burrow, my little sailors!", "Thank you, Milo. You are a true harbor friend!"],
    thanks: ["Thank you for bringing my pufflings home, Milo!", "Come and share a fish biscuit with us any time."],
  },
  lacey: {
    ask: [
      "Flitter, flutter! Hello, Milo! Welcome to Dewdrop Garden!",
      "My five buglets wandered off among the tall stems.",
      "Can you find Fleck, Freckle, Smudge, Pippin and Polka and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five buglets are still out among the stems.",
    reunion: ["Flitter, flutter! All five! Into the fluffy nest, my little dots!", "Thank you, Milo. You are a true garden friend!"],
    thanks: ["Thank you for bringing my buglets home, Milo!", "Come and rest in our leaf house any time."],
  },
  kora: {
    ask: [
      "Cuddle, cuddle! Hello, Milo! Welcome to Cogwheel City!",
      "My five joeys have wandered off among the inventions.",
      "Can you find Widget, Gadget, Gizmo, Sprocket and Rivet and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five joeys are still out among the inventions.",
    reunion: ["Cuddle, cuddle! All five! Into the Copper Pot, my little cogs!", "Thank you, Milo. You are a true city friend!"],
    thanks: ["Thank you for bringing my joeys home, Milo!", "Come and rest in our Copper Pot any time."],
  },
  esme: {
    ask: [
      "Bibble, bubble! Hello, Milo! Welcome to Storybook Castle!",
      "My five dragonets flew off after my bubbles, all over the castle.",
      "Can you find Toasty, Dimple, Wisp, Cinder and Waffle and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five dragonets are still out, chasing my bubbles.",
    reunion: ["Bibble, bubble! All five! Into the warm nest, my little sparks!", "Thank you, Milo. You are a true castle friend!"],
    thanks: ["Thank you for bringing my dragonets home, Milo!", "Hop into my big bubble any time, and float over the castle!"],
  },
  vera: {
    ask: [
      "Swoop, swoop! Hello, Milo! Welcome to Lantern Fair!",
      "My five batlings flew off to look at all the lights.",
      "Can you find Dusky, Velvet, Echo, Inky and Tinsel and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five batlings are still out at the fair.",
    reunion: ["Swoop, swoop! All five! Up on the rail you go, my little ones!", "Thank you, Milo. You are a true friend of the fair!"],
    thanks: ["Thank you for bringing my batlings home, Milo!", "Come and see us at the Hanging House any time."],
  },
  suki: {
    ask: [
      "Whee-chirrup! Hello, Milo! Welcome to Skylark Airfield!",
      "My five little gliders spread their arms, and off they went on the wind.",
      "Can you find Puff, Gust, Breeze, Flit and Drift and bring them home?",
    ],
    askLabel: "I will find them!",
    stillOut: "My five gliders are still out, riding on the wind.",
    reunion: ["Whee-chirrup! All five! Up into the nest you go, my little ones!", "Thank you, Milo. You are a true friend of the wind!"],
    thanks: sukisScript,
  },
};

const PUZZLES: Partial<Record<NpcId, PuzzleLines>> = {
  olive: {
    invite: [
      "Hoo-hoo! Hello, Milo!",
      "Oh dear, my rainbow berries are all mixed up.",
      "Can you put each berry in the basket with the same color?",
    ],
    again: ["Hoo-hoo! You are a color wizard, Milo!", "Do you want to sort the berries again?"],
  },
  bruno: {
    invite: [
      "Hello, little friend!",
      "I have a shape puzzle, but my paws are too big.",
      "Can you fit each shape into the hole that looks the same?",
    ],
    again: ["You are a shape master, Milo!", "Do you want to do my puzzle again?"],
  },
  finn: {
    invite: [
      "Yip, yip! Hello, Milo!",
      "I picked winter berries, but I lost count.",
      "Can you count each plate and put it on the same number?",
    ],
    again: ["Yip! You are a counting star, Milo!", "Do you want to count my berries again?"],
  },
  wally: {
    invite: [
      "Ho ho! Hello, little bunny!",
      "I caught small fish, medium fish and big fish.",
      "Can you put each fish in the bucket that is the same size?",
    ],
    again: ["Ho ho! You are a super sorter, Milo!", "Do you want to sort my fish again?"],
  },
  coral: {
    invite: [
      "Click, clack! Hello, Milo!",
      "I lay my shells in rows, but every row is missing one.",
      "Can you look at each row and add the shell that comes next?",
    ],
    again: ["Click, clack! You are a pattern pro, Milo!", "Do you want to finish my rows again?"],
  },
  mango: {
    invite: [
      "Ooh-ooh! Hello, Milo!",
      "I put my coconuts on leaves, in two little piles.",
      "Can you count both piles and put each leaf on its number?",
    ],
    again: ["Ooh-ooh! You are an adding ace, Milo!", "Do you want to add my coconuts again?"],
  },
  sadie: {
    invite: [
      "Chitter, chatter! Hello, Milo!",
      "I found so many things, and every one starts with a letter.",
      "Can you put each thing on the card with its first letter?",
    ],
    again: ["Chitter, chatter! You are a letter whiz, Milo!", "Do you want to match my letters again?"],
  },
  rosie: {
    invite: [
      "Churr, churr! Hello, Milo!",
      "My pumpkins count along in rows, but one is missing from every row.",
      "Can you count along each row and add the missing pumpkin?",
    ],
    again: ["Churr, churr! You are a number detective, Milo!", "Do you want to find my missing pumpkins again?"],
  },
  stella: {
    invite: [
      "Swish, swish! Hello, Milo!",
      "The babies have hatched, and every eggshell is in two halves.",
      "Can you find the top half that matches each bottom half?",
    ],
    again: ["Swish, swish! You are an egg expert, Milo!", "Do you want to match my eggshells again?"],
  },
  rory: {
    invite: [
      "Rawr! Hello, Milo! I only roar to say hello.",
      "The sun is making shadows of all my dinosaur friends.",
      "Can you put each dinosaur on the shadow with the same shape?",
    ],
    again: ["Rawr! You are a shadow spotter, Milo!", "Do you want to match my shadows again?"],
  },
  benny: {
    invite: [
      "Munch, munch! Hello down there, Milo!",
      "I nibbled some leaves off my branches. Yum!",
      "Can you count the leaves that are left and find their number?",
    ],
    again: ["Munch, munch! You are a take-away ace, Milo!", "Do you want to count my leaves again?"],
  },
  annie: {
    invite: [
      "Thump, thump! Hello, Milo!",
      "I love to paint. Two paints together make a new color!",
      "Can you put each pair of paints on the pot they make?",
    ],
    again: ["Thump, thump! You are a color mixer, Milo!", "Do you want to mix my colors again?"],
  },
  gigi: {
    invite: [
      "Hum, hum! Hello, Milo! Look up here!",
      "My giraffe friends want trees to nibble, just as tall as they are.",
      "Can you put each giraffe by the tree that is just as tall?",
    ],
    again: ["Hum, hum! You are a height hero, Milo!", "Do you want to match my giraffes again?"],
  },
  hugo: {
    invite: [
      "Splish, splosh! Hello, Milo!",
      "I put melons on trays for my friends. A full tray holds five.",
      "Can you count the empty holes and find the plate that fills them?",
    ],
    again: ["Splish, splosh! You are a five finder, Milo!", "Do you want to fill my melon trays again?"],
  },
  zara: {
    invite: [
      "Clip, clop! Hello, Milo!",
      "My friends walked through the mud and left their footprints.",
      "Can you look at the tracks and find the animal that made them?",
    ],
    again: ["Clip, clop! You are a track detective, Milo!", "Do you want to match the tracks again?"],
  },
  mika: {
    invite: [
      "Peep, peep! Hello, Milo!",
      "I love shapes! A ball is a sphere, and a present is a cube.",
      "Can you put each block by the thing that has the same shape?",
    ],
    again: ["Peep, peep! You are a shape hunter, Milo!", "Do you want to hunt for shapes again?"],
  },
  cleo: {
    invite: [
      "Blink, blink! Hello, Milo!",
      "I can turn light or dark. Light and dark are opposites!",
      "Can you put each picture on the card that shows its opposite?",
    ],
    again: ["Blink, blink! You are an opposite ace, Milo!", "Do you want to pair my opposites again?"],
  },
  toby: {
    invite: [
      "Squawk! Hello, Milo! I fly all over the island.",
      "Some days are sunny, some are rainy, some are snowy or windy.",
      "Can you put each thing by the weather it is for?",
    ],
    again: ["Squawk! You are a weather watcher, Milo!", "Do you want to get ready for the weather again?"],
  },
  fern: {
    invite: [
      "Ribbit! Hello, Milo!",
      "Things grow and change. I was a tiny tadpole once, and now I am a frog!",
      "Can you add the picture that is missing from each row?",
    ],
    again: ["Ribbit! You are a growing guide, Milo!", "Do you want to finish my rows again?"],
  },
  sasha: {
    invite: [
      "Yaaawn! Hello, Milo!",
      "I nap so much that I never know what time it is.",
      "Can you put each number by the clock whose short hand points to it?",
    ],
    again: ["Yaaawn! You are a time teller, Milo!", "Do you want to read my clocks again?"],
  },
  luna: {
    invite: [
      "Purr, purr! Hello, Milo!",
      "From your island, the moon looks different each night. It grows, then it shrinks!",
      "Can you add the moon that is missing from each row?",
    ],
    again: ["Purr, purr! You are a moon watcher, Milo!", "Do you want to finish my rows of moons again?"],
  },
  cosmo: {
    invite: [
      "Woof, woof! Hello, Milo!",
      "Left, right, up or down? My moon buggies do not know which way to drive!",
      "Can you give each buggy the arrow that points to its flag?",
    ],
    again: ["Woof, woof! You are a way finder, Milo!", "Do you want to point the way for my buggies again?"],
  },
  nova: {
    invite: [
      "Moo, moo! Hello, Milo!",
      "I jump so high that I can count the stars! First ten, and then some more.",
      "Can you count on from ten, and put each card on its number?",
    ],
    again: ["Moo, moo! You are a twenty counter, Milo!", "Do you want to count my stars again?"],
  },
  dusty: {
    invite: [
      "Baa, baa! Hello, Milo!",
      "Every big letter has a small letter that goes with it. Big A and small a!",
      "Can you put each small letter on its big letter?",
    ],
    again: ["Baa, baa! You are a letter matcher, Milo!", "Do you want to match my letters again?"],
  },
  otis: {
    invite: [
      "Chirp, chirp! Hello, Milo!",
      "I float on my back all day! Some things float like me, and some things sink.",
      "Does it stay up on the water, or sink to the sand? Put each thing there!",
    ],
    again: ["Chirp, chirp! You are a float finder, Milo!", "Do you want to try my float test again?"],
  },
  opal: {
    invite: [
      "Bloop, bloop! Hello, Milo!",
      "I have eight arms, so I count in twos: two, four, six, eight!",
      "Can you count the pearls in twos, and put each tray on its number?",
    ],
    again: ["Bloop, bloop! You are a pair counter, Milo!", "Do you want to count my pearls again?"],
  },
  della: {
    invite: [
      "Wheee! Hello, Milo!",
      "My fish friends love to race! Who is first? Who is second? Who is third?",
      "Count from the flag, and give the orange fish the rosette for its place!",
    ],
    again: ["Wheee! You are a race judge, Milo!", "Do you want to judge my fish races again?"],
  },
  polly: {
    invite: [
      "Puff, puff! Hello, Milo!",
      "Which has more, the starfish or the shells? Two little lines mean just as many!",
      "Can you count both heaps and put each tray by its sign?",
    ],
    again: ["Puff, puff! You are a more spotter, Milo!", "Do you want to compare my trays again?"],
  },
  yuki: {
    invite: [
      "Chuff, chuff! Hello, Milo! Let's race the marmots down the mountain on our sleds!",
      "The run splits in two, here and there. Before each split I will call left or right.",
      "Steer the way I call, and your sled will get a big whoosh!",
    ],
    again: ["Chuff, chuff! You are a super sledder, Milo!", "Do you want to race down the mountain again?"],
  },
  skye: {
    invite: [
      "Kree, kree! Hello, Milo! Hop on my back, and we will fly round the mountain!",
      "I will tell you where to go. High or low? Over a cloud, or under it?",
      "Steer me up or down, and I will fly that way. I will wait for you!",
    ],
    again: ["Kree, kree! You are a sky flyer, Milo!", "Do you want to fly round the mountain again?"],
  },
  gus: {
    invite: [
      "Maa, maa! Hello, Milo! Let's climb my big rock together!",
      "Every hold on the rock has a letter on it.",
      "Climb in ABC order: A, B, C, all the way to the top!",
    ],
    again: ["Maa, maa! You are an ABC climber, Milo!", "Do you want to climb my rock again?"],
  },
  lola: {
    invite: [
      "Hmm, hmm! Hello, Milo! My lambs are out on the meadow, and it is bedtime.",
      "Lambs walk away from you. Walk behind a lamb, and it will walk ahead, into its pen.",
      "Can you help them all in? We will count them as they go!",
    ],
    again: ["Hmm, hmm! You are a lamb helper, Milo!", "Do you want to help my lambs in again?"],
  },
  // The canyon's games are driven, and the pedals are new: each friend says
  // what to drive to, and Zola, whom a child meets first, names the pedals.
  zola: {
    invite: [
      "Vroom, vroom! Hello, Milo! Your friends from every world are racing in the Canyon Cup!",
      "Press Go to drive, and Brake to slow down for the bends. Steer left and right!",
      "Drive over every stripe on the road and count your laps. Come in the first three!",
    ],
    again: ["Vroom, vroom! You are a cup racer, Milo!", "Do you want to race the Canyon Cup again?"],
  },
  ozzie: {
    invite: [
      "Boom, boom! Hello, Milo! I love sums, and I love to run!",
      "I will show you a sum. Three gates stand across the road, each with a number.",
      "Work out the answer, and drive your kart through the gate that has it!",
    ],
    again: ["Boom, boom! You are a sum driver, Milo!", "Do you want to drive my sum gates again?"],
  },
  roxy: {
    invite: [
      "Boing, boing! Hello, Milo! Come and jump your kart off my ramp!",
      "The start lines have numbers. From a line further back, your kart flies further!",
      "I will call a landing pad. Pick your line, press Go, and land right on it!",
    ],
    again: ["Boing, boing! You are a long jumper, Milo!", "Do you want to jump off my ramp again?"],
  },
  humphrey: {
    invite: [
      "Harrumph! Hello, Milo! I am the postman, and I have parcels to send.",
      "Eight houses stand round my post office: north, east, south, west and in between.",
      "I will say which house. Look at the compass, and drive the parcel to its mailbox!",
    ],
    again: ["Harrumph! That was a special delivery, Milo!", "Do you want to post my parcels again?"],
  },
  daisy: {
    invite: [
      "Hee-haw! Hello, Milo! Welcome to my parking lot!",
      "Every bay has a number on its sign. I will ask you a number puzzle.",
      "Find the bay with the answer. Drive in slowly, and stop inside the lines!",
    ],
    again: ["Hee-haw! You are a neat parker, Milo!", "Do you want to park in my bays again?"],
  },
  arlo: {
    invite: [
      "Roly-poly! Hello, Milo! Do you want to play skittles with your kart?",
      "Drive down the lane and bump the skittles over. You get two tries!",
      "Then tell me: how many fell, and how many are left? Tap the number!",
    ],
    again: ["Roly-poly! You are a skittle striker, Milo!", "Do you want to bowl at my skittles again?"],
  },
  digby: {
    invite: [
      "Dig, dig! Hello, Milo! Hop in my digger, and help me fill the trucks with sand!",
      "Press Go to drive to the sand pile, and Scoop to fill the bucket.",
      "Then drive to the truck and press Scoop again to tip it in. Count every scoop!",
    ],
    again: ["Dig, dig! You are a digger driver, Milo!", "Do you want to fill my trucks again?"],
  },
  nell: {
    invite: [
      "Gulp, gulp! Hello, Milo! I work the big crane. Will you build with me?",
      "Swing the hook along. Lower it to pick up a block, or to put one down.",
      "Look at the picture, and build it block by block, from the bottom up!",
    ],
    again: ["Gulp, gulp! You are a crane captain, Milo!", "Do you want to build with my crane again?"],
  },
  hazel: {
    invite: [
      "Rat-a-tat! Hello, Milo! I am building a new road, but three ditches cross it.",
      "Drive the digger up the road. At each ditch, I will measure how wide it is.",
      "Then tap the plank that fits right across, and drive over your bridge!",
    ],
    again: ["Rat-a-tat! You are a bridge builder, Milo!", "Do you want to bridge my ditches again?"],
  },
  mabel: {
    invite: [
      "Oink, oink! Hello, Milo! Come and help me with my big balance scale!",
      "My load goes on one side, and the truck on the other. The heavier side goes down.",
      "Add a brick or take one off, until the scale is level. Just the same!",
    ],
    again: ["Oink, oink! Just the same, every load! Well done, Milo!", "Do you want to balance my scale again?"],
  },
  sprout: {
    invite: [
      "Whirr, whirr! Hello, Milo! Let's roll barrels down my ramp into the cart!",
      "Press Higher or Lower to set the ramp. The higher it is, the further it rolls!",
      "When you think it is just right, press Let go and watch it roll!",
    ],
    again: ["Whirr, whirr! You are a barrel roller, Milo!", "Do you want to roll my barrels again?"],
  },
  wilf: {
    invite: [
      "Sniff, sniff! Hello, Milo! The fountain needs water from my tap.",
      "Tap a pipe to turn it. The water runs as far as the pipes join up.",
      "Can you bring the water to the fountain, all the way across?",
    ],
    again: ["Sniff, sniff! You are a pipe fitter, Milo!", "Do you want to join my pipes again?"],
  },
  freddie: {
    invite: [
      "Dook, dook! Hello, Milo! My cousins Tansy and Teasel want to race you round the loop!",
      "Press Go to set off, and Brake before the bends. An engine is heavy, and rolls on!",
      "When you see a whistle board, press Whistle. Out comes a big burst of steam!",
    ],
    again: ["Dook, dook! You are an engine driver, Milo!", "Do you want to race round the loop again?"],
  },
  maggie: {
    invite: [
      "Chack, chack! Hello, Milo! So many friends want to ride on the train!",
      "A blue coach has ten seats. A little yellow truck has one.",
      "Add coaches and trucks until everyone has a seat. Then blow the whistle!",
    ],
    again: ["Chack, chack! You are a train builder, Milo!", "Do you want to seat my friends again?"],
  },
  clyde: {
    invite: [
      "Neigh, neigh! Hello, Milo! My track is a number line, from 0 to 100.",
      "I will call a number. Press Go to drive there, and Brake to stop.",
      "If you roll past, hold Brake and the engine will back up!",
    ],
    again: ["Neigh, neigh! You are a super stopper, Milo!", "Do you want to stop at my numbers again?"],
  },
  pippa: {
    invite: [
      "Rustle, rustle! Hello, Milo! My trucks like to go in pairs.",
      "One truck is waiting. Find the truck that makes ten with it!",
      "Move along with the arrows, and press Send it to roll it out!",
    ],
    again: ["Rustle, rustle! You are a truck matcher, Milo!", "Do you want to match my trucks again?"],
  },
  gilbert: {
    invite: [
      "Cock-a-doodle-doo! Hello, Milo! My station clock has stopped!",
      "I will tell you when the next train comes. Turn the hands to that time.",
      "Then ring the bell, and in comes the train!",
    ],
    again: ["Cock-a-doodle-doo! You are a clock setter, Milo!", "Do you want to set my clock again?"],
  },
  angus: {
    invite: [
      "Maroo, maroo! Hello, Milo! I send parcels to the seven little halts.",
      "The track splits and splits again. Lay an arrow for each turn: left, straight on or right.",
      "Then send the train. It does just what your plan says!",
    ],
    again: ["Maroo, maroo! You are a route planner, Milo!", "Do you want to plan my routes again?"],
  },
  gulliver: {
    invite: [
      "Ahoy, ahoy! Hello, Milo! Will you sail in my regatta?",
      "Press Go to sail, and turn the wheel. Boats turn slowly, so start early!",
      "Sail close by each buoy, in the order of the numbers. The arrow shows the way!",
    ],
    again: ["Ahoy, ahoy! You are a regatta sailor, Milo!", "Do you want to sail round my buoys again?"],
  },
  sylvie: {
    invite: [
      "Kraak, kraak! Hello, Milo! This is my chart of the whole bay.",
      "Letters go along the bottom, and numbers go up the side. North is at the top!",
      "I will tell you a square. Can you sail there, let go, and stop?",
    ],
    again: ["Kraak, kraak! You are a chart captain, Milo!", "Do you want to find my squares again?"],
  },
  lottie: {
    invite: [
      "Snip, snap! Hello, Milo! Come and help me in the harbor shop!",
      "Every coin has a number on it. Tap the coins to put them on the counter.",
      "When they make the price, press Pay. You can always take one back!",
    ],
    again: ["Snip, snap! You are a super shopkeeper, Milo!", "Do you want to count my coins again?"],
  },
  winnie: {
    invite: [
      "Mmmm, mmmm! Hello, Milo! These boats are waiting for their crates.",
      "Tap a boat to put a crate in it. Every boat should get just the same!",
      "When it is fair, press All fair. Then tell me how many each boat got!",
    ],
    again: ["Mmmm, mmmm! You are a fair sharer, Milo!", "Do you want to share my crates again?"],
  },
  hector: {
    invite: [
      "Arf, arf! Hello, Milo! I need to know how long each boat is.",
      "Lay crates along the wharf, from one end of the boat to the other.",
      "When the row is just as long, tell me! Then we will find a berth that fits.",
    ],
    again: ["Arf, arf! You are a master measurer, Milo!", "Do you want to measure my boats again?"],
  },
  flora: {
    invite: [
      "Tra-la-la! Hello, Milo! So many things are coming ashore today!",
      "For each one, tap its picture to make a mark. The fifth mark goes across!",
      "Then the marks turn into a chart, and I will ask you about it.",
    ],
    again: ["Tra-la-la! You are a tally champion, Milo!", "Do you want to count my catch again?"],
  },
  darcy: {
    invite: [
      "Whirry, whirry! Hello, Milo! My sister Shimmer would love to fly with you!",
      "Go forward, turn left and right, and go up and down. Let go, and she hovers.",
      "Fly laps of my pond, through the rings of reed. Glint and Twizzle fly beside you!",
    ],
    again: ["Whirry, whirry! You are a pond flyer, Milo!", "Do you want to fly my laps again?"],
  },
  anton: {
    invite: [
      "Tip, tap, tip, tap! Hello, Milo! I like my seeds in neat, straight rows.",
      "Every row has just as many as the next. So we can count in steps!",
      "I will say how many rows, and how many in each. Can you plant them?",
    ],
    again: ["Tip, tap, tip, tap! You are a row planter, Milo!", "Do you want to plant my rows again?"],
  },
  ember: {
    invite: [
      "Glimmer, glow! Hello, Milo! Look at the dew on my two leaves.",
      "One leaf is like the other in a mirror. So the drops are doubled!",
      "Can you make the leaves just the same, and count both?",
    ],
    again: ["Glimmer, glow! You are a double dazzler, Milo!", "Do you want to double my dew again?"],
  },
  bert: {
    invite: [
      "Trundle, trundle! Hello, Milo! I am making paper butterflies.",
      "One wing is painted. The other must match, like a picture in a mirror.",
      "Pick a square and dip the brush. When the wings match, away it flies!",
    ],
    again: ["Trundle, trundle! You are a mirror painter, Milo!", "Do you want to paint my wings again?"],
  },
  barnaby: {
    invite: [
      "Bumble, bumble! Hello, Milo! I bake petal cakes, and everyone gets a fair share.",
      "Fair means just the same. Slide the cutter to the right place, and cut!",
      "Shall we cut some halves and quarters?",
    ],
    again: ["Bumble, bumble! You are a cake cutter, Milo!", "Do you want to share my cakes again?"],
  },
  griff: {
    invite: [
      "Chirp-a-chirp! Hello, Milo! Come and drum with me on my leaf drum!",
      "Some places have a beat, and some have a rest. A rest is a quiet place.",
      "Listen first. Then tap the beats back as the light goes by!",
    ],
    again: ["Chirp-a-chirp! You are a beat keeper, Milo!", "Do you want to drum with me again?"],
  },
  jett: {
    invite: [
      "Mrrow, mrrow! Hello, Milo! My racers float just above the road!",
      "They slide wide in a bend, so turn in early. Let go, and they glide on.",
      "Race us all round the city, and hop right over the canal!",
    ],
    again: ["Mrrow, mrrow! You are a canal hopper, Milo!", "Do you want to race round my city again?"],
  },
  ada: {
    invite: [
      "Caw, caw! Hello, Milo! My robots do just what the cards say!",
      "Lay the cards in a row, the way Tock is to go. Then press Go and watch!",
      "Is a row not right yet? Then it is a prototype. Change a card, and try again!",
    ],
    again: ["Caw, caw! You are a robot guide, Milo!", "Do you want to give my robots orders again?"],
  },
  gordon: {
    invite: [
      "Hoom, hoom! Hello, Milo! I look after the gears of the city.",
      "Gears that touch turn one another. We put them in while they all stand still.",
      "Fill the pegs, and then turn the handle. Shall we build a gear train?",
    ],
    again: ["Hoom, hoom! You are a gear master, Milo!", "Do you want to build my gear trains again?"],
  },
  greta: {
    invite: [
      "Geck-oh, geck-oh! Hello, Milo! My lamps run on a small toy battery.",
      "A spark needs a way to the lamp, and a way back again.",
      "Can you show it the way? Then press my big switch!",
    ],
    again: ["Geck-oh, geck-oh! You are a lamp lighter, Milo!", "Do you want to light my lamps again?"],
  },
  iris: {
    invite: [
      "Wah-oo, wah-oo! Hello, Milo! My flowers open when warm light shines on them.",
      "Light goes straight on, and a mirror sends it off another way.",
      "Turn the mirrors, and bounce my lantern's light round the corners!",
    ],
    again: ["Wah-oo, wah-oo! You are a beam bouncer, Milo!", "Do you want to wake my flowers again?"],
  },
  pascal: {
    invite: [
      "Paddle, paddle! Hello, Milo! I have a bill and fur, so I am hard to sort!",
      "But my machine sorts everything by a rule. The picture on the box shows it.",
      "Things that fit the rule go left, and the others go right. Shall we sort?",
    ],
    again: ["Paddle, paddle! You are a rule finder, Milo!", "Do you want to sort at my machine again?"],
  },
  leo: {
    invite: [
      "Rumble, rumble! Hello, Milo! Will you ride round the castle with us all?",
      "Hold Go, and Domino walks, trots, canters and gallops. Ease off for the bends!",
      "Press Jump just before a hedge, a log or a brook. Over you go!",
    ],
    again: ["Rumble, rumble! You are a pony star, Milo!", "Do you want to ride round the castle again?"],
  },
  tabitha: {
    invite: [
      "Rowr, rowr! Hello, Milo! I have royal orders for you and Domino!",
      "Read each one, and do what it says. Jump a fence, or stop at a place.",
      "Is a word tricky? Tap the speaker, and I will read it to you!",
    ],
    again: ["Rowr, rowr! You are a royal reader, Milo!", "Do you want to ride out with my orders again?"],
  },
  cordelia: {
    invite: [
      "Hoop, hoop! Hello, Milo! Will you spell your way across the moat?",
      "Look at the picture, and say the word. Then hop on its letters, one by one.",
      "If a stone dips, that is fine! Just try another one.",
    ],
    again: ["Hoop, hoop! You are a stone speller, Milo!", "Do you want to spell across my moat again?"],
  },
  percy: {
    invite: [
      "Ahem, ahem! Hello, Milo! I am a poet, and my words must rhyme!",
      "Words that rhyme sound the same at the end, like cat and hat.",
      "Find me the banners that rhyme. Then I will make up a verse for you!",
    ],
    again: ["Ahem, ahem! You are a rhyme maker, Milo!", "Do you want to hang up my rhymes again?"],
  },
  walter: {
    invite: [
      "Ah-woo! Hello, Milo! I am weaving a story, but its pictures are all mixed up.",
      "Tap a picture to read about it. What comes first, and what comes next?",
      "Hang them in order, and the tapestry will tell us the whole story!",
    ],
    again: ["Ah-woo! You are a story weaver, Milo!", "Do you want to weave my stories again?"],
  },
  pandora: {
    invite: [
      "Shh, shh! Hello, Milo! My books like to stand in the order of the alphabet.",
      "Look at the first letter of each one. A comes first, and Z comes last.",
      "If two books start the same, look at the second letter. Shall we tidy up?",
    ],
    again: ["Shh, shh! You are a book keeper, Milo!", "Do you want to tidy my shelf again?"],
  },
  paco: {
    invite: [
      "Rumble, tumble! Hello, Milo! I can curl up and roll, but you get a ball to run in!",
      "Everybody at the fair has one. Come and race us round the marble run!",
      "Downhill the ball gets quick all by itself. Let it roll, and steer!",
    ],
    again: ["Rumble, tumble! You are a marble roller, Milo!", "Do you want to roll with us again?"],
  },
  posy: {
    invite: [
      "Swing-a-ling! Hello, Milo! I am building a coaster, and I need a hand.",
      "The car gets a little lower with every hill it goes over.",
      "Can you put the hills in the right order? Then we ride it!",
    ],
    again: ["Swing-a-ling! You are a coaster builder, Milo!", "Do you want to build with me again?"],
  },
  kiri: {
    invite: [
      "Kee-wee! Hello, Milo! My golf balls glow, so we can play as long as we like.",
      "Point the arrow, count the rings to the hole, and push just that hard.",
      "Then come the wall and the windmill. They send the ball round a corner!",
    ],
    again: ["Kee-wee! You are a lantern golfer, Milo!", "Do you want to play my green again?"],
  },
  tulip: {
    invite: [
      "Wuffle, wuffle! Hello, Milo! Every peg here has a number on it.",
      "A hoop over a peg counts for that many. Two hoops count twice!",
      "I say a number, and you toss hoops until they make just that many!",
    ],
    again: ["Wuffle, wuffle! You are a hoop tosser, Milo!", "Do you want to toss my hoops again?"],
  },
  wallace: {
    invite: [
      "Wom, wom! Hello, Milo! This lever turns the big wheel.",
      "Everybody wants to come down to the platform, one after the other.",
      "A quarter turn, a half turn, or right round? You tell me how far!",
    ],
    again: ["Wom, wom! You are a wheel turner, Milo!", "Do you want to turn my wheel again?"],
  },
  nina: {
    invite: [
      "Trill-a-lill! Hello, Milo! I sing here tonight, but my stage has a hole in its floor.",
      "Turn the tiles and fit them in, side by side, with no gaps.",
      "Then we count the squares, to see how big it is!",
    ],
    again: ["Trill-a-lill! You are a stage tiler, Milo!", "Do you want to tile my stage again?"],
  },
  amelia: {
    invite: [
      "A-honk, a-honk! Hello, Milo! We all fly in the Ring Race, and Buttercup is for you!",
      "Fly through the rings, round and round. Every ring gives you a push!",
      "Going down makes you quick, and going up takes a little longer. Ready to fly?",
    ],
    again: ["A-honk, a-honk! You are a ring racer, Milo!", "Do you want to race round the rings again?"],
  },
  marco: {
    invite: [
      "Ara, ara! Hello, Milo! I draw pictures in the sky, with colored smoke!",
      "Every little cloud has a number. Count on in jumps, and fly from one to the next!",
      "What will it be? You see it when you have counted to the end!",
    ],
    again: ["Ara, ara! You are a sky drawer, Milo!", "Do you want to draw in the sky again?"],
  },
  stefan: {
    invite: [
      "Clatter, clatter! Hello, Milo! I bring parcels to the whole wide world!",
      "Our World Garden is like a map. All seven continents are in it!",
      "Fly to the one I name, and let go. A little parachute does the rest!",
    ],
    again: ["Clatter, clatter! You are a parcel pilot, Milo!", "Do you want to fly round the world again?"],
  },
  quinn: {
    invite: [
      "Skippity-hop! Hello, Milo! I took these photos from high up in the air!",
      "From up there everything looks new. All you see of a tent is its roof!",
      "Can you find what is on my photo, and take the very same picture?",
    ],
    again: ["Skippity-hop! You are a photo flyer, Milo!", "Do you want to look for my photos again?"],
  },
  yasmin: {
    invite: [
      "Hrumm, hrumm! Hello, Milo! From this tower I call the planes down to land.",
      "Each one flies as high as its number. 800 is a lot higher than 300!",
      "Which one is the lowest, which is the highest, and which is in between?",
    ],
    again: ["Hrumm, hrumm! You are a tower captain, Milo!", "Do you want to call my planes down again?"],
  },
  rufus: {
    invite: [
      "Snort, snort! Hello, Milo! My big plane has to stand level before she can fly.",
      "I load crates at one end, and you load them at the other.",
      "A crate far out counts for more than one close in. Will you help me?",
    ],
    again: ["Snort, snort! You are a level loader, Milo!", "Do you want to load my plane again?"],
  },
};

/** The place that a friend tells of just now, on the last line of a talk that has one. */
export const placeToldOf = (dialog: { script: DialogScript; index: number } | null): Point2 | null =>
  dialog?.script.looks && dialog.index === dialog.script.lines.length - 1 ? dialog.script.looks : null;

/** Where a little one hides, as its grown-up tells it. */
export const hidingHint = (little: string): string => HIDING_HINTS[little];

/** The little one that is to be looked for next: the first who is still hiding. */
export const nextHiding = (world: WorldId, found: readonly string[]): LittleOneSpec | null => getWorld(world).mission.littleOnes.find(({ id }) => !found.includes(id)) ?? null;

function missionDialog(speaker: NpcId, lines: MissionLines, world: WorldId, progress: Progress): DialogScript {
  const page = progress[world];
  if (page.mission === "complete") return typeof lines.thanks === "function" ? lines.thanks(progress) : { speaker, lines: lines.thanks };
  if (allFound(progress, world)) {
    return { speaker, lines: lines.reunion, action: { type: "complete-rescue" }, actionLabel: "Hooray!" };
  }
  if (page.mission === "active") {
    const littleOnes = getWorld(world).mission.littleOnes;
    const found = page.found.length;
    const stillOut = nextHiding(world, page.found);
    const count =
      found === 0
        ? lines.stillOut
        : `You found ${NUMBER_WORDS[found]}! Only ${NUMBER_WORDS[littleOnes.length - found]} more to find.`;
    return { speaker, lines: [count, stillOut ? HIDING_HINTS[stillOut.id] : "Keep looking, Milo!"], looks: stillOut ?? undefined };
  }
  // One of them to begin with: a small child cannot look for all of them at once.
  const first = nextHiding(world, [])!;
  return { speaker, lines: [...lines.ask, HIDING_HINTS[first.id]], looks: first, action: { type: "start-rescue" }, actionLabel: lines.askLabel };
}

/** The short words for a game that a child knows already: no introduction twice. */
function goOnLine(rounds: number, begun: boolean): string {
  return begun && rounds > 0 ? `On to round ${NUMBER_WORDS[rounds + 1]}!` : "Welcome back! Shall we go on?";
}

/** What a friend says right now, given how far the player has come, and which games were begun in this visit. */
export function npcDialog(npc: NpcId, progress: Progress, begun: ReadonlySet<PuzzleId> = NONE_BEGUN): DialogScript {
  const mission = MISSIONS[npc];
  if (mission) return missionDialog(npc, mission, worldOfNpc(npc).id, progress);

  const puzzle = minigameOfHost(npc)!;
  const lines = PUZZLES[npc]!;
  const done = isPuzzleComplete(progress, puzzle);
  return {
    speaker: npc,
    lines: done ? lines.again : isUnderWay(progress, puzzle, begun.has(puzzle)) ? [goOnLine(puzzleRounds(progress, puzzle), begun.has(puzzle))] : lines.invite,
    action: { type: "start-puzzle", puzzle },
    actionLabel: done ? "Play again!" : "Let's play!",
  };
}

/**
 * How a friend feels right now, shown as a little sign above their head:
 * "asking" when they have something new for Milo, "waiting" while he is busy
 * helping them, and "happy" once their task is done.
 */
export type NpcMood = "asking" | "waiting" | "happy";

export function npcMood(npc: NpcId, progress: Progress): NpcMood {
  const puzzle = minigameOfHost(npc);
  if (puzzle) return isPuzzleComplete(progress, puzzle) ? "happy" : "asking";

  const world = worldOfNpc(npc).id;
  const { mission } = progress[world];
  // Suki needs him once more, until the last chapter is over, and then invites him to Friendship Field.
  if (mission === "complete") return world === "airfield" && !(isChapterComplete(progress) && progress.chapter.field.followed) ? "asking" : "happy";
  if (mission === "active" && !allFound(progress, world)) return "waiting";
  return "asking";
}

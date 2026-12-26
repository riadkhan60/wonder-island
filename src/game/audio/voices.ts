/**
 * Who sounds like what. Every friend greets Milo with a sound of their own
 * kind, and every little one peeps at a pitch of its kind's. At the last
 * chapter's party everybody has a voice: also those whom he has only raced or
 * ridden, each a little different from the others.
 */
import { EXTRAS, passenger, passengersOf } from "@/game/chapter/cast";
import type { LittleKind, Species } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import type { SfxId } from "./audio";
import type { Sound } from "./townSounds";

/** What each kind of animal says hello with. */
export const GREETINGS: Record<Species, SfxId> = {
  owl: "hoot",
  duck: "quack",
  bear: "bear",
  penguin: "honk",
  fox: "yip",
  walrus: "grunt",
  turtle: "hum",
  crab: "click",
  monkey: "ook",
  hedgehog: "snuffle",
  squirrel: "chitter",
  raccoon: "churr",
  triceratops: "toot",
  stegosaurus: "coo",
  trex: "rawr",
  brontosaurus: "low",
  ankylosaurus: "knock",
  elephant: "trumpet",
  giraffe: "munch",
  hippo: "blub",
  zebra: "whinny",
  meerkat: "chirp",
  capybara: "squeak",
  chameleon: "blink",
  toucan: "squawk",
  frog: "ribbit",
  sloth: "yawn",
  mouse: "patter",
  cat: "purr",
  dog: "woof",
  cow: "moo",
  sheep: "baa",
  seahorse: "neigh",
  otter: "eep",
  octopus: "bloop",
  dolphin: "whistle",
  pufferfish: "puff",
  redpanda: "twitter",
  snowleopard: "chuff",
  eagle: "kee",
  goat: "maa",
  llama: "hmm",
  fennec: "chatter",
  cheetah: "cheep",
  ostrich: "boom",
  kangaroo: "cluck",
  camel: "grumble",
  donkey: "heehaw",
  armadillo: "snort",
  beaver: "tailslap",
  badger: "huff",
  pelican: "beakclap",
  woodpecker: "rattat",
  pig: "oink",
  hamster: "nibble",
  mole: "sniff",
  deer: "bleat",
  ferret: "dook",
  magpie: "rattle",
  horse: "nicker",
  porcupine: "mumble",
  rooster: "crow",
  moose: "bellow",
  puffin: "arrr",
  albatross: "ahoy",
  heron: "craw",
  lobster: "snip",
  manatee: "hoom",
  seal: "ork",
  flamingo: "gabble",
  ladybird: "tickle",
  dragonfly: "whir",
  ant: "tictac",
  firefly: "twinkle",
  beetle: "brrm",
  bee: "bumble",
  grasshopper: "zither",
  koala: "burr",
  lynx: "mrrow",
  crow: "caw",
  gorilla: "hoho",
  gecko: "gekko",
  lemur: "lilt",
  platypus: "wuffle",
  dragon: "burble",
  lion: "aroom",
  tiger: "prrow",
  swan: "whoop",
  peacock: "peeow",
  wolf: "awoo",
  panda: "mip",
  bat: "flit",
  pangolin: "skitter",
  possum: "tutut",
  kiwi: "keewee",
  tapir: "wheeoo",
  wombat: "chortle",
  nightingale: "warble",
  sugarglider: "chirrup",
  goose: "ahonk",
  macaw: "ara",
  stork: "clatter",
  quokka: "skippity",
  yak: "hrumm",
  rhino: "snorfle",
};

/**
 * Every little one peeps, each at its own pitch: a baby mouse, the smallest of
 * them, highest, then a baby seahorse, a chick, a fennec kit, a red panda cub, a hoglet, a
 * beaver kit a little above a duckling, a capybara pup just below, a baby
 * dinosaur a little lower, then a baby turtle, and an elephant calf, the
 * biggest baby of all, lowest.
 */
export const PEEPS: Record<LittleKind, number> = {
  duckling: 1,
  chick: 1.22,
  hatchling: 0.86,
  hoglet: 1.1,
  trike: 0.93,
  calf: 0.78,
  pup: 0.97,
  mouseling: 1.34,
  seafoal: 1.28,
  cub: 1.16,
  kit: 1.19,
  beaverkit: 1.04,
  fawn: 0.9,
  puffling: 0.95,
  // Smaller than any of them, and squeakier: a baby ladybird.
  buglet: 1.42,
  // Small, and a little shy: a joey, between a hoglet and a cub.
  joey: 1.13,
  // Deep, for one so small: she will be a dragon one day.
  dragonet: 0.82,
  // And the highest voice of them all, though not the smallest: a baby bat.
  batling: 1.52,
  // Next to it a baby sugar glider, small and light enough to sail from tree to tree.
  glider: 1.47,
};

/** A lamb's baa: the sheep's own, higher. */
export const LAMB = 1.3;

/** How much higher or lower each of several of one kind sounds than the first of them. */
const ONES_OWN = [1, 1.09, 0.92, 1.16, 0.86, 1.05, 0.96, 1.2] as const;
const ownVoices = (sound: SfxId, ids: readonly string[], rate = 1): [string, Sound][] => ids.map((id, i) => [id, rate * ONES_OWN[i] === 1 ? [sound] : [sound, { rate: rate * ONES_OWN[i] }]]);
const guestsOf = (world: "peaks" | "garden" | "railway" | "castle") => passengersOf(world).flatMap(({ id, kind }) => (kind === "guest" ? [id] : []));

/** Those who are nobody's little one, and have never been talked with. */
const GUESTS: ReadonlyMap<string, Sound> = new Map([
  // As the marmots are heard on the sled run, and Domino when he gets on her back.
  ...ownVoices("chirp", guestsOf("peaks")),
  ...ownVoices("whicker", guestsOf("castle")),
  // The dragonflies of the pond, and Freddie's two apprentices, are of a friend's kind.
  ...ownVoices(GREETINGS.dragonfly, guestsOf("garden")),
  ...ownVoices(GREETINGS.ferret, guestsOf("railway")),
  // The canyon's three racers: a hare who is always nibbling something, a meerkat and an old tortoise.
  ["skip", [GREETINGS.hamster, { rate: 0.85 }]],
  ["pepper", [GREETINGS.meerkat, { rate: 1.12 }]],
  ["monty", [GREETINGS.turtle, { rate: 0.82 }]],
  ...ownVoices("baa", EXTRAS.map(({ id }) => id), LAMB),
]);

/** What somebody at the party sounds like, as loud as when Milo talks to them. */
export function voiceOf(id: string): Sound {
  const { kind, species, world } = passenger(id);
  if (kind === "little") return ["peep", { rate: PEEPS[getWorld(world).mission.kind] }];
  return kind === "friend" ? [GREETINGS[species!]] : GUESTS.get(id)!;
}

/** What somebody in the storybook says hello with. Milo hops, and is heard as whenever he does. */
export const storyVoice = (who: string): Sound => (who === "milo" ? ["jump"] : voiceOf(who));

/**
 * How much room everybody takes up, for whoever has to find a place for all
 * two hundred of them: on the clouds, at the party and in the photograph.
 * They are the measurements of the friends as they are drawn, looking ahead
 * along +z; a test beside the drawings holds these numbers to them.
 */
import type { Species } from "@/game/world/types";
import type { Passenger } from "./cast";

/** Half of how wide somebody is and half of how long, with wings and tail and all, and how tall, in metres. */
export interface Size {
  wide: number;
  long: number;
  tall: number;
  /** How far they go down as they lie down on their belly: as far as it is off the ground, and a little at the least. */
  legs: number;
}

const FRIEND: Size = { wide: 0.9, long: 0.95, tall: 1.9, legs: 0.3 };
/** Those who are not of the usual size. */
const OTHERS: Partial<Record<Species, Partial<Size>>> = {
  owl: { tall: 1.25, legs: 0.2 },
  duck: { tall: 1.4 },
  bear: { tall: 2.15 },
  walrus: { tall: 2.2 },
  crab: { wide: 1.2, tall: 1.4 },
  triceratops: { long: 1.15, tall: 2.05 },
  stegosaurus: { wide: 1, long: 1.2 },
  trex: { long: 1.05, tall: 2.4 },
  brontosaurus: { long: 1.4, tall: 3.3, legs: 0.45 },
  ankylosaurus: { wide: 1.05, long: 1.15, tall: 1.4 },
  elephant: { wide: 1.15, long: 1.5, tall: 2.3, legs: 0.55 },
  giraffe: { long: 1.2, tall: 3.8, legs: 1.35 },
  zebra: { long: 1.15, tall: 2.5, legs: 0.75 },
  hippo: { tall: 2.15 },
  sloth: { tall: 2.2 },
  capybara: { long: 1, legs: 0.4 },
  frog: { tall: 1.4 },
  octopus: { wide: 0.95, tall: 1.4 },
  cow: { tall: 2.05 },
  pufferfish: { tall: 1.1, legs: 0.2 },
  redpanda: { wide: 1 },
  snowleopard: { wide: 1 },
  goat: { long: 1, tall: 2.1, legs: 0.65 },
  llama: { tall: 3, legs: 0.95 },
  ostrich: { tall: 2.7, legs: 1 },
  fennec: { tall: 2.05 },
  kangaroo: { long: 1.05, tall: 2.1 },
  camel: { long: 1.2, tall: 2.5, legs: 1.05 },
  donkey: { long: 1, tall: 2.25, legs: 0.7 },
  magpie: { long: 1.05, legs: 0.4 },
  deer: { tall: 2, legs: 0.75 },
  horse: { long: 1, tall: 2.1, legs: 0.7 },
  moose: { tall: 2.35, legs: 0.75 },
  heron: { tall: 2.3, legs: 0.85 },
  albatross: { tall: 2 },
  flamingo: { tall: 2.5, legs: 0.9 },
  dragonfly: { wide: 1.05 },
  grasshopper: { tall: 2.05 },
  lynx: { tall: 2 },
  gorilla: { tall: 2.2, legs: 0.5 },
  lion: { tall: 2.15 },
  dragon: { wide: 1.25, tall: 2.2 },
  tiger: { wide: 0.95, tall: 2.15 },
  swan: { tall: 2.25 },
  peacock: { wide: 1.5, tall: 2, legs: 0.45 },
  wolf: { tall: 2 },
  bat: { wide: 1 },
  stork: { long: 1.05, tall: 2.4, legs: 0.85 },
  yak: { tall: 2.1 },
  seahorse: { legs: 0.6 },
  dolphin: { legs: 0.6 },
  pig: { legs: 0.4 },
  hamster: { legs: 0.4 },
  rooster: { legs: 0.45 },
  seal: { legs: 0.4 },
  crow: { legs: 0.5 },
  kiwi: { legs: 0.45 },
  macaw: { legs: 0.55 },
  eagle: { legs: 0.4 },
  goose: { legs: 0.4 },
};

const LITTLE: Size = { wide: 0.38, long: 0.52, tall: 0.7, legs: 0.14 };
const MARMOT: Size = { wide: 0.3, long: 0.42, tall: 0.95, legs: 0.15 };
const LAMB: Size = { wide: 0.35, long: 0.5, tall: 0.85, legs: 0.35 };
const RACER: Size = { wide: 0.36, long: 0.5, tall: 1.3, legs: 0.2 };
/** Skip's ears stand up out of the helmet. */
const SKIP: Size = { ...RACER, tall: 1.5 };
/** Freddie's cousins are as they are in their engines: smaller than he is. */
const COUSIN: Size = { wide: 0.35, long: 0.5, tall: 1.1, legs: 0.15 };
const PONY: Size = { wide: 0.4, long: 1.1, tall: 1.75, legs: 0.6 };
/** From wing tip to wing tip, and from their heads to the ends of their tails; Shimmer is the biggest of the four. They never lie down. */
const DRAGONFLY: Size = { wide: 1.8, long: 1.95, tall: 0.95, legs: 0 };
const SHIMMER: Size = { wide: 2.25, long: 2.4, tall: 1.15, legs: 0 };

export function sizeOf(one: Passenger): Size {
  if (one.kind === "little") return LITTLE;
  if (one.kind === "friend") return { ...FRIEND, ...OTHERS[one.species!] };
  switch (one.world) {
    case "peaks":
      return one.id.startsWith("lamb-") ? LAMB : MARMOT;
    case "canyon":
      return one.id === "skip" ? SKIP : RACER;
    case "railway":
      return COUSIN;
    case "garden":
      return one.id === "shimmer" ? SHIMMER : DRAGONFLY;
    default:
      return PONY;
  }
}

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
}

const FRIEND: Size = { wide: 0.9, long: 0.95, tall: 1.9 };
/** Those who are not of the usual size. */
const OTHERS: Partial<Record<Species, Partial<Size>>> = {
  owl: { tall: 1.25 },
  duck: { tall: 1.4 },
  crab: { wide: 1.2, tall: 1.4 },
  triceratops: { long: 1.15 },
  stegosaurus: { wide: 1, long: 1.2 },
  trex: { long: 1.05, tall: 2.4 },
  brontosaurus: { long: 1.4, tall: 3.3 },
  ankylosaurus: { wide: 1.05, long: 1.15, tall: 1.4 },
  elephant: { wide: 1.15, long: 1.5, tall: 2.3 },
  giraffe: { long: 1.2, tall: 3.8 },
  zebra: { long: 1.15, tall: 2.5 },
  capybara: { long: 1 },
  frog: { tall: 1.4 },
  octopus: { wide: 0.95, tall: 1.4 },
  pufferfish: { tall: 1.1 },
  redpanda: { wide: 1 },
  snowleopard: { wide: 1 },
  goat: { long: 1 },
  llama: { tall: 3 },
  ostrich: { tall: 2.7 },
  kangaroo: { long: 1.05 },
  camel: { long: 1.2, tall: 2.5 },
  donkey: { long: 1, tall: 2.25 },
  magpie: { long: 1.05 },
  horse: { long: 1 },
  moose: { tall: 2.35 },
  heron: { tall: 2.3 },
  flamingo: { tall: 2.5 },
  dragonfly: { wide: 1.05 },
  dragon: { wide: 1.25, tall: 2.2 },
  tiger: { wide: 0.95, tall: 2.15 },
  swan: { tall: 2.25 },
  peacock: { wide: 1.5 },
  bat: { wide: 1 },
  stork: { long: 1.05, tall: 2.4 },
};

const LITTLE: Size = { wide: 0.38, long: 0.52, tall: 0.7 };
const MARMOT: Size = { wide: 0.3, long: 0.42, tall: 0.95 };
const LAMB: Size = { wide: 0.35, long: 0.5, tall: 0.85 };
const RACER: Size = { wide: 0.36, long: 0.5, tall: 1.3 };
/** Freddie's cousins are as they are in their engines: smaller than he is. */
const COUSIN: Size = { wide: 0.35, long: 0.5, tall: 1.1 };
const PONY: Size = { wide: 0.4, long: 1.1, tall: 1.75 };
/** From wing tip to wing tip, and from their heads to the ends of their tails. */
const DRAGONFLY: Size = { wide: 1.6, long: 1.9, tall: 0.8 };

export function sizeOf(one: Passenger): Size {
  if (one.kind === "little") return LITTLE;
  if (one.kind === "friend") return { ...FRIEND, ...OTHERS[one.species!] };
  switch (one.world) {
    case "peaks":
      return one.id.startsWith("lamb-") ? LAMB : MARMOT;
    case "canyon":
      return RACER;
    case "railway":
      return COUSIN;
    case "garden":
      return DRAGONFLY;
    default:
      return PONY;
  }
}

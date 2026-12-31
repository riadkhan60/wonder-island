/**
 * What is heard where. All the sounds together take some ten seconds to come
 * over a slow line, so after those that are heard everywhere the player asks
 * for the ones of the island where Milo is, or is on his way to: how its
 * friends say hello, what its helping job sounds like, what is played and
 * ridden there and hardly anywhere else, and what Milo can bump into.
 */
import type { Destination } from "@/game/chapter/chapter";
import type { JobKind, WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { HEARD_EVERYWHERE, type SfxId, type SoundName } from "./audio";
import { toySounds } from "./toySounds";
import { GREETINGS } from "./voices";

/** Each helping job sounds like its work, and every one of them ends in a little sparkle. */
export const JOB_SOUNDS: Record<JobKind, SfxId> = {
  water: "pour",
  light: "glow",
  build: "pat",
  plant: "sprout",
  dig: "dig",
  fill: "glug",
  hang: "tweet",
  launch: "liftoff",
  wake: "pearl",
  fly: "flutter",
  raise: "hoist",
  paint: "brush",
  polish: "polish",
  mend: "mend",
  prop: "twine",
  wind: "windup",
  open: "shutters",
  pump: "inflate",
  spin: "pinwheel",
};

/** Every action game counts its players in, lets a friend call, and rings when it is over. */
const GAMES = ["callout", "boop", "ding", "swish"] as const satisfies readonly SfxId[];
/** What goes on wheels: its engine, how that starts and stops, and its soft bumps. */
const WHEELS = ["engine", "rev", "putter", "bonk", "zoom", "thump"] as const satisfies readonly SoundName[];

/** An island's own games, what there is to ride, and the water that is heard there. The seven oldest islands have nothing of the kind but water. */
const OWN: Partial<Record<Destination, readonly SoundName[]>> = {
  forest: ["place-water"],
  meadow: ["place-water"],
  valley: ["place-water"],
  savanna: ["place-water"],
  jungle: ["place-water"],
  beach: ["place-shore"],
  // Under the sea every push off the sand is a paddle.
  reef: ["paddle", "glow"],
  peaks: [...GAMES, "flap", "clack", "wobble", "slide", "jingle", "clunk", "chirp", "baa"],
  canyon: [...GAMES, ...WHEELS, "lap", "nyoom", "beep", "dingdong", "park", "skittle"],
  town: [...GAMES, ...WHEELS, "scoop", "sandpour", "winch", "stack", "plank", "creak", "rumble", "gurgle", "twist", "fountain", "tock", "place-water"],
  railway: [...GAMES, "engine-steam", "railWhistle", "steamUp", "steamDown", "hiss", "joints", "turntable", "coupling", "shunt", "tick", "bong", "clunk", "wobble", "chirp", "lap"],
  harbour: [...GAMES, ...WHEELS, "coin", "stow", "chalk", "buoy", "shipbell", "lap", "place-shore"],
  garden: [...GAMES, "liftwings", "foldwings", "seed", "drip", "dab", "slice", "drum", "pat", "glow", "flutter", "place-water"],
  city: [
    ...GAMES,
    ...(["engine-hover", "hoverUp", "hoverDown", "hop", "cushion", "boost", "tubeIn", "tubeOut", "lap", "nyoom", "bonk"] as const),
    ...(["card", "bip", "beepboop", "gear", "crank", "cogbell", "cuckoo", "tock", "clip", "flick", "lever", "spark", "fizzle", "glint", "glow"] as const),
    ...(["bloom", "belt", "plop", "squeak", "jingle", "coin", "cityclock", "place-water"] as const),
  ],
  castle: [
    ...GAMES,
    ...(["whicker", "patpat", "apple", "hoof", "hoofcanter", "hoofgallop", "hoofland", "lap", "bubbleon", "bubbleoff"] as const),
    ...(["herald", "stone", "unroll", "harp", "page", "shelve", "bloop", "place-water"] as const),
  ],
  funfair: [
    ...GAMES,
    ...(["engine-ball", "ballin", "ballout", "organ", "ratchet", "trundle", "lap"] as const),
    ...(["putt", "holed", "hoopla", "quarter", "creak", "plank", "slide", "stack", "tick", "tock", "twist"] as const),
  ],
  airfield: [
    ...GAMES,
    ...(["engine-plane", "propUp", "propDown", "takeoff", "touchdown", "looping", "gust", "chute", "lap", "nyoom"] as const),
    ...(["skyring", "skypuff", "puff", "pomp", "camera", "radio", "skylark", "creak", "stack"] as const),
  ],
  sea: ["engine-plane", "swish", "snoreIn", "snoreOut", "cloudyawn", "cloudup", "cloudhop", "callout", "hooray", "gust", "looping", "bubbleoff", "skippity", "skylark"],
  party: ["hooray", "cloudhop", "softlight", "theend", "skypuff", "manyfeet", "camera"],
  field: ["engine-feet", "manyfeet", "followcall", "cloudhop", "cloudup", "hooray", "aww", "bluebell", "snoreIn", "snoreOut", "gust", "tweet", "yawn"],
};

const isWorld = (place: Destination): place is WorldId => place !== "sea" && place !== "party" && place !== "field";

/** What is heard at a place beside what is heard everywhere, the friends' hellos first. */
export function nearbySounds(place: Destination): readonly SoundName[] {
  const own = OWN[place] ?? [];
  if (!isWorld(place)) return own;
  const { npcs, job } = getWorld(place);
  return [...new Set<SoundName>([...npcs.map(({ species }) => GREETINGS[species]), JOB_SOUNDS[job.kind], ...own, ...toySounds(place).filter((id) => !HEARD_EVERYWHERE.includes(id))])];
}

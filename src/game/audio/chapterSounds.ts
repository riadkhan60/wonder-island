/**
 * What the last chapter sounds like. Over the wide sea the sleeping clouds
 * snore, so that a child hears where the next one is. Every snore that pops
 * rings the next note of the island's own tune, and as the cloud yawns all of
 * it is heard. Whoever hops aboard says hello in their own voice, and the
 * more there are with Milo, the louder they cheer. At the party one family
 * after another puffs down, everybody has a voice, and when Milo hops two
 * hundred hop with him.
 */
import { GUEST_WORLDS, passengersOf } from "@/game/chapter/cast";
import { MOTIFS } from "@/game/chapter/motifs";
import { COMING, type PartyEvent } from "@/game/chapter/party";
import { aboardSoFar, RESCUE, type SeaEvent, type SeaState } from "@/game/chapter/rescue";
import { isletOf, wayTo } from "@/game/chapter/sea";
import { BREATH, breaths } from "@/game/chapter/snores";
import { partyByTheWay, seaByTheWay } from "@/game/chapter/words";
import { clamp } from "@/game/core/math";
import type { WorldId } from "@/game/world/types";
import type { Sound } from "./townSounds";
import { voiceOf } from "./voices";

/** So many semitones up, as how much faster a sound is played. */
export const up = (semitones: number): number => 2 ** (semitones / 12);

// ---------------------------------------------------------------------------
// Snores
// ---------------------------------------------------------------------------

/** How long after its bubble has popped a snore's note is heard, and how loud. */
const NOTE = { after: 60, volume: 0.9 } as const;

/** The notes of a tune's beginning, one after another: from when, how far apart, and how loud. */
const rung = (motif: readonly number[], from: number, apart: number, volume: number): Sound[] => motif.map((note, i) => ["chime", { rate: up(note), volume }, from + i * apart]);

/** A snore is heard in full so near to the middle of an island, and from so far off not at all: the great cloud's from further than the others'. */
const HEARD = { near: 35, far: 110 } as const;
const GREAT_HEARD = { near: 60, far: 130 } as const;
/** Fainter than this it is not worth playing. */
const FAINT = 0.01;

/** How loud the snoring of an island's cloud is for him. */
function loudness({ plane }: SeaState, world: WorldId): number {
  const { near, far } = world === "airfield" ? GREAT_HEARD : HEARD;
  return clamp((far - wayTo(plane, isletOf(world)).far) / (far - near), 0, 1) ** 2;
}

/** Whose snoring is to be heard: of all the clouds that are still asleep the one that is loudest where he is. None while one of them wakes up, or everybody hops aboard. */
function sleeper(sea: SeaState): { world: WorldId; volume: number } | null {
  if (sea.show !== null || (sea.phase !== "flying" && sea.phase !== "round")) return null;
  let best: { world: WorldId; volume: number } | null = null;
  for (const world of [...GUEST_WORLDS, "airfield"] as const) {
    if (world !== "airfield" && sea.islands[world].stage !== "asleep") continue;
    const volume = loudness(sea, world);
    if (volume > (best?.volume ?? FAINT)) best = { world, volume };
  }
  return best;
}

/**
 * The snoring of the cloud he is nearest to: in as it is seen to swell, out as
 * it sinks. How loud it is goes by where he is as each of the two begins.
 */
export class Sleepers {
  /** Whose snoring it was at the last look, and how many times it had breathed in or out. */
  private last: { world: WorldId; halves: number } | null = null;

  /** What is to be heard of it by now: the sea as it is, or null while nothing is to be heard. */
  step(sea: SeaState | null): Sound[] {
    const heard = sea && sleeper(sea);
    const { last } = this;
    if (!sea || !heard) {
      this.last = null;
      return [];
    }
    const { world, volume } = heard;
    const halves = Math.floor(breaths(world, sea.now) * 2);
    this.last = { world, halves };
    // Somebody else, or the first look at this one: they are heard from their next breath on.
    if (last?.world !== world || last.halves === halves) return [];
    return [[halves % 2 === 0 ? "snoreIn" : "snoreOut", { rate: world === "airfield" ? 1 / BREATH.great : 1, volume }]];
  }
}

// ---------------------------------------------------------------------------
// Whoever comes along
// ---------------------------------------------------------------------------

/** The five notes that always sound well together, over an octave and a third. */
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16] as const;
/** One hop after another goes up them, and the last one comes to the top, few or many. */
const climb = (i: number, of: number): number => STEPS[of < 2 ? 0 : Math.round((i / (of - 1)) * (STEPS.length - 1))];
/** A little one is lighter than a friend: its hops begin so much higher, on the fifth, from where the same steps go with the tune too. */
const LIGHT = 7;

/** Somebody hops, and says hello a moment later, softer than when Milo talks with them. */
export function hopsOn(who: string, semitones: number, volume: number): Sound[] {
  const [voice, options] = voiceOf(who);
  return [
    ["cloudhop", { rate: up(semitones), volume: Math.min(1, volume * 1.4) }],
    [voice, { ...options, volume }, 90],
  ];
}

/** How loudly everybody cheers who is with him. */
export const cheer = (many: number): number => 0.45 + 0.5 * Math.sqrt(many / 200);

/** The Hoorays that wake the great cloud: louder and a little higher every time. */
const HOORAYS = [
  { volume: 0.8, rate: 1 },
  { volume: 0.9, rate: 1.06 },
  { volume: 1, rate: 1.12 },
] as const;

export function seaSounds(event: SeaEvent, sea: SeaState): Sound[] {
  switch (event.type) {
    case "pop":
      return [
        ["bubbleoff", { rate: 1.2, volume: 0.6 }],
        ["chime", { rate: up(MOTIFS[event.world][event.note]), volume: NOTE.volume }, NOTE.after],
      ];
    // First the last snore is heard, then all of them together.
    case "wakes":
      return [["cloudyawn", {}, 250], ...rung(MOTIFS[event.world], 450, 150, 0.55)];
    case "up":
      return [["cloudup"]];
    case "aboard": {
      const friends = passengersOf(event.world).filter(({ kind }) => kind !== "little");
      return hopsOn(event.who, climb(friends.findIndex(({ id }) => id === event.who), friends.length), 0.45);
    }
    case "caught":
    case "across": {
      const little = passengersOf(event.world).filter(({ kind }) => kind === "little");
      const caught = event.type === "caught";
      // Caught in any order, they climb by how many there are; and they hop across in the order of their names.
      const i = caught ? little.length - 1 - event.left : little.findIndex(({ id }) => id === event.who);
      return hopsOn(event.who, LIGHT + STEPS[i], caught ? 0.8 : 0.5);
    }
    case "fetch":
    case "great":
      return [["callout"]];
    case "together":
      return [["hooray", { volume: cheer(event.aboard) }]];
    case "everybody":
      return [["skylark"]];
    case "wind":
      return [["gust", { volume: 0.7 }]];
    case "edge":
      return [["gust"]];
    case "loop": {
      const many = aboardSoFar(sea);
      return many > 0 ? [["looping"], ["hooray", { volume: 0.8 * cheer(many) }, 520]] : [["looping"]];
    }
    case "waggle":
      return [
        ["swish", { rate: 0.85, volume: 0.7 }],
        ["swish", { rate: 1, volume: 0.7, each: true }, 200],
      ];
    case "cheer":
      return [["hooray", HOORAYS[clamp(event.n, 1, HOORAYS.length) - 1]]];
    case "opens":
      return [["cloudyawn", { rate: 0.78 }, 300], ...rung(MOTIFS.airfield, 700, 170, 0.6), ["cloudup", { rate: 0.8 }, RESCUE.great.leaves * 1000]];
    // The cloud tells by its snoring that he has come to it; and the party begins behind the balloon's veil.
    case "near":
    case "party":
      return [];
  }
}

// ---------------------------------------------------------------------------
// At the party
// ---------------------------------------------------------------------------

/** One family after another comes down on a note of a little tune, in semitones above C: three by three it climbs from chord to chord, and comes home at the top. */
const LANDINGS = [0, 4, 7, 2, 5, 9, 4, 7, 12, 5, 9, 12, 7, 11, 14, 12, 19, 24] as const;
/** The puff that they land with sings a B at its own speed. */
const PUFF = 1 - 12;

/** The soft lights open on one note after another. */
const LIGHTS = [0, 7, 4, 9, 2] as const;

export function partySounds(event: PartyEvent): Sound[] {
  switch (event.type) {
    case "comes":
      return [["skypuff", { rate: up(PUFF + LANDINGS[COMING.indexOf(event.world)]), volume: 0.6 }]];
    case "all-here":
      return [["hooray"]];
    case "hello":
      return [voiceOf(event.who)];
    case "calls":
      return [["skippity"]];
    case "gather":
      return [0, 1, 2, 3, 4, 5].map((i): Sound => ["cloudhop", { rate: up(STEPS[i]), volume: 0.8 }, i * 140]);
    case "last":
      return [];
    case "click":
      return event.n === 1 ? [["camera"]] : [["camera"], ["hooray", { volume: 0.9 }, 260]];
    case "missing":
      return [["callout"]];
    case "reminds":
      return [["callout", { volume: 0.7 }]];
    case "fetched":
      return [["jump"]];
    case "smile":
      return [["skippity", { volume: 0.8 }]];
    case "end":
      return [["theend"]];
    case "light":
      return [["softlight", { rate: up(LIGHTS[event.n % LIGHTS.length]) }]];
    case "place":
      return [];
  }
}

/** Everybody hops when Milo does, those beside him first: so long after his own hop so many small feet are heard to land. */
export const EVERYBODY_HOPS: Sound = ["manyfeet", {}, 420];

// ---------------------------------------------------------------------------
// Whose turn it is to be heard
// ---------------------------------------------------------------------------

/**
 * How what is said of something fits in with what is being said already. "now"
 * takes over from it at once: it is what everybody has been waiting for, and
 * the rest is old news. A "call" to do something and an "answer" follow it,
 * and an "aside" is only said while nobody else is talking.
 */
export type ChapterTurn = "now" | "call" | "answer" | "aside";

export function seaTurn(event: SeaEvent): ChapterTurn {
  if (seaByTheWay(event)) return "aside";
  switch (event.type) {
    case "wakes":
    case "cheer":
    case "opens":
      return "now";
    case "near":
    case "fetch":
    case "everybody":
    case "great":
      return "call";
    default:
      return "answer";
  }
}

/** Whether nobody has to be told any more what there is to do on the island: the last little one is there. */
export const isDone = (event: SeaEvent): boolean => event.type === "caught" && event.left === 0;

export function partyTurn(event: PartyEvent): ChapterTurn {
  if (partyByTheWay(event)) return "aside";
  switch (event.type) {
    case "gather":
    case "click":
    case "fetched":
    case "smile":
    case "end":
      return "now";
    default:
      return "call";
  }
}

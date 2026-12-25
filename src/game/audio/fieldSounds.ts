/**
 * What Friendship Field sounds like. One family after another comes running,
 * and each hop is the next note of a little tune that climbs home. While they
 * run after Milo a great many small feet are heard, the more of them the
 * louder, and the flowers that open under them ring the islands' own tunes,
 * one after another. He calls them with his wooden whistle; and when he
 * stands still for long, all of them are heard to breathe in their sleep.
 */
import { EVERYBODY, HOSTS } from "@/game/chapter/cast";
import { howManyFollow, type FieldEvent, type FieldState } from "@/game/chapter/field";
import { CHEER, type FieldCrowd } from "@/game/chapter/fieldCrowd";
import { MOTIFS } from "@/game/chapter/motifs";
import { fieldByTheWay } from "@/game/chapter/words";
import { clamp } from "@/game/core/math";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import type { EngineSound } from "./audio";
import { cheer, hopsOn, up, type ChapterTurn } from "./chapterSounds";
import type { Sound } from "./townSounds";
import { voiceOf } from "./voices";

// ---------------------------------------------------------------------------
// What happens
// ---------------------------------------------------------------------------

/** One family after another comes on a note of a little tune, in semitones above C: up the scale by threes, always one step further, and home to a C at the top. */
const ARRIVALS = [-5, 0, 2, 4, 2, 4, 5, 4, 5, 7, 5, 7, 9, 7, 9, 11, 7, 11, 12] as const;

/** Who says hello for a family: the first of its friends. */
const FIRST = Object.fromEntries(WORLD_IDS.map((world) => [world, [...EVERYBODY, ...HOSTS].find((one) => one.world === world && one.kind === "friend")!.id])) as Readonly<Record<WorldId, string>>;

/** As how many-eth family this one has come. */
const nth = ({ came }: FieldState, world: WorldId): number => WORLD_IDS.filter((other) => came[other] !== null && came[other]! <= (came[world] ?? Infinity)).length;

/** What the flowers ring: the tunes of all the islands, one after another and round again. */
const FLOWERS: readonly number[] = WORLD_IDS.flatMap((world) => MOTIFS[world]);

/** The flower's bell on one note after another: from when, how far apart, and how loud at first and at the end. */
const bells = (notes: readonly number[], from: number, apart: number, [first, last]: readonly [number, number]): Sound[] =>
  notes.map((note, i) => ["bluebell", { rate: up(note), volume: first + ((last - first) * i) / (notes.length - 1) }, from + i * apart]);

/** Milo's whistle: come after me; and a fourth lower: all round me again. */
const WHISTLES = { come: ["followcall"], round: ["followcall", { rate: up(-5) }] } as const satisfies Record<string, Sound>;
/** Once he has whistled for a shape they hop to their places, one after another and higher and higher. */
const PLACES: readonly Sound[] = [0, 2, 4, 7, 9, 12].map((note, i) => ["cloudhop", { rate: up(note), volume: 0.5 }, 420 + i * 120]);
/** So many small feet come down after each hop of a cheer, every time a little softer. */
const CHEERED: readonly Sound[] = Array.from({ length: CHEER.hops }, (_, i) => ["manyfeet", { volume: 0.9 - 0.15 * i }, Math.round((i + 0.9) * CHEER.time * 1000)]);

export function fieldSounds(event: FieldEvent, field: FieldState): Sound[] {
  switch (event.type) {
    case "comes":
      return hopsOn(FIRST[event.world], ARRIVALS[clamp(nth(field, event.world), 1, ARRIVALS.length) - 1], 0.42);
    case "all-here":
      return [["hooray", { volume: Math.min(1, cheer(howManyFollow(field))) }]];
    case "hello":
      return [voiceOf(event.who)];
    case "calls":
      switch (event.call) {
        case "hooray":
          return [["hooray", { volume: Math.min(1, cheer(howManyFollow(field))) }], ...CHEERED];
        case "line":
          return [WHISTLES.come];
        case "together":
          return [WHISTLES.round];
        case "hug":
          return [["aww", {}, 350]];
        default:
          return [WHISTLES.come, ...PLACES];
      }
    // One yawns here, and another there.
    case "dozes":
      return [
        ["yawn", { rate: 1.14, volume: 0.45 }, 300],
        ["yawn", { rate: 0.95, volume: 0.35 }, 1700],
      ];
    case "wakes":
      return [["tweet", { volume: 0.4 }], ...bells([0, 4, 7], 260, 140, [0.5, 0.6])];
    case "blooms":
      return [["bluebell", { rate: up(FLOWERS[(event.n + FLOWERS.length - 1) % FLOWERS.length]), volume: 0.55 }]];
    // All the flowers that are left open, from his feet to the edge of the field, while the camera goes up.
    case "paints":
      return bells([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], 100, 180, [0.4, 0.6]);
    case "picture":
      return [["hooray", { volume: Math.min(1, cheer(howManyFollow(field))) }], ...[0, 4, 7, 12].map((note, i): Sound => ["chime", { rate: up(note), volume: 0.55 }, i * 90])];
    case "buds":
      return bells([16, 12, 9, 7, 4, 0], 0, 120, [0.5, 0.4]);
    case "up":
      return [["cloudup", { volume: 0.7 }]];
    case "down":
      return [["gust", { rate: 0.85, volume: 0.4 }]];
    // Told, and not rung.
    case "flowers":
    case "follows":
      return [];
  }
}

export function fieldTurn(event: FieldEvent): ChapterTurn {
  if (fieldByTheWay(event)) return "aside";
  switch (event.type) {
    // What they do at his call, and what the flowers are, is told as it is seen.
    case "calls":
    case "paints":
    case "picture":
      return "now";
    default:
      return "call";
  }
}

// ---------------------------------------------------------------------------
// Everybody's feet
// ---------------------------------------------------------------------------

/** Fewer than this are not heard to run. */
const FEW = 0.01;

/** How everybody's feet sound: the louder the more of them are on their way, and the quicker the faster they go. It is rounded, so that it changes only when that can be heard. */
export function feetSound({ many, pace }: FieldCrowd["feet"]): EngineSound | null {
  if (many < FEW) return null;
  const rate = clamp(0.64 + 0.056 * pace, 0.76, 1.34);
  return { id: "engine-feet", rate: Math.round(rate * 50) / 50, volume: Math.max(0.1, Math.round(Math.sqrt(many) * 20) / 20) };
}

// ---------------------------------------------------------------------------
// Their naps
// ---------------------------------------------------------------------------

/** They have dozed off after so long, breathe in or out for so long, and are heard in full after so many of those; never loud. */
const NAP = { falls: 2.5, half: 1.7, soft: 6, volume: 0.32, rate: 1.5 } as const;

/** Everybody breathes in their sleep, in and out: softly at first, until all of them have dozed off. */
export class Naps {
  /** How many times they had breathed in or out at the last look, or null while they are awake. */
  private last: number | null = null;

  /** What is to be heard of it by now: the field as it is, or null while nothing is to be heard. */
  step(field: Pick<FieldState, "now" | "dozes"> | null): Sound[] {
    const { last } = this;
    if (!field || field.dozes === null) {
      this.last = null;
      return [];
    }
    const halves = Math.floor((field.now - field.dozes - NAP.falls) / NAP.half);
    this.last = halves;
    // At the first look they are heard from their next breath on.
    if (halves < 0 || last === null || last === halves) return [];
    return [[halves % 2 === 0 ? "snoreIn" : "snoreOut", { rate: NAP.rate, volume: NAP.volume * Math.min(1, (halves + 1) / NAP.soft) }]];
  }
}

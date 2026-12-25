/**
 * The soft lights in the evening sky over the great cloud. Each opens like a
 * flower, slowly, floats there for a moment and fades away: a ball, a heart,
 * a star, a flower or a ring of coloured dots. There is no bang to them and
 * nothing flashes. One comes now and then, and more of them once the big
 * photograph is taken.
 *
 * They are lit in step with the game's clock, so which of them are to be seen
 * follows from the state of the party alone.
 */
import { clamp, smoothstep } from "@/game/core/math";
import type { Point3 } from "@/game/world/types";
import type { PartyState } from "./party";

/** One opens every so many seconds, and while everybody cheers so often; so long can each be seen, so wide it gets, and never more than so many are there at once. */
export const SOFT = { every: 4.5, often: 1.5, lasts: 3.6, wide: 4, most: 3 } as const;
/** While nobody cheers only every so many-eth of them opens. */
const SKIPS = Math.round(SOFT.every / SOFT.often);

export const SOFT_SHAPES = ["ball", "heart", "flower", "star", "ring"] as const;
export type SoftShape = (typeof SOFT_SHAPES)[number];

/** How many colours they have. */
export const SOFT_TONES = 6;

/** Where they open, one after another: behind the great cloud, higher than its head, on the one side of it, on the other and in the middle. */
const PLACES: readonly (readonly [x: number, y: number])[] = [
  [-13.5, 24.4],
  [12.5, 25.6],
  [-1.5, 27.8],
  [-11, 26.6],
  [14.5, 24.2],
  [2, 25.2],
];
const BEHIND = -33;

export interface SoftLight extends Point3 {
  /** The how-many-eth one it is since the clock began, and when it began to open. */
  n: number;
  at: number;
  shape: SoftShape;
  tone: number;
}

type Lit = Pick<PartyState, "cheered" | "left">;

/** Whether the how-many-eth light is one of those for which everybody cheers. */
function isCheered(n: number, { cheered, left }: Lit): boolean {
  const at = n * SOFT.often;
  return at >= cheered && (left < cheered || at < left);
}
/** Whether it opens at all: every third one does, and the others while everybody cheers. When they go back the last ones of the cheering fade away first, for the next one might be the like of them and open in the same place. */
function opens(n: number, lit: Lit): boolean {
  const since = n * SOFT.often - lit.left;
  const isTooSoon = lit.left >= lit.cheered && since >= 0 && since < SOFT.lasts;
  return isCheered(n, lit) || (n % SKIPS === 0 && !isTooSoon);
}
/** Which one it is of those that open, for its place, its shape and its colour. Those for the cheering go on from the last one before it. */
function turnOf(n: number, lit: Lit): number {
  if (!isCheered(n, lit)) return n / SKIPS;
  const before = Math.ceil(lit.cheered / SOFT.every) - 1;
  return before + n - before * SKIPS;
}

/** The numbers of the lights that begin after one moment and no later than another. */
export function begunBetween(party: Lit, from: number, to: number): number[] {
  const numbers: number[] = [];
  for (let n = Math.floor(from / SOFT.often) + 1; n * SOFT.often <= to; n++) if (opens(n, party)) numbers.push(n);
  return numbers;
}

/** The lights that are to be seen now, the oldest first. */
export function softLights(party: Pick<PartyState, "now" | "cheered" | "left">): SoftLight[] {
  return begunBetween(party, party.now - SOFT.lasts, party.now).map((n) => {
    const turn = turnOf(n, party);
    const [x, y] = PLACES[turn % PLACES.length];
    return { n, at: n * SOFT.often, x, y, z: BEHIND, shape: SOFT_SHAPES[turn % SOFT_SHAPES.length], tone: turn % SOFT_TONES };
  });
}

/** How far a light has opened, `t` seconds after it began: quickly at first and then ever slower, as if it floated. With less motion it is open from the beginning. */
export function howOpen(t: number, still: boolean): number {
  if (still) return 1;
  const opened = 1 - (1 - clamp(t / 1.3, 0, 1)) ** 2.6;
  return 0.86 * opened + 0.14 * clamp(t / SOFT.lasts, 0, 1);
}

/** How bright it is, from 0 to 1. */
export const howBright = (t: number): number => smoothstep(0, 0.6, t) * (1 - smoothstep(1.5, SOFT.lasts, t));

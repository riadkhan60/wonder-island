/**
 * How much the new look may add to each island. The heaviest picture of an
 * island, from wherever and whichever way it is looked at, stays within what
 * is allowed on High, so what is added is measured by what that picture has
 * left: much on the moon, little at the funfair.
 */
import type { WorldId } from "@/game/world/types";

/** At most this much is drawn in any picture on High. */
export const ALLOWED = { calls: 150, triangles: 400_000 } as const;

/**
 * The most that is drawn of each island before anything is added, from all over it, eight ways from every place, and in
 * its games (tools/play/scenarios/worlds-cost.js with ALL_OVER=14, games-cost.js, and canyon-cup-field.js for the full
 * grid of the Canyon Cup; December 2026).
 */
export const HEAVIEST: Readonly<Record<WorldId, { calls: number; triangles: number }>> = {
  forest: { calls: 107, triangles: 232_582 },
  snow: { calls: 102, triangles: 184_508 },
  beach: { calls: 113, triangles: 253_639 },
  meadow: { calls: 117, triangles: 226_878 },
  valley: { calls: 125, triangles: 236_971 },
  savanna: { calls: 122, triangles: 229_369 },
  jungle: { calls: 124, triangles: 244_390 },
  moon: { calls: 125, triangles: 134_590 },
  reef: { calls: 131, triangles: 258_099 },
  peaks: { calls: 143, triangles: 279_151 },
  canyon: { calls: 127, triangles: 365_000 },
  town: { calls: 132, triangles: 190_902 },
  railway: { calls: 123, triangles: 324_312 },
  harbour: { calls: 104, triangles: 312_432 },
  garden: { calls: 124, triangles: 339_214 },
  city: { calls: 121, triangles: 304_241 },
  castle: { calls: 135, triangles: 315_947 },
  funfair: { calls: 126, triangles: 358_904 },
  airfield: { calls: 127, triangles: 282_063 },
};

/** Left free, as nobody has looked from every single place. */
const SPARE = 9000;

/** What is added, how large a share of the room each has, and how much it has a use for at the most. */
const SHARES = {
  rocks: { share: 0.13, most: 16_000 },
  grass: { share: 0.3, most: 36_000 },
  leaves: { share: 0.36, most: 44_000 },
  mirror: { share: 0.21, most: 60_000 },
} as const;

export type Newcomer = keyof typeof SHARES;

/** Turbo Canyon is all rock, with a few palms and hardly any grass: the rocks have most of what is left there. */
const CANYON: Readonly<Record<Newcomer, number>> = { rocks: 0.6, grass: 0.12, leaves: 0.1, mirror: 0.18 };

/** How many triangles one of them may add to any picture of an island. */
export function roomFor(world: WorldId, what: Newcomer): number {
  const { share, most } = SHARES[what];
  const own = world === "canyon" ? CANYON[what] : share;
  return Math.min(most, Math.floor(own * (ALLOWED.triangles - SPARE - HEAVIEST[world].triangles)));
}

/** The grass takes one draw call, the soft shade at everybody's feet one and the small picture of what stands high another, the leaves two with their shadows, and the light that spills over three. */
export const SPOKEN_FOR = 8;

/** How many draw calls the mirrored picture of an island may take: those that nothing else needs, and no more than it has a use for. */
export const callsFor = (world: WorldId): number => Math.max(0, Math.min(14, ALLOWED.calls - SPOKEN_FOR - HEAVIEST[world].calls));

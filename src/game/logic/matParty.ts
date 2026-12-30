/**
 * The small party at the end of a round on a play mat: the pieces hop one
 * after another in their places, each a note higher than the last, while the
 * friend and Milo dance. The button for the next round, and any card the round
 * has earned, come up when it is over; a touch brings it to an end.
 */
export const PARTY = {
  /** How long it is, in seconds of play. */
  seconds: 2.2,
  /** The last piece is still flying to its place until the first one hops. The last hop begins no later than `last`. */
  first: 0.6,
  last: 1.7,
  /** From one hop to the next at the most, and how long a hop is. */
  apart: 0.24,
  hop: 0.42,
  /** A touch in its first moments still belongs to the last piece. */
  least: 0.6,
} as const;

/** When the piece that found its place as number `order`, from 0, of `count` hops: in seconds from the round's end. */
export function partyHop(order: number, count: number): number {
  const apart = count > 1 ? Math.min(PARTY.apart, (PARTY.last - PARTY.first) / (count - 1)) : 0;
  return PARTY.first + order * apart;
}

/**
 * What the physics engine is given of a bridge, a pier or a jetty: the deck
 * that carries Milo, what keeps him on it, and what keeps him out from under
 * it. Everything is in the bridge's own space: z runs along the deck, x across
 * it, and y is the real height in the world.
 */
import { BRIDGE_RAIL_INSET, bridgeDeckHeight } from "@/game/world/props";
import type { BridgeSpec, World } from "@/game/world/types";

type Vec3 = [x: number, y: number, z: number];

/** Half its size, its middle, and how far it is tipped along the deck. */
export interface DeckBox {
  half: Vec3;
  middle: Vec3;
  pitch: number;
}

/** What has to be known of the island a deck is on. */
export type Shore = Pick<World, "terrainHeight" | "swim">;

/** Half as thick as the deck that carries him is. */
export const DECK_HALF = 0.15;
/** How many straight pieces an arched deck is walked on in. */
const PIECES = 8;

/**
 * How high over the deck the unseen walls along it reach: so high that no hop
 * lands on them, nor a flight from the bounciest thing beside a bridge.
 */
export const KEEPS_IN = 4.2;
/** Half as thick as those walls are. */
const WALL_HALF = 0.1;

/** With less air than this under the planks he is in up to his ears, or stuck. */
export const HEADROOM = 1.7;
/** What fills the room under a deck goes down past the bed of every river. */
const BED = -3;

/** The deck itself, in so many straight pieces. */
export function floorBoxes(deck: BridgeSpec, pieces: number): DeckBox[] {
  const step = deck.length / pieces;
  return Array.from({ length: pieces }, (_, i) => {
    const s0 = -deck.length / 2 + i * step;
    const [y0, y1] = [bridgeDeckHeight(deck, s0), bridgeDeckHeight(deck, s0 + step)];
    const angle = Math.atan2(y1 - y0, step);
    return {
      half: [deck.width / 2, DECK_HALF, Math.hypot(step, y1 - y0) / 2 + (pieces > 1 ? 0.04 : 0)],
      middle: [0, (y0 + y1) / 2 - Math.cos(angle) * DECK_HALF, s0 + step / 2 + Math.sin(angle) * DECK_HALF],
      pitch: -angle,
    };
  });
}

/** An upright wall on a deck, from one place along it to another. */
export function wallBox(deck: BridgeSpec, across: number, halfWide: number, from: number, to: number, height = KEEPS_IN): DeckBox {
  const heights = [from, (from + to) / 2, to].map((s) => bridgeDeckHeight(deck, s));
  const [low, high] = [Math.min(...heights) - 0.1, Math.max(...heights) + height];
  return { half: [halfWide, (high - low) / 2, (to - from) / 2], middle: [across, (low + high) / 2, (from + to) / 2], pitch: 0 };
}

/** The least air there is between the planks and the ground from one place along a deck to another, looked for right across it. */
function airUnder(deck: BridgeSpec, ground: Shore["terrainHeight"], from: number, to: number): number {
  let least = Infinity;
  for (const s of [from, (from + to) / 2, to]) {
    for (const w of [-0.5, 0, 0.5]) {
      const across = w * deck.width;
      const under = ground(deck.x + deck.dirX * s + deck.dirZ * across, deck.z + deck.dirZ * s - deck.dirX * across);
      least = Math.min(least, bridgeDeckHeight(deck, s) - 2 * DECK_HALF - under);
    }
  }
  return least;
}

/**
 * What stands under a deck, where nobody sees it. Whoever wades in under an
 * arched bridge comes to where the planks are lower than his ears, and sticks
 * there; so there is no way in under it at all, and he slides along its side
 * and out on the bank. A bridge high over a street stays open below. Under the
 * sea only the low part of a gangplank is closed: he swims under the rest.
 */
export function underBoxes(deck: BridgeSpec, pieces: number, shore: Shore): DeckBox[] {
  const step = deck.length / pieces;
  const low = Array.from({ length: pieces }, (_, i) => {
    const from = -deck.length / 2 + i * step;
    return airUnder(deck, shore.terrainHeight, from, from + step) < HEADROOM;
  });
  const boxes: DeckBox[] = [];
  low.forEach((closed, i) => {
    if (shore.swim ? !closed : !low.includes(true)) return;
    // Two upright blocks for each piece of the arch: with one, there would be a slit left under the planks for his ears.
    for (const from of [i * step - deck.length / 2, (i + 0.5) * step - deck.length / 2]) {
      const top = Math.min(bridgeDeckHeight(deck, from), bridgeDeckHeight(deck, from + step / 2)) - 0.05;
      boxes.push({ half: [deck.width / 2, (top - BED) / 2, step / 4], middle: [0, (top + BED) / 2, from + step / 4], pitch: 0 });
    }
  });
  return boxes;
}

export interface Rails {
  /** How high the walls along the sides are where they must not be as high as usual: under the sea he swims over the rail one sees as he likes, off a low ramp he may hop, and under his parachute the wind carries him over. */
  rail?: number;
  /** Whether the far end is closed off too. */
  closedEnd?: boolean;
}

/** Everything solid of a bridge with a railing along both sides. */
export function bridgeBoxes(deck: BridgeSpec, shore: Shore, { rail = KEEPS_IN, closedEnd = false }: Rails = {}): DeckBox[] {
  const half = deck.length / 2;
  const step = deck.length / PIECES;
  const walls = [-1, 1].flatMap((side) =>
    Array.from({ length: PIECES }, (_, i) => wallBox(deck, side * (deck.width / 2 - BRIDGE_RAIL_INSET), WALL_HALF, -half + i * step, -half + (i + 1) * step, rail)),
  );
  if (closedEnd) walls.push(wallBox(deck, 0, deck.width / 2, half - 0.4, half - 0.2));
  return [...floorBoxes(deck, PIECES), ...walls, ...underBoxes(deck, PIECES, shore)];
}

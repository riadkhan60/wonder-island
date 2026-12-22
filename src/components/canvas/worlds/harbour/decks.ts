/**
 * The planked decks of Puffin Harbour: the two stone-footed wharves, the five
 * jetties, the footbridge to the Rock and the drawbridge over the harbour
 * mouth, with their posts, their rails and what holds Milo up and in. Each is
 * made in its own space: z runs along the deck, x across it, and y is the
 * real height over the sea.
 */
import * as THREE from "three";
import { BRIDGES, DRAWBRIDGE, JETTIES, LANDINGS, ROCK_BRIDGE, WHARF_EAST, WHARF_WEST } from "@/game/world/harbour/layout";
import { bridgeDeckHeight, bridgeLocal } from "@/game/world/props";
import type { BridgeSpec } from "@/game/world/types";
import { at, ball, box, cylinder, merge, paint, part, rod, torus, type Vec3 } from "../../lib/geometry";
import { METAL, PAINT, PLANKS, ROPE, RING, STONE } from "./palette";

type Geo = THREE.BufferGeometry;

/** How high a rail stands over its deck, how far in from the edge, and how high the low edge of a wharf is. */
export const RAIL = { height: 0.8, inset: 0.12, kerb: 0.42 } as const;
/** How far along each jetty from the land its rails begin: before that there is grass or stone on both sides. */
const JETTY_OPEN = 3.4;

/** One stretch of rail: along the deck from `from` to `to`, `across` from its middle; or, with `end`, across the end of the deck. */
export interface RailRun {
  from: number;
  to: number;
  across: number;
  /** A low kerb with bollards on it, where boats lie, rather than a hand rail. */
  low?: boolean;
}
export interface DeckRails {
  sides: RailRun[];
  /** Whether a rail closes the deck off at its start and at its end. */
  start: boolean;
  end: boolean;
}

/** Where the rails of a deck run. Nothing here opens straight onto deep water. */
export function railsOf(deck: BridgeSpec): DeckRails {
  const half = deck.length / 2;
  const side = deck.width / 2 - RAIL.inset;
  if (deck === WHARF_WEST || deck === WHARF_EAST) {
    // The wharves run eastwards, so +x of their own space is the side of the water. The land side is open.
    return { sides: [{ from: -half, to: half, across: side, low: true }], start: true, end: true };
  }
  const from = JETTIES.includes(deck) ? -half + JETTY_OPEN : -half;
  return { sides: [-1, 1].map((s) => ({ from, to: half, across: s * side })), start: false, end: JETTIES.includes(deck) };
}

const slopeOf = (deck: BridgeSpec, s: number) => (bridgeDeckHeight(deck, s + 0.1) - bridgeDeckHeight(deck, s - 0.1)) / 0.2;

function planks(deck: BridgeSpec): Geo[] {
  const count = Math.round(deck.length / 0.62);
  const step = deck.length / count;
  const shades = [PLANKS.light, PLANKS.mid, PLANKS.light, PLANKS.dark, PLANKS.mid];
  return Array.from({ length: count }, (_, i) => {
    const s = -deck.length / 2 + (i + 0.5) * step;
    return part(box(deck.width, 0.12, step * 0.93), shades[(i * 3) % 5], { p: [0, bridgeDeckHeight(deck, s) - 0.06, s], r: [-Math.atan(slopeOf(deck, s)), 0, 0] });
  });
}

/** Posts down into the water, and a beam along each side under the planks. */
function legs(deck: BridgeSpec, every: number): Geo[] {
  const count = Math.max(2, Math.round(deck.length / every) + 1);
  const parts: Geo[] = [];
  for (const side of [-1, 1]) {
    const x = side * (deck.width / 2 - 0.22);
    let last: Vec3 | null = null;
    for (let i = 0; i < count; i++) {
      const s = -deck.length / 2 + 0.3 + (i / (count - 1)) * (deck.length - 0.6);
      const top = bridgeDeckHeight(deck, s) - 0.1;
      parts.push(paint(rod([x, -2.4, s], [x, top, s], 0.15, 7), PLANKS.post));
      const here: Vec3 = [x, top - 0.12, s];
      if (last) parts.push(paint(rod(last, here, 0.1, 4), PLANKS.post));
      last = here;
    }
  }
  return parts;
}

/** A hand rail: posts with a rope from each to the next, drooping a little. */
function ropeRail(deck: BridgeSpec, run: RailRun, capColour: string): Geo[] {
  const count = Math.max(2, Math.round((run.to - run.from) / 2.1) + 1);
  const parts: Geo[] = [];
  let last: Vec3 | null = null;
  for (let i = 0; i < count; i++) {
    const s = run.from + 0.1 + (i / (count - 1)) * (run.to - run.from - 0.2);
    const y = bridgeDeckHeight(deck, s);
    parts.push(part(cylinder(0.075, 0.09, RAIL.height + 0.1, 7), PLANKS.post, { p: [run.across, y + (RAIL.height + 0.1) / 2 - 0.05, s] }));
    parts.push(part(ball(0.11, 1), capColour, { p: [run.across, y + RAIL.height + 0.06, s] }));
    const here: Vec3 = [run.across, y + RAIL.height - 0.1, s];
    if (last) {
      const middle: Vec3 = [run.across, (last[1] + here[1]) / 2 - 0.12, (last[2] + here[2]) / 2];
      parts.push(paint(rod(last, middle, 0.035, 5), ROPE.light), paint(rod(middle, here, 0.035, 5), ROPE.light));
    }
    last = here;
  }
  return parts;
}

/** The rope across the end of a jetty. */
function endRope(deck: BridgeSpec, s: number): Geo[] {
  const y = bridgeDeckHeight(deck, s) + RAIL.height - 0.1;
  const x = deck.width / 2 - RAIL.inset;
  return [paint(rod([-x, y, s], [0, y - 0.1, s], 0.035, 5), ROPE.light), paint(rod([0, y - 0.1, s], [x, y, s], 0.035, 5), ROPE.light)];
}

/** The edge of a wharf where boats lie: a low timber kerb, and iron bollards with rope round them. */
function quayEdge(deck: BridgeSpec, run: RailRun): Geo[] {
  const y = bridgeDeckHeight(deck, 0);
  const parts = [part(box(0.24, 0.2, run.to - run.from), PLANKS.post, { p: [run.across, y + 0.1, (run.from + run.to) / 2] })];
  const count = Math.round((run.to - run.from) / 4) + 1;
  for (let i = 0; i < count; i++) {
    const s = run.from + 0.5 + (i / (count - 1)) * (run.to - run.from - 1);
    parts.push(part(cylinder(0.13, 0.16, 0.36, 8), METAL.iron, { p: [run.across, y + 0.32, s] }));
    parts.push(part(cylinder(0.2, 0.18, 0.1, 8), METAL.iron, { p: [run.across, y + 0.5, s] }));
    if (i % 2) parts.push(part(torus(0.17, 0.045, 10, 4), ROPE.light, { p: [run.across, y + 0.27, s], r: [Math.PI / 2, 0, 0] }));
  }
  return parts;
}

/** A lamp on a post, its glass always lit. */
function lamp(x: number, y: number, z: number): Geo[] {
  return [
    part(cylinder(0.07, 0.11, 2.6, 7), PAINT.navy, { p: [x, y + 1.3, z] }),
    part(cylinder(0.2, 0.13, 0.36, 6), "#ffe9a8", { p: [x, y + 2.76, z] }),
    part(cylinder(0.05, 0.27, 0.18, 6), PAINT.navy, { p: [x, y + 3.02, z] }),
  ];
}

/** The two tall frames of the drawbridge, with the chains that lift it, and red and white stripes on its rails. */
function drawbridgeFrames(deck: BridgeSpec): Geo[] {
  const y = bridgeDeckHeight(deck, 0);
  const x = deck.width / 2 + 0.25;
  const parts: Geo[] = [];
  for (const end of [-1, 1]) {
    const s = end * 8.6;
    for (const side of [-1, 1]) {
      parts.push(part(box(1.1, 3.6, 1.6), STONE.mid, { p: [side * (x + 0.35), y - 1.75, s] }));
      parts.push(part(box(0.4, 4.6, 0.4), PAINT.white, { p: [side * x, y + 2.3, s] }));
      parts.push(part(ball(0.26, 1), PAINT.red, { p: [side * x, y + 4.75, s] }));
      parts.push(paint(rod([side * x, y + 4.4, s - end * 0.15], [side * (x - 0.3), y + 0.85, end * 1.2], 0.05, 5), METAL.iron));
      parts.push(part(box(0.44, 0.5, 0.44), PAINT.red, { p: [side * x, y + 1.5, s] }));
      parts.push(part(box(0.44, 0.5, 0.44), PAINT.red, { p: [side * x, y + 3.1, s] }));
    }
    parts.push(part(box(x * 2, 0.36, 0.36), PAINT.white, { p: [0, y + 4.25, s] }));
  }
  return parts;
}

/** One deck, in its own space. */
export function buildDeck(deck: BridgeSpec): Geo {
  const rails = railsOf(deck);
  const half = deck.length / 2;
  const wharf = deck === WHARF_WEST || deck === WHARF_EAST;
  const parts = [...planks(deck), ...legs(deck, wharf ? 4 : 3.4)];
  for (const run of rails.sides) parts.push(...(run.low ? quayEdge(deck, run) : ropeRail(deck, run, deck === DRAWBRIDGE ? PAINT.red : deck === ROCK_BRIDGE ? PAINT.mustard : PAINT.white)));
  if (deck === DRAWBRIDGE) parts.push(...drawbridgeFrames(deck));
  if (wharf) {
    const y = bridgeDeckHeight(deck, 0);
    for (const s of [-half + 0.15, half - 0.15]) {
      parts.push(...lamp(deck.width / 2 - 0.35, y, s), part(box(deck.width - 0.3, 0.1, 0.1), PLANKS.post, { p: [0, y + 0.75, s] }));
      for (const x of [-deck.width / 2 + 0.2, 0]) parts.push(part(cylinder(0.08, 0.09, 0.85, 7), PLANKS.post, { p: [x, y + 0.4, s] }));
    }
  } else if (rails.end) {
    parts.push(...endRope(deck, half - 0.1));
    const landing = LANDINGS[JETTIES.indexOf(deck)];
    // The lamp stands on the side away from the boat, and a life-ring hangs on the rail under it.
    const side = Math.sign(bridgeLocal(deck, landing.boat.x, landing.boat.z).w) || 1;
    parts.push(...lamp(-side * (deck.width / 2 - 0.16), bridgeDeckHeight(deck, half), half - 0.2));
    parts.push(part(torus(0.24, 0.07, 16, 5), RING.body, { p: [-side * (deck.width / 2 - 0.02), bridgeDeckHeight(deck, half) + 0.5, half - 1.2], r: [0, Math.PI / 2, 0] }));
    parts.push(...[0, 1, 2, 3].map((i) => at(part(torus(0.24, 0.074, 4, 5, 0.5), RING.band, { r: [0, 0, (i * Math.PI) / 2] }), { p: [-side * (deck.width / 2 - 0.02), bridgeDeckHeight(deck, half) + 0.5, half - 1.2], r: [0, Math.PI / 2, 0] })));
    // A post on the boat's side to tie up to.
    parts.push(part(cylinder(0.12, 0.14, 0.5, 8), METAL.iron, { p: [side * (deck.width / 2 - 0.3), bridgeDeckHeight(deck, half - 1.6) + 0.25, half - 1.6] }));
  }
  return merge(parts);
}

/** Every deck where it stands, in one piece. */
export function buildDecks(): Geo {
  return merge(BRIDGES.map((deck) => at(buildDeck(deck), { p: [deck.x, 0, deck.z], r: [0, deck.yaw, 0] })));
}

/** A box that holds Milo up or in, in its deck's own space: half its size, its middle, and how far it is tipped along the deck. */
export interface DeckBox {
  half: Vec3;
  middle: Vec3;
  pitch: number;
}

const FLOOR_HALF = 0.15;
/** How many straight pieces an arched deck is walked on in. */
const ARCH_PIECES = 12;
/** How high over the deck what keeps Milo in reaches: higher than he hops. */
const KEEP = 1.15;

/** What holds Milo up on a deck, and what keeps him on it. */
export function deckBoxes(deck: BridgeSpec): DeckBox[] {
  const half = deck.length / 2;
  const pieces = deck.arch ? ARCH_PIECES : 1;
  const step = deck.length / pieces;
  const floor: DeckBox[] = Array.from({ length: pieces }, (_, i) => {
    const s0 = -half + i * step;
    const [y0, y1] = [bridgeDeckHeight(deck, s0), bridgeDeckHeight(deck, s0 + step)];
    const angle = Math.atan2(y1 - y0, step);
    return {
      half: [deck.width / 2, FLOOR_HALF, Math.hypot(step, y1 - y0) / 2 + (deck.arch ? 0.04 : 0)],
      middle: [0, (y0 + y1) / 2 - Math.cos(angle) * FLOOR_HALF, s0 + step / 2 + Math.sin(angle) * FLOOR_HALF],
      pitch: -angle,
    };
  });
  const rails = railsOf(deck);
  const upright = (across: number, wide: number, from: number, to: number): DeckBox => {
    const heights = [from, (from + to) / 2, to].map((s) => bridgeDeckHeight(deck, s));
    const [low, high] = [Math.min(...heights) - 0.1, Math.max(...heights) + KEEP];
    return { half: [wide, (high - low) / 2, (to - from) / 2], middle: [across, (low + high) / 2, (from + to) / 2], pitch: 0 };
  };
  const walls = rails.sides.map((run) => upright(run.across, 0.1, run.from, run.to));
  if (rails.start) walls.push(upright(0, deck.width / 2, -half, -half + 0.2));
  if (rails.end) walls.push(upright(0, deck.width / 2, half - 0.2, half));
  return [...floor, ...walls];
}

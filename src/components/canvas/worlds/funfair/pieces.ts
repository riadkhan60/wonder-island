/**
 * What Lantern Fair's standing games are played with, as painted geometries:
 * the hills, the car and the start of Posy's coaster; Kiri's ball, lamps,
 * rings and chute; Tulip's hoops and numbered pegs; the lever and the ring of
 * Wallace's wheel; and Nina's tiles. Everything stands on y = 0, or lies on it.
 */
import * as THREE from "three";
import { COASTER } from "@/game/logic/coasterHills";
import { PEGS } from "@/game/logic/hoopToss";
import { GREEN } from "@/game/logic/lanternGolf";
import { tileSquares, WHOLE, type TileKind } from "@/game/logic/stageShapes";
import type { RiderId } from "@/game/logic/bigWheel";
import { getWorld } from "@/game/world/worlds";
import { getFriendModel } from "../../characters/friendParts";
import { at, ball, box, cylinder, disc, extrude, madeOf, merge, paint, paintFaces, part, rod, softBox, starShape, torus, tube, twoSided, type Vec3 } from "../../lib/geometry";
import { FRIEND_SIGNS } from "../../lib/palette";
import { flatGlyph } from "../../minigames/glyphs";
import { archShape, bulbs, built, ring, sliceOf, star, stripedPole, type Built } from "./kit";
import { CREAM, GOLD, GREEN as FELT_COLOURS, INSIDE, LAMP, PAINT, PEG_COLOURS, TILE_COLOURS, WOOD } from "./palette";

type Geo = THREE.BufferGeometry;
/** A point seen from above, across and towards Milo. */
type Flat = readonly [x: number, z: number];

const TURN = Math.PI * 2;

// ---------------------------------------------------------------------------
// What several of them share
// ---------------------------------------------------------------------------

/** Triangles that each look one way only, the way their corners go round. */
function faces(triangles: readonly (readonly Vec3[])[]): Geo {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(triangles.flat(2), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A flat shape lying on the ground and looking up, from its outline as it is seen from above. */
function lying(outline: readonly Flat[]): Geo {
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z))));
  geometry.deleteAttribute("uv");
  return at(geometry, { r: [-Math.PI / 2, 0, 0] });
}

/** Writing that stands up and looks along +z, its middle at the origin. */
const standing = (text: string, size: number, colour: string): Geo => paint(at(flatGlyph(text, size, size * 0.1), { r: [Math.PI / 2, 0, 0] }), colour);

/** A number on a round board that looks along +z, its middle at the origin. The rim is painted, or takes the colour it is given. */
function plate(number: number, radius: number, colour: string | null): Geo[] {
  return [
    part(cylinder(radius, radius, 0.08, 16), colour ?? "#ffffff", { r: [Math.PI / 2, 0, 0] }, colour === null ? 1 : 0),
    part(disc(radius * 0.84, 16), CREAM, { r: [Math.PI / 2, 0, 0], p: [0, 0, 0.05] }),
    at(standing(String(number), radius * 1.16, PAINT.plum), { p: [0, 0, 0.06] }),
  ];
}

/** A fat arrow pointing down, its tip on the origin: it hangs over what is picked out. */
export function buildPointer(): Geo {
  const shape = (grow: number) => {
    const s = new THREE.Shape();
    s.moveTo(0, -grow * 1.3);
    for (const [x, y] of [[0.36, 0.38], [0.15, 0.38], [0.15, 0.85], [-0.15, 0.85], [-0.15, 0.38], [-0.36, 0.38]] as const) s.lineTo(x + Math.sign(x) * grow, y + (y > 0.5 ? grow : -grow * 0.4));
    s.closePath();
    return s;
  };
  return merge([part(extrude(shape(0.05), 0.08, 0), PAINT.plum, { p: [0, 0.07, 0] }), part(extrude(shape(0), 0.13, 0), PAINT.sun, { p: [0, 0.07, 0] })]);
}

// ---------------------------------------------------------------------------
// The coaster
// ---------------------------------------------------------------------------

const { pitch, step } = COASTER;
const HALF_PITCH = pitch / 2;
/** How far the middle of a rail is over the ground it runs on, and from the middle of the track. */
export const RAILS = { over: 0.17, out: 0.34, thick: 0.05 } as const;
/** The hills by their height, from one step on. */
export const HILL_COLOURS = [PAINT.violet, PAINT.blue, PAINT.teal, PAINT.leaf, PAINT.sun, PAINT.orange, PAINT.rose] as const;
/** How far out the boards at both sides of the track are. */
const BOARD_OUT = 0.46;
/** The gate over the track at the top of a hill, and the one behind the car at the start: how high it is, for the number that stands on it, and how far to each side it goes. */
export const GATE = { high: 1.5, start: 2.05, back: 1.25, out: 0.64 } as const;

/** How high a hill of so many steps is, `x` metres from its middle. */
const rise = (steps: number, x: number): number => (steps * step * (1 + Math.cos(Math.PI * Math.min(1, Math.abs(x) / HALF_PITCH)))) / 2;

/** Two rails and their sleepers along x, over a line that goes up and down. */
function rails(from: number, to: number, height: (x: number) => number): Geo[] {
  const count = Math.max(2, Math.round((to - from) / 0.4));
  const line = Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
  const parts: Geo[] = [];
  for (const side of [-1, 1]) parts.push(part(tube(line.map((x) => ({ p: [x, height(x) + RAILS.over, side * RAILS.out] as Vec3, r: RAILS.thick })), 5, 1), PAINT.plum));
  // As far from one sleeper to the next on a slope as on the level.
  let since = 0.2;
  for (let i = 1; i <= count; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const up = height(b) - height(a);
    const long = Math.hypot(b - a, up);
    for (let on = 0.44 - since; on < long; on += 0.44) {
      parts.push(part(box(0.13, 0.05, RAILS.out * 2 + 0.26), WOOD.light, { p: [a + ((b - a) * on) / long, height(a) + (up * on) / long + RAILS.over - 0.075, 0], r: [0, 0, Math.atan2(up, b - a)] }));
      since = on - long;
    }
    since = (((since < 0 ? 0 : since) + long) % 0.44 + 0.44) % 0.44;
  }
  return parts;
}

/** A row of corners cut off below and above: what a stripe takes of a board. */
function band(outline: readonly Flat[], low: number, high: number): Flat[] {
  let left = [...outline];
  for (const [sign, limit] of [[1, low], [-1, high]] as const) {
    const next: Flat[] = [];
    left.forEach((a, i) => {
      const b = left[(i + 1) % left.length];
      const [da, db] = [sign * (a[1] - limit), sign * (b[1] - limit)];
      if (da >= 0) next.push(a);
      if (da * db < 0) next.push([a[0] + ((b[0] - a[0]) * da) / (da - db), limit]);
    });
    left = next;
  }
  return left;
}

/** The boards at both sides of the track, cut to the line it runs over and painted in stripes a step high, so that its height can be counted. */
function striped(line: readonly number[], height: (x: number) => number, colour: string): Geo[] {
  const lots: [Vec3[][], Vec3[][]] = [[], []];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const column: Flat[] = [[a, 0], [b, 0], [b, height(b)], [a, height(a)]];
    for (let k = 0; k * step < Math.max(height(a), height(b)) - 1e-6; k++) {
      const piece = band(column, k * step, (k + 1) * step);
      for (let c = 1; c < piece.length - 1; c++) {
        const [p, q, r] = [piece[0], piece[c], piece[c + 1]];
        lots[k % 2].push([[p[0], p[1], BOARD_OUT], [q[0], q[1], BOARD_OUT], [r[0], r[1], BOARD_OUT]], [[r[0], r[1], -BOARD_OUT], [q[0], q[1], -BOARD_OUT], [p[0], p[1], -BOARD_OUT]]);
      }
    }
  }
  return lots.flatMap((lot, i) => (lot.length > 0 ? [paint(faces(lot), i === 0 ? colour : CREAM)] : []));
}

/** Places along the track close enough together for a line through them to look bent. */
const alongTrack = (from: number, to: number): number[] => {
  const count = Math.round((to - from) / 0.25);
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
};

/** A gate over the track, its feet so high up. */
const gate = (x: number, foot: number, high: number): Geo[] => [
  ...[-1, 1].map((side) => part(cylinder(0.05, 0.05, high, 6, true), CREAM, { p: [x, foot + high / 2, side * GATE.out] })),
  part(box(0.12, 0.14, GATE.out * 2 + 0.24), GOLD, { p: [x, foot + high, 0] }),
];

/** The number of a hill, on the round board that stands on its gate. Its rim takes the colour of the hill. */
export const NUMBER_RADIUS = 0.62;
export const buildNumber = (number: number): Geo => merge(plate(number, NUMBER_RADIUS, null).map((g) => at(g, { p: [0, NUMBER_RADIUS, 0] })));

/** A hill so many steps high, from the dip before it to the dip behind it, with the gate for its number at the top. */
export function buildHill(height: number): Geo {
  const over = (x: number) => rise(height, x);
  const colour = HILL_COLOURS[height - 1];
  return merge([...striped(alongTrack(-HALF_PITCH, HALF_PITCH), over, colour), ...rails(-HALF_PITCH, HALF_PITCH, over), ...gate(0, height * step, GATE.high)]);
}

/** How far the start reaches back from where the car waits. */
const START_BACK = 1.7;

/** The start, so many steps high: a level place for the car to wait on, and the way down from it. */
export function buildStart(height: number): Geo {
  const over = (x: number) => rise(height, Math.max(0, x));
  const top = height * step;
  return merge([
    ...striped([-START_BACK, ...alongTrack(0, HALF_PITCH)], over, PAINT.plum),
    ...rails(-START_BACK, HALF_PITCH, over),
    part(box(0.1, top, BOARD_OUT * 2), PAINT.plum, { p: [-START_BACK + 0.05, top / 2, 0] }),
    ...gate(-GATE.back, top, GATE.start),
  ]);
}

/** The station the car comes to rest in: a level bit of track under a striped roof. */
export function buildStation(): Geo {
  const to = 1.9;
  const parts = [...rails(-HALF_PITCH, to, () => 0), part(softBox(0.26, 0.5, 1.0, 0.06, 1), PAINT.rose, { p: [to, 0.3, 0] })];
  for (const x of [-1.1, 1.4]) for (const side of [-1, 1]) parts.push(at(stripedPole(0.055, 2.35, [PAINT.teal, CREAM], 6), { p: [x, 0, side * 0.74] }));
  for (let k = 0; k < 6; k++) parts.push(part(box(0.5, 0.09, 1.86), k % 2 ? CREAM : PAINT.teal, { p: [-1.1 + k * 0.5, 2.4 - Math.abs(k - 2.5) * 0.05, 0] }));
  parts.push(at(star(0.28, PAINT.sun, 0.1), { p: [0.15, 2.72, 0] }));
  return merge(parts);
}

/** How far the golden line round a lit hill keeps from the middle of the rails, and how far out it reaches; the dark line outside it; how far short of the dips it stops; and how far back it stands, behind the boards. */
const OUTLINE = { from: 0.1, to: 0.5, dark: 0.6, short: 0.25, back: -BOARD_OUT - 0.06 } as const;

/**
 * The golden line that shows which hill is meant, or where it belongs: over
 * the rails from one dip to the next, with a dark line outside it, as one of
 * the hills is just as golden, and a kerb along the front of the deck. It
 * keeps the same way off the rails all along, as a ball would that is rolled
 * over them, and stands behind the hills, so that their numbers can be read.
 */
export function buildOutline(height: number): Geo {
  const line = alongTrack(-HALF_PITCH + OUTLINE.short, HALF_PITCH - OUTLINE.short);
  /** How high over the deck a line lies at `x` that keeps so far off the rails. */
  const over = (off: number, x: number): number => {
    const ways = Array.from({ length: 25 }, (_, k) => (Math.PI * k) / 24);
    return Math.max(...ways.map((way) => rise(height, x + Math.cos(way) * off) + RAILS.over + Math.sin(way) * off));
  };
  const band = (from: number, to: number, colour: string): Geo => {
    const triangles: Vec3[][] = [];
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const [p, q, r, s] = ([[a, from], [b, from], [b, to], [a, to]] as const).map(([x, off]): Vec3 => [x, over(off, x), OUTLINE.back]);
      triangles.push([p, q, r], [p, r, s]);
    }
    return paint(faces(triangles), colour);
  };
  return merge([
    band(OUTLINE.from, OUTLINE.to, PAINT.sun),
    band(OUTLINE.to, OUTLINE.dark, PAINT.plum),
    part(box(pitch - OUTLINE.short * 2, 0.3, 0.16), PAINT.sun, { p: [0, 0.15, 0.98] }),
  ]);
}

/** Where Milo sits in the car, over its rails and from its middle. */
export const CAR_SEAT = { up: 0.42, back: 0.18 } as const;

/** The coaster's car on its wheels, facing along +z: a little open tub with a lantern at its front. */
export function buildCar(): { solid: Geo; glow: Geo } {
  const solid: Geo[] = [
    part(softBox(0.92, 0.3, 1.6, 0.1, 1), PAINT.rose, { p: [0, 0.29, 0] }),
    part(softBox(0.98, 0.08, 1.66, 0.03, 1), GOLD, { p: [0, 0.2, 0] }),
    part(softBox(0.9, 0.44, 0.14, 0.05, 1), PAINT.rose, { p: [0, 0.6, -0.72] }),
    part(softBox(0.9, 0.3, 0.14, 0.05, 1), PAINT.rose, { p: [0, 0.52, 0.72] }),
    part(box(0.66, 0.05, 0.6), PAINT.plum, { p: [0, 0.44, -0.28] }),
    at(star(0.15, PAINT.sun, 0.05), { p: [0, 0.31, 0.82] }),
  ];
  for (const x of [-1, 1]) {
    solid.push(part(box(0.09, 0.2, 1.4), CREAM, { p: [x * 0.4, 0.52, 0] }));
    for (const z of [-0.5, 0.5]) solid.push(part(cylinder(0.13, 0.13, 0.09, 10), PAINT.plum, { p: [x * RAILS.out, 0.13, z], r: [0, 0, Math.PI / 2] }));
  }
  return { solid: merge(solid), glow: merge(bulbs([[0, 0.78, 0.72]], 0.13, ["gold"])) };
}

// ---------------------------------------------------------------------------
// The lantern golf
// ---------------------------------------------------------------------------

/** The glowing ball: a little bigger than it rolls, and with a dark rim round it on the felt, so that it is easy to see. */
export const BALL_LOOK = { radius: 0.23 } as const;

export const buildGolfBall = (): Geo =>
  merge([
    paintFaces(at(ball(BALL_LOOK.radius, 2), { p: [0, BALL_LOOK.radius, 0] }), (p) => (Math.abs(p.y - BALL_LOOK.radius) < 0.07 ? LAMP.gold[1] : LAMP.gold[0])),
    part(disc(BALL_LOOK.radius + 0.08, 12), PAINT.plum, { p: [0, 0.008, 0] }),
  ]);

/** A lamp that stands on the wall round the green. Its paper takes the colour it is given. */
export function buildLamp(): Geo {
  return merge([
    madeOf(part(ball(0.21, 1), "#ffffff", { p: [0, 0.29, 0], s: [1, 1.12, 1] }, 1), "lamp"),
    part(cylinder(0.07, 0.1, 0.1, 7), WOOD.dark, { p: [0, 0.05, 0] }),
    part(cylinder(0.05, 0.09, 0.07, 7), WOOD.dark, { p: [0, 0.53, 0] }),
  ]);
}

/** The ring that lies round the lamp that is meant: golden like the line round a lit hill or tile, and with a dark line outside it like theirs. */
export const buildLampRing = (): Geo => merge([part(ring(0.4, 0.64, 0.04, 20), PAINT.sun, { p: [0, 0.06, 0] }), part(ring(0.64, 0.72, 0.04, 20), PAINT.plum, { p: [0, 0.06, 0] })]);

/** The hole: dark, with a pale rim, and a flag beside it that flies clear of the ball. */
export function buildHole(): Geo {
  return merge([
    // Over the rings that are painted on the felt.
    part(disc(0.32, 16), "#33225a", { p: [0, 0.024, 0] }),
    part(ring(0.31, 0.42, 0.03, 16), CREAM, { p: [0, 0.024, 0] }),
    part(rod([0, 0, -0.38], [0, 1.5, -0.38], 0.03, 5), CREAM),
    part(ball(0.06, 0), GOLD, { p: [0, 1.53, -0.38] }),
    paint(twoSided([[[0.02, 1.48, -0.38], [0.02, 0.98, -0.38], [0.72, 1.23, -0.3]]], "each"), PAINT.rose),
  ]);
}

/** The outline of an arrow along +z from `from` to `to`, `grow` bigger all round. */
function arrow(from: number, to: number, half: number, head: number, grow: number): Flat[] {
  const neck = to - head * 1.15;
  return [[-half - grow, from - grow], [half + grow, from - grow], [half + grow, neck - grow], [head + grow * 1.6, neck - grow], [0, to + grow * 1.5], [-head - grow * 1.6, neck - grow], [-half - grow, neck - grow]];
}

/** The arrow from the ball to what it is aimed at, lying on the green and pointing along +z. */
export const buildAimArrow = (): Geo => merge([part(lying(arrow(0.52, 2.3, 0.12, 0.34, 0.06)), PAINT.plum, { p: [0, 0.03, 0] }), part(lying(arrow(0.52, 2.3, 0.12, 0.34, 0)), PAINT.sun, { p: [0, 0.045, 0] })]);

/** One of the dots that show the way the last ball took. */
export const buildDot = (): Geo => part(disc(0.085, 8), "#ffffff", { p: [0, 0.03, 0] });

/** Rings painted on the green, `count` of them a push apart round a place, the first a push outside `inside`; only where there is green to paint. */
export function buildRings(middle: { x: number; z: number }, count: number, inside: number): Geo {
  const wide = 0.036;
  const quads: Vec3[][] = [];
  const onGreen = ([x, , z]: Vec3) => Math.max(Math.abs(x), Math.abs(z)) <= GREEN.half && Math.hypot(x, z) >= GREEN.mill + 0.02;
  for (let k = 1; k <= count; k++) {
    const far = inside + k * GREEN.step;
    const bits = Math.round(24 + far * 14);
    for (let i = 0; i < bits; i++) {
      const corner = (turn: number, r: number): Vec3 => [middle.x + Math.sin(turn) * r, 0, middle.z + Math.cos(turn) * r];
      const [a, b] = [(i / bits) * TURN, ((i + 1) / bits) * TURN];
      const [p, q, r, s] = [corner(a, far - wide), corner(a, far + wide), corner(b, far + wide), corner(b, far - wide)];
      if ([p, q, r, s].every(onGreen)) quads.push([p, q, r], [p, r, s]);
    }
  }
  return paint(faces(quads), FELT_COLOURS.ring);
}

/** The chute of the windmill: a ring round its foot that carries it, and how far it reaches out from the middle. */
export const CHUTE = { round: 1.36, reach: 2.05 } as const;

/** The chute the ball comes out by, looking along +z, on a ring that turns round the foot of the mill. */
export function buildChute(): Geo {
  const wide = 0.27;
  const [from, to] = [1.12, CHUTE.reach];
  const long = to - from;
  return merge([
    at(paintFaces(ring(1.09, CHUTE.round, 0.07, 24), (p) => (sliceOf(p, 24) % 2 ? PAINT.violet : PAINT.plum)), { p: [0, 0.05, 0] }),
    part(box(wide * 2, 0.05, long), PAINT.sun, { p: [0, 0.06, from + long / 2] }),
    part(lying(arrow(from + 0.24, to - 0.08, 0.05, 0.17, 0)), PAINT.plum, { p: [0, 0.09, 0] }),
    ...[-1, 1].map((side) => part(softBox(0.09, 0.24, long, 0.03, 1), PAINT.violet, { p: [side * (wide + 0.04), 0.12, from + long / 2] })),
    // An arch round the mouth it is set before.
    part(extrude(archShape(0.42, 0.78), 0.1, 0.02, 4), GOLD, { p: [0, 0, 1.1] }),
    part(extrude(archShape(0.27, 0.56), 0.1, 0, 4), INSIDE, { p: [0, 0, 1.14] }),
  ]);
}

/** Four bent arrows on the green round the mill, between the ways the chute can look, that show which way it turns: 1 to the right as seen from above. */
export function buildSpin(way: 1 | -1): Geo {
  const parts: Geo[] = [];
  const [inner, outer] = [1.6, 1.78];
  // Drawn turning to the right, which is towards smaller angles; turned over for the other way.
  const place = (angle: number, r: number): Vec3 => [Math.sin(angle * way) * r, 0, Math.cos(angle * way) * r];
  for (const [grow, colour, y] of [[0.05, CREAM, 0.016], [0, PAINT.violet, 0.024]] as const) {
    const triangles: Vec3[][] = [];
    const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3) => triangles.push(...(way === 1 ? [[a, b, c], [a, c, d]] : [[c, b, a], [d, c, a]]));
    for (let k = 0; k < 4; k++) {
      const middle = ((k + 0.5) * TURN) / 4;
      const [tail, neck, tip] = [middle + 0.42 + grow * 0.5, middle - 0.16, middle - 0.46 - grow];
      const bits = 6;
      for (let i = 0; i < bits; i++) {
        const [a, b] = [tail + ((neck - tail) * i) / bits, tail + ((neck - tail) * (i + 1)) / bits];
        quad(place(a, inner - grow), place(b, inner - grow), place(b, outer + grow), place(a, outer + grow));
      }
      const head = [place(neck + grow * 0.4, inner - 0.17 - grow), place(tip, (inner + outer) / 2), place(neck + grow * 0.4, outer + 0.17 + grow)];
      triangles.push(way === 1 ? head : [head[2], head[1], head[0]]);
    }
    parts.push(paint(at(faces(triangles), { p: [0, y, 0] }), colour));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The hoop toss
// ---------------------------------------------------------------------------

/** A hoop, from its middle to the middle of its rope, and how thick that is. */
export const HOOP = { radius: 0.38, thick: 0.12 } as const;
/** The pegs, from the middle of the tent: where along the bench, how far back, how high they begin, and how tall and thick each is. */
export const PEG = { at: [-2.1, -0.7, 0.7, 2.1], z: -0.15, high: 1.16, tall: 1.2, thick: 0.07 } as const;

/** A hoop lying flat. Every other piece of it takes the colour it is given. */
export function buildHoop(): Geo {
  const parts: Geo[] = [];
  for (let k = 0; k < 8; k++) parts.push(part(torus(HOOP.radius, HOOP.thick / 2, 2, 6, TURN / 8), k % 2 ? CREAM : "#ffffff", { r: [Math.PI / 2, 0, (k * TURN) / 8], p: [0, HOOP.thick / 2, 0] }, k % 2 ? 0 : 1));
  return merge(parts);
}

/** The bench in the hoop tent with its four pegs, and before each a board with what a hoop on it counts. */
export function buildPegs(): Built {
  const { z, high, tall, thick } = PEG;
  const solid: Geo[] = [
    part(softBox(5.7, high - 0.06, 0.8, 0.05, 1), WOOD.plain, { p: [0, (high - 0.06) / 2, z] }),
    part(softBox(5.9, 0.1, 0.98, 0.04, 1), WOOD.light, { p: [0, high - 0.05, z] }),
  ];
  PEG.at.forEach((x, i) => {
    solid.push(
      part(cylinder(0.2, 0.26, 0.05, 12), GOLD, { p: [x, high + 0.02, z] }),
      at(stripedPole(thick, tall, [PEG_COLOURS[i], CREAM], 6), { p: [x, high, z] }),
      part(ball(0.1, 0), GOLD, { p: [x, high + tall + 0.04, z] }),
      ...plate(PEGS[i], 0.41, PEG_COLOURS[i]).map((g) => at(g, { p: [x, high - 0.5, z + 0.45] })),
    );
  });
  return built(solid);
}

// ---------------------------------------------------------------------------
// The big wheel
// ---------------------------------------------------------------------------

/** The lever Wallace turns the wheel with, from its hinge in the box up. */
export const buildLever = (): Geo => merge([part(cylinder(0.035, 0.045, 0.95, 7), GOLD, { p: [0, 0.47, 0] }), part(ball(0.12, 1), PAINT.rose, { p: [0, 0.98, 0] })]);

/** A ring that stands round the place somebody is to come to, its middle at the origin. */
export function buildFrame(): Geo {
  const stars = Array.from({ length: 4 }, (_, k) => at(star(0.17, CREAM, 0.05), { p: [Math.sin((k * TURN) / 4) * 1.42, Math.cos((k * TURN) / 4) * 1.42, 0.05] }));
  return merge([part(torus(1.42, 0.055, 32, 4), PAINT.sun), ...stars]);
}

/** A turn drawn round the hub: a bent band for every quarter, and the arrow head at the end of the last. Each lies flat before the wheel, a quarter from the top on to the right, and the head is tipped the way it goes. */
const TURN_BAND = { inner: 2.5, outer: 3.0 } as const;
export function buildQuarter(): Geo {
  const { inner, outer } = TURN_BAND;
  const [from, to] = [0.09, Math.PI / 2 - 0.09];
  const triangles: [Vec3, Vec3, Vec3][] = [];
  const point = (angle: number, r: number): Vec3 => [Math.sin(angle) * r, Math.cos(angle) * r, 0];
  const bits = 8;
  for (let i = 0; i < bits; i++) {
    const [a, b] = [from + ((to - from) * i) / bits, from + ((to - from) * (i + 1)) / bits];
    triangles.push([point(a, inner), point(b, outer), point(a, outer)], [point(a, inner), point(b, inner), point(b, outer)]);
  }
  return paint(twoSided(triangles, "each"), PAINT.sun);
}
export function buildTip(): Geo {
  const middle = (TURN_BAND.inner + TURN_BAND.outer) / 2;
  return paint(twoSided([[[-0.08, middle - 0.62, 0], [0.74, middle, 0], [-0.08, middle + 0.62, 0]]], "each"), PAINT.sun);
}

/** The sign over a friend's cabin: their own face on a round board with a rim of their own colour, so that they are known from far off. */
export const BADGE = { radius: 0.66 } as const;
export function buildBadge(id: RiderId): { solid: Geo; sign: Geo } {
  const model = getFriendModel(getWorld("funfair").npc(id).species);
  const whole = merge([model.body.clone(), model.eyes.clone().translate(...model.rig.eyes)]);
  const eyes = model.rig.eyes[1];
  // From the chin up.
  const head = aboveOnly(whole, eyes - 0.3);
  head.computeBoundingBox();
  const { min, max } = head.boundingBox!;
  const size = (BADGE.radius * 1.56) / Math.max(max.x - min.x, max.y - min.y);
  head.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2).scale(size, size, size * 0.6);
  head.computeVertexNormals();
  return {
    solid: head.translate(0, 0, 0.2),
    sign: merge([
      part(cylinder(BADGE.radius, BADGE.radius, 0.06, 24), FRIEND_SIGNS[id], { r: [Math.PI / 2, 0, 0], p: [0, 0, -0.04] }),
      part(disc(BADGE.radius * 0.86, 24), CREAM, { r: [Math.PI / 2, 0, 0] }),
    ]),
  };
}

/** The faces of a model whose middle is over a height. */
function aboveOnly(geometry: Geo, height: number): Geo {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position } = flat.attributes;
  const kept: number[] = [];
  for (let i = 0; i < position.count; i += 3) if ((position.getY(i) + position.getY(i + 1) + position.getY(i + 2)) / 3 > height) kept.push(i, i + 1, i + 2);
  const out = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(flat.attributes)) {
    const { itemSize } = attribute;
    const values = new Float32Array(kept.length * itemSize);
    kept.forEach((from, to) => {
      for (let k = 0; k < itemSize; k++) values[to * itemSize + k] = attribute.getComponent(from, k);
    });
    out.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
  }
  return out;
}

// ---------------------------------------------------------------------------
// The stage's tiles
// ---------------------------------------------------------------------------

/** From one side of a square to the other. */
export const SQUARE = 1.3;
/** How high a tile is. */
export const TILE_HIGH = 0.13;
/** The outline of each kind as it lies before it is turned, in squares from its far left corner, going round to the right. */
const OUTLINES: Readonly<Record<TileKind, readonly Flat[]>> = {
  two: [[0, 0], [2, 0], [2, 1], [0, 1]],
  three: [[0, 0], [3, 0], [3, 1], [0, 1]],
  four: [[0, 0], [4, 0], [4, 1], [0, 1]],
  corner: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [0, 2]],
  half: [[0, 0], [1, 0], [0, 1]],
};

/** An outline in metres round its own middle, every edge drawn in by so much, or out when that is less than nothing. */
function drawnIn(kind: TileKind, by: number): Flat[] {
  const outline = OUTLINES[kind];
  const [wide, deep] = [Math.max(...outline.map(([x]) => x)), Math.max(...outline.map(([, z]) => z))];
  const points = outline.map(([x, z]): Flat => [(x - wide / 2) * SQUARE, (z - deep / 2) * SQUARE]);
  return points.map((point, i) => {
    const before = points[(i + points.length - 1) % points.length];
    const after = points[(i + 1) % points.length];
    // The way in from an edge, which goes round to the right: to the right of it as well.
    const inwards = (a: Flat, b: Flat): Flat => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
    };
    const [m, n] = [inwards(before, point), inwards(point, after)];
    // Where the two edges at this corner meet once both are drawn in.
    const cross = m[0] * n[1] - m[1] * n[0];
    return [point[0] + (by * (n[1] - m[1])) / cross, point[1] + (by * (m[0] - n[0])) / cross];
  });
}

/** The middle of every square of a tile as it lies before it is turned, and whether it is a whole one. */
function squaresOf(kind: TileKind): { x: number; z: number; whole: boolean }[] {
  const squares = tileSquares(kind, 0);
  const [wide, deep] = [Math.max(...squares.map((s) => s.x)) + 1, Math.max(...squares.map((s) => s.z)) + 1];
  // The middle of a half square is a third of the way in from its corner.
  return squares.map((s) => ({ x: (s.x + (s.part === WHOLE ? 0.5 : 0.31) - wide / 2) * SQUARE, z: (s.z + (s.part === WHOLE ? 0.5 : 0.31) - deep / 2) * SQUARE, whole: s.part === WHOLE }));
}

/** A tile, its middle on the origin: a thick painted board with a star in the middle of every square, and a line from square to square. */
export function buildTile(kind: TileKind): Geo {
  const outline = drawnIn(kind, 0.05);
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const bevel = 0.022;
  const body = part(extrude(shape, TILE_HIGH - bevel * 2, bevel, 1), TILE_COLOURS[kind], { r: [-Math.PI / 2, 0, 0], p: [0, TILE_HIGH / 2, 0] });
  const squares = squaresOf(kind);
  const parts = [body];
  for (const { x, z, whole } of squares) parts.push(part(new THREE.ShapeGeometry(starShape(whole ? 0.27 : 0.16, whole ? 0.14 : 0.085)), CREAM, { r: [-Math.PI / 2, 0, 0], p: [x, TILE_HIGH + 0.006, z] }));
  for (const a of squares) {
    for (const b of squares) {
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      if (dx < -0.01 || dz < -0.01 || Math.abs(dx + dz - SQUARE) > 0.01 || (dx > 0.01 && dz > 0.01)) continue;
      parts.push(part(box(dx > 0.01 ? 0.045 : SQUARE - 0.16, 0.012, dx > 0.01 ? SQUARE - 0.16 : 0.045), PAINT.plum, { p: [a.x + dx / 2, TILE_HIGH + 0.002, a.z + dz / 2] }));
    }
  }
  for (const g of parts) g.deleteAttribute("uv");
  return merge(parts);
}

/** The shape of a tile lying flat on the floor: where the one in Milo's paws would come to lie. */
export const buildPad = (kind: TileKind): Geo => part(lying(drawnIn(kind, 0.1)), "#ffffff", { p: [0, 0.03, 0] });

/** A flat band that follows the outline of a tile, from so far in to so far in, or out when that is less than nothing. */
function lineRound(kind: TileKind, from: number, to: number, up: number, colour: string): Geo {
  const [inner, outer] = [drawnIn(kind, from), drawnIn(kind, to)];
  const triangles: Vec3[][] = [];
  inner.forEach((a, i) => {
    const next = (i + 1) % inner.length;
    const [p, q, r, s] = [outer[i], outer[next], inner[next], a].map(([x, z]): Vec3 => [x, 0, z]);
    triangles.push([p, r, q], [p, s, r]);
  });
  return paint(at(faces(triangles), { p: [0, up, 0] }), colour);
}

/** A band round the outside of a tile, which lights up to show the one to take up, or the place to lay one. */
export const buildRim = (kind: TileKind): Geo => lineRound(kind, 0.045, -0.075, 0.045, PAINT.sun);

/**
 * The line round the tile in hand, and round the place under it: pale next to
 * the tile and dark outside that, so that it is seen over a tile of the very
 * same colour, over the dark holes and over the boards.
 */
export const buildEdge = (kind: TileKind): Geo => merge([lineRound(kind, 0.045, -0.05, 0.03, CREAM), lineRound(kind, -0.05, -0.085, 0.03, PAINT.plum)]);

/** A square of the floor that is missing, or half of one, its far left corner still there: dark, with a pale line round it. */
export function buildSquare(half: boolean): Geo {
  const cut = (by: number): Flat[] => {
    const reach = SQUARE / 2 - by;
    const slant = SQUARE / 2 - by * 2.4;
    return half ? [[-reach, -reach], [slant, -reach], [-reach, slant]] : [[-reach, -reach], [reach, -reach], [reach, reach], [-reach, reach]];
  };
  return merge([part(lying(cut(0)), "#a996dd", { p: [0, 0.01, 0] }), part(lying(cut(0.03)), "#4b3680", { p: [0, 0.018, 0] })]);
}

// ---------------------------------------------------------------------------
// All of them by name
// ---------------------------------------------------------------------------

/** Every kind of thing the five games are played with; each is drawn in one go, however many there are. */
export type PieceKind =
  | `hill-${number}`
  | `start-${number}`
  | `number-${number}`
  | "station"
  | "car"
  | `outline-${number}`
  | "ball"
  | "lamp"
  | "lit-lamp"
  | "hole"
  | "aim"
  | "dot"
  | `rings-${number}`
  | "rings-mill"
  | "chute"
  | "spin-right"
  | "spin-left"
  | "hoop"
  | "lever"
  | "frame"
  | "quarter"
  | "tip"
  | `badge-${RiderId}`
  | `tile-${TileKind}`
  | `pad-${TileKind}`
  | `rim-${TileKind}`
  | `edge-${TileKind}`
  | "square"
  | "half-square"
  | "pointer";

/** What a thing looks like: what is lit by the sun, what glows by itself, and what is always bright but gives no light, for something is to be seen in front of it. */
export interface Piece {
  solid?: Geo;
  glow?: Geo;
  sign?: Geo;
}

/** The rings round a ball are made for where it lies, which is a whole number of tenths of a metre from the middle. */
export const ringsKind = (x: number): PieceKind => `rings-${Math.round(x * 10)}`;
/** How far towards Milo from the middle of the green his ball lies when there are rings round it. */
const TEE = 4.4;

const PLAIN: Partial<Record<PieceKind, () => Piece>> = {
  station: () => ({ solid: buildStation() }),
  car: buildCar,
  ball: () => ({ glow: buildGolfBall() }),
  lamp: () => ({ glow: buildLamp() }),
  "lit-lamp": () => ({ glow: buildLampRing() }),
  hole: () => ({ solid: buildHole() }),
  aim: () => ({ glow: buildAimArrow() }),
  dot: () => ({ glow: buildDot() }),
  "rings-mill": () => ({ glow: buildRings({ x: 0, z: 0 }, 3, GREEN.mill + GREEN.ball) }),
  chute: () => ({ solid: buildChute() }),
  "spin-right": () => ({ glow: buildSpin(1) }),
  "spin-left": () => ({ glow: buildSpin(-1) }),
  hoop: () => ({ solid: buildHoop() }),
  lever: () => ({ solid: buildLever() }),
  frame: () => ({ glow: buildFrame() }),
  quarter: () => ({ glow: buildQuarter() }),
  tip: () => ({ glow: buildTip() }),
  square: () => ({ glow: buildSquare(false) }),
  "half-square": () => ({ glow: buildSquare(true) }),
  pointer: () => ({ glow: buildPointer() }),
};

/** Makes a thing of a kind. */
export function pieceOf(kind: PieceKind): Piece {
  const plain = PLAIN[kind];
  if (plain) return plain();
  const cut = kind.indexOf("-");
  const [what, which] = [kind.slice(0, cut), kind.slice(cut + 1)];
  switch (what) {
    case "hill":
      return { solid: buildHill(Number(which)) };
    case "start":
      return { solid: buildStart(Number(which)) };
    case "number":
      return { solid: buildNumber(Number(which)) };
    case "outline":
      return { glow: buildOutline(Number(which)) };
    case "rings":
      return { glow: buildRings({ x: Number(which) / 10, z: TEE }, 7, 0) };
    case "badge":
      return buildBadge(which as RiderId);
    case "tile":
      return { solid: buildTile(which as TileKind) };
    case "pad":
      return { glow: buildPad(which as TileKind) };
    case "edge":
      return { glow: buildEdge(which as TileKind) };
    default:
      return { glow: buildRim(which as TileKind) };
  }
}

/** How many of a kind there can be at once. */
export function mostOf(kind: PieceKind): number {
  if (kind === "dot") return 48;
  if (kind === "square") return 25;
  if (kind === "hoop") return 10;
  if (kind === "half-square" || kind === "lamp") return 8;
  return 5;
}

/**
 * A model taken apart, to be given another shape: the places where its
 * corners are, and its triangles, each with corners of its own. And more
 * triangles made of them, where they are large.
 */
import * as THREE from "three";
import type { Vec3 } from "../lib/geometry";

export interface Apart {
  /** The places, three numbers each, in metres as the model is drawn. */
  spots: number[];
  /** Which of them are to stay where they are. */
  held: boolean[];
  /** For each place, another of the same piece of the model, or itself: all of a piece lead to the same one (see `pieceOf`). */
  piece: number[];
  /** For each place of a thin cover, such as a cap of snow, the place it lies over and moves with; for any other, itself. */
  under: number[];
  /** The place of each corner, three for a triangle. */
  places: number[];
  /** What each corner carries besides, `wide` numbers each: how it is lit, its colour and so on. */
  carried: number[];
  wide: number;
  /** For each triangle, the one of the model it is cut from. */
  whole: number[];
}

/** What becomes of a corner: it stays where it is, or it is moved; or it is part of something that lies on what is moved. */
export type Goes = "stays" | "moves" | "lies";

/** One thing every corner carries besides its place, and where among the rest it is written down. */
export interface Carried {
  name: string;
  attribute: THREE.BufferAttribute;
  from: number;
}

/** Everything a corner carries besides its place, in the order it is written down. */
export function carriedBy(geometry: THREE.BufferGeometry): Carried[] {
  let from = 0;
  const all: Carried[] = [];
  for (const [name, attribute] of Object.entries(geometry.attributes as Record<string, THREE.BufferAttribute>)) {
    if (name === "position") continue;
    all.push({ name, attribute, from });
    from += attribute.itemSize;
  }
  return all;
}

/** The one place that stands for all of a piece. */
export function pieceOf(piece: number[], place: number): number {
  while (piece[place] !== place) place = piece[place] = piece[piece[place]];
  return place;
}

/** How finely places are told apart, in the model's own measure; and a shift, so that no even number lies just where one ends and the next begins. */
const FINE = 1e4;
const SHIFT = 0.2347;

/** A bit of work: so many corners or triangles, after which the rest may wait for another turn. */
const BIT = 300;

/** So far over a rock, in metres, does a thin cover lie at most: a cap of snow, or a patch of moss, made of the very faces under it. */
const THIN = 0.08;

/** Finds the covers of a model, whose every corner lies close over another corner, and ties them to what is under them. */
function* tied({ spots, piece, under }: Apart, lies: readonly boolean[]): Generator<void, void> {
  const pieces = new Map<number, number[]>();
  for (let place = 0; place < lies.length; place++) {
    const one = pieceOf(piece, place);
    const others = pieces.get(one);
    if (others) others.push(place);
    else pieces.set(one, [place]);
  }
  for (const cover of pieces.values()) {
    if (!cover.every((place) => lies[place])) continue;
    const over = new Set<number>();
    for (const place of cover) {
      let [nearest, near] = [-1, THIN * THIN];
      for (let other = 0; other < lies.length; other++) {
        if (lies[other]) continue;
        const far = (spots[place * 3] - spots[other * 3]) ** 2 + (spots[place * 3 + 1] - spots[other * 3 + 1]) ** 2 + (spots[place * 3 + 2] - spots[other * 3 + 2]) ** 2;
        if (far < near) [nearest, near] = [other, far];
      }
      if (nearest < 0) break;
      over.add(nearest);
    }
    yield;
    const found = [...over];
    if (found.length === cover.length) cover.forEach((place, i) => (under[place] = found[i]));
  }
}

/** The stretch of a model's corners that is seen; there may be more, which only throw its shadow. */
const seenOf = (geometry: THREE.BufferGeometry, total: number): { start: number; count: number } =>
  (geometry.userData.shadow as { seen: { start: number; count: number } } | undefined)?.seen ?? { start: 0, count: total };

/**
 * Takes a model apart. A place is held where any corner that is seen there
 * stays. Without `carried`, only where everything is.
 */
export function* takenApart(
  geometry: THREE.BufferGeometry,
  scale: Readonly<Vec3>,
  goes: (corner: number) => Goes,
  carried: readonly Carried[] = [],
): Generator<void, Apart> {
  const { index } = geometry;
  const { position } = geometry.attributes;
  const total = index ? index.count : position.count;
  const seen = seenOf(geometry, total);
  const apart: Apart = { spots: [], held: [], piece: [], under: [], places: [], carried: [], wide: carried.reduce((sum, { attribute }) => sum + attribute.itemSize, 0), whole: [] };
  const { held, piece, under, places } = apart;
  /** Of which places nothing is known but that they lie on something. */
  const lies: boolean[] = [];
  /** The places found so far whose numbers come to the same, and their numbers. */
  const alike = new Map<number, number[]>();
  const numbers: number[] = [];
  for (let i = 0; i < total; i++) {
    const corner = index ? index.getX(i) : i;
    const [x, y, z] = [position.getX(corner), position.getY(corner), position.getZ(corner)];
    const [a, b, c] = [Math.round(x * FINE + SHIFT), Math.round(y * FINE + SHIFT), Math.round(z * FINE + SHIFT)];
    const sum = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791);
    const same = alike.get(sum);
    let place = same?.find((one) => numbers[one * 3] === a && numbers[one * 3 + 1] === b && numbers[one * 3 + 2] === c) ?? -1;
    if (place < 0) {
      place = held.length;
      if (same) same.push(place);
      else alike.set(sum, [place]);
      numbers.push(a, b, c);
      apart.spots.push(x * scale[0], y * scale[1], z * scale[2]);
      held.push(false);
      piece.push(place);
      under.push(place);
      lies.push(true);
    }
    const how = goes(corner);
    if (how === "stays" && i >= seen.start && i < seen.start + seen.count) held[place] = true;
    if (how !== "lies") lies[place] = false;
    places.push(place);
    for (const { attribute } of carried) for (let k = 0; k < attribute.itemSize; k++) apart.carried.push(attribute.getComponent(corner, k));
    if (i % 3 !== 2) continue;
    apart.whole.push((i - 2) / 3);
    piece[pieceOf(piece, places[i - 1])] = pieceOf(piece, place);
    piece[pieceOf(piece, places[i - 2])] = pieceOf(piece, place);
    if (i % BIT === BIT - 1) yield;
  }
  yield* tied(apart, lies);
  return apart;
}

/**
 * Puts a corner in the middle of every edge longer than `finest` and cuts the
 * triangles there. Whether an edge is cut hangs on its two ends alone, so the
 * triangles on both sides of it are cut alike, and no crack opens; one with
 * both ends held is left whole, as whatever else is there may share it. A
 * cover is cut just where what is under it is. What a new corner carries is halfway between the two, but for `names`: numbers
 * that are no measure, such as what it is made of, are those of one of them.
 */
export function* split(model: Apart, finest: number, names?: Carried): Generator<void, Apart> {
  const { wide } = model;
  const spots = model.spots.slice();
  const held = model.held.slice();
  const piece = model.piece.slice();
  const under = model.under.slice();
  const cut: Apart = { spots, held, piece, under, places: [], carried: [], wide, whole: [] };
  const limit = finest * finest;
  const [first, last] = names ? [names.from, names.from + names.attribute.itemSize] : [0, 0];
  const across = (a: number, b: number): number => (spots[a * 3] - spots[b * 3]) ** 2 + (spots[a * 3 + 1] - spots[b * 3 + 1]) ** 2 + (spots[a * 3 + 2] - spots[b * 3 + 2]) ** 2;
  /** The place in the middle of each cut edge, by its two ends. */
  const middles = new Map<number, number>();
  const middle = (a: number, b: number): number => {
    const edge = Math.min(a, b) * 0x4000000 + Math.max(a, b);
    let place = middles.get(edge);
    if (place === undefined) {
      place = held.length;
      middles.set(edge, place);
      for (let k = 0; k < 3; k++) spots.push((spots[a * 3 + k] + spots[b * 3 + k]) / 2);
      held.push(false);
      piece.push(a);
      under.push(place);
    }
    return place;
  };
  /** The six corners there may be of a triangle, its own and after them the middles of its edges: the place of each, and the two corners it lies between. */
  const place = [0, 0, 0, 0, 0, 0];
  const one = [0, 0, 0, 0, 0, 0];
  const other = [0, 0, 0, 0, 0, 0];
  const take = (corner: number) => {
    const [a, b] = [one[corner] * wide, other[corner] * wide];
    cut.places.push(place[corner]);
    for (let k = 0; k < wide; k++) cut.carried.push(k >= first && k < last ? model.carried[a + k] : (model.carried[a + k] + model.carried[b + k]) / 2);
  };
  const triangle = (a: number, b: number, c: number, whole: number) => {
    take(a);
    take(b);
    take(c);
    cut.whole.push(whole);
  };
  for (let t = 0; t < model.whole.length; t++) {
    if (t % BIT === BIT - 1) yield;
    const from = model.whole[t];
    let [cuts, turn] = [0, 0];
    for (let k = 0; k < 3; k++) {
      const [a, b] = [t * 3 + k, t * 3 + ((k + 1) % 3)];
      const [here, there] = [model.places[a], model.places[b]];
      place[k] = here;
      one[k] = other[k] = a;
      const [low, next] = [under[here], under[there]];
      if ((held[low] && held[next]) || across(low, next) <= limit) continue;
      cuts++;
      turn += k;
      place[k + 3] = middle(here, there);
      if (low !== here) under[place[k + 3]] = middle(low, next);
      // The triangle on the other side of the edge begins with the same end of it.
      [one[k + 3], other[k + 3]] = here < there ? [a, b] : [b, a];
    }
    if (cuts === 0) triangle(0, 1, 2, from);
    if (cuts === 1) {
      const [a, b, c] = [turn, (turn + 1) % 3, (turn + 2) % 3];
      triangle(a, a + 3, c, from);
      triangle(a + 3, b, c, from);
    }
    if (cuts === 2) {
      // The edge that stays whole is the one from the third corner to the first.
      const a = (4 - turn) % 3;
      const [b, c] = [(a + 1) % 3, (a + 2) % 3];
      triangle(a + 3, b, b + 3, from);
      // What is left has four sides, and is cut across where it is narrower.
      if (across(under[place[a]], under[place[b + 3]]) < across(under[place[a + 3]], under[place[c]])) {
        triangle(a, a + 3, b + 3, from);
        triangle(a, b + 3, c, from);
      } else {
        triangle(a, a + 3, c, from);
        triangle(a + 3, b + 3, c, from);
      }
    }
    if (cuts === 3) {
      triangle(0, 3, 5, from);
      triangle(3, 1, 4, from);
      triangle(5, 4, 2, from);
      triangle(3, 4, 5, from);
    }
  }
  return cut;
}

/**
 * Who wants a rock made rugged, and the making of it. Everything an island
 * draws asks here for the rock it has in it, and gets it when it is made, a
 * few milliseconds of work at a time, one after the other. How fine all of
 * them are cut is settled together, once it is known who asked: as fine as
 * the island has room for, and no finer.
 */
import type * as THREE from "three";
import type { WorldId } from "@/game/world/types";
import { workFor } from "../lib/background";
import type { Vec3 } from "../lib/geometry";
import { afterArrival } from "./afterArrival";
import { split, takenApart, type Apart } from "./apart";
import type { Standing } from "./dents";
import { roomFor } from "./room";
import { goesOf, roughened } from "./rugged";

export interface Wish extends Standing {
  geometry: THREE.BufferGeometry;
  world: WorldId;
  strength: 1 | 2;
  /** How many of it are drawn, and how many of those once more for their shadows, at the most. */
  copies: number;
  shaded: number;
  /** Is given what was made, once it is. */
  take: (rugged: THREE.BufferGeometry) => void;
}

/** How much of an island's room is taken, and how often an edge is halved at most. */
const CUTS = { 1: { share: 0.5, rounds: 1 }, 2: { share: 1, rounds: 3 } } as const;
/** How long the edges of a loose rock may stay, in metres: the first of these for which there is room. */
const FINEST: readonly number[] = [0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.8, 0.9, 1, 1.12, 1.25, 1.4, 1.6, 1.8, 2, 2.3, 2.6, 3, 3.4];
/** How thick a loose rock is, in metres. What is thicker is seen from further off, and its edges may stay longer. */
const LOOSE = 2.7;
/** So many milliseconds of work are done in one turn. */
const TURN = 3;

interface Asked extends Wish {
  /** How many triangles it adds to the picture. */
  cost: number;
  made: THREE.BufferGeometry | null;
  gone: boolean;
}

const waiting: Asked[] = [];
let working = false;
/** How many triangles have been added to the picture by all who have theirs. */
let added = 0;

const BUILT: Readonly<Vec3> = [1, 1, 1];

/** How thick the rock of a model is: the less of its width and its depth. */
function thickness({ spots, held }: Apart): number {
  let [left, right, back, front] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < held.length; i++) {
    if (held[i]) continue;
    left = Math.min(left, spots[i * 3]);
    right = Math.max(right, spots[i * 3]);
    back = Math.min(back, spots[i * 3 + 2]);
    front = Math.max(front, spots[i * 3 + 2]);
  }
  return Math.max(0, Math.min(right - left, front - back));
}

/** How long the edges of a rock so thick may stay, where those of a loose one may be `finest`. */
export const finestFor = (finest: number, thick: number): number => finest * Math.sqrt(Math.max(1, thick) / LOOSE);

/** How many triangles more a model has once its edges are no longer than `finest`, or were halved so many times over. */
function* grown(model: Apart, finest: number, rounds: number): Generator<void, number> {
  let now = model;
  for (let i = 0; i < rounds; i++) {
    const before = now.whole.length;
    now = yield* split(now, finest);
    if (now.whole.length === before) break;
  }
  return now.whole.length - model.whole.length;
}

/** Settles how fine all of these are cut: the length an edge may keep for each, and what that costs. */
function* shared(asked: readonly Asked[]): Generator<void, number[]> {
  const [{ world, strength }] = asked;
  const { share, rounds } = CUTS[strength];
  const left = share * roomFor(world, "rocks") - added;
  const models: Apart[] = [];
  for (const one of asked) models.push(yield* takenApart(one.geometry, one.scale ?? BUILT, goesOf(one.geometry)));
  const thick = models.map(thickness);
  // The finer, the more of them: halfway between what is too much and what is not, until these are next to each other.
  let [enough, tooFine] = [FINEST.length, -1];
  let costs = asked.map(() => 0);
  while (enough - tooFine > 1) {
    const middle = (enough + tooFine) >> 1;
    const tried: number[] = [];
    let sum = 0;
    for (let i = 0; i < asked.length && sum <= left; i++) {
      tried.push((asked[i].copies + asked[i].shaded) * (yield* grown(models[i], finestFor(FINEST[middle], thick[i]), rounds)));
      sum += tried[i];
    }
    if (sum <= left) [enough, costs] = [middle, tried];
    else tooFine = middle;
  }
  asked.forEach((one, i) => (one.cost = costs[i]));
  return thick.map((one) => (enough < FINEST.length ? finestFor(FINEST[enough], one) : Infinity));
}

/** The same, unless all of them have gone before it is done. */
function* sharedWhileAsked(asked: readonly Asked[]): Generator<void, number[] | null> {
  const sums = shared(asked);
  while (asked.some(({ gone }) => !gone)) {
    const { done, value } = sums.next();
    if (done) return value;
    yield;
  }
  return null;
}

function* serve(): Generator<void, void> {
  try {
    while (waiting.length) {
      // Everybody who has asked by now: an island asks all at once.
      const asked = waiting.splice(0);
      const finest = yield* sharedWhileAsked(asked.filter(({ gone }) => !gone));
      if (!finest) continue;
      for (const [i, one] of asked.entries()) {
        if (one.gone) continue;
        const rugged = yield* roughened(one.geometry, { ...one, finest: finest[i], rounds: CUTS[one.strength].rounds });
        if (one.gone) continue;
        one.made = rugged;
        added += one.cost;
        one.take(rugged);
        yield;
      }
    }
  } finally {
    // Also if something went wrong with one of them: whoever asks next is served all the same.
    working = false;
  }
}

/** Asks for a model with its rock made rugged. Gives a way to give it back, or to want it no longer. */
export function ask(wish: Wish): () => void {
  const asked: Asked = { ...wish, cost: 0, made: null, gone: false };
  waiting.push(asked);
  if (!working) {
    working = true;
    const work = serve();
    afterArrival(() => workFor(work, TURN));
  }
  return () => {
    if (asked.gone) return;
    asked.gone = true;
    if (!asked.made) return;
    asked.made.dispose();
    added -= asked.cost;
  };
}

/**
 * The trees of an island that have leaves, and which of these are drawn. All
 * leaves of all trees are one mesh. What it draws is a list: so many cards at
 * a time, of one tree, from its first ones on. The list is written anew for
 * every picture, with the trees that are in it, the near ones with all their
 * leaves and the far ones with few, and nothing is made for that.
 */
import * as THREE from "three";
import { CARD_NUMBERS, RUN, type Leaves } from "./leafPoints";

/** A model with leaves and where its copies stand: sixteen numbers of a matrix and three of a colour for each. */
export interface Stand {
  leaves: Leaves;
  count: number;
  matrices: ArrayLike<number>;
  /** White where there are none. */
  colors?: ArrayLike<number>;
  /** Whether it sways in the wind and parts for Milo. */
  sways: boolean;
}

/** How far trees have leaves: all of them up to `full` metres from the eye, none from `last` on; and on an island with little room only a share of them, `thin`. */
export interface Reach {
  full: number;
  last: number;
  thin: number;
}

/** For each strength of the upgrade. */
export const REACH = {
  1: { full: 6, last: 20, thin: 1 },
  2: { full: 18, last: 42, thin: 1 },
} as const satisfies Record<1 | 2, Reach>;

/** How far trees have leaves that throw a shadow of their own: only the nearest few, and only so many as the edge of a shadow needs. */
export const SHADE = { full: 12, last: 26, thin: 0.25 } as const satisfies Reach;

/** How fast leaves grow fewer with the distance. */
export const FALL = 1.3;
/** The last leaves go over so many metres. */
export const LAST = 10;
/** A card grows from nothing to its size while so much more of the tree's leaves come. */
export const GROWS = 0.14;

/** The share of its leaves that a tree so far from the eye has. */
export function shareAt(distance: number, { full, last, thin }: Reach): number {
  const t = Math.min(1, Math.max(0, (distance - last + LAST) / LAST));
  return thin * Math.min(1, (full / Math.max(distance, 0.1)) ** FALL) * (1 - t * t * (3 - 2 * t));
}

/** A tree is told to the shader by so many texels: the three rows of its matrix, its colour and whether it sways, and the middle of its crown. */
export const TREE_TEXELS = 5;

/** What the picture needs to know of a tree: the middle of its crown, how far that reaches, and its cards among those of all models. */
const TREE = 6;

export interface Grove {
  /** The cards of all models, one behind the other. */
  cards: Float32Array;
  /** How many trees there are; each part of a long hedge is one. */
  count: number;
  texels: Float32Array;
  trees: Float32Array;
}

export function groveOf(stands: readonly Stand[]): Grove {
  const total = stands.reduce((sum, { leaves }) => sum + leaves.cards.length, 0);
  const count = stands.reduce((sum, stand) => sum + stand.count * stand.leaves.parts.length, 0);
  const cards = new Float32Array(total);
  const texels = new Float32Array(count * TREE_TEXELS * 4);
  const trees = new Float32Array(count * TREE);
  const matrix = new THREE.Matrix4();
  const middle = new THREE.Vector3();
  let from = 0;
  let tree = 0;
  for (const { leaves, count: copies, matrices, colors, sways } of stands) {
    cards.set(leaves.cards, from);
    for (let copy = 0; copy < copies; copy++) {
      const e = matrix.fromArray(matrices, copy * 16).elements;
      for (const { x, y, z, radius, first, count: own } of leaves.parts) {
        middle.set(x, y, z).applyMatrix4(matrix);
        const color = colors ? [colors[copy * 3], colors[copy * 3 + 1], colors[copy * 3 + 2]] : [1, 1, 1];
        texels.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14], ...color, sways ? 1 : 0, middle.x, middle.y, middle.z, 0], tree * TREE_TEXELS * 4);
        trees.set([middle.x, middle.y, middle.z, radius * matrix.getMaxScaleOnAxis(), from / CARD_NUMBERS + first, own], tree * TREE);
        tree++;
      }
    }
    from += leaves.cards.length;
  }
  return { cards, count, texels, trees };
}

/** How far leaves stand out of the round about a tree at the most, in metres. */
const EDGE = 0.4;

/** So many runs hold the leaves of a tree that have begun to grow, and those that are about to. */
const runsOf = (count: number, share: number): number => (share > 0 ? Math.ceil((count * Math.min(1, share * (1 + GROWS))) / RUN) : 0);

/**
 * The same grove with only those cards that are ever on a list, now that it is
 * known how far its trees have leaves: on a crowded island, and on a phone
 * most of all, that is a part of them.
 */
export function cutTo(grove: Grove, { thin }: Reach): Grove {
  const trees = grove.trees.slice();
  /** Where the cards of each part of a model begin from now on, by where they began. */
  const begins = new Map<number, number>();
  const kept: Float32Array[] = [];
  let all = 0;
  for (let at = 4; at < trees.length; at += TREE) {
    const first = trees[at];
    if (!begins.has(first)) {
      const own = grove.cards.subarray(first * CARD_NUMBERS, (first + runsOf(trees[at + 1], thin) * RUN) * CARD_NUMBERS);
      begins.set(first, all / CARD_NUMBERS);
      kept.push(own);
      all += own.length;
    }
    trees[at] = begins.get(first)!;
  }
  const cards = new Float32Array(all);
  let to = 0;
  for (const own of kept) {
    cards.set(own, to);
    to += own.length;
  }
  return { ...grove, cards, trees };
}

/** The runs every tree in the picture would have. */
function wanted({ count, trees }: Grove, eye: THREE.Vector3, { planes }: THREE.Frustum, reach: Reach, take: (tree: number, first: number, runs: number) => void): void {
  for (let tree = 0; tree < count; tree++) {
    const at = tree * TREE;
    const x = trees[at];
    const y = trees[at + 1];
    const z = trees[at + 2];
    const radius = trees[at + 3] + EDGE;
    // `Math.hypot` would leave its numbers behind in memory, for every tree of every picture.
    const distance = Math.sqrt((x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2);
    if (distance >= reach.last) continue;
    let seen = true;
    for (let i = 0; i < 6 && seen; i++) {
      const { normal, constant } = planes[i];
      seen = normal.x * x + normal.y * y + normal.z * z + constant > -radius;
    }
    if (seen) take(tree, trees[at + 4], runsOf(trees[at + 5], shareAt(distance, reach)));
  }
}

/**
 * Writes the list for one picture into `runs`: for each run of cards the
 * number of the tree and the first card. `seen` is what the camera or the sun
 * has in its picture, and `eye` always the camera.
 */
export function listed(runs: Float32Array, grove: Grove, eye: THREE.Vector3, seen: THREE.Frustum, reach: Reach): { count: number; changed: boolean } {
  const room = runs.length / 2;
  let all = 0;
  wanted(grove, eye, seen, reach, (_, __, many) => {
    all += many;
  });
  let count = 0;
  let changed = false;
  wanted(grove, eye, seen, reach, (tree, first, many) => {
    const some = all > room ? Math.floor((many * room) / all) : many;
    for (let i = 0; i < some; i++, count++) {
      const card = first + i * RUN;
      if (runs[count * 2] === tree && runs[count * 2 + 1] === card) continue;
      runs[count * 2] = tree;
      runs[count * 2 + 1] = card;
      changed = true;
    }
  });
  return { count, changed };
}

/** A place to look from every so many metres, and so many ways to look from each. */
const APART = 5;
const WAYS = 24;
/** Half of what a wide picture shows from side to side, as an angle: a phone on its side. */
const HALF_WIDE = 0.8;
/** The sun's picture reaches so far round about, taken as a circle, in metres. */
const SUNLIT = 46;

/** The most cards in any picture, from wherever among the trees and whichever way it is taken, with those that throw shadows. */
export function* heaviest({ count, trees }: Grove, reach: Reach, shade: Reach | null): Generator<void, number> {
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  for (let tree = 0; tree < count; tree++) box.expandByPoint(point.fromArray(trees, tree * TREE));
  const ways = new Float32Array(WAYS);
  let worst = 0;
  for (let x = box.min.x - APART; x <= box.max.x + APART; x += APART) {
    for (let z = box.min.z - APART; z <= box.max.z + APART; z += APART) {
      ways.fill(0);
      let dark = 0;
      for (let tree = 0; tree < count; tree++) {
        const at = tree * TREE;
        const [dx, dz, radius] = [trees[at] - x, trees[at + 2] - z, trees[at + 3] + EDGE];
        const away = Math.hypot(dx, dz);
        // Between two places it is half that way nearer.
        const near = Math.max(0, away - APART / 2);
        const runs = runsOf(trees[at + 5], shareAt(near, reach));
        if (runs === 0) continue;
        if (shade && away < SUNLIT) dark += runsOf(trees[at + 5], shareAt(near, shade));
        const wide = away > radius ? HALF_WIDE + Math.asin(radius / away) : Math.PI;
        const middle = Math.atan2(dx, dz);
        for (let way = 0; way < WAYS; way++) {
          const apart = Math.abs((((way * Math.PI * 2) / WAYS - middle + Math.PI * 5) % (Math.PI * 2)) - Math.PI);
          if (apart < wide) ways[way] += runs;
        }
      }
      worst = Math.max(worst, (Math.max(...ways) + dark) * RUN);
    }
    yield;
  }
  return worst;
}

/** What share of their leaves the trees of an island may have, so that these stay within its room in any picture: with `shade`, those that throw shadows as well. Work for `lib/background.ts`. */
export function* roomy(grove: Grove, reach: Reach, shade: Reach | null, room: number): Generator<void, number> {
  let share = 1;
  for (let i = 0; i < 4 && grove.count > 0; i++) {
    const worst = yield* heaviest(grove, thinner(reach, share), shade && thinner(shade, share));
    if (worst <= room) break;
    share *= Math.max(0.2, (room / worst) * 0.98);
  }
  return share;
}

export const thinner = (reach: Reach, share: number): Reach => ({ ...reach, thin: reach.thin * share });

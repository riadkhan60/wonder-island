/**
 * Where everybody goes in Friendship Field: round Milo when he stands, two by
 * two behind him in a line, and in a heart, a star or a smiling face with him
 * in the middle. The small ones are near him and the tall ones further out,
 * so that he can always be seen among them.
 *
 * All places are as seen from above: x to the right, z down the picture.
 */
import { TAU } from "@/game/core/math";
import { hashString } from "@/game/core/rng";
import { WORLD_IDS, type Point2 } from "@/game/world/types";
import { Apart } from "./apart";
import type { Passenger } from "./cast";
import { PHOTO_PLACES } from "./photo";
import { sizeOf } from "./sizes";

/** Somebody of the crowd, as far as finding room for them goes. */
export interface Body {
  who: Passenger;
  /** How much room they need round their middle. */
  radius: number;
  tall: number;
  /** A number of their own from 0 to 1, so that no two of them do everything alike. */
  own: number;
}

function bodyOf(who: Passenger): Body {
  const { wide, long, tall } = sizeOf(who);
  return { who, radius: 0.36 * (wide + long), tall, own: (hashString(who.id) % 997) / 997 };
}

/** How far out they like to be, so to speak: tall ones further, but not strictly so. */
const rank = ({ tall, own }: Body): number => tall + 0.5 * own;

/** Everybody who follows on foot, from those nearest to Milo to those furthest off; and the dragonflies, who follow in the air. */
export const WALKERS: readonly Body[] = PHOTO_PLACES.filter((place) => !place.flies)
  .map((place) => bodyOf(place.who))
  .sort((a, b) => rank(a) - rank(b));
export const FLIERS: readonly Body[] = PHOTO_PLACES.filter((place) => place.flies).map((place) => bodyOf(place.who));

export const RADII = Float64Array.from(WALKERS, (body) => body.radius);

export interface Place extends Point2 {
  /** In a ring dance: the how-manieth ring from the middle. */
  ring?: number;
}

// ---------------------------------------------------------------------------
// Round Milo
// ---------------------------------------------------------------------------

/** How much room is left round Milo, up to how much more some of them leave, and how loosely everybody stands: so much wider than they are. */
const ROUND = { clearing: 1.45, shy: 0.35, loose: 1.09 } as const;

interface Ring {
  from: number;
  to: number;
  far: number;
}

/** They stand in rings, as many in each as have room. Who is in which does not depend on where they come from. */
const RINGS: readonly Ring[] = (() => {
  const rings: Ring[] = [];
  let edge: number = ROUND.clearing;
  for (let from = 0; from < WALKERS.length; ) {
    let [to, widest, needed] = [from, 0, 0];
    while (to < WALKERS.length) {
      const wider = Math.max(widest, RADII[to]);
      const more = needed + 2 * RADII[to] * ROUND.loose;
      if (to > from && more > TAU * (edge + wider)) break;
      [widest, needed] = [wider, more];
      to++;
    }
    rings.push({ from, to, far: edge + widest });
    edge += 2 * widest;
    from = to;
  }
  return rings;
})();

/** How far round the ring from one to the next, for those in it in this order: so much room for each, and an even share of what is left over. */
function spaced(order: readonly number[], far: number): number[] {
  const needed = order.reduce((sum, i) => sum + 2 * RADII[i] * ROUND.loose, 0);
  const spare = Math.max(0, TAU * far - needed) / order.length;
  let at = 0;
  return order.map((i) => {
    const width = (2 * RADII[i] * ROUND.loose + spare) / far;
    at += width;
    return at - width / 2;
  });
}

const apart = new Apart(RADII);
/** How far they stand off the ring they belong to, and how often they shuffle until everybody has room. */
const LOOSE = { off: 0.5, shuffles: 24 } as const;

/**
 * Where everybody is to stand round Milo: in the ring that is theirs, on the
 * side from which they come, and so that they look as if they had just come
 * together, not as if they had been lined up. `keep` moves whoever would
 * stand in the sea or in the balloon to where they can.
 */
export function ringPlaces(from: readonly Point2[], milo: Point2, keep?: (x: Float64Array, z: Float64Array) => void): Place[] {
  const x = new Float64Array(WALKERS.length);
  const z = new Float64Array(WALKERS.length);
  for (const ring of RINGS) {
    const way = (i: number) => Math.atan2(from[i].x - milo.x, from[i].z - milo.z);
    const order = Array.from({ length: ring.to - ring.from }, (_, k) => ring.from + k).sort((a, b) => way(a) - way(b) || a - b);
    // Begin after the widest gap: whoever stands on either side of it closes it from there, and nobody goes right round.
    let [start, widest] = [0, -1];
    order.forEach((i, k) => {
      const before = order[(k + order.length - 1) % order.length];
      const gap = k === 0 ? way(i) - way(before) + TAU : way(i) - way(before);
      if (gap > widest) [start, widest] = [k, gap];
    });
    const round = order.map((_, k) => order[(start + k) % order.length]);
    const angles = spaced(round, ring.far);
    let [sin, cos] = [0, 0];
    round.forEach((i, k) => {
      sin += Math.sin(way(i) - angles[k]);
      cos += Math.cos(way(i) - angles[k]);
    });
    const turn = Math.atan2(sin, cos);
    round.forEach((i, k) => {
      const far = ring.far + LOOSE.off * (WALKERS[i].own - 0.5);
      x[i] = milo.x + far * Math.sin(angles[k] + turn);
      z[i] = milo.z + far * Math.cos(angles[k] + turn);
    });
  }
  for (let i = 0; i < LOOSE.shuffles; i++) {
    clear(x, z, milo);
    keep?.(x, z);
    apart.push(x, z, 1);
  }
  clear(x, z, milo);
  return WALKERS.map((_, i) => ({ x: x[i], z: z[i] }));
}

/** Nobody steps into Milo's clearing. */
function clear(x: Float64Array, z: Float64Array, milo: Point2): void {
  for (let i = 0; i < x.length; i++) {
    const [dx, dz] = [x[i] - milo.x, z[i] - milo.z];
    const far = Math.hypot(dx, dz) || 1e-6;
    const least = ROUND.clearing + ROUND.shy * WALKERS[i].own + RADII[i];
    if (far < least) {
      x[i] = milo.x + (dx / far) * least;
      z[i] = milo.z + (dz / far) * least;
    }
  }
}

// ---------------------------------------------------------------------------
// In a line
// ---------------------------------------------------------------------------

/** How far behind Milo the first pair is, and how much room is between one pair and the next. */
const LINE = { first: 1.35, between: 0.1, beside: 0.05 } as const;

export interface RowPlace {
  /** How far behind Milo, along the very way he went. */
  behind: number;
  /** How far to the right of that way, or to the left below 0. */
  side: number;
}

/** Everybody two by two: island after island, in the order in which Milo met them, the friends first and their little ones behind. */
export function rowsBehind(): RowPlace[] {
  const place = ({ who }: Body): number => 2 * WORLD_IDS.indexOf(who.world) + (who.kind === "little" ? 1 : 0);
  const order = WALKERS.map((body, i) => ({ i, at: place(body) })).sort((a, b) => a.at - b.at || a.i - b.i);
  const rows: RowPlace[] = WALKERS.map(() => ({ behind: 0, side: 0 }));
  let [behind, before]: [number, number] = [LINE.first, 0];
  for (let k = 0; k < order.length; k += 2) {
    const pair = order.slice(k, k + 2).map((one) => one.i);
    const widest = Math.max(...pair.map((i) => RADII[i]));
    behind += before + widest + (k > 0 ? LINE.between : 0);
    pair.forEach((i, n) => (rows[i] = { behind, side: (n === 0 ? -1 : 1) * (RADII[i] + LINE.beside) }));
    before = widest;
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

export type ShapeName = "heart" | "star" | "smile" | "dance";

/** A closed line round a shape, once round from the first corner, in a measure of its own; and the corners in it, where somebody has to stand for the corner to be seen. */
interface Outline {
  points: readonly Point2[];
  corners: readonly number[];
}

/** How finely an outline is drawn from corner to corner. */
const FINE = 120;

const HEART: Outline = {
  // From the dip at the top round by the right to the point at the bottom and back. Milo stands a little below the dip's height.
  points: Array.from({ length: 2 * FINE }, (_, i) => {
    const t = (i / (2 * FINE)) * TAU;
    return { x: 16 * Math.sin(t) ** 3, z: -(13 * Math.cos(t) - 5.8 * Math.cos(2 * t) - 2.4 * Math.cos(3 * t) - 1.4 * Math.cos(4 * t)) - 2 };
  }),
  corners: [0, FINE],
};

/** How deep the star is cut between its points: so far from the middle, the points being at 1. */
const CUT = 0.54;
const STAR: Outline = {
  points: Array.from({ length: 10 * FINE }, (_, i) => {
    const [edge, t] = [Math.floor(i / FINE), (i % FINE) / FINE];
    const corner = (k: number) => {
      const [far, way] = [k % 2 === 0 ? 1 : CUT, Math.PI + (k / 10) * TAU];
      return { x: far * Math.sin(way), z: far * Math.cos(way) };
    };
    const [a, b] = [corner(edge), corner(edge + 1)];
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
  }),
  corners: Array.from({ length: 10 }, (_, k) => k * FINE),
};

/** How close they stand in a shape: closer than round Milo, so that it has a clear edge. */
const TIGHT = 1.03;

/** A stretch of an outline from one corner to the next: its points and how far along it each of them is. */
interface Stretch {
  points: readonly Point2[];
  along: readonly number[];
  long: number;
}

function stretches({ points, corners }: Outline): Stretch[] {
  return corners.map((from, k) => {
    const to = k + 1 < corners.length ? corners[k + 1] : points.length;
    const part = Array.from({ length: to - from + 1 }, (_, i) => points[(from + i) % points.length]);
    const along = [0];
    for (let i = 1; i < part.length; i++) along.push(along[i - 1] + Math.hypot(part[i].x - part[i - 1].x, part[i].z - part[i - 1].z));
    return { points: part, along, long: along[along.length - 1] };
  });
}

/** The point so far along a stretch. */
function pointAlong({ points, along }: Stretch, far: number): Point2 {
  let i = 1;
  while (i < along.length - 1 && along[i] < far) i++;
  const t = (far - along[i - 1]) / (along[i] - along[i - 1] || 1);
  return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * t, z: points[i - 1].z + (points[i].z - points[i - 1].z) * t };
}

/** How far the edges of an outline are from its middle on the whole: a smaller copy of it lies so much further in for every metre it is smaller. */
function depthOf({ points }: Outline): number {
  let [sum, long] = [0, 0];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    const edge = Math.hypot(b.x - a.x, b.z - a.z);
    sum += Math.abs(a.x * b.z - a.z * b.x);
    long += edge;
  });
  return sum / long;
}

/**
 * Fills a shape: the tall ones stand on its outline, then row after row
 * further in, each row a smaller copy of the outline, down to the smallest
 * round Milo. The shape is made as big as it has to be for all of them.
 */
function filled(outline: Outline): Place[] {
  const parts = stretches(outline);
  const depth = depthOf(outline);
  const nearest = Math.min(...outline.points.map((point) => Math.hypot(point.x, point.z)));
  for (let size = 6 / depth; ; size += 0.15 / depth) {
    const all = rowsWithin(parts, size, depth, nearest);
    if (all) return settled(all);
  }
}

/** Everybody in a shape, and who of them stand on its outline. */
interface Filled {
  places: Place[];
  rim: readonly number[];
}

/** The rows of a shape of this size, or null if not everybody finds a place in it. */
function rowsWithin(parts: readonly Stretch[], size: number, depth: number, nearest: number): Filled | null {
  const places: Place[] = WALKERS.map(() => ({ x: 0, z: 0 }));
  const width = (i: number) => 2 * RADII[i] * TIGHT;
  let rim: readonly number[] = [];
  let next = WALKERS.length - 1;
  for (let scale = size; next >= 0; ) {
    // The last row leaves room for Milo.
    if (scale * nearest < ROUND.clearing + RADII[next]) return null;
    // Whoever comes next goes to the stretch that has the most room left, so that every side gets as many.
    const rows = parts.map((part) => ({ part, row: [] as number[], left: part.long * scale }));
    while (next >= 0) {
      const roomiest = rows.reduce((best, one) => (one.left > best.left ? one : best));
      if (roomiest.row.length > 0 && roomiest.left < width(next)) break;
      roomiest.left -= width(next);
      roomiest.row.push(next--);
    }
    for (const { part, row, left } of rows) {
      // The first stands on the corner, the others so that all have the same room between them.
      let at = 0;
      row.forEach((i, k) => {
        if (k > 0) at += (width(row[k - 1]) + width(i)) / 2 + left / row.length;
        const { x, z } = pointAlong(part, at / scale);
        places[i] = { x: x * scale, z: z * scale };
      });
    }
    const all = rows.flatMap(({ row }) => row);
    if (rim.length === 0) rim = all;
    // The next row begins a whole body further in.
    const slimmest = Math.min(...all.map((i) => RADII[i]));
    scale -= (slimmest + (next >= 0 ? RADII[next] : slimmest)) / depth;
  }
  return { places, rim };
}

/** Where Milo is in a shape. */
const MIDDLE: Point2 = { x: 0, z: 0 };
/** How often everybody in a shape shuffles until nobody stands in anybody; and how near to somebody who has no room the others make some. */
const SHUFFLES = 60;
const ELBOW_ROOM = 2.2;

/** Shuffles everybody in a shape until they all have room, but for those on its outline, who stay where they are. */
function settled({ places, rim }: Filled): Place[] {
  const [x, z] = [Float64Array.from(places, (place) => place.x), Float64Array.from(places, (place) => place.z)];
  // Close to a sharp point the two sides of the outline are too near each other for that: there they shuffle too, and so do their neighbours.
  const between = (one: number, other: number) => Math.hypot(places[one].x - places[other].x, places[one].z - places[other].z);
  const crowded = rim.filter((one) => rim.some((other) => other !== one && between(one, other) < 0.97 * (RADII[one] + RADII[other])));
  const firm = rim.filter((one) => crowded.every((other) => between(one, other) > ELBOW_ROOM));
  for (let i = 0; i < SHUFFLES; i++) {
    apart.push(x, z, 0.8);
    for (const one of firm) [x[one], z[one]] = [places[one].x, places[one].z];
    clear(x, z, MIDDLE);
  }
  return places.map((place, i) => ({ ...place, x: x[i], z: z[i] }));
}

/** Whoever is wider than this stands on the rim of the smiling face; the others are its eyes and its mouth. */
const RIM = 0.45;
/** Where the eyes are, how many stand in each, and how the mouth goes, all but the number as shares of the face. */
const FACE = { eyeX: 0.34, eyeZ: -0.33, eye: 19, mouth: 0.55, rows: 3 } as const;

function smile(): Place[] {
  const places: Place[] = WALKERS.map(() => ({ x: 0, z: 0 }));
  const big = WALKERS.flatMap((body, i) => (body.radius > RIM ? [i] : [])).reverse();
  const small = WALKERS.flatMap((body, i) => (body.radius > RIM ? [] : [i]));
  // Two rows round the rim take all the big ones.
  const widest = Math.max(...big.map((i) => RADII[i]));
  const needed = big.reduce((sum, i) => sum + 2 * RADII[i] * TIGHT, 0);
  const rim = needed / (2 * TAU) + widest * TIGHT;
  let next = 0;
  for (const far of [rim, rim - 2 * widest * TIGHT]) {
    const row: number[] = [];
    let used = 0;
    while (next < big.length && (used + 2 * RADII[big[next]] * TIGHT <= TAU * far || far < rim)) {
      used += 2 * RADII[big[next]] * TIGHT;
      row.push(big[next++]);
    }
    const spare = (TAU * far - used) / row.length;
    let at = 0;
    row.forEach((i, k) => {
      if (k > 0) at += (RADII[row[k - 1]] + RADII[i]) * TIGHT + spare;
      places[i] = { x: far * Math.sin(at / far), z: -far * Math.cos(at / far) };
    });
  }
  const wide = 2 * Math.max(...small.map((i) => RADII[i])) * TIGHT;
  // An eye: one in the middle, six round it, the rest round those.
  let one = 0;
  for (const side of [-1, 1]) {
    for (let k = 0; k < FACE.eye; k++, one++) {
      const [ring, many, first] = k === 0 ? [0, 1, 0] : k < 7 ? [1, 6, 1] : [2, FACE.eye - 7, 7];
      const way = ((k - first) / many) * TAU;
      places[small[one]] = { x: side * (FACE.eyeX * rim + ring * wide * Math.sin(way)), z: FACE.eyeZ * rim + ring * wide * Math.cos(way) };
    }
  }
  // The mouth: a wide arc of three rows, the same way round as the rim.
  const left = small.slice(one);
  for (let row = 0; row < FACE.rows; row++) {
    const share = left.slice(Math.round((row * left.length) / FACE.rows), Math.round(((row + 1) * left.length) / FACE.rows));
    const far = FACE.mouth * rim + (row - 1) * wide;
    share.forEach((i, k) => {
      const way = ((k - (share.length - 1) / 2) * wide) / (FACE.mouth * rim);
      places[i] = { x: far * Math.sin(way), z: far * Math.cos(way) };
    });
  }
  return settled({ places, rim: big });
}

/** Rings round Milo, neat ones this time: they turn, one to the left and the next to the right. */
function dance(): Place[] {
  const places: Place[] = [];
  RINGS.forEach((ring, k) => {
    const order = Array.from({ length: ring.to - ring.from }, (_, i) => ring.from + i);
    spaced(order, ring.far).forEach((way, i) => (places[order[i]] = { x: ring.far * Math.sin(way), z: ring.far * Math.cos(way), ring: k }));
  });
  return places;
}

/** The shapes, in the order in which they take their turn. */
export const SHAPES: Readonly<Record<ShapeName, () => Place[]>> = { heart: () => filled(HEART), star: () => filled(STAR), smile, dance };

const made = new Map<ShapeName, readonly Place[]>();

/** Where everybody stands in a shape with Milo in its middle, its top being where z is least. */
export function shapePlaces(name: ShapeName): readonly Place[] {
  let places = made.get(name);
  if (!places) {
    places = SHAPES[name]();
    made.set(name, places);
  }
  return places;
}

/** Whoever takes the place of somebody who is so much wider or slimmer had better have a good reason: as if it were so many times as far. And nobody takes one that is made for a body so much bigger or smaller. */
const ILL_FITTING = { costs: 300, most: 0.3 } as const;

/** Who takes which place so that they all have as little to walk as possible, near enough, and most have one of their own size: for each of them, whose place they take. */
export function leastWalking(from: readonly Point2[], places: readonly Point2[]): number[] {
  const given = WALKERS.map((_, i) => i);
  const effort = (i: number, place: number) =>
    (from[i].x - places[place].x) ** 2 + (from[i].z - places[place].z) ** 2 + ILL_FITTING.costs * (RADII[i] - RADII[place]) ** 2;
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < given.length; i++) {
      for (let j = i + 1; j < given.length; j++) {
        const [a, b] = [given[i], given[j]];
        if (Math.abs(RADII[i] - RADII[b]) > ILL_FITTING.most || Math.abs(RADII[j] - RADII[a]) > ILL_FITTING.most) continue;
        if (effort(i, b) + effort(j, a) < effort(i, a) + effort(j, b)) [given[i], given[j]] = [b, a];
      }
    }
  }
  return given;
}

/**
 * Sky Drawing over the sea south of Skylark Airfield, with Marco the macaw.
 *
 * Numbers on puffs of cloud hang in the air. Milo flies through them one after
 * another, counting on, and Buttercup's smoke draws a line from each to the
 * next: a kite in twos, from an odd number; a fish in threes; and a rocket in
 * fours. A few numbers hang among them that do not belong. The child looks
 * down on it all, and at the end on the picture that has come of it.
 *
 * Flying through a number that does not come next takes nothing away: Marco
 * says which it is, and what he counted last. After two of those, or a while,
 * the next one lights up. What she flies through by herself, before a child has
 * steered her or while she finds her own way, is passed without a word.
 */
import { createRng, randInt, shuffle } from "@/game/core/rng";
import type { Point2 } from "@/game/world/types";
import { newFair, type FairEvent } from "./fairGame";
import { aroundField, found, goesIn, ledOn, letGo, lowPlane, tickLow, type LowField, type LowGameState } from "./lowFlight";
import type { PlaneInput } from "./plane";
import { stepDone, tried, turnDone } from "./quayGame";

export type SkyFigureId = "kite" | "fish" | "rocket";

/** A picture as it lies in the sky, seen from above: `x` to the right and `z` down the picture, in metres from its middle. */
export interface SkyFigure {
  /** Where the numbers of the count hang, in their order. */
  corners: readonly Point2[];
  /** The last line of the outline goes on from the last corner to this one, by itself. */
  closes: number;
  /** Places for numbers that do not belong. */
  free: readonly Point2[];
  /** What is drawn into the finished picture, line by line. */
  extras: readonly (readonly Point2[])[];
}

const round = (x: number, z: number, radius: number, parts = 10): Point2[] =>
  Array.from({ length: parts + 1 }, (_, i) => ({ x: x + radius * Math.sin((i / parts) * Math.PI * 2), z: z + radius * Math.cos((i / parts) * Math.PI * 2) }));

export const SKY_FIGURES: Readonly<Record<SkyFigureId, SkyFigure>> = {
  // From the end of its tail up round the kite.
  kite: {
    corners: [{ x: 19, z: 13 }, { x: 11.5, z: 19 }, { x: 3, z: 16.5 }, { x: -2, z: 9 }, { x: -15, z: -5 }, { x: -2, z: -20 }, { x: 11, z: -5 }],
    closes: 3,
    free: [{ x: -2, z: -5 }, { x: -16, z: 10 }, { x: 14, z: 4 }, { x: 13, z: -17 }, { x: -17, z: -18 }],
    extras: [[{ x: -15, z: -5 }, { x: 11, z: -5 }], [{ x: -2, z: -20 }, { x: -2, z: 9 }]],
  },
  // From one tip of its tail to the other, and along its belly and its back.
  fish: {
    corners: [{ x: 19.5, z: -13 }, { x: 19.5, z: 13 }, { x: 11, z: 5 }, { x: 0, z: 13 }, { x: -11.5, z: 10 }, { x: -20, z: 0 }, { x: -11.5, z: -10 }, { x: 0, z: -13 }, { x: 11, z: -5 }],
    closes: 0,
    free: [{ x: -1, z: 0 }, { x: 9.5, z: 16 }, { x: 9.5, z: -16 }, { x: -19.5, z: 13 }, { x: -19.5, z: -13 }],
    extras: [round(-13, -2.5, 1.3), [{ x: -18, z: 2.6 }, { x: -15.5, z: 4.4 }, { x: -12.5, z: 4 }], [{ x: 0, z: -4 }, { x: 6, z: 0 }, { x: 0, z: 4 }], [{ x: -7, z: -7 }, { x: -5, z: 0 }, { x: -7, z: 7 }]],
  },
  // From its nose down one side, round its flame and up the other.
  rocket: {
    corners: [{ x: 0, z: -20 }, { x: 7.5, z: -10 }, { x: 7.5, z: 3 }, { x: 17, z: 14 }, { x: 5.5, z: 12 }, { x: 0, z: 20 }, { x: -5.5, z: 12 }, { x: -17, z: 14 }, { x: -7.5, z: 3 }, { x: -7.5, z: -10 }],
    closes: 0,
    free: [{ x: 0, z: -3 }, { x: 17, z: -13 }, { x: -17, z: -13 }, { x: 18, z: 2 }, { x: -18, z: 2 }],
    extras: [round(0, -7, 2.6), [{ x: 7.5, z: 3 }, { x: 5.5, z: 12 }, { x: -5.5, z: 12 }, { x: -7.5, z: 3 }], [{ x: -7.5, z: -10 }, { x: 7.5, z: -10 }]],
  },
};

/** What each round draws, how it is counted, where the count may begin, and how many numbers do not belong. */
const ROUNDS: readonly { figure: SkyFigureId; by: number; from: readonly number[]; strange: number }[] = [
  { figure: "kite", by: 2, from: [1, 3, 5, 7, 9], strange: 3 },
  { figure: "fish", by: 3, from: [3, 6, 9], strange: 3 },
  { figure: "rocket", by: 4, from: [4, 8, 12], strange: 4 },
];

/** The piece of sky the pictures are drawn in. */
export const SKY_FIELD: LowField = { x: 0, z: 131, halfX: 30, halfZ: 30, pace: 10, height: 12 };

export const DRAWING = {
  /** So near to its middle a number is flown through, and so near one is that does not come next. */
  through: 3.4,
  brushes: 2.3,
  /** A number passed is not spoken of again before she has been this far from it. */
  clear: 5,
  /** Seconds after which the next number lights up by itself. */
  litTime: 16,
  /** When she flies by herself she goes straight on for this long after a number, so that a child can take over. */
  breath: 2.6,
  /** So far from the middle she flies round the finished picture. */
  around: 25,
  /** A number that does not belong hangs no further than this from the one before it in the count. */
  near: 21,
} as const;

/** A number on its puff. `step` is its place in the count, from 0, or null if it does not belong. */
export interface SkyPuff extends Point2 {
  n: number;
  step: number | null;
}

export interface SkyDrawingState extends LowGameState {
  figure: SkyFigureId;
  /** Whether the picture is drawn the other way round, right for left. */
  turned: boolean;
  /** What is counted in. */
  by: number;
  puffs: readonly SkyPuff[];
  /** How many of the count are drawn: the next one has this for its `step`. */
  next: number;
  /** The number she is in just now, if it is not the one that comes next. */
  inside: number | null;
  /** Whether the way she is on is the child's: steered since the start or since the last number, and not her own again since. */
  steered: boolean;
}

export type SkyDrawingEvent =
  | { type: "ask"; figure: SkyFigureId; by: number; from: number }
  /** A number of the count, how many are left, and whether the count begins with it. */
  | { type: "puff"; n: number; left: number; first: boolean }
  /** A number that does not come next: the last of the count so far, or null, what is counted in, and what comes. */
  | { type: "other"; n: number; after: number | null; by: number; next: number }
  | FairEvent;

type Played = { state: SkyDrawingState; events: SkyDrawingEvent[] };

/** The nth number of the count. */
const numberAt = (s: Pick<SkyDrawingState, "puffs">, step: number) => s.puffs.find((p) => p.step === step) ?? null;

/** One number out of each list, no two the same. */
function allDifferent(lists: readonly (readonly number[])[], taken: readonly number[] = []): readonly number[] {
  if (taken.length === lists.length) return taken;
  for (const n of lists[taken.length]) {
    if (taken.includes(n)) continue;
    const all = allDifferent(lists, [...taken, n]);
    if (all.length === lists.length) return all;
  }
  return [];
}

export function startSkyDrawing(at: number, seed: number, now: number): SkyDrawingState {
  const fair = newFair(at, seed, now, 1);
  const { figure, by, from, strange } = ROUNDS[fair.round - 1];
  const rng = createRng(seed * 31 + fair.round);
  const { corners, free } = SKY_FIGURES[figure];
  const turned = rng() < 0.5;
  const first = from[randInt(rng, 0, from.length - 1)];
  const place = (p: Point2): Point2 => ({ x: SKY_FIELD.x + p.x * (turned ? -1 : 1), z: SKY_FIELD.z + p.z });
  const puffs: SkyPuff[] = corners.map((p, step) => ({ ...place(p), n: first + step * by, step }));
  const places = shuffle(rng, free).slice(0, strange);
  // Each stands for a number in between two of the count, near the first of them, so that it could be taken for the next.
  const could = places.map((p) =>
    shuffle(
      rng,
      corners.slice(0, -1).flatMap((c, i) => (Math.hypot(c.x - p.x, c.z - p.z) < DRAWING.near ? Array.from({ length: by - 1 }, (_, k) => first + i * by + 1 + k) : [])),
    ),
  );
  allDifferent(could).forEach((n, i) => puffs.push({ ...place(places[i]), n, step: null }));
  const start = puffs[0];
  // She comes in from the far side of the picture, with the first number in front of her.
  const side = start.x < SKY_FIELD.x ? 1 : -1;
  const plane = { x: SKY_FIELD.x + side * 14, z: SKY_FIELD.z + (start.z < SKY_FIELD.z ? 21 : -21) };
  return {
    ...fair,
    lit: true,
    figure,
    turned,
    by,
    puffs,
    next: 0,
    inside: null,
    steered: false,
    pressed: false,
    sought: 0,
    late: false,
    plane: lowPlane(SKY_FIELD, { ...plane, yaw: Math.atan2(start.x - plane.x, start.z - plane.z) }),
  };
}

/** The number that is lit: the next one of the count, once help is. */
export const litPuff = (s: SkyDrawingState): SkyPuff | null => (s.phase === "play" && s.lit ? numberAt(s, s.next) : null);

/** Where she flies when nobody steers her: to the next number, and round the picture once it is finished. */
export function drawingTo(s: SkyDrawingState): Point2 {
  const next = s.phase === "play" ? numberAt(s, s.next) : null;
  return next ?? aroundField(s.plane, SKY_FIELD, DRAWING.around);
}

const ask = (s: SkyDrawingState): SkyDrawingEvent => ({ type: "ask", figure: s.figure, by: s.by, from: numberAt(s, 0)!.n });

/** Moves the drawing on to `now`. `hands` is null while the child's hands are busy with something else. */
export function tickSkyDrawing(state: SkyDrawingState, now: number, hands: PlaneInput | null): Played {
  if (state.said && now <= state.time) return { state, events: [] };
  const step = tickLow<SkyDrawingState, SkyDrawingEvent>(state, now, state.phase === "play" ? hands : null, { field: SKY_FIELD, to: drawingTo(state), litTime: DRAWING.litTime, ask, next: (s) => s });
  const events: SkyDrawingEvent[] = step.events;
  let s = step.state;
  const { plane } = s;
  if (s.phase !== "play") return { state: s, events };
  // Led or going in, she flies by herself whatever is pressed.
  const steered = (s.steered || plane.press > 0) && !plane.led && !goesIn(plane);
  if (steered !== s.steered) s = { ...s, steered };
  const far = (p: Point2) => Math.hypot(p.x - plane.x, p.z - plane.z);
  const next = numberAt(s, s.next)!;
  if (far(next) < DRAWING.through) {
    const count = SKY_FIGURES[s.figure].corners.length;
    events.push({ type: "puff", n: next.n, left: count - 1 - s.next, first: s.next === 0 });
    const taken = found({ ...s, next: s.next + 1, inside: null, steered: false }, DRAWING.litTime);
    if (taken.next < count) return { state: { ...stepDone(taken), plane: letGo(plane, DRAWING.breath) }, events };
    return { state: { ...turnDone(taken), plane: ledOn(plane) }, events };
  }
  const { inside } = s;
  const within = inside === null ? null : (s.puffs.find((p) => p.n === inside) ?? null);
  if (within && far(within) > DRAWING.clear) s = { ...s, inside: null };
  if (s.inside !== null) return { state: s, events };
  const other = s.puffs.find((p) => (p.step === null || p.step > s.next) && far(p) < DRAWING.brushes);
  if (!other) return { state: s, events };
  // She flies by herself past whatever hangs in the way: that is nobody's try.
  if (!s.steered) return { state: { ...s, inside: other.n }, events };
  events.push({ type: "other", n: other.n, after: s.next > 0 ? numberAt(s, s.next - 1)!.n : null, by: s.by, next: next.n });
  const more = tried(s);
  return { state: { ...more.state, inside: other.n }, events: [...events, ...more.events] };
}

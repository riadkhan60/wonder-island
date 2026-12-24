/**
 * Sky Drawing as it is seen. The rules say which numbers have been flown
 * through; here a line grows from each to the next, a badge stays where every
 * number was, and after the last one the outline closes, bright patches fill
 * it in and the picture comes a little alive. All of it lies flat over the
 * sea, to be looked down on. Nothing here knows about React.
 */
import { clamp, smoothstep } from "@/game/core/math";
import { SKY_FIGURES, type SkyDrawingState, type SkyFigureId } from "@/game/logic/skyDrawing";
import type { Point2 } from "@/game/world/types";
import { evenly, popped } from "./coming";
import { DRAWN } from "./palette";

// ---------------------------------------------------------------------------
// Where it hangs
// ---------------------------------------------------------------------------

/**
 * How high the picture lies, and how high the numbers hang that it is drawn
 * through: both under Buttercup, so that neither ever hides her. The camera
 * looks down from the south, so whatever is lower than she is has to lie a
 * little further north to be seen just where she flies through it. A puff
 * leans towards the camera, so that its number is seen straight from the front.
 */
export const PAPER = { y: 11.6, north: 0.9 } as const;
export const PUFFS_AT = { y: 9.6, north: 1.8, leans: 0.45 } as const;

// ---------------------------------------------------------------------------
// The pictures
// ---------------------------------------------------------------------------

/** A piece of a picture in one colour. What is `over` more lies upon what is over less. */
export interface Patch {
  points: readonly Point2[];
  colour: string;
  over: 0 | 1 | 2 | 3;
}

/** A picture as it is at the end, from its own middle: `x` to the right and `z` down. */
export interface Picture {
  pen: string;
  corners: readonly Point2[];
  closes: number;
  patches: readonly Patch[];
  extras: readonly (readonly Point2[])[];
}

const spot = (x: number, z: number, radius: number, parts = 16): Point2[] =>
  Array.from({ length: parts }, (_, i) => ({ x: x + radius * Math.cos((i / parts) * Math.PI * 2), z: z + radius * Math.sin((i / parts) * Math.PI * 2) }));

/** A bow at a corner of a line, tied across it: half as long and half as wide at its ends and at its knot. */
const BOW = { long: 2.3, wide: 1.45, knot: 0.4 } as const;
function bow(at: Point2, from: Point2, to: Point2): Point2[] {
  const long = Math.hypot(to.x - from.x, to.z - from.z);
  const [dx, dz] = [(to.x - from.x) / long, (to.z - from.z) / long];
  return ([[-1, -1], [0, -1], [1, -1], [1, 1], [0, 1], [-1, 1]] as const).map(([out, on]) => {
    const [side, along] = [out * BOW.long, on * (out === 0 ? BOW.knot : BOW.wide)];
    return { x: at.x - dz * side + dx * along, z: at.z + dx * side + dz * along };
  });
}

/** What fills each picture in, one after another, by the corners of its outline. */
const FILLED: Readonly<Record<SkyFigureId, (c: readonly Point2[]) => Patch[]>> = {
  kite: (c) => {
    // Its two sticks cross here.
    const cross = { x: c[5].x, z: c[4].z };
    const { cloth, bows } = DRAWN.kite;
    return [
      ...[[c[4], c[5]], [c[5], c[6]], [c[6], c[3]], [c[3], c[4]]].map(([a, b], i): Patch => ({ points: [a, b, cross], colour: cloth[i], over: 0 })),
      ...[bow(c[2], c[1], c[3]), bow(c[1], c[0], c[2]), bow(c[0], c[0], c[1])].map((points, i): Patch => ({ points, colour: bows[i], over: 1 })),
    ];
  },
  fish: (c) => {
    const { body, fins, cheek, eye, pupil } = DRAWN.fish;
    return [
      { points: c.slice(2), colour: body, over: 0 },
      { points: [c[0], c[1], c[2], c[8]], colour: fins, over: 0 },
      { points: [{ x: 0, z: -4 }, { x: 6, z: 0 }, { x: 0, z: 4 }], colour: fins, over: 1 },
      { points: spot(-9.6, 4.1, 1.35), colour: cheek, over: 1 },
      { points: spot(-13, -2.5, 1.9), colour: eye, over: 1 },
      { points: spot(-13.3, -2.4, 1.1), colour: pupil, over: 2 },
      { points: spot(-13.75, -2.9, 0.4, 10), colour: eye, over: 3 },
    ];
  },
  rocket: (c) => {
    const { body, tips, flame, heart, window } = DRAWN.rocket;
    return [
      { points: [c[1], c[2], c[4], c[6], c[8], c[9]], colour: body, over: 0 },
      { points: [c[0], c[1], c[9]], colour: tips, over: 0 },
      { points: [c[2], c[3], c[4]], colour: tips, over: 0 },
      { points: [c[6], c[7], c[8]], colour: tips, over: 0 },
      { points: [c[4], c[5], c[6]], colour: flame, over: 0 },
      { points: [{ x: 2.9, z: 12.7 }, { x: 0, z: 17 }, { x: -2.9, z: 12.7 }], colour: heart, over: 1 },
      { points: spot(0, -7, 2.6), colour: window, over: 1 },
    ];
  },
};

/** A picture, or the same the other way round. */
export function pictureOf(figure: SkyFigureId, turned: boolean): Picture {
  const { corners, closes, extras } = SKY_FIGURES[figure];
  const laid = (points: readonly Point2[]): readonly Point2[] => (turned ? points.map(({ x, z }) => ({ x: -x, z })) : points);
  return {
    pen: DRAWN[figure].pen,
    corners: laid(corners),
    closes,
    patches: FILLED[figure](corners).map((patch) => ({ ...patch, points: laid(patch.points) })),
    extras: extras.map(laid),
  };
}

// ---------------------------------------------------------------------------
// Lines
// ---------------------------------------------------------------------------

/** A straight piece of line, from a to b. */
export interface Dash {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

/** The pieces of a line that are there when so much of its length is drawn. */
export function cutTo(line: readonly Point2[], share: number): Dash[] {
  const pieces = line.slice(1).map((b, i) => ({ a: line[i], b, long: Math.hypot(b.x - line[i].x, b.z - line[i].z) }));
  let left = share * pieces.reduce((sum, { long }) => sum + long, 0);
  const drawn: Dash[] = [];
  for (const { a, b, long } of pieces) {
    if (left <= 1e-9) break;
    const part = Math.min(1, left / long);
    // The last of it ends just where it is to end, whatever the sums before it left over.
    const end = part > 1 - 1e-9 ? b : { x: a.x + (b.x - a.x) * part, z: a.z + (b.z - a.z) * part };
    drawn.push({ ax: a.x, az: a.z, bx: end.x, bz: end.z });
    left -= long;
  }
  return drawn;
}

// ---------------------------------------------------------------------------
// The picture as it comes
// ---------------------------------------------------------------------------

/** How long everything takes, in seconds. */
const TIME = {
  /** A line from one number to the next; a puff to burst or to blow away; a badge to come. */
  line: 0.4,
  puff: 0.25,
  badge: 0.3,
  /** After the outline is whole: the badges go; the patches come, the first of them after so long, and so long one after another; then the lines upon them; and then the picture comes alive. */
  leaves: 0.4,
  patches: 0.25,
  after: 0.14,
  patch: 0.35,
  extra: 0.35,
  extras: 0.2,
  alive: 0.8,
  /** A number that does not come next begins to shake, and comes to rest. */
  shakes: 0.15,
  rests: 0.6,
} as const;
/** How far such a number tips to either side, and how quickly to and fro. */
const SHAKE = { tips: 0.16, pace: 9 } as const;
/** The badge of the last number is so many times as big as those before it: that is where the count goes on from. */
const LAST = 1.4;

/** A number's puff as it is drawn: how big, of all its size, and how far it is tipped to one side. */
export interface ShownPuff {
  size: number;
  tilt: number;
}

/** A picture on its way: moved on frame by frame after the rules. */
export class PictureShown {
  picture: Picture = pictureOf("kite", false);
  /** How many pieces of the outline are drawn, from one corner to the next; the last one closes it. */
  line = 0;
  readonly puffs: ShownPuff[] = [];
  /** How big each of these is: the badge at every corner, and each patch. */
  readonly badges: number[] = [];
  readonly patches: number[] = [];
  /** How much is drawn of each line that lies upon the patches. */
  readonly extras: number[] = [];
  /** How much the picture is alive: from 0 to 1. */
  alive = 0;
  /** Whether all of it is there. */
  ready = false;
  private round = "";
  private clock = 0;
  /** How long the outline has been whole. */
  private whole = 0;
  /** How far each badge has come, and which was the last; and how much each puff shakes. */
  private came: number[] = [];
  private big: number[] = [];
  private shakes: number[] = [];

  /** Moves everything on by a frame to where the rules have it. */
  show(state: SkyDrawingState, dt: number, calm: boolean): void {
    this.clock += dt;
    const round = `${state.seed} ${state.round}`;
    if (round !== this.round) this.begin(state, round);
    const count = this.picture.corners.length;
    const drawn = state.phase === "play" ? Math.max(0, state.next - 1) : count;
    const on = this.line + dt / TIME.line;
    this.line = Math.min(drawn, on);
    // What is left of the frame in which it closes counts already, so that it is all the same on a slow phone.
    if (this.line === count) this.whole += (on - count) * TIME.line;

    state.puffs.forEach(({ step, n }, i) => {
      const puff = this.puffs[i];
      puff.size = evenly(puff.size, step === null ? state.next < count : step >= state.next, TIME.puff, dt);
      const shaken = state.inside === n && !calm;
      this.shakes[i] = evenly(this.shakes[i], shaken, shaken ? TIME.shakes : TIME.rests, dt);
      puff.tilt = this.shakes[i] * SHAKE.tips * Math.sin(this.clock * SHAKE.pace);
    });

    const leaves = 1 - smoothstep(0, TIME.leaves, this.whole);
    for (let i = 0; i < count; i++) {
      this.came[i] = evenly(this.came[i], state.next > i, TIME.badge, dt);
      this.big[i] = evenly(this.big[i], state.next === i + 1, TIME.badge, dt);
      this.badges[i] = popped(this.came[i], calm) * (1 + (LAST - 1) * this.big[i]) * leaves;
    }

    const since = this.whole - TIME.patches;
    const { patches, extras } = this.picture;
    patches.forEach((_, i) => (this.patches[i] = popped((since - i * TIME.after) / TIME.patch, calm)));
    const next = since - patches.length * TIME.after - TIME.extras;
    extras.forEach((_, i) => (this.extras[i] = clamp((next - i * TIME.extras) / TIME.extra, 0, 1)));
    this.ready = this.extras.every((share) => share === 1);
    this.alive = calm ? 0 : smoothstep(0, TIME.alive, next - extras.length * TIME.extras - TIME.extra);
  }

  /** What is drawn of the outline, piece by piece. */
  outline(): Dash[] {
    const { corners, closes } = this.picture;
    const drawn: Dash[] = [];
    for (let i = 0; i < this.line; i++) drawn.push(...cutTo([corners[i], corners[i + 1] ?? corners[closes]], Math.min(1, this.line - i)));
    return drawn;
  }

  /** And of the lines that lie upon the patches. */
  inner(): Dash[] {
    return this.picture.extras.flatMap((line, i) => cutTo(line, this.extras[i]));
  }

  private begin(state: SkyDrawingState, round: string): void {
    this.round = round;
    this.picture = pictureOf(state.figure, state.turned);
    this.line = this.whole = this.alive = 0;
    this.ready = false;
    this.puffs.splice(0, Infinity, ...state.puffs.map(() => ({ size: 1, tilt: 0 })));
    this.shakes = state.puffs.map(() => 0);
    const { corners, patches, extras } = this.picture;
    this.came = corners.map(() => 0);
    this.big = corners.map(() => 0);
    this.badges.splice(0, Infinity, ...corners.map(() => 0));
    this.patches.splice(0, Infinity, ...patches.map(() => 0));
    this.extras.splice(0, Infinity, ...extras.map(() => 0));
  }
}

// ---------------------------------------------------------------------------
// Alive
// ---------------------------------------------------------------------------

/** How far a picture is from its place at a time, and how far it is turned, when it is `much` alive: a kite sways in the wind, a fish wags its tail, and a rocket would like to be off. */
export function bobOf(figure: SkyFigureId, time: number, much: number): { x: number; z: number; yaw: number } {
  const wave = (wide: number, pace: number, from = 0) => much * wide * Math.sin(time * pace + from);
  switch (figure) {
    case "kite":
      return { x: wave(0.5, 0.9), z: wave(0.35, 1.3, 1), yaw: wave(0.07, 1.1) };
    case "fish":
      return { x: wave(0.6, 1.2), z: wave(0.25, 2.4, 0.8), yaw: wave(0.09, 2.4) };
    case "rocket":
      return { x: wave(0.12, 3.1), z: wave(0.75, 1.7), yaw: wave(0.02, 2.3) };
  }
}

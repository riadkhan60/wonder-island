/**
 * What Milo does besides walking and jumping: he waves to the child, giggles,
 * is glad about a gem, tips the can, digs, scratches his ear and yawns. Plain
 * numbers, laid over his everyday pose by Milo.tsx, so that a gesture can be
 * checked without drawing anything.
 */
import { clamp, expDamp, smoothstep } from "@/game/core/math";
import type { JobKind } from "@/game/world/types";

/** How far he is in a gesture, laid over how he stands. */
export interface GesturePose {
  /** How far he has turned round to the child, from 0 to 1. */
  faces: number;
  /** His body: up from the ground, leaning forward (above 0), and over to his right (above 0). */
  up: number;
  lean: number;
  roll: number;
  /** His head: nodding down (above 0), looking to his left (above 0), and laid on his right shoulder (above 0). */
  nod: number;
  look: number;
  cock: number;
  /** How much of each arm the gesture has, from 0 to 1; and where it holds it: raised from his side, and swung back (above 0) or forward. */
  left: number;
  leftUp: number;
  leftSwing: number;
  right: number;
  rightUp: number;
  rightSwing: number;
  /** How far his eyes are shut. */
  shut: number;
  /** How far his ears go back (below 0). */
  ears: number;
}

export function newGesture(): GesturePose {
  return { faces: 0, up: 0, lean: 0, roll: 0, nod: 0, look: 0, cock: 0, left: 0, leftUp: 0, leftSwing: 0, right: 0, rightUp: 0, rightSwing: 0, shut: 0, ears: 0 };
}

const NOTHING: Readonly<GesturePose> = newGesture();

/** 0 at both ends of a stretch of time and 1 all the way between, eased in and out in so many seconds. */
const held = (time: number, from: number, to: number, ease: number) => smoothstep(from, from + ease, time) * (1 - smoothstep(to - ease, to, time));

interface GestureShape {
  seconds: number;
  /** Writes the pose at `time` into `out`, which is at rest before. */
  pose: (time: number, out: GesturePose) => void;
}

/** Both paws in front of him, and what they do there. */
function bothPaws(out: GesturePose, share: number, up: number, swing: number): void {
  out.left = out.right = share;
  out.leftUp = out.rightUp = up * share;
  out.leftSwing = out.rightSwing = swing * share;
}

function waves(time: number, from: number, to: number, out: GesturePose): void {
  const share = held(time, from, to, 0.25);
  out.right = share;
  // Out to the side, where his paw is seen beside his big head.
  out.rightUp = share * (1.72 + Math.sin((time - from) * 13) * 0.36);
  out.cock = share * 0.14;
}

export const GESTURES = {
  /** He turns round and waves. */
  wave: {
    seconds: 1.9,
    pose: (time, out) => {
      out.faces = held(time, 0, 1.9, 0.35);
      waves(time, 0.2, 1.7, out);
      out.up = held(time, 0.25, 1.65, 0.2) * Math.abs(Math.sin((time - 0.25) * 6.5)) * 0.05;
    },
  },
  /** The same at the start of a visit, with a little more time to look at him. */
  hello: {
    seconds: 2.8,
    pose: (time, out) => {
      out.faces = held(time, 0, 2.8, 0.5);
      waves(time, 0.45, 2.3, out);
      out.nod = held(time, 0.5, 2.3, 0.3) * 0.08;
      out.up = held(time, 0.45, 1.5, 0.2) * Math.abs(Math.sin((time - 0.45) * 6)) * 0.12;
    },
  },
  /** Over his shoulder to the child and back, for somebody who has asked for less motion. */
  glance: {
    seconds: 2.4,
    pose: (time, out) => {
      out.look = held(time, 0, 2.4, 0.6) * 1.1;
    },
  },
  /** It tickles. He holds his tummy. */
  giggle: {
    seconds: 1.5,
    pose: (time, out) => {
      const share = held(time, 0, 1.5, 0.3);
      const shake = Math.sin(time * 17);
      out.faces = share;
      bothPaws(out, share, 0.1, -1);
      out.up = share * Math.abs(shake) * 0.05;
      out.roll = share * Math.sin(time * 8.5) * 0.09;
      out.lean = share * 0.12;
      out.nod = share * (-0.16 + shake * 0.05);
      out.shut = share * 0.75;
      out.ears = share * shake * 0.12;
    },
  },
  /** One glad hop with both paws in the air. */
  joy: {
    seconds: 0.75,
    pose: (time, out) => {
      const share = held(time, 0, 0.75, 0.25);
      out.up = Math.sin(clamp(time / 0.75, 0, 1) * Math.PI) * 0.34;
      bothPaws(out, share, 2.1, 0);
      out.nod = share * -0.16;
      out.shut = share * 0.6;
    },
  },
  /** Three hops from side to side, to a tune. */
  dance: {
    seconds: 1.5,
    pose: (time, out) => {
      const share = held(time, 0, 1.5, 0.25);
      const beat = (time / 1.5) * Math.PI * 3;
      out.up = share * Math.abs(Math.sin(beat)) * 0.24;
      out.roll = share * Math.sin(beat) * 0.22;
      out.cock = share * Math.sin(beat) * -0.2;
      out.left = out.right = share;
      out.leftUp = share * (1.3 + Math.sin(beat) * 0.7);
      out.rightUp = share * (1.3 - Math.sin(beat) * 0.7);
      out.shut = share * 0.6;
    },
  },
  /** He tips a can over it. */
  pour: {
    seconds: 1.1,
    pose: (time, out) => {
      const share = held(time, 0, 1.1, 0.25);
      const tips = held(time, 0.2, 1, 0.2);
      bothPaws(out, share, -0.12, -1.55);
      out.lean = share * 0.14 + tips * 0.2;
      out.roll = tips * 0.14;
      out.nod = share * 0.24;
    },
  },
  /** He digs with both paws. */
  dig: {
    seconds: 1.1,
    pose: (time, out) => {
      const share = held(time, 0, 1.1, 0.22);
      const scoop = Math.sin(time * 15);
      out.left = out.right = share;
      out.leftSwing = share * (-1 + scoop * 0.5);
      out.rightSwing = share * (-1 - scoop * 0.5);
      out.lean = share * 0.4;
      out.up = share * -0.04;
      out.nod = share * 0.1;
      out.ears = share * scoop * 0.1;
    },
  },
  /** He stoops, takes hold of it and lifts it up. */
  lift: {
    seconds: 1.1,
    pose: (time, out) => {
      const share = held(time, 0, 1.1, 0.3);
      const rises = smoothstep(0.35, 0.8, time);
      bothPaws(out, share, -0.1, -0.7 - rises * 1.75);
      out.lean = share * (0.45 - rises * 0.55);
      out.nod = share * (0.25 - rises * 0.45);
    },
  },
  /** One paw works away at it, round and round. */
  rub: {
    seconds: 1.1,
    pose: (time, out) => {
      const share = held(time, 0, 1.1, 0.22);
      out.right = share;
      out.rightSwing = share * (-1.35 + Math.sin(time * 13) * 0.26);
      out.rightUp = share * (0.05 + Math.cos(time * 13) * 0.2);
      out.left = share;
      out.leftSwing = share * -0.5;
      out.lean = share * 0.2;
      out.nod = share * 0.12;
    },
  },
  /** He looks about: to one side, up, and to the other. */
  about: {
    seconds: 3.2,
    pose: (time, out) => {
      const share = held(time, 0, 3.2, 0.5);
      out.look = share * Math.sin((time / 3.2) * Math.PI * 2) * 0.95;
      out.nod = held(time, 0.9, 2.4, 0.5) * -0.3;
    },
  },
  /** An ear itches. */
  scratch: {
    seconds: 1.9,
    pose: (time, out) => {
      const share = held(time, 0, 1.9, 0.35);
      out.right = share;
      out.rightUp = share * (2.55 + Math.sin(time * 21) * 0.13);
      out.rightSwing = share * -0.2;
      out.cock = share * 0.32;
      out.nod = share * 0.12;
      out.shut = share * 0.6;
      out.ears = share * Math.sin(time * 21) * 0.08;
    },
  },
  /** A big yawn behind his paw. */
  yawn: {
    seconds: 2.6,
    pose: (time, out) => {
      const share = held(time, 0, 2.6, 0.7);
      out.nod = share * -0.36;
      out.right = share;
      out.rightUp = share * -0.35;
      out.rightSwing = share * -2.15;
      out.left = share;
      out.leftUp = share * 1.7;
      out.shut = share * 0.88;
      out.ears = share * -0.4;
      out.lean = share * -0.08;
    },
  },
} as const satisfies Record<string, GestureShape>;

export type GestureKind = keyof typeof GESTURES;

/** The pose of a gesture `time` seconds after it began, written into `out`: at rest before it and after it. */
export function gesture(kind: GestureKind, time: number, out: GesturePose): GesturePose {
  Object.assign(out, NOTHING);
  // Each of them is at rest again by itself once its time is over.
  if (time > 0) GESTURES[kind].pose(time, out);
  return out;
}

/** What he does with his paws at each kind of helping job. */
export const HELPS: Readonly<Record<JobKind, GestureKind>> = {
  water: "pour",
  fill: "pour",
  plant: "dig",
  dig: "dig",
  build: "dig",
  light: "lift",
  hang: "lift",
  launch: "lift",
  fly: "lift",
  raise: "lift",
  prop: "lift",
  open: "lift",
  wake: "rub",
  paint: "rub",
  polish: "rub",
  mend: "rub",
  wind: "rub",
  pump: "dig",
  spin: "rub",
};

/** What he does while nobody asks anything of him, after so many seconds: once each, and then the last of them over and over. */
export const EASE = {
  first: [
    { after: 7, does: "about" },
    { after: 14, does: "scratch" },
  ],
  sits: 20,
  /** From here on, one after the other, so many seconds apart. */
  later: { from: 33, every: 14, does: ["about", "scratch", "yawn"] },
} as const satisfies { first: readonly { after: number; does: GestureKind }[]; sits: number; later: { from: number; every: number; does: readonly GestureKind[] } };

export const sitsDown = (still: number): boolean => still >= EASE.sits;

/** What he begins to do by himself between two moments, both in seconds since anybody last asked anything of him. */
export function easeNow(before: number, still: number): GestureKind | null {
  for (const { after, does } of EASE.first) if (before < after && still >= after) return does;
  const { from, every, does } = EASE.later;
  const turn = Math.floor((still - from) / every);
  return turn >= 0 && Math.floor((before - from) / every) < turn ? does[turn % does.length] : null;
}

/** How quickly he is in a pose and out of it again: gone in a fifth of a second. */
const SETTLES = 18;

/** Moves every number of `shown` a little nearer to `wanted`, in place. */
export function settle(shown: GesturePose, wanted: Readonly<GesturePose>, dt: number): void {
  for (const name in shown) {
    const key = name as keyof GesturePose;
    shown[key] = expDamp(shown[key], wanted[key], SETTLES, dt);
  }
}

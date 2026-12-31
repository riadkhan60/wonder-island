/**
 * Milo sets off by himself to what a child has touched: a friend, a star, a
 * little one in its hiding place, the balloon. He goes straight there, and
 * slides along whatever is in his way as on any walk. Where he gets no
 * further he tries to go round it, first on one side and then on the other,
 * and a little further each time. If that does not help he just stops:
 * nothing is said about it, and the child takes over.
 */
import type { TouchedKind } from "./touched";

export const ERRAND = {
  /** How near he goes, in metres: right up to a star or a little one, and to a friend or the balloon as near as is good for a talk. */
  near: { milo: 0, star: 0.4, little: 0.6, friend: 2.3, balloon: 2.4 } as Readonly<Record<TouchedKind, number>>,
  /** With so far still to go he runs. */
  runs: 5,
  /** He looks so often, in seconds, whether he has come so many metres nearer. */
  looks: 0.5,
  gains: 0.25,
  /** How he goes round something: so far to the side of the straight way, in radians, for so many seconds, and so much longer every next time. */
  aside: 1.35,
  goesRound: 0.8,
  longer: 0.6,
  /** So often he tries; but where he is as near as this it is something high up, and he does not run about under it. */
  tries: 4,
  under: 3.5,
  triesUnder: 1,
  /** A child would not wait longer than so many seconds. */
  longest: 20,
} as const;

export interface Errand {
  kind: TouchedKind;
  id: string;
  x: number;
  z: number;
  state: "going" | "there" | "given-up";
  /** Seconds since he set off, and since he last looked how he is getting on. */
  time: number;
  since: number;
  /** How near he had come when he last looked, and at best. */
  before: number;
  best: number;
  tries: number;
  /** For so many seconds more he goes round something, on this side. */
  round: number;
  side: 1 | -1;
}

export function setOut({ kind, id, x, z }: Pick<Errand, "kind" | "id" | "x" | "z">): Errand {
  return { kind, id, x, z, state: "going", time: 0, since: 0, before: Infinity, best: Infinity, tries: 0, round: 0, side: 1 };
}

/** Which way he goes now, as a step of length 1, and whether he runs. */
export interface ErrandStep {
  x: number;
  z: number;
  run: boolean;
}
const step: ErrandStep = { x: 0, z: 0, run: false };

/** The next moment of an errand. What it gives back is the same object every time. */
export function errandStep(errand: Errand, at: { x: number; z: number }, dt: number): ErrandStep {
  const [dx, dz] = [errand.x - at.x, errand.z - at.z];
  const far = Math.hypot(dx, dz);
  errand.time += dt;
  if (far <= ERRAND.near[errand.kind]) errand.state = "there";
  else if (errand.time > ERRAND.longest) errand.state = "given-up";
  else if (errand.round > 0) {
    errand.round -= dt;
    // From here on it counts anew how he gets on.
    errand.since = 0;
    errand.before = Infinity;
  } else {
    errand.since += dt;
    if (errand.since >= ERRAND.looks) {
      if (errand.before - far < ERRAND.gains) goRound(errand, far);
      // Well past what was in his way: the next thing is a new one.
      else if (far < errand.best - 1) errand.tries = 0;
      errand.best = Math.min(errand.best, far);
      errand.before = far;
      errand.since = 0;
    }
  }
  if (errand.state !== "going") {
    step.x = step.z = 0;
    step.run = false;
    return step;
  }
  const turn = errand.round > 0 ? ERRAND.aside * errand.side : 0;
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  step.x = (dx * cos + dz * sin) / far;
  step.z = (dz * cos - dx * sin) / far;
  step.run = far > ERRAND.runs;
  return step;
}

function goRound(errand: Errand, far: number): void {
  if (errand.tries >= (far < ERRAND.under ? ERRAND.triesUnder : ERRAND.tries)) {
    errand.state = "given-up";
    return;
  }
  errand.round = ERRAND.goesRound + ERRAND.longer * errand.tries;
  errand.side = errand.tries % 2 === 0 ? 1 : -1;
  errand.tries += 1;
}

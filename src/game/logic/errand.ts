/**
 * Milo sets off by himself to what a child has touched: a friend, a star, a
 * little one in its hiding place, the balloon. He goes straight there, and
 * slides along whatever is in his way as on any walk. Where he gets no
 * further he tries to go round it, first on one side and then on the other,
 * and a little further each time. If that does not help he just stops, and
 * the child takes over. Only a star that he could not get, because it hangs
 * too high or over the water, then has its hint told: "Hop up the steps!"
 */
import type { PlayAction } from "@/game/state/gameStore";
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
  /** Where he has stood for so many seconds without the star he was sent to, its hint is told; so many metres further on he is after something else. */
  stands: 1.5,
  leaves: 1.5,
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

/** Who and what is beside Milo, and what the button on the screen is for. */
export interface Beside {
  nearbyNpc: string | null;
  nearBalloon: boolean;
  action: PlayAction | null;
}

/** So many pictures long it may take until it is known who is beside him. */
const PATIENCE = 5;

/** Whether the talk with this friend, or the balloon's card, is what the button on the screen is for. */
export function isBeside({ kind, id }: Pick<Errand, "kind" | "id">, { nearbyNpc, action }: Pick<Beside, "nearbyNpc" | "action">): boolean {
  return (kind === "friend" && action === "talk" && nearbyNpc === id) || (kind === "balloon" && action === "balloon");
}

/**
 * What comes once he goes no further: the talk he came for or the balloon's
 * card begins, or it is over. A star or a little one notices him by itself.
 * Who is beside him is known a picture later than where he is, so he has
 * `waited` a few pictures before nobody is there.
 */
export function whatComes(errand: Errand, beside: Beside, waited: number): "begin" | "wait" | "over" {
  if (isBeside(errand, beside)) return "begin";
  const unknown = (errand.kind === "friend" && beside.nearbyNpc === null) || (errand.kind === "balloon" && !beside.nearBalloon);
  return errand.state === "there" && unknown && waited < PATIENCE ? "wait" : "over";
}

/** A star he was sent to, where he stopped, and for how many seconds he has stood there without it. */
export interface Missed {
  id: string;
  x: number;
  z: number;
  stood: number;
}

/** What is left of an errand that is over: perhaps a star that he has not got yet. He may just be bouncing up to it, so nothing is said at once. */
export function missedBy({ kind, id }: Pick<Errand, "kind" | "id">, { x, z }: { x: number; z: number }): Missed | null {
  return kind === "star" ? { id, x, z, stood: 0 } : null;
}

/** Whether the hint of the star is told now. It is not when he has got it, when the child has gone on, or when something else has begun. */
export function tellsHint(missed: Missed, at: { x: number; z: number; grounded: boolean }, { has, busy }: { has: boolean; busy: boolean }, dt: number): "wait" | "tell" | "over" {
  if (has || busy || Math.hypot(at.x - missed.x, at.z - missed.z) > ERRAND.leaves) return "over";
  if (at.grounded) missed.stood += dt;
  return missed.stood >= ERRAND.stands ? "tell" : "wait";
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

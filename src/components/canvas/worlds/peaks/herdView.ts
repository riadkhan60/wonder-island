/**
 * How Lola's lambs and their pens look, nothing drawn here: which lambs are
 * on show, how each one moves its body as it trots, nibbles the grass or
 * hops for joy, which pen is gated shut and which lit up, and the dots that
 * show each lamb the way to its pen in the first round.
 */
import { clamp, smoothstep, TAU } from "@/game/core/math";
import { meadowLambs } from "@/game/logic/activities";
import { HERD, mouthOf, type Bell, type HerdField, type HerdPen, type HerdPhase, type HerdState, type Lamb } from "@/game/logic/lambRoundUp";

// ---------------------------------------------------------------------------
// Which lambs, and how fast they go
// ---------------------------------------------------------------------------

/** The lambs grazing before each round, worked out once. */
const meadow = new Map<number, readonly Lamb[]>();

/** The lambs to draw: the round-up's own, or with none on, those grazing just where the next round starts. */
export function lambsOnShow(herd: HerdState | null, nextRound: number): readonly Lamb[] {
  if (herd) return herd.lambs;
  let lambs = meadow.get(nextRound);
  if (!lambs) meadow.set(nextRound, (lambs = meadowLambs(nextRound)));
  return lambs;
}

/** A lamb this near its place in a pen, or its way out of the wrong one, is standing there. */
const THERE = 0.05;

/** How fast a lamb goes, in metres a second: trotting, ambling, or walking into its place in a pen. */
export function lambSpeed(lamb: Lamb): number {
  if (lamb.mode === "penned" || lamb.mode === "leaving") return Math.hypot(lamb.slotX - lamb.x, lamb.slotZ - lamb.z) > THERE ? HERD.walk : 0;
  return Math.hypot(lamb.vx, lamb.vz);
}

// ---------------------------------------------------------------------------
// A lamb's body
// ---------------------------------------------------------------------------

/**
 * How a lamb trots: hops a second, and more for each metre a second it goes;
 * how high it bobs, and higher at a run; how far it rocks nose to tail, and
 * sways from side to side, a hop one way and a hop the other.
 */
const GAIT = { hops: 1.8, perSpeed: 1.4, bob: 0.035, bobFast: 0.03, rock: 0.05, sway: 0.035 } as const;

/**
 * How a lamb grazes: every `period` seconds it looks up for `up` of the
 * time, taking `ease` of it to put its nose down or lift it; down, it tips
 * forward `down`, chewing.
 */
const NIBBLE = { period: 6.5, up: 0.3, ease: 0.07, down: 0.17, chew: 0.025, chewRate: 2.5 } as const;

/** How often a lamb hops for joy once all are home, how high, and how far it lifts its nose as it goes up. */
const JOY = { rate: 1.7, height: 0.2, tip: 0.12 } as const;

/** A lamb standing still breathes, rocking very gently. */
const BREATH = { rate: 0.35, tip: 0.012 } as const;

/** Below this speed a lamb is standing still. */
const STILL = 0.05;

/** How many little hops a lamb's trot takes a second, going at `speed`. */
export function hopRate(speed: number): number {
  return GAIT.hops + GAIT.perSpeed * Math.max(0, speed);
}

/** What a lamb is doing, as weights from 0 to 1 that the drawing eases between, so no pose snaps into another. */
export interface LambDoing {
  trot: number;
  nibble: number;
  joy: number;
}

/** What a lamb going at `speed` is doing, in a round-up at `phase` (null before it starts). */
export function lambDoing(lamb: Lamb, speed: number, phase: HerdPhase | null): LambDoing {
  const moving = speed > STILL;
  return {
    trot: moving ? clamp(speed / HERD.walk, 0, 1) : 0,
    nibble: !moving && lamb.mode === "graze" ? 1 : 0,
    joy: !moving && lamb.mode === "penned" && phase === "cheer" ? 1 : 0,
  };
}

/** A lamb's body this moment: how high it is off the ground, and how far it tips nose down and leans to one side. */
export interface LambPose {
  lift: number;
  pitch: number;
  roll: number;
}

/**
 * A lamb's body this moment. `stride` counts the hops of its trot so far,
 * `now` is the game's time, and `beat` keeps it out of step with the others.
 */
export function lambPose(doing: LambDoing, stride: number, now: number, beat: number): LambPose {
  let lift = 0;
  let pitch = BREATH.tip * Math.sin(TAU * (BREATH.rate * now + beat));
  let roll = 0;

  if (doing.trot > 0) {
    const hop = Math.sin(Math.PI * stride);
    lift += doing.trot * (GAIT.bob + GAIT.bobFast * doing.trot) * hop * hop;
    pitch += doing.trot * GAIT.rock * Math.sin(TAU * stride);
    roll += doing.trot * GAIT.sway * hop;
  }

  if (doing.nibble > 0) {
    const u = (((now / NIBBLE.period + beat) % 1) + 1) % 1;
    const down = smoothstep(0, NIBBLE.ease, u) * (1 - smoothstep(1 - NIBBLE.up - NIBBLE.ease, 1 - NIBBLE.up, u));
    pitch += doing.nibble * down * (NIBBLE.down + NIBBLE.chew * Math.sin(TAU * NIBBLE.chewRate * now));
  }

  if (doing.joy > 0) {
    const up = Math.max(0, Math.sin(TAU * (JOY.rate * now + beat)));
    lift += doing.joy * JOY.height * up;
    pitch -= doing.joy * JOY.tip * up;
  }

  return { lift, pitch, roll };
}

/** Each lamb's own beat, from 0 to 1, spread as far apart as the lambs of a round can be: none nods or hops with another. */
export function lambBeat(lamb: Lamb): number {
  const n = Number(/(\d+)$/.exec(lamb.id)?.[1] ?? 0);
  return (n * 0.618034) % 1;
}

/** A lamb turned out of the wrong pen shakes its head: how long for, how far each way, and how fast. */
export const SHAKE = { time: 0.8, turn: 0.35, rate: 3.5 } as const;

/** How far a lamb has its head turned, `t` seconds after it was turned out of the wrong pen. */
export function lambShake(t: number): number {
  if (!(t > 0) || t >= SHAKE.time) return 0;
  return SHAKE.turn * Math.sin(TAU * SHAKE.rate * t) * (1 - t / SHAKE.time);
}

// ---------------------------------------------------------------------------
// A lamb popping up somewhere new
// ---------------------------------------------------------------------------

/** How long a lamb takes to pop up at a new spot, and how far past its size it swells on the way. */
export const POP = { time: 0.35, back: 1.70158 } as const;

/** How big a lamb is, `t` seconds after it popped up somewhere new. */
export function popIn(t: number): number {
  if (!(t > 0)) return 0;
  if (t >= POP.time) return 1;
  const u = t / POP.time - 1;
  return 1 + (POP.back + 1) * u * u * u + POP.back * u * u;
}

/** A lamb drawn somewhere this far from where it was a frame ago has not walked there. */
const JUMP = 1;

/** Whether a lamb, drawn at `from` last frame and at `to` now, has jumped there: a new round, or the round-up over. */
export function jumped(from: { x: number; z: number; bell: Bell }, to: { x: number; z: number; bell: Bell }): boolean {
  return from.bell !== to.bell || Math.hypot(to.x - from.x, to.z - from.z) > JUMP;
}

/** The lambs Milo bumps into: all of them before the round-up starts, and during it those standing home in a pen. */
export function standingLambs(herd: HerdState | null, lambs: readonly Lamb[]): readonly Lamb[] {
  if (!herd) return lambs;
  return lambs.filter((lamb) => lamb.mode === "penned" && Math.hypot(lamb.slotX - lamb.x, lamb.slotZ - lamb.z) <= THERE);
}

// ---------------------------------------------------------------------------
// The pens and their gates
// ---------------------------------------------------------------------------

/** Whether a pen is gated shut: it is, in a round with none of its lambs. */
export function penShut(herd: HerdState | null, pen: { bell: Bell }): boolean {
  return herd !== null && !herd.open.includes(pen.bell);
}

/** Whether a pen glows to show where the lambs are going: in the rounds that light it, until they are all home. */
export function penLit(herd: HerdState | null, pen: { bell: Bell }): boolean {
  return herd !== null && herd.cue >= 1 && herd.open.includes(pen.bell) && (herd.phase === "ready" || herd.phase === "herd");
}

/** How far out of a pen's mouth Milo still counts as in it, so that a gate never swings shut on him. */
const MOUTH = 0.9;

/** Whether Milo stands in a pen, or in its mouth. */
export function inPen(pen: HerdPen, p: { x: number; z: number }): boolean {
  return Math.abs(p.x - pen.x) < pen.halfWidth + 0.2 && p.z > pen.z - pen.halfDepth - 0.2 && p.z < pen.z + pen.halfDepth + MOUTH;
}

/** How far inside its mouth Milo has to be to be shut in a pen, rather than standing in its mouth. */
const INSIDE = 0.15;

/** Whether Milo is inside a pen: a pen's gate opens to let him out, should he ever be shut in. */
export function insidePen(pen: HerdPen, p: { x: number; z: number }): boolean {
  return Math.abs(p.x - pen.x) < pen.halfWidth && p.z > pen.z - pen.halfDepth && p.z < pen.z + pen.halfDepth - INSIDE;
}

/**
 * How far a leaf of a pen's gate is turned about its post, from pointing
 * east: `side` is -1 for the leaf on the pen's west post and 1 for the one on
 * its east post, and `shut` goes from 0, open and lying along the inside of
 * the pen's side, to 1, shut across its mouth. It swings through the pen.
 */
export function gateTurn(side: -1 | 1, shut: number): number {
  const open = Math.PI / 2;
  const across = side < 0 ? 0 : Math.PI;
  return open + (across - open) * clamp(shut, 0, 1);
}

// ---------------------------------------------------------------------------
// The way to the pen
// ---------------------------------------------------------------------------

/**
 * The dots that show a lamb the way to its pen: at most `count`, the first
 * `first` metres from the lamb and then every `gap`, none within `short` of
 * the pen's mouth; and how many times a second a glow runs along them.
 */
export const WAY = { count: 4, first: 1, gap: 0.8, short: 0.5, pulse: 0.8 } as const;

/** One dot on the grass, the `step`th from the lamb it belongs to, in the colour of its bell. */
export interface WayDot {
  lamb: string;
  bell: Bell;
  step: number;
  x: number;
  z: number;
}

/** The dots from each lamb still out to the mouth of its own pen, in the round that shows them. */
export function wayDots(herd: HerdState | null, field: HerdField): WayDot[] {
  if (!herd || herd.cue < 2 || (herd.phase !== "ready" && herd.phase !== "herd")) return [];
  const dots: WayDot[] = [];
  for (const lamb of herd.lambs) {
    if (lamb.mode !== "graze" && lamb.mode !== "trot") continue;
    const pen = field.pens.find((p) => p.bell === lamb.bell && herd.open.includes(p.bell));
    if (!pen) continue;
    const mouth = mouthOf(pen);
    const dx = mouth.x - lamb.x;
    const dz = mouth.z - lamb.z;
    const away = Math.hypot(dx, dz);
    for (let step = 0; step < WAY.count; step++) {
      const along = WAY.first + step * WAY.gap;
      if (along > away - WAY.short) break;
      dots.push({ lamb: lamb.id, bell: lamb.bell, step, x: lamb.x + (dx / away) * along, z: lamb.z + (dz / away) * along });
    }
  }
  return dots;
}

/** How brightly a dot glows, as the glow runs along the dots from the lamb towards its pen. */
export function dotGlow(step: number, now: number): number {
  const wave = 0.5 + 0.5 * Math.cos(TAU * (WAY.pulse * now - step * 0.18));
  return 0.35 + 0.65 * wave * wave;
}

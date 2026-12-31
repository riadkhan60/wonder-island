/**
 * Lola's lamb round-up, in the lambs' meadow of Breezy Peaks.
 *
 * Milo walks about the meadow just as he walks anywhere: there is nothing to
 * steer but himself. The lambs graze quietly until he comes up close, then
 * trot away from him, quicker the closer he is, so a child steers a lamb by
 * walking round behind it. Each lamb wears a bell, blue or yellow, and lives
 * in the pen of the same colour. A lamb sent roughly towards its own pen
 * bends the rest of the way by itself, and near the pen it finds the opening
 * and walks in. Every lamb that goes in is counted, out loud: one, two,
 * three. A lamb sent into the other colour's pen is turned gently out again,
 * to be brought round to its own.
 *
 * There is no clock and nothing to lose. Lambs wait for as long as it takes,
 * never wander into a pen by themselves and never get out of the meadow, and
 * a lamb in its pen stays there.
 *
 * Round 1 brings three lambs to one pen, round 2 five, and round 3 (and every
 * round after it) six lambs, three with each bell, sorted into both pens.
 *
 * The meadow is a fenced rectangle with its pens side by side along its north
 * fence, all as deep as each other and open to the south. A low fence joins
 * their fronts to each other and to the meadow's sides, so the only way past
 * the pens' fronts is into a pen. The gate in the meadow's fence is for Milo:
 * for lambs it is always shut.
 */

import { createRng } from "@/game/core/rng";
import type { CueLevel } from "./sledRace";

export type Bell = "blue" | "yellow";

export interface HerdPen {
  id: string;
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
  /** The colour of bell worn by the lambs that live here. */
  bell: Bell;
}

export interface HerdField {
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
  pens: readonly HerdPen[];
  /** The gate Milo comes in by. Lambs start well away from it. */
  gate: { x: number; z: number };
}

/** A straight run of fence, from one post to another. */
export interface Segment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

export const HERD = {
  /** How long Lola takes to say what to do, before the lambs are Milo's to bring home. */
  readyTime: 1.5,
  /** How long the picture shows where they are as a round begins, unless Milo sets off before: further than `sets` from where he stood. */
  shows: 3,
  sets: 0.3,
  /** The cheer when every lamb is home, before the round is over. */
  cheerTime: 2.5,
  /** How big a lamb is, from its middle: no fence comes nearer than this. */
  lambRadius: 0.45,
  /** How near Milo comes before a lamb trots away from him. */
  push: 4,
  /** How far away he goes before it settles down to graze again. */
  calm: 4.8,
  /** How near a lamb lets him come. */
  miloGap: 1.2,
  /** Speeds, in metres a second: ambling about grazing, trotting (far from Milo, then close to him), and walking to its place in a pen. */
  graze: 0.4,
  trotMin: 0.9,
  trotTop: 2.6,
  walk: 1.3,
  /** How quickly a lamb sets off or turns, and how gently it slows down when nobody is behind it. */
  accel: 8,
  ease: 3,
  /** How far a grazing lamb wanders from its spot. */
  roam: 1.6,
  /** A trotting lamb heading roughly towards its pen (within bendRange) turns up to `bend` more that way by itself. */
  bend: 0.5,
  bendRange: 1.3,
  /** Within this of its pen's opening, a lamb heading anywhere that way walks straight in. */
  funnel: 3.2,
  /** A lamb driven into a corner, this near both its fences, darts out along whichever fence takes it furthest from Milo, at a dash. */
  cornered: 2.25,
  dash: 3.2,
  /** How far ahead a trotting lamb looks for fences in its way. */
  look: 0.8,
  /** The most a lamb is shoved aside by Milo in one small step: no lamb is ever shoved through a fence. */
  shove: 0.15,
  /** A lamb bleats when it sets off trotting, at most this often. */
  baaEvery: 2.5,
} as const;

export type LambMode = "graze" | "trot" | "penned" | "leaving";

export interface Lamb {
  id: string;
  bell: Bell;
  x: number;
  z: number;
  /** How fast it is going, and which way, in metres a second. */
  vx: number;
  vz: number;
  /** Which way it faces, as a yaw: forward is (sin yaw, cos yaw). */
  yaw: number;
  mode: LambMode;
  /** The spot it grazes round, the next mouthful it is ambling to, and how long it nibbles there. */
  homeX: number;
  homeZ: number;
  goalX: number;
  goalZ: number;
  restUntil: number;
  /** The pen it went into, and its place there (or the way out, from the wrong pen). */
  pen: string | null;
  slotX: number;
  slotZ: number;
  /** Which way it last turned to get round a fence, so it doesn't dither. */
  side: 1 | -1;
  /** The way it is darting out of a corner, until it is out. */
  escape: { x: number; z: number } | null;
  /** When it last bleated. */
  baaAt: number;
  /** Its own dice, for grazing. */
  luck: number;
}

export type HerdPhase = "ready" | "herd" | "cheer" | "done";

export interface HerdState {
  phase: HerdPhase;
  round: number;
  /** How much help the screen gives: 2 shows each lamb the way to its pen, 1 lights the pens, 0 leaves it to the child. */
  cue: CueLevel;
  /** The pens open this round, by bell. */
  open: Bell[];
  lambs: Lamb[];
  /** Whether the picture still shows where the lambs are, as it does when a round begins, and where Milo stood then. */
  shown: boolean;
  stood: { x: number; z: number } | null;
  since: number;
  time: number;
}

export type HerdEvent =
  | { type: "go" }
  | { type: "trot"; lamb: string }
  | { type: "in"; lamb: string; pen: string; bell: Bell; count: number; home: number; of: number }
  | { type: "wrong"; lamb: string; pen: string; bell: Bell }
  | { type: "all"; home: number }
  | { type: "done" };

/** The lambs of each round, by bell, and the pens open for them. */
export function herdPlan(round: number): { bells: Bell[]; open: Bell[] } {
  if (round <= 1) return { bells: ["blue", "blue", "blue"], open: ["blue"] };
  if (round === 2) return { bells: ["blue", "blue", "blue", "blue", "blue"], open: ["blue"] };
  return { bells: ["blue", "yellow", "blue", "yellow", "blue", "yellow"], open: ["blue", "yellow"] };
}

/** Help on screen: the way to the pen for each lamb in round 1, the pens lit in round 2, nothing after. */
export function herdCue(round: number): CueLevel {
  return Math.max(0, Math.min(2, 3 - round)) as CueLevel;
}

/** The middle of a pen's open side. */
export function mouthOf(pen: { x: number; z: number; halfDepth: number }): { x: number; z: number } {
  return { x: pen.x, z: pen.z + pen.halfDepth };
}

/**
 * Every fence a lamb keeps clear of: round the meadow (the gate shut), the
 * sides of the pens, the low fence joining their fronts, and a gate across
 * any pen not open this round.
 */
export function fenceSegments(field: HerdField, open: readonly Bell[]): Segment[] {
  const west = field.x - field.halfWidth;
  const east = field.x + field.halfWidth;
  const north = field.z - field.halfDepth;
  const south = field.z + field.halfDepth;
  const runs: Segment[] = [
    { ax: west, az: north, bx: east, bz: north },
    { ax: west, az: south, bx: east, bz: south },
    { ax: west, az: north, bx: west, bz: south },
    { ax: east, az: north, bx: east, bz: south },
  ];
  const front = frontOf(field);
  let from = west;
  for (const pen of [...field.pens].sort((a, b) => a.x - b.x)) {
    const w = pen.x - pen.halfWidth;
    const e = pen.x + pen.halfWidth;
    runs.push({ ax: w, az: north, bx: w, bz: front }, { ax: e, az: north, bx: e, bz: front });
    if (w > from) runs.push({ ax: from, az: front, bx: w, bz: front });
    if (!open.includes(pen.bell)) runs.push({ ax: w, az: front, bx: e, bz: front });
    from = e;
  }
  if (east > from) runs.push({ ax: from, az: front, bx: east, bz: front });
  return runs;
}

/** How many lambs are home in each pen. */
export function penCounts(state: HerdState): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const lamb of state.lambs) if (lamb.mode === "penned" && lamb.pen) counts[lamb.pen] = (counts[lamb.pen] ?? 0) + 1;
  return counts;
}

/** The lambs graze in the open meadow, spread out, away from the pens and the gate. */
export function startHerd(round: number, seed: number, now: number, field: HerdField): HerdState {
  const plan = herdPlan(round);
  const rng = createRng(((seed * 2654435761) ^ (round * 40503)) >>> 0);
  const west = field.x - field.halfWidth + 1.5;
  const east = field.x + field.halfWidth - 1.5;
  const north = frontOf(field) + 2.5;
  const south = field.z + field.halfDepth - 1;
  const lambs: Lamb[] = [];
  plan.bells.forEach((bell, i) => {
    let x = field.x;
    let z = (north + south) / 2;
    for (let tries = 0; tries < 400; tries++) {
      x = west + rng() * (east - west);
      z = north + rng() * (south - north);
      if (Math.hypot(x - field.gate.x, z - field.gate.z) < 3.5) continue;
      if (lambs.some((other) => Math.hypot(other.x - x, other.z - z) < 2.2)) continue;
      break;
    }
    lambs.push({
      id: `lamb-${i + 1}`,
      bell,
      x,
      z,
      vx: 0,
      vz: 0,
      yaw: rng() * Math.PI * 2,
      mode: "graze",
      homeX: x,
      homeZ: z,
      goalX: x,
      goalZ: z,
      restUntil: now + 0.5 + rng() * 3,
      pen: null,
      slotX: x,
      slotZ: z,
      side: rng() < 0.5 ? 1 : -1,
      escape: null,
      baaAt: -Infinity,
      luck: Math.floor(rng() * 4294967296),
    });
  });
  return { phase: "ready", round, cue: herdCue(round), open: plan.open, lambs, shown: true, stood: null, since: now, time: now };
}

const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

/** Moves the round-up on to `now`, with Milo standing at `milo`. */
export function tickHerd(state: HerdState, now: number, milo: { x: number; z: number }, field: HerdField): { state: HerdState; events: HerdEvent[] } {
  const events: HerdEvent[] = [];
  let s = state;
  let left = Math.min(Math.max(0, now - state.time), MAX_GAP);
  let t = now - left;
  while (left > 1e-9) {
    const dt = Math.min(MAX_STEP, left);
    left -= dt;
    t += dt;
    s = step(s, t, dt, milo, field, events);
    if (s.phase === "done") break;
  }
  return { state: { ...s, time: now }, events };
}

function step(state: HerdState, t: number, dt: number, milo: { x: number; z: number }, field: HerdField, events: HerdEvent[]): HerdState {
  if (state.phase === "done") return state;
  let s = state;
  if (s.phase === "ready" && t >= s.since + HERD.readyTime) {
    events.push({ type: "go" });
    s = { ...s, phase: "herd", since: t };
  }
  if (s.shown) {
    const stood = s.stood ?? { x: milo.x, z: milo.z };
    const began = s.phase === "ready" ? s.since : s.since - HERD.readyTime;
    s = { ...s, stood, shown: t < began + HERD.shows && Math.hypot(milo.x - stood.x, milo.z - stood.z) <= HERD.sets };
  }
  const lambs = moveLambs(s, t, dt, milo, field, events);
  s = { ...s, lambs };
  if ((s.phase === "ready" || s.phase === "herd") && lambs.every((l) => l.mode === "penned")) {
    events.push({ type: "all", home: lambs.length });
    s = { ...s, phase: "cheer", since: t };
  }
  if (s.phase === "cheer" && t >= s.since + HERD.cheerTime && lambs.every((l) => Math.hypot(l.slotX - l.x, l.slotZ - l.z) < 0.05)) {
    events.push({ type: "done" });
    s = { ...s, phase: "done", since: t };
  }
  return s;
}

function moveLambs(state: HerdState, t: number, dt: number, milo: { x: number; z: number }, field: HerdField, events: HerdEvent[]): Lamb[] {
  const fences = fenceSegments(field, state.open);
  // Grazing lambs keep out of every pen: only a lamb sent there goes in.
  const grazing = [...fences, ...field.pens.map((pen) => ({ ax: pen.x - pen.halfWidth, az: frontOf(field), bx: pen.x + pen.halfWidth, bz: frontOf(field) }))];
  const lambs = state.lambs.map((l) => ({ ...l }));
  const before = lambs.map((l) => ({ x: l.x, z: l.z }));
  const fencesFor = (l: Lamb) => (l.mode === "graze" ? grazing : fences);
  const corners = cornersOf(field);

  for (const lamb of lambs) {
    if (lamb.mode === "penned" || lamb.mode === "leaving") {
      walkTo(lamb, lamb.slotX, lamb.slotZ, dt);
      continue;
    }
    const dx = lamb.x - milo.x;
    const dz = lamb.z - milo.z;
    const d = Math.hypot(dx, dz);
    if (lamb.mode === "graze" && d < HERD.push) {
      lamb.mode = "trot";
      if (t - lamb.baaAt >= HERD.baaEvery) {
        events.push({ type: "trot", lamb: lamb.id });
        lamb.baaAt = t;
      }
    } else if (lamb.mode === "trot" && d > HERD.calm && Math.hypot(lamb.vx, lamb.vz) < 0.25) {
      settle(lamb, t, field);
    }

    let want: { x: number; z: number } | null = null;
    let speed = 0;
    if (lamb.mode === "trot") {
      if (d < HERD.push) {
        const close = Math.max(0, Math.min(1, (HERD.push - d) / (HERD.push - HERD.miloGap)));
        speed = HERD.trotMin + (HERD.trotTop - HERD.trotMin) * close;
        const away = d > 1e-6 ? { x: dx / d, z: dz / d } : { x: 0, z: -1 };
        const corner = corners.find((c) => inCorner(lamb, c));
        if (!corner) lamb.escape = null;
        else if (!lamb.escape && away.x * corner.sx + away.z * corner.sz > 0.5) lamb.escape = wayOut(lamb, corner, milo);
        if (lamb.escape) {
          want = lamb.escape;
          speed = Math.max(speed, HERD.dash);
        } else want = homeward(away, lamb, field, state.open);
      }
    } else if (t >= lamb.restUntil) {
      const gx = lamb.goalX - lamb.x;
      const gz = lamb.goalZ - lamb.z;
      const gd = Math.hypot(gx, gz);
      if (gd < 0.08) nextMouthful(lamb, t, field);
      else {
        want = { x: gx / gd, z: gz / gd };
        speed = Math.min(HERD.graze, gd * 2);
      }
    }
    if (want) want = clearWay(lamb, want, fencesFor(lamb), lamb.mode === "trot" ? milo : null);
    const tvx = want ? want.x * speed : 0;
    const tvz = want ? want.z * speed : 0;
    let ax = tvx - lamb.vx;
    let az = tvz - lamb.vz;
    const a = Math.hypot(ax, az);
    const most = (want && speed > 0 ? HERD.accel : HERD.ease) * dt;
    if (a > most) {
      ax *= most / a;
      az *= most / a;
    }
    lamb.vx += ax;
    lamb.vz += az;
    lamb.x += lamb.vx * dt;
    lamb.z += lamb.vz * dt;
  }

  // Keep the lambs apart, clear of Milo and inside their fences.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < lambs.length; i++) {
      const a = lambs[i];
      if (a.mode === "penned") continue;
      for (let j = i + 1; j < lambs.length; j++) {
        const b = lambs[j];
        if (b.mode === "penned") continue;
        let nx = b.x - a.x;
        let nz = b.z - a.z;
        let d = Math.hypot(nx, nz);
        const want = 2 * HERD.lambRadius + 0.02;
        if (d >= want) continue;
        if (d < 1e-6) {
          nx = 1;
          nz = 0;
          d = 1;
        }
        const half = Math.min((want - d) / 2, HERD.shove);
        a.x -= (nx / d) * half;
        a.z -= (nz / d) * half;
        b.x += (nx / d) * half;
        b.z += (nz / d) * half;
      }
    }
    for (const lamb of lambs) {
      if (lamb.mode === "penned") continue;
      let nx = lamb.x - milo.x;
      let nz = lamb.z - milo.z;
      let d = Math.hypot(nx, nz);
      if (d < HERD.miloGap) {
        if (d < 1e-6) {
          nx = 0;
          nz = -1;
          d = 1;
        }
        const push = Math.min(HERD.miloGap + 0.01 - d, HERD.shove);
        lamb.x += (nx / d) * push;
        lamb.z += (nz / d) * push;
      }
    }
    lambs.forEach((lamb, i) => {
      if (lamb.mode !== "penned") for (const f of fencesFor(lamb)) keepOff(lamb, before[i], f);
    });
  }

  lambs.forEach((lamb, i) => {
    // A lamb against a fence slides along it: it loses only the part of its speed going into the fence.
    if (lamb.mode === "graze" || lamb.mode === "trot") slideAlong(lamb, fencesFor(lamb));
    const mx = (lamb.x - before[i].x) / dt;
    const mz = (lamb.z - before[i].z) / dt;
    if (Math.hypot(mx, mz) > 0.05) lamb.yaw = Math.atan2(mx, mz);
  });

  // Into a pen? Counted in if it's the right one, turned out if not.
  for (const lamb of lambs) {
    if (lamb.mode !== "graze" && lamb.mode !== "trot") continue;
    const pen = field.pens.find((p) => lamb.z < p.z + p.halfDepth && Math.abs(lamb.x - p.x) < p.halfWidth);
    if (!pen) continue;
    lamb.pen = pen.id;
    if (pen.bell === lamb.bell) {
      const count = lambs.filter((l) => l.mode === "penned" && l.pen === pen.id).length + 1;
      const home = lambs.filter((l) => l.mode === "penned").length + 1;
      const slot = slotIn(pen, count - 1);
      lamb.mode = "penned";
      lamb.slotX = slot.x;
      lamb.slotZ = slot.z;
      events.push({ type: "in", lamb: lamb.id, pen: pen.id, bell: pen.bell, count, home, of: lambs.length });
    } else {
      const reach = pen.halfWidth - 1;
      lamb.mode = "leaving";
      lamb.slotX = Math.max(pen.x - reach, Math.min(pen.x + reach, lamb.x));
      lamb.slotZ = pen.z + pen.halfDepth + 2.2;
      events.push({ type: "wrong", lamb: lamb.id, pen: pen.id, bell: lamb.bell });
    }
    lamb.vx = 0;
    lamb.vz = 0;
  }
  for (const lamb of lambs) {
    if (lamb.mode === "leaving" && Math.hypot(lamb.slotX - lamb.x, lamb.slotZ - lamb.z) < 0.1) {
      lamb.pen = null;
      settle(lamb, t, field);
    }
    if (lamb.mode === "penned" && Math.hypot(lamb.slotX - lamb.x, lamb.slotZ - lamb.z) < 0.05) lamb.yaw = 0;
  }
  return lambs;
}

/** The line of the pens' open fronts. */
function frontOf(field: HerdField): number {
  const pen = field.pens[0];
  return pen ? pen.z + pen.halfDepth : field.z - field.halfDepth;
}

/** The corners of the open meadow, where its fences meet, and which way each one is from the middle. */
function cornersOf(field: HerdField): { x: number; z: number; sx: number; sz: number }[] {
  const west = field.x - field.halfWidth;
  const east = field.x + field.halfWidth;
  const north = frontOf(field);
  const south = field.z + field.halfDepth;
  return [
    { x: west, z: north, sx: -1, sz: -1 },
    { x: east, z: north, sx: 1, sz: -1 },
    { x: west, z: south, sx: -1, sz: 1 },
    { x: east, z: south, sx: 1, sz: 1 },
  ];
}

/** Whether a lamb is near enough a corner to be cornered there. */
function inCorner(lamb: Lamb, c: { x: number; z: number }): boolean {
  return Math.abs(lamb.x - c.x) < HERD.cornered && Math.abs(lamb.z - c.z) < HERD.cornered;
}

/** Out of a corner along one fence or the other: whichever way passes furthest from Milo. */
function wayOut(lamb: Lamb, c: { sx: number; sz: number }, milo: { x: number; z: number }): { x: number; z: number } {
  const passes = (e: { x: number; z: number }) => {
    const ahead = Math.max(0, Math.min(3, (milo.x - lamb.x) * e.x + (milo.z - lamb.z) * e.z));
    return Math.hypot(lamb.x + e.x * ahead - milo.x, lamb.z + e.z * ahead - milo.z);
  };
  const along = { x: -c.sx, z: 0 };
  const up = { x: 0, z: -c.sz };
  return passes(along) >= passes(up) ? along : up;
}

/** Takes away the part of a lamb's speed that goes into a fence it is touching. */
function slideAlong(lamb: Lamb, fences: readonly Segment[]): void {
  const off = (nx: number, nz: number) => {
    const into = lamb.vx * nx + lamb.vz * nz;
    if (into < 0) {
      lamb.vx -= into * nx;
      lamb.vz -= into * nz;
    }
  };
  for (const f of fences) {
    const ex = f.bx - f.ax;
    const ez = f.bz - f.az;
    const t = Math.max(0, Math.min(1, ((lamb.x - f.ax) * ex + (lamb.z - f.az) * ez) / (ex * ex + ez * ez)));
    const nx = lamb.x - (f.ax + ex * t);
    const nz = lamb.z - (f.az + ez * t);
    const d = Math.hypot(nx, nz);
    if (d > 1e-9 && d < HERD.lambRadius + 0.01) off(nx / d, nz / d);
  }
}

/** Where a lamb ambles about, clear of the fences and the pens. */
function grazingSpot(x: number, z: number, field: HerdField): { x: number; z: number } {
  return {
    x: Math.max(field.x - field.halfWidth + 1.2, Math.min(field.x + field.halfWidth - 1.2, x)),
    z: Math.max(frontOf(field) + 1.4, Math.min(field.z + field.halfDepth - 1.2, z)),
  };
}

/** Nobody is behind it any more: it settles down to graze where it is. */
function settle(lamb: Lamb, t: number, field: HerdField): void {
  const spot = grazingSpot(lamb.x, lamb.z, field);
  lamb.mode = "graze";
  lamb.homeX = spot.x;
  lamb.homeZ = spot.z;
  lamb.goalX = spot.x;
  lamb.goalZ = spot.z;
  lamb.restUntil = t + 1 + roll(lamb) * 2;
}

/** It has nibbled here long enough: on to another mouthful, near its spot. */
function nextMouthful(lamb: Lamb, t: number, field: HerdField): void {
  const spot = grazingSpot(lamb.homeX + (roll(lamb) * 2 - 1) * HERD.roam, lamb.homeZ + (roll(lamb) * 2 - 1) * HERD.roam, field);
  lamb.goalX = spot.x;
  lamb.goalZ = spot.z;
  lamb.restUntil = t + 1.5 + roll(lamb) * 3;
}

/** mulberry32, one roll of the lamb's own dice. */
function roll(lamb: Lamb): number {
  lamb.luck = (lamb.luck + 0x6d2b79f5) >>> 0;
  let n = lamb.luck;
  n = Math.imul(n ^ (n >>> 15), n | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}

/** Walks a lamb straight to a spot, at a walk: into its place in a pen, or out of the wrong one. */
function walkTo(lamb: Lamb, x: number, z: number, dt: number): void {
  const dx = x - lamb.x;
  const dz = z - lamb.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-4) return;
  const go = Math.min(d, HERD.walk * dt);
  lamb.x += (dx / d) * go;
  lamb.z += (dz / d) * go;
}

/** The places in a pen, filled from the back so a lamb coming in never walks past one already there. */
function slotIn(pen: HerdPen, index: number): { x: number; z: number } {
  const across = [0, -1, 1][index % 3] * Math.min(1.5, pen.halfWidth - HERD.lambRadius - 0.5);
  const row = Math.floor(index / 3) % 2;
  const deep = row === 0 ? -0.43 : 0.3;
  return { x: pen.x + across, z: pen.z + deep * pen.halfDepth };
}

/**
 * A trotting lamb heading roughly towards its own pen bends a little more
 * that way, and near the opening it walks straight in.
 */
function homeward(dir: { x: number; z: number }, lamb: Lamb, field: HerdField, open: readonly Bell[]): { x: number; z: number } {
  const pen = field.pens.find((p) => p.bell === lamb.bell && open.includes(p.bell));
  if (!pen) return dir;
  const front = pen.z + pen.halfDepth;
  const reach = pen.halfWidth - HERD.lambRadius - 0.35;
  const aim = { x: Math.max(pen.x - reach, Math.min(pen.x + reach, lamb.x)), z: front - 1.2 };
  const ax = aim.x - lamb.x;
  const az = aim.z - lamb.z;
  const ad = Math.hypot(ax, az);
  if (ad < 1e-6) return dir;
  const to = { x: ax / ad, z: az / ad };
  const cos = dir.x * to.x + dir.z * to.z;
  const fromMouth = Math.hypot(Math.max(0, Math.abs(lamb.x - pen.x) - pen.halfWidth), Math.max(0, lamb.z - front));
  if (fromMouth < HERD.funnel && cos > 0.25) return to;
  const angle = Math.acos(Math.max(-1, Math.min(1, cos)));
  if (angle > HERD.bendRange) return dir;
  const turn = Math.min(angle, HERD.bend) * Math.sign(dir.x * to.z - dir.z * to.x || 1);
  return turned(dir, turn);
}

/** `dir` turned by `angle`, the same way round as from dir to its left. */
function turned(dir: { x: number; z: number }, angle: number): { x: number; z: number } {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: dir.x * c - dir.z * s, z: dir.x * s + dir.z * c };
}

const AROUND = [1, 2, 3, 4, 5, 6].map((k) => (k * 25 * Math.PI) / 180);

/**
 * The way a lamb goes instead of into a fence (or back towards Milo): the
 * nearest clear way round, keeping to the side it last turned so it never
 * dithers. With no clear way at all, it slips past Milo, as far from him as
 * it can.
 */
function clearWay(lamb: Lamb, dir: { x: number; z: number }, fences: readonly Segment[], milo: { x: number; z: number } | null): { x: number; z: number } | null {
  const fencesClear = (u: { x: number; z: number }) => {
    const qx = lamb.x + u.x * HERD.look;
    const qz = lamb.z + u.z * HERD.look;
    for (const f of fences) {
      if (segmentDistance(qx, qz, f) < Math.min(segmentDistance(lamb.x, lamb.z, f), HERD.lambRadius + 0.2) - 1e-9) return false;
    }
    return true;
  };
  const miloRoom = (u: { x: number; z: number }) => (milo ? Math.hypot(lamb.x + u.x * HERD.look - milo.x, lamb.z + u.z * HERD.look - milo.z) : Infinity);
  const miloClear = (u: { x: number; z: number }) =>
    !milo || miloRoom(u) >= Math.min(Math.hypot(lamb.x - milo.x, lamb.z - milo.z), HERD.miloGap + 0.6) - 1e-9;
  if (fencesClear(dir) && miloClear(dir)) return dir;
  let best: { x: number; z: number } | null = null;
  for (const angle of AROUND) {
    for (const side of [lamb.side, lamb.side === 1 ? -1 : 1] as const) {
      const u = turned(dir, side * angle);
      if (!fencesClear(u)) continue;
      if (miloClear(u)) {
        lamb.side = side;
        return u;
      }
      if (!best || miloRoom(u) > miloRoom(best)) best = u;
    }
  }
  return best;
}

function segmentDistance(x: number, z: number, f: Segment): number {
  const ex = f.bx - f.ax;
  const ez = f.bz - f.az;
  const t = Math.max(0, Math.min(1, ((x - f.ax) * ex + (z - f.az) * ez) / (ex * ex + ez * ez)));
  return Math.hypot(x - (f.ax + ex * t), z - (f.az + ez * t));
}

/**
 * Keeps a lamb a lamb's width from a fence, on the side it was on at the
 * start of the step: whatever shoves it, it never ends up over the fence.
 */
function keepOff(lamb: Lamb, was: { x: number; z: number }, f: Segment): void {
  const r = HERD.lambRadius;
  const ex = f.bx - f.ax;
  const ez = f.bz - f.az;
  const length = Math.hypot(ex, ez);
  const t = Math.max(0, Math.min(1, ((lamb.x - f.ax) * ex + (lamb.z - f.az) * ez) / (length * length)));
  const cx = f.ax + ex * t;
  const cz = f.az + ez * t;
  const sideWas = (ex * (was.z - f.az) - ez * (was.x - f.ax)) / length;
  const sideNow = (ex * (lamb.z - f.az) - ez * (lamb.x - f.ax)) / length;
  const crossed = t > 0 && t < 1 && sideWas !== 0 && Math.sign(sideNow) !== Math.sign(sideWas);
  let nx = lamb.x - cx;
  let nz = lamb.z - cz;
  let d = Math.hypot(nx, nz);
  if (!crossed && d >= r) return;
  if (crossed || d < 1e-9) {
    const s = Math.sign(sideWas) || 1;
    nx = (-ez / length) * s;
    nz = (ex / length) * s;
    d = 1;
  }
  lamb.x = cx + (nx / d) * r;
  lamb.z = cz + (nz / d) * r;
}

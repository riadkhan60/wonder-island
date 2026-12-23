/**
 * Bounce the Beam, in the court below the Tower of Mirrors in Cogwheel City.
 * A lantern sends its warm light into the court, and sleepy flowers wake when
 * it has been on them for a moment. The light goes straight; a mirror sends
 * it on as it came; and the child turns the mirrors.
 *
 * One mirror and a few flowers in the first round, two and three mirrors one
 * after the other round the hedges in the second. In the third there is a
 * glass that lets half of the light through and bounces the other half, for
 * two sisters who only wake together.
 *
 * Nothing runs by itself here: the light sweeps as the mirror turns. It
 * catches on every mirror and sleeping flower it comes to, and a mirror that
 * is let go nearby settles on the very middle, so aiming is never fiddly.
 * All angles are seen from above, from east by way of south, the way a clock
 * goes; that of a mirror is where its face looks, and half a turn on it
 * stands the same.
 */
import { createRng, pick, randRange, type Rng } from "@/game/core/rng";
import { BEAM_COURT } from "@/game/world/city/sites";
import { BENCH_SPREAD, newBench, stirred, tickBench, wellDone, type Bench, type BenchEvent, type BenchState } from "./workbench";

const DEG = Math.PI / 180;

export const BEAMS = {
  turns: 3,
  /** How wide a mirror is, and how far a flower and the lantern reach from their middle. */
  mirror: 2.2,
  flower: 0.9,
  lantern: 0.7,
  /** The light a flower needs to wake, in seconds, and how long it takes to nod off again without it. */
  wake: 0.8,
  nod: 0.6,
  /** How far a mirror turns in a second, in degrees: at first, and once the button has been held for `run` seconds. */
  slow: 9,
  quick: 24,
  run: 0.8,
  /** How long it rests at what its light has come to, though the button is still held. */
  rest: 0.4,
  /** How near to that it has to be let go to settle there, in degrees, and how quickly it does. */
  near: 4.5,
  settle: 15,
  /** Turning to and fro for this many seconds is helped like sitting still. */
  long: 35,
  /** The most stretches of light there are at once. */
  rays: 14,
} as const;

/** The longest step that is taken at once, as on the bench. */
const MAX_GAP = 0.1;
/** A mirror this near to where it should stand, in radians, stands there. */
const AIMED = 0.05 * DEG;

export interface BeamBoard {
  lantern: { x: number; z: number; angle: number };
  /** The mirrors on their turntables, from the back of the court to the front; one of glass lets half of the light through. */
  mirrors: readonly { x: number; z: number; glass: boolean }[];
  hedges: readonly { x: number; z: number; radius: number }[];
  flowers: readonly { x: number; z: number }[];
  /** How the mirrors stand to begin with. */
  start: readonly number[];
  /** How they should stand, in the order that the light comes to them. In the first round it is one mirror, and a way to stand for each flower. */
  plan: readonly { mirror: number; angle: number; flower: number | null }[];
  /** Whether the flowers only wake all at once. */
  together: boolean;
}

export type BeamThing = { kind: "mirror" | "flower"; at: number };
export type BeamEnd = BeamThing | { kind: "hedge"; at: number } | { kind: "lantern" | "edge"; at: 0 };

/** One stretch of light, from where it sets out to what it comes to. */
export interface BeamRay {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  angle: number;
  /** Whether it is no more than a half of the light, from a glass on. */
  half: boolean;
  ends: BeamEnd;
}

/** The very next thing to do; nothing while a flower is waking. */
export type BeamsHint = { kind: "pick"; mirror: number } | { kind: "turn"; way: 1 | -1 } | { kind: "wait" };

export interface BeamState extends BenchState {
  turn: number;
  board: BeamBoard;
  /** The mirror that the buttons turn. */
  pick: number;
  angles: readonly number[];
  /** Which way the child is turning it, and for how long already. */
  way: 1 | 0 | -1;
  held: number;
  /** Until when it rests at what its light has come to. */
  resting: number;
  /** The mirrors that were let go and have not settled yet. */
  loose: readonly boolean[];
  /** How nearly each flower is awake, from 0 to 1, and those that are. */
  glow: readonly number[];
  awake: readonly boolean[];
  /** The sisters who have been told of as waiting for the other. */
  waits: readonly boolean[];
  /** Whether a mirror without light has been told of in this turn, whether anything has been turned in it, and when it began. */
  dark: boolean;
  touched: boolean;
  began: number;
}

export type BeamPress = "up" | "down" | "go";

export type BeamEvent =
  | { type: "ask"; round: 1 | 2 | 3; turn: number; first: boolean; flowers: number; mirrors: number }
  /** A child who has been quiet: `plain` the first time, which tells what the game is about. */
  | { type: "remind"; plain: boolean; hint: BeamsHint }
  | { type: "pick"; mirror: number }
  /** The next mirror asked for where there is only the one. */
  | { type: "end" }
  /** The light has come to the middle of something. */
  | { type: "catch"; thing: BeamThing }
  /** The mirror that is being turned has no light on it. */
  | { type: "dark"; mirror: number }
  /** One sister has her light, and waits for the other. */
  | { type: "half"; flower: number }
  | { type: "wake"; flower: number; left: number }
  | { type: "right"; right: number; need: number }
  | BenchEvent;

type Played = { state: BeamState; events: BeamEvent[] };

// ---------------------------------------------------------------------------
// The light
// ---------------------------------------------------------------------------

/** How a mirror stands that sends light which goes one way on in another. */
const standing = (comes: number, goes: number): number => (goes + comes - Math.PI) / 2;

/** How far to turn a mirror from one way of standing to another, by the short way. */
function short(from: number, to: number): number {
  const by = (to - from) % Math.PI;
  return by > Math.PI / 2 ? by - Math.PI : by <= -Math.PI / 2 ? by + Math.PI : by;
}

/** What light comes to first, from a place in one direction, and how far that is. `off` is the mirror it sets out from. */
function cast(board: BeamBoard, angles: readonly number[], x: number, z: number, angle: number, off: number, first: boolean): { far: number; ends: BeamEnd } {
  const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
  let far = Math.min(
    dx > 0 ? (BEAM_COURT.halfX - x) / dx : dx < 0 ? (-BEAM_COURT.halfX - x) / dx : Infinity,
    dz > 0 ? (BEAM_COURT.halfZ - z) / dz : dz < 0 ? (-BEAM_COURT.halfZ - z) / dz : Infinity,
  );
  let ends: BeamEnd = { kind: "edge", at: 0 };
  const round = (p: { x: number; z: number }, radius: number, end: BeamEnd) => {
    const along = (p.x - x) * dx + (p.z - z) * dz;
    const beside = (p.x - x) * dz - (p.z - z) * dx;
    if (along <= 0 || Math.abs(beside) >= radius) return;
    const at = along - Math.sqrt(radius * radius - beside * beside);
    if (at < far) [far, ends] = [at, end];
  };
  board.hedges.forEach((h, at) => round(h, h.radius, { kind: "hedge", at }));
  board.flowers.forEach((f, at) => round(f, BEAMS.flower, { kind: "flower", at }));
  if (!first) round(board.lantern, BEAMS.lantern, { kind: "lantern", at: 0 });
  board.mirrors.forEach((m, at) => {
    if (at === off) return;
    const [nx, nz] = [Math.cos(angles[at]), Math.sin(angles[at])];
    const facing = dx * nx + dz * nz;
    // Seen from the side a mirror is no more than a line, and light goes past it.
    if (Math.abs(facing) < 0.01) return;
    const there = ((m.x - x) * nx + (m.z - z) * nz) / facing;
    if (there <= 0 || there >= far) return;
    if (Math.abs((x + dx * there - m.x) * nz - (z + dz * there - m.z) * nx) <= BEAMS.mirror / 2) [far, ends] = [there, { kind: "mirror", at }];
  });
  return { far, ends };
}

/** Every stretch of light there is, with the mirrors standing like this: each comes after the one it goes on from. */
export function traceBeams(board: BeamBoard, angles: readonly number[]): BeamRay[] {
  const rays: BeamRay[] = [];
  const open = [{ x: board.lantern.x, z: board.lantern.z, angle: board.lantern.angle, half: false, off: -1 }];
  for (let i = 0; i < open.length && rays.length < BEAMS.rays; i++) {
    const { x, z, angle, half, off } = open[i];
    const { far, ends } = cast(board, angles, x, z, angle, off, i === 0);
    const [x1, z1] = [x + Math.cos(angle) * far, z + Math.sin(angle) * far];
    rays.push({ x0: x, z0: z, x1, z1, angle, half, ends });
    if (ends.kind !== "mirror") continue;
    const { glass } = board.mirrors[ends.at];
    open.push({ x: x1, z: z1, angle: 2 * angles[ends.at] + Math.PI - angle, half: half || glass, off: ends.at });
    if (glass) open.push({ x: x1, z: z1, angle, half: true, off: ends.at });
  }
  return rays;
}

/** The flowers with light on them. */
const litBy = (rays: readonly BeamRay[]): number[] => rays.flatMap(({ ends }) => (ends.kind === "flower" ? [ends.at] : []));

/**
 * What the light off a mirror can be turned to: every other mirror and every
 * sleeping flower in sight of it, and how the mirror stands then. `on` is what
 * it is on now. Null for a mirror with no light on it.
 */
function catches(s: BeamState, mirror: number): { on: BeamEnd; can: { thing: BeamThing; angle: number }[] } | null {
  const { board, angles, awake } = s;
  const ray = traceBeams(board, angles).find(({ ends }) => ends.kind === "mirror" && ends.at === mirror);
  if (!ray) return null;
  const { x1: x, z1: z, angle } = ray;
  const things = [
    ...board.mirrors.map((m, at) => ({ thing: { kind: "mirror" as const, at }, x: m.x, z: m.z })).filter(({ thing }) => thing.at !== mirror),
    ...board.flowers.map((f, at) => ({ thing: { kind: "flower" as const, at }, x: f.x, z: f.z })).filter(({ thing }) => !awake[thing.at]),
  ];
  const can = things.flatMap(({ thing, x: tx, z: tz }) => {
    const goes = Math.atan2(tz - z, tx - x);
    const { far, ends } = cast(board, angles, x, z, goes, mirror, false);
    const seen = (ends.kind === thing.kind && ends.at === thing.at) || far >= Math.hypot(tx - x, tz - z);
    return seen ? [{ thing, angle: standing(angle, goes) }] : [];
  });
  return { on: cast(board, angles, x, z, 2 * angles[mirror] + Math.PI - angle, mirror, false).ends, can };
}

/** Whether a mirror waits for its light. */
export const inTheDark = (state: BeamState, mirror: number): boolean => catches(state, mirror) === null;

/**
 * Whether light goes past a mirror that has none on it, so near that it falls
 * on it once the mirror is turned to face it: seen from the side a mirror
 * lets its light by, and for that moment it seems to wait for some.
 */
function goesBy({ board, angles }: BeamState, mirror: number): boolean {
  const stands = { ...board.mirrors[mirror], r: 0 };
  return traceBeams(board, angles).some(({ x0, z0, x1, z1 }) => beside(stands, { x: x0, z: z0, r: 0 }, { x: x1, z: z1, r: 0 }).off < BEAMS.mirror / 2);
}

// ---------------------------------------------------------------------------
// The courts
// ---------------------------------------------------------------------------

/** Anything that stands in the court, and how far it reaches from its middle. */
interface Spot {
  x: number;
  z: number;
  r: number;
}

/** The room there is between any two things, and between the light on its way and what it is not meant for. */
const ROOM = 0.5;
const CLEAR = 0.3;
/** How far light goes from one thing to the next, and how much a mirror bends its way, in degrees. */
const FAR = { least: 4, most: 12 };
const BEND = { least: 48, most: 140 };

const between = (a: Spot, b: Spot): number => Math.hypot(b.x - a.x, b.z - a.z);
const towards = (a: Spot, b: Spot): number => Math.atan2(b.z - a.z, b.x - a.x);
/** The bend from one direction to another, in degrees. */
const bend = (from: number, to: number): number => Math.abs(Math.atan2(Math.sin(to - from), Math.cos(to - from))) / DEG;

/** How far along the straight line from `a` to `b` a thing is, from 0 to 1, and how far beside it. */
function beside(p: Spot, a: Spot, b: Spot): { part: number; off: number } {
  const length = between(a, b);
  const [dx, dz] = [(b.x - a.x) / length, (b.z - a.z) / length];
  const part = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / length));
  return { part, off: Math.hypot(a.x + (b.x - a.x) * part - p.x, a.z + (b.z - a.z) * part - p.z) };
}

/** Whether a hedge hides one thing from another altogether. Light sets out from as far beside the first one's middle as `from.r`. */
function hides(hedge: Spot, from: Spot, to: Spot): boolean {
  const { part, off } = beside(hedge, from, to);
  return hedge.r >= off + from.r * (1 - part) + to.r * part;
}

/** One try at a court, or null if this one will not do. */
function drawnCourt(rng: Rng, round: number, turn: number): BeamBoard | null {
  const spots: Spot[] = [];
  const legs: [Spot, Spot][] = [];
  const hedges: Spot[] = [];
  const inside = ({ x, z, r }: Spot) => Math.abs(x) + r <= BEAM_COURT.halfX && Math.abs(z) + r <= BEAM_COURT.halfZ;
  const free = (p: Spot) => inside(p) && spots.every((q) => between(p, q) >= p.r + q.r + ROOM) && legs.every(([a, b]) => beside(p, a, b).off >= p.r + CLEAR);
  const anywhere = (r: number): Spot => ({ x: randRange(rng, r - BEAM_COURT.halfX, BEAM_COURT.halfX - r), z: randRange(rng, r - BEAM_COURT.halfZ, BEAM_COURT.halfZ - r), r });
  /** A new thing that light comes to from `from`, bent there on its way from `before`, or going straight on. */
  const next = (from: Spot, before: Spot | null, r: number, straight = false): Spot | null => {
    for (let i = 0; i < 24; i++) {
      let p = anywhere(r);
      if (straight && before) {
        const [way, far] = [towards(before, from), randRange(rng, FAR.least, FAR.most)];
        p = { x: from.x + Math.cos(way) * far, z: from.z + Math.sin(way) * far, r };
      }
      const far = between(from, p);
      if (far < FAR.least || far > FAR.most || !free(p)) continue;
      const bent = before ? bend(towards(before, from), towards(from, p)) : BEND.least;
      if (!straight && (bent < BEND.least || bent > BEND.most)) continue;
      if (!spots.every((q) => q === from || beside(q, from, p).off >= q.r + CLEAR)) continue;
      spots.push(p);
      legs.push([from, p]);
      return p;
    }
    return null;
  };
  /** Sees to it that a hedge hides one thing from another. */
  const hidden = (from: Spot, to: Spot): boolean => {
    if (hedges.some((h) => hides(h, from, to))) return true;
    for (let i = 0; i < 16; i++) {
      const part = randRange(rng, 0.25, 0.75);
      const h = { x: from.x + (to.x - from.x) * part + randRange(rng, -0.4, 0.4), z: from.z + (to.z - from.z) * part + randRange(rng, -0.4, 0.4), r: randRange(rng, 1.1, 1.8) };
      if (!free(h) || !hides(h, from, to)) continue;
      hedges.push(h);
      spots.push(h);
      return true;
    }
    return false;
  };
  /** The first mirror's light always comes from its very middle; that of the others from anywhere on them. */
  const middle = (p: Spot): Spot => ({ ...p, r: 0 });

  // The lantern at the edge of the court, and what its light comes to first.
  const side = pick(rng, [0, 1, 2, 3]);
  const lantern = { ...anywhere(BEAMS.lantern) };
  if (side < 2) lantern.x = (side === 0 ? -1 : 1) * (BEAM_COURT.halfX - BEAMS.lantern);
  else lantern.z = (side === 2 ? -1 : 1) * (BEAM_COURT.halfZ - BEAMS.lantern);
  spots.push(lantern);
  const wide = BEAMS.mirror / 2;
  const first = next(lantern, null, wide);
  if (!first) return null;
  const mirrors = [first];
  const flowers: Spot[] = [];
  /** How the mirrors should stand: which one, and what comes before and after it. */
  const steps: { mirror: Spot; before: Spot; after: Spot; flower: number | null }[] = [];
  const add = (from: Spot, before: Spot, r: number, straight = false): Spot | null => {
    const p = next(from, before, r, straight);
    if (!p) return null;
    (r === wide ? mirrors : flowers).push(p);
    if (!straight) steps.push({ mirror: from, before, after: p, flower: round === 1 ? flowers.length - 1 : null });
    return p;
  };

  if (round === 1) {
    for (let i = 0; i <= turn; i++) {
      const flower = add(first, lantern, BEAMS.flower);
      if (!flower || flowers.slice(0, -1).some((other) => bend(towards(first, other), towards(first, flower)) < 40)) return null;
    }
  } else if (round === 2) {
    const many = [2, 3, 3][turn];
    const way = [lantern, first];
    for (let i = 1; i <= many; i++) {
      const p = add(way[i], way[i - 1], i === many ? BEAMS.flower : wide);
      if (!p) return null;
      way.push(p);
    }
    const [flower] = flowers;
    // Nothing nearer than by all of them.
    if (!hidden(middle(first), flower)) return null;
    if (many === 3 && (!hidden(middle(first), mirrors[2]) || !hidden(mirrors[1], flower))) return null;
    if (turn === 2) {
      // One mirror more than it takes, and no short way by that one either.
      const spare = Array.from({ length: 12 }, () => anywhere(wide)).find(free);
      if (!spare) return null;
      const sees = (from: Spot, to: Spot) => !hedges.some((h) => hides(h, from, to));
      if (sees(middle(first), spare) && sees(spare, flower)) return null;
      mirrors.push(spare);
      spots.push(spare);
    }
  } else {
    // Straight on through the glass to one sister, and off it to the other, with a mirror on the way or without.
    const over = turn === 0 ? [false, false] : turn === 2 ? [true, true] : pick(rng, [[true, false], [false, true]]);
    for (const [i, byMirror] of over.entries()) {
      const p = add(first, lantern, byMirror ? wide : BEAMS.flower, i === 0);
      if (!p) return null;
      if (!byMirror) continue;
      const flower = add(p, first, BEAMS.flower);
      if (!flower || (over[1] && !hidden(middle(first), flower))) return null;
    }
  }
  // Two hedges at least, so that the light has something to come to.
  while (hedges.length < 2) {
    const h = Array.from({ length: 12 }, () => anywhere(randRange(rng, 1, 1.5))).find(free);
    if (!h) return null;
    hedges.push(h);
    spots.push(h);
  }

  const order = [...mirrors].sort((a, b) => a.z - b.z);
  const plan = steps.map(({ mirror, before, after, flower }) => ({ mirror: order.indexOf(mirror), angle: standing(towards(before, mirror), towards(mirror, after)), flower }));
  const bare = {
    lantern: { x: lantern.x, z: lantern.z, angle: towards(lantern, first) },
    mirrors: order.map((m) => ({ x: m.x, z: m.z, glass: round === 3 && m === first })),
    hedges: hedges.map(({ x, z, r }) => ({ x, z, radius: r })),
    flowers: flowers.map(({ x, z }) => ({ x, z })),
    plan,
    together: round === 3,
  };
  // To begin with the first mirror's light goes to nothing, and every mirror is a good way off.
  for (let i = 0; i < 20; i++) {
    const start = order.map(() => randRange(rng, 0, Math.PI));
    if (plan.some(({ mirror, angle }) => Math.abs(short(start[mirror], angle)) < 15 * DEG)) continue;
    const board = { ...bare, start };
    const rays = traceBeams(board, start);
    // A mirror seen from the side sends nothing on.
    if (rays.length < 2) continue;
    const off = bend(rays[0].angle, rays[1].angle);
    if (off < 40 || off > 150 || !["edge", "hedge"].includes(rays[1].ends.kind)) continue;
    // Only the light that goes straight through the glass may be on a flower already.
    if (litBy(rays.filter((ray) => !(round === 3 && ray.angle === rays[0].angle))).length > 0) continue;
    return board;
  }
  return null;
}

/** The court of a turn of a round: the same one for the same seed. */
export function dealBeams(round: number, seed: number, turn: number): BeamBoard {
  const rng = createRng(seed + turn * BENCH_SPREAD + round * 401);
  for (;;) {
    const board = drawnCourt(rng, round, turn);
    if (board) return board;
  }
}

function dealt(round: number, seed: number, turn: number, began: number) {
  const board = dealBeams(round, seed, turn);
  const none = board.flowers.map(() => false);
  return {
    turn,
    board,
    pick: board.plan[0].mirror,
    angles: board.start,
    way: 0 as const,
    held: 0,
    resting: 0,
    loose: board.mirrors.map(() => false),
    glow: board.flowers.map(() => 0),
    awake: none,
    waits: none,
    dark: false,
    touched: false,
    began,
  };
}

// ---------------------------------------------------------------------------
// A round
// ---------------------------------------------------------------------------

/** A round of Bounce the Beam, ready to play. */
export function startBeams(round: number, seed: number, now: number): BeamState {
  const bench = newBench(round, seed, now, BEAMS.turns);
  return { ...bench, ...dealt(bench.round, seed, 0, 0) };
}

/** The very next thing to do, so that the sleeping flowers get their light. */
export function beamsHint(s: BeamState): BeamsHint {
  const { board, angles, awake } = s;
  const off = ({ mirror, angle }: BeamBoard["plan"][number]) => short(angles[mirror], angle);
  // In the first round the nearest flower that sleeps; in the others the first mirror on the way that stands wrong.
  const step =
    s.round === 1
      ? board.plan.filter(({ flower }) => !awake[flower!]).sort((a, b) => Math.abs(off(a)) - Math.abs(off(b)))[0]
      : board.plan.find((one) => Math.abs(off(one)) > AIMED);
  if (!step || Math.abs(off(step)) <= AIMED) return { kind: "wait" };
  if (step.mirror !== s.pick) return { kind: "pick", mirror: step.mirror };
  return { kind: "turn", way: off(step) > 0 ? 1 : -1 };
}

const BENCH_OF: Bench<BeamState, BeamEvent> = {
  ask: ({ round, turn, board }, first) => ({ type: "ask", round, turn, first, flowers: board.flowers.length, mirrors: board.mirrors.length }),
  remind: (s) => ({ type: "remind", plain: !s.lit, hint: beamsHint(s) }),
  next: (s) => ({ ...s, ...dealt(s.round, s.seed, s.turn + 1, s.played) }),
  // Nothing runs by itself here, and nothing is ever a try that did not come out.
  again: (s) => s,
  run: (s) => ({ state: s, events: [] }),
};

/**
 * The quiet spell begins again with what the child does, for as long as they
 * are finding things out. Whoever has been at it for long is helped as if they
 * had stopped; and once the help is lit only doing what it says counts, so
 * that whoever goes on doing something else is told of it again.
 */
function doing(s: BeamState, does: BeamsHint): BeamState {
  if (!s.lit) return s.played - s.began < BEAMS.long ? stirred(s) : s;
  const next = beamsHint(s);
  const asSaid = does.kind === "turn" ? next.kind === "turn" && next.way === does.way : does.kind === "pick" && next.kind === "pick" && next.mirror === does.mirror;
  return asSaid ? stirred(s) : s;
}

/** A moment of the mirrors: the one that is held turns, and those that were let go settle. */
function turned(state: BeamState, dt: number, push: number): Played {
  const way = Math.abs(push) < 0.2 ? 0 : push > 0 ? 1 : -1;
  const on = way !== 0 && way === state.way;
  const events: BeamEvent[] = [];
  let resting = on ? state.resting : 0;
  if (resting === Infinity) {
    // The flower it was to stay at is awake, and the next one is further round the same way: whoever holds the button still goes on to that.
    const next = beamsHint(state);
    if (next.kind === "turn" && next.way === way) resting = state.played + BEAMS.rest;
  }
  let s: BeamState = { ...state, way, held: on ? state.held + dt : 0, resting };
  const stand = (mirror: number, angle: number, loose: boolean) => {
    s = { ...s, angles: s.angles.map((was, i) => (i === mirror ? angle : was)), loose: s.loose.map((was, i) => (i === mirror ? loose : was)) };
  };
  if (way !== 0) {
    const mirror = s.pick;
    s = { ...doing(s, { kind: "turn", way }), touched: true };
    const light = catches(s, mirror);
    if (!light && !s.dark && s.held > 0.3 && !goesBy(s, mirror)) {
      events.push({ type: "dark", mirror });
      s = { ...s, dark: true };
    }
    if (s.played >= s.resting) {
      const from = s.angles[mirror];
      const pace = BEAMS.slow + (BEAMS.quick - BEAMS.slow) * Math.min(1, s.held / BEAMS.run);
      const step = pace * DEG * Math.min(1, Math.abs(push)) * dt;
      const ahead = (light?.can ?? [])
        .map((one) => ({ ...one, by: (((way * (one.angle - from)) % Math.PI) + Math.PI) % Math.PI }))
        .filter(({ by }) => by > 1e-7 && by <= step)
        .sort((a, b) => a.by - b.by);
      if (ahead.length > 0) {
        const [{ thing, angle, by }] = ahead;
        // Once the help is lit, a mirror that stands as it should stays there until the button is let go.
        const there = s.lit && s.board.plan.some((one) => one.mirror === mirror && Math.abs(short(one.angle, angle)) <= AIMED);
        stand(mirror, from + way * by, true);
        s = { ...s, resting: there ? Infinity : s.played + BEAMS.rest };
        events.push({ type: "catch", thing });
      } else stand(mirror, from + way * step, true);
    }
  }
  s.loose.forEach((loose, mirror) => {
    if (!loose || (way !== 0 && mirror === s.pick)) return;
    const light = catches(s, mirror);
    const from = s.angles[mirror];
    const [near] = (light?.can ?? [])
      .map((one) => ({ ...one, by: short(from, one.angle) }))
      .filter(({ thing, by }) => Math.abs(by) <= BEAMS.near * DEG || (light!.on.kind === thing.kind && light!.on.at === thing.at))
      .sort((a, b) => Math.abs(a.by) - Math.abs(b.by));
    const most = BEAMS.settle * DEG * dt;
    if (!near || Math.abs(near.by) < 1e-7) return stand(mirror, from, false);
    if (Math.abs(near.by) > most) return stand(mirror, from + Math.sign(near.by) * most, true);
    stand(mirror, from + near.by, false);
    events.push({ type: "catch", thing: near.thing });
  });
  return { state: s, events };
}

/** A moment of the flowers: those with light wake, and the others nod off again. */
function warmed(state: BeamState, dt: number): Played {
  const { board, awake } = state;
  const events: BeamEvent[] = [];
  const lit = litBy(traceBeams(board, state.angles));
  const glow = state.glow.map((was, i) => (awake[i] ? 1 : lit.includes(i) ? Math.min(1, was + dt / BEAMS.wake) : Math.max(0, was - dt / BEAMS.nod)));
  let s: BeamState = { ...state, glow };
  const full = glow.map((g) => g === 1);
  if (board.together && !full.every(Boolean)) {
    const flower = full.findIndex((is, i) => is && !s.waits[i]);
    if (flower >= 0) {
      if (s.touched) events.push({ type: "half", flower });
      s = { ...s, waits: s.waits.map((was, i) => was || i === flower) };
    }
    return { state: s, events };
  }
  full.forEach((is, flower) => {
    if (!is || s.awake[flower]) return;
    s = { ...s, awake: s.awake.map((was, i) => was || i === flower) };
    events.push({ type: "wake", flower, left: s.awake.filter((one) => !one).length });
  });
  if (events.length > 0) s = stirred(s);
  if (!s.awake.every(Boolean)) return { state: s, events };
  events.push({ type: "right", right: s.right + 1, need: s.need });
  return { state: wellDone(s), events };
}

/**
 * Moves the game on to `now`. `push` is how the child turns the mirror that is
 * picked out: 1 the way a clock goes, -1 the other way, and less for a stick
 * that is not pushed all the way.
 */
export function tickBeams(state: BeamState, now: number, push: number, talking = false): Played {
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  const events: BeamEvent[] = [];
  let s = state;
  if (s.phase === "play" && s.asked && dt > 0) {
    const mirrors = turned(s, dt, push);
    const flowers = warmed(mirrors.state, dt);
    events.push(...mirrors.events, ...flowers.events);
    s = flowers.state;
  }
  const bench = tickBench(s, now, BENCH_OF, talking);
  return { state: bench.state, events: [...events, ...bench.events] };
}

/** A tap on a mirror picks it out for the buttons. */
export function pickMirror(state: BeamState, mirror: number): Played {
  if (state.phase !== "play" || !(mirror in state.board.mirrors) || mirror === state.pick) return { state, events: [] };
  return { state: { ...doing(state, { kind: "pick", mirror }), pick: mirror, way: 0, held: 0, resting: 0 }, events: [{ type: "pick", mirror }] };
}

/** A button pressed: up and down go through the mirrors, back and front, and go takes the next one. Left and right turn, for as long as they are held. */
export function pressBeams(state: BeamState, press: BeamPress): Played {
  const many = state.board.mirrors.length;
  if (many === 1 && state.phase === "play") return { state, events: [{ type: "end" }] };
  return pickMirror(state, (state.pick + (press === "up" ? many - 1 : 1)) % many);
}

/** The light as it is to be seen at this moment. */
export const beamsNow = (state: BeamState): BeamRay[] => traceBeams(state.board, state.angles);

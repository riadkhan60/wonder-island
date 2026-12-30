/**
 * Pond Laps, over the pond of Dewdrop Garden, with Darcy the dragonfly.
 *
 * Milo flies Shimmer round the pond through rings of bent reed, with two or
 * three friendly damselflies for company: Glint, Twizzle and Sunbeam. The
 * child has her all to themselves, forward and round, up and down, just as
 * when they fly about the garden. In the first round the rings hang at one
 * height; in the second they hang high and low; in the third there is a lap
 * and a flyer more.
 *
 * A ring gives a little puff of speed, and one that is missed costs nothing.
 * After two missed the next few glow, Darcy calls which way each is, and they
 * draw Shimmer gently in. The others wait for a child who is far
 * behind and catch up with one who is far ahead, and whoever flies all the
 * laps has finished the round, whatever the place. A child who only pushes
 * forward soon has her nose among the bulrushes: there it comes round to the
 * next ring by itself, so that forward is right again.
 */
import { angleDelta, clamp, lerp, smoothstep, wrapAngle } from "@/game/core/math";
import { createRng, randRange } from "@/game/core/rng";
import { POND } from "@/game/world/garden/sites";
import { aheadAlong, nearestNear, poseAt, skyLoop, wrapAlong, type Track } from "@/game/world/track";
import { FLYING, startShimmer, tickShimmer, type AirWorld, type FlightHands, type ShimmerEvent, type ShimmerState } from "./dragonflyFlight";

/** How the laps are flown, in metres and seconds. */
export const LAPS = {
  laps: [2, 2, 3],
  /** How far a ring reaches from its middle to its reed, and how much of that Shimmer can pass through. */
  ring: 2.5,
  through: 2.35,
  /** The puff of speed a ring gives, and the most it takes her to. */
  puff: 3.5,
  best: 13,
  /** The word before the start, and the cheer after the end. */
  ready: 2.2,
  cheer: 3,
  /** Rings missed before the next ones light up, how many of those she flies through before they are plain again, how near a lit one starts to draw her in, and how fast. */
  litAfter: 2,
  litFor: 3,
  draw: 11,
  drawPace: 3,
  /** Further from the course than this for so long, and the way back is shown. */
  off: 10,
  astrayAfter: 3,
  /** This long without getting anywhere, or since the way back was told, and Darcy says how to fly on. */
  still: 14,
  /** Pushed on for this long and coming on no faster than this, she is held among the stems: then her nose turns towards the next ring, this fast, until it is this near to it. */
  held: 2,
  heldPace: 1.5,
  noseTurn: 0.8,
  noseNear: 0.15,
  /** The others' pace round the course, how much each is slower than the one before, and how far ahead of Milo they wait. */
  rivalPace: 8.2,
  rivalLess: 0.6,
  wait: 16,
} as const;

/** The loop flown over the water, eastwards from the south shore, wobbling a little so it is not a plain circle. */
const POINTS = 12;
export const POND_TRACK: Track = skyLoop(
  Array.from({ length: POINTS }, (_, i) => {
    const angle = Math.PI / 2 - (i * Math.PI * 2) / POINTS;
    const out = 17 + 1.1 * Math.sin(3 * angle);
    return { x: POND.x + Math.cos(angle) * out, y: 0, z: POND.z + Math.sin(angle) * out };
  }),
);

export interface LapRing {
  x: number;
  y: number;
  z: number;
  /** Which way it is flown through. */
  dirX: number;
  dirZ: number;
  /** How far round the course it hangs. */
  along: number;
}

/** The heights of a lap's rings over the water, in each round. */
const RING_HEIGHTS = [
  [3, 3, 3, 3, 3, 3, 3, 3],
  [2.4, 5.6, 2.4, 5.6, 3.4, 6.4, 3.4, 5.6],
  [2.4, 5, 7.6, 5, 2.4, 5.8, 7.6, 4.4],
] as const;

const RINGS: readonly (readonly LapRing[])[] = RING_HEIGHTS.map((heights) =>
  heights.map((y, i) => {
    const along = ((i + 0.75) * POND_TRACK.length) / heights.length;
    const { x, z, dirX, dirZ } = poseAt(POND_TRACK, along);
    return { x, y, z, dirX, dirZ, along };
  }),
);

/** The rings of one lap of a round, in the order they are flown through. */
export const ringsOf = (round: number): readonly LapRing[] => RINGS[round - 1];

export type RivalId = "glint" | "twizzle" | "sunbeam";
const RIVALS: readonly (readonly RivalId[])[] = [
  ["glint", "twizzle"],
  ["glint", "twizzle"],
  ["glint", "twizzle", "sunbeam"],
];
export const RIVAL_NAMES: Readonly<Record<RivalId, string>> = { glint: "Glint", twizzle: "Twizzle", sunbeam: "Sunbeam" };
/** How far to the side of the middle of the course each flies, and how far above or below the rings' middles. */
const LANES = [
  { side: 1.3, up: 0.4 },
  { side: -1.4, up: -0.3 },
  { side: 0.2, up: 1.1 },
] as const;

export interface Rival {
  id: RivalId;
  /** How far it has flown since the start. */
  progress: number;
  pace: number;
}

export type LapsPhase = "ready" | "race" | "finish" | "done";

export interface LapsState {
  phase: LapsPhase;
  round: number;
  time: number;
  played: number;
  /** When this phase began, or she last got any further round. */
  since: number;
  flyer: ShimmerState;
  /** How far round she has flown since the start, all laps together. */
  progress: number;
  /** The ring she flies to next, counted through all the laps. */
  next: number;
  /** Rings missed since they were last lit, and how many lit ones are still to be flown through: the next is lit while there are any. */
  misses: number;
  lit: number;
  /** Rings flown through. */
  through: number;
  /** Since when she has been far from the course, or null; and whether the way back has been shown. */
  offSince: number | null;
  astray: boolean;
  /** How long she has been held up with go held, and whether her nose is coming round. */
  held: number;
  nosing: boolean;
  rivals: readonly Rival[];
  /** Milo's place once he is home, from 1. */
  place: number | null;
  said: boolean;
}

export type RingWay = "up" | "down" | "left" | "right" | "ahead";

export type LapsEvent =
  | { type: "ready" }
  | { type: "go" }
  | { type: "ring"; through: number }
  | { type: "miss"; misses: number }
  /** The next ring is lit, and which way it is. */
  | { type: "call"; way: RingWay }
  /** A lap flown; `left` are still to fly. */
  | { type: "lap"; lap: number; left: number }
  | { type: "astray" }
  /** She has not come on for a good while: which way the next ring is, which is lit now. */
  | { type: "waiting"; way: RingWay }
  | { type: "fly"; event: ShimmerEvent }
  | { type: "finish"; place: number }
  | { type: "done"; passed: true };

type Played = { state: LapsState; events: LapsEvent[] };

const MAX_GAP = 0.1;
/** She starts this high over the water. */
const START_HEIGHT = 3;
/** How far round the course she is looked for from where she was. */
const WINDOW = 12;

const lapsOf = (s: Pick<LapsState, "round">) => LAPS.laps[s.round - 1];
const whole = (s: Pick<LapsState, "round">) => lapsOf(s) * POND_TRACK.length;

/** A round of Pond Laps: Shimmer over the start with Milo on her back. A round there is none of is played as the nearest there is. */
export function startLaps(round: number, seed: number, now: number): LapsState {
  const at = Math.max(1, Math.min(LAPS.laps.length, round));
  const start = poseAt(POND_TRACK, 0);
  const rng = createRng(seed);
  return {
    phase: "ready",
    round: at,
    time: now,
    played: 0,
    since: 0,
    flyer: { ...startShimmer({ x: start.x, y: 0, z: start.z }, now, Math.atan2(start.dirX, start.dirZ)), mode: "flying", y: START_HEIGHT },
    progress: 0,
    next: 0,
    misses: 0,
    lit: 0,
    through: 0,
    offSince: null,
    astray: false,
    held: 0,
    nosing: false,
    rivals: RIVALS[at - 1].map((id, i) => ({ id, progress: 1.5 - i * 1.5, pace: LAPS.rivalPace - i * LAPS.rivalLess + randRange(rng, -0.3, 0.3) })),
    place: null,
    said: false,
  };
}

/** The ring flown to next, or null once the last is behind her. */
export function nextRing(s: LapsState): LapRing | null {
  const rings = ringsOf(s.round);
  return s.next < rings.length * lapsOf(s) ? rings[s.next % rings.length] : null;
}

/** The height the course runs at: from each ring's to the next. */
function courseHeight(round: number, along: number): number {
  const rings = ringsOf(round);
  const L = POND_TRACK.length;
  const at = wrapAlong(POND_TRACK, along);
  const i = rings.findIndex((r) => r.along > at);
  const after = i < 0 ? 0 : i;
  const before = (after - 1 + rings.length) % rings.length;
  const gap = wrapAlong(POND_TRACK, rings[after].along - rings[before].along) || L;
  return lerp(rings[before].y, rings[after].y, smoothstep(0, gap, wrapAlong(POND_TRACK, at - rings[before].along)));
}

/** The way on from where she is on the course: a place a few steps ahead, for the arrow that shows it. */
export function lapsGuide(s: LapsState): { x: number; y: number; z: number } {
  const along = s.progress + 7;
  const { x, z } = poseAt(POND_TRACK, along);
  return { x, y: courseHeight(s.round, along), z };
}

/** Where one of the others is, and which way it faces. */
export function rivalPose(s: LapsState, index: number): { x: number; y: number; z: number; yaw: number } {
  const rival = s.rivals[index];
  const lane = LANES[index];
  const { x, z, dirX, dirZ } = poseAt(POND_TRACK, rival.progress);
  // The right of the way along is (-dirZ, dirX).
  return {
    x: x - dirZ * lane.side,
    y: courseHeight(s.round, rival.progress) + lane.up + Math.sin(rival.progress * 0.35 + index * 2) * 0.25,
    z: z + dirX * lane.side,
    yaw: Math.atan2(dirX, dirZ),
  };
}

/** Moves the race on to `now`. `hands` is null while the child's hands are busy with something else, when Shimmer hovers. */
export function tickLaps(state: LapsState, now: number, hands: FlightHands | null, world: AirWorld): Played {
  const events: LapsEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ready" });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step({ ...s, time: now, played: s.played + dt }, dt, hands, world, events);
  return { state: { ...s, time: now }, events };
}

function step(s: LapsState, dt: number, hands: FlightHands | null, world: AirWorld, events: LapsEvent[]): LapsState {
  const waited = s.played - s.since;
  switch (s.phase) {
    case "ready": {
      const hovering = { ...s, flyer: moved(s, null, world, events) };
      if (waited < LAPS.ready) return hovering;
      events.push({ type: "go" });
      return { ...hovering, phase: "race", since: s.played };
    }
    case "race":
      return raced(s, dt, hands, world, events);
    case "finish": {
      const on = { ...s, flyer: moved(s, null, world, events), rivals: othersOn(s, dt) };
      if (waited < LAPS.cheer) return on;
      events.push({ type: "done", passed: true });
      return { ...on, phase: "done" };
    }
    default:
      return s;
  }
}

/** Shimmer a moment on, flown by the rules she always flies by. */
function moved(s: LapsState, hands: FlightHands | null, world: AirWorld, events: LapsEvent[]): ShimmerState {
  const flown = tickShimmer(s.flyer, s.time, hands, world, s.flyer);
  for (const event of flown.events) events.push({ type: "fly", event });
  return flown.state;
}

function raced(before: LapsState, dt: number, hands: FlightHands | null, world: AirWorld, events: LapsEvent[]): LapsState {
  let s: LapsState = nosed(before, { ...before, flyer: drawnIn(before, moved(before, hands, world, events), hands, dt) }, hands, dt);
  s = { ...s, rivals: othersOn(s, dt) };
  s = further(s, events);
  s = ringed(before.flyer, s, events);
  if (s.progress < whole(s)) return s;
  const place = 1 + s.rivals.filter((r) => r.progress >= whole(s)).length;
  events.push({ type: "finish", place });
  return { ...s, phase: "finish", place, since: s.played, lit: 0 };
}

/** Held up among the stems with go held, or gone astray and still only going forward, she turns her nose to the next ring; not while the child turns her. */
function nosed(before: LapsState, s: LapsState, hands: FlightHands | null, dt: number): LapsState {
  const ring = nextRing(s);
  if (!ring || !hands || hands.go < 0.3 || Math.abs(hands.turn) > 0.3) return { ...s, held: 0, nosing: false };
  const { x, z, yaw } = s.flyer;
  const pace = Math.hypot(x - before.flyer.x, z - before.flyer.z) / dt;
  const held = pace < LAPS.heldPace ? s.held + dt : 0;
  const nosing = s.nosing || s.astray || held >= LAPS.held;
  if (!nosing) return { ...s, held };
  const off = angleDelta(yaw, Math.atan2(ring.x - x, ring.z - z));
  const turn = clamp(off, -LAPS.noseTurn * dt, LAPS.noseTurn * dt);
  return { ...s, held, nosing: Math.abs(off) > LAPS.noseNear, flyer: { ...s.flyer, yaw: wrapAngle(yaw + turn) } };
}

/** A lit ring draws her gently towards the line through its middle as she comes up to it. */
function drawnIn(s: LapsState, flyer: ShimmerState, hands: FlightHands | null, dt: number): ShimmerState {
  const ring = nextRing(s);
  if (s.lit === 0 || !ring || !hands || hands.go <= 0) return flyer;
  const dx = ring.x - flyer.x;
  const dz = ring.z - flyer.z;
  const ahead = dx * ring.dirX + dz * ring.dirZ;
  if (ahead < 0 || ahead > LAPS.draw) return flyer;
  const across = -dx * ring.dirZ + dz * ring.dirX;
  if (Math.abs(across) > LAPS.draw) return flyer;
  const pull = LAPS.drawPace * dt;
  const side = clamp(across, -pull, pull) * 0.6;
  return { ...flyer, x: flyer.x - ring.dirZ * side, y: flyer.y + clamp(ring.y - flyer.y, -pull, pull), z: flyer.z + ring.dirX * side };
}

/** How far round she is now: only ever further, and only for flying along the course, not over the middle of it. */
function further(s: LapsState, events: LapsEvent[]): LapsState {
  const was = wrapAlong(POND_TRACK, s.progress);
  const near = nearestNear(POND_TRACK, s.flyer.x, s.flyer.z, was, WINDOW);
  const on = aheadAlong(POND_TRACK, was, near.along);
  if (near.distance > LAPS.off) {
    const offSince = s.offSince ?? s.played;
    // Once it has been said, it is said again only now and then.
    if (s.astray ? s.played - s.since < LAPS.still : s.played - offSince < LAPS.astrayAfter) return { ...s, offSince };
    events.push({ type: "astray" });
    return { ...s, offSince, astray: true, since: s.played };
  }
  const back: LapsState = { ...s, offSince: null, astray: false };
  if (on <= 0.01) {
    if (s.played - s.since < LAPS.still) return back;
    const ring = nextRing(s);
    events.push({ type: "waiting", way: ring ? wayRound(s.flyer, ring) : "ahead" });
    return { ...back, since: s.played, lit: Math.max(1, s.lit) };
  }
  const progress = s.progress + on;
  const lap = Math.floor(progress / POND_TRACK.length);
  if (lap > Math.floor(s.progress / POND_TRACK.length) && lap < lapsOf(s)) events.push({ type: "lap", lap, left: lapsOf(s) - lap });
  return { ...back, progress, since: s.played };
}

/** Whether she has flown through the next ring, or past it. */
function ringed(from: ShimmerState, s: LapsState, events: LapsEvent[]): LapsState {
  const ring = nextRing(s);
  if (!ring) return s;
  const { flyer } = s;
  const ahead = (at: ShimmerState) => (at.x - ring.x) * ring.dirX + (at.z - ring.z) * ring.dirZ;
  const [was, is] = [ahead(from), ahead(flyer)];
  if (was < 0 && is >= 0) {
    const share = was / (was - is);
    const off = Math.hypot(lerp(from.x, flyer.x, share) - ring.x, lerp(from.y, flyer.y, share) - ring.y, lerp(from.z, flyer.z, share) - ring.z);
    if (off <= LAPS.through) {
      const through = s.through + 1;
      events.push({ type: "ring", through });
      const speed = Math.max(flyer.speed, Math.min(LAPS.best, flyer.speed + LAPS.puff));
      return called({ ...s, next: s.next + 1, lit: Math.max(0, s.lit - 1), through, flyer: { ...flyer, speed } }, events);
    }
  }
  const lap = Math.floor(s.next / ringsOf(s.round).length);
  if (s.progress < lap * POND_TRACK.length + ring.along + 2.5) return s;
  const misses = s.misses + 1;
  events.push({ type: "miss", misses });
  const plenty = misses >= LAPS.litAfter;
  return called({ ...s, next: s.next + 1, misses: plenty ? 0 : misses, lit: plenty ? LAPS.litFor : s.lit }, events);
}

/** The next ring, if it is lit: Darcy calls which way it is. */
function called(s: LapsState, events: LapsEvent[]): LapsState {
  const ring = nextRing(s);
  if (!ring) return { ...s, lit: 0 };
  if (s.lit > 0) events.push({ type: "call", way: wayTo(s.flyer, ring) });
  return s;
}

/** Which way a ring is from her: up or down if it hangs much higher or lower, otherwise to the side. */
function wayTo(flyer: ShimmerState, ring: LapRing): RingWay {
  const up = ring.y - flyer.y;
  if (Math.abs(up) > 1.5) return up > 0 ? "up" : "down";
  const dx = ring.x - flyer.x;
  const dz = ring.z - flyer.z;
  // The right of the way she faces is (-cos, sin).
  const right = (-dx * Math.cos(flyer.yaw) + dz * Math.sin(flyer.yaw)) / (Math.hypot(dx, dz) || 1);
  if (Math.abs(right) < 0.3) return "ahead";
  return right > 0 ? "right" : "left";
}

/** Which way to turn for a ring she may be facing away from, before how high it hangs. */
function wayRound(flyer: ShimmerState, ring: LapRing): RingWay {
  const off = angleDelta(flyer.yaw, Math.atan2(ring.x - flyer.x, ring.z - flyer.z));
  return Math.abs(off) > 0.35 ? (off > 0 ? "left" : "right") : wayTo(flyer, ring);
}

/** The others a moment on: easing off when they are ahead of Milo, and pressing on when he is ahead of them. */
function othersOn(s: LapsState, dt: number): Rival[] {
  const home = whole(s) + 9;
  return s.rivals.map((r, i) => {
    const ahead = r.progress - s.progress;
    const ease = ahead > 0 ? 1 - ahead / LAPS.wait : 1 + Math.min(0.8, -ahead / 30);
    // After the line they come to rest one behind the other.
    const rest = clamp((home - i * 2.6 - r.progress) / 6, 0, 1);
    const pace = Math.min(r.pace * Math.max(0, s.phase === "finish" ? 1 : ease), FLYING.top * 1.3) * rest;
    return { ...r, progress: r.progress + pace * dt };
  });
}

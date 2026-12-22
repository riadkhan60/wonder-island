/**
 * Flying Shimmer the dragonfly, freely, up and down as well as round about.
 *
 * She waits on a landing leaf. Standing by her Milo can hop on, and then she
 * goes where the child points her: forward, turning left and right, and up
 * and down. Let go of everything and she slows to a hover and comes level, so
 * there is no way to fall and nothing to keep up. She never sinks into the
 * ground or the water, and the sky has a soft top and a soft edge.
 *
 * What is in her way she slides round: a stem or a petal is brushed, softly,
 * and she flies on. When Milo asks to get off she carries him down to the
 * nearest place he can stand, and hovers beside him. When he walks a long way
 * from her, she flies over by herself to the landing leaf nearest him.
 */
import { angleDelta, clamp, expDamp, wrapAngle } from "@/game/core/math";

/** How Shimmer flies, in metres and seconds. */
export const FLYING = {
  /** Her best pace forward, the share of it she goes backwards at, and how soon she reaches either, or stops. */
  top: 10,
  back: 0.3,
  pickUp: 2.2,
  slow: 2.8,
  /** How fast she turns, in radians a second, and how far she leans into it. */
  turn: 1.9,
  lean: 0.42,
  /** How fast she goes up and down, and how soon. */
  climb: 4.6,
  climbSoon: 5,
  /** The least height of her middle over whatever is below her, and the most over the sea. */
  hover: 0.9,
  ceiling: 16,
  /** Her body, for what is in her way: how far it reaches round her, below her, and above her with Milo on her back. */
  body: 0.9,
  below: 0.4,
  above: 1.5,
  /** How high she lifts off by herself when Milo hops on. */
  liftOff: 1.6,
  /** Milo can hop on from this near, and no further below or above her than this. */
  reach: 3,
  reachUp: 2.2,
  /** How far to the side of him she hovers once he is off. */
  aside: 1.7,
  /** She comes to him once he is this far off, to a leaf at least `nearer` closer to him than she is. */
  far: 16,
  nearer: 4,
  /** The height she crosses the garden at when she flies by herself, over every flower, and her paces across and down. */
  over: 15.4,
  glide: 12,
  sink: 5,
  /** The least time between two brushes that are told of. */
  brushRest: 1.5,
} as const;

/** Something in the air's way: a round from `bottom` to `top`. A stem is one, and the flower's head on it another. */
export interface AirRound {
  x: number;
  z: number;
  radius: number;
  bottom: number;
  top: number;
}

export interface AirWorld {
  /** The height of whatever is below a point: ground, water, a pad or a pot. */
  support(x: number, z: number): number;
  /** The height Milo's feet are at where he can stand, or null where he cannot: in water, on a steep bank or at an edge. */
  standing(x: number, z: number): number | null;
  /** How far from the middle of the island the sky goes, in the direction of a point. */
  edge(x: number, z: number): number;
  rounds: readonly AirRound[];
  /** The landing leaves. */
  landings: readonly { x: number; y: number; z: number }[];
}

/** The child's hands: forward or back, right or left, and up or down, each from -1 to 1. */
export interface FlightHands {
  go: number;
  turn: number;
  lift: number;
}

/** Waiting for Milo; flown by him; carrying him down; or flying over to him by herself. */
export type ShimmerMode = "parked" | "flying" | "landing" | "coming";

export interface ShimmerState {
  mode: ShimmerMode;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Her pace forward, and up. */
  speed: number;
  climb: number;
  /** How far she leans, more than 0 to the right. */
  lean: number;
  /** The game clock when she was last moved on. */
  time: number;
  /** The height she is still lifting off to, by herself. */
  rising: number | null;
  /** Where she is flying by herself: with Milo to where he stands, or without him to a leaf. */
  target: { x: number; y: number; z: number } | null;
  /** When a brush may next be told of, and whether the edge has been told of since she was last well inside it. */
  brushAt: number;
  edgeTold: boolean;
}

export type ShimmerEvent =
  /** Milo has hopped on. */
  | { type: "in" }
  /** Milo is off, and stands here. */
  | { type: "out"; x: number; y: number; z: number; yaw: number }
  /** She has started down with him, or over to him. */
  | { type: "landing" }
  | { type: "come" }
  /** She has slid along a stem or a petal. */
  | { type: "brush" }
  /** She has come to the edge of the sky and is turning back. */
  | { type: "edge" };

type Flown = { state: ShimmerState; events: ShimmerEvent[] };
type Place = { x: number; y: number; z: number };

/** The longest step she takes at once, so a long pause is not flown through. */
const MAX_GAP = 0.1;
/** How high she sits over a landing leaf. */
const PERCH = 0.55;
/** Milo's room where he is set down: how far from anything, and how tall he is. */
const MILO_ROOM = 0.6;
const MILO_TALL = 1.7;
/** A pace too slow to see: she is hovering. */
const STILL = 0.03;

/** Shimmer waiting on a leaf. */
export function startShimmer(leaf: Place, now: number, yaw = Math.PI): ShimmerState {
  return {
    mode: "parked",
    x: leaf.x,
    y: leaf.y + PERCH,
    z: leaf.z,
    yaw,
    speed: 0,
    climb: 0,
    lean: 0,
    time: now,
    rising: null,
    target: null,
    brushAt: 0,
    edgeTold: false,
  };
}

/** Whether Milo, on his feet at a place, is near enough to hop on. */
export function nearShimmer(state: ShimmerState, milo: Place): boolean {
  return state.mode === "parked" && Math.hypot(milo.x - state.x, milo.z - state.z) <= FLYING.reach && Math.abs(milo.y - state.y) <= FLYING.reachUp;
}

/** Milo hops on, and she lifts off a little, to show that she can. */
export function hopOnShimmer(state: ShimmerState, now: number): Flown {
  if (state.mode !== "parked") return { state, events: [] };
  return { state: { ...state, mode: "flying", time: now, rising: state.y + FLYING.liftOff }, events: [{ type: "in" }] };
}

/** The child asks to get off: she carries Milo down to a place where he can stand. */
export function hopOffShimmer(state: ShimmerState, world: AirWorld): Flown {
  if (state.mode !== "flying") return { state, events: [] };
  return { state: { ...state, mode: "landing", rising: null, target: setDownPlace(state, world) }, events: [{ type: "landing" }] };
}

/** Whether a thing in the air is over or round a place, up to a height. */
const crowds = (r: AirRound, x: number, z: number, room: number) => Math.hypot(r.x - x, r.z - z) < r.radius + room;

/** Whether Milo can be set down at a place: he can stand there, and nothing is in his way or in hers coming down. */
export function standsWell(x: number, z: number, world: AirWorld): boolean {
  const y = world.standing(x, z);
  if (y === null) return false;
  // What he would stand on is not in the way, whatever is above his feet is: over his head too, since she comes down there.
  return !world.rounds.some((r) => r.top > y + 0.2 && crowds(r, x, z, r.bottom > y + MILO_TALL ? FLYING.body : MILO_ROOM));
}

/** How far round her a place to stand is looked for, a ring at a time, before she makes for a leaf. */
const LOOK_RINGS = 6;
const LOOK_STEP = 1.2;
const LOOK_WAYS = 12;

/** Where Milo is set down from the air at a place: straight below if he can stand there, or as near as can be; otherwise the nearest landing leaf. */
export function setDownPlace(from: Place, world: AirWorld): Place {
  for (let ring = 0; ring <= LOOK_RINGS; ring++) {
    for (let way = 0; way < (ring === 0 ? 1 : LOOK_WAYS); way++) {
      const angle = (way * Math.PI * 2) / LOOK_WAYS;
      const x = from.x + Math.cos(angle) * ring * LOOK_STEP;
      const z = from.z + Math.sin(angle) * ring * LOOK_STEP;
      if (standsWell(x, z, world)) return { x, y: world.standing(x, z)!, z };
    }
  }
  const { x, y, z } = nearestLanding(from, world);
  return { x, y, z };
}

function nearestLanding(to: { x: number; z: number }, world: AirWorld): Place {
  const far = (leaf: Place) => Math.hypot(leaf.x - to.x, leaf.z - to.z);
  return world.landings.reduce((best, leaf) => (far(leaf) < far(best) ? leaf : best));
}

/** Shimmer left waiting on the landing leaf nearest to where she is: when Milo goes off to play a game, or to the balloon. */
export function restShimmer(state: ShimmerState, now: number, world: AirWorld): ShimmerState {
  return startShimmer(nearestLanding(state, world), now, state.yaw);
}

/** Moves Shimmer on to `now`. `hands` is null while the child's hands are busy with something else, when she hovers. */
export function tickShimmer(state: ShimmerState, now: number, hands: FlightHands | null, world: AirWorld, milo: { x: number; z: number }): Flown {
  const dt = Math.min(now - state.time, MAX_GAP);
  if (dt <= 0) return { state: { ...state, time: now }, events: [] };
  const events: ShimmerEvent[] = [];
  const timed: ShimmerState = { ...state, time: now };
  switch (state.mode) {
    case "parked":
      return { state: called(timed, world, milo, events), events };
    case "flying":
      return { state: flown(timed, dt, hands ?? { go: 0, turn: 0, lift: 0 }, world, events), events };
    case "landing":
    case "coming":
      return { state: byHerself(timed, dt, world, events), events };
  }
}

/** Waiting: once Milo is far off, and a leaf is a good deal nearer to him than she is, she sets out for it. */
function called(state: ShimmerState, world: AirWorld, milo: { x: number; z: number }, events: ShimmerEvent[]): ShimmerState {
  const away = Math.hypot(milo.x - state.x, milo.z - state.z);
  if (away < FLYING.far) return state;
  const leaf = nearestLanding(milo, world);
  if (Math.hypot(milo.x - leaf.x, milo.z - leaf.z) > away - FLYING.nearer) return state;
  events.push({ type: "come" });
  return { ...state, mode: "coming", target: { x: leaf.x, y: leaf.y, z: leaf.z } };
}

/** A pace come to rest once it is too slow to see. */
const rested = (pace: number, wanted: number) => (wanted === 0 && Math.abs(pace) < STILL ? 0 : pace);

function flown(state: ShimmerState, dt: number, hands: FlightHands, world: AirWorld, events: ShimmerEvent[]): ShimmerState {
  const go = clamp(hands.go, -1, 1);
  const turn = clamp(hands.turn, -1, 1);
  const wanted = go * FLYING.top * (go < 0 ? FLYING.back : 1);
  const speed = rested(expDamp(state.speed, wanted, go === 0 ? FLYING.slow : FLYING.pickUp, dt), wanted);

  // Lifting off by herself, until she is there or the child takes over.
  const lift = clamp(hands.lift, -1, 1);
  const rising = state.rising !== null && lift === 0 && state.y < state.rising ? state.rising : null;
  const wantedClimb = (rising === null ? lift : 0.5) * FLYING.climb;
  const climb = rested(expDamp(state.climb, wantedClimb, FLYING.climbSoon, dt), wantedClimb);

  let yaw = state.yaw - turn * FLYING.turn * dt;
  const middle = Math.hypot(state.x, state.z);
  const edge = world.edge(state.x, state.z);
  // Near the edge of the sky she turns herself for home, the harder the nearer she is.
  const close = clamp((middle - (edge - EDGE_EASE)) / EDGE_EASE, 0, 1);
  let edgeTold = state.edgeTold && close > 0;
  const home = angleDelta(yaw, Math.atan2(-state.x, -state.z));
  if (close > 0 && speed > 0 && Math.abs(home) > 1.2) {
    yaw += Math.sign(home) * Math.min(Math.abs(home), FLYING.turn * (0.6 + 1.6 * close) * dt);
    if (!edgeTold) events.push({ type: "edge" });
    edgeTold = true;
  }

  const lean = expDamp(state.lean, turn * FLYING.lean, 6, dt);
  const next: ShimmerState = {
    ...state,
    x: state.x + Math.sin(yaw) * speed * dt,
    y: state.y + climb * dt,
    z: state.z + Math.cos(yaw) * speed * dt,
    yaw: turn === 0 && close === 0 ? state.yaw : wrapAngle(yaw),
    speed,
    climb,
    lean,
    rising,
    edgeTold,
  };
  const brushed = pushedOut(next, dt, world);
  if (brushed && next.time >= next.brushAt) {
    events.push({ type: "brush" });
    next.brushAt = next.time + FLYING.brushRest;
  }
  withinTheSky(next, dt, world);
  return next;
}

/** How far inside the edge of the sky she starts to turn back. */
const EDGE_EASE = 9;

/** Keeps her above what is below her and ahead of her, under the top of the sky, and inside its edge. */
function withinTheSky(s: ShimmerState, dt: number, world: AirWorld): void {
  const far = Math.hypot(s.x, s.z);
  const edge = world.edge(s.x, s.z);
  if (far > edge) {
    s.x *= edge / far;
    s.z *= edge / far;
  }
  if (s.y > FLYING.ceiling) {
    s.y = FLYING.ceiling;
    s.climb = Math.min(0, s.climb);
  }
  const below = world.support(s.x, s.z) + FLYING.hover;
  if (s.y < below) {
    s.y = below;
    s.climb = Math.max(0, s.climb);
  } else if (s.speed > 0) {
    // She rises for what is just ahead before she is over it.
    const ahead = world.support(s.x + Math.sin(s.yaw) * 1.6, s.z + Math.cos(s.yaw) * 1.6) + FLYING.hover;
    if (s.y < ahead) s.y = Math.min(ahead, s.y + s.speed * dt);
  }
}

/** Moves her out of whatever she has flown into, the shortest way, sliding on past it. Says whether there was anything. */
function pushedOut(s: ShimmerState, dt: number, world: AirWorld): boolean {
  let any = false;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const r of world.rounds) {
      const dx = s.x - r.x;
      const dz = s.z - r.z;
      const reach = r.radius + FLYING.body;
      if (Math.abs(dx) >= reach || Math.abs(dz) >= reach) continue;
      const gap = Math.hypot(dx, dz);
      const over = r.top - (s.y - FLYING.below);
      const under = s.y + FLYING.above - r.bottom;
      if (gap >= reach || over <= 0 || under <= 0) continue;
      moved = true;
      const out = reach - gap;
      // From dead on, she goes round by the right.
      const nx = gap > 0.01 ? dx / gap : -Math.cos(s.yaw);
      const nz = gap > 0.01 ? dz / gap : Math.sin(s.yaw);
      if (over <= out && over <= under && s.y < FLYING.ceiling) {
        s.y += over;
        s.climb = Math.max(0, s.climb);
      } else if (under <= out && s.y - under > world.support(s.x, s.z) + FLYING.hover) {
        // Held under a flower's head, she drifts out from under it.
        s.y -= under;
        s.climb = Math.min(0, s.climb);
        s.x += nx * UNDER_DRIFT * dt;
        s.z += nz * UNDER_DRIFT * dt;
      } else {
        s.x += nx * out;
        s.z += nz * out;
        // Sliding past: a little sideways push, to the side she is already on, so she is never held against a stem.
        const ahead = -(nx * Math.sin(s.yaw) + nz * Math.cos(s.yaw));
        if (ahead > 0.3 && Math.abs(s.speed) > 0.5) {
          const side = Math.sign(dx * -Math.cos(s.yaw) + dz * Math.sin(s.yaw)) || 1;
          s.x += -Math.cos(s.yaw) * side * SLIDE * ahead * dt;
          s.z += Math.sin(s.yaw) * side * SLIDE * ahead * dt;
        }
      }
    }
    any = any || moved;
    if (!moved) break;
  }
  return any;
}

/** How fast she slides sideways round what she has brushed, and out from under a flower. */
const SLIDE = 5;
const UNDER_DRIFT = 2.2;

/** Flying by herself: up over the garden if it is far, across, and down. Up there nothing is in the way. */
function byHerself(state: ShimmerState, dt: number, world: AirWorld, events: ShimmerEvent[]): ShimmerState {
  const target = state.target!;
  const dx = target.x - state.x;
  const dz = target.z - state.z;
  const far = Math.hypot(dx, dz);
  const rest = state.mode === "landing" ? target.y + FLYING.hover : target.y + PERCH;
  const lean = expDamp(state.lean, 0, 6, dt);
  const slowed: ShimmerState = { ...state, lean, climb: 0, speed: expDamp(state.speed, 0, FLYING.slow, dt) };

  if (far > 0.05) {
    // A few steps to the side are taken at the height she is at, unless something is in the way.
    const height = clearPath(state, target, world) ? Math.max(state.y, rest) : FLYING.over;
    if (state.y < height - 0.05) return { ...slowed, y: Math.min(height, state.y + FLYING.sink * dt) };
    const step = Math.min(far, FLYING.glide * Math.min(1, 0.15 + far / 6) * dt);
    const yaw = state.yaw + clamp(angleDelta(state.yaw, Math.atan2(dx, dz)), -FLYING.turn * 1.5 * dt, FLYING.turn * 1.5 * dt);
    return { ...slowed, x: state.x + (dx / far) * step, z: state.z + (dz / far) * step, yaw: wrapAngle(yaw), speed: step / dt };
  }

  const down = state.y - rest;
  if (Math.abs(down) > 0.02) {
    const pace = FLYING.sink * Math.min(1, 0.2 + Math.abs(down) / 3) * dt;
    return { ...slowed, x: target.x, z: target.z, y: state.y - Math.sign(down) * Math.min(Math.abs(down), pace) };
  }

  const still: ShimmerState = { ...slowed, mode: "parked", x: target.x, y: rest, z: target.z, speed: 0, lean: 0, target: null };
  if (state.mode === "coming") return still;
  events.push({ type: "out", x: target.x, y: target.y, z: target.z, yaw: state.yaw });
  return { ...still, ...beside(target, state.yaw, world) };
}

/** Whether nothing is in her way on the short level flight to a place. */
function clearPath(from: Place, to: Place, world: AirWorld): boolean {
  const far = Math.hypot(to.x - from.x, to.z - from.z);
  if (far > LOOK_RINGS * LOOK_STEP + 0.1) return false;
  for (let t = 0; t <= 1; t += 0.1) {
    const x = from.x + (to.x - from.x) * t;
    const z = from.z + (to.z - from.z) * t;
    if (world.support(x, z) + FLYING.hover > from.y + 0.05 && t < 1) return false;
    if (world.rounds.some((r) => crowds(r, x, z, FLYING.body - 0.1) && r.top > from.y - FLYING.below && r.bottom < from.y + FLYING.above)) return false;
  }
  return true;
}

/** Where she hovers once Milo is off: to one side of him with nothing in her way, low enough to hop back on. */
function beside(milo: Place, yaw: number, world: AirWorld): Place {
  const ways = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const angle = yaw + Math.PI / 2 + (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 4);
    const x = milo.x + Math.sin(angle) * FLYING.aside;
    const z = milo.z + Math.cos(angle) * FLYING.aside;
    return { x, y: Math.max(milo.y + PERCH, world.support(x, z) + PERCH), z };
  });
  const free = ways.find((w) => w.y - milo.y < FLYING.reachUp - 0.2 && !world.rounds.some((r) => crowds(r, w.x, w.z, 0.7) && r.top > w.y && r.bottom < w.y + 1));
  return free ?? { ...milo, x: ways[0].x, z: ways[0].z, y: milo.y + PERCH };
}

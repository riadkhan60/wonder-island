/**
 * Buttercup, the little plane that Milo flies himself at Skylark Airfield.
 *
 * She has the kart's wheel and its two pedals, and to everything that watches
 * one (the camera, the wheel on the screen, the rules for getting in and out)
 * she is a kart. On the ground she rolls as one, in a low gear, and on water
 * as well, for she has floats. Once she is quick enough with Go held she lifts
 * off by herself, and from then on the same two pedals are Up and Down. With
 * nothing pressed she flies on, level and straight, at an easy pace. She is
 * quicker on the way down and slower on the way up, and she can loop the loop.
 *
 * Nothing here can hurt or trap anyone. She never stalls and never falls. The
 * air holds her up over whatever is below her, and she rises for a tree, a
 * roof or a hill before she is there; what stands taller she slides round.
 * Only over level ground or water with room to roll does Down bring her all
 * the way, and then she touches softly, however fast she came. The sky has a
 * soft top, and at its edge the wind turns her for home. A hangar that is open
 * at both ends lets her through and keeps her off its walls.
 *
 * A loop is only drawn: the place these rules know goes straight on under it,
 * so a loop always comes out right, wherever it is flown. She only touches
 * down once it is over.
 */
import { TAU, angleDelta, clamp, expDamp, lerp, smoothstep, wrapAngle } from "@/game/core/math";
import { parkedKart, stepKart, type Kart, type KartInput, type KartWorld } from "./kart";

/** How she rolls and flies, in metres and seconds. */
export const PLANE = {
  /** On the ground: the share of the kart's pedals that reaches her wheels, how quickly she gathers speed, and how fast she backs up. */
  gear: 0.62,
  brakes: 0.32,
  gather: 5,
  back: 3,
  /** Standing she turns on the spot, this fast in radians a second; quicker than `pivotUntil` she steers as a kart does. */
  pivot: 1.2,
  pivotUntil: 1.5,
  /** Quick enough to lift off. */
  fly: 9,
  /** Her easy pace; how much of it she gains or loses for every metre a second she sinks or climbs; and how soon. */
  cruise: 14,
  trade: 0.8,
  paceSoon: 1.2,
  /** How fast she climbs and sinks, and how soon. */
  up: 5,
  down: 6,
  liftSoon: 3,
  /** The most she rises for something ahead of her, and how soon: sooner than for the pedals. */
  rise: 13,
  riseSoon: 9,
  /** Something ahead that would take a steeper climb than this she goes round. */
  steep: 9,
  /** Lifted over something, she comes back to the height the child left her at, no faster than this. */
  settle: 3,
  /** How fast she turns with the wheel hard over, in radians a second, how soon the wheel follows the hand, and she the wheel. */
  turn: 1.15,
  steerSoon: 6,
  turnSoon: 5,
  /** How far she leans for a turn of a radian a second, and the most she leans. */
  lean: 0.52,
  leanMost: 0.75,
  /** The air kept under her wheels where she is not coming down, and how fast she still sinks as they touch. */
  air: 2,
  touch: 1.1,
  /** How far she reaches round her for what is in the way, and the berth she gives what is tall. */
  body: 1.2,
  berth: 2.1,
  /** How far her wings reach to either side. Whatever she only brushes with them does not stop her. */
  wing: 2,
  /** The hardest she swerves for what is tall. */
  swerve: 2.6,
  /** How far before the edge of the sky the wind takes her, and how fast it turns her for home. */
  edgeEase: 30,
  homeTurn: 1.3,
  /** A loop: how long it takes, and how wide it is. A press is remembered so long while there is no room for one. */
  loopTime: 1.8,
  loopRadius: 4.4,
  remember: 1,
  /** The waggle of her wings that answers instead: how long, and how far. */
  waggleTime: 1.1,
  waggle: 0.42,
  /** The push of a ring: how many times her pace, for how long, and how soon. */
  pushed: 1.32,
  pushTime: 1.3,
  pushSoon: 3.2,
  /** How high the middle of Milo is above her wheels as he sits in her. */
  seat: 1.15,
} as const;

/** Something round that stands in the air's way, from the ground up to its top. */
export interface AirRound {
  x: number;
  z: number;
  radius: number;
  top: number;
  /** Low enough to fly over; what is not, she goes round. */
  over: boolean;
}

/** Half a barrel lying on the ground with both ends open, to fly through: its length lies along x. */
export interface Hall {
  x: number;
  z: number;
  halfLength: number;
  /** From the middle of its floor to its roof, inside, and how thick the roof is. */
  radius: number;
  thick: number;
  floor: number;
}

/** What she rolls on and flies over. */
export interface AirSpace {
  /** What her wheels and floats roll on, and what stands there. */
  roads: KartWorld;
  /** The height of whatever is below a point in the open: ground, water, a lawn laid on it, a pier. */
  top(x: number, z: number): number;
  /** Whether it is level there and nothing stands near, so that she can touch down and roll. */
  flat(x: number, z: number): boolean;
  /** Whether there is water there, for the sound and the spray. */
  water?(x: number, z: number): boolean;
  rounds: readonly AirRound[];
  halls: readonly Hall[];
  /** How far the sky goes from the middle of the island, and how high over the sea. */
  edge: number;
  ceiling: number;
}

/** The wheel and the pedals (Go and Slow on the ground, Up and Down in the air), and whether Loop is held. */
export interface PlaneInput extends KartInput {
  hop?: boolean;
}

/** A plane. In the air `airborne` is set, `lift` is how fast she climbs, and `speed` how fast she goes along. */
export interface Plane extends Kart {
  /** How fast she turns just now, in radians a second, more than nothing to the right. */
  turning: number;
  /** The height the child last left her at. */
  level: number;
  /** How far round a loop she is, and how far on in waggling her wings: from 0 to 1, and 0 when she does neither. */
  loop: number;
  waggle: number;
  /** How much longer a loop that could not be made at once is remembered. */
  wish: number;
  /** Whether Loop was held down a moment ago: one press is one loop. */
  pressed: boolean;
  /** Whether the pedal that brought her down is still held: it does not back her up. */
  settling: boolean;
  /** Whether the wind is turning her for home. */
  homing: boolean;
  /** How much longer a ring pushes her. */
  push: number;
}

export type PlaneEvent =
  /** She ran into something on the ground, softly; `speed` is how fast. */
  | { type: "bump"; x: number; z: number; speed: number }
  | { type: "takeoff"; x: number; z: number }
  | { type: "land"; x: number; z: number; water: boolean }
  /** She begins a loop, or waggles her wings where there is no room for one. */
  | { type: "loop" }
  | { type: "waggle" }
  /** The wind at the edge of the sky begins to turn her for home. */
  | { type: "edge" };

/** The longest step taken in one go, and the longest pause made up for, as for a kart. */
const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;
/** How far ahead of her, along the way she is turning, she looks for what is below. */
const LOOKS = [0, 1.5, 3, 4.5, 6, 8, 10, 12, 14, 16, 18] as const;
/** How far ahead it has to be level for her to come down. */
const ROLL = [0, 4, 8] as const;
/** From this far off she sees what stands in her way. */
const SEE = 26;
/** She closes on the height she should be at in about this long. */
const SPRING = 0.35;
/** So near to its side she touches a thing. */
const TOUCHES = 0.2;

/** A plane as a kart is kept, whatever it is really. */
export function asPlane(kart: Kart): Plane {
  const plane = kart as Partial<Plane> & Kart;
  return {
    ...kart,
    turning: plane.turning ?? 0,
    level: plane.level ?? kart.y,
    loop: plane.loop ?? 0,
    waggle: plane.waggle ?? 0,
    wish: plane.wish ?? 0,
    pressed: plane.pressed ?? false,
    settling: plane.settling ?? false,
    homing: plane.homing ?? false,
    push: plane.push ?? 0,
  };
}

/** A plane standing at a spot, pointing the way the spot says. */
export function parkedPlane(spot: { x: number; z: number; yaw: number }, sky: Pick<AirSpace, "roads">): Plane {
  return asPlane(parkedKart(spot, sky.roads));
}

/** Where she is drawn, and how she is turned: nose up for a `pitch` more than nothing, and leaning right for such a `lean`. */
export interface PlanePose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  lean: number;
}

/** How far round a loop she is, in radians: gently into it, and gently out of it again. */
export const roundLoop = ({ loop }: Pick<Plane, "loop">): number => (loop > 0 ? TAU * smoothstep(0, 1, loop) : 0);

/** How far she leans for the turn she is in. */
export const leanOf = ({ turning }: Pick<Plane, "turning">): number => clamp(turning * PLANE.lean, -PLANE.leanMost, PLANE.leanMost);

export function planePose(plane: Plane): PlanePose {
  const round = roundLoop(plane);
  const ahead = PLANE.loopRadius * Math.sin(round);
  const climb = plane.airborne ? Math.atan2(plane.lift, Math.max(PLANE.fly, plane.speed)) : 0;
  const waggle = plane.waggle > 0 ? PLANE.waggle * Math.sin(plane.waggle * TAU * 2) * (1 - plane.waggle) : 0;
  return {
    x: plane.x + Math.sin(plane.yaw) * ahead,
    y: plane.y + PLANE.loopRadius * (1 - Math.cos(round)),
    z: plane.z + Math.cos(plane.yaw) * ahead,
    yaw: plane.yaw,
    pitch: climb + round,
    lean: leanOf(plane) + waggle,
  };
}

// ---------------------------------------------------------------------------
// The halls she can fly through
// ---------------------------------------------------------------------------

/** Her middle is so high over her wheels, and she keeps so far off a hall's lining, measured from her middle. */
const MIDDLE = 0.9;
const LINING = 1.9;
/** How far before its open end a hall draws her in, further than she looks ahead for roofs to fly over, and how squarely she has to come. */
const DRAW = 20;
const SQUARELY = 0.5;
/** The most it moves her to the side, in metres a second. */
const NUDGE = 9;
/** How fast it turns her along it, in radians a second, if she comes aslant. */
const TURN_IN = 2.2;

/** Where a plane is on its way through a hall: how far before its open end (0 inside), and how far to the side of its middle it comes in. */
interface Through {
  gap: number;
  aside: number;
}

/** Whether a plane is under a hall's roof, or on her way in: null if she passes it by, or over it. With Down held she counts as low as she will be when she is there. */
function wayThrough(plane: Pick<Plane, "x" | "y" | "z" | "yaw" | "speed">, hall: Hall, down: number): Through | null {
  const dx = plane.x - hall.x;
  const dz = plane.z - hall.z;
  const sinks = (down * PLANE.down * 0.8 * Math.max(0, Math.abs(dx) - hall.halfLength)) / Math.max(PLANE.fly, plane.speed);
  const middle = Math.max(0, plane.y - sinks - hall.floor) + MIDDLE;
  const gap = Math.abs(dx) - hall.halfLength;
  // Under its roof, or just in front of either end: she is in it till she is well out of it.
  if (gap <= PLANE.body + 0.3) return Math.hypot(dz, middle) < hall.radius + hall.thick ? { gap: 0, aside: dz } : null;
  const squarely = -Math.sign(dx) * Math.sin(plane.yaw);
  if (gap > DRAW || squarely < SQUARELY) return null;
  const aside = dz + (Math.cos(plane.yaw) / squarely) * gap;
  // The nearer she is, the less it takes to be on her way in: she is not to change her mind at the door.
  return Math.hypot(aside, middle) <= lerp(hall.radius + 0.2, hall.radius - 0.8, gap / DRAW) ? { gap, aside } : null;
}

/** How far to the side of a hall's middle she has room, so high over its floor. */
function roomBeside(hall: Hall, height: number): number {
  return Math.sqrt(Math.max(0.25, (hall.radius - LINING) ** 2 - (Math.max(0, height) + MIDDLE) ** 2));
}

/** How high over a hall's floor she has room, so far to the side. */
function roomAbove(hall: Hall, aside: number): number {
  return Math.max(0, Math.sqrt(Math.max(0, (hall.radius - LINING) ** 2 - aside * aside)) - MIDDLE);
}

/** The height of a hall's roof over a point, for somebody who flies over it; -Infinity where there is none. */
function roofAt(hall: Hall, x: number, z: number): number {
  const outer = hall.radius + hall.thick;
  const aside = Math.max(0, Math.abs(z - hall.z) - PLANE.body);
  if (Math.abs(x - hall.x) > hall.halfLength + PLANE.body || aside >= outer) return -Infinity;
  return hall.floor + Math.sqrt(outer * outer - aside * aside);
}

// ---------------------------------------------------------------------------
// What is ahead of her
// ---------------------------------------------------------------------------

/** What there is to see from where she is: what she flies over, what she goes round, which of that she touches and could fly over, and which halls she is on her way through. */
interface View {
  over: readonly AirRound[];
  beside: readonly AirRound[];
  touched: readonly AirRound[];
  through: readonly (Through | null)[];
}

/** Whether she is over something, or can still be by the time she is there. */
function clears(plane: Plane, thing: AirRound, away: number): boolean {
  if (plane.y >= thing.top) return true;
  const gap = Math.max(0, away - thing.radius - PLANE.body);
  return thing.over && (thing.top + 0.8 - plane.y) * plane.speed <= PLANE.steep * gap;
}

function look(plane: Plane, sky: AirSpace, down = 0): View {
  const over: AirRound[] = [];
  const beside: AirRound[] = [];
  const touched: AirRound[] = [];
  for (const thing of sky.rounds) {
    const dx = thing.x - plane.x;
    const dz = thing.z - plane.z;
    const reach = SEE + thing.radius;
    if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
    const away = Math.hypot(dx, dz);
    if (clears(plane, thing, away)) {
      over.push(thing);
      continue;
    }
    beside.push(thing);
    if (thing.over && away < thing.radius + PLANE.body + TOUCHES) touched.push(thing);
  }
  return { over, beside, touched, through: sky.halls.map((hall) => wayThrough(plane, hall, down)) };
}

/** The height of whatever is below a point: ground, water, a crown, a roof. */
function below(x: number, z: number, sky: AirSpace, view: View): number {
  let top = sky.top(x, z);
  for (const thing of view.over) if (thing.top > top && Math.hypot(thing.x - x, thing.z - z) < thing.radius + PLANE.body + 0.2) top = thing.top;
  sky.halls.forEach((hall, i) => {
    if (!view.through[i]) top = Math.max(top, roofAt(hall, x, z));
  });
  return top;
}

/** Where she will be `far` further on if she goes on turning as she does. */
function further(plane: Plane, far: number): { x: number; z: number } {
  const half = plane.speed > 0 ? (plane.turning * far) / plane.speed / 2 : 0;
  const chord = Math.abs(half) > 1e-3 ? (far * Math.sin(half)) / half : far;
  return { x: plane.x + Math.sin(plane.yaw - half) * chord, z: plane.z + Math.cos(plane.yaw - half) * chord };
}

/** How fast she has to rise, or may sink at the most, to keep so much air under her now and further on. */
function rising(plane: Plane, sky: AirSpace, view: View, air: number): number {
  let need = -Infinity;
  for (const far of LOOKS) {
    const at = further(plane, far);
    const soon = Math.max(SPRING, far / Math.max(PLANE.fly, plane.speed));
    need = Math.max(need, (below(at.x, at.z, sky, view) + air - plane.y) / soon);
  }
  // Between two crowns that stand too close together there is no way round: whatever she touches, she rises over.
  for (const thing of view.touched) need = Math.max(need, (thing.top + air - plane.y) / SPRING);
  return need;
}

/** Whether she can come down here: it is level now and for a while on, and no roof is below her. */
function roomToLand(plane: Plane, sky: AirSpace, view: View): boolean {
  return ROLL.every((far) => {
    const { x, z } = further(plane, far);
    return sky.flat(x, z) && sky.halls.every((hall, i) => view.through[i] !== null || roofAt(hall, x, z) === -Infinity);
  });
}

/** How she has to turn to pass what stands in her way: to which side (1 is right), and how fast at least. Null if nothing does. */
function wayPast(plane: Plane, things: readonly AirRound[], wanted: number): { side: number; turn: number; gap: number } | null {
  const sin = Math.sin(plane.yaw);
  const cos = Math.cos(plane.yaw);
  let most: { side: number; turn: number; gap: number } | null = null;
  for (const thing of things) {
    const dx = thing.x - plane.x;
    const dz = thing.z - plane.z;
    const ahead = dx * sin + dz * cos;
    if (ahead <= 0) continue;
    const away = Math.hypot(dx, dz);
    const room = thing.radius + PLANE.berth;
    /** How far to the right of the way she points its middle lies, and how far to either side of that it reaches. */
    const right = Math.atan2(dz * sin - dx * cos, ahead);
    const half = away > room ? Math.asin(room / away) : Math.PI / 2;
    if (Math.abs(right) >= half) continue;
    // Past it on the side she is nearer to; dead ahead, to the side the child is turning to.
    const side = Math.abs(right) < 0.1 && wanted !== 0 ? Math.sign(wanted) : right >= 0 ? -1 : 1;
    const gap = Math.max(0, away - room);
    const turn = Math.min(PLANE.swerve, (1.7 * (half + side * right)) / Math.max(0.3, gap / plane.speed));
    if (!most || turn > most.turn) most = { side, turn, gap };
  }
  return most;
}

/** Moved out of whatever she would touch, the shortest way. */
function pushedOut(x: number, z: number, y: number, yaw: number, things: readonly AirRound[]): { x: number; z: number } {
  let [px, pz] = [x, z];
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const thing of things) {
      const room = thing.radius + PLANE.body;
      const dx = px - thing.x;
      const dz = pz - thing.z;
      const away = Math.hypot(dx, dz);
      if (away >= room || y >= thing.top) continue;
      moved = true;
      // From dead on, out by the right.
      const [outX, outZ] = away > 1e-6 ? [dx / away, dz / away] : [-Math.cos(yaw), Math.sin(yaw)];
      px = thing.x + outX * room;
      pz = thing.z + outZ * room;
    }
    if (!moved) break;
  }
  return { x: px, z: pz };
}

// ---------------------------------------------------------------------------
// The edge of the sky
// ---------------------------------------------------------------------------

/** Whether the wind has her, near the edge of the sky, and how fast it turns her then. */
function windOf(plane: Plane, sky: AirSpace): { homing: boolean; turning: number } {
  const home = angleDelta(plane.yaw, Math.atan2(-plane.x, -plane.z));
  const homing = plane.homing ? Math.abs(home) > 0.3 : Math.hypot(plane.x, plane.z) > sky.edge - PLANE.edgeEase && Math.abs(home) > 1.35;
  // Turned right away from home, she goes on round the way she is turning already.
  const side = Math.abs(home) > 2.5 && Math.abs(plane.turning) > 0.05 ? Math.sign(plane.turning) : -Math.sign(home) || 1;
  return { homing, turning: side * PLANE.homeTurn };
}

/** Never past the edge. */
function inside(x: number, z: number, edge: number): { x: number; z: number } {
  const far = Math.hypot(x, z);
  return far > edge ? { x: (x * edge) / far, z: (z * edge) / far } : { x, z };
}

// ---------------------------------------------------------------------------
// Flying
// ---------------------------------------------------------------------------

/** One short moment in the air. */
function flown(plane: Plane, input: PlaneInput, dt: number, sky: AirSpace, events: PlaneEvent[]): Plane {
  const up = clamp(input.throttle, 0, 1);
  const down = clamp(input.brake, 0, 1);
  const view = look(plane, sky, up > 0 ? 0 : down);

  // Which way: the wheel, unless something tall is in her way or the wind has her.
  const steer = plane.steer + clamp(clamp(input.steer, -1, 1) - plane.steer, -PLANE.steerSoon * dt, PLANE.steerSoon * dt);
  let wanted = steer * PLANE.turn;
  let turnSoon: number = PLANE.turnSoon;
  const wind = windOf(plane, sky);
  if (wind.homing) {
    if (!plane.homing) events.push({ type: "edge" });
    wanted = wind.turning;
  }
  const past = wayPast(plane, view.beside, wanted);
  if (past) {
    wanted = past.side * Math.max(past.side * wanted, past.turn);
    turnSoon = PLANE.riseSoon * 2;
  }
  let turning = expDamp(plane.turning, wanted, turnSoon, dt);
  let yaw = wrapAngle(plane.yaw - turning * dt);

  // How fast: quicker for coming down, slower for climbing, as far as she really does.
  const wish = up * PLANE.up - down * PLANE.down;
  const own = wish > 0 ? clamp(plane.lift, 0, wish) : clamp(plane.lift, wish, 0);
  const pushed = plane.push > 0;
  const pace = (PLANE.cruise - PLANE.trade * own) * (pushed ? PLANE.pushed : 1);
  const speed = expDamp(plane.speed, pace, pushed ? PLANE.pushSoon : PLANE.paceSoon, dt);

  // Under a roof she keeps off its lining.
  let nudge = 0;
  let lid = Infinity;
  sky.halls.forEach((hall, i) => {
    const way = view.through[i];
    if (!way) return;
    const height = plane.y - hall.floor;
    const room = roomBeside(hall, height);
    const soon = Math.max(way.gap / speed, 0.25);
    const wide = Math.abs(way.aside) - room;
    if (wide > 0) nudge = -Math.sign(way.aside) * Math.min(NUDGE, wide / soon);
    lid = Math.min(lid, (roomAbove(hall, Math.min(room, Math.abs(way.aside))) - height) / soon);
    // No more aslant than she can still turn out of before the lining on that side: so she turns in at the door, and never flies right across.
    const axis = Math.sin(yaw) >= 0 ? Math.PI / 2 : -Math.PI / 2;
    const slant = angleDelta(axis, yaw);
    const left = Math.max(0, room - (plane.z - hall.z) * Math.sign(Math.cos(yaw)));
    const most = Math.acos(Math.max(0, 1 - (left * TURN_IN) / speed));
    if (Math.abs(slant) > most) {
      const was = angleDelta(axis, plane.yaw);
      yaw = wrapAngle(axis + Math.sign(slant) * Math.max(most, Math.min(Math.abs(slant), Math.abs(was) - PLANE.swerve * dt)));
      turning = expDamp(turning, 0, 14, dt);
    }
  });

  const moved = inside(plane.x + Math.sin(yaw) * speed * dt, plane.z + Math.cos(yaw) * speed * dt + nudge * dt, sky.edge);
  const { x, z } = pushedOut(moved.x, moved.z, plane.y, yaw, view.beside);

  // How high: what the pedals ask, or back to the height the child left her at; and at least what keeps her off what is below.
  const landing = down > 0 && up === 0 && plane.loop === 0 && roomToLand(plane, sky, view);
  const need = Math.min(PLANE.rise, rising(plane, sky, view, landing ? 0 : PLANE.air) - (landing ? PLANE.touch : 0));
  const own2 = wish !== 0 ? wish : clamp((plane.level - plane.y) * 0.9, -PLANE.settle, PLANE.settle);
  const free = Math.max(own2, need);
  const target = Math.min(free, sky.ceiling - plane.y, lid);
  const lift = expDamp(plane.lift, target, need > own2 || target < free ? PLANE.riseSoon : PLANE.liftSoon, dt);
  const y = Math.min(sky.ceiling, plane.y + lift * dt);
  const next: Plane = {
    ...plane,
    x,
    y,
    z,
    yaw,
    speed,
    steer,
    lift,
    turning,
    level: wish !== 0 ? y : plane.level,
    homing: wind.homing,
    push: Math.max(0, plane.push - dt),
  };

  const ground = below(x, z, sky, view);
  if (y > ground) return next;
  if (!landing) return { ...next, y: ground, lift: Math.max(0, lift) };
  events.push({ type: "land", x, z, water: sky.water?.(x, z) ?? false });
  return { ...next, y: sky.roads.support(x, z), lift: 0, airborne: false, settling: true, homing: false, push: 0, held: 0, touching: false };
}

// ---------------------------------------------------------------------------
// Rolling
// ---------------------------------------------------------------------------

/** Whether she has room to lift off: nothing beside her, nothing right ahead that she could neither clear nor get round, and no roof across her way. */
function roomToLift(plane: Plane, sky: AirSpace): boolean {
  const view = look(plane, sky);
  // Never in reach of what stands beside her: the air would push her out of it all at once.
  if (view.beside.some((thing) => Math.hypot(thing.x - plane.x, thing.z - plane.z) < thing.radius + PLANE.body)) return false;
  const past = wayPast(plane, view.beside, 0);
  if (past && past.gap < 14) return false;
  const across = sky.halls.some((_, i) => view.through[i]?.gap === 0 && Math.abs(Math.sin(plane.yaw)) < 0.85);
  return !across && rising(plane, sky, view, PLANE.air / 2) < PLANE.steep;
}

/** One short moment on the ground or on the water. */
function rolled(plane: Plane, input: PlaneInput, dt: number, sky: AirSpace, events: PlaneEvent[]): Plane {
  const go = clamp(input.throttle, 0, 1);
  const slow = clamp(input.brake, 0, 1);
  const settling = plane.settling && slow > 0;
  const { kart, events: felt } = stepKart(
    plane,
    { steer: input.steer, throttle: go * PLANE.gear, brake: settling && plane.speed <= 0 ? 0 : slow * PLANE.brakes },
    dt,
    sky.roads,
  );
  for (const event of felt) if (event.type === "bump") events.push(event);

  let speed = Math.max(-PLANE.back, kart.speed);
  if (plane.speed >= 0 && speed > plane.speed) speed = Math.min(speed, plane.speed + PLANE.gather * dt);
  const still = Math.max(0, 1 - Math.abs(speed) / PLANE.pivotUntil);
  const wind = windOf(plane, sky);
  const homing = wind.homing && Math.abs(speed) > 0.5;
  const yaw = wrapAngle(kart.yaw - kart.steer * PLANE.pivot * still * dt - (homing ? wind.turning * dt : 0));
  const { x, z } = inside(kart.x, kart.z, sky.edge);
  const next: Plane = {
    ...plane,
    ...kart,
    x,
    z,
    yaw,
    speed,
    settling,
    homing,
    turning: expDamp(plane.turning, 0, PLANE.turnSoon, dt),
    push: 0,
  };
  if (homing && !plane.homing) events.push({ type: "edge" });

  // A kart would leap off a kerb or the top of a rise. She keeps to the ground till she is flown.
  const y = sky.roads.support(x, z);
  const lift = next.airborne ? 0 : next.lift;
  if (go > 0 && slow === 0 && speed >= PLANE.fly && roomToLift({ ...next, y }, sky)) {
    events.push({ type: "takeoff", x, z });
    return { ...next, airborne: true, y, lift: Math.max(0, lift), level: y, leftX: x, leftZ: z };
  }
  return { ...next, airborne: false, y, lift };
}

// ---------------------------------------------------------------------------
// The loop
// ---------------------------------------------------------------------------

/** Whether a loop goes up and round without touching anything: no roof over her and nothing tall ahead. */
function roomToLoop(plane: Plane, sky: AirSpace): boolean {
  if (!plane.airborne) return false;
  const [x, z] = [plane.x + Math.sin(plane.yaw) * 8, plane.z + Math.cos(plane.yaw) * 8];
  const roofed = sky.halls.some((hall) => Math.abs(x - hall.x) < hall.halfLength + 14 && Math.abs(plane.z - hall.z) < hall.radius + 3 && plane.y < hall.floor + hall.radius + 2);
  return !roofed && !sky.rounds.some((thing) => !thing.over && plane.y < thing.top + 1 && Math.hypot(thing.x - x, thing.z - z) < thing.radius + 10);
}

/** One short moment of a loop or a waggle, and the beginning of one that has been asked for. */
function played(plane: Plane, dt: number, sky: AirSpace, events: PlaneEvent[]): Plane {
  let loop = plane.loop > 0 ? plane.loop + dt / PLANE.loopTime : 0;
  if (loop >= 1) loop = 0;
  let waggle = plane.waggle > 0 ? plane.waggle + dt / PLANE.waggleTime : 0;
  if (waggle >= 1) waggle = 0;
  let wish = plane.wish;
  if (wish > 0) {
    wish = Math.max(0, wish - dt);
    if (loop === 0 && roomToLoop(plane, sky)) {
      wish = 0;
      loop = 1e-6;
      events.push({ type: "loop" });
    } else if (loop === 0 && waggle === 0 && (wish === 0 || !plane.airborne)) {
      wish = 0;
      waggle = 1e-6;
      events.push({ type: "waggle" });
    }
  }
  return { ...plane, loop, waggle, wish };
}

/**
 * Where she is `dt` seconds on, with the pedals and the wheel held as they
 * are, and what happened on the way. A long moment is taken in short steps,
 * and a pause longer than a tenth of a second is let go by.
 */
export function stepPlane(plane: Plane, input: PlaneInput, dt: number, sky: AirSpace): { plane: Plane; events: PlaneEvent[] } {
  const events: PlaneEvent[] = [];
  const hop = input.hop === true;
  let now: Plane = { ...plane, pressed: hop, wish: hop && !plane.pressed ? PLANE.remember : plane.wish };
  let left = Math.min(dt, MAX_GAP);
  while (left > 1e-9) {
    const step = Math.min(left, MAX_STEP);
    now = played(now.airborne ? flown(now, input, step, sky, events) : rolled(now, input, step, sky, events), step, sky, events);
    left -= step;
  }
  return { plane: now, events };
}

/** She has flown through a ring, and gets a push from it. */
export function pushedOn(plane: Plane): Plane {
  return { ...plane, push: PLANE.pushTime };
}

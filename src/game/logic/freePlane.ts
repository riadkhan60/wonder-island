/**
 * Buttercup between the games: how Milo gets out of her, on the ground and in
 * the air, and what she does with nobody in her. Getting in is the kart's
 * (`freeDrive.ts`), and how she flies is her own (`plane.ts`).
 *
 * He can get out at any moment and anywhere. On the ground, and in water that
 * he can stand in, she pulls up and he steps out beside her. In the air, and
 * out on deep water, he jumps, and his parachute takes him down.
 *
 * Then she flies home by herself, so that he never has to look for her: up
 * over the trees and the roofs, round above him till he is nearly down, and
 * then down into the bay nearest to him, clear of whatever stands higher. She
 * keeps an eye on him all the while. If he stands where she is to touch down,
 * she hops over him; if he stands where she rolls, she stops before him.
 * Nothing ever comes down on anyone.
 */
import { PLAYER } from "@/game/config/player";
import { angleDelta, clamp, expDamp, smoothstep, wrapAngle } from "@/game/core/math";
import { alongTurns, turnsTo, type Heading, type Turns } from "@/game/core/turns";
import type { Point2 } from "@/game/world/types";
import { setDownSpot, type DriveEvent, type DriveState } from "./freeDrive";
import { halting, type KartWorld } from "./kart";
import { PLANE, asPlane, parkedPlane, stepPlane, type AirSpace, type Plane, type PlaneInput } from "./plane";

/** How she goes about with nobody in her, in metres and seconds. */
export const ALONE = {
  /** So high over the sea she looks for her way down: over the trees and the roofs. */
  high: 18,
  /** She goes round above Milo this far off, till he is no higher than `low` over dry ground, and will stand there before she is down; and no longer than `waits`. */
  circle: 26,
  low: 14,
  waits: 14,
  /** While she finds none that is clear, she looks again as often as this. */
  looks: 0.25,
  /** On her way down: how fast she goes, how soon she is as fast as that, and how gently she slows for where she will stand. */
  pace: 20,
  gathers: 8,
  brakes: 6,
  /** Her bends, the one she likes best first; and the last straight before she touches the ground: how long it is and how steep, and how early she levels off. */
  bends: [13, 17, 10],
  straight: 36,
  slope: 0.55,
  flare: 8,
  /** As far as this past the middle of a bay she may come to stand, if she had to hop over somebody. */
  beyond: 6,
  /** She turns round on the spot this fast at the most. */
  turns: 1.8,
} as const;

/** How she keeps clear of Milo on her way down, in metres. */
const CLEAR = {
  /** So high her wheels pass over his feet: all of it as near as the first number, beginning to rise from the second on, and down again by the third; and how fast she rises and sinks at the most. */
  over: 3,
  hop: [2.6, 13, 6.8],
  rises: 12,
  sinks: 5,
  /** Rolling, she stops so far before him if he is no further than this to the side, or a little further for every metre he is still ahead; and how quickly she can. */
  before: 3.3,
  aside: 2.8,
  wider: 0.4,
  halts: 25,
  /** She hops over him if he is no further than this past where she would touch down, and otherwise comes down before him. */
  past: 6,
} as const;

/** How much room she wants on her way down: over what is below her, beside what is higher than she is, and how near the ground it no longer matters. */
const ROOM = { over: 1, beside: 1.8, lands: 7, every: 1.5 } as const;

/** The jump out of her seat: so fast upwards. */
const LEAP = 7;
/** The longest step taken in one go, and the longest pause made up for: as she flies. */
const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;
/** Whatever happens, after so long she is home. */
const AT_LAST = 60;

const NO_HANDS: PlaneInput = { steer: 0, throttle: 0, brake: 0 };

/** A place where she waits for Milo, and the ways she comes down to it: how she points then, and how far before its middle she touches the ground. */
export interface PlaneBay extends Heading {
  ways: readonly { yaw: number; touch: number }[];
}

/** The place she flies from: its sky, what Milo stands on beside her, and her bays. */
export interface PlaneField {
  sky: AirSpace;
  ground: KartWorld;
  bays: readonly PlaneBay[];
}

/** Where Milo is: his feet. */
export interface MiloAt extends Point2 {
  y: number;
}

/** The way down to a bay that she has taken. How far along it something is, is measured from where she took it. */
interface WayDown {
  turns: Turns;
  bay: Heading;
  /** The way she points on the last straight, and how high the bay lies. */
  yaw: number;
  floor: number;
  /** Where she touches the ground, where the middle of the bay is, and where she will come to stand. */
  touch: number;
  middle: number;
  end: number;
  /** How high she was as she took it, and how steeply she climbed. */
  top: number;
  climb: number;
  /** How far along it she is, and how much higher than it, on account of Milo. */
  far: number;
  over: number;
}

/** She flies home by herself. */
export interface FlightHome {
  /** How long ago Milo jumped. */
  since: number;
  /** The way she turns to lift off, if he left her on the water. */
  off?: number;
  /** When she looks for a way down next, and the way down, once she has taken it. */
  next?: number;
  down?: WayDown;
  /** She stands in her bay, and only turns round there. */
  rests: boolean;
}

type Step = { state: DriveState; events: DriveEvent[] };

// ---------------------------------------------------------------------------
// Getting out
// ---------------------------------------------------------------------------

/** Milo out of her, if this is the moment for it; null while she still has to pull up, or is upside down. */
function letOut(state: DriveState, field: PlaneField): Step | null {
  const plane = asPlane(state.kart);
  if (!plane.airborne) {
    const spot = setDownSpot(plane, field.ground);
    if (field.ground.ground(spot.x, spot.z) >= field.ground.deepWater) {
      return plane.speed === 0 ? { state: { ...state, mode: "parked" }, events: [{ type: "out", ...spot }] } : null;
    }
  }
  if (plane.loop > 0) return null;
  const { x, z, yaw, speed } = plane;
  const jump: DriveEvent = { type: "jump", x, y: plane.y + PLANE.seat - PLAYER.centerHeight, z, yaw, vx: (Math.sin(yaw) * speed) / 2, vy: LEAP, vz: (Math.cos(yaw) * speed) / 2 };
  return {
    state: {
      ...state,
      mode: "parked",
      // She waggles her wings to him as he goes.
      kart: { ...plane, waggle: 1e-6, wish: 0, pressed: false } as Plane,
      alone: { since: 0, off: plane.airborne ? undefined : wayOff(plane, field.sky), rests: false },
    },
    events: [jump, { type: "plane", event: { type: "waggle" } }],
  };
}

/** The child asks to get out: at once if she stands or flies, and otherwise as soon as she has pulled up, or is through with a loop. */
export function leavePlane(state: DriveState, field: PlaneField): Step {
  if (state.mode !== "driving") return { state, events: [] };
  return letOut(state, field) ?? { state: { ...state, mode: "stopping" }, events: [] };
}

/** Left standing when Milo goes off some other way: where she stands on the ground, and otherwise in the bay nearest to her. */
export function leftPlane(state: DriveState, now: number, field: PlaneField): DriveState {
  const { kart } = state;
  const stands = !state.alone && !kart.airborne && field.ground.ground(kart.x, kart.z) >= field.ground.deepWater;
  return { kart: parkedPlane(stands ? kart : nearestBay(field, kart), field.sky), mode: "parked", time: now };
}

/**
 * Moves her on to `now`: as the child flies her; by herself while their hands
 * are busy, level in the air and to a stop on the ground; and home to a bay
 * while nobody is in her. Milo is where he is then, or null if he is nowhere
 * about.
 */
export function tickPlane(state: DriveState, now: number, input: PlaneInput | null, field: PlaneField, milo: MiloAt | null): Step {
  const dt = now - state.time;
  if (dt > 0 && state.alone) return flyHome({ ...state, time: now }, state.alone, Math.min(dt, MAX_GAP), field, milo);
  // Parked she stands where she is: she is not moved on at all, so she cannot creep.
  if (state.mode === "parked" || dt <= 0) return { state: { ...state, time: now }, events: [] };
  const plane = asPlane(state.kart);
  const hands = state.mode === "driving" && input ? input : plane.airborne ? NO_HANDS : halting(plane);
  const moved = stepPlane(plane, hands, dt, field.sky);
  const events: DriveEvent[] = moved.events.map((event) => ({ type: "plane", event }));
  const on: DriveState = { ...state, kart: moved.plane, time: now };
  const out = state.mode === "stopping" ? letOut(on, field) : null;
  return out ? { state: out.state, events: [...events, ...out.events] } : { state: on, events };
}

// ---------------------------------------------------------------------------
// Up, and round above Milo
// ---------------------------------------------------------------------------

/** How she lifts off the water: she looks this far, and would rather turn less than have all of it free. */
const RUN = { sees: 45, turning: 5, room: 3 } as const;

/** How far she can run one way (dx, dz) before the wind at the edge of the sky would turn her back. */
function toTheEdge(from: Point2, dx: number, dz: number, sky: AirSpace): number {
  const calm = sky.edge - PLANE.edgeEase;
  const out = from.x * dx + from.z * dz;
  const far = Math.hypot(from.x, from.z);
  // Out in that wind already: only the way home is free.
  if (far >= calm) return out < -0.4 * far ? Infinity : 0;
  return Math.sqrt(out * out + calm * calm - far * far) - out;
}

/** The way to lift off from the water: where there is a long free run ahead, and not far round. */
function wayOff(plane: Plane, sky: AirSpace): number {
  const things = [...sky.roads.obstacles.map((o) => ({ x: o.x, z: o.z, reach: o.reach + RUN.room })), ...sky.rounds.map((r) => ({ x: r.x, z: r.z, reach: r.radius + RUN.room }))];
  let [best, most] = [plane.yaw, -Infinity];
  for (let i = -8; i < 8; i++) {
    const turn = (i / 8) * Math.PI;
    const [dx, dz] = [Math.sin(plane.yaw + turn), Math.cos(plane.yaw + turn)];
    let free = Math.min(RUN.sees, toTheEdge(plane, dx, dz, sky));
    for (const thing of things) {
      const [tx, tz] = [thing.x - plane.x, thing.z - plane.z];
      const ahead = tx * dx + tz * dz;
      if (ahead > 0 && Math.abs(tx * dz - tz * dx) < thing.reach) free = Math.min(free, Math.max(0, ahead - thing.reach));
    }
    const worth = free - RUN.turning * Math.abs(turn);
    if (worth > most) [best, most] = [plane.yaw + turn, worth];
  }
  return wrapAngle(best);
}

/** The wheel, turned towards a heading. */
const towards = (plane: Plane, yaw: number) => clamp(-2 * angleDelta(plane.yaw, yaw), -1, 1);

/** The wheel and the pedals that take her up, and round above a place. */
function circling(plane: Plane, round: Point2): PlaneInput {
  const at = Math.atan2(plane.x - round.x, plane.z - round.z);
  // On round the way she is going already.
  const next = at + (Math.sin(plane.yaw - at) >= 0 ? 0.8 : -0.8);
  const aim = Math.atan2(round.x + Math.sin(next) * ALONE.circle - plane.x, round.z + Math.cos(next) * ALONE.circle - plane.z);
  return { steer: towards(plane, aim), throttle: plane.y < ALONE.high ? 1 : 0, brake: plane.y > ALONE.high + 4 ? 1 : 0 };
}

function nearestBay(field: PlaneField, at: Point2): PlaneBay {
  const far = (bay: PlaneBay) => Math.hypot(bay.x - at.x, bay.z - at.z);
  return field.bays.reduce((best, bay) => (far(bay) < far(best) ? bay : best));
}

/** Whether Milo is as good as down, on ground that he can stand on. */
function nearlyDown(milo: MiloAt, ground: KartWorld): boolean {
  return ground.ground(milo.x, milo.z) >= ground.deepWater && milo.y - ground.support(milo.x, milo.z) < ALONE.low;
}

// ---------------------------------------------------------------------------
// Down into a bay
// ---------------------------------------------------------------------------

/** The lower of two heights, with the corner between them rounded off. */
const lowerOf = (a: number, b: number) => Math.min(a, b) - 1.5 * Math.log1p(Math.exp(-Math.abs(a - b) / 1.5));

/** How high she is on the last straight, so far before she touches the ground. */
const glide = (before: number) => (before > 0 ? ALONE.slope * (Math.hypot(before, ALONE.flare) - ALONE.flare) : 0);
/** And how far before it she has to begin, to come down from a height. */
const glideFor = (height: number) => Math.sqrt((height / ALONE.slope + ALONE.flare) ** 2 - ALONE.flare ** 2);

/** So far along the way she has made up for having still been climbing as she took it. */
const LEVELS = 30;

/** How high the way itself is, so far along it. */
function heightOf(down: WayDown, far: number, support: number): number {
  const before = down.touch - far;
  if (before <= 0) return support;
  const climb = far < LEVELS ? down.climb * far * (1 - far / LEVELS) ** 2 : 0;
  return Math.max(support, down.floor + lowerOf(down.top - down.floor, glide(before)) + climb);
}

/** Whether she touches nothing on a way down. */
function isClear(down: WayDown, sky: AirSpace): boolean {
  for (let far = 0; far < down.touch - ROOM.lands; far += ROOM.every) {
    const { x, z } = alongTurns(down.turns, far);
    const y = heightOf(down, far, -Infinity);
    if (y < sky.top(x, z) + ROOM.over) return false;
    for (const thing of sky.rounds) {
      const reach = thing.radius + PLANE.body + ROOM.beside;
      if (y < thing.top + ROOM.over && Math.abs(thing.x - x) < reach && Math.abs(thing.z - z) < reach && Math.hypot(thing.x - x, thing.z - z) < reach) return false;
    }
    for (const hall of sky.halls) {
      const over = y > hall.floor + hall.radius + hall.thick + ROOM.over;
      if (!over && Math.abs(hall.x - x) < hall.halfLength + PLANE.body + ROOM.beside && Math.abs(hall.z - z) < hall.radius + PLANE.body + ROOM.beside) return false;
    }
  }
  return true;
}

/**
 * The best way down to the bay nearest to Milo, or null if none is clear from
 * here: the shorter of the two that lead to it, but rather the one where he is
 * not standing just where she touches the ground, and with the bends she likes.
 */
function wayDown(plane: Plane, field: PlaneField, milo: MiloAt | null): WayDown | null {
  const bay = nearestBay(field, milo ?? plane);
  const floor = field.sky.roads.support(bay.x, bay.z);
  const from = { x: plane.x, z: plane.z, yaw: plane.yaw };
  const ways = bay.ways.flatMap(({ yaw, touch }) =>
    ALONE.bends.map((bend, liked) => {
      const back = touch + ALONE.straight;
      const gate = { x: bay.x - Math.sin(yaw) * back, z: bay.z - Math.cos(yaw) * back, yaw };
      // From very high up, or from very near, she first goes round once or twice to lose height.
      const needs = glideFor(plane.y - floor + 6) - ALONE.straight;
      const { length } = turnsTo(from, gate, bend);
      const turns = turnsTo(from, gate, bend, Math.max(0, Math.ceil((needs - length) / (2 * Math.PI * bend))));
      const middle = turns.length + back;
      const climb = plane.lift / Math.max(PLANE.fly, plane.speed);
      const down: WayDown = { turns, bay, yaw, floor, touch: middle - touch, middle, end: middle, top: plane.y, climb, far: 0, over: 0 };
      const at = milo && before(down, milo);
      const hops = at !== null && at.aside < CLEAR.hop[2] && Math.abs(at.ahead - down.touch) < CLEAR.past + 2;
      return { down, long: middle + (hops ? 60 : 0) + liked * 15 };
    }),
  );
  return ways.sort((a, b) => a.long - b.long).find((way) => isClear(way.down, field.sky))?.down ?? null;
}

/** How far along her last straight Milo is, and how far to the side of it. */
function before(down: WayDown, milo: Point2): { ahead: number; aside: number } {
  const [sin, cos] = [Math.sin(down.yaw), Math.cos(down.yaw)];
  const [dx, dz] = [milo.x - down.bay.x, milo.z - down.bay.z];
  return { ahead: down.middle + dx * sin + dz * cos, aside: Math.abs(dx * cos - dz * sin) };
}

/** How much higher than her way she has to be to pass over Milo, or to have passed over him; nothing if she comes down well before him. */
function hopOver(down: WayDown, milo: MiloAt, at: Point2 & { y: number }): number {
  const { ahead } = before(down, milo);
  if (ahead > Math.max(down.touch, down.far) + CLEAR.past) return 0;
  const near = 1 - smoothstep(CLEAR.hop[0], CLEAR.hop[ahead > down.far ? 1 : 2], Math.hypot(milo.x - at.x, milo.z - at.z));
  return near * Math.max(0, milo.y + CLEAR.over - at.y);
}

/** One short moment on the way down. */
function comingDown(plane: Plane, down: WayDown, dt: number, field: PlaneField, milo: MiloAt | null, events: DriveEvent[]): { plane: Plane; down: WayDown } {
  let { end } = down;
  let wanted = Infinity;
  if (milo && milo.y < down.floor + CLEAR.over) {
    const { ahead, aside } = before(down, milo);
    if (aside < CLEAR.aside + CLEAR.wider * Math.max(0, plane.airborne ? 0 : ahead - down.far) && ahead > down.far - 1) {
      // Too near to where she touches down to stop before him: over him, and a little further on.
      if (plane.airborne && ahead < Math.max(down.touch, down.far) + CLEAR.past) end = clamp(ahead + CLEAR.hop[2] + 0.2, end, down.middle + ALONE.beyond);
      else {
        const gap = ahead - down.far - CLEAR.before;
        wanted = gap > 0.1 ? gap * 1.6 : 0;
      }
    }
  }
  const rest = Math.max(0, end - down.far);
  wanted = Math.min(wanted, ALONE.pace, rest > 0.02 ? Math.sqrt(2 * ALONE.brakes * rest) + 0.4 : 0);
  const speed = clamp(wanted, plane.speed - CLEAR.halts * dt, plane.speed + ALONE.gathers * dt);
  const far = Math.min(end, down.far + speed * dt);
  const { x, z, yaw } = alongTurns(down.turns, far);

  const support = field.sky.roads.support(x, z);
  const own = heightOf(down, far, support);
  // Over Milo with room to spare; and once she is on the ground she stays there.
  let over = 0;
  if (plane.airborne) over = clamp(milo ? hopOver(down, milo, { x, y: own, z }) : 0, down.over - CLEAR.sinks * dt, down.over + CLEAR.rises * dt);
  const y = own + over;
  const airborne = plane.airborne && y > support + 0.02;
  if (plane.airborne && !airborne) events.push({ type: "plane", event: { type: "land", x, z, water: false } });
  const lift = airborne ? expDamp(plane.lift, (y - plane.y) / dt, 10, dt) : 0;
  const turning = expDamp(plane.turning, -angleDelta(plane.yaw, yaw) / dt, PLANE.turnSoon, dt);
  return {
    plane: { ...plane, x, y: airborne ? y : support, z, yaw, speed, lift, turning, airborne, level: y, steer: 0, loop: 0, waggle: 0, homing: false, push: 0, held: 0, touching: false },
    down: { ...down, end, far, over },
  };
}

/** Turning round on the spot, to stand as she is to stand there. */
function turningRound(plane: Plane, yaw: number, dt: number): Plane {
  const left = angleDelta(plane.yaw, yaw);
  const turn = Math.min(Math.abs(left), Math.min(ALONE.turns, Math.abs(left) * 3 + 0.15) * dt);
  return { ...plane, yaw: Math.abs(left) - turn < 1e-6 ? yaw : wrapAngle(plane.yaw + Math.sign(left) * turn), speed: 0, turning: 0 };
}

/** Moves her on by a moment on her way home. */
function flyHome(state: DriveState, from: FlightHome, dt: number, field: PlaneField, milo: MiloAt | null): Step {
  const events: DriveEvent[] = [];
  let plane = asPlane(state.kart);
  let alone: FlightHome = from;
  for (let left = dt; left > 1e-9; left -= MAX_STEP) {
    const step = Math.min(left, MAX_STEP);
    alone = { ...alone, since: alone.since + step };
    if (alone.since > AT_LAST) return { state: { ...leftPlane(state, state.time, field) }, events };
    if (alone.down) {
      if (alone.rests) {
        plane = turningRound(plane, alone.down.bay.yaw, step);
        if (plane.yaw === alone.down.bay.yaw) return { state: { ...state, kart: plane, alone: undefined }, events };
        continue;
      }
      const moved = comingDown(plane, alone.down, step, field, milo, events);
      plane = moved.plane;
      alone = { ...alone, down: moved.down, rests: !plane.airborne && plane.speed === 0 };
      // He has gone along right under her: up again, and round once more.
      if (plane.airborne && plane.speed === 0) alone = { since: ALONE.waits, rests: false };
      continue;
    }
    const round = milo ?? nearestBay(field, plane);
    const hands = plane.airborne || alone.off === undefined ? circling(plane, round) : liftingOff(plane, alone.off);
    // Quicker when she has far to go.
    const push = plane.airborne && Math.hypot(plane.x - round.x, plane.z - round.z) > 60 ? PLANE.pushTime : plane.push;
    const moved = stepPlane({ ...plane, push }, hands, step, field.sky);
    plane = moved.plane;
    events.push(...moved.events.map((event): DriveEvent => ({ type: "plane", event })));
    // Not while he still floats close to her: she would have to leap out of his way.
    const beside = milo !== null && Math.abs(milo.y - plane.y) < CLEAR.over + 2 && Math.hypot(milo.x - plane.x, milo.z - plane.z) < CLEAR.hop[1];
    const ready = plane.airborne && plane.y > ALONE.high - 1 && plane.loop === 0 && !beside;
    if (ready && alone.since >= (alone.next ?? 0) && (!milo || nearlyDown(milo, field.ground) || alone.since > ALONE.waits)) {
      alone = { ...alone, next: alone.since + ALONE.looks, down: wayDown(plane, field, milo) ?? undefined };
    }
  }
  return { state: { ...state, kart: plane, alone }, events };
}

/** The wheel and the pedals for lifting off the water a certain way: round to it first, and then Go. */
function liftingOff(plane: Plane, yaw: number): PlaneInput {
  return { steer: towards(plane, yaw), throttle: Math.abs(angleDelta(plane.yaw, yaw)) < 0.3 ? 1 : 0, brake: 0 };
}

/**
 * Milo's boat, and every other boat in Puffin Harbour that is steered.
 *
 * A boat has the kart's pedals and wheel, and is a kart to everything that
 * watches one (the camera, the wheel on the screen, the rules for getting in
 * and out), but it moves like a boat: it gathers way slowly, glides on for a
 * while when the pedal is let go, turns in wide curves and only with some way
 * on it, and slides a little outwards in its turns before it settles.
 *
 * Nothing here can hurt or trap anyone. The shore, the jetties and the buoys
 * turn a boat softly aside, and it slides along them; with the go pedal held
 * it always comes round, and it can always back out. Nothing tips over.
 */
import { clearOf, comeRound, heldStill, mayStand, wrapYaw, type Kart, type KartEvent, type KartInput, type KartWorld } from "./kart";
import type { Room } from "./nosedIn";

/** How a boat handles, in metres and seconds. */
export const BOAT = {
  /** How hard the go pedal pushes, and how much the water holds back for every metre a second: together they give its top speed. */
  push: 4.2,
  drag: 0.5,
  /** A little more that slows it once both pedals are let go, so that it comes to rest in the end. */
  settle: 0.35,
  /** The brake: how firmly it slows the boat, and then how it backs up. */
  brake: 5,
  backPush: 2.2,
  backTop: 2.6,
  backWait: 0.25,
  /** How fast it turns with the wheel hard over, in radians a second, once it goes this fast or faster. */
  turn: 1.1,
  turnFullAt: 3.6,
  /** With the go pedal held it can always turn as if it went at least this fast: pushed up against something, it comes round. */
  turnLeast: 1.4,
  /** How quickly the rudder follows the wheel, a second. */
  steerEase: 3.5,
  /** How much of a turn goes into sliding outwards, and how quickly the slide dies away. */
  slip: 0.45,
  grip: 1.8,
  /** How far it reaches from its middle, for bumping into things. */
  reach: 1.3,
  /** The share of the speed it keeps, straight back, off something it runs into: a soft nudge. */
  bounce: 0.15,
  /** A touch gentler than this makes no bump worth telling of. */
  bumpQuiet: 0.8,
} as const;

/** The fastest a boat goes. */
export const BOAT_TOP = BOAT.push / BOAT.drag;

export interface Boat extends Kart {
  /** How fast it slides sideways: to the right of the way it points, or to the left if less than nothing. */
  drift: number;
}

/** The water a boat sails on: a kart's ground, and how far any point is from the nearest edge of it, less than nothing on open water. */
export interface BoatWater extends KartWorld {
  edge(x: number, z: number): number;
}

const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

/** A boat lying still at a spot. */
export function mooredBoat(spot: { x: number; z: number; yaw: number }): Boat {
  return { x: spot.x, y: 0, z: spot.z, yaw: spot.yaw, speed: 0, steer: 0, lift: 0, airborne: false, leftX: spot.x, leftZ: spot.z, held: 0, touching: false, drift: 0 };
}

/** How fast a boat slides sideways; a boat that has only been told of as a kart does not. */
export const driftOf = (boat: Kart): number => (boat as Partial<Boat>).drift ?? 0;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

function pedalled(speed: number, held: number, throttle: number, brake: number, dt: number): { speed: number; held: number } {
  if (brake > 0) {
    if (speed > 0) return { speed: Math.max(0, speed - (BOAT.brake * brake + BOAT.drag * speed) * dt), held: 0 };
    if (speed === 0 && held < BOAT.backWait) return { speed: 0, held: held + dt };
    return { speed: Math.max(-BOAT.backTop, speed - BOAT.backPush * dt), held };
  }
  let v = speed + (BOAT.push * throttle - BOAT.drag * speed) * dt;
  if (throttle === 0) v = Math.sign(v) * Math.max(0, Math.abs(v) - BOAT.settle * dt) + 0;
  return { speed: v, held: 0 };
}

/** Which way leads straight off the water at a point: the way its edge is nearest. */
function outwards(water: BoatWater, x: number, z: number): { x: number; z: number } {
  const e = 0.05;
  const gx = water.edge(x + e, z) - water.edge(x - e, z);
  const gz = water.edge(x, z + e) - water.edge(x, z - e);
  const length = Math.hypot(gx, gz);
  return length < 1e-9 ? { x: 0, z: 0 } : { x: gx / length, z: gz / length };
}

function sailed(boat: Boat, input: KartInput, dt: number, water: BoatWater, events: KartEvent[]): Boat {
  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const steer = boat.steer + clamp(clamp(input.steer, -1, 1) - boat.steer, -BOAT.steerEase * dt, BOAT.steerEase * dt);
  const pedals = pedalled(boat.speed, boat.held, throttle, brake, dt);
  let { speed } = pedals;

  // The rudder needs water running past it: more way, more turn. Backing up, it works the other way round, as a kart's wheels do.
  const pace = Math.max(Math.abs(speed), brake > 0 ? 0 : BOAT.turnLeast * throttle);
  const turning = steer * BOAT.turn * Math.min(1, pace / BOAT.turnFullAt) * (speed < 0 ? -1 : 1);
  const yaw = wrapYaw(boat.yaw - turning * dt);
  // It keeps sliding the way it was going: outwards of the turn.
  let drift = (boat.drift - turning * speed * BOAT.slip * dt) * Math.exp(-BOAT.grip * dt);

  const headX = Math.sin(yaw);
  const headZ = Math.cos(yaw);
  // The right of the way a boat points is (-cos, sin).
  let velX = headX * speed - headZ * drift;
  let velZ = headZ * speed + headX * drift;
  let x = boat.x + velX * dt;
  let z = boat.z + velZ * dt;

  let closing = 0;
  let touched = false;
  /** Puts the boat back by `by` against the way `out`, and takes away the speed it had that way. */
  const turnAside = (out: { x: number; z: number }, by: number) => {
    touched = true;
    x -= out.x * by;
    z -= out.z * by;
    const into = velX * out.x + velZ * out.z;
    if (into > 0) {
      closing = Math.max(closing, into);
      const lost = into * (1 + (boat.touching ? 0 : BOAT.bounce));
      velX -= out.x * lost;
      velZ -= out.z * lost;
    }
  };
  for (let pass = 0; pass < 3; pass++) {
    const over = water.edge(x, z) + BOAT.reach;
    if (over > 0) turnAside(outwards(water, x, z), over + 1e-6);
    for (const thing of water.obstacles) {
      const outX = thing.x - x;
      const outZ = thing.z - z;
      const apart = Math.hypot(outX, outZ);
      const room = thing.reach + BOAT.reach;
      if (apart < room && apart > 1e-6) turnAside({ x: outX / apart, z: outZ / apart }, room - apart);
    }
  }
  if (touched) {
    speed = velX * headX + velZ * headZ;
    drift = -velX * headZ + velZ * headX;
    if (!boat.touching && closing >= BOAT.bumpQuiet) events.push({ type: "bump", x, z, speed: closing });
  }
  return { ...boat, x, y: water.support(x, z), z, yaw, speed: speed + 0, steer, held: pedals.held, touching: touched, drift };
}

/** The places near a boat: where it is clear of the shore, and of everything that lies in the water. */
function boatRoom(water: BoatWater): Room {
  return { y: 0, climb: 0, at: (x, z) => (water.edge(x, z) <= -BOAT.reach && clearOf(water.obstacles, x, z, BOAT.reach) ? 0 : NaN) };
}

/**
 * Where a boat is `dt` seconds on, with the pedals and the wheel held as they
 * are, and what happened on the way. Like a kart, it takes a long moment in
 * short steps, and lets a long pause go by. With `round`, one that a child
 * holds nose-in against something comes round by itself (`nosedIn.ts`).
 */
export function stepBoat(boat: Kart, input: KartInput, dt: number, water: BoatWater, round = false): { kart: Boat; events: KartEvent[] } {
  const events: KartEvent[] = [];
  let left = Math.min(dt, MAX_GAP);
  let now: Boat = { ...boat, drift: driftOf(boat) };
  let met = false;
  while (left > 1e-9) {
    const step = Math.min(left, MAX_STEP);
    now = sailed(now, input, step, water, events);
    met ||= now.touching;
    left -= step;
  }
  return { kart: round && mayStand(boat, met) ? comeRound(boat, now, met, input, Math.min(dt, MAX_GAP), boatRoom(water)) : heldStill(now), events };
}

/**
 * Two boats that touch, nudged apart: each gives way by half, and loses only
 * the speed it was closing with, so nobody is shoved along or stopped dead.
 * Null if they do not touch.
 */
export function partBoats(a: Boat, b: Boat): { a: Boat; b: Boat; closing: number } | null {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const apart = Math.hypot(dx, dz);
  const room = 2 * BOAT.reach;
  if (apart >= room || apart < 1e-6) return null;
  const outX = dx / apart;
  const outZ = dz / apart;
  const by = (room - apart) / 2;
  const towards = (boat: Boat, x: number, z: number) => Math.max(0, (Math.sin(boat.yaw) * x + Math.cos(boat.yaw) * z) * boat.speed);
  const fromA = towards(a, outX, outZ);
  const fromB = towards(b, -outX, -outZ);
  const slowed = (boat: Boat, loss: number, x: number, z: number): Boat => ({
    ...boat,
    x: boat.x + x * by,
    z: boat.z + z * by,
    speed: Math.sign(boat.speed) * Math.max(0, Math.abs(boat.speed) - loss * 0.5) + 0,
  });
  return { a: slowed(a, fromA, -outX, -outZ), b: slowed(b, fromB, outX, outZ), closing: fromA + fromB };
}

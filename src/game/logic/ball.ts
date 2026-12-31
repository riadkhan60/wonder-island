/**
 * Milo's big clear ball, and every other ball that rolls at Lantern Fair.
 *
 * A ball has the kart's pedals and wheel, and is a kart to everything that
 * watches one (the camera, the wheel on the screen, the rules for getting in
 * and out), but it moves like a ball. Milo runs inside it and pushes it
 * along; the slope pulls it downhill all the while; it rolls on when he stops
 * running; and it goes round a bend because he leans it round, or because the
 * side of the bend turns it.
 *
 * Nothing here can hurt or trap anyone. Whatever it meets turns it aside
 * softly, and so does the water's edge. It can turn on the spot and back out
 * of anywhere. The brake stops it on any slope, and a ball that stands still
 * stays where it is until Milo runs again.
 */
import { KART, clearOf, comeRound, dried, heldStill, mayStand, wrapYaw, type Kart, type KartEvent, type KartInput, type KartWorld } from "./kart";
import type { Room } from "./nosedIn";

/** Both pedals at once: the ball is stopped, whichever way it rolls, and held where it stands. */
export const HOLD: KartInput = { steer: 0, throttle: 1, brake: 1 };

/** How a ball rolls, in metres and seconds. */
export const BALL = {
  /** How big it is: how far it reaches from its middle. */
  radius: 1.15,
  /** How hard Milo pushes from a standstill, and the speed at which he can run no faster: over that only a slope makes it quicker. */
  push: 6.4,
  legs: 9.6,
  /** How hard a slope pulls, for every metre it falls in a metre. */
  slope: 18,
  /** What it loses to the ground for every metre a second it goes: in the marble run and on a path, on grass, on sand and in shallow water. */
  drag: { road: 0.03, sand: 0.2, water: 1.3 },
  /** A little more that slows it once Milo stops running, so that it comes to rest in the end. */
  settle: 0.8,
  /** Slower than this, on ground no steeper than this pulls, it settles where it is. */
  restSpeed: 0.35,
  restPull: 1.5,
  /** The brake, and then how it backs up. */
  brake: 13,
  backPush: 3.4,
  backTop: 2.8,
  backWait: 0.25,
  /** How fast Milo turns it with the wheel hard over, in radians a second: standing still, and at full tilt; and how quickly the turn follows the wheel. */
  turnSlow: 2.3,
  turnFast: 1.25,
  turnFastAt: 13,
  steerEase: 7,
  /** How quickly it comes round to roll the way Milo runs, and the hardest it can be leaned into a turn. */
  lean: 4.5,
  grip: 9,
  /** At a good speed he turns no further ahead of the way it rolls than this, in radians, however long the wheel is held over. */
  ahead: 0.6,
  /** With nobody steering, how quickly Milo turns to run the way it rolls, once it goes this fast; and the fastest he ever does. */
  swing: 1.5,
  swingFrom: 1.2,
  swingMost: 1.7,
  /** Rolling further off the way he faces than this, in radians, it is going backwards, and he only turns round to look once it does that at a good speed. */
  astern: 2,
  asternFrom: 3.6,
  /** In a race he turns no further away from the way the run goes than this, in radians. */
  leash: 1.05,
  /** In a channel he runs along it instead: how quickly he turns to, and how far ahead he looks, in metres and in seconds. */
  follow: 3.2,
  look: 3,
  lookOn: 0.4,
  /** However steep the hill, it goes no faster than this. */
  top: 16.5,
  /** The share of its speed it keeps, straight back, off something it rolls into: a soft bounce. */
  bounce: 0.32,
  /** A touch gentler than this makes no bump worth telling of. */
  bumpQuiet: 1,
  /** How hard it is pulled down in the air, how high over the ground it counts as flying, and how much of a landing it gives back. */
  fall: 15,
  hop: 0.14,
  landBounce: 0.28,
  landQuiet: 2.4,
  /** The water it may roll into: no deeper than this. */
  wade: -0.28,
} as const;

/** The ground a ball rolls on: a kart's, and the channel it is in, if it is in one. */
export interface BallWorld extends KartWorld {
  /** Which way to run to go on along the channel round a spot, the way that is nearest to `yaw`, looking `ahead` metres along it; null outside it. */
  channel?(x: number, z: number, yaw: number, ahead: number): number | null;
  /** Set in a race: the way the run goes at a spot. Milo does not turn right round on it, so whoever holds Go always gets on, however they swing the wheel. */
  heading?(x: number, z: number): number | null;
  /** Set where something runs along beside the way that turns a ball back, like the ropes along the run in a race: how far past it a ball at a spot would be, and which way that is; null where it is clear. */
  rim?(x: number, z: number): { outX: number; outZ: number; past: number } | null;
}

export interface Ball extends Kart {
  /** How fast it rolls sideways: to the right of the way Milo faces, or to the left if less than nothing. */
  drift: number;
}

const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;
/** How far either side of its middle the ground is felt for its slope. */
const FEEL = 0.5;

/** A ball standing still at a spot. */
export function standingBall(world: Pick<KartWorld, "support">, spot: { x: number; z: number; yaw: number }): Ball {
  const y = world.support(spot.x, spot.z);
  return { x: spot.x, y, z: spot.z, yaw: spot.yaw, speed: 0, steer: 0, lift: 0, airborne: false, leftX: spot.x, leftZ: spot.z, held: 0, touching: false, drift: 0 };
}

/** How fast a ball rolls sideways; one that has only been told of as a kart does not. */
export const sideways = (ball: Kart): number => (ball as Partial<Ball>).drift ?? 0;

/** How fast a ball rolls, whichever way. */
export const rollSpeed = (ball: Kart): number => Math.hypot(ball.speed, sideways(ball));

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

function rolled(ball: Ball, input: KartInput, dt: number, world: BallWorld, events: KartEvent[]): Ball {
  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const steer = ball.steer + clamp(clamp(input.steer, -1, 1) - ball.steer, -BALL.steerEase * dt, BALL.steerEase * dt);

  // The way it rolls, from the way Milo faces: his right is (-cos, sin).
  let velX = Math.sin(ball.yaw) * ball.speed - Math.cos(ball.yaw) * ball.drift;
  let velZ = Math.cos(ball.yaw) * ball.speed + Math.sin(ball.yaw) * ball.drift;
  let fast = Math.hypot(velX, velZ);
  const backing = ball.speed < 0 && brake > 0;

  // Milo turns: right round on the spot when it stands, and at speed only a little ahead of the way it rolls.
  let turn = -steer * (BALL.turnSlow + (BALL.turnFast - BALL.turnSlow) * clamp(fast / BALL.turnFastAt, 0, 1));
  if (!backing && fast > 0) {
    const ahead = wrapYaw(ball.yaw - Math.atan2(velX, velZ)) * Math.sign(turn);
    const most = BALL.ahead + (Math.PI - BALL.ahead) * clamp((4 - fast) / 2.5, 0, 1);
    turn *= clamp((most - ahead) / 0.25, 0, 1);
  }
  const goes = world.heading?.(ball.x, ball.z) ?? null;
  if (goes !== null) {
    const off = wrapYaw(ball.yaw - goes);
    const past = Math.abs(off) - BALL.leash;
    if (off * turn > 0) turn *= clamp(-past / 0.25, 0, 1);
    if (past > 0) turn -= Math.sign(off) * Math.min(BALL.swingMost, past * 4);
  }
  // With nobody steering he comes round to run the way it rolls.
  let yaw = ball.yaw + turn * dt;
  if (Math.abs(input.steer) < 0.05 && !backing && fast > BALL.swingFrom) {
    const rolls = wrapYaw(Math.atan2(velX, velZ) - yaw);
    const astern = Math.abs(rolls) > BALL.astern;
    const along = astern ? null : (world.channel?.(ball.x, ball.z, yaw, BALL.look + fast * BALL.lookOn) ?? null);
    if (along !== null) yaw += clamp(wrapYaw(along - yaw) * BALL.follow, -BALL.swingMost, BALL.swingMost) * dt;
    else if (!astern || fast > BALL.asternFrom) yaw += clamp(rolls * BALL.swing, -BALL.swingMost, BALL.swingMost) * dt;
  }
  yaw = wrapYaw(yaw);
  const headX = Math.sin(yaw);
  const headZ = Math.cos(yaw);
  const flying = ball.airborne;

  let held = 0;
  let still = false;
  if (!flying) {
    const e = FEEL;
    const riseX = (world.support(ball.x + e, ball.z) - world.support(ball.x - e, ball.z)) / (2 * e);
    const riseZ = (world.support(ball.x, ball.z + e) - world.support(ball.x, ball.z - e)) / (2 * e);
    const steep = 1 + riseX * riseX + riseZ * riseZ;
    let pullX = (-BALL.slope * riseX) / steep;
    let pullZ = (-BALL.slope * riseZ) / steep;
    const drag = BALL.drag[world.surface(ball.x, ball.z)];

    const holding = brake > 0 && throttle > 0;
    if (holding || (brake > 0 && ball.speed >= 0 && ball.held < BALL.backWait)) {
      // Stopping, on the level or on a hill; then a moment's wait before it backs up.
      const slower = Math.max(0, fast - (BALL.brake * brake + drag * fast) * dt);
      const keep = fast > 0 ? slower / fast : 0;
      velX *= keep;
      velZ *= keep;
      still = slower === 0;
      held = still && !holding ? ball.held + dt : 0;
    } else if (fast === 0 && throttle === 0 && brake === 0) {
      still = true;
    } else {
      const along = velX * headX + velZ * headZ;
      const ahead = pullX * headX + pullZ * headZ;
      if (brake > 0 && ahead > 0) {
        // Backing up a hill he holds the ball against it: a child can back out of anywhere, however steep it is.
        pullX -= ahead * headX;
        pullZ -= ahead * headZ;
      }
      const push = brake > 0 ? -BALL.backPush * brake * clamp(1 + along / BALL.backTop, 0, 1) : BALL.push * throttle * clamp(1 - along / BALL.legs, 0, 1);
      velX += (pullX + headX * push - velX * drag) * dt;
      velZ += (pullZ + headZ * push - velZ * drag) * dt;
      held = brake > 0 ? ball.held : 0;
      if (brake > 0) {
        // Backing down a hill it is held back too: never quicker than it backs up on the level.
        const now = Math.hypot(velX, velZ);
        if (now > BALL.backTop) {
          const keep = Math.max(BALL.backTop, now - BALL.brake * brake * dt) / now;
          velX *= keep;
          velZ *= keep;
        }
      }
      if (throttle === 0 && brake === 0) {
        // On a slope it rolls back down again from the top of its way; only where it is all but level does it come to rest.
        const now = Math.hypot(velX, velZ);
        const resting = Math.hypot(pullX, pullZ) < BALL.restPull;
        if (resting && now < BALL.restSpeed) still = true;
        else if (now > BALL.settle * dt) {
          const keep = (now - BALL.settle * dt) / now;
          velX *= keep;
          velZ *= keep;
        }
      }
    }
    if (still) velX = velZ = 0;

    // Milo leans it round until it rolls the way he runs.
    fast = Math.hypot(velX, velZ);
    if (fast > 1e-6) {
      const way = Math.atan2(velX, velZ);
      const off = wrapYaw((brake > 0 && velX * headX + velZ * headZ < 0 ? wrapYaw(yaw + Math.PI) : yaw) - way);
      // One that rolls backwards under him, off something it bumped into, he pushes on again but cannot lean round.
      const lean = BALL.lean * clamp((BALL.astern - Math.abs(off)) / 0.4, 0, 1);
      const round = clamp(off * Math.min(1, lean * dt), (-BALL.grip / fast) * dt, (BALL.grip / fast) * dt);
      const top = Math.min(fast, BALL.top);
      velX = Math.sin(way + round) * top;
      velZ = Math.cos(way + round) * top;
    }
  }

  let x = ball.x + velX * dt;
  let z = ball.z + velZ * dt;
  let closing = 0;
  let touched = false;
  let wet = false;
  /** Puts the ball back by `by` against the way `out`, and turns the speed it had that way softly back. */
  const turnAside = (outX: number, outZ: number, by: number) => {
    touched = true;
    x -= outX * by;
    z -= outZ * by;
    const into = velX * outX + velZ * outZ;
    if (into <= 0) return;
    closing = Math.max(closing, into);
    const lost = into * (1 + (into > BALL.bumpQuiet ? BALL.bounce : 0));
    velX -= outX * lost;
    velZ -= outZ * lost;
  };
  for (let pass = 0; pass < 3; pass++) {
    let clear = true;
    for (const thing of world.obstacles) {
      const outX = thing.x - x;
      const outZ = thing.z - z;
      const room = thing.reach + BALL.radius;
      if (Math.abs(outX) >= room || Math.abs(outZ) >= room) continue;
      const apart = Math.hypot(outX, outZ);
      if (apart >= room || apart < 1e-6) continue;
      turnAside(outX / apart, outZ / apart, room - apart);
      clear = false;
    }
    const rim = world.rim?.(x, z);
    if (rim) {
      turnAside(rim.outX, rim.outZ, rim.past);
      clear = false;
    }
    const deep = BALL.wade - world.ground(x, z);
    if (deep > 0) {
      const e = 0.3;
      const downX = world.ground(x - e, z) - world.ground(x + e, z);
      const downZ = world.ground(x, z - e) - world.ground(x, z + e);
      const steep = Math.hypot(downX, downZ);
      if (steep > 1e-6) turnAside(downX / steep, downZ / steep, Math.min(0.6, (deep * 2 * e) / steep + 1e-4));
      wet = true;
      clear = false;
    }
    if (clear) break;
  }
  let soaked = dried(ball, wet, dt);
  if (touched && !ball.touching) {
    // Out along the jetty it is turned back too, but there no water splashes.
    if (wet && world.support(x, z) < 0.05) {
      if (closing >= BALL.bumpQuiet && !soaked) {
        events.push({ type: "splash", x, z });
        soaked = KART.splashPause;
      }
    } else if (closing >= BALL.bumpQuiet) events.push({ type: "bump", x, z, speed: closing });
  }

  // Up and down: it falls freely until the ground is there, and gives a little of a hard landing back.
  const floor = world.support(x, z);
  let y = ball.y + ball.lift * dt;
  let lift = ball.lift - BALL.fall * dt;
  if (y <= floor) {
    const rising = (floor - ball.y) / dt;
    const hard = rising - lift;
    y = floor;
    lift = flying && hard > BALL.landQuiet ? rising + hard * BALL.landBounce : clamp(rising, -8, 8);
  }
  const airborne = y - floor > BALL.hop;
  let { leftX, leftZ } = ball;
  if (airborne && !flying) {
    leftX = x;
    leftZ = z;
    events.push({ type: "takeoff", x, z });
  } else if (flying && !airborne) events.push({ type: "land", x, z, distance: Math.hypot(x - leftX, z - leftZ) });

  return { x, y, z, yaw, speed: velX * headX + velZ * headZ + 0, drift: -velX * headZ + velZ * headX + 0, steer, lift, airborne, leftX, leftZ, held, touching: touched, soaked };
}

/** The places near a ball: where nothing stands, and the water is no deeper than it wades. */
function ballRoom(ball: Ball, world: BallWorld): Room {
  return { y: ball.y, climb: KART.climb, at: (x, z) => (world.ground(x, z) < BALL.wade || !clearOf(world.obstacles, x, z, BALL.radius) ? NaN : world.support(x, z)) };
}

/**
 * Where a ball is `dt` seconds on, with the pedals and the wheel held as they
 * are, and what happened on the way. Like a kart, it takes a long moment in
 * short steps, and lets a long pause go by. With `round`, one that a child
 * holds up against something comes round by itself (`nosedIn.ts`).
 */
export function stepBall(ball: Kart, input: KartInput, dt: number, world: BallWorld, round = false): { kart: Ball; events: KartEvent[] } {
  const events: KartEvent[] = [];
  let left = Math.min(dt, MAX_GAP);
  let now: Ball = { ...ball, drift: sideways(ball) };
  let met = false;
  while (left > 1e-9) {
    const step = Math.min(left, MAX_STEP);
    now = rolled(now, input, step, world, events);
    met ||= now.touching;
    left -= step;
  }
  return { kart: round && mayStand(ball, met) ? comeRound(ball, now, met, input, Math.min(dt, MAX_GAP), ballRoom(now, world)) : heldStill(now), events };
}

/** How much of the speed two balls meet at they give back to each other: a soft push. */
const GIVE = 0.3;

/** Two balls that touch, set just apart with a soft push each, and how fast they came together; null when they do not touch. */
export function meetBalls(a: Ball, b: Ball): { a: Ball; b: Ball; closing: number } | null {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const room = BALL.radius * 2;
  const apart = Math.hypot(dx, dz);
  if (apart >= room || Math.abs(b.y - a.y) >= room) return null;
  const outX = apart > 1e-6 ? dx / apart : 1;
  const outZ = apart > 1e-6 ? dz / apart : 0;
  /** How fast a ball rolls the way from the first to the second. */
  const towards = (ball: Ball) =>
    (Math.sin(ball.yaw) * ball.speed - Math.cos(ball.yaw) * ball.drift) * outX + (Math.cos(ball.yaw) * ball.speed + Math.sin(ball.yaw) * ball.drift) * outZ;
  const closing = towards(a) - towards(b);
  const push = closing > 0 ? (closing * (1 + GIVE)) / 2 : 0;
  const aside = (room - apart) / 2;
  const moved = (ball: Ball, way: 1 | -1): Ball => ({
    ...ball,
    x: ball.x + outX * aside * way,
    z: ball.z + outZ * aside * way,
    speed: ball.speed + (Math.sin(ball.yaw) * outX + Math.cos(ball.yaw) * outZ) * push * way,
    drift: ball.drift + (-Math.cos(ball.yaw) * outX + Math.sin(ball.yaw) * outZ) * push * way,
  });
  return { a: moved(a, -1), b: moved(b, 1), closing: Math.max(0, closing) };
}

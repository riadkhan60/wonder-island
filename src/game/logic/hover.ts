/**
 * Milo's hover racer, and every other one in Cogwheel City.
 *
 * A racer has the kart's pedals and wheel, and is a kart to everything that
 * watches one (the camera, the wheel on the screen, the rules for getting in
 * and out), but it has no wheels on the ground. It floats a hand's breadth
 * over whatever is under it, water as well as road. It points where the wheel
 * turns it at once, even standing still, and goes on sliding the way it was
 * going for a moment before it gathers itself; and some of that slide it
 * turns into going forward. A strip on the road that it floats over pushes it
 * along, and it can hop.
 *
 * Its flight bends with the wheel, except over an edge: there a hop carries it
 * over and sets it down on the road beyond, whichever way its nose and the
 * wheel turn. A child who has pressed Hop for the canal is over the canal.
 *
 * Nothing here can hurt or trap anyone. Whatever stands in its way turns it
 * softly aside; it can always turn on the spot and come away again, or back
 * out; it leaves the ground only when it is asked to hop, so it never drives
 * off anything by mistake; and out of any water it floats up the bank by
 * itself.
 */
import { clearOf, comeRound, heldStill, mayStand, thingsNear, wrapYaw, type DriveSurface, type Kart, type KartEvent, type KartInput, type Round } from "./kart";
import type { Room } from "./nosedIn";

/** How a racer handles, in metres and seconds. */
export const HOVER = {
  /** The fastest it goes over the race road, and how much of that it manages over paving or grass, and over water. */
  top: 15.5,
  offShare: 0.71,
  waterShare: 0.45,
  /** How quickly the go pedal speeds it up, how it slows by itself with both pedals let go, how the brake slows it, and how it loses speed it cannot keep. */
  accel: 8.5,
  coast: 3.2,
  brake: 17,
  overspeed: 10,
  /** Backing up: its speed, how quickly it gets there, and how long the brake is held at a standstill first. */
  backTop: 5,
  backAccel: 7,
  backWait: 0.25,
  /** How fast it turns with the wheel hard over, in radians a second: standing still, and flat out. */
  turnSlow: 2.5,
  turnFast: 1.5,
  /** How quickly it answers the wheel, a second. */
  steerEase: 5,
  /** How much of a turn goes into sliding on outwards, how quickly the slide dies away, and how much quicker under the brake. */
  slip: 0.5,
  grip: 1.7,
  brakeGrip: 3,
  /** The share of the slide it loses that it gathers into going forward, with the go pedal held. */
  gather: 1 / 3,
  /** A boost strip: how many times its top speed it pushes the racer to, for how long, and how hard. */
  boost: 1.35,
  boostTime: 1.2,
  boostAccel: 20,
  /** A hop: how fast it lifts off, and how hard it is pulled down again. */
  hop: 7.2,
  gravity: 12,
  /** How much of its turning is left in the air, where the whole of its flight bends with it, as far as an edge below lets it. */
  airTurn: 0.5,
  /** A hop asked for this long before it is down again is made as soon as it is. */
  remember: 0.25,
  /** Asked for no more than this many seconds before an edge it hops off at, a hop waits for the edge, as long as it goes on faster than a creep. In a race it waits however long that takes. */
  waitFor: 1.7,
  creep: 1,
  /** Hopping from this near the edge it is over: it goes at least so fast straight across, whatever its speed was and the way it points. */
  brink: 1.5,
  leap: 10,
  /** How far it reaches from its middle. */
  radius: 1,
  /** The tallest thing it floats up on to, and the room it needs over it to pass under something. A deck nearer above it than that is one it can come down on, so the little bridges between the roofs have to be higher than a hop and this together. */
  climb: 0.7,
  headroom: 2.2,
  /** How quickly it rises over what is under it, and sinks after it. */
  rise: 9,
  sink: 10,
  /** The share of the speed it keeps, straight back, off something it runs into. */
  bounce: 0.2,
  /** A touch gentler than this makes no bump worth telling of, and no splash. */
  bumpQuiet: 0.8,
  splashFrom: 3,
  /** The share of its speed it keeps when it comes down on the water at speed. */
  splashKeep: 0.65,
  /** How high it floats over what is under it, and how high above that the middle of Milo is as he sits in it. */
  float: 0.35,
  seat: 0.6,
} as const;

/** How high the middle of Milo is above what the racer floats over: what he picks up stars with. */
export const HOVER_SEAT = HOVER.float + HOVER.seat;
/** How near his middle has to come to a star from here: the racer's side, half a star and a hand's breadth. What the racer touches is caught. */
export const HOVER_STAR_REACH = HOVER.radius + 1;

/** The wheel and the pedals, and whether Hop is held down. */
export interface HoverInput extends KartInput {
  hop?: boolean;
}

export interface Hover extends Kart {
  /** How fast it slides sideways: to the right of the way it points, or to the left if less than nothing. */
  drift: number;
  /** How much longer a boost strip pushes it. */
  boost: number;
  /** The boost strip it is over, or -1. */
  strip: number;
  /** How much longer a hop that could not be made at once is remembered. */
  wish: number;
  /** Whether a hop it has been asked for waits for the edge ahead. */
  waits: boolean;
  /** The way over an edge, while it is in the air over it. */
  crosses: HoverCrossing | null;
  /** Whether Hop was held down a moment ago: one press is one hop. */
  pressed: boolean;
}

/** A way over an edge: the middle of the edge, which way leads straight over it, and how far to either side of that line a hop is to come down. */
export interface HoverCrossing {
  x: number;
  z: number;
  yaw: number;
  wide: number;
}

/** What a racer floats over, and what stands in its way. */
export interface HoverWorld {
  /** The height of what is under a racer that is at `y`: the ground, the water, or a deck it is over; one far enough above its head is left out. */
  floor(x: number, z: number, y: number): number;
  /** The height of the ground itself, which under water is the bed. */
  ground(x: number, z: number): number;
  /** Ground lower than this lies under water that turns it back. */
  deepWater: number;
  surface(x: number, z: number): DriveSurface;
  obstacles: readonly Round[];
  /** Which boost strip a point is on, or -1. */
  strip(x: number, z: number): number;
  /** How far ahead of a racer pointing this way, no more than 60 degrees off it, is an edge that a hop asked for here is meant for: 0 when it is just beyond it; null where it hops at once. */
  ledge(x: number, z: number, yaw: number): number | null;
  /**
   * In a race a hop is kept for such an edge from as far as `ledge` sees it,
   * however slowly the racer comes: nobody who presses early is to land in
   * front of it. This says where it is kept once it has been asked for: all
   * along the way there, though the racer stops, swings about or runs off the
   * road a little; and whichever way it points as Hop is pressed. Whichever
   * way it points as it comes over the edge, it hops there.
   */
  keeps?(x: number, z: number): boolean;
  /** The way over the edge near a point, asked for only where `ledge` sees one or a press is kept for it: null where something is in the way of it. */
  crossing(x: number, z: number): HoverCrossing | null;
}

export type HoverEvent =
  | Exclude<KartEvent, { type: "takeoff" }>
  /** It has been asked for a hop that it keeps for the edge ahead, and crouches for it. */
  | { type: "crouch"; x: number; z: number }
  /** It hopped; `over` when it was from an edge, and carries it over what is beyond. */
  | { type: "hop"; x: number; z: number; over: boolean }
  /** A boost strip gave it a push. */
  | { type: "boost"; x: number; z: number; strip: number };

const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** The fastest a racer goes over a surface. */
export function topOver(surface: DriveSurface): number {
  return HOVER.top * (surface === "road" ? 1 : surface === "sand" ? HOVER.offShare : HOVER.waterShare);
}

/** How far a hop goes at a speed, over level ground. */
export function hopReach(speed: number): number {
  return (speed * 2 * HOVER.hop) / HOVER.gravity;
}

/** Whether Hop, pressed now, carries a racer over the edge ahead of it, at once or as soon as it is there. */
export function hopsOver(hover: Hover, world: Pick<HoverWorld, "ledge" | "keeps">): boolean {
  if (hover.airborne) return false;
  const ahead = world.ledge(hover.x, hover.z, hover.yaw);
  return ahead !== null && (ahead <= HOVER.brink || isKept(ahead, hover.speed, false, world));
}

/** Whether a hop waits for an edge so far ahead: one just asked for, or one that `waits` already. Right at the edge a racer that all but stands leaps over there and then. */
function isKept(ahead: number, speed: number, waits: boolean, world: Pick<HoverWorld, "keeps">): boolean {
  if (world.keeps) return ahead > HOVER.brink || speed > HOVER.creep;
  return speed > HOVER.creep && (waits || ahead <= speed * HOVER.waitFor);
}

/** A racer at rest at a spot. */
export function restingHover(spot: { x: number; z: number; yaw: number }, world: Pick<HoverWorld, "floor">, y = 0): Hover {
  const floor = world.floor(spot.x, spot.z, y);
  return { x: spot.x, y: floor, z: spot.z, yaw: spot.yaw, speed: 0, steer: 0, lift: 0, airborne: false, leftX: spot.x, leftZ: spot.z, held: 0, touching: false, ...CALM };
}

const CALM = { drift: 0, boost: 0, strip: -1, wish: 0, waits: false, crosses: null, pressed: false } as const;

/** A racer that has only been told of as a kart: it neither slides nor is being pushed along. */
export function asHover(kart: Kart): Hover {
  return { ...CALM, ...kart };
}

/** How fast it turns with the wheel hard over at a speed. */
function turnRate(speed: number): number {
  return HOVER.turnSlow + (HOVER.turnFast - HOVER.turnSlow) * Math.min(1, Math.abs(speed) / HOVER.top);
}

/** What the pedals and a boost strip do to its speed. */
function pedalled(hover: Hover, throttle: number, brake: number, top: number, boosted: boolean, dt: number): { speed: number; held: number } {
  const { speed, held } = hover;
  if (brake > 0) {
    if (speed > 0) return { speed: Math.max(0, speed - HOVER.brake * brake * dt), held: 0 };
    if (speed === 0 && held < HOVER.backWait) return { speed: 0, held: held + dt };
    return { speed: Math.max(-HOVER.backTop, speed - HOVER.backAccel * dt), held };
  }
  if (speed < 0) return { speed: Math.min(0, speed + (throttle > 0 ? HOVER.brake : HOVER.coast) * dt), held: 0 };
  // A strip pushes it whether or not the pedal is down.
  const target = boosted ? top * HOVER.boost : top * throttle;
  if (speed < target) return { speed: Math.min(target, speed + (boosted ? HOVER.boostAccel : HOVER.accel) * dt), held: 0 };
  return { speed: Math.max(target, speed - (speed > top ? HOVER.overspeed : HOVER.coast) * dt), held: 0 };
}

/** Whether the next `dt` seconds take it over the edge, forwards or sliding; or it is just beyond it already. */
function goesOver(way: HoverCrossing, { x, z }: Pick<Hover, "x" | "z">, yaw: number, speed: number, drift: number, dt: number): boolean {
  const left = (way.x - x) * Math.sin(way.yaw) + (way.z - z) * Math.cos(way.yaw);
  return left <= (speed * Math.cos(yaw - way.yaw) + drift * Math.sin(yaw - way.yaw)) * dt;
}

/** How fast it goes and slides in the air over an edge. The wheel bends its flight only as far as its own speed still takes it over, and not beyond the side of the road on the other side; one that is too slow is over all the same, as straight as can be. */
function carriedOver(way: HoverCrossing, { x, z }: Pick<Hover, "x" | "z">, yaw: number, speed: number, drift: number, lift: number): Pick<Hover, "speed" | "drift"> {
  const cos = Math.cos(yaw - way.yaw);
  const sin = Math.sin(yaw - way.yaw);
  const on = Math.max(HOVER.leap, speed * cos + drift * sin);
  const spare = Math.sqrt(Math.max(0, speed * speed + drift * drift - on * on));
  // How far to the right of the middle of the way it is, and how long it has until it is down.
  const side = (way.x - x) * Math.cos(way.yaw) - (way.z - z) * Math.sin(way.yaw);
  const left = Math.max(0.1, (lift + HOVER.hop) / HOVER.gravity);
  const across = clamp(clamp(drift * cos - speed * sin, -spare, spare), (-way.wide - side) / left, (way.wide - side) / left);
  return { speed: on * cos - across * sin, drift: on * sin + across * cos };
}

function moved(hover: Hover, input: HoverInput, dt: number, world: HoverWorld, events: HoverEvent[]): Hover {
  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const steer = hover.steer + clamp(clamp(input.steer, -1, 1) - hover.steer, -HOVER.steerEase * dt, HOVER.steerEase * dt);
  let { airborne, lift, leftX, leftZ, drift } = hover;

  // The strip under it, if it is down there to feel it.
  const strip = airborne ? -1 : world.strip(hover.x, hover.z);
  let boost = Math.max(0, hover.boost - dt);
  if (strip >= 0 && strip !== hover.strip) {
    boost = HOVER.boostTime;
    events.push({ type: "boost", x: hover.x, z: hover.z, strip });
  }

  const surface = world.surface(hover.x, hover.z);
  const top = topOver(surface);
  const pedals = airborne ? { speed: hover.speed, held: 0 } : pedalled(hover, throttle, brake, top, boost > 0, dt);
  let { speed } = pedals;

  // The wheel turns its nose; the rest of it goes on sliding the way it went, until that dies away.
  const turning = steer * turnRate(hover.speed) * (airborne ? HOVER.airTurn : 1);
  const yaw = wrapYaw(hover.yaw - turning * dt);
  if (!airborne) {
    drift -= turning * speed * HOVER.slip * dt;
    const lost = drift * (1 - Math.exp(-(HOVER.grip + HOVER.brakeGrip * brake) * dt));
    drift = Math.abs(drift - lost) < 0.01 ? 0 : drift - lost;
    if (throttle > 0 && speed > 0 && speed < top) speed = Math.min(top, speed + Math.abs(lost) * HOVER.gather);
  }

  // A press is remembered for a moment, or kept for the edge ahead for as long as that is ahead. Where presses are kept,
  // a button that has been held down since before the edge could be seen is as good as pressed once it can be.
  let { waits, crosses } = hover;
  const held = input.hop && hover.pressed && !airborne && !waits && world.keeps !== undefined && world.ledge(hover.x, hover.z, yaw) !== null;
  let wish = input.hop && (!hover.pressed || held) ? HOVER.remember : Math.max(0, hover.wish - dt);
  if (!airborne && (wish > 0 || waits)) {
    const asked = wish > 0;
    const ahead = world.ledge(hover.x, hover.z, yaw);
    const still = world.keeps?.(hover.x, hover.z) ?? false;
    const way = ahead !== null || still ? world.crossing(hover.x, hover.z) : null;
    const there = way !== null && goesOver(way, hover, yaw, speed, drift, dt);
    if (!there && ahead !== null && isKept(ahead, speed, waits, world)) {
      waits = true;
      if (asked) events.push({ type: "crouch", x: hover.x, z: hover.z });
    } else if (asked || there || (still && ahead !== null)) {
      crosses = there || (ahead !== null && ahead <= HOVER.brink) ? way : null;
      waits = still && crosses === null;
      airborne = true;
      lift = HOVER.hop;
      leftX = hover.x;
      leftZ = hover.z;
      events.push({ type: "hop", x: hover.x, z: hover.z, over: crosses !== null });
    } else waits = still;
    wish = 0;
  }
  if (airborne && crosses) ({ speed, drift } = carriedOver(crosses, hover, yaw, speed, drift, lift));

  const headX = Math.sin(yaw);
  const headZ = Math.cos(yaw);
  // The right of the way it points is (-cos, sin).
  let velX = headX * speed - headZ * drift;
  let velZ = headZ * speed + headX * drift;
  let x = hover.x + velX * dt;
  let z = hover.z + velZ * dt;

  let closing = 0;
  let touched = false;
  /** Takes away the speed it has towards something, and a little more the first time it touches it. */
  const turnedBack = (outX: number, outZ: number) => {
    touched = true;
    const into = velX * outX + velZ * outZ;
    if (into <= 0) return;
    closing = Math.max(closing, into);
    const lost = into * (1 + (hover.touching ? 0 : HOVER.bounce));
    velX -= outX * lost;
    velZ -= outZ * lost;
  };
  const things = world.obstacles;
  const near = thingsNear(things, x, z);
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k < (near ?? things).length; k++) {
      const thing = near ? things[near[k]] : things[k];
      const dx = thing.x - x;
      const dz = thing.z - z;
      const apart = Math.hypot(dx, dz);
      const room = thing.reach + HOVER.radius;
      if (apart >= room) continue;
      // Right on top of it: out the way it came.
      const outX = apart > 1e-6 ? dx / apart : headX;
      const outZ = apart > 1e-6 ? dz / apart : headZ;
      x -= outX * (room - apart);
      z -= outZ * (room - apart);
      turnedBack(outX, outZ);
    }
  }

  // Deep water, and the side of something too tall for it, end the way on; it slides along them if it can.
  const deep = (px: number, pz: number) => world.ground(px, pz) < world.deepWater;
  const shut = (px: number, pz: number) => deep(px, pz) || world.floor(px, pz, hover.y) - hover.y > HOVER.climb;
  let wet = false;
  if (shut(x, z)) {
    wet = deep(x, z);
    if (!shut(x, hover.z)) {
      z = hover.z;
      turnedBack(0, Math.sign(velZ));
    } else if (!shut(hover.x, z)) {
      x = hover.x;
      turnedBack(Math.sign(velX), 0);
    } else {
      x = hover.x;
      z = hover.z;
      const pace = Math.hypot(velX, velZ) || 1;
      turnedBack(velX / pace, velZ / pace);
    }
  }
  if (touched) {
    speed = velX * headX + velZ * headZ;
    drift = -velX * headZ + velZ * headX;
    if (!hover.touching && closing >= HOVER.bumpQuiet) events.push(wet ? { type: "splash", x, z } : { type: "bump", x, z, speed: closing });
  }

  const floor = world.floor(x, z, hover.y);
  let y: number;
  if (airborne) {
    y = hover.y + lift * dt - (HOVER.gravity * dt * dt) / 2;
    lift -= HOVER.gravity * dt;
    if (y <= floor) {
      airborne = false;
      events.push({ type: "land", x, z, distance: Math.hypot(x - leftX, z - leftZ) });
      y = Math.min(floor, Math.max(y, hover.y + HOVER.rise * dt));
      lift = 0;
    }
  } else {
    // It keeps to what is under it, up and down: nothing but a hop takes it off the ground.
    y = clamp(floor, hover.y - HOVER.sink * dt, hover.y + HOVER.rise * dt);
    lift = (y - hover.y) / dt + 0;
  }

  // Coming on to water at speed, down a bank or out of the air, it splashes and loses a part of it.
  const over = world.surface(x, z);
  if (!airborne && over === "water" && (hover.airborne || surface !== "water") && speed >= HOVER.splashFrom) {
    events.push({ type: "splash", x, z });
    speed *= HOVER.splashKeep;
    drift *= HOVER.splashKeep;
  }

  return { x, y, z, yaw, speed: speed + 0, steer, lift, airborne, leftX, leftZ, held: pedals.held, touching: touched, drift: drift + 0, boost, strip, wish, waits, crosses: airborne ? crosses : null, pressed: input.hop === true };
}

/** The places near a racer: where nothing stands, and the water does not turn it back. */
function hoverRoom(hover: Hover, world: HoverWorld): Room {
  return { y: hover.y, climb: HOVER.climb, at: (x, z) => (world.ground(x, z) < world.deepWater || !clearOf(world.obstacles, x, z, HOVER.radius) ? NaN : world.floor(x, z, hover.y)) };
}

/**
 * Where a racer is `dt` seconds on, with the pedals, the wheel and Hop held
 * as they are, and what happened on the way. Like a kart, it takes a long
 * moment in short steps, and lets a long pause go by. With `round`, one that a
 * child holds nose-in against something comes round by itself (`nosedIn.ts`).
 */
export function stepHover(kart: Kart, input: HoverInput, dt: number, world: HoverWorld, round = false): { hover: Hover; events: HoverEvent[] } {
  const events: HoverEvent[] = [];
  let left = Math.min(dt, MAX_GAP);
  let now = asHover(kart);
  let met = false;
  while (left > 1e-9) {
    const step = Math.min(left, MAX_STEP);
    now = moved(now, input, step, world, events);
    met ||= now.touching;
    left -= step;
  }
  return { hover: round && mayStand(kart, met) ? comeRound(kart, now, met, input, Math.min(dt, MAX_GAP), hoverRoom(now, world)) : heldStill(now), events };
}

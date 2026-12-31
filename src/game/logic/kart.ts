/**
 * Milo's kart, and every other kart in Turbo Canyon.
 *
 * A kart has a go pedal, a brake that backs it up once it has stopped, and a
 * steering wheel. It is quick on the road, slower on sand and slower still
 * in shallow water; it turns tighter the slower it goes, so braking for a
 * bend really helps; and off the lip of a ramp it flies.
 *
 * Nothing here can hurt or trap anyone. A kart bumps softly off whatever is
 * in its way and can always back out or slide round; the deep sea turns it
 * back with a splash; and it never rolls away down a hill by itself.
 *
 * These are rules only: where a kart is after a moment, given the pedals and
 * the wheel. They know nothing of the canyon, of drawing or of sound.
 */
import { nosedFor, noseTurn, type Room, type Standing } from "./nosedIn";

/** What is under a kart's wheels. */
export type DriveSurface = "road" | "sand" | "water";

/** Something round that a kart bumps off: its middle, and how far it reaches. */
export interface Round {
  x: number;
  z: number;
  reach: number;
}

/** Where the sea begins, and how low the ground under it may be and still be driven on. */
export interface Shore {
  deepest: number;
  atSea(x: number, z: number): boolean;
}

/** The sea round an island whose coast is so far out, by the way one looks. */
export function shoreOf(coastRadius: (angle: number) => number, deepest: number): Shore {
  return { deepest, atSea: (x, z) => Math.hypot(x, z) > 0.9 * coastRadius(Math.atan2(z, x)) };
}

/**
 * Whether the water at a point is too deep to go into from a place where the
 * ground is at `here`. Whoever has come down a stream to the sea, or down out
 * of the air into the deep, stands deeper than anybody is let in, and may
 * always go where it is less deep.
 */
export function tooDeep(world: Pick<KartWorld, "ground" | "deepWater" | "shore">, x: number, z: number, here = Infinity): boolean {
  const bed = world.ground(x, z);
  const { shore } = world;
  return bed < Math.min(world.deepWater, here) || (shore !== undefined && bed < Math.min(shore.deepest, here) && shore.atSea(x, z));
}

/** The ground a kart drives on, and what stands on it. */
export interface KartWorld {
  /** The height of whatever the wheels stand on at a point: the ground, or a ramp. */
  support(x: number, z: number): number;
  /** The height of the ground itself, which under water is the bed of the pool or the sea. */
  ground(x: number, z: number): number;
  surface(x: number, z: number): DriveSurface;
  /** Ground lower than this is under water too deep to drive into. */
  deepWater: number;
  /** At the sea it is too deep sooner than in a stream or a ford, which are there to be driven through. */
  shore?: Shore;
  obstacles: readonly Round[];
}

/** The pedals and the wheel: steering from -1 (left) to 1 (right), each pedal from 0 to 1. */
export interface KartInput {
  steer: number;
  throttle: number;
  brake: number;
}

/** Hands and feet off everything. */
export const IDLE: KartInput = { steer: 0, throttle: 0, brake: 0 };

/** How a kart drives, in metres and seconds. */
export const KART = {
  /** The fastest it goes on the road, and how much of that it manages on sand and in shallow water. */
  top: 17,
  sandShare: 0.65,
  waterShare: 0.35,
  /** How quickly the go pedal speeds it up, and how quickly it slows by itself with both pedals let go. */
  accel: 9,
  coast: 3.5,
  /** How firmly the brake slows it, and how quickly it loses speed it cannot keep (on sand, straight off the road). */
  brake: 22,
  overspeed: 12,
  /** Backing up: its speed, how quickly it gets there, and how long the brake is held at a standstill first. */
  reverseTop: 5,
  reverseAccel: 7,
  reverseWait: 0.25,
  /** How fast it turns with the wheel hard over, in radians a second: at a crawl, and flat out. */
  turnSlow: 2.6,
  turnFast: 1.3,
  /** Below this speed it turns in proportion to its speed, so its tightest circle has a radius of about two metres. */
  turnFullAt: 5.5,
  /** How quickly the wheels follow the stick, a second: a sixth of a second from straight to hard over. */
  steerEase: 6,
  /** How far its bumpers reach from its middle. */
  radius: 0.9,
  /** The tallest step its wheels roll up. */
  climb: 0.35,
  /** How much a hill slows it on the way up, for every metre it rises in a metre. */
  slopePull: 8,
  /** How hard it is pulled down in the air: less than Milo is, so its flights are long and slow enough to watch. */
  gravity: 7.5,
  /** The ground has to fall away this far under it before it leaves the ground. */
  hop: 0.12,
  /** How quickly the ground can set it rising, in metres a second every second: a ramp has long done so before its lip, and the one short step up a kerb throws nobody into the air. */
  spring: 150,
  /** The share of its speed it keeps when it bumps into something head on. */
  bumpKeep: 0.3,
  /** How quickly pushing against something takes its speed away, and the crawl it keeps so that it can steer round, or get up a steep bank. */
  scrub: 30,
  crawl: 1.5,
  /** A touch gentler than this makes no bump worth telling of. */
  bumpQuiet: 0.8,
  /** Once deep water has been heard, it is quiet for this long after the last touch of it: one long push is one splash. */
  splashPause: 2,
  /** How low the ground at the sea may be and still be driven on: a hand deep, so that its wheels get wet and nothing more. */
  wade: -0.25,
  /** How high the middle of Milo's body is above the wheels when he sits in it. */
  seat: 0.6,
} as const;

export interface Kart {
  x: number;
  /** The height of its wheels: on the ground, on a ramp or in the air. */
  y: number;
  z: number;
  /** The way it points: 0 is south (+z), a quarter turn is east (+x). */
  yaw: number;
  /** Along the way it points; less than nothing when it backs up. */
  speed: number;
  /** How far over the wheels are, from -1 (left) to 1 (right): they follow the stick smoothly. */
  steer: number;
  /** How fast it is rising: with the ground while it drives, by itself in the air. */
  lift: number;
  airborne: boolean;
  /** Where it left the ground, while it is in the air. */
  leftX: number;
  leftZ: number;
  /** How long the brake has been held at a standstill. */
  held: number;
  /** Whether it is pressed against something, so one long push is one bump. */
  touching: boolean;
  /** How much longer deep water is quiet for it (`KART.splashPause`); not there while the next touch would be heard. */
  soaked?: number;
  /** How long it has stood nose-in with only Go held (`nosedIn.ts`); not there while it does not. */
  nosed?: Standing;
}

export type KartEvent =
  /** It ran into something; `speed` is how fast it was closing on it. */
  | { type: "bump"; x: number; z: number; speed: number }
  /** It was turned back by deep water. */
  | { type: "splash"; x: number; z: number }
  | { type: "takeoff"; x: number; z: number }
  /** It came down again, `distance` from where it took off. */
  | { type: "land"; x: number; z: number; distance: number };

/** The longest step taken in one go, and the longest pause made up for: anything longer is let go by. */
const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

/** A contact gentler than this is no contact. */
const GRAZE = 0.02;

/**
 * A short list of things to bump into is looked through whole every moment.
 * A longer one is sorted once into squares of the ground this wide, so that a
 * kart looks only at the things that reach near the square it is in: those
 * within the pad of it, how far a kart may be pushed about in one moment. A
 * kart pushed further than that looks through the whole list after all, so it
 * comes out exactly where it would have.
 */
const FEW_THINGS = 32;
const SQUARE = 8;
const PAD = 2;
/** A little more than the pad, so that no rounding of a distance ever leaves a thing out. */
const PAD_SLACK = 0.25;
/** Things further out than this from the middle of the world are not sorted into squares. */
const FAR_OUT = 100_000;

/** For each long list of things, the things each square of the ground looks at, by their place in the list; null for a list that cannot be sorted. */
const SQUARES = new WeakMap<readonly Round[], Map<number, number[]> | null>();

function squareKey(ix: number, iz: number): number {
  return ix * 65536 + iz;
}

function squaresOf(things: readonly Round[]): Map<number, number[]> | null {
  const known = SQUARES.get(things);
  if (known !== undefined) return known;
  let squares: Map<number, number[]> | null = new Map();
  for (let index = 0; index < things.length; index++) {
    const { x, z, reach } = things[index];
    const far = reach + KART.radius + PAD + PAD_SLACK;
    if (!(Math.abs(x) + far < FAR_OUT && Math.abs(z) + far < FAR_OUT)) {
      squares = null;
      break;
    }
    for (let ix = Math.floor((x - far) / SQUARE); ix <= Math.floor((x + far) / SQUARE); ix++) {
      for (let iz = Math.floor((z - far) / SQUARE); iz <= Math.floor((z + far) / SQUARE); iz++) {
        const key = squareKey(ix, iz);
        const list = squares.get(key);
        if (list) list.push(index);
        else squares.set(key, [index]);
      }
    }
  }
  SQUARES.set(things, squares);
  return squares;
}

/** The things near a spot, by their place in the list and in its order; null when every one of them has to be looked at. */
export function thingsNear(things: readonly Round[], x: number, z: number): readonly number[] | null {
  if (things.length <= FEW_THINGS || !(Math.abs(x) < FAR_OUT && Math.abs(z) < FAR_OUT)) return null;
  const squares = squaresOf(things);
  if (!squares) return null;
  return squares.get(squareKey(Math.floor(x / SQUARE), Math.floor(z / SQUARE))) ?? [];
}

/**
 * The middle of a kart at `x`, `z` pushed out of everything round it reaches
 * into, looking twice over, and how squarely it ran into them: 1 head on, 0
 * not at all. With `only`, just those things are looked at, and the answer is
 * null if the kart is pushed further than the pad on the way.
 */
function pushedOut(
  things: readonly Round[],
  only: readonly number[] | null,
  fromX: number,
  fromZ: number,
  headX: number,
  headZ: number,
  way: number,
): { x: number; z: number; squarely: number } | null {
  let x = fromX;
  let z = fromZ;
  let squarely = 0;
  const count = only ? only.length : things.length;
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k < count; k++) {
      const thing = things[only ? only[k] : k];
      const room = thing.reach + KART.radius;
      let outX = x - thing.x;
      let outZ = z - thing.z;
      const apart = Math.hypot(outX, outZ);
      if (apart >= room) continue;
      if (apart < 1e-6) {
        // Right on top of it: out the way the kart came.
        outX = -headX;
        outZ = -headZ;
      } else {
        outX /= apart;
        outZ /= apart;
      }
      x = thing.x + outX * room;
      z = thing.z + outZ * room;
      if (only && Math.hypot(x - fromX, z - fromZ) > PAD) return null;
      squarely = Math.max(squarely, -(headX * outX + headZ * outZ) * way);
    }
  }
  return { x, z, squarely };
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** A heading between minus a half turn and a half turn. */
export function wrapYaw(yaw: number): number {
  if (yaw > Math.PI) return yaw - 2 * Math.PI;
  if (yaw < -Math.PI) return yaw + 2 * Math.PI;
  return yaw;
}

/** A kart standing still on the ground at a spot, pointing the way the spot says. */
export function parkedKart(spot: { x: number; z: number; yaw: number }, world: Pick<KartWorld, "support">): Kart {
  return {
    x: spot.x,
    y: world.support(spot.x, spot.z),
    z: spot.z,
    yaw: spot.yaw,
    speed: 0,
    steer: 0,
    lift: 0,
    airborne: false,
    leftX: spot.x,
    leftZ: spot.z,
    held: 0,
    touching: false,
  };
}

/** Where the middle of Milo's body is as he sits in a kart: what he picks stars and gems up with. */
export function riderCentre(kart: Pick<Kart, "x" | "y" | "z">): { x: number; y: number; z: number } {
  return { x: kart.x, y: kart.y + KART.seat, z: kart.z };
}

/** The fastest a kart goes on a surface. */
export function topSpeedOn(surface: DriveSurface): number {
  return KART.top * (surface === "road" ? 1 : surface === "sand" ? KART.sandShare : KART.waterShare);
}

/** How fast a kart turns at a speed with the wheel hard over, in radians a second. */
export function turnRate(speed: number): number {
  const pace = Math.abs(speed);
  const full = KART.turnSlow + (KART.turnFast - KART.turnSlow) * Math.min(1, pace / KART.top);
  return full * Math.min(1, pace / KART.turnFullAt);
}

/**
 * How far a kart flies that leaves a ramp at a speed, measured along the
 * ground: `rise` is how steeply the ramp climbs at its lip (metres up for a
 * metre along), and `drop` how far below the lip the ground it lands on is.
 */
export function flightDistance(speed: number, rise: number, drop: number): number {
  return speed * flightTime(speed, rise, drop);
}

/** How long that flight lasts. */
export function flightTime(speed: number, rise: number, drop: number): number {
  const lift = speed * rise;
  return (lift + Math.sqrt(lift * lift + 2 * KART.gravity * Math.max(0, drop))) / KART.gravity;
}

/**
 * Whether a kart has a foot down and is pushing on, the way it is going: the
 * go pedal alone while it goes forwards, the brake while it backs.
 */
export function pressingOn(speed: number, input: Pick<KartInput, "throttle" | "brake">): boolean {
  return (speed > 0 && input.throttle > 0 && input.brake <= 0) || (speed < 0 && input.brake > 0);
}

/**
 * The pedals that bring a kart to a stop, whichever way it is going, for a
 * game that has taken the kart out of the child's hands for a moment: the
 * brake while it goes forwards, the go pedal while it backs, and nothing
 * once it stands.
 */
export function halting(kart: Pick<Kart, "speed">): KartInput {
  return { steer: 0, throttle: kart.speed < 0 ? 1 : 0, brake: kart.speed > 0 ? 1 : 0 };
}

/** What the pedals do to the speed of a kart on the ground. */
function pedalled(kart: Kart, throttle: number, brake: number, cap: number, dt: number): { speed: number; held: number } {
  let { speed, held } = kart;
  if (brake > 0) {
    if (speed > 0) {
      // The brake wins over the go pedal, so squeezing everything is always safe.
      return { speed: Math.max(0, speed - KART.brake * brake * dt), held: 0 };
    }
    if (speed === 0 && held < KART.reverseWait) return { speed: 0, held: held + dt };
    return { speed: Math.max(-Math.min(KART.reverseTop, cap), speed - KART.reverseAccel * dt), held };
  }
  held = 0;
  if (speed < 0) {
    // Backing up: the go pedal stops it first, and letting go lets it roll to a stop.
    const slowing = throttle > 0 ? KART.brake : KART.coast;
    return { speed: Math.min(0, speed + slowing * dt), held };
  }
  const target = cap * throttle;
  if (speed < target) speed = Math.min(target, speed + KART.accel * dt);
  else if (speed > target) speed = Math.max(target, speed - (speed > cap ? KART.overspeed : KART.coast) * dt);
  return { speed, held };
}

/** How much longer deep water is quiet: that begins again with every touch of it. Undefined once the next is to be heard. */
export function dried({ soaked }: Pick<Kart, "soaked">, wet: boolean, dt: number): number | undefined {
  if (soaked === undefined) return undefined;
  if (wet) return KART.splashPause;
  return soaked > dt ? soaked - dt : undefined;
}

/** One short moment of a kart on the ground. */
function driven(kart: Kart, input: KartInput, dt: number, world: KartWorld, events: KartEvent[]): Kart {
  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const steer = kart.steer + clamp(clamp(input.steer, -1, 1) - kart.steer, -KART.steerEase * dt, KART.steerEase * dt);

  const cap = topSpeedOn(world.surface(kart.x, kart.z));
  const pedals = pedalled(kart, throttle, brake, cap, dt);
  const held = pedals.held;
  let speed = pedals.speed;

  // A hill slows the way up it, but never below the crawl a pedal held down keeps: the
  // steepest bank can be backed out of. Nothing ever rolls a kart back down.
  if (speed !== 0) {
    const way = Math.sign(speed);
    const hx = Math.sin(kart.yaw) * way;
    const hz = Math.cos(kart.yaw) * way;
    const probe = 0.6;
    const grade = clamp((world.support(kart.x + hx * probe, kart.z + hz * probe) - world.support(kart.x - hx * probe, kart.z - hz * probe)) / (2 * probe), 0, 1);
    const least = pressingOn(speed, input) ? Math.min(Math.abs(speed), KART.crawl) : 0;
    if (grade > 0) speed = way * Math.max(least, Math.abs(speed) - KART.slopePull * grade * dt);
  }

  const way = Math.sign(speed);
  const yaw = wrapYaw(kart.yaw - steer * turnRate(speed) * way * dt);
  const headX = Math.sin(yaw);
  const headZ = Math.cos(yaw);
  const movedX = kart.x + headX * speed * dt;
  const movedZ = kart.z + headZ * speed * dt;

  // Out of whatever is in its way, and how squarely it ran into it: 1 head on, 0 not at all.
  const things = world.obstacles;
  const near = thingsNear(things, movedX, movedZ);
  const clear = (near && pushedOut(things, near, movedX, movedZ, headX, headZ, way)) || pushedOut(things, null, movedX, movedZ, headX, headZ, way)!;
  let { x, z, squarely } = clear;
  let wet = false;

  // Deep water, and a step too tall for the wheels, stop it; it slides along them if it can.
  const bed = world.ground(kart.x, kart.z);
  const shut = (px: number, pz: number) => tooDeep(world, px, pz, bed) || world.support(px, pz) - kart.y > KART.climb;
  if (shut(x, z)) {
    wet = tooDeep(world, x, z, bed);
    if (!shut(x, kart.z)) {
      squarely = Math.max(squarely, Math.abs(headZ));
      z = kart.z;
    } else if (!shut(kart.x, z)) {
      squarely = Math.max(squarely, Math.abs(headX));
      x = kart.x;
    } else {
      squarely = Math.max(squarely, 1);
      x = kart.x;
      z = kart.z;
    }
  }

  let touching = false;
  let soaked = dried(kart, wet, dt);
  if (squarely > GRAZE) {
    touching = true;
    let pace = Math.abs(speed);
    if (!kart.touching) {
      const closing = pace * squarely;
      if (wet) {
        if (closing >= KART.bumpQuiet && !soaked) {
          events.push({ type: "splash", x, z });
          soaked = KART.splashPause;
        }
      } else if (closing >= KART.bumpQuiet) events.push({ type: "bump", x, z, speed: closing });
      pace *= 1 - (1 - KART.bumpKeep) * squarely * squarely;
    }
    // Pushing on takes its speed away, down to a crawl that lets it steer round whatever is there.
    const least = pressingOn(speed, input) ? Math.min(pace, KART.crawl) : 0;
    pace = Math.max(least, pace - KART.scrub * squarely * dt);
    speed = way * pace + 0;
  }

  const support = world.support(x, z);
  const free = kart.y + kart.lift * dt - (KART.gravity * dt * dt) / 2;
  if (free - support > KART.hop) {
    events.push({ type: "takeoff", x: kart.x, z: kart.z });
    return { ...kart, x, y: free, z, yaw, speed, steer, lift: kart.lift - KART.gravity * dt, airborne: true, leftX: kart.x, leftZ: kart.z, held, touching: false, soaked };
  }
  const lift = Math.min((support - kart.y) / dt, Math.max(0, kart.lift) + KART.spring * dt) + 0;
  return { ...kart, x, y: support, z, yaw, speed, steer, lift, held, touching, soaked };
}

/** One short moment of a kart in the air: it keeps its speed and its heading, and comes down when it meets the ground. */
function flown(kart: Kart, dt: number, world: KartWorld, events: KartEvent[]): Kart {
  const stepX = Math.sin(kart.yaw) * kart.speed * dt;
  const stepZ = Math.cos(kart.yaw) * kart.speed * dt;
  const y = kart.y + kart.lift * dt - (KART.gravity * dt * dt) / 2;
  const support = world.support(kart.x + stepX, kart.z + stepZ);
  if (y > support) return { ...kart, x: kart.x + stepX, y, z: kart.z + stepZ, lift: kart.lift - KART.gravity * dt };
  // It touches down part of the way through this moment.
  const before = Math.max(0, kart.y - support);
  const share = before + (support - y) > 0 ? before / (before + (support - y)) : 0;
  const x = kart.x + stepX * share;
  const z = kart.z + stepZ * share;
  events.push({ type: "land", x, z, distance: Math.hypot(x - kart.leftX, z - kart.leftZ) });
  return { ...kart, x, y: world.support(x, z), z, lift: 0, airborne: false };
}

/** The places near a kart: where nothing stands and the water is not deep. */
function kartRoom(kart: Kart, world: KartWorld): Room {
  const bed = world.ground(kart.x, kart.z);
  return { y: kart.y, climb: KART.climb, at: (x, z) => (tooDeep(world, x, z, bed) || !clearOf(world.obstacles, x, z, KART.radius) ? NaN : world.support(x, z)) };
}

/** Whether a round vehicle that reaches so far stands clear of everything at a place. */
export function clearOf(things: readonly Round[], x: number, z: number, radius: number): boolean {
  const near = thingsNear(things, x, z);
  for (let k = 0; k < (near ?? things).length; k++) {
    const thing = near ? things[near[k]] : things[k];
    if (Math.hypot(thing.x - x, thing.z - z) < thing.reach + radius) return false;
  }
  return true;
}

/**
 * A vehicle after a moment in which it came from `before`, its nose turned a
 * little further round if a child who only holds Go has it standing against
 * something. `met` says whether it touched anything in any of the moment's
 * short steps: water turns it back, and one of them later it stands free.
 * `room` tells of the places near it.
 */
export function comeRound<K extends Kart>(before: Kart, after: K, met: boolean, input: KartInput, dt: number, room: Room): K {
  const nosed = after.airborne ? undefined : nosedFor(before, after, met, input, dt);
  if (!nosed) return heldStill(after);
  const { turn, stood } = noseTurn(after, nosed, input.steer, dt, room);
  return { ...after, nosed: stood, yaw: wrapYaw(after.yaw + turn) };
}

/** Whether a vehicle came up against something just now, or stood there already: only then is there anything to look at. */
export function mayStand(before: Kart, met: boolean): boolean {
  return met || before.nosed !== undefined;
}

/** A vehicle that is where a game wants it: its nose is left where it is. */
export function heldStill<K extends Kart>(after: K): K {
  return after.nosed === undefined ? after : { ...after, nosed: undefined };
}

/**
 * Where a kart is `dt` seconds on, with the pedals and the wheel held as they
 * are, and what happened on the way. A long moment is taken in short steps; a
 * pause longer than a tenth of a second (the game was in the background) is
 * let go by rather than made up for. With `round`, a kart that a child holds
 * nose-in against something comes round by itself (`nosedIn.ts`).
 */
export function stepKart(kart: Kart, input: KartInput, dt: number, world: KartWorld, round = false): { kart: Kart; events: KartEvent[] } {
  const events: KartEvent[] = [];
  let left = Math.min(dt, MAX_GAP);
  let now = kart;
  let met = false;
  while (left > 1e-9) {
    const step = Math.min(left, MAX_STEP);
    now = now.airborne ? flown(now, step, world, events) : driven(now, input, step, world, events);
    met ||= now.touching;
    left -= step;
  }
  return { kart: round && mayStand(kart, met) ? comeRound(kart, now, met, input, Math.min(dt, MAX_GAP), kartRoom(now, world)) : heldStill(now), events };
}

/** What became of two karts that touched. */
export interface Meeting {
  a: Kart;
  b: Kart;
  /** How fast they were closing on each other: nothing, if they were already drawing apart. */
  closing: number;
  /** Where they touched. */
  x: number;
  z: number;
}

/** A kart slowed by `loss` along the way it is going: to a standstill at most, never thrown the other way. */
function slowed(kart: Kart, x: number, z: number, loss: number): Kart {
  const pace = Math.max(0, Math.abs(kart.speed) - loss);
  return { ...kart, x, z, speed: Math.sign(kart.speed) * pace + 0 };
}

/**
 * Two karts whose bumpers overlap, put right: where each is and how fast it
 * goes after the touch, or null if they do not touch at all. `fresh` says they
 * were apart a moment ago, so this is the bump itself; `pressing` says which
 * of them has a foot down and is pushing on.
 *
 * Each kart answers only for its own share of the closing: it is put back as
 * far as it came on, and loses the speed it was closing with, just as it would
 * against something that stood still. So a kart that is standing, or driving
 * away, is never moved or slowed by one that runs into it, and nobody is ever
 * shoved anywhere. One that presses on keeps a crawl, to steer round with.
 */
export function meetKarts(a: Kart, b: Kart, dt: number, fresh: boolean, pressing: readonly [boolean, boolean] = [false, false]): Meeting | null {
  if (a.airborne || b.airborne) return null;
  const room = KART.radius * 2;
  let outX = b.x - a.x;
  let outZ = b.z - a.z;
  const apart = Math.hypot(outX, outZ);
  if (apart >= room) return null;
  if (apart < 1e-6) {
    // One right on top of the other: apart along the way the first points.
    outX = Math.sin(a.yaw);
    outZ = Math.cos(a.yaw);
  } else {
    outX /= apart;
    outZ /= apart;
  }
  // How squarely each points at the other, and so how fast it is coming at it.
  const squareA = Math.sin(a.yaw) * outX + Math.cos(a.yaw) * outZ;
  const squareB = -(Math.sin(b.yaw) * outX + Math.cos(b.yaw) * outZ);
  const comingA = a.speed * squareA;
  const comingB = b.speed * squareB;
  const closing = comingA + comingB;
  const x = (a.x + b.x) / 2;
  const z = (a.z + b.z) / 2;
  if (closing <= 0) return { a, b, closing: 0, x, z };

  const ownA = Math.max(0, comingA);
  const ownB = Math.max(0, comingB);
  const overlap = room - apart;
  const settle = (kart: Kart, own: number, square: number, away: number, pushing: boolean): Kart => {
    const share = own / (ownA + ownB);
    if (share === 0) return kart;
    const squarely = Math.abs(square);
    // Its part of the closing: what it would lose against something that stood still.
    let mine = share * closing;
    let loss = 0;
    if (fresh) {
      loss = (1 - KART.bumpKeep) * mine * squarely;
      mine -= loss * squarely;
    }
    const least = pushing ? KART.crawl : 0;
    if (mine > least) loss += Math.min(KART.scrub * squarely * dt, (mine - least) / squarely);
    return slowed(kart, kart.x + away * outX * overlap * share, kart.z + away * outZ * overlap * share, loss);
  };
  const nextA = settle(a, ownA, squareA, -1, pressing[0]);
  const nextB = settle(b, ownB, squareB, 1, pressing[1]);
  return { a: nextA, b: nextB, closing, x: (nextA.x + nextB.x) / 2, z: (nextA.z + nextB.z) / 2 };
}

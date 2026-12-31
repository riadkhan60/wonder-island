/**
 * A driver for a kart that nobody is driving by hand: the other racers in
 * the Canyon Cup, and the helping hand a child can ask for.
 *
 * It looks a little way up the road and steers for a spot there, in the lane
 * it has been asked to keep. It lifts off in good time for a bend the kart
 * cannot take flat out. It goes round what it can see in its way, and waits
 * behind what it cannot get past. And when it finds itself pressed against
 * something, it backs away and tries again a little to one side.
 *
 * All it ever answers with is the pedals and the wheel, the very ones a child
 * has, so a kart it drives can do nothing a child's kart cannot.
 */
import { aheadAlong, bendAt, nearestNear, poseAt, type Track } from "@/game/world/track";
import { KART, turnRate, type Kart, type KartInput, type Round } from "./kart";

/** A road for a driver to follow: its middle line, and how far the road reaches either side of it. */
export interface DriverRoad {
  track: Track;
  halfWidth: number;
}

/** What a driver has been asked to do. */
export interface DriverPlan {
  /** Where across the road to drive, in metres from the middle: more than nothing on the right. */
  lane: number;
  /** How much of the kart's pace to use, from 0 to 1: 1 is as fast as the road allows. */
  pace: number;
}

/**
 * Something a driver can see on the road. `pace` is how fast it is going
 * along the road, for another kart. `along` and `side` are where it is on the
 * road, when whoever shows it to the driver knows: how far along the road and
 * how far to the right of its middle. Otherwise the driver works that out.
 */
export interface Seen extends Round {
  pace?: number;
  along?: number;
  side?: number;
}

/** What a driver remembers from one moment to the next. */
export interface Driver {
  /** How far along the road it was a moment ago. */
  along: number;
  /** How long it has been pressed against something, getting nowhere. */
  stuck: number;
  /** How much longer it backs away for, and which way its nose swings as it does: 1 to the right, -1 to the left, 0 for straight back. */
  backing: number;
  swing: number;
  /** How far to one side it goes round something it bumped into without seeing, and where on the road that was. */
  dodge: number;
  dodgeAt: number;
}

/** A driver setting out from a place on the road. */
export function newDriver(along: number): Driver {
  return { along, stuck: 0, backing: 0, swing: 0, dodge: 0, dodgeAt: along };
}

/** The slowest it ever plans to take a bend: a brisk walk. */
const WALK = 3;

/** How far up the road it looks for a spot to steer at: this far at a standstill, and further the faster it goes. */
const LOOK = 4.5;
const LOOK_PER_SPEED = 0.45;
/** With the spot it steers at well off to one side or behind it, it turns at least this tightly (one over the radius of the turn): round inside the width of a road. */
const TIGHT = 0.4;
/** How far ahead it reads the road's bend: next to nothing, or it would turn in early and cut the bend. */
const PREVIEW = 0.5;

/** It plans a bend as if it were this much tighter than it is, to have a little of the wheel in hand. */
const BEND_MARGIN = 0.9;
/** How firmly it means to slow for a bend, in metres a second each second. */
const EASE_OFF = 7;
/** How far ahead it looks for bends, how closely, and over what length of road a bend is measured. */
const BEND_SIGHT = 40;
const BEND_STEP = 2;
const BEND_SPAN = 2;
/** It is down to a bend's speed this far before the bend. */
const BEND_EARLY = 2;
/** It brakes once it is this much too fast, harder the more too fast it is. */
const OVER = 0.15;
const BRAKE_GAIN = 1.5;

/** How far along the road, either side of where it was a moment ago, it looks for where it is now and for what it can see: further than it ever needs to. */
const SIGHT = 60;
/** It keeps this far in from the edge of the road. */
const EDGE = 0.3;
/** The room it leaves between itself and what it goes round, and the least that counts as not touching. */
const CLEAR = 0.6;
const SKIM = 0.15;
/** It starts to go round something this many seconds before it would reach it. */
const REACT = 2.2;
/** Anything this close ahead is kept an eye on however slowly it is being caught, unless it is pulling away this quickly. */
const TAIL = 4;
const LEAVING = 1;
/** Something is beside it, rather than ahead, with less than this much road between them. */
const ALONGSIDE = 0.5;
/** And is behind it, and forgotten, once it is this far back. */
const BESIDE = 2.5;
/** Things this close together along the road are gone round together, all on the same side. */
const TOGETHER = 6;
/** How far a kart goes, at most, between the moment its place on the road is worked out and the moment another driver looks at it, and as much again to spare. */
const STALE = 1;
/** How hard it will brake for what is in its way, how far back it waits, and how gently it closes the last of the gap. */
const HARD = 10;
const STAND_OFF = 1;
const FOLLOW_GAIN = 1.6;
/** The last of the gap, in metres: where slowing steadily and closing gently come to the same thing. */
const GENTLY = HARD / (FOLLOW_GAIN * FOLLOW_GAIN);
/** The speed it keeps up while it squeezes round something close by. */
const CREEP = 2.5;
/** How keenly it turns away from something close that it would not miss. */
const SWERVE_GAIN = 1.5;

/** Pressed against something and this slow, for this long, it is stuck. */
const STUCK_SLOW = 0.3;
const STUCK_FOR = 0.35;
/** How long it backs away for: long enough to have room to turn before it comes forward again. */
const BACK_FOR = 1.3;
/** How far to one side it then tries, and for how far along the road. */
const DODGE = 3;
const DODGE_FOR = 9;
/** How near something it can see has to be, to be what it is stuck against. */
const TOUCH = 0.4;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/**
 * The fastest a kart can go round a bend of a radius without running wide:
 * flat out if the bend is wide enough, and never slower than a walk.
 */
export function cornerSpeed(radius: number): number {
  if (radius >= WIDEST) return KART.top;
  if (radius <= NARROWEST) return WALK;
  let low: number = WALK;
  let high: number = KART.top;
  for (let i = 0; i < 30; i++) {
    const mid = (low + high) / 2;
    if (circleAt(mid) <= radius) low = mid;
    else high = mid;
  }
  return low;
}

/** The tightest circle a kart can drive at a speed: its radius. */
function circleAt(speed: number): number {
  return speed / turnRate(speed);
}

/** The tightest circles flat out and at a walk. */
const WIDEST = circleAt(KART.top);
const NARROWEST = circleAt(WALK);

/** How sharply each road bends at every metre along it, worked out once for each road. */
const BENDS = new WeakMap<Track, Float64Array>();

/** How sharply a road bends at a place: one over the radius of the bend, more than nothing for a bend to the right. */
function bendNear(track: Track, along: number): number {
  let bends = BENDS.get(track);
  if (!bends) {
    bends = new Float64Array(Math.max(1, Math.ceil(track.length)));
    for (let i = 0; i < bends.length; i++) bends[i] = bendAt(track, i, BEND_SPAN);
    BENDS.set(track, bends);
  }
  const count = bends.length;
  // Between one metre and the next it changes smoothly.
  const low = Math.floor(along);
  const share = along - low;
  const here = track.closed ? bends[((low % count) + count) % count] : bends[clamp(low, 0, count - 1)];
  const next = track.closed ? bends[(((low + 1) % count) + count) % count] : bends[clamp(low + 1, 0, count - 1)];
  return here * (1 - share) + next * share;
}

/** Something seen, as the driver thinks of it: how far up the road, how far across, and how much room it takes. */
interface Sighting {
  /** From the kart's middle to its middle, along the road. */
  gap: number;
  /** The clear road between the two of them. */
  free: number;
  side: number;
  /** How far apart their middles must be for them not to touch. */
  reach: number;
  pace: number;
  /** Where it is from the kart, as the crow flies. */
  toX: number;
  toZ: number;
  /** Whether it is ahead and being caught; whether the kart goes round it; and whether the kart would run into it as it steers now. */
  coming: boolean;
  rounded: boolean;
  inPath: boolean;
}

/** What the driver at work can see, nearest first. A race asks a hundred drivers many times a second, one after another, so they share one list and what is in it. */
const IN_SIGHT: Sighting[] = [];
const SPARE: Sighting[] = [];

/** How far ahead, nose to tail, a driver takes notice of something going at `pace`: the further the faster it is catching it. */
const noticed = (speed: number, pace: number) => Math.max(TAIL, (speed - pace) * REACT);

/**
 * How far off, in a straight line, something going at `pace` along the road
 * could still matter to the driver of a kart: of anything further off it
 * would take no notice, so it need not be shown it. `side` and `otherSide`
 * are how far to the side of the middle of the road the kart and the other
 * thing are.
 */
function mindsWithin(speed: number, side: number, pace: number, reach: number, otherSide: number): number {
  // The way along the road from one to the other is never shorter than the straight line between their places on it.
  return noticed(speed, pace) + reach + KART.radius + Math.abs(side) + Math.abs(otherSide) + STALE;
}

/**
 * Who could matter to each driver in a crowd of karts: for the kart at `who`,
 * those of the others near enough for it to take notice of, put into `near`.
 * A race asks this again and again, and most of its karts are nowhere near
 * each other, so it is quick to say so.
 */
export function nearEnough(karts: readonly { readonly kart: Kart }[], seen: readonly Seen[], sides: readonly number[]): (who: number, near?: number[]) => number[] {
  let slowest = 0;
  let widest = 0;
  let reach = 0;
  for (let i = 0; i < seen.length; i++) {
    slowest = Math.min(slowest, seen[i].pace ?? 0);
    widest = Math.max(widest, Math.abs(sides[i]));
    reach = Math.max(reach, seen[i].reach);
  }
  return (who, near = []) => {
    const { x, z, speed } = karts[who].kart;
    const side = sides[who];
    // Nobody further off than this one way or the other matters to it, whoever they are.
    const most = mindsWithin(speed, side, slowest, reach, widest);
    near.length = 0;
    for (let i = 0; i < seen.length; i++) {
      const toX = seen[i].x - x;
      const toZ = seen[i].z - z;
      if (toX > most || toX < -most || toZ > most || toZ < -most || i === who) continue;
      const far = mindsWithin(speed, side, seen[i].pace ?? 0, seen[i].reach, sides[i]);
      if (toX * toX + toZ * toZ <= far * far) near.push(i);
    }
    return near;
  };
}

/** Which of the things it can see matter just now: those close ahead, those it is catching, and those beside it. The list is good until the next driver looks. */
function sightings(kart: Kart, along: number, track: Track, seen: readonly Seen[]): readonly Sighting[] {
  const out = IN_SIGHT;
  out.length = 0;
  for (const thing of seen) {
    const reach = thing.reach + KART.radius;
    const pace = thing.pace ?? 0;
    const sight = noticed(kart.speed, pace);
    const at = thing.along !== undefined && thing.side !== undefined ? thing : nearestNear(track, thing.x, thing.z, along, SIGHT);
    const gap = aheadAlong(track, along, at.along!);
    if (gap < -(BESIDE + thing.reach) || gap - reach > sight) continue;
    const count = out.length;
    const one = (SPARE[count] ??= { gap: 0, free: 0, side: 0, reach: 0, pace: 0, toX: 0, toZ: 0, coming: false, rounded: false, inPath: false });
    one.gap = gap;
    one.free = gap - reach;
    one.side = at.side!;
    one.reach = reach;
    one.pace = pace;
    one.toX = thing.x - kart.x;
    one.toZ = thing.z - kart.z;
    one.coming = one.rounded = one.inPath = false;
    // Into its place among them, the nearest first.
    let k = count;
    for (; k > 0 && out[k - 1].gap > gap; k--) out[k] = out[k - 1];
    out[k] = one;
  }
  return out;
}

/** A lane that keeps clear of what is seen, and on which side of what it goes round: -1 on their left, 0 if it goes round nothing. */
interface Line {
  want: number;
  side: number;
}

/** Whether something would be in the way of a kart in that lane. */
const inWay = (thing: Sighting, lane: number) => Math.abs(thing.side - lane) < thing.reach + CLEAR - 1e-6;

/** The lane that passes everything being gone round on its left, or on its right. */
function pastAll(things: readonly Sighting[], side: number): number {
  let lane = side < 0 ? Infinity : -Infinity;
  for (const thing of things) {
    if (!thing.rounded) continue;
    lane = side < 0 ? Math.min(lane, thing.side - thing.reach - CLEAR) : Math.max(lane, thing.side + thing.reach + CLEAR);
  }
  return lane;
}

/**
 * Which side of something to go round, given the lane that passes it on its left
 * and the one that passes it on its right: whichever there is room for on the
 * road, the nearer if there is room for both, and neither (0) if there is none.
 */
function sideWithRoom(left: number, right: number, mine: number, room: number): number {
  const leftFits = left >= -room;
  const rightFits = right <= room;
  if (leftFits && rightFits) return Math.abs(left - mine) <= Math.abs(right - mine) ? -1 : 1;
  return leftFits ? -1 : rightFits ? 1 : 0;
}

/**
 * The lane to steer for, starting from the one it would like. Whatever is
 * beside the kart is kept clear of, and whatever it has just gone past is not
 * cut in front of. Then the nearest thing in its way ahead is gone round, on
 * whichever side there is room, together with anything close beyond it: those
 * are marked as `rounded`.
 */
function line(base: number, mine: number, speed: number, things: readonly Sighting[], room: number): Line {
  let want = base;
  for (const thing of things) {
    if (thing.free > ALONGSIDE || !inWay(thing, want)) continue;
    const left = thing.side - thing.reach - CLEAR;
    const right = thing.side + thing.reach + CLEAR;
    if (thing.gap <= -thing.reach) {
      // Behind it. Something following in its own tracks is no concern of its; something
      // it has just gone past is not cut in front of, nor is any more room made for it.
      if (Math.abs(thing.side - mine) < thing.reach) continue;
      want = thing.side > mine ? Math.min(want, Math.max(mine, left)) : Math.max(want, Math.min(mine, right));
    } else if (Math.abs(thing.side - mine) >= thing.reach) {
      // Beside it: it keeps to the side it is on.
      want = clamp(mine < thing.side ? left : right, -room, room);
    } else {
      // Nose to tail with it: it takes the side there is room on.
      want = clamp(sideWithRoom(left, right, mine, room) < 0 ? left : right, -room, room);
    }
  }
  // Ahead, only what it is catching counts: something pulling away will not be there by the time the kart is.
  let first: Sighting | null = null;
  for (const thing of things) {
    thing.coming = thing.free > ALONGSIDE && thing.pace - speed <= LEAVING;
    if (first === null && thing.coming && inWay(thing, want)) first = thing;
  }
  if (first === null) return { want, side: 0 };
  // Going left of everything close beyond it, or right of everything, whichever is the smaller move.
  first.rounded = true;
  let left = pastAll(things, -1);
  let right = pastAll(things, 1);
  for (let pass = 0; pass < 3; pass++) {
    let more = false;
    for (const thing of things) {
      if (!thing.coming || thing.rounded || thing.gap - first.gap > TOGETHER || !(inWay(thing, left) || inWay(thing, right))) continue;
      thing.rounded = more = true;
    }
    if (!more) break;
    left = pastAll(things, -1);
    right = pastAll(things, 1);
  }
  const side = sideWithRoom(left, right, mine, room);
  if (side !== 0) return { want: side < 0 ? left : right, side };
  // No room on either side: it keeps its lane, and waits behind them.
  for (const thing of things) thing.rounded = false;
  return { want, side };
}

/**
 * The pedals and the wheel for this moment, and what the driver remembers
 * for the next. `seen` is whatever else is on the road that it should keep
 * clear of: the other karts, mostly.
 */
export function driverInput(
  kart: Kart,
  driver: Driver,
  dt: number,
  road: DriverRoad,
  plan: DriverPlan,
  seen: readonly Seen[] = [],
): { input: KartInput; driver: Driver } {
  const { track } = road;
  const place = nearestNear(track, kart.x, kart.z, driver.along, SIGHT);
  const speed = kart.speed;
  const mine = place.side;
  const { swing, dodgeAt } = driver;
  let { stuck, backing, dodge } = driver;

  if (backing > 0) {
    backing -= dt;
    // Something behind it as well: that is far enough.
    if (kart.touching && speed < 0) backing = 0;
    if (backing > 0) {
      // Backing up, the wheel swings the nose the other way.
      return { input: { steer: -swing + 0, throttle: 0, brake: 1 }, driver: { ...driver, along: place.along, backing, stuck: 0 } };
    }
  }

  stuck = kart.touching && Math.abs(speed) <= KART.crawl + STUCK_SLOW ? stuck + dt : 0;
  if (stuck >= STUCK_FOR) {
    // Something it can see, it backs straight away from: it knows the way round. Something it cannot, it backs
    // away from with its nose swinging towards the middle of the road, and then tries a lane further over that way.
    const known = seen.some((thing) => Math.hypot(thing.x - kart.x, thing.z - kart.z) <= thing.reach + KART.radius + TOUCH);
    const side = known ? 0 : mine > 0 ? -1 : 1;
    const round = known ? { dodge, dodgeAt } : { dodge: side * DODGE, dodgeAt: place.along };
    return {
      input: { steer: -side + 0, throttle: 0, brake: 1 },
      driver: { ...driver, along: place.along, stuck: 0, backing: BACK_FOR, swing: side, ...round },
    };
  }
  if (dodge !== 0 && Math.abs(aheadAlong(track, dodgeAt, place.along)) > DODGE_FOR) dodge = 0;

  // The lane it wants, moved over for whatever is in its way. With no way round, it holds its lane and waits.
  const room = Math.max(0, road.halfWidth - KART.radius - EDGE);
  const base = clamp(plan.lane + dodge, -room, room);
  const things = sightings(kart, place.along, track, seen);
  const { want, side: passing } = line(base, mine, speed, things, room);

  // Which way the road runs here, and how the kart lies on it.
  const pace = Math.abs(speed);
  const here = poseAt(track, place.along);
  const headX = Math.sin(kart.yaw);
  const headZ = Math.cos(kart.yaw);
  const withRoad = headX * here.dirX + headZ * here.dirZ;
  const look = LOOK + LOOK_PER_SPEED * pace;
  // How far it is from the lane it wants, and how fast it is crossing the road, for each metre it goes along it.
  const astray = mine - want;
  const drift = withRoad > 0.3 ? clamp((headZ * here.dirX - headX * here.dirZ) / withRoad, -2, 2) : 0;
  /** How far across the road it will be once it has gone `run` further, steering for its lane as it does. */
  const acrossAfter = (run: number) => {
    if (run <= 0) return mine;
    const turns = run / look;
    return want + Math.exp(-turns) * (astray * Math.cos(turns) + (astray + look * drift) * Math.sin(turns));
  };

  // What it would run into, or cannot get round, sets how fast it may close on it.
  let held = Infinity;
  for (const thing of things) {
    if (thing.gap <= 0) continue;
    // How far the kart goes before it is up with it.
    const catching = speed - thing.pace;
    const run = thing.pace === 0 ? thing.free : catching > 0.5 ? (thing.free * speed) / catching : Infinity;
    const onCourse = Math.abs((run === Infinity ? want : acrossAfter(run)) - thing.side) < thing.reach + SKIM;
    const blocked = !thing.rounded && inWay(thing, want) && thing.pace - speed <= LEAVING;
    thing.inPath = onCourse;
    if (!onCourse && !(blocked && thing.free > ALONGSIDE)) continue;
    // From far off it slows steadily; over the last few metres, more and more gently. Too close, it drops back.
    const spare = thing.free - STAND_OFF;
    const closing = spare <= GENTLY ? FOLLOW_GAIN * spare : Math.sqrt(2 * HARD * (spare - GENTLY / 2));
    held = Math.min(held, Math.max(blocked ? 0 : CREEP, thing.pace + closing));
  }

  // Steer for a spot straight on up the road from here, in that lane, along the round path
  // that leads to it: that puts right how far across the road it is, and the way it points.
  const toX = here.x + here.dirX * look - here.dirZ * want - kart.x;
  const toZ = here.z + here.dirZ * look + here.dirX * want - kart.z;
  const forward = toX * headX + toZ * headZ;
  const across = toZ * headX - toX * headZ;
  const far = Math.hypot(forward, across);
  // One over the radius of that path: more than nothing for a turn to the right. With the spot more
  // than an eighth of a turn off its nose, it turns tightly towards it before it sets off after it.
  const gentle = far < 1e-6 ? 0 : (2 * across) / (far * far);
  const mend = forward > Math.abs(across) ? gentle : Math.sign(across || 1) * Math.max(TIGHT, Math.abs(gentle));
  // And on top of that it turns as the road itself does just ahead, tighter in a lane on the inside
  // of the bend: the less it points along the road, the less the road's bends are any guide.
  const curve = bendNear(track, place.along + PREVIEW);
  const inLane = curve / Math.max(0.3, 1 - curve * want);
  let bend = mend + inLane * Math.max(0, withRoad);
  // Close to something it is going round and would not miss, it turns away at least hard enough to miss it.
  for (const thing of things) {
    if (!thing.rounded || !thing.inPath) continue;
    const keep = thing.reach + CLEAR;
    const away = Math.hypot(thing.toX, thing.toZ);
    if (away <= keep) continue;
    // How far off the kart's nose it is: more than nothing to the right. Going round on its left, it has to be this far off to the right; on its right, to the left.
    const off = Math.atan2(thing.toZ * headX - thing.toX * headZ, thing.toX * headX + thing.toZ * headZ);
    const short = Math.asin(keep / away) + passing * off;
    if (short <= 0) continue;
    const swerve = (SWERVE_GAIN * short) / (away - keep);
    bend = passing < 0 ? Math.min(bend, -swerve) : Math.max(bend, swerve);
  }
  const rolling = Math.max(pace, 0.5);
  const steer = clamp((bend * rolling) / turnRate(rolling), -1, 1);

  // The fastest the road ahead allows: every bend in sight has to be slowed for in time.
  const share = clamp(plan.pace, 0, 1);
  let fastest = KART.top * share;
  for (let d = 0; d <= BEND_SIGHT; d += BEND_STEP) {
    const run = Math.max(0, d - BEND_EARLY);
    // A bend this far on could not slow it even to a standstill: nor could any further on.
    if (2 * EASE_OFF * run > fastest * fastest * 1.000001) break;
    const ahead = bendNear(track, place.along + d);
    if (Math.abs(ahead) < 1e-4) continue;
    const radius = Math.max(0, 1 / Math.abs(ahead) - Math.sign(ahead) * want);
    const through = cornerSpeed(radius * BEND_MARGIN);
    fastest = Math.min(fastest, Math.sqrt(through * through + 2 * EASE_OFF * run));
  }
  // And no faster than it can make the turn it is asking for.
  const target = Math.min(fastest, held, cornerSpeed(1 / Math.max(Math.abs(bend), 1e-6)));

  // It brakes for what it is over by. To stand still it only rolls the last of the way: a brake lighter than the
  // kart's own slowing would hold it off, and with many frames a second it would creep on and never quite stop.
  const brake = clamp((speed - target - OVER) * BRAKE_GAIN, 0, 1);
  const braking = brake > 0 && (target > 0 || brake * KART.brake > KART.coast);
  const input: KartInput = braking ? { steer, throttle: 0, brake } : { steer, throttle: clamp(target / KART.top, 0, 1), brake: 0 };
  return { input, driver: { along: place.along, stuck, backing: 0, swing, dodge, dodgeAt } };
}

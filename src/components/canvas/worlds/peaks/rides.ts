/**
 * Where the mountain's action games carry Milo: down the sled run on his
 * sled, round the sky on Skye's back, and up the climbing rock hold by hold.
 * Each place is worked out from a game's state alone, so the scene, the
 * camera and the tests all agree on it.
 *
 * A place is a point and a turn. Yaw turns a thing about the upright the way
 * everything in the game faces: 0 looks along +z, a quarter turn along +x.
 * Pitch above 0 dips its nose, and roll above 0 lowers its right side, which
 * for a thing facing +z is the side at -x. They are applied in the order
 * three.js calls "YXZ".
 */
import { clamp, expDamp, lerp, smoothstep, wrapAngle } from "@/game/core/math";
import { CLIMB, type ClimbState } from "@/game/logic/abcClimb";
import { FLIGHT, type FlightState } from "@/game/logic/eagleFlight";
import { SLED } from "@/game/logic/sledRace";
import { CLIMBING_WALL, SKY_JOIN } from "@/game/world/peaks/courses";
import { RUN_TRACK } from "@/game/world/peaks/run";
import { homeShape, loopYaw, onLoop, pathAt, pathLengths, PERCH, PERCH_YAW, TAKEOFF_SHAPE, type PathShape } from "@/game/world/peaks/skyPath";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { poseAt } from "@/game/world/track";
import type { Point3 } from "@/game/world/types";
import type { Drawn } from "../../upgrades/useRugged";

export interface Place extends Point3 {
  yaw: number;
  pitch: number;
  roll: number;
}

type Local = readonly [x: number, y: number, z: number];

/** A point given in the frame of something at `place` (z the way it faces, y its up), in the world. */
export function placePoint(place: Place, [x, y, z]: Local, out: Point3 = { x: 0, y: 0, z: 0 }): Point3 {
  const cr = Math.cos(place.roll);
  const sr = Math.sin(place.roll);
  const x1 = x * cr - y * sr;
  const y1 = x * sr + y * cr;
  const cp = Math.cos(place.pitch);
  const sp = Math.sin(place.pitch);
  const y2 = y1 * cp - z * sp;
  const z2 = y1 * sp + z * cp;
  const cy = Math.cos(place.yaw);
  const sy = Math.sin(place.yaw);
  out.x = place.x + x1 * cy + z2 * sy;
  out.y = place.y + y2;
  out.z = place.z - x1 * sy + z2 * cy;
  return out;
}

/** Where a point of the world lies in the frame of something at `place`: the way back from placePoint. */
export function localPoint(place: Place, point: Point3): [x: number, y: number, z: number] {
  // Undo the move, then the yaw, then the pitch, then the roll.
  const dx = point.x - place.x;
  const dz = point.z - place.z;
  const cy = Math.cos(place.yaw);
  const sy = Math.sin(place.yaw);
  const x1 = dx * cy - dz * sy;
  const z2 = dx * sy + dz * cy;
  const y2 = point.y - place.y;
  const cp = Math.cos(place.pitch);
  const sp = Math.sin(place.pitch);
  const y1 = y2 * cp + z2 * sp;
  const z = -y2 * sp + z2 * cp;
  const cr = Math.cos(place.roll);
  const sr = Math.sin(place.roll);
  return [x1 * cr + y1 * sr, -x1 * sr + y1 * cr, z];
}

/** Someone sitting on the seat of what they ride: where the seat is, turned and tipped with it. */
export function seatOn(place: Place, seat: Local): Place {
  return { ...placePoint(place, seat), yaw: place.yaw, pitch: place.pitch, roll: place.roll };
}

// ---------------------------------------------------------------------------
// Sleds
// ---------------------------------------------------------------------------

/** How far from a sled's middle the snow is felt: half its runners' length, and half the gap between them. */
const SLED_FEEL = { along: 0.7, across: 0.45 } as const;

/** A sled `along` the run and `across` it (to the right of the way down), lying on the snow. */
export function sledPlace(sled: { along: number; across: number }): Place {
  const middle = poseAt(RUN_TRACK, sled.along);
  const aheadX = middle.dirX;
  const aheadZ = middle.dirZ;
  const rightX = -aheadZ;
  const rightZ = aheadX;
  const x = middle.x + rightX * sled.across;
  const z = middle.z + rightZ * sled.across;
  const { along: l, across: w } = SLED_FEEL;
  const ahead = terrainHeight(x + aheadX * l, z + aheadZ * l);
  const behind = terrainHeight(x - aheadX * l, z - aheadZ * l);
  const right = terrainHeight(x + rightX * w, z + rightZ * w);
  const left = terrainHeight(x - rightX * w, z - rightZ * w);
  return {
    x,
    y: terrainHeight(x, z),
    z,
    yaw: Math.atan2(aheadX, aheadZ),
    pitch: Math.atan2(behind - ahead, 2 * l),
    roll: Math.atan2(left - right, 2 * w),
  };
}

/** How far a sled's nose turns the way it slides across the run, at a full steer, in radians. */
export const SLED_TURN = 0.3;

/**
 * A sled sliding `slide` metres a second across the run (to the right above
 * 0), its nose turned the way it is going: a little for a slow slide, and
 * SLED_TURN at a full steer or faster. It lies on the snow just as before.
 */
export function slidingSled(place: Place, slide: number): Place {
  if (slide === 0) return place;
  // Turning to the right is turning clockwise seen from above, so yaw falls.
  return { ...place, yaw: place.yaw - SLED_TURN * clamp(slide / SLED.steer, -1, 1) };
}

/** How quickly a drawn sled's slide settles on how fast it is really moving across, per second. */
const SLIDE_SETTLE = 9;
/** A sled that moves further than this in one frame has been set somewhere new, for a new race, rather than slid there. */
const SLIDE_JUMP = 2;

/** What is remembered of a sled from one frame to the next, to see how fast it slides across the run. */
export interface SlideTrack {
  along: number;
  across: number;
  slide: number;
  started: boolean;
}

export function newSlideTrack(): SlideTrack {
  return { along: 0, across: 0, slide: 0, started: false };
}

/**
 * How fast a sled is sliding across the run (to the right above 0), followed
 * from one frame to the next and settled smoothly, so its nose turns gently
 * rather than snapping round as the stick is pushed or let go. Held while the
 * game is paused, and started again from still when the sleds are set back
 * at the top for a new race.
 */
export function followSlide(track: SlideTrack, sled: { along: number; across: number }, dt: number): number {
  if (dt <= 0) return track.slide;
  const set = !track.started || Math.abs(sled.along - track.along) > SLIDE_JUMP || Math.abs(sled.across - track.across) > SLIDE_JUMP / 2;
  track.slide = set ? 0 : expDamp(track.slide, (sled.across - track.across) / dt, SLIDE_SETTLE, dt);
  track.along = sled.along;
  track.across = sled.across;
  track.started = true;
  return track.slide;
}

// ---------------------------------------------------------------------------
// Skye
// ---------------------------------------------------------------------------

export interface SkyePlace extends Place {
  /** How far her wings are spread: 0 folded on her perch, 1 wide open in flight. */
  spread: number;
}

/** How steeply she may tip her nose up or down, and how far she leans into a turn. */
const MOST_PITCH = 0.6;
const MOST_ROLL = 0.6;
/** How much more she leans into turns than an aeroplane would: a cartoon eagle loves a good lean. */
const LEAN = 2.5;
const GRAVITY = 9.8;

/**
 * How far along a path she is at `t` of the way through its time, as a
 * share of its length, and how fast that is going: leaving at `start` and
 * arriving at `end`, in whole lengths per whole time, smoothly in between.
 */
function warp(t: number, start: number, end: number): { along: number; rate: number } {
  const b = 3 - 2 * start - end;
  const c = start + end - 2;
  return { along: start * t + b * t * t + c * t * t * t, rate: start + 2 * b * t + 3 * c * t * t };
}

/** How fast she leaves or arrives at `speed` on a path `length` long flown in `seconds`, in whole lengths per whole time. */
const lengthRate = (speed: number, length: number, seconds: number) => clamp((speed * seconds) / Math.max(length, 1e-6), 0, 3);

const lengthOf = (lengths: Float64Array) => lengths[lengths.length - 1];

/** How far along her takeoff each of its pieces ends. */
const TAKEOFF_LENGTHS = pathLengths(TAKEOFF_SHAPE);

/**
 * Flying along a path `t` of the way through `seconds`, at an even pace
 * along its length: facing the way it goes, nose tipped with it by `tip`,
 * leaning into its turns.
 */
function onPath(shape: PathShape, lengths: Float64Array, t: number, start: number, end: number, seconds: number, tip: number, spread: number): SkyePlace {
  const { along, rate } = warp(t, start, end);
  const { point, yaw, turn, climb } = shape(pathAt(lengths, along));
  // Her speed over the ground.
  const speed = (lengthOf(lengths) * rate) / seconds / Math.hypot(1, climb);
  return {
    ...point,
    yaw,
    pitch: tip > 0 ? clamp(-Math.atan(climb), -MOST_PITCH, MOST_PITCH) * tip : 0,
    roll: clamp(Math.atan((-LEAN * speed * speed * turn) / GRAVITY), -MOST_ROLL, MOST_ROLL),
    spread,
  };
}

/** Standing on her perch, wings folded, facing `yaw`. */
function perched(yaw = PERCH_YAW): SkyePlace {
  return { ...PERCH, yaw, pitch: 0, roll: 0, spread: 0 };
}

/** Round her loop: as high above or below it as she has been steered, leaning into its turns. */
function looping(flown: number, rise: number, speed: number, riseRate: number): SkyePlace {
  const { point, way, pose } = onLoop(flown, rise);
  const s = SKY_JOIN + flown;
  const going = Math.max(0, speed);
  // How fast the loop turns her, per metre: above 0 to the left.
  const turn = wrapAngle(loopYaw(s + 3) - loopYaw(s - 3)) / 6;
  const climbing = pose.climb * going + riseRate;
  return {
    ...point,
    yaw: Math.atan2(way.x, way.z),
    pitch: clamp(-Math.atan2(climbing, Math.max(going, 2)), -MOST_PITCH, MOST_PITCH),
    roll: clamp(Math.atan((-LEAN * going * going * turn) / GRAVITY), -MOST_ROLL, MOST_ROLL),
    spread: 1,
  };
}

/**
 * Where Skye is at `now`, and how she is turned: rising from her nest, round
 * her loop, gliding home, or perched. `riseRate` is how fast the child is
 * steering her up (or down, below 0), which tips her nose with it.
 */
export function skyePlace(state: FlightState, now: number, riseRate = 0): SkyePlace {
  switch (state.phase) {
    case "takeoff": {
      const t = clamp((now - state.since) / FLIGHT.takeoff, 0, 1);
      if (t <= 0) return perched();
      // Up from standing still, round the circle to the loop, and onto it at her flying speed.
      const arrive = lengthRate(FLIGHT.speed, lengthOf(TAKEOFF_LENGTHS), FLIGHT.takeoff);
      return onPath(TAKEOFF_SHAPE, TAKEOFF_LENGTHS, t, 0, arrive, FLIGHT.takeoff, smoothstep(0, 0.25, t), smoothstep(0, 0.12, t));
    }
    case "loop":
      return looping(state.flown, state.rise, state.speed, riseRate);
    case "landing": {
      const t = clamp((now - state.since) / state.landing, 0, 1);
      if (t <= 0) return looping(state.flown, state.rise, state.speed, 0);
      // On at the speed she was flying, home along her way there, for as long as the rules give her glide.
      const shape = homeShape(state.flown, state.rise);
      const lengths = pathLengths(shape);
      const leave = lengthRate(state.speed, lengthOf(lengths), state.landing);
      return onPath(shape, lengths, t, leave, 0, state.landing, 1 - smoothstep(0.75, 1, t), 1 - smoothstep(0.85, 1, t));
    }
    case "done":
      // Home, still facing the way she flew in.
      return perched(homeShape(state.flown, state.rise)(1).yaw);
  }
}

// ---------------------------------------------------------------------------
// The climbing rock
// ---------------------------------------------------------------------------

/**
 * The holds on the climbing face: how high the first row is above the foot
 * of the rock, how far out from the face their middles are, and how far each
 * reaches across, up and out from its middle.
 */
export const HOLDS = { base: 1.8, out: 0.1, size: [0.3, 0.24, 0.14] as Local } as const;

/**
 * How Milo holds on: his feet this far below the hold in his paws, and this
 * far out from the face, so his nose and tummy stay clear of the rock. At
 * the foot of the rock he stands a little further out.
 */
export const CLING = { hang: 0.7, out: 0.55, foot: 0.65 } as const;

/**
 * The top of the climb: a flat shelf cut into the top of the face, with a
 * wooden deck on it where the bell hangs. How high the deck's boards are and
 * how thick (the shelf is under them, level with the top of the face), how
 * far back from the face they reach and how far they jut out over its edge;
 * and how far back from the face the rock rises again behind the shelf.
 */
export const LEDGE = { y: 9.9, thick: 0.1, depth: 1.1, lip: 0.04, back: 1.35 } as const;

/** How Milo holds a hold: his paws this far either side of its middle, the middle of each this far in front of its face. */
export const PAW_GRIP = { across: 0.15, ahead: 0.05 } as const;

/** Pulling himself up onto the deck, his paws press on its boards this far back from the edge of the face, and this far above them. */
const LEDGE_GRIP = { back: 0.1, up: 0.05 } as const;

/**
 * Pulling himself up onto the deck: how long his paws take to reach its
 * boards; when his feet come up level with them, a hop above so his toes
 * clear the edge; when he lets go and stands; and when he is on the deck.
 */
const PULL_UP = { reach: 0.35, up: 0.45, hop: 0.08, letGo: 0.6, over: 0.85 } as const;

/** How long after he reaches the top Milo is standing up on the deck. */
export const ON_DECK = PULL_UP.over;

/** Hopping off the front of the deck to slide back down: how high and how far out in front of the face he hops, how long it takes, and how far he leans back as he slides. */
const HOP_OFF = { up: 0.3, out: 0.7, time: 0.35, lean: 0.2 } as const;

/** Where on the deck he stands to ring the bell, either side of it, behind the top of the face; and where he slides down, between the columns of holds. */
export const TOP_STAND = { x: 0.8, out: -0.5 } as const;
const SLIDE_OUT = 0.75;

export interface ClimberPlace extends Place {
  /** Standing at the foot or on the deck, holding on to the rock, or sliding down it on his bottom. */
  pose: "stand" | "climb" | "sit";
  /** How far through reaching up to the next hold he is, from 0 to 1. */
  reach: number;
}

/** A point given in the rock's frame: x across its face (to the right of someone looking at it), y up from its foot, z out from the face. */
export function onRock(x: number, y: number, out: number): Point3 {
  const { yaw } = CLIMBING_WALL;
  return {
    x: CLIMBING_WALL.x + x * Math.cos(yaw) + out * Math.sin(yaw),
    y: CLIMBING_WALL.y + y,
    z: CLIMBING_WALL.z - x * Math.sin(yaw) + out * Math.cos(yaw),
  };
}

/**
 * The middle of the hold in `row` (0 at the bottom) and `column` (0 on the
 * left as a child sees the face), in the rock's own frame: across its face,
 * up from its foot, and out from it.
 */
export function holdMiddle(row: number, column: number): [x: number, y: number, out: number] {
  return [(column - 1) * CLIMBING_WALL.columnGap, HOLDS.base + row * CLIMBING_WALL.rowGap, HOLDS.out];
}

/** Milo climbs the face, so close to it that nothing on it may stand out far; and round each hold the rock stays as it is, so that every letter sits on it as it should. */
export const CLIMBED_FACE: Drawn = {
  climbed: (_x, _y, z) => z > -0.6,
  still: Array.from({ length: CLIMB.rows * CLIMB.columns }, (_, i) => holdMiddle(Math.floor(i / CLIMB.columns), i % CLIMB.columns)),
};

/** The middle of the hold in `row` and `column`, in the world. */
export function holdPlace(row: number, column: number): Point3 {
  return onRock(...holdMiddle(row, column));
}

interface Spot {
  x: number;
  /** Height above the foot of the rock, or null for on the ground. */
  y: number | null;
  out: number;
}

const FOOT: Spot = { x: 0, y: null, out: CLING.foot };
const hanging = (row: number, column: number): Spot => ({
  x: (column - 1) * CLIMBING_WALL.columnGap,
  y: HOLDS.base + row * CLIMBING_WALL.rowGap - CLING.hang,
  out: CLING.out,
});

function spotPoint(spot: Spot): Point3 {
  const point = onRock(spot.x, spot.y ?? 0, spot.out);
  if (spot.y === null) point.y = terrainHeight(point.x, point.z);
  return point;
}

/** Part way from one spot to another. */
function between(a: Spot, b: Spot, t: number): Point3 {
  const from = spotPoint(a);
  const to = spotPoint(b);
  return { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), z: lerp(from.z, to.z, t) };
}

const FACING_ROCK = CLIMBING_WALL.yaw + Math.PI;

/** Through a few spots in turn, each reached by `at` seconds, gently in and out of each. */
function through(spots: readonly Spot[], at: readonly number[], time: number): Point3 {
  for (let i = 1; i < spots.length; i++) {
    if (time < at[i]) return between(spots[i - 1], spots[i], smoothstep(at[i - 1], at[i], time));
  }
  return spotPoint(spots[spots.length - 1]);
}

/**
 * Where Milo is on the climbing rock at `now`: standing at its foot, holding
 * the last hold he climbed to, climbing up to the next, up on the deck with
 * the bell, or sliding back down on his bottom.
 */
export function climberPlace(state: ClimbState, now: number): ClimberPlace {
  const time = Math.max(0, now - state.since);
  const last = (row: number): Spot => (row > 0 ? hanging(row - 1, state.rows[row - 1].answer) : FOOT);
  const facingRock = (point: Point3, pose: ClimberPlace["pose"], reach = 0): ClimberPlace => ({ ...point, yaw: FACING_ROCK, pitch: 0, roll: 0, pose, reach });

  // The side of the bell he ends up on: the side he climbed up, or the right from the middle.
  const topColumn = state.rows[state.rows.length - 1].answer;
  const side = topColumn === 0 ? -1 : 1;
  const onLedge: Spot = { x: side * TOP_STAND.x, y: LEDGE.y, out: TOP_STAND.out };
  const hopOff: Spot = { x: side * TOP_STAND.x, y: LEDGE.y + HOP_OFF.up, out: HOP_OFF.out };
  const atFoot: Spot = { x: side * TOP_STAND.x, y: null, out: SLIDE_OUT };
  // Turned round on the deck to face out, by way of the bell's side.
  const facingOut = FACING_ROCK - side * Math.PI;

  switch (state.phase) {
    case "ready":
      return facingRock(spotPoint(FOOT), "stand");
    case "choose":
      return facingRock(spotPoint(last(state.row)), state.row > 0 ? "climb" : "stand");
    case "climbing": {
      const t = clamp(time / CLIMB.climbTime, 0, 1);
      return facingRock(between(last(state.row), hanging(state.row, state.column), smoothstep(0, 1, t)), "climb", t);
    }
    case "top": {
      // Straight up the face until his feet are just above the boards, forward onto the deck, and round to face out.
      const from = hanging(state.rows.length - 1, topColumn);
      const atTheTop: Spot = { x: (from.x + onLedge.x) / 2, y: LEDGE.y + PULL_UP.hop, out: CLING.out };
      const point = through([from, atTheTop, onLedge], [0, PULL_UP.up, PULL_UP.over], time);
      const turned = smoothstep(PULL_UP.over + 0.05, PULL_UP.over + 0.45, time);
      return {
        ...point,
        yaw: FACING_ROCK - side * Math.PI * turned,
        pitch: 0,
        roll: 0,
        pose: time < PULL_UP.letGo ? "climb" : "stand",
        reach: smoothstep(0, PULL_UP.letGo, time),
      };
    }
    case "down": {
      // A hop off the front of the deck, then whee, down the face on his bottom.
      const point = through([onLedge, hopOff, atFoot], [0, HOP_OFF.time, CLIMB.slideTime], time);
      const sitting = time >= 0.25;
      const leaning = smoothstep(0.25, 0.6, time) * (1 - smoothstep(CLIMB.slideTime - 0.4, CLIMB.slideTime, time));
      return { ...point, yaw: facingOut, pitch: sitting ? -HOP_OFF.lean * leaning : 0, roll: 0, pose: sitting ? "sit" : "stand", reach: 0 };
    }
    case "done":
      return { ...spotPoint(atFoot), yaw: facingOut, pitch: 0, roll: 0, pose: "stand", reach: 0 };
  }
}

/** Both paws on the hold in `row` and `column`: the one on Milo's -x side first, which, as he faces the rock, holds its +x side. */
function onHold(row: number, column: number): [Point3, Point3] {
  const x = (column - 1) * CLIMBING_WALL.columnGap;
  const y = HOLDS.base + row * CLIMBING_WALL.rowGap;
  const out = HOLDS.out + HOLDS.size[2] + PAW_GRIP.ahead;
  return [onRock(x + PAW_GRIP.across, y, out), onRock(x - PAW_GRIP.across, y, out)];
}

const mix = (a: Point3, b: Point3, t: number): Point3 => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) });

/** His paws on their way from one grip to the next: the leading one first, then the other. */
function reachFor(from: [Point3, Point3], to: [Point3, Point3], lead: 0 | 1, t: number): [Point3, Point3] {
  const out: [Point3, Point3] = [from[0], from[1]];
  out[lead] = mix(from[lead], to[lead], smoothstep(0, 0.4, t));
  out[1 - lead] = mix(from[1 - lead], to[1 - lead], smoothstep(0.5, 0.85, t));
  return out;
}

/**
 * Where Milo's paws hold on at `now`, in the world, the one on his -x side
 * first: on the hold he hangs from; reaching up for the next, a different
 * paw first each row; then on the boards of the deck as he pulls himself up
 * onto it. Null while he holds nothing: standing at the foot of the rock or
 * on the deck, and sliding back down.
 */
export function climberGrips(state: ClimbState, now: number): [Point3, Point3] | null {
  const time = Math.max(0, now - state.since);
  const held = (row: number) => onHold(row, state.rows[row].answer);
  switch (state.phase) {
    case "choose":
      return state.row > 0 ? held(state.row - 1) : null;
    case "climbing": {
      const to = onHold(state.row, state.column);
      // From the ground his paws start at his chest, a row below the first hold.
      const from: [Point3, Point3] = state.row > 0 ? held(state.row - 1) : [{ ...to[0], y: to[0].y - CLIMBING_WALL.rowGap }, { ...to[1], y: to[1].y - CLIMBING_WALL.rowGap }];
      return reachFor(from, to, (state.row % 2) as 0 | 1, clamp(time / CLIMB.climbTime, 0, 1));
    }
    case "top": {
      if (time >= PULL_UP.letGo) return null;
      const last = state.rows.length - 1;
      const x = (state.rows[last].answer - 1) * CLIMBING_WALL.columnGap;
      const y = LEDGE.y + LEDGE_GRIP.up;
      const out = -LEDGE_GRIP.back;
      const edge: [Point3, Point3] = [onRock(x + PAW_GRIP.across, y, out), onRock(x - PAW_GRIP.across, y, out)];
      return reachFor(held(last), edge, (state.rows.length % 2) as 0 | 1, clamp(time / PULL_UP.reach, 0, 1));
    }
    default:
      return null;
  }
}

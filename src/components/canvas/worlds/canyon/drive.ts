/**
 * How a kart is drawn as it drives, and how Milo and the camera go with it:
 * the kart tipped with the ground under its wheels and nose up or down in
 * the air, Milo sitting on its seat with his paws on the grips, its front
 * wheels turned with the steering and every wheel rolling with its speed,
 * and a camera that chases along behind it without going into anything.
 *
 * Everything here is worked out from what the driving rules say and the
 * same measurements the kart is modelled with, so Milo always sits exactly
 * in his seat and the wheels exactly under their arches.
 */
import * as THREE from "three";
import { viewAngle } from "@/game/config/player";
import { clamp, dampAngle, smoothstep } from "@/game/core/math";
import type { Kart, Round } from "@/game/logic/kart";
import type { Skittle, SkittleCourse } from "@/game/logic/kartSkittles";
import type { JumpCourse } from "@/game/logic/longJump";
import type { ParkCourse, ParkState } from "@/game/logic/parkIt";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import type { Point2, Point3 } from "@/game/world/types";
import { seatOn, type Place } from "../peaks/rides";
import { BLOB_SHADOW_LIFT, blobSize } from "../../lib/materials";
import { SHOT_DAMP } from "../peaks/shots";
import { stageOf, stageOver, stageShot, turnFor, type Stage } from "../city/stage";
import { KART_HANDS, KART_SEAT, KART_WHEELS } from "./karts";
import { BAY_FLOOR, BAY_FLOOR_RISE, SKITTLE } from "./pieces";

/** How far a kart tips at most in the air, and what share of the way it is flying it tips by. */
export const AIR_TIP = 0.45;
const AIR_SHARE = 0.7;

/** Under a speed this slow, its flight is reckoned as if it went this fast, so a kart dropping straight down does not tip right over. */
const SLOWEST_FLIGHT = 1;

/** Across the kart, from wheel to wheel, and along it from the back wheels to the front ones. */
const TRACK = KART_WHEELS.front.x + KART_WHEELS.rear.x;
const WHEELBASE = KART_WHEELS.front.z - KART_WHEELS.rear.z;

/**
 * Where a kart is drawn: where the rules have it, tipped to sit on the
 * ground under its four wheels; in the air, nose up while it rises and nose
 * down as it falls.
 */
export function kartPlace(kart: Kart, world: { support(x: number, z: number): number }, out: Place = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }): Place {
  out.x = kart.x;
  out.y = kart.y;
  out.z = kart.z;
  out.yaw = kart.yaw;
  if (kart.airborne) {
    const along = Math.max(Math.abs(kart.speed), SLOWEST_FLIGHT);
    const nose = kart.speed < 0 ? -1 : 1;
    out.pitch = clamp(-Math.atan2(kart.lift, along) * AIR_SHARE * nose, -AIR_TIP, AIR_TIP);
    out.roll = 0;
    return out;
  }
  const { pitch, roll } = groundUnder(kart.x, kart.z, kart.yaw, world);
  out.pitch = pitch;
  out.roll = roll;
  return out;
}

/** The ground under a kart's four wheels: how it tips the kart, and how high it is on average. */
const under = { pitch: 0, roll: 0, height: 0 };

/** How the ground under the four wheels of a kart at (x, z) facing `yaw` tips it, nose down and right side down above 0, and how high that ground is on average. */
function groundUnder(x: number, z: number, yaw: number, world: { support(x: number, z: number): number }): typeof under {
  // The kart's +x is its left side, as it faces +z.
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const at = (across: number, along: number) => world.support(x + across * cos + along * sin, z - across * sin + along * cos);
  const { front, rear } = KART_WHEELS;
  const frontLeft = at(front.x, front.z);
  const frontRight = at(-front.x, front.z);
  const rearLeft = at(rear.x, rear.z);
  const rearRight = at(-rear.x, rear.z);
  under.pitch = Math.atan2((rearLeft + rearRight - frontLeft - frontRight) / 2, WHEELBASE);
  under.roll = Math.atan2((frontLeft + rearLeft - frontRight - rearRight) / 2, TRACK);
  under.height = (frontLeft + frontRight + rearLeft + rearRight) / 4;
  return under;
}

/**
 * The soft shadow a kart casts when the sun casts none, on the lowest
 * graphics setting: as dark as it gets for `halfWidth` either side of the
 * kart's middle and `halfLength` ahead of and behind the middle of its
 * wheels, which takes in its wheels and bumpers, then fading away to
 * nothing over `fade` more.
 */
export const KART_SHADOW = { halfWidth: 0.57, halfLength: 0.92, fade: 0.25 } as const;

/** How big a soft shadow is, as `KART_SHADOW` says a kart's is; the town's digger has one of its own size. */
export interface ShadowSize {
  readonly halfWidth: number;
  readonly halfLength: number;
  readonly fade: number;
}

/** How far ahead of a kart's middle the middle of its wheels is, where its soft shadow lies. */
export const WHEELS_MIDDLE = (KART_WHEELS.front.z + KART_WHEELS.rear.z) / 2;

/**
 * How dark a kart's soft shadow is, from 0 to 1, at a point of the flat
 * square it is drawn on: `u` across the kart and `v` along it, each from -1
 * at one edge of the square to 1 at the other.
 */
export function kartShade(u: number, v: number, size: ShadowSize = KART_SHADOW): number {
  const { halfWidth, halfLength, fade } = size;
  // How far past the dark middle the point is, in lengths of the fade, across the kart and along it.
  const across = Math.max(0, Math.abs(u) * (halfWidth + fade) - halfWidth) / fade;
  const along = Math.max(0, Math.abs(v) * (halfLength + fade) - halfLength) / fade;
  return 1 - smoothstep(0, 1, Math.hypot(across, along));
}

const shadowTurn = new THREE.Quaternion();
const shadowTipped = new THREE.Euler(0, 0, 0, "YXZ");
const shadowMiddle = new THREE.Vector3();
const shadowSize = new THREE.Vector3();

/**
 * Where the soft shadow of a kart drawn at `place` lies: the matrix that
 * puts a flat square two metres across, its corners at (±1, 0, ±1), on the
 * ground under the middle of the kart's wheels, just over anything painted
 * there, lying along the ground and turned the way the kart faces. Under a
 * kart in the air it stays on the ground, and is smaller the higher the
 * kart flies, as every soft shadow is. A shadow of another `size` lies
 * `middle` ahead of the middle of what casts it.
 */
export function kartShadow(place: Place, world: { support(x: number, z: number): number }, out: THREE.Matrix4, size: ShadowSize = KART_SHADOW, middle = WHEELS_MIDDLE): THREE.Matrix4 {
  const x = place.x + Math.sin(place.yaw) * middle;
  const z = place.z + Math.cos(place.yaw) * middle;
  const ground = groundUnder(place.x, place.z, place.yaw, world);
  shadowTurn.setFromEuler(shadowTipped.set(ground.pitch, place.yaw, ground.roll, "YXZ"));
  const smaller = blobSize(place.y - world.support(place.x, place.z));
  shadowSize.set((size.halfWidth + size.fade) * smaller, 1, (size.halfLength + size.fade) * smaller);
  return out.compose(shadowMiddle.set(x, ground.height + BLOB_SHADOW_LIFT, z), shadowTurn, shadowSize);
}

/** How far the front wheels turn with the steering hard over, in radians. */
export const WHEEL_LOCK = 0.45;

/**
 * How far the front wheels are turned about the upright for a steering from
 * -1 (left) to 1 (right): steering right turns them to the kart's right,
 * which is its -x side.
 */
export function wheelTurn(steer: number): number {
  return 0 - clamp(steer, -1, 1) * WHEEL_LOCK;
}

/**
 * How far round a wheel of this radius has rolled after `dt` seconds more at
 * `speed`: a whole turn for every time its rim's length goes by. Forward is a
 * turn about the axle that takes the top of the wheel towards the nose.
 */
export function rollWheel(turned: number, speed: number, dt: number, radius: number): number {
  return turned + (speed * dt) / radius;
}

function setGrip(grip: [number, number, number], x: number, y: number, z: number): void {
  grip[0] = x;
  grip[1] = y;
  grip[2] = z;
}

/** Sitting in his kart wherever it is drawn: on its seat, both paws on the grips of its handlebars, leaning with its wheels. */
export function carryInKart(place: Place, kart: Pick<Kart, "steer" | "speed">, out: CarryRuntime): CarryRuntime {
  const seat = seatOn(place, [0, KART_SEAT.y, KART_SEAT.z]);
  out.x = seat.x;
  out.y = seat.y;
  out.z = seat.z;
  out.yaw = seat.yaw;
  out.pitch = seat.pitch;
  out.roll = seat.roll;
  out.pose = "sit";
  out.steer = kart.steer;
  out.speed = kart.speed;
  const [x, y, z] = KART_HANDS;
  setGrip(out.grips[0], -x, y - KART_SEAT.y, z - KART_SEAT.z);
  setGrip(out.grips[1], x, y - KART_SEAT.y, z - KART_SEAT.z);
  return out;
}

/** What the chase camera needs of the place: the ground under it, and what stands on it. */
export interface ShotWorld {
  ground(x: number, z: number): number;
  obstacles: readonly Round[];
}

/**
 * The chase camera: this far behind the kart and this far above it, and at
 * least `clear` above the ground under the camera; looking at a point this
 * far ahead of the kart and this far above its wheels. It keeps `room` out
 * of anything solid behind the kart by coming in closer, but never nearer
 * than `nearest`, and for every metre it comes in it rises `rise`, to see over
 * the kart. Should it still be inside something there, it goes up to `over`
 * above the kart, to look down from above. Its heading turns after the
 * kart's at `turn` a second.
 */
export const CHASE_SHOT = {
  back: 5.2,
  up: 2.3,
  clear: 1.3,
  ahead: 3.5,
  lookUp: 0.9,
  room: 0.6,
  nearest: 2.2,
  rise: 0.35,
  over: 5,
  turn: 4,
} as const;

/**
 * The middle of a kart is this high over its wheels, and never further below
 * the middle of the picture than this, in radians. From close by and high up
 * it would be, and would sink out of the picture: there the camera looks at a
 * point nearer to it.
 */
const KEPT = { high: 0.6, below: 0.3 } as const;

/** For parking: higher up and further back, looking down near the kart, so the lines of the bays round it show. */
export const PARK_SHOT: { readonly [key in keyof typeof CHASE_SHOT]: number } = { ...CHASE_SHOT, back: 6.4, up: 4.6, ahead: 1.5, lookUp: 0 };

/** For driving at Arlo's skittles, from the start line too: far enough back and high enough up that all of them show above Milo's ears. */
export const SKITTLE_SHOT: { readonly [key in keyof typeof CHASE_SHOT]: number } = { ...CHASE_SHOT, back: 6, up: 3.6, ahead: 4, lookUp: 1 };

/**
 * How far to the left of the way he goes the camera looks while Milo drives
 * at the skittles. The leftmost of them shows up to `side` half heights of
 * the screen left of the middle. On nearly every screen that is clear of
 * Arlo's card; on the smallest phones the card comes to the middle, and the
 * camera turns just enough to bring them out from under it, but never by more
 * than `most`: the kart must not come under the pedals.
 */
const PAST_THE_CARD = { side: 0.34, most: 0.1 } as const;

export function pastTheCard(width: number, height: number): number {
  const aspect = width / height;
  const under = stageOf(width, height).left * aspect + PAST_THE_CARD.side;
  return under <= 0 ? 0 : Math.min(PAST_THE_CARD.most, Math.atan(under * Math.tan((viewAngle(aspect) * Math.PI) / 360)));
}

/** Turns where a shot looks to the left by this much, from the same place. */
export function lookAside(shot: ShotRuntime, by: number): ShotRuntime {
  const [toX, toZ] = [shot.lookX - shot.x, shot.lookZ - shot.z];
  shot.lookX = shot.x + toX * Math.cos(by) + toZ * Math.sin(by);
  shot.lookZ = shot.z + toZ * Math.cos(by) - toX * Math.sin(by);
  return shot;
}

/** How fast looks fast: at top speed the camera is this much further back and its lens this much wider, in degrees, and a kart leans this far into its bends. */
export const FAST = { back: 1, wider: 5, lean: (4 * Math.PI) / 180 } as const;

/** What share of its top speed something goes at, from 0 to 1; backwards is nothing. For a player who asks for less motion (`calm`), always nothing. */
export const fastShare = (speed: number, top: number, calm: boolean): number => (calm ? 0 : clamp(speed / top, 0, 1));

/** Leans a kart drawn at `place` into the bend it is steering round, going at `fast` of its top speed, up on its outer wheels: the inner ones stay on the ground. */
export function leanIntoBend(place: Place, steer: number, fast: number): Place {
  // Right side down is above 0, and so is steering right.
  const lean = clamp(steer, -1, 1) * fast * FAST.lean;
  place.roll += lean;
  place.y += (TRACK / 2) * Math.sin(Math.abs(lean));
  return place;
}

export function chaseShot(
  kart: Point3,
  heading: number,
  world: ShotWorld,
  out: ShotRuntime,
  frame: { readonly [key in keyof typeof CHASE_SHOT]: number } = CHASE_SHOT,
  /** How fast it goes, as a share of its top speed (see `fastShare`). */
  fast = 0,
): ShotRuntime {
  const aheadX = Math.sin(heading);
  const aheadZ = Math.cos(heading);
  // How far back the camera can go before something solid is in the way behind the kart.
  const whole = frame.back + fast * FAST.back;
  let back = whole;
  for (const round of world.obstacles) {
    const dx = round.x - kart.x;
    const dz = round.z - kart.z;
    const behind = -(dx * aheadX + dz * aheadZ);
    const reach = round.reach + frame.room;
    if (behind <= 0 || behind - reach >= back) continue;
    const across = Math.abs(dx * aheadZ - dz * aheadX);
    if (across >= reach) continue;
    back = Math.min(back, behind - Math.sqrt(reach * reach - across * across));
  }
  back = Math.max(back, frame.nearest);
  out.x = kart.x - aheadX * back;
  out.z = kart.z - aheadZ * back;
  out.y = Math.max(kart.y + frame.up + (whole - back) * frame.rise, world.ground(out.x, out.z) + frame.clear);
  for (const round of world.obstacles) {
    if (Math.hypot(out.x - round.x, out.z - round.z) < round.reach) {
      out.y = Math.max(out.y, kart.y + frame.over);
      break;
    }
  }
  const down = Math.atan2(out.y - kart.y - KEPT.high, back) - KEPT.below;
  const ahead = down > 0 ? Math.min(frame.ahead, (out.y - kart.y - frame.lookUp) / Math.tan(down) - back) : frame.ahead;
  out.lookX = kart.x + aheadX * ahead;
  out.lookY = kart.y + frame.lookUp;
  out.lookZ = kart.z + aheadZ * ahead;
  out.wider = fast * FAST.wider;
  return out;
}

/**
 * The Long Jump, watched from the side it is set out to be seen from: from
 * `out` south of the middle line of the strip and `up` over its level ground,
 * looking straight across at a point `lookUp` over the ground and `beyond`
 * past the middle line. Along the strip the camera keeps level with the
 * kart, `lead` further on towards the ramp and the pads; never more than
 * `margin` past the start lines at one end, nor past the pads at the other.
 * The camera glides after where it is to be, and so falls behind a kart on
 * the move by as far as the kart goes while the glide closes most of the gap:
 * both where it is and where it looks are set ahead of a moving kart by just
 * that much, so that they stay level with it as it goes. While a pad is shown
 * (see `padGlance`), it is `glance` of the way from there to that pad.
 */
export const JUMP_SHOT = { out: 10, up: 4.2, lookUp: 1.6, beyond: 1, lead: 1, margin: 6 } as const;

export function jumpShot(kart: Pick<Kart, "x" | "yaw" | "speed">, course: JumpCourse, out: ShotRuntime, pad = 0, glance = 0): ShotRuntime {
  const first = Math.min(...course.lines) - JUMP_SHOT.margin;
  const last = Math.max(...course.pads) + JUMP_SHOT.margin;
  const going = Math.sin(kart.yaw) * kart.speed;
  const level = (glide: number) => {
    const by = clamp(kart.x + JUMP_SHOT.lead + going / glide, first, last);
    return by + (course.pads[pad] - by) * glance;
  };
  out.x = level(SHOT_DAMP.position);
  out.y = course.ground + JUMP_SHOT.up;
  out.z = course.z + JUMP_SHOT.out;
  out.lookX = level(SHOT_DAMP.look);
  out.lookY = course.ground + JUMP_SHOT.lookUp;
  out.lookZ = course.z - JUMP_SHOT.beyond;
  return out;
}

/**
 * How the camera at Kart Skittles shows the skittles while a question about
 * them is asked: straight down the lane, tipped `pitch` radians down from over
 * it behind them, from as near as it can be for every one, standing or fallen,
 * to be in the part of the screen that is free: beside Arlo's card and his
 * words on a screen wider than high, and under them on one held upright (see
 * `stageOf`), and over his answers. A child counts what is there to be seen,
 * so not one may be under anything. It frames them where they were stood up,
 * with room for each to lie down: `lies` to either side and beyond. So it
 * holds still as they fall.
 */
export const COUNT_SHOT = { pitch: 0.61, stands: 0.3, lies: 1.4, beyond: 0.8 } as const;

/** Arlo's answers at the foot of the screen, in pixels: as big as `hud.css` makes them (`.answers__pick`), and what is kept clear under and over them. */
const ANSWERS = { least: 76, most: 100, wide: 0.25, high: 0.22, room: 38 } as const;

function countStage(width: number, height: number): Stage {
  const { least, most, wide, high, room } = ANSWERS;
  return stageOver(width, height, clamp(Math.min(width * wide, height * high), least, most) + room);
}

export function skittleShot(pins: readonly Pick<Skittle, "x" | "z">[], course: SkittleCourse, width: number, height: number, out: ShotRuntime): ShotRuntime {
  const { start } = course;
  // Down the lane, and across it to the right.
  const downX = Math.sin(start.yaw);
  const downZ = Math.cos(start.yaw);
  const { stands, lies, beyond } = COUNT_SHOT;
  const played: Point3[] = [];
  for (const pin of pins) {
    const y = course.world.support(pin.x, pin.z);
    const spot = (along: number, across: number, up: number) => played.push({ x: pin.x + downX * along - downZ * across, y: y + up, z: pin.z + downZ * along + downX * across });
    spot(-stands, 0, 0);
    for (const side of [-1, 1]) {
      spot(0, side * stands, SKITTLE.height);
      spot(stands, side * lies, stands);
    }
    spot(beyond, 0, SKITTLE.height);
  }
  const stage = countStage(width, height);
  const { pitch } = COUNT_SHOT;
  return stageShot(played, [], width / height, stage, { yaw: start.yaw + turnFor(stage, width / height, pitch), pitch }, out);
}

/**
 * Park It!'s camera while the kart stands still: high over the apron, looking
 * up the bays the way a kart drives into them and tipped `pitch` down, at the
 * middle of the numbers painted on their floors. It stands back just far
 * enough for every one of them to be in the clear on a screen of this shape:
 * within `across` of its sides, under `top` (where the friend's words end)
 * and over `bottom` (where the buttons at its foot begin), in the screen's
 * own measure, from -1 at its foot to 1 at its top. It is shown as a game
 * begins and as each new sum is asked, and whenever the kart has stood still
 * for `stand` seconds; never while the kart moves at `moving` or faster.
 */
export const ROW_SHOT = { pitch: 0.85, across: 0.88, top: 0.26, bottom: -0.38, stand: 1.2, moving: 0.3 } as const;

export function bayRowShot(course: ParkCourse, aspect: number, out: ShotRuntime): ShotRuntime {
  const yaw = course.bays[0].yaw;
  const level = Math.cos(ROW_SHOT.pitch);
  // Up the bays, on the level; the way the camera looks; to its right; and up the screen.
  const inX = Math.sin(yaw);
  const inZ = Math.cos(yaw);
  const look = { x: inX * level, y: -Math.sin(ROW_SHOT.pitch), z: inZ * level };
  const right = { x: -inZ, z: inX };
  const up = { x: -right.z * look.y, y: right.z * look.x - right.x * look.z, z: right.x * look.y };

  // The corners of the patch of paint on the floor of every bay.
  const patches: [number, number, number][] = [];
  for (const bay of course.bays) {
    const y = course.world.support(bay.x, bay.z) + BAY_FLOOR_RISE;
    const bayIn = { x: Math.sin(bay.yaw), z: Math.cos(bay.yaw) };
    for (const along of [-BAY_FLOOR.length / 2, BAY_FLOOR.length / 2]) {
      for (const side of [-BAY_FLOOR.width / 2, BAY_FLOOR.width / 2]) {
        patches.push([bay.x + bayIn.x * along - bayIn.z * side, y, bay.z + bayIn.z * along + bayIn.x * side]);
      }
    }
  }

  // Looking at the middle of them: halfway between the nearest and the furthest up the bays, the leftmost and the rightmost, the lowest and the highest.
  let near = Infinity;
  let far = -Infinity;
  let left = Infinity;
  let rightmost = -Infinity;
  let low = Infinity;
  let high = -Infinity;
  for (const [x, y, z] of patches) {
    const along = x * inX + z * inZ;
    const across = x * right.x + z * right.z;
    near = Math.min(near, along);
    far = Math.max(far, along);
    left = Math.min(left, across);
    rightmost = Math.max(rightmost, across);
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  const along = (near + far) / 2;
  const across = (left + rightmost) / 2;
  out.lookX = inX * along + right.x * across;
  out.lookY = (low + high) / 2;
  out.lookZ = inZ * along + right.z * across;

  // Back just far enough for every corner to be in the clear: a corner as far to the side as it is ahead of the camera, times the share of the view it may take.
  const tall = Math.tan((viewAngle(aspect) * Math.PI) / 360);
  const wide = tall * aspect;
  let distance = 0;
  for (const [x, y, z] of patches) {
    const dx = x - out.lookX;
    const dy = y - out.lookY;
    const dz = z - out.lookZ;
    const ahead = dx * look.x + dy * look.y + dz * look.z;
    const side = dx * right.x + dz * right.z;
    const rise = dx * up.x + dy * up.y + dz * up.z;
    distance = Math.max(distance, Math.abs(side) / (ROW_SHOT.across * wide) - ahead);
    distance = Math.max(distance, rise > 0 ? rise / (ROW_SHOT.top * tall) - ahead : -rise / (-ROW_SHOT.bottom * tall) - ahead);
  }
  out.x = out.lookX - look.x * distance;
  out.y = out.lookY - look.y * distance;
  out.z = out.lookZ - look.z * distance;
  return out;
}

/** Whether Park It!'s camera shows the row of bays: never while the kart moves; as a game begins or a new sum is asked, and once the kart has stood still a moment. */
export function showsBayRow(state: Pick<ParkState, "kart" | "still" | "played" | "since">): boolean {
  if (Math.abs(state.kart.speed) >= ROW_SHOT.moving) return false;
  return state.still >= ROW_SHOT.stand || state.played - state.since < ROW_SHOT.stand;
}

/** Nobody drives, rides or flies further than this from one frame to the next, not even on a slow device. */
const DRIVEN = 4;

/**
 * Whether somebody has been put where they are since the frame before, as when a round begins, instead of getting there by
 * themselves. The camera then cuts to them: swinging round after them, it would whip the picture round.
 */
export function wasPut(before: Readonly<Point2> | null, here: Readonly<Point2>): boolean {
  return before === null || Math.hypot(here.x - before.x, here.z - before.z) > DRIVEN;
}

/** The chase camera's heading, turned a little further after the kart's: the short way round. */
export function followHeading(heading: number, yaw: number, dt: number): number {
  return dampAngle(heading, yaw, CHASE_SHOT.turn, dt);
}

/**
 * Riding, as it is drawn: what the rules say of Domino and of the friends'
 * ponies made into how each goes and stands, Milo's seat on her back, the
 * camera that rides along behind, and the apple she is given afterwards.
 */
import { angleDelta, clamp, expDamp, smoothstep } from "@/game/core/math";
import { riderPose, type GallopState } from "@/game/logic/gallopRace";
import type { Kart } from "@/game/logic/kart";
import { stepOver, THANKS, type Hurdle, type Pony } from "@/game/logic/pony";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { hurdlesInRound, supportHeight, tallRounds } from "@/game/world/castle/layout";
import type { Point2 } from "@/game/world/types";
import { CHASE_SHOT, chaseShot, followHeading, wasPut } from "../canyon/drive";
import { localPoint, placePoint, seatOn, type Place } from "../peaks/rides";
import { HANDLE } from "./ponies";
import { PONY_RIG, newLook, newPose, ponyBody, ponyPose, stepLook, type PonyHow, type PonyLook, type PonyPose } from "./ponyPose";

// ---------------------------------------------------------------------------
// How the ponies go
// ---------------------------------------------------------------------------

/** How far before and behind her middle the ground is felt for. */
const FEEL = 0.55;

/** How steeply the ground rises the way she faces, with a jump she is stepping over. */
function slopeUnder(x: number, z: number, yaw: number, over: Hurdle | null): number {
  const height = (d: number) => {
    const [px, pz] = [x + Math.sin(yaw) * d, z + Math.cos(yaw) * d];
    return supportHeight(px, pz) + (over ? stepOver(over, px, pz) : 0);
  };
  return (height(FEEL) - height(-FEEL)) / (2 * FEEL);
}

/** Domino as the rules have her. `alert` keeps her head up: a race is about to begin, or Milo is on her back. `look` is how far round she looks at him. */
export function dominoHow({ kart, mind }: Pony, alert = false, look = 0): PonyHow {
  const { leap, over } = mind;
  return {
    gait: mind.gait,
    speed: kart.speed,
    stride: mind.stride,
    leap: leap ? clamp(leap.time / leap.takes, 0, 1) : null,
    hop: leap !== null && leap.hurdle === null,
    over: over !== null,
    yaw: kart.yaw,
    slope: slopeUnder(kart.x, kart.z, kart.yaw, over),
    alert,
    look,
    shies: kart.soaked !== undefined,
  };
}

const NOTICE = {
  /** How near Milo comes before she looks up at him, and how long she watches him before she goes back to the grass. */
  near: 5,
  long: 7,
  /** The turn that brings her head all the way round, and how far behind her somebody is whom she does not look for over her tail. */
  round: 1.45,
  behind: 2.5,
} as const;

/** How far round she looks to see somebody, from -1 to 1: to her left, which is her +x side, above 0. */
export function lookAt(her: { x: number; z: number; yaw: number }, who: { x: number; z: number }): number {
  const round = angleDelta(her.yaw, Math.atan2(who.x - her.x, who.z - her.z));
  return Math.abs(round) > NOTICE.behind ? 0 : clamp(round / NOTICE.round, -1, 1);
}

/** Since when Milo has been near her, or null while he is not. */
export interface Noticed {
  since: number | null;
}

export const newNotice = (): Noticed => ({ since: null });

/** How far round she looks at Milo when he comes up to her on foot; null while he is not near, or has been about for a while. */
export function notice(seen: Noticed, her: { x: number; z: number; yaw: number }, milo: { x: number; z: number }, now: number): number | null {
  if (Math.hypot(milo.x - her.x, milo.z - her.z) > NOTICE.near) {
    seen.since = null;
    return null;
  }
  seen.since ??= now;
  return now - seen.since < NOTICE.long ? lookAt(her, milo) : null;
}

/** One of the friends' ponies as the Gallop has it. While they wait for the word they nibble the grass. */
export function friendHow(race: GallopState, index: number): PonyHow {
  const { gait, speed, stride } = race.riders[index];
  const { x, z, yaw, leap, lift } = riderPose(race, index);
  const over = leap === null && lift > 0.02 ? (hurdlesInRound(race.round - 1).find((h) => stepOver(h, x, z) > 0) ?? null) : null;
  return { gait, speed, stride, leap, hop: false, over: over !== null, yaw, slope: slopeUnder(x, z, yaw, over), alert: race.phase !== "ready" };
}

/** A pony as she is drawn: how she looked a moment ago, how she holds herself now, and where her body is. */
export interface DrawnPony {
  look: PonyLook;
  pose: PonyPose;
  /** Her body, tipped and leaning: everything on her is placed on this. */
  place: Place;
  /** The ground under her middle, or as high over it as she is. */
  at: { x: number; y: number; z: number; yaw: number };
  /** Whether she has been drawn before. */
  seen: boolean;
}

/** How big a pony's soft shadow is: along her body, and hardly wider than she is. */
export const PONY_SHADOW = { halfWidth: 0.24, halfLength: 0.62, fade: 0.34 } as const;

export function newDrawnPony(since = 0): DrawnPony {
  return { look: newLook(since), pose: newPose(), place: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }, at: { x: 0, y: 0, z: 0, yaw: 0 }, seen: false };
}

/** Further than this in one frame, and she has not gone there but been put there. */
const PUT = 3;

/** Moves a drawn pony on by `dt` seconds to where the rules have her now. `munch` is how hard she eats what she has been given. */
export function movePony(drawn: DrawnPony, to: { x: number; y: number; z: number; yaw: number }, how: PonyHow, dt: number, munch = 0): DrawnPony {
  const { look, pose, place, at } = drawn;
  if (!drawn.seen || Math.hypot(to.x - at.x, to.z - at.z) > PUT) {
    Object.assign(look, newLook(look.time));
    look.mix.stand = 0;
    look.mix[how.gait] = 1;
    look.tip = how.leap === null ? -Math.atan(how.slope) : 0;
    drawn.seen = true;
  }
  at.x = to.x;
  at.y = to.y;
  at.z = to.z;
  at.yaw = to.yaw;
  stepLook(look, how, dt);
  ponyPose({ mix: look.mix, stride: how.stride, leap: how.leap, hop: how.hop, over: how.over, graze: look.graze, time: look.time, munch, turn: look.turn + look.shake, toss: look.toss }, pose);
  ponyBody(at, look, pose, place);
  return drawn;
}

// ---------------------------------------------------------------------------
// Milo on her back
// ---------------------------------------------------------------------------

/** What share of her tipping whoever rides her makes up for by sitting up. */
export const SITS_UP = 0.45;

/** Milo in the saddle, sitting up as she tips and rising with her stride, with his paws on the handle. */
export function carryOnPony({ place, pose }: DrawnPony, speed: number, out: CarryRuntime): CarryRuntime {
  const [x, y, z] = PONY_RIG.seat;
  const seat = seatOn(place, [x, y + pose.sit, z]);
  seat.pitch -= pose.pitch * SITS_UP;
  out.x = seat.x;
  out.y = seat.y;
  out.z = seat.z;
  out.yaw = seat.yaw;
  out.pitch = seat.pitch;
  out.roll = seat.roll;
  out.pose = "ride";
  out.steer = 0;
  out.speed = speed;
  for (const [i, side] of [-1, 1].entries()) {
    const grip = localPoint(seat, placePoint(place, [side * HANDLE[0], HANDLE[1], HANDLE[2]]));
    out.grips[i][0] = grip[0];
    out.grips[i][1] = grip[1];
    out.grips[i][2] = grip[2];
  }
  return out;
}

// ---------------------------------------------------------------------------
// The camera
// ---------------------------------------------------------------------------

/** Behind Domino and high enough to see over Milo's ears, looking ahead to the next jump. */
export const RIDE_SHOT: { readonly [key in keyof typeof CHASE_SHOT]: number } = { ...CHASE_SHOT, back: 5.8, up: 3.1, ahead: 5, lookUp: 1, clear: 1.4, nearest: 2.6 };
/** In the riding meadow, from higher up: the sheds, fences and trees an order names are all round. */
export const MEADOW_SHOT: typeof RIDE_SHOT = { ...RIDE_SHOT, back: 7.4, up: 4.6, ahead: 4, lookUp: 0.6 };

const EYE = {
  /** What share of her leap the camera goes up with, and how quickly it follows her up and down. */
  leap: 0.4,
  height: 5,
} as const;

/** What the camera remembers from one frame to the next: where she was and how high, and which way it looks. */
export interface RideEye {
  last: Point2 | null;
  heading: number;
  height: number;
  /** Whether she has been put where she is in this frame, as when a round begins, instead of riding there: then the camera cuts to her. */
  put: boolean;
}

export const newRideEye = (): RideEye => ({ last: null, heading: 0, height: 0, put: true });

let tall: { ground: typeof supportHeight; obstacles: ReturnType<typeof tallRounds> } | null = null;

/** The camera riding along behind her: it turns after her, comes in closer before it goes into a wall, and goes over ground and jumps smoothly, never with her stride. */
export function rideShot(kart: Pick<Kart, "x" | "y" | "z" | "yaw">, eye: RideEye, dt: number, out: ShotRuntime, frame = RIDE_SHOT, fast = 0): ShotRuntime {
  tall ??= { ground: supportHeight, obstacles: tallRounds() };
  const ground = supportHeight(kart.x, kart.z);
  const height = ground + Math.max(0, kart.y - ground) * EYE.leap;
  eye.put = wasPut(eye.last, kart);
  eye.last = { x: kart.x, z: kart.z };
  if (eye.put) {
    eye.heading = kart.yaw;
    eye.height = height;
  } else {
    eye.heading = followHeading(eye.heading, kart.yaw, dt);
    eye.height = expDamp(eye.height, height, EYE.height, dt);
  }
  return chaseShot({ x: kart.x, y: eye.height, z: kart.z }, eye.heading, tall, out, frame, fast);
}

// ---------------------------------------------------------------------------
// A pat and an apple
// ---------------------------------------------------------------------------

/** When Milo is down she is given an apple: how long it all takes, when she bites it, and when the hearts go up. */
export const TREAT = { lasts: 3.6, bites: THANKS.bites, sizes: [1, 0.78, 0.5, 0], hearts: [0.5, 1.7], heart: 1.5 } as const;

export interface Treat {
  /** How much of the apple is left. */
  apple: number;
  /** How hard she munches. */
  munch: number;
  /** The hearts over her: how big each is, and how far up it has gone, from 0 to 1. */
  hearts: { size: number; up: number }[];
}

/** The apple and the hearts, `since` seconds after Milo got down; null before and once it is over. */
export function treatAt(since: number): Treat | null {
  if (since < 0 || since > TREAT.lasts) return null;
  const bites = TREAT.bites.filter((bite) => since >= bite).length;
  return {
    apple: TREAT.sizes[bites],
    munch: smoothstep(0.1, 0.5, since) * (1 - smoothstep(TREAT.lasts - 0.5, TREAT.lasts, since)),
    hearts: TREAT.hearts.map((from) => {
      const up = clamp((since - from) / TREAT.heart, 0, 1);
      return { up, size: since < from ? 0 : smoothstep(0, 0.2, up) * (1 - smoothstep(0.7, 1, up)) };
    }),
  };
}

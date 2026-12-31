/**
 * How the planes of Skylark Airfield are drawn as they go: turned about their
 * middle as they climb, lean and loop, standing on their wheels on whatever is
 * under these, and floating on the sea; how Milo sits in his; where the camera
 * flies behind him; and the propeller and the soft shadow that go with every
 * plane. All of it is worked out from what the rules say, with the measures the
 * plane is modelled with, so that he always sits exactly in his seat. The
 * camera follows where the rules have her, and not the loop she is drawn in:
 * the picture never leans and never goes round with her.
 */
import * as THREE from "three";
import { clamp, expDamp, lerp, smoothstep, TAU } from "@/game/core/math";
import { AIRFIELD_SKY } from "@/game/logic/airfieldSite";
import { shadowFloor } from "@/game/logic/aloft";
import { leanOf, PLANE, planePose, roundLoop, type Hall, type Plane, type PlanePose } from "@/game/logic/plane";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { WORLD } from "@/game/world/airfield/config";
import { PARKED_PLANES, type AirfieldFriendId } from "@/game/world/airfield/layout";
import type { Point2 } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { CHASE_SHOT, chaseShot, wasPut } from "../canyon/drive";
import { placePoint, seatOn, type Place } from "../peaks/rides";
import { LEGS, PLANE_HANDS, PLANE_SEAT, PLANE_WHEELS } from "./planes";

/** How high her middle is over her wheels: she turns about it, as anything in the air does. */
export const MIDDLE = 0.9;

/** Puts her where a pose has her: her middle over where her wheels would be if she were level. */
function turnedAbout(pose: PlanePose, pitch: number, roll: number, out: Place): Place {
  out.x = pose.x;
  out.y = pose.y + MIDDLE;
  out.z = pose.z;
  out.yaw = pose.yaw;
  out.pitch = pitch;
  out.roll = roll;
  placePoint(out, [0, -MIDDLE, 0], out);
  return out;
}

/** Where a friend's plane is drawn, from where the race has it. A nose that is up is a pitch below nothing here. */
export const riderPlace = (pose: PlanePose, out: Place): Place => turnedAbout(pose, -pose.pitch, pose.lean, out);

// ---------------------------------------------------------------------------
// On the ground and on the water
// ---------------------------------------------------------------------------

/** How she lies on the ground or the air under her, eased from moment to moment: her nose and her right side down above nothing, how far of that is for the turn she is in, and how far down in the water she is. */
export interface Bearing {
  pitch: number;
  roll: number;
  lean: number;
  sunk: number;
}
export const newBearing = (): Bearing => ({ pitch: 0, roll: 0, lean: 0, sunk: 0 });

/** What she floats on: how deep it is at a place, and nothing on land. */
export const SEA = {
  deep: (x: number, z: number) => (AIRFIELD_SKY.water!(x, z) ? WORLD.seaLevel - getWorld("airfield").groundHeight(x, z) : 0),
} as const;

/** How far down in the water her floats lie, and how quickly she takes to it. */
const FLOATS = { sunk: 0.19, soon: 3 } as const;
/** How soon she lies along what is under her wheels, how soon she points up and down in the air, and how soon she leans into a turn. */
const SETTLES = { ground: 9, air: 6, lean: 8 } as const;
/** How she rocks on the sea: how far up and down, and to the front and the side, and how quickly each. */
const ROCK = { high: 0.03, highEvery: 1.7, pitch: 0.018, pitchEvery: 1.13, roll: 0.026, rollEvery: 1.43 } as const;

/** Across from wheel to wheel, and along from the back ones to the front ones. */
const [FRONT, REAR] = [Math.max(...PLANE_WHEELS.map(([, , z]) => z)), Math.min(...PLANE_WHEELS.map(([, , z]) => z))];
const BESIDE = Math.max(...PLANE_WHEELS.map(([x]) => x));

/** The ground under her wheels, as a tilt. */
function tiltOf({ x, z, yaw }: Pick<Plane, "x" | "z" | "yaw">): { pitch: number; roll: number } {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const at = (across: number, along: number) => AIRFIELD_SKY.roads.support(x + across * cos + along * sin, z - across * sin + along * cos);
  const [frontLeft, frontRight, rearLeft, rearRight] = [at(BESIDE, FRONT), at(-BESIDE, FRONT), at(BESIDE, REAR), at(-BESIDE, REAR)];
  return {
    pitch: Math.atan2((rearLeft + rearRight - frontLeft - frontRight) / 2, FRONT - REAR),
    roll: Math.atan2((frontLeft + rearLeft - frontRight - rearRight) / 2, 2 * BESIDE),
  };
}

/** Where a friend's plane stands about while nobody flies it. */
export const parkedPlace = (id: AirfieldFriendId): Place => standsAt(PARKED_PLANES.find((plane) => plane.id === id)!);

/** How a plane stands at a spot: with its three wheels on the ground. */
export function standsAt({ x, z, yaw }: Point2 & { yaw: number }): Place {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const [front, right, left] = LEGS.map(([across, along]) => AIRFIELD_SKY.roads.support(x + across * cos + along * sin, z - across * sin + along * cos));
  const [[, ahead], [beside, behind]] = LEGS;
  const pitch = Math.atan2((right + left) / 2 - front, ahead - behind);
  const y = (right + left) / 2 - behind * Math.tan(-pitch);
  return { x, y, z, yaw, pitch, roll: Math.atan2(right - left, 2 * beside) };
}

/** Moves her bearing on by `dt` seconds to how she should lie now; straight to it when `snap` is set. */
export function easeBearing(bearing: Bearing, plane: Plane, now: number, dt: number, snap: boolean): Bearing {
  const tilt = plane.airborne ? { pitch: roundLoop(plane) - planePose(plane).pitch, roll: 0 } : tiltOf(plane);
  const deep = plane.airborne ? 0 : Math.min(FLOATS.sunk, SEA.deep(plane.x, plane.z));
  const soon = plane.airborne ? SETTLES.air : SETTLES.ground;
  bearing.pitch = snap ? tilt.pitch : expDamp(bearing.pitch, tilt.pitch, soon, dt);
  bearing.roll = snap ? tilt.roll : expDamp(bearing.roll, tilt.roll, soon, dt);
  bearing.lean = snap ? leanOf(plane) : expDamp(bearing.lean, leanOf(plane), SETTLES.lean, dt);
  bearing.sunk = snap ? deep : expDamp(bearing.sunk, deep, FLOATS.soon, dt);
  return bearing;
}

/** Where Milo's plane is drawn, bearing as she does: she rocks as far as she is down in the water. */
export function planePlace(plane: Plane, { pitch, roll, lean, sunk }: Bearing, now: number, out: Place): Place {
  const pose = planePose(plane);
  /** The waggle of her wings is shown as the rules have it. */
  const side = pose.lean - leanOf(plane) + lean + roll;
  const afloat = sunk / FLOATS.sunk;
  pose.y += afloat * ROCK.high * Math.sin(now * ROCK.highEvery) - sunk;
  return turnedAbout(pose, pitch - roundLoop(plane) + afloat * ROCK.pitch * Math.sin(now * ROCK.pitchEvery), side + afloat * ROCK.roll * Math.sin(now * ROCK.rollEvery + 1), out);
}

/** Milo's plane from one frame to the next. She eases into every turn and out of it, and lies as she should at once where she has been put for the next round. */
export class Ridden {
  /** Whether she has been put where she is in this frame, instead of flying there. */
  put = true;
  private readonly bearing = newBearing();
  /** Where the rules had her last. She is drawn somewhere else than that in a loop, metres above it and behind. */
  private last: Point2 | null = null;

  /** Moves her on to where the rules have her `now`, `dt` seconds later, and says where she is drawn. */
  go(plane: Plane, now: number, dt: number, out: Place): Place {
    this.put = wasPut(this.last, plane);
    this.last = { x: plane.x, z: plane.z };
    return planePlace(plane, easeBearing(this.bearing, plane, now, dt, this.put), now, out);
  }

  /** She is not there just now: wherever she is next, she has been put there. */
  gone(): void {
    this.last = null;
  }
}

/** Milo in his plane, wherever she is drawn, and however many times as big: on her seat, a paw on each grip, leaning with the wheel. */
export function carryInPlane(place: Place, plane: Pick<Plane, "steer" | "speed">, out: CarryRuntime, size = 1): CarryRuntime {
  Object.assign(out, seatOn(place, [0, PLANE_SEAT.y * size, PLANE_SEAT.z * size]));
  out.size = size;
  out.pose = "sit";
  out.steer = plane.steer;
  out.speed = plane.speed;
  for (const [i, side] of [-1, 1].entries()) {
    out.grips[i][0] = side * PLANE_HANDS[0];
    out.grips[i][1] = PLANE_HANDS[1] - PLANE_SEAT.y;
    out.grips[i][2] = PLANE_HANDS[2] - PLANE_SEAT.z;
  }
  return out;
}

// ---------------------------------------------------------------------------
// The propeller
// ---------------------------------------------------------------------------

/** How far a propeller has turned, in radians, and how fast it turns just now, in turns a second. */
export interface Whirl {
  turned: number;
  rate: number;
}

/**
 * How fast a propeller turns, in turns a second: with somebody at the stick,
 * and flat out. Really it would be far quicker, and would flicker: its three
 * blades never go by more than three times a second, and a soft disc before
 * them, which shows between the two last rates here, tells how quick it is.
 */
const TURNS = { idle: 0.45, flying: 0.95, soon: 2.2, disc: [0.5, 0.88] } as const;
/** How a propeller stands that does not turn. */
const RESTS = 0.35;

export const newWhirl = (): Whirl => ({ turned: RESTS, rate: 0 });

/** Turns a propeller on by `dt` seconds, for a plane that goes so fast, with somebody at the stick or not. */
export function whirl(spin: Whirl, speed: number, running: boolean, dt: number): Whirl {
  const wanted = running ? TURNS.idle + (TURNS.flying - TURNS.idle) * clamp(Math.abs(speed) / PLANE.fly, 0, 1) : 0;
  spin.rate = expDamp(spin.rate, wanted, TURNS.soon, dt);
  if (!running && spin.rate < 0.02) spin.rate = 0;
  spin.turned += spin.rate * TAU * dt;
  return spin;
}

/** How far round its blades are drawn: for whoever wants less motion they stand still behind the disc. */
export const blade = ({ turned }: Whirl, calm: boolean): number => (calm ? RESTS : turned % TAU);
/** How much of the soft disc shows, from 0 to 1. */
export const discOf = ({ rate }: Whirl): number => smoothstep(TURNS.disc[0], TURNS.disc[1], rate);

/** How much there is to see of the disc at a point of the square it is drawn on, from 0 to 1: clear in the middle, and most where the painted ends of the blades go round. */
export function discShade(u: number, v: number): number {
  const far = Math.hypot(u, v);
  const cloth = 0.2 * smoothstep(0.08, 0.3, far) + 0.16 * smoothstep(0.76, 0.84, far);
  return cloth * (1 - smoothstep(0.93, 0.99, far));
}

// ---------------------------------------------------------------------------
// The camera
// ---------------------------------------------------------------------------

/** The camera behind her: it looks far ahead, where she will be, and gliding after her it falls back by a quarter of a second of her way besides. */
export const FLY_SHOT: { readonly [key in keyof typeof CHASE_SHOT]: number } = { ...CHASE_SHOT, back: 5, up: 2.9, clear: 1.7, ahead: 9, lookUp: 0.9 };
/** On a phone held upright it stands further off, so that both her wings are in the picture. */
const UPRIGHT = { back: 2.6, up: 1 } as const;
/** How far it looks up or down with her, in metres for every metre a second she climbs or sinks with the pedals. */
const CLIMBING = 0.3;
/**
 * What it does for a loop, so that she never leaves the picture: how much
 * further back it goes, and how much higher it stands and looks. The three
 * shares of the loop say when: it is on its way out until the first, stays
 * till the second, and is on its way home till the last, well before her, for
 * it glides and she does not.
 */
const LOOPING = { back: 5.9, up: 0.9, look: 8, out: 0.33, stays: 0.48, home: 0.78 } as const;

const BEHIND = { ground: (x: number, z: number) => AIRFIELD_SKY.roads.support(x, z), obstacles: [] };

/** Where the camera is to be, behind her and looking the way `heading` says. */
export function flyShot(plane: Plane, heading: number, aspect: number, out: ShotRuntime): ShotRuntime {
  const upright = aspect < 1 ? 1 : 0;
  const looping = smoothstep(0, LOOPING.out, plane.loop) * (1 - smoothstep(LOOPING.stays, LOOPING.home, plane.loop));
  const frame = { ...FLY_SHOT, back: FLY_SHOT.back + upright * UPRIGHT.back + looping * LOOPING.back, up: FLY_SHOT.up + upright * UPRIGHT.up + looping * LOOPING.up };
  chaseShot(plane, heading, BEHIND, out, frame);
  if (plane.airborne) out.lookY += clamp(plane.lift, -PLANE.down, PLANE.up) * CLIMBING + looping * LOOPING.look;
  return out;
}

/** How far off a hangar's lining the camera keeps, how quickly it may go out from there once it is through the door, and how it is let go as she flies higher than she could inside. */
const LINING = { off: 0.9, out: 1, inside: 1.75, over: 6 } as const;

/** How far the camera may be from the middle line of a hangar's floor. */
function roomFor(shot: ShotRuntime, plane: Pick<Plane, "x" | "y" | "z">, hall: Hall): number {
  const before = Math.max(0, Math.abs(shot.x - hall.x) - hall.halfLength);
  const hers = Math.hypot(plane.z - hall.z, plane.y + MIDDLE - hall.floor);
  const gone = Math.max(0, Math.abs(plane.x - hall.x) - hall.halfLength - 12);
  return hall.radius - LINING.off + before * LINING.out + Math.max(0, hers - (hall.radius - LINING.inside)) * LINING.over + gone * LINING.out;
}

/** Brings the camera in from the roof and the walls of a hangar that she flies through. */
export function clearOfRoofs(shot: ShotRuntime, plane: Pick<Plane, "x" | "y" | "z">): ShotRuntime {
  for (const hall of AIRFIELD_SKY.halls) {
    const room = roomFor(shot, plane, hall);
    const [dy, dz] = [shot.y - hall.floor, shot.z - hall.z];
    const off = Math.hypot(dy, dz);
    if (off <= room) continue;
    shot.y = hall.floor + (dy * room) / off;
    shot.z = hall.z + (dz * room) / off;
  }
  return shot;
}

/**
 * Once a race is over she flies on by herself, and the camera leaves its place
 * behind her after so long and swings round by her right-hand side, in so long,
 * to where it sees Milo's face: so far round, so far off, and so high over her
 * wheels. There it flies along ahead of her. It looks straight at her after a
 * share of the time already, or she would be at the very side of the picture
 * when it is halfway round. On an upright phone it stands further off. Whoever
 * wants less motion is shown the same with one cut.
 */
const CLOSING = { after: 0.6, lasts: 4.1, round: 2.55, away: 7.9, up: 2.6, wide: 1.4, upright: 2.4, look: 0.5, cut: 0.9, clear: 1.2 } as const;

/** The view once she is home, `since` seconds ago: from `behind`, where the camera that glides after her still is, round to the front. It is just where the camera is to be, and needs no gliding after. */
export function closingFlight(since: number, behind: ShotRuntime, plane: Pick<Plane, "x" | "y" | "z">, heading: number, aspect: number, calm: boolean, out: ShotRuntime): ShotRuntime {
  const cut = Number(since > CLOSING.cut);
  const round = calm ? cut : smoothstep(CLOSING.after, CLOSING.after + CLOSING.lasts, since);
  const look = calm ? cut : smoothstep(CLOSING.after, CLOSING.after + CLOSING.lasts * CLOSING.look, since);
  const { x, y, z } = behind;
  const [backX, backZ] = [x - plane.x, z - plane.z];
  /** From straight behind her to nearly before her, a little further out on the way. */
  const turn = heading + Math.PI + CLOSING.round * round;
  const away = lerp(Math.hypot(backX, backZ), CLOSING.away + (aspect < 1 ? CLOSING.upright : 0), round) + Math.sin(round * Math.PI) * CLOSING.wide;
  out.lookX = lerp(behind.lookX, plane.x, look);
  out.lookY = lerp(behind.lookY, plane.y + MIDDLE, look);
  out.lookZ = lerp(behind.lookZ, plane.z, look);
  out.x = plane.x + Math.sin(turn) * away;
  out.z = plane.z + Math.cos(turn) * away;
  out.y = Math.max(lerp(y, plane.y + CLOSING.up, round), BEHIND.ground(out.x, out.z) + CLOSING.clear);
  return out;
}

// ---------------------------------------------------------------------------
// The shadow
// ---------------------------------------------------------------------------

/** The soft shadow that lies straight under a plane: half as wide and half as long as this, so far behind her middle, and so high over what it falls on. */
export const SHADOW = { across: 2.35, along: 2.05, behind: -0.18, over: 0.045 } as const;
/** How soft its edge is, in metres. */
const SOFT = 0.3;

/** What of her there is to cast it, seen from above, in metres from the middle of the shadow: her body, her wings and her tail. */
const SHAPES = [
  { x: 0, z: -0.05, across: 0.5, along: 1.75, corner: 2 },
  { x: 0, z: 0.3, across: 2, along: 0.42, corner: 4 },
  { x: 0, z: -1.4, across: 0.8, along: 0.22, corner: 3 },
] as const;

/** How dark her shadow is, from 0 to 1, at a point of the square it is drawn on: `u` across it and `v` along it, each from -1 to 1. */
export function planeShade(u: number, v: number): number {
  let dark = 0;
  for (const { x, z, across, along, corner } of SHAPES) {
    const [dx, dz] = [Math.abs(u * SHADOW.across - x) / across, Math.abs(v * SHADOW.along - z) / along];
    const out = (dx ** corner + dz ** corner) ** (1 / corner);
    // How far past its edge the point is, in metres.
    const past = out > 0 ? (1 - 1 / out) * Math.hypot(dx * across, dz * along) : -1;
    dark = Math.max(dark, 1 - smoothstep(-SOFT * 0.35, SOFT * 0.65, past));
  }
  return dark;
}

/** The colour of it: a dark that suits grass, tarmac, sand and sea alike. */
export const PLANE_SHADE = "#303a52";

/**
 * Whether she throws a shadow in the sun as well. In the air it would lie a
 * long way from the soft one that shows where she is: there would be two of
 * them, and only one of them true. On her wheels the two are one.
 */
export const throwsShadow = (place: Place): boolean => place.y - AIRFIELD_SKY.roads.support(place.x, place.z) < 0.5;

/** The square it is drawn on, two metres across and face up, with the top of the picture of it towards her nose. */
export const shadowSquare = (): THREE.BufferGeometry => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2).rotateY(Math.PI);

const flat = new THREE.Quaternion();
const lying = new THREE.Euler(0, 0, 0, "YXZ");
const spot = new THREE.Vector3();
const size = new THREE.Vector3();

/** Where her soft shadow lies: the matrix that puts a flat square two metres across on what is straight below her, however many times as big she is drawn. */
export function planeShadow(place: Place, out: THREE.Matrix4, big = 1): THREE.Matrix4 {
  const world = getWorld("airfield");
  const behind = SHADOW.behind * big;
  const [x, z] = [place.x + Math.sin(place.yaw) * behind, place.z + Math.cos(place.yaw) * behind];
  const under = shadowFloor(world, place);
  const floor = under.level ? under.y : AIRFIELD_SKY.roads.support(place.x, place.z);
  const { pitch, roll } = under.level ? { pitch: 0, roll: 0 } : tiltOf(place);
  return out.compose(spot.set(x, floor + SHADOW.over, z), flat.setFromEuler(lying.set(pitch, place.yaw, roll)), size.set(SHADOW.across * big, 1, SHADOW.along * big));
}

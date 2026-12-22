/**
 * How the pieces of Turbo Canyon's driving games behave while a game is
 * played: the boards that show its numbers in each of their looks, the soft
 * posts between the gates that swing up out of the way of a kart and of the
 * camera chasing it, the skittles as they topple and are cleared away, the
 * arrow that shows the way to a mailbox, the parcels left at the mailboxes,
 * and the marks laid over the Long Jump's start lines.
 *
 * Everything here is worked out from what the games' rules say and the
 * measurements the pieces are modelled with; the scene only draws it.
 */
import * as THREE from "three";
import { clamp, lerp, smoothstep } from "@/game/core/math";
import { CANYON_JUMP, CANYON_ROADS } from "@/game/logic/canyonDriving";
import type { Point3 } from "@/game/world/types";
import { buildBayFloorNumber, buildBayNumber, buildGateBoard, buildPadBoard, GATE_POSTS, SKITTLE, SKITTLE_OUTLINE, type PieceLook } from "./pieces";
import { JUMP_PAINT, PAINT_LIFT, startLineSpan } from "./roads";

/** Where a piece stands: a spot on the ground and the way it faces. */
interface Place {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

// ---------------------------------------------------------------------------
// Looks and boards
// ---------------------------------------------------------------------------

/** How a board looks for how a game says its number looks: a pad shown as the one to land on lights up, like any number lit to help. */
export function pieceLook(look: PieceLook | "target"): PieceLook {
  return look === "target" ? "glow" : look;
}

/** The number boards of the games, each built once for each number and look it is shown with. */
export interface BoardKit {
  /** A gate's board, written on both faces. */
  gate(text: string, look: PieceLook): THREE.BufferGeometry;
  /** A bay's number, laid over the face of its sign. */
  bay(text: string, look: PieceLook): THREE.BufferGeometry;
  /** The board behind a landing pad (counted from nought), rimmed in the pad's own colour. */
  pad(text: string, pad: number, look: PieceLook): THREE.BufferGeometry;
  /** A bay's number painted on its floor. */
  floor(text: string, look: PieceLook): THREE.BufferGeometry;
  /** Lets go of every board built so far. */
  dispose(): void;
}

export function boardKit(): BoardKit {
  const built = new Map<string, THREE.BufferGeometry>();
  const once = (key: string, build: () => THREE.BufferGeometry) => {
    let geometry = built.get(key);
    if (!geometry) {
      geometry = build();
      built.set(key, geometry);
    }
    return geometry;
  };
  return {
    gate: (text, look) => once(`gate ${text} ${look}`, () => buildGateBoard(text, look)),
    bay: (text, look) => once(`bay ${text} ${look}`, () => buildBayNumber(text, look)),
    pad: (text, pad, look) => once(`pad ${pad} ${text} ${look}`, () => buildPadBoard(text, pad, look)),
    floor: (text, look) => once(`floor ${text} ${look}`, () => buildBayFloorNumber(text, look)),
    dispose() {
      for (const geometry of built.values()) geometry.dispose();
      built.clear();
    },
  };
}

// ---------------------------------------------------------------------------
// A row of gates, and the soft posts between its gates
// ---------------------------------------------------------------------------

/** Something near a row of gates, as the row sees it: how far across it (+x is a kart's left), up from its road and along it, how far it reaches all round, and how fast it is moving across and along. */
export interface NearThing {
  x: number;
  y: number;
  z: number;
  reach: number;
  vx: number;
  vz: number;
}

/** How fast something moves over the ground, in metres a second east (+x) and south (+z). */
export interface Motion {
  x: number;
  z: number;
}

const STILL: Motion = { x: 0, z: 0 };

/** Where a point is in the frame of a row of gates that stands at `place`, with how far it reaches and how it is moving. */
export function intoRow(place: Place, point: Point3, reach: number, moving: Motion = STILL, out: NearThing = { x: 0, y: 0, z: 0, reach: 0, vx: 0, vz: 0 }): NearThing {
  const dx = point.x - place.x;
  const dz = point.z - place.z;
  const sin = Math.sin(place.yaw);
  const cos = Math.cos(place.yaw);
  out.x = dx * cos - dz * sin;
  out.y = point.y - place.y;
  out.z = dx * sin + dz * cos;
  out.reach = reach;
  out.vx = moving.x * cos - moving.z * sin;
  out.vz = moving.x * sin + moving.z * cos;
  return out;
}

/** How a kart is moving over the ground: the way it points as it drives, the other way as it backs up. */
export function kartMotion(kart: { yaw: number; speed: number }, out: Motion = { x: 0, z: 0 }): Motion {
  out.x = Math.sin(kart.yaw) * kart.speed;
  out.z = Math.cos(kart.yaw) * kart.speed;
  return out;
}

/**
 * How the soft posts between the gates swing out of the way. Once anything
 * that a post would touch comes within `see` of it along the row (counting
 * from its own near side), the post swings its foot up away from it, at
 * `rate` radians a second, to `up` from hanging straight down, high enough
 * for a kart and the camera behind it to pass under. Anything closer along
 * than `pass` is passing under it. Something is in a post's way when it
 * comes within its own reach and `side` of the post's middle, across the row;
 * a post looks `ahead` seconds along the way each thing is moving, so that it
 * is up in time for a kart coming at it slantwise.
 * Let go, a post swings back down under its weight (`pull`) and its swing
 * dies away (`drag`); within `still` of straight down it hangs straight.
 */
export const POST_SWING = {
  see: 4,
  pass: 0.5,
  side: 0.35,
  ahead: 0.4,
  up: 1.35,
  rate: 6,
  pull: 3.6,
  drag: 1.5,
  still: 0.05,
} as const;

/** How far from the middle of a post the camera has to keep: the post's own radius, the nearest the camera draws anything, and a little more. */
export const CAMERA_REACH = 0.6;

/** How a post hangs: how far its foot has swung up from straight down (above 0 towards +z, the way the karts drive), and how fast it is swinging. */
export interface PostSwing {
  angle: number;
  spin: number;
}

export function newPostSwing(): PostSwing {
  return { angle: 0, spin: 0 };
}

/**
 * Whether something at `x`, `z` (from a post's middle), moving by `dx`, `dz`
 * on the way, is less than `wide` from the post across the row and `far`
 * along it at any moment on the way, from where it starts to where it ends.
 */
function comesWithin(x: number, z: number, dx: number, dz: number, wide: number, far: number): boolean {
  let from = 0;
  let to = 1;
  for (let axis = 0; axis < 2; axis++) {
    const start = axis === 0 ? x : z;
    const move = axis === 0 ? dx : dz;
    const half = axis === 0 ? wide : far;
    if (move === 0) {
      if (Math.abs(start) >= half) return false;
      continue;
    }
    const enter = (-half - start) / move;
    const leave = (half - start) / move;
    from = Math.max(from, Math.min(enter, leave));
    to = Math.min(to, Math.max(enter, leave));
    if (from >= to) return false;
  }
  return true;
}

/**
 * Which way a post across its row at `postX` is to swing its foot up, with
 * these things near it, or coming near: +1 towards +z, -1 towards -z, or 0
 * to be let go. All the way up, it stays so until nothing is near, whatever
 * passes under it. Otherwise it swings away from whatever is coming, if all
 * of it is on one side and none of it is yet under the post; and if not, on
 * the way it already leans, or, hanging straight, away from the nearest.
 */
export function postClearing(postX: number, near: readonly NearThing[], swing: PostSwing): -1 | 0 | 1 {
  let nearest: NearThing | null = null;
  let before = false;
  let after = false;
  let under = false;
  for (const thing of near) {
    if (thing.y - thing.reach >= GATE_POSTS.top) continue;
    if (!comesWithin(thing.x - postX, thing.z, thing.vx * POST_SWING.ahead, thing.vz * POST_SWING.ahead, thing.reach + POST_SWING.side, thing.reach + POST_SWING.see)) continue;
    const along = Math.abs(thing.z) - thing.reach;
    if (along <= POST_SWING.pass) under = true;
    else if (thing.z < 0) before = true;
    else after = true;
    if (!nearest || Math.abs(thing.z) < Math.abs(nearest.z)) nearest = thing;
  }
  if (!nearest) return 0;
  const leaning = Math.abs(swing.angle) > POST_SWING.still ? (swing.angle > 0 ? 1 : -1) : 0;
  if (leaning !== 0 && Math.abs(swing.angle) >= POST_SWING.up - POST_SWING.still) return leaning;
  if (!under && before !== after) return before ? 1 : -1;
  if (leaning !== 0) return leaning;
  return nearest.z > 0 ? -1 : 1;
}

/** Moves a post's swing on by `dt`: swinging its foot up the way it is to clear, or, let go, swinging back down under its own weight. */
export function swingPost(swing: PostSwing, clearing: -1 | 0 | 1, dt: number): PostSwing {
  const { up, rate, pull, drag } = POST_SWING;
  if (clearing !== 0) {
    const from = swing.angle;
    const to = clearing * up;
    const step = rate * dt;
    swing.angle = Math.abs(to - from) <= step ? to : from + Math.sign(to - from) * step;
    swing.spin = dt > 0 ? (swing.angle - from) / dt : 0;
    return swing;
  }
  swing.spin += (-pull * Math.sin(swing.angle) - drag * swing.spin) * dt;
  swing.angle += swing.spin * dt;
  if (Math.abs(swing.angle) > up) {
    swing.angle = Math.sign(swing.angle) * up;
    swing.spin = 0;
  }
  return swing;
}

/** How far a post hanging from its hinge is turned about the row's +x axis: turned by less than nought, its foot swings towards +z. */
export function postTurn(swing: PostSwing): number {
  return -swing.angle;
}

// ---------------------------------------------------------------------------
// The skittles
// ---------------------------------------------------------------------------

/** How a skittle falls: how long it takes to tip right over, how far it slides the way it falls, and how long it takes to shrink away once it is gone. */
export const TOPPLE = { time: 0.55, slide: 0.35, clear: 0.4 } as const;

/** The widest of a skittle's head. */
const HEAD = SKITTLE_OUTLINE.find(([, height]) => height === SKITTLE.headAt)!;

/** How far over a fallen skittle lies: just past flat, so that its head rests on the ground as well as its belly. */
export const SKITTLE_REST = Math.PI / 2 + Math.max(...SKITTLE_OUTLINE.filter(([, height]) => height < SKITTLE.headAt).map(([width, height]) => Math.atan2(width - HEAD[0], SKITTLE.headAt - height)));

/** How far a skittle tipped over by `tip` has to be raised for the lowest point of it to be on the ground. */
export function skittleLift(tip: number): number {
  const sin = Math.sin(tip);
  const cos = Math.cos(tip);
  let lift = 0;
  for (const [width, height] of SKITTLE_OUTLINE) lift = Math.max(lift, width * sin - height * cos);
  return lift;
}

/** How a skittle is drawn: how far over it has tipped, how far it is raised to keep on the ground, how far it has slid the way it fell, and how big it is. */
export interface SkittlePose {
  tip: number;
  lift: number;
  slide: number;
  scale: number;
}

/**
 * How a skittle that is standing, down or gone is drawn, `sinceFell`
 * seconds after it fell and `sinceGone` after it was cleared away. It tips
 * over faster and faster, as a falling skittle does, sliding a little as it
 * goes, and lies there; once it is gone it shrinks away.
 */
export function skittlePose(look: "up" | "down" | "gone", sinceFell: number, sinceGone: number, out: SkittlePose = { tip: 0, lift: 0, slide: 0, scale: 1 }): SkittlePose {
  if (look === "up") {
    out.tip = 0;
    out.lift = 0;
    out.slide = 0;
    out.scale = 1;
    return out;
  }
  const fall = clamp(sinceFell / TOPPLE.time, 0, 1);
  out.tip = SKITTLE_REST * fall * fall;
  out.lift = skittleLift(out.tip);
  out.slide = TOPPLE.slide * (1 - (1 - fall) * (1 - fall));
  out.scale = look === "gone" ? 1 - smoothstep(0, 1, clamp(sinceGone / TOPPLE.clear, 0, 1)) : 1;
  return out;
}

const skittleSpot = new THREE.Vector3();
const skittleTurn = new THREE.Quaternion();
const skittleTip = new THREE.Euler();
const skittleSize = new THREE.Vector3();

/** Where a skittle set at (x, z) on ground `y` is drawn in its pose, having fallen the way `yaw` points. */
export function skittleMatrix(x: number, y: number, z: number, yaw: number, pose: SkittlePose, out: THREE.Matrix4): THREE.Matrix4 {
  skittleSpot.set(x + Math.sin(yaw) * pose.slide, y + pose.lift, z + Math.cos(yaw) * pose.slide);
  skittleTurn.setFromEuler(skittleTip.set(pose.tip, yaw, 0, "YXZ"));
  return out.compose(skittleSpot, skittleTurn, skittleSize.setScalar(pose.scale));
}

// ---------------------------------------------------------------------------
// Popping in
// ---------------------------------------------------------------------------

/** How big something popping in over `time` seconds is `since` seconds after it began: from nothing to full size, just a little past it on the way. */
export function popScale(since: number, time: number): number {
  if (since <= 0) return 0;
  if (since >= time) return 1;
  const back = 1.70158;
  const t = since / time - 1;
  return 1 + (back + 1) * t * t * t + back * t * t;
}

// ---------------------------------------------------------------------------
// The parcels
// ---------------------------------------------------------------------------

/** How a parcel hops from the kart to the mailbox it is for: how long it takes, and how much higher its arc goes than a straight line. */
export const PARCEL_HOP = { time: 0.7, height: 1.1 } as const;

/** How far in front of its mailbox a parcel is left. */
const LEFT_AHEAD = 0.6;

/** Where a parcel is left at a mailbox: on the ground just in front of it, square to it. */
export function besideMailbox(box: Place): Place {
  const x = box.x + Math.sin(box.yaw) * LEFT_AHEAD;
  const z = box.z + Math.cos(box.yaw) * LEFT_AHEAD;
  return { x, y: CANYON_ROADS.ground(x, z), z, yaw: box.yaw };
}

/** Where a hopping parcel is, a share `t` of the way through its hop from one spot to another. */
export function parcelHop(from: Point3, to: Point3, t: number, out: Point3): Point3 {
  const share = clamp(t, 0, 1);
  out.x = lerp(from.x, to.x, share);
  out.y = lerp(from.y, to.y, share) + 4 * PARCEL_HOP.height * share * (1 - share);
  out.z = lerp(from.z, to.z, share);
  return out;
}

// ---------------------------------------------------------------------------
// The marks on the start lines
// ---------------------------------------------------------------------------

/** A mark laid over a start line of the Long Jump: its middle, how long it is across the strip, and how wide. */
export interface LineMark {
  x: number;
  y: number;
  z: number;
  length: number;
  width: number;
}

/** How much wider than the paint of a start line its mark is. */
const MARK_WIDER = 0.06;

/** The mark over a start line (counted from nought, the nearest the ramp): over its paint from end to end, a little wider, and just above it. */
export function lineMarkSpot(line: number): LineMark {
  const { north, south, top } = startLineSpan();
  return { x: CANYON_JUMP.lines[line], y: top + PAINT_LIFT, z: (north + south) / 2, length: south - north, width: JUMP_PAINT.line + MARK_WIDER };
}

/**
 * The digger Milo drives round Builder's Town: a little digger in safety
 * yellow on dark rubber tracks. Its house sits on the tracks on a ring it
 * turns on, with the counterweight round the back of it. On the house is an
 * open cab, its roof on four posts, with the seat at the back against the
 * counterweight and a lever in front of the seat either side, a red knob on
 * each for Milo's paws. The arm stands up from a pin at the front of the
 * house, the bucket on a pin at its top.
 *
 * Folded up, the whole digger fits inside the same bump circle as a kart.
 * To scoop, the arm swings down to the sand ahead and the bucket curls up
 * full; to tip, the arm swings out high and the bucket turns its mouth to
 * the ground; and each time the arm folds up again. `armPose` says how far
 * the arm and the bucket have turned at each moment of that, and `placeArm`
 * where it puts them on the house.
 *
 * Measurements are in metres, in the digger's own frame: its middle on the
 * ground under it, z the way it faces, x to its left and y up.
 */
import * as THREE from "three";
import { clamp, smoothstep } from "@/game/core/math";
import { DIGGING, type Bucket } from "@/game/logic/diggerDig";
import type { Kart } from "@/game/logic/kart";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import type { Point3 } from "@/game/world/types";
import { at, ball, box, cone, cylinder, dome, extrude, faceted, merge, paintFaces, part, rod, softBox, turnTo, type Vec3 } from "../../lib/geometry";
import { CHASE_SHOT, chaseShot, kartShade, kartShadow, type ShadowSize, type ShotWorld } from "../canyon/drive";
import { placePoint, type Place } from "../peaks/rides";
import { DIGGER } from "./palette";

/** Where Milo sits: the top of the seat's cushion under the middle of him, at the back of the cab. */
export const DIGGER_SEAT = { y: 0.625, z: -0.28 } as const;

/** Where his paws hold the levers' knobs: this far either side of the middle, this high, and this far forward. */
export const DIGGER_HANDS: Vec3 = [0.27, 0.945, 0.06];

/**
 * The open cab: the top of its floor, which his feet rest on; the underside
 * of its roof, over his ears; and the four posts that hold the roof up, two
 * either side of him, in front of him and behind the seat.
 */
export const CAB = { floor: 0.605, roof: 2.375, posts: { x: 0.47, front: 0.02, back: -0.7, radius: 0.035 } } as const;

/**
 * The arm: the pin it turns on at the front of the house, and how far it is
 * from there to the bucket's pin at its top. Standing up, it is taller than
 * the cab, so that a full bucket folded back at its top is carried over the
 * roof, where its sand shows from behind the digger.
 */
export const ARM = { pivot: { y: 0.5, z: 0.48 }, length: 2.1 } as const;

/** As the bucket tips its sand, all of it that is out beyond the digger stays higher than this: a truck it tips into must be lower. */
export const DIGGER_TIP = { clear: 1.25 } as const;

/** A shape lying flat: what it is drawn as across and ahead is the digger's x and z, and it is pushed up into y. */
const FLAT: Vec3 = [Math.PI / 2, 0, 0];

/** A shape drawn along the digger's side: across is the digger's z and up is its y, and it is pushed out along x. */
const ALONG: Vec3 = [0, -Math.PI / 2, 0];

/** Lying across the digger, from side to side. */
const ACROSS: Vec3 = [0, 0, Math.PI / 2];

// ---------------------------------------------------------------------------
// The tracks
// ---------------------------------------------------------------------------

/**
 * A rubber belt either side, `middle` out from the digger's middle and
 * `width` wide: straight along the ground and along the top between the
 * middles of the wheels at its ends, `ends` ahead of and behind the
 * digger's middle, round which it is `radius` high, and `belt` thick.
 */
const TRACKS = { middle: 0.5, width: 0.24, ends: 0.46, radius: 0.16, belt: 0.045 } as const;

/** A belt's outline, seen from the side: round a wheel at each end, along the ground and along the top. */
function loop(path: THREE.Path, radius: number): THREE.Path {
  const { ends } = TRACKS;
  const height = TRACKS.radius;
  path.moveTo(-ends, height - radius);
  path.lineTo(ends, height - radius);
  path.absarc(ends, height, radius, -Math.PI / 2, Math.PI / 2, false);
  path.lineTo(-ends, height + radius);
  path.absarc(-ends, height, radius, Math.PI / 2, (3 * Math.PI) / 2, false);
  return path;
}

function buildTracks(): THREE.BufferGeometry {
  const { middle, width, ends, radius, belt } = TRACKS;
  const outline = loop(new THREE.Shape(), radius) as THREE.Shape;
  outline.holes.push(loop(new THREE.Path(), radius - belt));
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const x = side * middle;
    parts.push(
      part(extrude(outline, width, 0, 4), DIGGER.track, { r: ALONG, p: [x, 0, 0] }),
      // The wheel at each end that the belt runs round, and two small rollers on the belt along the bottom.
      ...[-ends, ends].map((z) => part(cylinder(radius - belt, radius - belt, width - 0.04, 12), DIGGER.wheel, { r: ACROSS, p: [x, radius, z] })),
      ...[-0.16, 0.16].map((z) => part(cylinder(0.055, 0.055, width - 0.06, 8), DIGGER.wheel, { r: ACROSS, p: [x, belt + 0.055, z] })),
      // The track's frame, in the middle of the loop between the wheels.
      part(box(width - 0.06, 0.12, 2 * ends - 0.22), DIGGER.body, { p: [x, 0.185, 0] }),
    );
  }
  // The frame between the two tracks that the house's ring sits on.
  parts.push(part(box(2 * (middle - width / 2) + 0.04, 0.2, 0.6), DIGGER.frame, { p: [0, 0.22, 0] }));
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The house and the cab
// ---------------------------------------------------------------------------

/** The deck: round, `radius` out from the digger's middle, cut straight across `front` ahead of it, between these heights. */
const DECK = { radius: 0.86, front: 0.4, bottom: 0.4, top: 0.56 } as const;

/** The ring under the deck that it turns on, sitting on the frame between the tracks. */
const RING = { radius: 0.42, bottom: 0.32 } as const;

/** The counterweight: round the back of the deck as far as `spread` either side of straight behind, from `inner` out to its rim, up to `top`. */
const WEIGHT = { inner: 0.7, top: 0.82, spread: Math.PI / 3 } as const;

function deckShape(): THREE.Shape {
  const { radius, front } = DECK;
  // How far round from the digger's left the deck's front corners are.
  const corner = Math.asin(front / radius);
  const shape = new THREE.Shape();
  shape.moveTo(Math.cos(corner) * radius, front);
  // Round the back from the front corner on the left to the one on the right, then straight across the front.
  shape.absarc(0, 0, radius, corner, Math.PI - corner, true);
  shape.closePath();
  return shape;
}

function weightShape(): THREE.Shape {
  const behind = -Math.PI / 2;
  const from = behind - WEIGHT.spread;
  const to = behind + WEIGHT.spread;
  const shape = new THREE.Shape();
  shape.moveTo(Math.cos(from) * DECK.radius, Math.sin(from) * DECK.radius);
  shape.absarc(0, 0, DECK.radius, from, to, false);
  shape.absarc(0, 0, WEIGHT.inner, to, from, true);
  shape.closePath();
  return shape;
}

/** A shape lying flat between two heights. */
function slab(shape: THREE.Shape, bottom: number, top: number, color: string, segments: number): THREE.BufferGeometry {
  return part(extrude(shape, top - bottom, 0, segments), color, { r: FLAT, p: [0, (top + bottom) / 2, 0] });
}

function buildHouse(): THREE.BufferGeometry {
  const { floor, roof, posts } = CAB;
  const [handX, handY, handZ] = DIGGER_HANDS;
  const parts: THREE.BufferGeometry[] = [
    part(cylinder(RING.radius, RING.radius, DECK.bottom - RING.bottom, 16), DIGGER.frame, { p: [0, (DECK.bottom + RING.bottom) / 2, 0] }),
    slab(deckShape(), DECK.bottom, DECK.top, DIGGER.body, 12),
    slab(weightShape(), DECK.top, WEIGHT.top, DIGGER.body, 4),
    // The cab's floor, from the counterweight to the front of the deck.
    part(box(0.9, floor - DECK.top, DECK.front + 0.62), DIGGER.floor, { p: [0, (floor + DECK.top) / 2, (DECK.front - 0.62) / 2] }),
    // The seat: a cushion just on the floor, under Milo, and its back against the counterweight behind him.
    part(softBox(0.48, 0.05, 0.5, 0.02, 1), DIGGER.seat, { p: [0, DIGGER_SEAT.y - 0.025, DIGGER_SEAT.z - 0.07] }),
    part(softBox(0.44, 0.43, 0.06, 0.02, 1), DIGGER.seat, { p: [0, 0.835, DIGGER_SEAT.z - 0.42] }),
    // The roof, over all of him, and the beacon on it.
    part(softBox(1, 0.07, 0.8, 0.02, 1), DIGGER.body, { p: [0, roof + 0.035, posts.back - posts.radius + 0.4] }),
    part(dome(0.055, 8, 3), DIGGER.beacon, { p: [0.34, roof + 0.07, -0.58] }),
    // The two plates at the front of the deck that hold the arm's pin.
    ...[-1, 1].map((side) => part(box(0.03, 0.2, 0.22), DIGGER.body, { p: [side * 0.115, 0.52, ARM.pivot.z - 0.01] })),
  ];
  for (const side of [-1, 1]) {
    // A post at each corner of the cab: in front, up from the deck, and behind, up from the counterweight.
    for (const [z, foot] of [
      [posts.front, DECK.top],
      [posts.back, WEIGHT.top],
    ]) {
      parts.push(part(cylinder(posts.radius, posts.radius, roof - foot, 8), DIGGER.frame, { r: [0, Math.PI / 8, 0], p: [side * posts.x, (roof + foot) / 2, z] }));
    }
    // A lever from the floor in front of him up to its knob, where his paw holds it.
    parts.push(
      part(rod([side * 0.33, floor, 0.36], [side * handX, handY, handZ], 0.018, 6), DIGGER.lever),
      part(ball(0.045, 1), DIGGER.knob, { p: [side * handX, handY, handZ] }),
    );
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The arm and the bucket
// ---------------------------------------------------------------------------

/**
 * The arm, standing up from its pin: a beam narrowing towards the top, a
 * pin across each end, and a ram along its front from near its foot to
 * half way up.
 */
function buildArm(): THREE.BufferGeometry {
  const { length } = ARM;
  const beam = faceted(at(cylinder(0.09, 0.13, length, 4), { r: [0, Math.PI / 4, 0] }));
  return merge([
    part(beam, DIGGER.body, { s: [0.8, 1, 1], p: [0, length / 2, 0] }),
    part(cylinder(0.075, 0.075, 0.2, 12), DIGGER.pin, { r: ACROSS }),
    part(cylinder(0.055, 0.055, 0.17, 12), DIGGER.pin, { r: ACROSS, p: [0, length, 0] }),
    part(cylinder(0.042, 0.042, 0.62, 8), DIGGER.body, { p: [0, 0.53, 0.17] }),
    part(cylinder(0.022, 0.022, 0.46, 8), DIGGER.pin, { p: [0, 1.07, 0.17] }),
    part(box(0.05, 0.06, 0.1), DIGGER.body, { p: [0, 0.2, 0.13] }),
    part(box(0.05, 0.06, 0.1), DIGGER.body, { p: [0, 1.32, 0.12] }),
  ]);
}

/**
 * The bucket, drawn as seen from its side: `u` along it from its pin, `v`
 * the way its mouth opens. Its back curves round `centre` between two radii,
 * from `from` (beside its pin) round the far side of the centre to its lip
 * at `to`; it is `half` either side of the middle across, closed at each
 * side by a plate `side` thick.
 */
export const SCOOP = { centre: [0.1785, -0.065], outer: 0.19, inner: 0.165, from: (115 * Math.PI) / 180, to: (410 * Math.PI) / 180, half: 0.25, side: 0.02 } as const;

/** Drawn as seen from the side (u, v, and across), where they are in the bucket's own frame: across, u, v. */
export const SIDE_ON = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);

/** How far round from `angle` the way something at `u`, `v` lies from the bucket's centre is, between -π and π. */
function roundFrom(angle: number, u: number, v: number): number {
  const turned = Math.atan2(v - SCOOP.centre[1], u - SCOOP.centre[0]) - angle;
  return Math.atan2(Math.sin(turned), Math.cos(turned));
}

function buildBucket(): THREE.BufferGeometry {
  const [cu, cv] = SCOOP.centre;
  const { outer, inner, from, to, half, side } = SCOOP;
  const start = (radius: number) => [cu + Math.cos(from) * radius, cv + Math.sin(from) * radius] as const;

  // The curved back, painted dark steel inside and yellow outside and along its two edges.
  const back = new THREE.Shape();
  back.moveTo(...start(outer));
  back.absarc(cu, cv, outer, from, to, false);
  back.absarc(cu, cv, inner, to, from, true);
  back.closePath();
  const middle = (outer + inner) / 2;
  const shell = paintFaces(extrude(back, 2 * half, 0, 12), (m) => {
    const edge = Math.abs(roundFrom(from, m.x, m.y)) < 0.01 || Math.abs(roundFrom(to, m.x, m.y)) < 0.01;
    return !edge && Math.hypot(m.x - cu, m.y - cv) < middle ? DIGGER.inside : DIGGER.body;
  });

  // The side plates, the bucket's outline filled in across its mouth, dark steel on the side facing in.
  const outline = new THREE.Shape();
  outline.moveTo(...start(outer));
  outline.absarc(cu, cv, outer, from, to, false);
  outline.closePath();
  // Each plate overlaps the back's edge, standing out from it a little; its inner face is `facingIn` from the middle.
  const facingIn = half - (3 * side) / 4;
  const plates = [-1, 1].map((across) =>
    paintFaces(at(extrude(outline, side, 0, 12), { p: [0, 0, across * (facingIn + side / 2)] }), (m) => (Math.abs(m.z) < facingIn + 0.002 ? DIGGER.inside : DIGGER.body)),
  );

  // The lugs either side of the pin, and the teeth along the lip, pointing the way the back curls.
  const lugs = [-1, 1].map((across) => part(box(0.12, 0.12, 0.02), DIGGER.body, { p: [0, 0, across * 0.095] }));
  const lip = [cu + Math.cos(to) * middle, cv + Math.sin(to) * middle];
  const ahead = new THREE.Vector3(-Math.sin(to), Math.cos(to), 0);
  const teeth = [-0.18, -0.06, 0.06, 0.18].map((across) =>
    part(cone(0.022, 0.06, 6), DIGGER.teeth, { r: turnTo(ahead, new THREE.Vector3(0, 1, 0)), p: [lip[0] + ahead.x * 0.03, lip[1] + ahead.y * 0.03, across] }),
  );

  return merge([shell, ...plates, ...lugs, ...teeth]).applyMatrix4(SIDE_ON);
}

/**
 * The digger's four parts: its tracks; its house with the cab, which turns
 * on the tracks; its arm, drawn standing up from its pin; and its bucket,
 * drawn on its own pin, hanging on from the top of the arm.
 */
export function buildDigger(): { body: THREE.BufferGeometry; arm: THREE.BufferGeometry; bucket: THREE.BufferGeometry; tracks: THREE.BufferGeometry } {
  return { body: buildHouse(), arm: buildArm(), bucket: buildBucket(), tracks: buildTracks() };
}

// ---------------------------------------------------------------------------
// How the arm moves
// ---------------------------------------------------------------------------

/**
 * How far the arm has turned forward and down from standing straight up,
 * and how far the bucket has turned forward from carrying straight on from
 * the arm, both in radians.
 */
export interface ArmPose {
  lift: number;
  tip: number;
}

/** How far the arm swings down to scoop: until the back of the bucket digs just under the ground ahead. */
const DIG_LIFT = 1.648;

/** How far the arm swings out to tip: out as far as it can and still hold the bucket over a truck's sides, short of the number board on the truck's bed. */
const TIP_LIFT = 0.75;

/**
 * The ways the bucket can point from its pin, as how far it is turned
 * forward from straight up: ahead with its mouth down, hanging straight
 * down with its mouth to the digger, and back over the cab with its mouth
 * to the sky.
 */
const AHEAD = Math.PI / 2;
const DOWN = Math.PI;
const BACK = (3 * Math.PI) / 2;

/**
 * Where the arm and the bucket are, `busy` seconds before the bucket stops
 * moving. Folded up empty, the arm stands straight up with the bucket
 * pointing ahead of it, mouth down; folded up full, the bucket points back
 * towards the cab, above its roof, mouth up, holding the sand in. A scoop swings the arm down
 * to the ground ahead, curls the bucket up full through the sand, and folds
 * the arm up again; a tip swings the arm out high, turns the bucket's mouth
 * down to pour the sand out, and folds it up again empty. Each starts and
 * ends gently, and a bucket standing still is folded up however long it has
 * still to wait.
 */
export function armPose(bucket: Bucket, busy: number, out: ArmPose = { lift: 0, tip: 0 }): ArmPose {
  let lift = 0;
  let pointing = bucket === "full" ? BACK : AHEAD;
  if (bucket === "scooping") {
    const done = 1 - clamp(busy / DIGGING.scoopTime, 0, 1);
    if (done < 0.45) {
      // Down to the sand, the bucket hanging lower as the arm goes down.
      const step = smoothstep(0, 0.45, done);
      lift = DIG_LIFT * step;
      pointing = AHEAD + (DOWN - AHEAD) * step;
    } else if (done < 0.65) {
      // Curling the bucket up through the sand, full.
      lift = DIG_LIFT;
      pointing = DOWN + (BACK - DOWN) * smoothstep(0.45, 0.65, done);
    } else {
      lift = DIG_LIFT * (1 - smoothstep(0.65, 1, done));
      pointing = BACK;
    }
  } else if (bucket === "tipping") {
    const done = 1 - clamp(busy / DIGGING.tipTime, 0, 1);
    if (done < 0.4) {
      lift = TIP_LIFT * smoothstep(0, 0.4, done);
      pointing = BACK;
    } else if (done < 0.7) {
      // Out over the truck, turning the bucket's mouth down to pour.
      lift = TIP_LIFT;
      pointing = BACK - (BACK - AHEAD) * smoothstep(0.4, 0.7, done);
    } else {
      lift = TIP_LIFT * (1 - smoothstep(0.7, 1, done));
      pointing = AHEAD;
    }
  }
  out.lift = lift;
  out.tip = pointing - lift;
  return out;
}

/** Where the arm and the bucket go on the house in a pose: `arm` puts the arm on its pin, `bucket` the bucket on the arm's top. */
export function placeArm(pose: ArmPose, arm: THREE.Matrix4, bucket: THREE.Matrix4): void {
  arm.makeRotationX(pose.lift).setPosition(0, ARM.pivot.y, ARM.pivot.z);
  bucket.makeRotationX(pose.tip).setPosition(0, ARM.length, 0).premultiply(arm);
}

// ---------------------------------------------------------------------------
// Milo in the cab, and the camera
// ---------------------------------------------------------------------------

function setGrip(grip: [number, number, number], x: number, y: number, z: number): void {
  grip[0] = x;
  grip[1] = y;
  grip[2] = z;
}

const seat: Point3 = { x: 0, y: 0, z: 0 };
const ahead: Point3 = { x: 0, y: 0, z: 0 };
const over: Point3 = { x: 0, y: 0, z: 0 };

/**
 * Sitting in the digger's cab wherever it is drawn: on its seat, a paw on
 * each lever's knob. The seat is in the house, which is turned `slew` round
 * on the tracks (to the left above 0), so he goes round with it and looks
 * the way its arm points.
 */
export function carryInDigger(place: Place, digger: Pick<Kart, "steer" | "speed">, out: CarryRuntime, slew = 0): CarryRuntime {
  const sin = Math.sin(slew);
  const cos = Math.cos(slew);
  placePoint(place, [sin * DIGGER_SEAT.z, DIGGER_SEAT.y, cos * DIGGER_SEAT.z], seat);
  out.x = seat.x;
  out.y = seat.y;
  out.z = seat.z;
  // The house's own turn and tip, from the way it looks and its up: the tracks', and then its swing round on them.
  placePoint(place, [sin, 0, cos], ahead);
  placePoint(place, [0, 1, 0], over);
  const aheadX = ahead.x - place.x;
  const aheadY = ahead.y - place.y;
  const aheadZ = ahead.z - place.z;
  const upX = over.x - place.x;
  const upY = over.y - place.y;
  const upZ = over.z - place.z;
  out.yaw = Math.atan2(aheadX, aheadZ);
  out.pitch = Math.asin(clamp(-aheadY, -1, 1));
  out.roll = Math.atan2(upZ * aheadX - upX * aheadZ, upY);
  out.pose = "sit";
  out.steer = digger.steer;
  out.speed = digger.speed;
  const [x, y, z] = DIGGER_HANDS;
  setGrip(out.grips[0], -x, y - DIGGER_SEAT.y, z - DIGGER_SEAT.z);
  setGrip(out.grips[1], x, y - DIGGER_SEAT.y, z - DIGGER_SEAT.z);
  return out;
}

/**
 * The digger's soft shadow when the sun casts none, on the lowest graphics
 * setting: as dark as it gets under its tracks, which stand on the ground,
 * then fading away to nothing round its house, which reaches out over them.
 * (Sizes a computer holds exactly, so the square it is drawn on is clear
 * right to its edges.)
 */
export const DIGGER_SHADOW: ShadowSize = { halfWidth: 0.625, halfLength: 0.625, fade: 0.3125 };

/** How dark the digger's soft shadow is at a point of the square it is drawn on, as `kartShade` says of a kart's. */
export function diggerShade(u: number, v: number): number {
  return kartShade(u, v, DIGGER_SHADOW);
}

/** Where the soft shadow of the digger drawn at `place` lies, as `kartShadow` says of a kart's: under the middle of its tracks. */
export function diggerShadow(place: Place, world: { support(x: number, z: number): number }, out: THREE.Matrix4): THREE.Matrix4 {
  return kartShadow(place, world, out, DIGGER_SHADOW, 0);
}

/**
 * The digger's chase camera: the kart's, set higher and further back, over
 * the roof of the cab and the arm, and looking a little higher, at the cab.
 */
export const DIGGER_SHOT: { readonly [key in keyof typeof CHASE_SHOT]: number } = { ...CHASE_SHOT, back: 6.6, up: 3.6, lookUp: 1.2 };

export function diggerShot(digger: Point3, heading: number, world: ShotWorld, out: ShotRuntime): ShotRuntime {
  return chaseShot(digger, heading, world, out, DIGGER_SHOT);
}

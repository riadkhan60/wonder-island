/**
 * How Milo holds himself while something else carries him: sitting on his
 * sled with its rope in his paws, riding on Skye's back, or holding on to the
 * climbing rock; and how he sits in the grass when he waits for the child. Plain numbers, so a pose can be checked against the sled,
 * Skye and the rock without drawing anything; Milo.tsx blends them in over
 * his everyday pose.
 *
 * Each paw reaches for a grip given in Milo's own frame: facing +z, with the
 * seat under him (or, climbing, his feet) at the origin. A grip within reach
 * is held; one beyond it is reached for, the arm stretched out towards it.
 */
import { clamp, lerp } from "@/game/core/math";
import { MILO_RIG } from "./miloParts";

export type HeldKind = "sit" | "ride" | "climb" | "rest";
export type Grip = readonly [x: number, y: number, z: number];
/** Where each paw holds on: the paw on his -x side (the one his rig calls left) first. */
export type Grips = readonly [Grip, Grip];

/** An arm's turn about its shoulder, as three.js applies it: `z` swings it out sideways, then `x` swings it back (or forward, below 0). */
export interface ArmTurn {
  x: number;
  z: number;
}

/** Where a foot is hinged (at his hip when he stands), and how far it is tipped toes-down. */
export interface FootPlace {
  x: number;
  y: number;
  z: number;
  pitch: number;
}

export interface HeldPose {
  /** How far his body is lowered, and how far it leans forward (above 0) and over to his right (above 0). */
  bodyY: number;
  lean: number;
  tilt: number;
  /** His head's nod (above 0 looks down) and turn, on top of his body's lean. */
  headPitch: number;
  headTurn: number;
  /** His ears: laid back (below 0) and splayed out. */
  earBack: number;
  earSplay: number;
  arms: [ArmTurn, ArmTurn];
  feet: [FootPlace, FootPlace];
}

/** How the ride is going: steering from -1 (left) to 1 (right), speed in metres a second, the clock, and how far through a cheer he is (0 to 1). */
export interface HeldHow {
  steer: number;
  speed: number;
  time: number;
  cheer: number;
}

/** His round body: the middle of it above his feet, and how far it reaches up and forward from there. */
const TUMMY = { y: 0.4, up: 0.33, forward: 0.282 } as const;
/** Where his paws go when he throws his arms up in the air, in his own frame. */
export const ARMS_UP: Grips = [
  [-0.42, 1.0, 0.12],
  [0.42, 1.0, 0.12],
];

/** How far to lower his body, leaning forward by `lean`, so the bottom of his round tummy just rests on what he sits on. */
function seatDrop(lean: number): number {
  const reach = Math.hypot(TUMMY.up * Math.cos(lean), TUMMY.forward * Math.sin(lean));
  return TUMMY.y * Math.cos(lean) - reach;
}

/**
 * Points an arm from its shoulder (in his body's frame) towards `target` (in
 * his own frame), his body lowered by `bodyY` and turned by `lean` and `tilt`.
 */
function aim(shoulder: readonly number[], target: Grip, bodyY: number, lean: number, tilt: number, out: ArmTurn): void {
  // Into the body's own frame: up by its lowering, back by its lean about x, then by its tilt about z.
  const y = target[1] - bodyY;
  const z = target[2];
  const cl = Math.cos(lean);
  const sl = Math.sin(lean);
  const y1 = y * cl + z * sl;
  const z1 = -y * sl + z * cl;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const x2 = target[0] * ct + y1 * st;
  const y2 = -target[0] * st + y1 * ct;
  const dx = x2 - shoulder[0];
  const dy = y2 - shoulder[1];
  const dz = z1 - shoulder[2];
  const length = Math.hypot(dx, dy, dz) || 1;
  // An arm hangs along -y; out sideways first, then round towards the front or back.
  out.z = Math.asin(clamp(dx / length, -1, 1));
  out.x = Math.atan2(-dz, -dy);
}

export function newHeldPose(): HeldPose {
  return {
    bodyY: 0,
    lean: 0,
    tilt: 0,
    headPitch: 0,
    headTurn: 0,
    earBack: 0,
    earSplay: 0,
    arms: [
      { x: 0, z: 0 },
      { x: 0, z: 0 },
    ],
    feet: [
      { x: 0, y: 0, z: 0, pitch: 0 },
      { x: 0, y: 0, z: 0, pitch: 0 },
    ],
  };
}

function setFeet(pose: HeldPose, x: number, y: number, z: number, pitch: number, kick = 0): void {
  pose.feet[0].x = -x;
  pose.feet[0].y = y + Math.max(0, kick);
  pose.feet[0].z = z;
  pose.feet[0].pitch = pitch;
  pose.feet[1].x = x;
  pose.feet[1].y = y + Math.max(0, -kick);
  pose.feet[1].z = z;
  pose.feet[1].pitch = pitch;
}

/**
 * Milo's pose while he is carried: `kind` says how, `grips` where his paws
 * hold on, and `how` how the ride is going. Written into `out`.
 */
export function heldPose(kind: HeldKind, grips: Grips, how: HeldHow, out: HeldPose = newHeldPose()): HeldPose {
  const fast = clamp(how.speed / 9, 0, 1);
  // Ears flutter in the wind, more the faster he goes.
  const flutter = Math.sin(how.time * 17) * 0.07 * fast;
  const cheer = kind === "climb" ? 0 : clamp(how.cheer, 0, 1);
  switch (kind) {
    case "sit":
      out.lean = 0.2 - 0.12 * cheer;
      out.tilt = 0.12 * clamp(how.steer, -1, 1);
      out.headPitch = -out.lean * 0.7;
      out.earBack = -0.3 - 0.6 * fast + flutter;
      out.earSplay = 0.22 + 0.1 * fast;
      // Feet out in front of him on the sled, toes up.
      setFeet(out, 0.14, 0.144, 0.2, -0.25);
      break;
    case "rest":
      // On the ground, with his legs stretched out and his soles to be seen.
      out.lean = -0.06;
      out.tilt = 0;
      out.headPitch = 0.04;
      out.earBack = -0.2;
      out.earSplay = 0.34;
      setFeet(out, 0.17, 0.13, 0.3, -1.05);
      break;
    case "ride":
      out.lean = 0.38 - 0.2 * cheer;
      out.tilt = 0.08 * clamp(how.steer, -1, 1);
      out.headPitch = -out.lean - 0.05;
      out.earBack = -0.75 - 0.45 * clamp(how.speed / 8.5, 0, 1) + flutter;
      out.earSplay = 0.3;
      // Feet out in front of him on her back, toes down her sides.
      setFeet(out, 0.16, 0.1, 0.16, 0.35);
      break;
    case "climb":
      out.lean = 0.15;
      out.tilt = 0;
      out.headPitch = -0.32;
      // Laid right back, out of the way of the rock.
      out.earBack = -0.95;
      out.earSplay = 0.38;
      // Toes up against the rock, one foot and then the other feeling for a step.
      setFeet(out, 0.16, 0.15, 0.06, -0.3, Math.sin(how.time * 2.2) * 0.05);
      break;
  }
  // Soft as he is, he sinks a little into the grass.
  out.bodyY = kind === "climb" ? 0 : -seatDrop(out.lean) - (kind === "rest" ? 0.03 : 0);
  out.headTurn = 0;
  for (const i of [0, 1] as const) {
    const grip = grips[i];
    const up = ARMS_UP[i];
    const target: Grip = cheer > 0 ? [lerp(grip[0], up[0], cheer), lerp(grip[1], up[1], cheer), lerp(grip[2], up[2], cheer)] : grip;
    aim(i === 0 ? MILO_RIG.shoulderLeft : MILO_RIG.shoulderRight, target, out.bodyY, out.lean, out.tilt, out.arms[i]);
  }
  return out;
}

/** Moves every number of `from` the share `k` of the way to `to`, in place. */
export function blendHeld(from: HeldPose, to: HeldPose, k: number): HeldPose {
  from.bodyY = lerp(from.bodyY, to.bodyY, k);
  from.lean = lerp(from.lean, to.lean, k);
  from.tilt = lerp(from.tilt, to.tilt, k);
  from.headPitch = lerp(from.headPitch, to.headPitch, k);
  from.headTurn = lerp(from.headTurn, to.headTurn, k);
  from.earBack = lerp(from.earBack, to.earBack, k);
  from.earSplay = lerp(from.earSplay, to.earSplay, k);
  for (const i of [0, 1] as const) {
    from.arms[i].x = lerp(from.arms[i].x, to.arms[i].x, k);
    from.arms[i].z = lerp(from.arms[i].z, to.arms[i].z, k);
    from.feet[i].x = lerp(from.feet[i].x, to.feet[i].x, k);
    from.feet[i].y = lerp(from.feet[i].y, to.feet[i].y, k);
    from.feet[i].z = lerp(from.feet[i].z, to.feet[i].z, k);
    from.feet[i].pitch = lerp(from.feet[i].pitch, to.feet[i].pitch, k);
  }
  return from;
}

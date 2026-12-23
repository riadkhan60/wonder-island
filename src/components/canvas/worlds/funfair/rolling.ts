/**
 * How a ball of Lantern Fair is drawn as it rolls: where it lies on the
 * ground, how far round it has turned, how whoever is inside runs, the soft
 * shade under it, and how the camera goes along behind. The rules of the
 * rolling are in `game/logic/ball`; nothing here changes them.
 *
 * The ball turns all the way round and Milo does not: he runs the right way
 * up on the lowest spot of it.
 */
import * as THREE from "three";
import { PLAYER } from "@/game/config/player";
import { clamp, dampAngle, lerp, smoothstep } from "@/game/core/math";
import { BALL, rollSpeed } from "@/game/logic/ball";
import type { Kart } from "@/game/logic/kart";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { STANDING, supportHeight } from "@/game/world/funfair/layout";
import { BLOB_SHADOW_LIFT, blobSize } from "../../lib/materials";
import { CHASE_SHOT, chaseShot } from "../canyon/drive";

/** How thick the ball is under Milo's feet. */
export const BALL_FLOOR = 0.05;

/** The ground a ball is drawn on. */
export interface Ground {
  support(x: number, z: number): number;
}

/** A ball as it is drawn this frame. */
export interface DrawnBall {
  /** The middle of it. */
  x: number;
  y: number;
  z: number;
  /** How high it is over where it would lie on the ground. */
  over: number;
  /** How far round it has rolled: how what is painted on it is turned. */
  turn: THREE.Quaternion;
  /** What it turns about, seen from itself: across the way it last rolled. */
  axle: THREE.Vector3;
  /** The way whoever is inside faces, and how fast the ball rolls. */
  yaw: number;
  speed: number;
  /** How fast the legs inside go, and how many steps they have made; fewer when they step back. */
  pace: number;
  stride: number;
  /** Whether it has been put anywhere yet. */
  out: boolean;
}

export function newDrawn(): DrawnBall {
  return { x: 0, y: 0, z: 0, over: 0, turn: new THREE.Quaternion(), axle: new THREE.Vector3(1, 0, 0), yaw: 0, speed: 0, pace: 0, stride: 0, out: false };
}

/** Further than this between two pictures it was set down somewhere else, and did not roll there. */
const LEAP = 2.5;
/** How far from its middle the ground is felt for, to know how it slopes; and the steepest slope a ball is drawn to lie on. */
const FEEL = 0.5;
const STEEPEST = 1;
/** A step at a walk and at a run, as Milo makes them out of the ball too. */
const STEP = { walk: 0.8, run: 1.15 } as const;
/** How many steps he takes in a moment, going so fast. */
export const stepsIn = (pace: number, dt: number): number => (pace * dt) / lerp(STEP.walk, STEP.run, clamp((pace - PLAYER.walkSpeed) / (PLAYER.runSpeed - PLAYER.walkSpeed), 0, 1));

/** How the ground slopes at a spot: how much it rises for a metre east, and for a metre south. */
const slope = { x: 0, z: 0 };
function feelSlope(x: number, z: number, ground: Ground): typeof slope {
  slope.x = clamp((ground.support(x + FEEL, z) - ground.support(x - FEEL, z)) / (2 * FEEL), -STEEPEST, STEEPEST);
  slope.z = clamp((ground.support(x, z + FEEL) - ground.support(x, z - FEEL)) / (2 * FEEL), -STEEPEST, STEEPEST);
  return slope;
}

const across = new THREE.Vector3();
const step = new THREE.Quaternion();
const back = new THREE.Quaternion();

/**
 * Draws a ball where the rules have it now, `dt` seconds after the last
 * picture. On a slope its middle is further over the spot below it than on
 * level ground, as it touches the ground a little to one side.
 */
export function rollTo(drawn: DrawnBall, ball: Kart, ground: Ground, dt: number): DrawnBall {
  const { x, z } = ball;
  const { x: riseX, z: riseZ } = feelSlope(x, z, ground);
  const lying = ground.support(x, z) + BALL.radius * Math.hypot(1, riseX, riseZ);
  const y = Math.max(lying, ball.y + BALL.radius);
  const [dx, dz] = [x - drawn.x, z - drawn.z];
  const far = Math.hypot(dx, dz);
  if (drawn.out && far > 1e-5 && far < LEAP) {
    across.set(dz / far, 0, -dx / far);
    drawn.turn.premultiply(step.setFromAxisAngle(across, far / BALL.radius)).normalize();
    drawn.axle.copy(across).applyQuaternion(back.copy(drawn.turn).invert());
  }
  drawn.x = x;
  drawn.y = y;
  drawn.z = z;
  drawn.over = y - lying;
  drawn.yaw = ball.yaw;
  drawn.speed = rollSpeed(ball);
  drawn.pace = Math.min(drawn.speed, PLAYER.runSpeed);
  drawn.stride += (ball.speed < 0 ? -1 : 1) * stepsIn(drawn.pace, dt);
  drawn.out = true;
  return drawn;
}

/** How many of the four windows round a ball go by in a second, at a speed. */
const windowsBy = (speed: number) => (4 * Math.abs(speed)) / (2 * Math.PI * BALL.radius);

/**
 * How far what is painted on a ball has melted into rings that stand still,
 * from 0 to 1: bright windows and rims must not flicker past faster than
 * three in a second, so from a gentle roll on they run together, as they do
 * to the eye on anything that spins.
 */
export const smearOf = (speed: number): number => smoothstep(1.3, 2.8, windowsBy(speed));

/** How far Milo leans over into a turn, with the wheel hard over. */
const LEAN = 0.11;

/** Milo inside his ball: on the lowest spot of it, the right way up, facing the way he steers. */
export function carryInBall(drawn: DrawnBall, ball: Pick<Kart, "yaw" | "steer">, out: CarryRuntime): CarryRuntime {
  out.x = drawn.x;
  out.y = drawn.y - BALL.radius + BALL_FLOOR;
  out.z = drawn.z;
  out.yaw = ball.yaw;
  out.pitch = 0;
  out.roll = ball.steer * LEAN;
  out.pose = "stand";
  out.steer = ball.steer;
  out.speed = drawn.speed;
  return out;
}

/** The camera behind a ball: higher and further back than behind a kart, to see over it, and it comes round more gently. */
export const BALL_SHOT: { readonly [key in keyof typeof CHASE_SHOT]: number } = { ...CHASE_SHOT, back: 8.2, up: 4.3, ahead: 5, lookUp: 0.7, clear: 1.7, nearest: 4, turn: 2.6 };

/** What the camera keeps clear of: the ground, and whatever stands and is more than a post. */
const FAIR = { ground: supportHeight, obstacles: STANDING.filter((thing) => thing.radius > 0.5).map(({ x, z, radius }) => ({ x, z, reach: radius })) };

const feet = { x: 0, y: 0, z: 0 };

/** Where the camera is and looks as it goes along behind a ball, looking `heading`. It never tips over to a side. */
export function watchBall(drawn: DrawnBall, heading: number, out: ShotRuntime): ShotRuntime {
  feet.x = drawn.x;
  feet.y = drawn.y - BALL.radius;
  feet.z = drawn.z;
  return chaseShot(feet, heading, FAIR, out, BALL_SHOT);
}

/** The way the camera looks, `dt` seconds on: after the way Milo faces, the short way round. */
export const ballHeading = (heading: number, yaw: number, dt: number): number => dampAngle(heading, yaw, BALL_SHOT.turn, dt);

const middle = new THREE.Vector3();
const lying = new THREE.Quaternion();
const size = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const out = new THREE.Vector3();

/** So far out from its middle a ball's shade is dark enough to see, as a share of how wide it is. */
const DARK = 0.7;
/** However hollow the ground is, its shade lies no further over it than this. */
const DEEPEST = 0.18;

/**
 * Where the soft shade of a ball lies: the matrix that puts a flat square,
 * its corners at (±1, 0, ±1), on the ground under it, lying as the ground
 * does. In a hollow, whose sides rise to all sides of the ball, it lies just
 * so much higher that none of it is lost in the ground. Under a ball in the
 * air it stays on the ground and gets smaller.
 */
export function ballShade(drawn: DrawnBall, ground: Ground, matrix: THREE.Matrix4): THREE.Matrix4 {
  const { x: riseX, z: riseZ } = feelSlope(drawn.x, drawn.z, ground);
  lying.setFromUnitVectors(up, out.set(-riseX, 1, -riseZ).normalize());
  const wide = BALL.radius * 0.98 * blobSize(drawn.over);
  const floor = ground.support(drawn.x, drawn.z);
  let hollow = 0;
  for (let i = 0; i < 8; i++) {
    const [aside, on] = [Math.cos((i * Math.PI) / 4) * wide * DARK, Math.sin((i * Math.PI) / 4) * wide * DARK];
    hollow = Math.max(hollow, ground.support(drawn.x + aside, drawn.z + on) - (floor + riseX * aside + riseZ * on));
  }
  middle.set(drawn.x, floor, drawn.z).addScaledVector(out, BLOB_SHADOW_LIFT + Math.min(hollow, DEEPEST));
  return matrix.compose(middle, lying, size.set(wide, 1, wide));
}

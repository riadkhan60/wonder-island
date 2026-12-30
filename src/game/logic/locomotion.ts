/**
 * How Milo moves: walking, running, turning and jumping, as plain numbers.
 * The physics engine decides what he bumps into; this decides what he wants.
 */
import { PLAYER } from "@/game/config/player";
import { clamp, dampAngle, expDamp } from "@/game/core/math";

export interface Locomotion {
  /** Horizontal velocity in world space. */
  vx: number;
  vz: number;
  /** Vertical velocity. */
  vy: number;
  /** Direction Milo faces (0 = +z). */
  yaw: number;
  /** Seconds since Milo last stood on something. */
  airTime: number;
  /** Seconds left in which a queued jump still counts. */
  jumpBuffer: number;
  /** Seconds that he has stood since he last landed. */
  stood: number;
  /** True from take-off until the next landing. */
  jumping: boolean;
  /** True from being thrown up by something springy until the next landing: a flight, and not a hop of his own. */
  thrown: boolean;
  /** Seconds since Milo last paddled, or pushed off the ground: the water lets him paddle only so often. */
  sincePaddle: number;
  /** His parachute is open: from high up in the air until he stands again. */
  chute: boolean;
}

/** What the air round Milo does, in the world where he can be high up in it. */
export interface AirAround {
  /** Metres of air under his feet, down to the ground, the water, a deck or a cloud. */
  below: number;
  /** Set in a wind from below: how much higher than his feet it carries him; less than nothing where he sinks down to it. */
  upTo?: number;
  /** A wind along the ground, in metres a second. It moves nobody but somebody under a parachute. */
  windX: number;
  windZ: number;
}

export interface LocomotionInput {
  /** Desired direction in world space; length 0..1 (a half-pushed stick walks slowly). */
  moveX: number;
  moveZ: number;
  run: boolean;
  /** Jump was pressed since the last step. */
  jump: boolean;
  /** Milo stood on something at the end of the last step. */
  grounded: boolean;
  inWater: boolean;
  /** Milo is standing on ice: he takes longer to get going, and glides on when he stops. */
  onIce?: boolean;
  /** Direction to turn towards while standing still (for example a friend he is talking to). */
  face?: number;
  /** The jump button is down: he hops again and again, and in the water he paddles. */
  jumpHeld?: boolean;
  /** A hop has a meaning of its own now, as in a game: each one is asked for by itself. */
  strict?: boolean;
  /** How high Milo's feet are. Only the water cares: he never paddles past its ceiling. */
  height?: number;
  /** The air round him, where he has a parachute. */
  air?: AirAround;
}

export interface LocomotionStep {
  /** The movement Milo would like to make this step. */
  dx: number;
  dy: number;
  dz: number;
  jumped: boolean;
  /** Milo kicked upwards in the middle of the water. */
  paddled: boolean;
  /** His parachute has just opened by itself. */
  opened: boolean;
  /** And it was a wind from below that opened it. */
  lifted: boolean;
}

/**
 * The numbers of Milo's tuning that the movement rules use. A world may change
 * some of them: the moon pulls less hard, and under the sea Milo sinks slowly,
 * steers well off the ground and may paddle up to a ceiling.
 */
export type LocomotionTuning = Readonly<
  Record<
    | "walkSpeed"
    | "runSpeed"
    | "groundAcceleration"
    | "iceAcceleration"
    | "airAcceleration"
    | "turnLambda"
    | "wadeSpeedFactor"
    | "gravity"
    | "jumpSpeed"
    | "maxFallSpeed"
    | "coyoteTime"
    | "jumpBufferTime"
    | "strictBufferTime"
    | "hopRest"
    | "paddleSpeed"
    | "paddleInterval"
    | "chuteOpens"
    | "chuteFall"
    | "chuteDrift"
    | "chuteAcceleration"
    | "windLift",
    number
  >
> & {
  /** Set where Milo swims: the height his feet never paddle past. */
  readonly swimCeiling?: number;
  /** Set where Milo has a parachute on his back. */
  readonly chute?: boolean;
};

/** What the movement rules need to know about a world: how hard it pulls, as a share of the usual, whether it is under water, and whether it goes so high that Milo has a parachute. */
export interface Pull {
  gravity?: number;
  swim?: { ceiling: number };
  chute?: boolean;
}

const TUNINGS = new Map<string, LocomotionTuning>();

/**
 * Milo's tuning in a world. He walks, runs and takes off the same everywhere;
 * only the pull back down changes, so on the moon the same jump carries him
 * higher and he floats down slowly. Under the sea he also sinks no faster than
 * a gentle drift and steers in the water nearly as well as on the ground.
 */
export function tuningIn(world: Pull): LocomotionTuning {
  const share = world.gravity ?? 1;
  const ceiling = world.swim?.ceiling;
  const chute = world.chute === true;
  if (share === 1 && ceiling === undefined && !chute) return PLAYER;
  const key = `${share}|${ceiling ?? ""}|${chute}`;
  let tuning = TUNINGS.get(key);
  if (!tuning) {
    tuning =
      ceiling === undefined
        ? { ...PLAYER, gravity: PLAYER.gravity * share, ...(chute && { chute }) }
        : {
            ...PLAYER,
            gravity: PLAYER.gravity * share,
            maxFallSpeed: PLAYER.sinkSpeed,
            airAcceleration: PLAYER.swimAcceleration,
            swimCeiling: ceiling,
          };
    TUNINGS.set(key, tuning);
  }
  return tuning;
}

/** How high a plain jump lifts Milo in a world. */
export function jumpHeightIn(world: Pull): number {
  const tuning = tuningIn(world);
  return (tuning.jumpSpeed * tuning.jumpSpeed) / (2 * tuning.gravity);
}

/** How high Milo flies off something bouncy that throws him up at `speed`. */
export function bounceHeightIn(world: Pull, speed: number): number {
  return (speed * speed) / (2 * tuningIn(world).gravity);
}

export function createLocomotion(yaw: number): Locomotion {
  return { vx: 0, vz: 0, vy: 0, yaw, airTime: 0, jumpBuffer: 0, stood: 0, jumping: false, thrown: false, sincePaddle: 10, chute: false };
}

/**
 * Advances Milo's intentions by one physics step and returns the movement he
 * would like to make. Mutates `state`.
 */
export function stepLocomotion(
  state: Locomotion,
  input: LocomotionInput,
  dt: number,
  tuning: LocomotionTuning = PLAYER,
): LocomotionStep {
  // --- Timers ---
  if (input.grounded) {
    state.airTime = 0;
    state.stood += dt;
    state.chute = false;
    if (state.vy <= 0) {
      state.jumping = false;
      state.thrown = false;
      // Standing: forget any falling speed, so it never builds up underfoot.
      state.vy = 0;
    }
  } else {
    state.airTime += dt;
    state.stood = 0;
  }
  // Under the sea a held button asks for the next paddle, and a tap is remembered until the water allows one.
  const ceiling = tuning.swimCeiling;
  const swims = ceiling !== undefined;
  state.sincePaddle += dt;
  const again = input.jumpHeld === true && (swims || (input.strict !== true && state.stood >= tuning.hopRest));
  if (input.jump || again) {
    const early = input.strict ? tuning.strictBufferTime : tuning.jumpBufferTime;
    state.jumpBuffer = swims ? Math.max(early, tuning.paddleInterval) : early;
  } else {
    state.jumpBuffer = Math.max(0, state.jumpBuffer - dt);
  }

  // --- High up: his parachute opens by itself ---
  const air = tuning.chute ? input.air : undefined;
  const opened = air !== undefined && !input.grounded && !state.chute && chuteOpens(state, air, tuning);
  if (opened) state.chute = true;
  const floats = state.chute ? air : undefined;

  // --- Walking and running: glide towards the wanted speed ---
  const onFoot = (input.run ? tuning.runSpeed : tuning.walkSpeed) * (input.inWater ? tuning.wadeSpeedFactor : 1);
  const topSpeed = floats ? tuning.chuteDrift : onFoot;
  const wantX = input.moveX * topSpeed + (floats?.windX ?? 0);
  const wantZ = input.moveZ * topSpeed + (floats?.windZ ?? 0);
  const gapX = wantX - state.vx;
  const gapZ = wantZ - state.vz;
  const gap = Math.hypot(gapX, gapZ);
  const grip = !input.grounded ? tuning.airAcceleration : input.onIce ? tuning.iceAcceleration : tuning.groundAcceleration;
  const change = (floats ? tuning.chuteAcceleration : grip) * dt;
  if (gap <= change) {
    state.vx = wantX;
    state.vz = wantZ;
  } else {
    state.vx += (gapX / gap) * change;
    state.vz += (gapZ / gap) * change;
  }

  // --- Facing ---
  if (Math.hypot(input.moveX, input.moveZ) > 0.05) {
    state.yaw = dampAngle(state.yaw, Math.atan2(input.moveX, input.moveZ), tuning.turnLambda, dt);
  } else if (input.face !== undefined) {
    state.yaw = dampAngle(state.yaw, input.face, tuning.turnLambda * 0.6, dt);
  }

  // --- Jumping: forgiving on both sides of the edge ---
  let jumped = false;
  let paddled = false;
  if (state.jumpBuffer > 0 && !state.jumping && state.airTime <= tuning.coyoteTime) {
    state.vy = tuning.jumpSpeed;
    state.jumping = true;
    state.jumpBuffer = 0;
    // A push off the ground is a paddle's worth: the next one waits its turn.
    state.sincePaddle = 0;
    jumped = true;
  } else if (swims && state.jumpBuffer > 0 && !input.grounded && state.sincePaddle >= tuning.paddleInterval) {
    // Swimming: a kick upwards from wherever Milo is in the water.
    state.vy = Math.max(state.vy, tuning.paddleSpeed);
    state.jumping = true;
    state.jumpBuffer = 0;
    state.sincePaddle = 0;
    paddled = true;
  }

  // The water has a ceiling: Milo never rises faster than would carry him just up to it.
  if (swims && input.height !== undefined && state.vy > 0) {
    state.vy = Math.min(state.vy, Math.sqrt(2 * tuning.gravity * Math.max(0, ceiling - input.height)));
  }

  // Gravity, averaged over the step so jump heights match the tuning exactly.
  const before = state.vy;
  state.vy = Math.max(before - tuning.gravity * dt, -tuning.maxFallSpeed);
  const borne = floats ?? (air?.upTo !== undefined ? air : undefined);
  if (borne) state.vy = borneAt(before, state.vy, borne, tuning, dt);

  return { dx: state.vx * dt, dy: ((before + state.vy) / 2) * dt, dz: state.vz * dt, jumped, paddled, opened, lifted: opened && air.upTo !== undefined };
}

/** Milo falls this long before his parachute opens, so that it is felt to catch him. */
const DROPS = 0.2;
/** In a wind from below it opens once there is this much air under him. */
const LIFTED = 1;
/** How soon the parachute or the wind has him, and how softly he comes to where a wind ends. */
const CATCHES = 6;
const EASES = 1.4;

/** Whether it is time for his parachute: he comes down from high up, or a wind lifts him. */
function chuteOpens(state: Locomotion, air: AirAround, tuning: LocomotionTuning): boolean {
  if (air.upTo !== undefined) return air.below > LIFTED;
  return state.vy <= 0 && state.airTime > DROPS && air.below > tuning.chuteOpens;
}

/**
 * How fast he rises, borne by his parachute or by a wind from below. Rising
 * faster than that he is slowed by the pull of the ground, as anywhere (that
 * is `falling`); falling faster he is caught softly.
 */
function borneAt(before: number, falling: number, air: AirAround, tuning: LocomotionTuning, dt: number): number {
  const goal = air.upTo === undefined ? -tuning.chuteFall : clamp(air.upTo * EASES, -tuning.chuteFall, tuning.windLift);
  return before > goal ? Math.max(goal, falling) : expDamp(before, goal, CATCHES, dt);
}

/** Sends Milo flying upwards, for bouncy mushrooms. */
export function bounceUp(state: Locomotion, speed: number): void {
  state.vy = speed;
  state.jumping = true;
  state.thrown = true;
  state.jumpBuffer = 0;
  state.chute = false;
}

/** Sends Milo off in the middle of the air, out of a plane, with his parachute open from the start. */
export function jumpOut(state: Locomotion, speed: { vx: number; vy: number; vz: number }): void {
  state.vx = speed.vx;
  state.vy = speed.vy;
  state.vz = speed.vz;
  state.jumping = true;
  state.thrown = true;
  state.jumpBuffer = 0;
  // He has been in the air for a while: this is no moment to jump from the ground.
  state.airTime = 1;
  state.chute = true;
}

/** How far inside the edge of a world's ground the safety net hangs. */
const EDGE_MARGIN = 4;
/** Lower than this, Milo is under the sea floor of every world. */
const TOO_DEEP = -1.6;

/**
 * True when Milo has ended up somewhere he never should be: under the sea
 * floor, past the edge of the world's ground, or nowhere at all. The game then
 * floats him back to the last dry place he stood on.
 *
 * @param size side length of the world's square of ground
 */
export function isLost(x: number, feet: number, z: number, size: number): boolean {
  if (!Number.isFinite(x + feet + z)) return true;
  const edge = size / 2 - EDGE_MARGIN;
  return feet < TOO_DEEP || Math.abs(x) > edge || Math.abs(z) > edge;
}

/**
 * Stops Milo walking into deep water. He slides along the shore rather than
 * stopping dead. If he ever ends up too deep anyway he may move anywhere that
 * is not deeper still, so he can always walk back towards land.
 *
 * @param heightAt height of the sea floor (or ground) at a point
 * @param limit    ground lower than this is out of bounds
 */
export function keepOnLand(
  x: number,
  z: number,
  dx: number,
  dz: number,
  heightAt: (x: number, z: number) => number,
  limit: number,
): { dx: number; dz: number } {
  const here = heightAt(x, z);
  const allowed = (nx: number, nz: number) => {
    const there = heightAt(nx, nz);
    return there > limit || there >= here;
  };
  if (allowed(x + dx, z + dz)) return { dx, dz };
  if (dz !== 0 && allowed(x, z + dz)) return { dx: 0, dz };
  if (dx !== 0 && allowed(x + dx, z)) return { dx, dz: 0 };
  return { dx: 0, dz: 0 };
}

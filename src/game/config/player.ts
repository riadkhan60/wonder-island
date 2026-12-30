/** Tuning for Milo. Forgiving on purpose: this is a game for small hands. */
export const PLAYER = {
  /** Capsule collider: radius and half height of the straight part. */
  radius: 0.38,
  halfHeight: 0.22,
  /** Height of the capsule centre above Milo's feet (radius + halfHeight). */
  centerHeight: 0.6,

  walkSpeed: 3.6,
  runSpeed: 6.4,
  /** How quickly Milo reaches his target speed on the ground / in the air. */
  groundAcceleration: 30,
  airAcceleration: 14,
  /** On ice Milo glides: from a walk he slides about one hop before he stops. */
  iceAcceleration: 8,
  /** Turning smoothness (higher is snappier). */
  turnLambda: 12,
  /** Slower in shallow water, with happy splashes. */
  wadeSpeedFactor: 0.72,

  gravity: 24,
  jumpSpeed: 9,
  maxFallSpeed: 22,

  /**
   * Swimming, in a world under the sea. Every press of the jump button is a
   * paddle upwards from wherever Milo is in the water, and holding the button
   * down paddles again and again, about three times a second. Let go, and he
   * sinks slowly, like a leaf.
   */
  paddleSpeed: 6,
  paddleInterval: 0.32,
  sinkSpeed: 3,
  /** In the water Milo steers nearly as well as on the ground: he spends most of his time off it. */
  swimAcceleration: 22,

  /**
   * High up, in the one world that goes so high. His parachute opens as soon as
   * he comes down with more than `chuteOpens` metres of air under him, which is
   * further than any hop or bounce takes him, and stays open until he stands.
   * He floats down at `chuteFall` and is steered at up to `chuteDrift`; a wind
   * from below lifts him at up to `windLift`.
   */
  chuteOpens: 5.5,
  chuteFall: 2.2,
  chuteDrift: 5,
  chuteAcceleration: 9,
  windLift: 6,

  /** Grace periods that make jumps feel fair for young players. */
  coyoteTime: 0.15,
  jumpBufferTime: 0.3,
  /** The same where a hop is an answer or a note: only just early enough to be meant for this one. */
  strictBufferTime: 0.15,
  /** With the button held he hops again and again, and stands this long in between. */
  hopRest: 0.12,

  /** Joystick push beyond which Milo runs instead of walks: the knob is three quarters of its way out then. */
  runThreshold: 0.7,

  /** Distance from Milo's centre at which a star is collected. */
  collectRadius: 1.3,
  /** Distance at which hiding ducklings and chicks notice Milo and start following. */
  littleOneFindRadius: 2.4,
  /** How close Milo must be to talk to a friend. */
  interactRadius: 3.4,
} as const;

/**
 * How much the camera takes in from top to bottom, in degrees, on a screen
 * `aspect` times as wide as it is tall: the usual view on a screen as wide as
 * it is tall or wider, opening out steadily on a taller one, to the upright
 * view on one twice as tall as it is wide or taller.
 */
export function viewAngle(aspect: number): number {
  return aspect < 1 ? CAMERA.fov + (CAMERA.portraitFov - CAMERA.fov) * Math.min(1, (1 - aspect) / 0.5) : CAMERA.fov;
}

export const CAMERA = {
  /** The angle of the lens, top to bottom, in degrees. */
  fov: 50,
  /** Tall phone screens get a wider lens so the world does not feel cramped. */
  portraitFov: 66,
  /** Distance behind Milo in landscape; portrait screens pull back a little. */
  distance: 9.5,
  portraitDistance: 12.5,
  minDistance: 6,
  maxDistance: 15,
  /** Downward tilt in radians. */
  pitch: 0.4,
  minPitch: 0.16,
  maxPitch: 1.15,
  /** Height above Milo's feet that the camera looks at. */
  targetHeight: 1.7,
  followLambda: 6,
  rotateLambda: 10,
  /** Radians of orbit per pixel of drag. */
  dragSensitivity: 0.006,
  keyRotateSpeed: 1.8,
  /** How quickly the camera swings round behind Milo while he walks (radians per second). */
  autoTurnSpeed: 0.8,
  /** Seconds the camera leaves the view alone after the player turned it by hand. */
  autoTurnDelay: 2.5,
} as const;

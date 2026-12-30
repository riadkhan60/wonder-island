import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import {
  bounceHeightIn,
  bounceUp,
  createLocomotion,
  isLost,
  jumpHeightIn,
  jumpOut,
  keepOnLand,
  stepLocomotion,
  tuningIn,
  type AirAround,
  type Locomotion,
  type LocomotionInput,
} from "./locomotion";

const DT = 1 / 60;

function input(overrides: Partial<LocomotionInput> = {}): LocomotionInput {
  return { moveX: 0, moveZ: 0, run: false, jump: false, grounded: true, inWater: false, ...overrides };
}

/** Runs the same input for a number of steps and returns the total distance moved. */
function run(state: Locomotion, steps: number, overrides: Partial<LocomotionInput> = {}) {
  let x = 0;
  let y = 0;
  let z = 0;
  let jumps = 0;
  for (let i = 0; i < steps; i++) {
    const step = stepLocomotion(state, input(overrides), DT);
    x += step.dx;
    y += step.dy;
    z += step.dz;
    if (step.jumped) jumps++;
  }
  return { x, y, z, jumps };
}

describe("walking and running", () => {
  it("stands still without input", () => {
    const state = createLocomotion(0);
    const moved = run(state, 30);
    expect(moved.x).toBe(0);
    expect(moved.z).toBe(0);
  });

  it("reaches walking speed and no more", () => {
    const state = createLocomotion(0);
    run(state, 60, { moveZ: 1 });
    expect(Math.hypot(state.vx, state.vz)).toBeCloseTo(3.6, 5);
  });

  it("runs faster than it walks", () => {
    const state = createLocomotion(0);
    run(state, 60, { moveZ: 1, run: true });
    expect(Math.hypot(state.vx, state.vz)).toBeCloseTo(6.4, 5);
  });

  it("moves slower when the stick is pushed only half way", () => {
    const state = createLocomotion(0);
    run(state, 60, { moveX: 0.5 });
    expect(state.vx).toBeCloseTo(1.8, 5);
  });

  it("speeds up gradually instead of instantly", () => {
    const state = createLocomotion(0);
    stepLocomotion(state, input({ moveZ: 1 }), DT);
    // One step of ground acceleration: 30 units/s² for 1/60 s.
    expect(state.vz).toBeCloseTo(0.5, 5);
  });

  it("slows to a stop when the input is released", () => {
    const state = createLocomotion(0);
    run(state, 60, { moveZ: 1 });
    run(state, 30);
    expect(state.vz).toBe(0);
  });

  it("wades more slowly through water", () => {
    const state = createLocomotion(0);
    run(state, 60, { moveZ: 1, inWater: true });
    expect(state.vz).toBeCloseTo(3.6 * 0.72, 5);
  });

  it("steers less sharply in the air", () => {
    const ground = createLocomotion(0);
    const air = createLocomotion(0);
    stepLocomotion(ground, input({ moveX: 1 }), DT);
    stepLocomotion(air, input({ moveX: 1, grounded: false }), DT);
    expect(air.vx).toBeLessThan(ground.vx);
    expect(air.vx).toBeGreaterThan(0);
  });
});

describe("sliding on ice", () => {
  it("keeps gliding after the stick is released", () => {
    const grass = createLocomotion(0);
    const ice = createLocomotion(0);
    run(grass, 90, { moveZ: 1 });
    run(ice, 90, { moveZ: 1, onIce: true });
    // A quarter of a second later Milo has stopped on grass, and is still moving on ice.
    run(grass, 15);
    run(ice, 15, { onIce: true });
    expect(grass.vz).toBe(0);
    expect(ice.vz).toBeGreaterThan(1);
  });

  it("slides to a stop within a hop or two from a walk", () => {
    const state = createLocomotion(0);
    run(state, 90, { moveZ: 1, onIce: true });
    const slid = run(state, 120, { onIce: true });
    expect(state.vz).toBe(0);
    expect(slid.z).toBeGreaterThan(0.5);
    expect(slid.z).toBeLessThan(1.2);
  });

  it("never slides further than three hops, even from a full run", () => {
    const state = createLocomotion(0);
    run(state, 120, { moveZ: 1, run: true, onIce: true });
    const slid = run(state, 240, { onIce: true });
    expect(state.vz).toBe(0);
    expect(slid.z).toBeLessThan(3);
  });

  it("still reaches full walking speed", () => {
    const state = createLocomotion(0);
    run(state, 90, { moveZ: 1, onIce: true });
    expect(state.vz).toBeCloseTo(3.6, 5);
  });

  it("takes longer to get going than on grass", () => {
    const grass = createLocomotion(0);
    const ice = createLocomotion(0);
    stepLocomotion(grass, input({ moveZ: 1 }), DT);
    stepLocomotion(ice, input({ moveZ: 1, onIce: true }), DT);
    expect(ice.vz).toBeGreaterThan(0);
    expect(ice.vz).toBeLessThan(grass.vz);
  });

  it("changes nothing while Milo is in the air above the ice", () => {
    const plain = createLocomotion(0);
    const overIce = createLocomotion(0);
    stepLocomotion(plain, input({ moveX: 1, grounded: false }), DT);
    stepLocomotion(overIce, input({ moveX: 1, grounded: false, onIce: true }), DT);
    expect(overIce.vx).toBe(plain.vx);
  });
});

describe("facing", () => {
  it("turns to face the way it walks", () => {
    const state = createLocomotion(0);
    run(state, 60, { moveX: 1 });
    // +x is a quarter turn from +z.
    expect(state.yaw).toBeCloseTo(Math.PI / 2, 2);
  });

  it("keeps facing the same way after stopping", () => {
    const state = createLocomotion(0);
    run(state, 60, { moveX: -1 });
    const yaw = state.yaw;
    run(state, 30);
    expect(state.yaw).toBe(yaw);
  });

  it("turns towards a friend while standing still", () => {
    const state = createLocomotion(0);
    run(state, 90, { face: Math.PI });
    expect(Math.abs(state.yaw)).toBeCloseTo(Math.PI, 2);
  });
});

describe("jumping", () => {
  it("jumps from the ground", () => {
    const state = createLocomotion(0);
    const step = stepLocomotion(state, input({ jump: true }), DT);
    expect(step.jumped).toBe(true);
    expect(step.dy).toBeGreaterThan(0);
  });

  it("rises to about 1.7 units before coming back down", () => {
    const state = createLocomotion(0);
    let height = 0;
    let peak = 0;
    height += stepLocomotion(state, input({ jump: true }), DT).dy;
    for (let i = 0; i < 120; i++) {
      height += stepLocomotion(state, input({ grounded: false }), DT).dy;
      peak = Math.max(peak, height);
    }
    // jumpSpeed² / (2 · gravity) = 81 / 48
    expect(peak).toBeGreaterThan(1.55);
    expect(peak).toBeLessThan(1.75);
    expect(height).toBeLessThan(0);
  });

  it("cannot jump again in mid air", () => {
    const state = createLocomotion(0);
    stepLocomotion(state, input({ jump: true }), DT);
    const moved = run(state, 20, { grounded: false, jump: true });
    expect(moved.jumps).toBe(0);
  });

  it("still jumps just after walking off a ledge", () => {
    const state = createLocomotion(0);
    run(state, 10);
    // 0.1 s in the air is inside the 0.15 s grace period.
    run(state, 6, { grounded: false });
    const step = stepLocomotion(state, input({ grounded: false, jump: true }), DT);
    expect(step.jumped).toBe(true);
  });

  it("does not jump long after walking off a ledge", () => {
    const state = createLocomotion(0);
    run(state, 10);
    run(state, 20, { grounded: false });
    const step = stepLocomotion(state, input({ grounded: false, jump: true }), DT);
    expect(step.jumped).toBe(false);
  });

  it("remembers a jump pressed just before landing", () => {
    const state = createLocomotion(0);
    run(state, 30, { grounded: false });
    // Pressed 0.1 s before touching down: well inside the 0.3 s buffer.
    stepLocomotion(state, input({ grounded: false, jump: true }), DT);
    run(state, 5, { grounded: false });
    const step = stepLocomotion(state, input({ grounded: true }), DT);
    expect(step.jumped).toBe(true);
  });

  it("forgets a jump pressed too early", () => {
    const state = createLocomotion(0);
    run(state, 30, { grounded: false });
    stepLocomotion(state, input({ grounded: false, jump: true }), DT);
    run(state, 20, { grounded: false });
    const step = stepLocomotion(state, input({ grounded: true }), DT);
    expect(step.jumped).toBe(false);
  });

  it("can jump again after landing", () => {
    const state = createLocomotion(0);
    stepLocomotion(state, input({ jump: true }), DT);
    run(state, 60, { grounded: false });
    run(state, 2, { grounded: true });
    const step = stepLocomotion(state, input({ jump: true }), DT);
    expect(step.jumped).toBe(true);
  });

  it("never falls faster than the speed limit", () => {
    const state = createLocomotion(0);
    run(state, 600, { grounded: false });
    expect(state.vy).toBe(-22);
  });

  it("does not build up falling speed while standing", () => {
    const state = createLocomotion(0);
    run(state, 600);
    expect(state.vy).toBeGreaterThan(-1);
  });
});

describe("bouncing", () => {
  it("launches upwards at the given speed", () => {
    const state = createLocomotion(0);
    bounceUp(state, 12.5);
    const step = stepLocomotion(state, input({ grounded: true }), DT);
    expect(step.dy).toBeGreaterThan(0.15);
    expect(state.vy).toBeGreaterThan(11);
  });

  it("does not allow a jump in the middle of a bounce", () => {
    const state = createLocomotion(0);
    bounceUp(state, 12.5);
    const moved = run(state, 10, { grounded: false, jump: true });
    expect(moved.jumps).toBe(0);
  });
});

describe("keeping Milo on the island", () => {
  // A beach that slopes down to the east: the sea floor is 5 - x, so it is
  // "too deep" (below -1) everywhere east of x = 6.
  const seabed = (x: number) => 5 - x;
  const LIMIT = -1;

  it("allows moves that stay on land", () => {
    expect(keepOnLand(0, 0, 1, 2, seabed, LIMIT)).toEqual({ dx: 1, dz: 2 });
  });

  it("slides along the shore instead of stopping dead", () => {
    expect(keepOnLand(5.9, 0, 0.5, 0.5, seabed, LIMIT)).toEqual({ dx: 0, dz: 0.5 });
  });

  it("stops a move that would only lead into deep water", () => {
    expect(keepOnLand(5.9, 0, 0.5, 0, seabed, LIMIT)).toEqual({ dx: 0, dz: 0 });
  });

  it("lets Milo walk back out if he is somehow already in deep water", () => {
    expect(keepOnLand(7, 0, -0.5, 0, seabed, LIMIT)).toEqual({ dx: -0.5, dz: 0 });
  });

  it("never lets him wade deeper once he has slipped past the limit", () => {
    expect(keepOnLand(6.05, 0, 0.5, 0, seabed, LIMIT)).toEqual({ dx: 0, dz: 0 });
  });

  it("still lets him slide along the shore after slipping past the limit", () => {
    expect(keepOnLand(6.05, 0, 0.5, 0.5, seabed, LIMIT)).toEqual({ dx: 0, dz: 0.5 });
  });
});

describe("low gravity", () => {
  /** A world where things fall half as fast, like the moon of this game. */
  const MOON = { gravity: 0.5 };

  it("leaves Milo's tuning alone in a world with ordinary gravity", () => {
    expect(tuningIn({})).toBe(PLAYER);
    expect(tuningIn({ gravity: 1 })).toBe(PLAYER);
  });

  it("only changes how hard he is pulled down, never how he walks, runs or takes off", () => {
    const tuning = tuningIn(MOON);
    expect(tuning.gravity).toBe(PLAYER.gravity * 0.5);
    expect(tuning).toEqual({ ...PLAYER, gravity: PLAYER.gravity * 0.5 });
  });

  it("hands out the same tuning every time it is asked, so nothing new is made on every step", () => {
    expect(tuningIn(MOON)).toBe(tuningIn({ gravity: 0.5 }));
  });

  it("knows how high a jump goes in a world", () => {
    expect(jumpHeightIn({})).toBeCloseTo(81 / 48, 6);
    expect(jumpHeightIn(MOON)).toBeCloseTo(81 / 24, 6);
  });

  it("knows how high a bounce goes in a world", () => {
    expect(bounceHeightIn({}, 12.5)).toBeCloseTo(156.25 / 48, 6);
    expect(bounceHeightIn(MOON, 12.5)).toBeCloseTo(156.25 / 24, 6);
  });

  it("lifts Milo twice as high at half the gravity, and keeps him in the air twice as long", () => {
    const flight = (tuning: ReturnType<typeof tuningIn>) => {
      const state = createLocomotion(0);
      let height = stepLocomotion(state, input({ jump: true }), DT, tuning).dy;
      let peak = height;
      let steps = 1;
      while (height > 0 && steps < 600) {
        height += stepLocomotion(state, input({ grounded: false }), DT, tuning).dy;
        peak = Math.max(peak, height);
        steps++;
      }
      return { peak, seconds: steps * DT };
    };
    const earth = flight(tuningIn({}));
    const moon = flight(tuningIn(MOON));
    expect(moon.peak / earth.peak).toBeGreaterThan(1.95);
    expect(moon.peak / earth.peak).toBeLessThan(2.05);
    expect(moon.seconds / earth.seconds).toBeGreaterThan(1.9);
    expect(moon.seconds / earth.seconds).toBeLessThan(2.1);
  });

  it("lands as softly as anywhere else: a jump comes down no faster than it went up", () => {
    const state = createLocomotion(0);
    const tuning = tuningIn(MOON);
    let height = stepLocomotion(state, input({ jump: true }), DT, tuning).dy;
    while (height > 0) height += stepLocomotion(state, input({ grounded: false }), DT, tuning).dy;
    expect(-state.vy).toBeLessThanOrEqual(PLAYER.jumpSpeed + 0.3);
  });
});

describe("swimming", () => {
  /** A world under the sea, like the reef of this game: Milo may paddle up to 14 above the waves' zero. */
  const SEA = { gravity: 0.5, swim: { ceiling: 14 } };
  const sea = tuningIn(SEA);

  /** Steps Milo through the water with the same input, keeping track of how high his feet are. */
  function swim(state: Locomotion, steps: number, from: number, overrides: Partial<LocomotionInput> = {}) {
    let height = from;
    let peak = from;
    let paddles = 0;
    let jumps = 0;
    for (let i = 0; i < steps; i++) {
      const step = stepLocomotion(state, input({ grounded: false, ...overrides, height }), DT, sea);
      height += step.dy;
      peak = Math.max(peak, height);
      if (step.paddled) paddles++;
      if (step.jumped) jumps++;
    }
    return { height, peak, paddles, jumps };
  }

  /** Milo in the middle of the water, long after his last jump. */
  function floating(): Locomotion {
    const state = createLocomotion(0);
    state.airTime = 1;
    state.jumping = true;
    return state;
  }

  it("changes nothing on dry land: no paddle, no ceiling, the same tuning as ever", () => {
    expect(tuningIn({}).swimCeiling).toBeUndefined();
    const state = floating();
    const step = stepLocomotion(state, input({ grounded: false, jump: true, jumpHeld: true, height: 3 }), DT);
    expect(step.paddled).toBe(false);
    expect(step.jumped).toBe(false);
    expect(state.vy).toBeLessThan(0);
  });

  it("walks, runs and takes off under the sea just as on land", () => {
    expect(sea.walkSpeed).toBe(PLAYER.walkSpeed);
    expect(sea.runSpeed).toBe(PLAYER.runSpeed);
    expect(sea.jumpSpeed).toBe(PLAYER.jumpSpeed);
    expect(sea.gravity).toBe(PLAYER.gravity * 0.5);
    expect(sea.swimCeiling).toBe(14);
    // The same tuning every time it is asked, so nothing new is made on every step.
    expect(tuningIn({ gravity: 0.5, swim: { ceiling: 14 } })).toBe(sea);
    // A world with the same pull and no water keeps its own.
    expect(tuningIn({ gravity: 0.5 })).not.toBe(sea);
    expect(tuningIn({ gravity: 0.5 }).swimCeiling).toBeUndefined();
  });

  it("paddles upwards from the middle of the water when jump is pressed", () => {
    const state = floating();
    const step = stepLocomotion(state, input({ grounded: false, jump: true, height: 3 }), DT, sea);
    expect(step.paddled).toBe(true);
    // A paddle is not a jump: it makes its own sound and its own little kick.
    expect(step.jumped).toBe(false);
    expect(state.vy).toBeGreaterThan(PLAYER.paddleSpeed - 0.5);
    expect(step.dy).toBeGreaterThan(0);
  });

  it("lifts him about a bunny's height and a half with one paddle", () => {
    const state = floating();
    const before = 3;
    const first = stepLocomotion(state, input({ grounded: false, jump: true, height: before }), DT, sea);
    const { peak } = swim(state, 120, before + first.dy);
    expect(peak - before).toBeGreaterThan(1.2);
    expect(peak - before).toBeLessThan(2);
  });

  it("keeps paddling, again and again, while jump is held down", () => {
    const state = floating();
    const { height, paddles } = swim(state, 120, 3, { jumpHeld: true });
    // Two seconds: a paddle about three times a second.
    expect(paddles).toBeGreaterThanOrEqual(5);
    expect(paddles).toBeLessThanOrEqual(8);
    // He rises steadily: more than a walking pace, slower than a run.
    expect(height - 3).toBeGreaterThan(6);
    expect(height - 3).toBeLessThan(11);
  });

  it("does not paddle faster than the water allows, however fast the button is tapped", () => {
    const state = floating();
    let height = 3;
    let paddles = 0;
    for (let i = 0; i < 60; i++) {
      // A tap on every other step: thirty presses in one second.
      const step = stepLocomotion(state, input({ grounded: false, jump: i % 2 === 0, height }), DT, sea);
      height += step.dy;
      if (step.paddled) paddles++;
    }
    expect(paddles).toBeGreaterThanOrEqual(3);
    expect(paddles).toBeLessThanOrEqual(4);
  });

  it("remembers a tap that came a moment too soon after the last paddle", () => {
    const state = floating();
    let height = 3;
    height += stepLocomotion(state, input({ grounded: false, jump: true, height }), DT, sea).dy;
    // A second tap, a fifth of a second later: too soon for another paddle, but not forgotten.
    let paddles = 0;
    for (let i = 0; i < 30; i++) {
      const step = stepLocomotion(state, input({ grounded: false, jump: i === 11, height }), DT, sea);
      height += step.dy;
      if (step.paddled) paddles++;
    }
    expect(paddles).toBe(1);
  });

  it("sinks slowly when nothing is pressed, never faster than a gentle drift", () => {
    const state = floating();
    const { height } = swim(state, 240, 10);
    expect(-state.vy).toBeCloseTo(PLAYER.sinkSpeed, 5);
    expect(PLAYER.sinkSpeed).toBeLessThan(PLAYER.walkSpeed);
    // Four seconds of sinking: far less than a fall through the air would be.
    expect(10 - height).toBeLessThan(PLAYER.sinkSpeed * 4 + 0.01);
    expect(10 - height).toBeGreaterThan(PLAYER.sinkSpeed * 3);
  });

  it("never paddles above the ceiling, however long jump is held", () => {
    const state = floating();
    const { peak, height } = swim(state, 60 * 30, 3, { jumpHeld: true });
    expect(peak).toBeLessThanOrEqual(14 + 0.05);
    // He bobs just under it: holding on keeps him up there.
    expect(height).toBeGreaterThan(14 - 1.5);
  });

  it("stops a bounce at the ceiling too", () => {
    const state = floating();
    bounceUp(state, 12.5);
    const { peak } = swim(state, 240, 11);
    expect(peak).toBeLessThanOrEqual(14 + 0.05);
    expect(peak).toBeGreaterThan(13.5);
  });

  it("jumps off the sea floor like anywhere else, and paddles on from the top of the jump while jump is held", () => {
    const state = createLocomotion(0);
    let height = 1.6;
    const first = stepLocomotion(state, input({ jump: true, jumpHeld: true, height }), DT, sea);
    expect(first.jumped).toBe(true);
    expect(first.paddled).toBe(false);
    expect(state.vy).toBeGreaterThan(PLAYER.jumpSpeed - 0.5);
    height += first.dy;
    // The jump is not wasted on a paddle straight away.
    const second = stepLocomotion(state, input({ grounded: false, jumpHeld: true, height }), DT, sea);
    expect(second.paddled).toBe(false);
    height += second.dy;
    const { peak, paddles } = swim(state, 180, height, { jumpHeld: true });
    expect(paddles).toBeGreaterThanOrEqual(3);
    expect(peak).toBeGreaterThan(1.6 + jumpHeightIn(SEA) + 2);
  });

  it("hops again as soon as he lands, while jump is still held", () => {
    const state = createLocomotion(0);
    stepLocomotion(state, input({ jump: true, jumpHeld: true, height: 1.6 }), DT, sea);
    // In the water, then back on the floor with the button still down.
    for (let i = 0; i < 20; i++) stepLocomotion(state, input({ grounded: false, jumpHeld: false, height: 3 }), DT, sea);
    state.vy = -1;
    const landed = stepLocomotion(state, input({ grounded: true, jumpHeld: true, height: 1.6 }), DT, sea);
    expect(landed.jumped).toBe(true);
  });

  it("steers in the water nearly as well as on the ground", () => {
    expect(sea.airAcceleration).toBe(PLAYER.swimAcceleration);
    expect(PLAYER.swimAcceleration).toBeGreaterThan(PLAYER.airAcceleration);
    expect(PLAYER.swimAcceleration).toBeLessThanOrEqual(PLAYER.groundAcceleration);
    const state = floating();
    swim(state, 30, 5, { moveZ: 1 });
    expect(Math.hypot(state.vx, state.vz)).toBeCloseTo(PLAYER.walkSpeed, 5);
  });

  it("hops again after a short rest on dry land, while jump is still held", () => {
    const state = createLocomotion(0);
    expect(run(state, 1, { jump: true, jumpHeld: true }).jumps).toBe(1);
    run(state, 40, { grounded: false, jumpHeld: true });
    state.vy = -1;
    // He stands for a moment first, so that it reads as hop after hop.
    expect(run(state, 6, { jumpHeld: true }).jumps).toBe(0);
    expect(run(state, 4, { jumpHeld: true }).jumps).toBe(1);
  });
});

describe("a hop that has a meaning of its own", () => {
  it("is asked for each by itself: holding jump is one jump, not a row of them", () => {
    const state = createLocomotion(0);
    const first = stepLocomotion(state, input({ jump: true, jumpHeld: true, strict: true }), DT);
    expect(first.jumped).toBe(true);
    for (let i = 0; i < 40; i++) stepLocomotion(state, input({ grounded: false, jumpHeld: true, strict: true }), DT);
    state.vy = -1;
    expect(run(state, 60, { jumpHeld: true, strict: true }).jumps).toBe(0);
  });

  it("is not remembered as long as on a walk", () => {
    for (const [strict, jumps] of [[false, 1], [true, 0]] as const) {
      const state = createLocomotion(0);
      run(state, 30, { grounded: false });
      stepLocomotion(state, input({ grounded: false, jump: true, strict }), DT);
      // 0.25 s too early.
      run(state, 14, { grounded: false, strict });
      expect(run(state, 1, { strict }).jumps).toBe(jumps);
    }
  });
});

describe("high up, under a parachute", () => {
  const HIGH = tuningIn({ chute: true });
  const still = (below: number, more: Partial<AirAround> = {}): AirAround => ({ below, windX: 0, windZ: 0, ...more });

  /** Milo in the air over level ground, from a height until he stands or the time is up. Looks at every step. */
  function fall(
    state: Locomotion,
    from: number,
    seconds: number,
    hands: Partial<LocomotionInput> = {},
    air: (feet: number) => AirAround = (feet) => still(feet),
    look: (feet: number, state: Locomotion) => void = () => {},
    dt = DT,
  ) {
    let feet = from;
    let [x, z, opened, time] = [0, 0, 0, 0];
    let grounded = from <= 0;
    while (time < seconds) {
      const step = stepLocomotion(state, input({ ...hands, grounded, height: feet, air: air(feet) }), dt, HIGH);
      if (step.opened) opened++;
      feet += step.dy;
      x += step.dx;
      z += step.dz;
      time += dt;
      grounded = feet <= 0;
      if (grounded) feet = 0;
      look(feet, state);
      if (grounded && from > 0) break;
    }
    return { feet, x, z, opened, time };
  }

  it("is only there in a world that goes so high", () => {
    expect(HIGH.chute).toBe(true);
    for (const world of [{}, { gravity: 0.5 }, { swim: { ceiling: 6 } }]) expect(tuningIn(world).chute).toBeUndefined();
    expect(tuningIn({ chute: true })).toBe(HIGH);
    // A world with the same pull and none is not taken for one with, nor the other way about.
    for (const gravity of [0.5, 0.7]) {
      const [first, second] = gravity === 0.5 ? [false, true] : [true, false];
      expect([tuningIn({ gravity, chute: first }).chute === true, tuningIn({ gravity, chute: second }).chute === true]).toEqual([first, second]);
      expect(tuningIn({ gravity, chute: true }).gravity).toBeCloseTo(PLAYER.gravity * gravity, 9);
    }
    // Everything he does on the ground is as it is anywhere.
    for (const key of Object.keys(PLAYER) as (keyof typeof PLAYER)[]) if (key in HIGH) expect(HIGH[key as keyof typeof HIGH], key).toBe(PLAYER[key]);
  });

  it("opens soon after he steps off something high, once, and lets him down softly", () => {
    const state = createLocomotion(0);
    let fastest = 0;
    let shutFor = 0;
    const down = fall(state, 20, 20, {}, undefined, (_, now) => {
      fastest = Math.max(fastest, -now.vy);
      if (!now.chute) shutFor += DT;
    });
    expect(down.feet).toBe(0);
    expect(down.opened).toBe(1);
    // A small drop first, so that it is felt to catch him.
    expect(shutFor).toBeGreaterThan(0.1);
    expect(shutFor).toBeLessThan(0.35);
    expect(fastest).toBeLessThan(7);
    expect(-state.vy).toBeCloseTo(PLAYER.chuteFall, 2);
    expect(down.time).toBeGreaterThan(7.5);
    expect(down.time).toBeLessThan(9.5);
  });

  it("stays shut while he still rises, however high up he is, and in a world without one whatever happens", () => {
    const state = createLocomotion(0);
    bounceUp(state, 15);
    let feet = 12;
    while (state.vy > 0) {
      feet += stepLocomotion(state, input({ grounded: false, height: feet, air: still(feet) }), DT, HIGH).dy;
      if (state.vy > 0) expect(state.chute).toBe(false);
    }
    expect(feet).toBeGreaterThan(14);
    expect(fall(state, feet, 1).opened).toBe(1);

    const elsewhere = createLocomotion(0);
    for (let i = 0; i < 90; i++) {
      const step = stepLocomotion(elsewhere, input({ grounded: false, height: 30, air: still(30, { upTo: 5, windX: 4 }) }), DT);
      expect([step.opened, elsewhere.chute, step.dx]).toEqual([false, false, 0]);
    }
    expect(elsewhere.vy).toBeLessThan(-PLAYER.chuteFall * 2);
  });

  it("opens for no jump and no bounce: they go exactly as they go anywhere", () => {
    for (const speed of [PLAYER.jumpSpeed, 12.5, 15]) {
      const [here, there] = [createLocomotion(0), createLocomotion(0)];
      bounceUp(here, speed);
      bounceUp(there, speed);
      let [feet, other] = [0, 0];
      for (let i = 0; i < 90 && (feet > 0 || i === 0); i++) {
        const move = { moveX: 0.6, moveZ: 0.8, run: true, grounded: false };
        const a = stepLocomotion(here, input({ ...move, air: still(feet) }), DT, HIGH);
        const b = stepLocomotion(there, input(move), DT);
        expect(a).toEqual(b);
        expect(here).toEqual(there);
        feet += a.dy;
        other += b.dy;
      }
      expect(feet).toBe(other);
      expect(here.chute).toBe(false);
    }
  });

  it("is steered softly, just as well walking as running, and with half a push at half the speed", () => {
    for (const [push, run] of [[1, true], [1, false], [0.5, false]] as const) {
      const state = createLocomotion(0);
      const soon = fall(state, 40, 0.6, { moveX: push, run });
      expect(state.chute).toBe(true);
      expect(Math.hypot(state.vx, state.vz)).toBeLessThanOrEqual(PLAYER.chuteDrift + 1e-9);
      fall(state, soon.feet, 2, { moveX: push, run });
      expect(state.vx, `${push} ${run}`).toBeCloseTo(PLAYER.chuteDrift * push, 6);
    }
    // And let go, he hangs still again.
    const state = createLocomotion(0);
    fall(state, 60, 2, { moveX: 1 });
    fall(state, 50, 1.5);
    expect(state.vx).toBeCloseTo(0, 6);
  });

  it("is folded away the moment he stands", () => {
    const state = createLocomotion(0);
    fall(state, 12, 20);
    stepLocomotion(state, input({ air: still(0) }), DT, HIGH);
    expect(state.chute).toBe(false);
    // From there on he walks as ever.
    for (let i = 0; i < 30; i++) stepLocomotion(state, input({ moveX: 1, air: still(0) }), DT, HIGH);
    expect(state.vx).toBeCloseTo(PLAYER.walkSpeed, 6);
  });

  it("carries him up in a wind from below, from standing in it to where it ends, and holds him there", () => {
    const TOP = 22;
    const state = createLocomotion(0);
    let [fastest, highest] = [0, 0];
    const up = fall(state, 0, 7, {}, (feet) => still(feet, { upTo: TOP - feet }), (feet, now) => {
      fastest = Math.max(fastest, now.vy);
      highest = Math.max(highest, feet);
    });
    expect(up.opened).toBe(1);
    expect(up.feet).toBeCloseTo(TOP, 1);
    expect(highest).toBeLessThan(TOP + 0.2);
    expect(fastest).toBeLessThanOrEqual(PLAYER.windLift + 1e-9);
    expect(fastest).toBeGreaterThan(PLAYER.windLift * 0.9);
    // It takes hold of him gently.
    const start = createLocomotion(0);
    const first = fall(start, 0, 0.1, {}, (feet) => still(feet, { upTo: TOP - feet }));
    expect(first.feet).toBeGreaterThan(0);
    expect(first.feet).toBeLessThan(0.3);
  });

  it("lets a wind along the ground move him only while he hangs under it", () => {
    const windy = (feet: number) => still(feet, { windX: -8, windZ: 3 });
    const standing = createLocomotion(0);
    expect(fall(standing, 0, 2, {}, windy)).toMatchObject({ x: 0, z: 0 });
    const state = createLocomotion(0);
    fall(state, 60, 4, { moveX: 1 }, windy);
    expect(state.vx).toBeCloseTo(PLAYER.chuteDrift - 8, 6);
    expect(state.vz).toBeCloseTo(3, 6);
  });

  it("opens at once when he jumps out of a plane: up a little out of the seat, then softly down, and there is no jumping from the air", () => {
    const state = createLocomotion(1);
    jumpOut(state, { vx: 7, vy: 6, vz: 0 });
    expect(state.chute).toBe(true);
    let highest = 0;
    const down = fall(state, 10, 20, { jump: true }, undefined, (feet) => {
      highest = Math.max(highest, feet);
    });
    expect(highest).toBeGreaterThan(10.5);
    expect(highest).toBeLessThan(11.2);
    // It is open already: nothing is told a second time.
    expect(down.opened).toBe(0);
    // What the plane gave him along the ground is soon spent.
    expect(down.x).toBeGreaterThan(1);
    expect(down.x).toBeLessThan(4);
    expect(-state.vy).toBeCloseTo(PLAYER.chuteFall, 2);
  });

  it("is folded by something springy, which throws him as high as ever", () => {
    const state = createLocomotion(0);
    fall(state, 12, 2);
    expect(state.chute).toBe(true);
    bounceUp(state, 12.5);
    expect(state.chute).toBe(false);
    const step = stepLocomotion(state, input({ grounded: false, air: still(0.8) }), DT, HIGH);
    expect(step.dy).toBeCloseTo((12.5 - (PLAYER.gravity * DT) / 2) * DT, 9);
  });

  it("floats the same at any picture rate", () => {
    const at = (fps: number) => {
      const state = createLocomotion(0);
      jumpOut(state, { vx: 4, vy: 6, vz: 0 });
      return fall(state, 30, 6, { moveX: -1 }, undefined, undefined, 1 / fps);
    };
    const steady = at(60);
    for (const fps of [30, 90, 144]) {
      expect(at(fps).feet, `${fps}`).toBeCloseTo(steady.feet, 0);
      expect(at(fps).x, `${fps}`).toBeCloseTo(steady.x, 0);
    }
  });
});

describe("the safety net", () => {
  it("leaves Milo alone anywhere on a world's ground, however big the world is", () => {
    // Jungle Falls is 220 across, and its north shore lies more than 90 from the middle.
    expect(isLost(0, 0.2, -92, 220)).toBe(false);
    expect(isLost(88, 1.6, 20, 220)).toBe(false);
    expect(isLost(40, 1.6, -40, 128)).toBe(false);
  });

  it("catches him past the edge of the ground, on any side", () => {
    expect(isLost(0, 0.2, -109, 220)).toBe(true);
    expect(isLost(109, 0.2, 0, 220)).toBe(true);
    expect(isLost(-63, 0.2, 0, 128)).toBe(true);
    expect(isLost(0, 0.2, 63, 128)).toBe(true);
  });

  it("catches him under the sea floor", () => {
    expect(isLost(0, -1.7, 0, 220)).toBe(true);
    expect(isLost(0, -1.5, 0, 220)).toBe(false);
  });

  it("catches him when his place is not a number at all", () => {
    expect(isLost(Number.NaN, 1, 0, 220)).toBe(true);
    expect(isLost(0, Number.POSITIVE_INFINITY, 0, 220)).toBe(true);
    expect(isLost(0, 1, Number.NaN, 220)).toBe(true);
  });
});

describe("tuning", () => {
  it("uses the shared player settings", () => {
    expect(PLAYER.walkSpeed).toBe(3.6);
    expect(PLAYER.runSpeed).toBe(6.4);
    expect(PLAYER.maxFallSpeed).toBe(22);
  });
});

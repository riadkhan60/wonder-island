import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import {
  bounceHeightIn,
  bounceUp,
  createLocomotion,
  isLost,
  jumpHeightIn,
  keepOnLand,
  stepLocomotion,
  tuningIn,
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
    // Pressed 0.1 s before touching down: inside the 0.15 s buffer.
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

  it("holding jump on dry land is one jump, not a row of them", () => {
    const state = createLocomotion(0);
    const first = stepLocomotion(state, input({ jump: true, jumpHeld: true }), DT);
    expect(first.jumped).toBe(true);
    for (let i = 0; i < 40; i++) stepLocomotion(state, input({ grounded: false, jumpHeld: true }), DT);
    state.vy = -1;
    const landed = stepLocomotion(state, input({ grounded: true, jumpHeld: true }), DT);
    expect(landed.jumped).toBe(false);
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

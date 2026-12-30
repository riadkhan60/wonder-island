import { describe, expect, it } from "vitest";
import { BALL, HOLD, rollSpeed, sideways, standingBall, stepBall, type Ball, type BallWorld } from "./ball";
import type { KartEvent, KartInput } from "./kart";

/** A made-up place to roll: some ground, all of one kind, with things standing on it. */
function place(height: (x: number, z: number) => number, more: Partial<BallWorld> = {}): BallWorld {
  return { support: height, ground: height, surface: () => "road", deepWater: -0.75, obstacles: [], ...more };
}
const LEVEL = place(() => 1);
/** Ground that falls away to the north (the way a ball faces at yaw PI), so many metres for each one. */
const hill = (fall: number) => place((_, z) => 50 + z * fall);
const NORTH = Math.PI;
const go: KartInput = { steer: 0, throttle: 1, brake: 0 };
const idle: KartInput = { steer: 0, throttle: 0, brake: 0 };
const back: KartInput = { steer: 0, throttle: 0, brake: 1 };

function roll(world: BallWorld, ball: Ball, input: KartInput | ((ball: Ball, t: number) => KartInput), seconds: number, fps = 60): { ball: Ball; events: KartEvent[] } {
  const events: KartEvent[] = [];
  let now = ball;
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    const step = stepBall(now, typeof input === "function" ? input(now, i / fps) : input, 1 / fps, world);
    now = step.kart;
    events.push(...step.events);
  }
  return { ball: now, events };
}
const at = (world: BallWorld, yaw = NORTH, x = 0, z = 0) => standingBall(world, { x, z, yaw });
/** Level ground with one round thing standing on it. */
const post = (x: number, z: number, reach: number): BallWorld => ({ ...LEVEL, obstacles: [{ x, z, reach }] });
/** How far north it has got. */
const far = (ball: Ball) => -ball.z;

describe("a ball that rolls", () => {
  it("gathers speed as Milo runs, and goes a good deal quicker downhill than on the level, and slower uphill", () => {
    const level = roll(LEVEL, at(LEVEL), go, 6).ball;
    const down = roll(hill(0.12), at(hill(0.12)), go, 6).ball;
    const up = roll(hill(-0.12), at(hill(-0.12)), go, 6).ball;
    expect(level.speed).toBeGreaterThan(7);
    expect(level.speed).toBeLessThan(BALL.legs);
    expect(down.speed).toBeGreaterThan(level.speed * 1.35);
    expect(up.speed).toBeLessThan(level.speed * 0.85);
    // It still gets up, and at more than a walk.
    expect(up.speed).toBeGreaterThan(3);
    // Quickest at the start: it takes a while to get going, like anything heavy.
    expect(roll(LEVEL, at(LEVEL), go, 0.5).ball.speed).toBeLessThan(3.5);
  });

  it("goes slower through grass than on smooth ground, and slowest through water", () => {
    const speeds = (["road", "sand", "water"] as const).map((surface) => roll(LEVEL, at(LEVEL), go, 5).ball && roll({ ...LEVEL, surface: () => surface }, at(LEVEL), go, 5).ball.speed);
    expect(speeds[0]).toBeGreaterThan(speeds[1] + 1.2);
    expect(speeds[1]).toBeGreaterThan(speeds[2] + 1.5);
    expect(speeds[2]).toBeGreaterThan(1.5);
  });

  it("rolls on a good way when Milo stops running, and comes to rest in the end", () => {
    const moving = roll(LEVEL, at(LEVEL), go, 5).ball;
    const soon = roll(LEVEL, moving, idle, 1).ball;
    expect(soon.speed).toBeGreaterThan(moving.speed * 0.8);
    const later = roll(LEVEL, moving, idle, 30).ball;
    expect(rollSpeed(later)).toBe(0);
    expect(far(later) - far(moving)).toBeGreaterThan(15);
  });

  it("settles in the bottom of a dip, having rolled up its sides and back", () => {
    const dip = place((x, z) => (x * x + z * z) * 0.03);
    const start = standingBall(dip, { x: 0, z: 7, yaw: NORTH });
    const pushed = roll(dip, start, go, 0.3).ball;
    let crossed = 0;
    let was = Math.sign(pushed.z);
    const rest = roll(dip, pushed, (ball) => {
      if (Math.sign(ball.z) !== was && ball.z !== 0) {
        crossed++;
        was = Math.sign(ball.z);
      }
      return idle;
    }, 40).ball;
    expect(crossed).toBeGreaterThanOrEqual(2);
    expect(Math.hypot(rest.x, rest.z)).toBeLessThan(1.6);
    expect(rollSpeed(rest)).toBe(0);
  });

  it("rolls back down a hill it has not got over, and does not stick at the top of its way", () => {
    for (const start of [1.7, 2, 2.3, 2.6, 3.1]) {
      const world = hill(-0.25);
      const ball = roll(world, { ...at(world), speed: start }, idle, 3).ball;
      expect(far(ball), `${start}`).toBeLessThan(-4);
    }
  });

  it("stays where it stands until Milo runs, however steep it is there, and whichever way he faces", () => {
    for (const fall of [0, 0.1, 0.4, 0.9]) {
      for (let yaw = 0; yaw < 6; yaw += 1) {
        const world = hill(fall);
        const ball = roll(world, at(world, yaw), idle, 5).ball;
        expect(ball.z, `${fall}`).toBe(0);
        expect(ball.x, `${fall}`).toBe(0);
      }
    }
  });

  it("is stopped by the brake on any slope, and only then backs up", () => {
    for (const fall of [-0.3, 0, 0.3, 0.6]) {
      const world = hill(fall);
      const moving = roll(world, at(world), go, 2.5).ball;
      const from = far(moving);
      let stopped = -1;
      let furthest = 0;
      const after = roll(world, moving, (ball, t) => {
        if (stopped < 0 && rollSpeed(ball) === 0) stopped = t;
        furthest = Math.max(furthest, far(ball) - from);
        return back;
      }, 4).ball;
      expect(stopped, `${fall}`).toBeGreaterThan(0);
      expect(stopped, `${fall}`).toBeLessThan(1.6);
      expect(furthest, `${fall}`).toBeLessThan(11);
      if (fall > 0.5) continue;
      // Backing up a hill or down one, it goes no quicker and not much slower than on the level.
      expect(after.speed, `${fall}`).toBeLessThan(-1);
      expect(after.speed, `${fall}`).toBeGreaterThanOrEqual(-BALL.backTop - 1e-6);
    }
    const level = roll(LEVEL, at(LEVEL), back, 4).ball;
    expect(level.speed).toBeLessThan(-1.5);
    expect(level.speed).toBeGreaterThan(-BALL.backTop);
  });

  it("is held still by both pedals together, whichever way it was rolling and on any slope", () => {
    for (const fall of [-0.4, 0, 0.4]) {
      const world = hill(fall);
      for (const before of [roll(world, at(world), go, 2).ball, roll(world, at(world), back, 2).ball, { ...at(world), drift: 5 }]) {
        const held = roll(world, before, HOLD, 1.6).ball;
        expect(rollSpeed(held), `${fall}`).toBe(0);
        const later = roll(world, held, HOLD, 3).ball;
        expect([later.x, later.z], `${fall}`).toEqual([held.x, held.z]);
      }
    }
  });

  it("turns on the spot, right round, both ways", () => {
    const right = roll(LEVEL, at(LEVEL), { ...idle, steer: 1 }, 3).ball;
    expect([right.x, right.z]).toEqual([0, 0]);
    let turned = 0;
    let was = NORTH;
    roll(LEVEL, at(LEVEL), (ball) => {
      turned += Math.atan2(Math.sin(ball.yaw - was), Math.cos(ball.yaw - was));
      was = ball.yaw;
      return { ...idle, steer: 1 };
    }, 3.2);
    // To the right makes the turn smaller.
    expect(turned).toBeLessThan(-2 * Math.PI);
    const left = roll(LEVEL, at(LEVEL), { ...idle, steer: -1 }, 0.5).ball;
    expect(Math.sin(left.yaw - NORTH)).toBeGreaterThan(0.5);
  });

  it("goes round a bend the way it is steered, and never whips round", () => {
    const moving = roll(LEVEL, at(LEVEL), go, 4).ball;
    const turned = roll(LEVEL, moving, { ...go, steer: 1 }, 2).ball;
    expect(turned.x).toBeGreaterThan(6);
    // It rolls more or less where Milo faces, so the picture and the push agree.
    expect(Math.abs(sideways(turned))).toBeLessThan(turned.speed * 0.6);
    let quickest = 0;
    let was = moving.yaw;
    roll(LEVEL, moving, (ball) => {
      quickest = Math.max(quickest, Math.abs(Math.atan2(Math.sin(ball.yaw - was), Math.cos(ball.yaw - was))) * 60);
      was = ball.yaw;
      return { ...go, steer: -1 };
    }, 2);
    expect(quickest).toBeLessThan(2.4);
  });

  it("comes round to face the way it rolls when nobody steers, so that up a bank and down again Milo runs forwards", () => {
    const side = place((x) => 50 + x * 0.3);
    const ball = roll(side, at(side), go, 2.5).ball;
    // The ground falls to the west: it has gone that way, and looks that way.
    expect(ball.x).toBeLessThan(-1);
    expect(Math.sin(ball.yaw)).toBeLessThan(-0.3);
  });

  it("keeps Milo looking where he was going when it rolls back off something, and turns him gently if it rolls back far", () => {
    const wall = post(0, -9, 1);
    let ball = roll(wall, at(wall), go, 1.9).ball;
    while (ball.speed > 0) ball = stepBall(ball, idle, 1 / 60, wall).kart;
    const after = roll(wall, ball, idle, 2).ball;
    expect(Math.abs(Math.sin(after.yaw))).toBeLessThan(0.1);
    expect(Math.cos(after.yaw)).toBeLessThan(0);
    // Let go of on a long hill, facing up it: he turns round to run down, never faster than a gentle turn.
    const up = hill(-0.25);
    let quickest = 0;
    let was = NORTH;
    const down = roll(up, { ...at(up, NORTH), speed: 2 }, (now) => {
      quickest = Math.max(quickest, Math.abs(Math.atan2(Math.sin(now.yaw - was), Math.cos(now.yaw - was))) * 60);
      was = now.yaw;
      return idle;
    }, 8).ball;
    expect(Math.cos(down.yaw)).toBeGreaterThan(0.6);
    expect(quickest).toBeLessThan(1.75);
  });

  it("runs along a channel when nobody steers, and never in a child's way when somebody does", () => {
    // A channel that bends gently to the east.
    const channel: BallWorld["channel"] = (x, z, yaw, ahead) => {
      const middle = (nz: number) => (nz * nz) / 60;
      const on = Math.cos(yaw) <= 0 ? -1 : 1;
      return Math.atan2(middle(z + on * ahead) - x, on * ahead);
    };
    const world = place((x, z) => 1 + Math.min(4, (x - (z * z) / 60) ** 2 * 0.06), { channel });
    const ball = roll(world, at(world), go, 3).ball;
    expect(far(ball)).toBeGreaterThan(14);
    expect(Math.abs(ball.x - (ball.z * ball.z) / 60)).toBeLessThan(1.6);
    const steered = roll(world, at(world), { ...go, steer: -1 }, 0.6).ball;
    const free = roll({ ...world, channel: undefined }, at(world), { ...go, steer: -1 }, 0.6).ball;
    expect(steered.yaw).toBeCloseTo(free.yaw, 6);
  });

  it("is never quicker than its top speed, however long and steep the hill", () => {
    const ball = roll(hill(0.9), at(hill(0.9)), go, 12).ball;
    expect(rollSpeed(ball)).toBeLessThanOrEqual(BALL.top + 1e-6);
  });
});

describe("what a ball meets", () => {

  it("is turned aside softly by something round, and goes on past it", () => {
    const world = post(0.5, -14, 1);
    const { ball, events } = roll(world, at(world), go, 5);
    expect(far(ball)).toBeGreaterThan(20);
    expect(ball.x).toBeLessThan(-0.5);
    expect(events.filter((e) => e.type === "bump").length).toBeLessThanOrEqual(2);
  });

  it("never goes into anything, whichever way it comes at it and however fast", () => {
    for (let yaw = 0; yaw < 6.2; yaw += 0.7) {
      const world = post(Math.sin(yaw) * 9, Math.cos(yaw) * 9, 0.8);
      roll(world, { ...at(world, yaw + 0.05), speed: 15 }, (now) => {
        expect(Math.hypot(now.x - Math.sin(yaw) * 9, now.z - Math.cos(yaw) * 9), `${yaw}`).toBeGreaterThan(0.8 + BALL.radius - 0.01);
        return go;
      }, 2);
    }
  });

  it("bounces back a little from something it meets head on, never into it, and can always be backed away", () => {
    const world = post(0, -12, 1);
    let ball: Ball = at(world);
    let bumped = false;
    let nearest = Infinity;
    for (let i = 0; i < 600 && !bumped; i++) {
      const step = stepBall(ball, go, 1 / 60, world);
      ball = step.kart;
      nearest = Math.min(nearest, Math.hypot(ball.x, ball.z + 12));
      bumped = step.events.some((e) => e.type === "bump");
    }
    expect(bumped).toBe(true);
    const hit = far(ball);
    const off = roll(world, ball, idle, 6).ball;
    expect(far(off)).toBeLessThan(hit - 0.3);
    expect(far(off)).toBeGreaterThan(hit - 5);
    const away = roll(world, ball, back, 3).ball;
    expect(far(away)).toBeLessThan(hit - 2);
    expect(nearest).toBeGreaterThan(1 + BALL.radius - 1e-3);
    // And a little steering takes it round.
    expect(far(roll(world, ball, (_, t) => ({ ...go, steer: t < 0.5 ? 0.6 : 0 }), 5).ball)).toBeGreaterThan(14);
  });

  it("turns aside at the edge of the water, and never goes deeper than it can wade", () => {
    const shore = place((_, z) => 1 + Math.min(0, z + 10) * 0.25);
    let lowest = Infinity;
    const { events } = roll(shore, at(shore), (ball) => {
      lowest = Math.min(lowest, shore.ground(ball.x, ball.z));
      return go;
    }, 8);
    // A hand's depth: the water never comes far up the side of the ball.
    expect(lowest).toBeGreaterThan(-0.4);
    expect(events.some((e) => e.type === "splash")).toBe(true);
  });

  it("splashes once however long it is pushed at the water", () => {
    const shore = place((_, z) => 1 + Math.min(0, z + 10) * 0.25);
    const { events } = roll(shore, at(shore), go, 20);
    expect(events.filter((e) => e.type === "splash")).toHaveLength(1);
  });

  it("flies a little over a sudden edge and lands softly", () => {
    const step = place((_, z) => (z > -10 ? 2 : 1));
    const { ball, events } = roll(step, at(step), go, 4);
    expect(events.map((e) => e.type).slice(0, 2)).toEqual(["takeoff", "land"]);
    expect(ball.y).toBeCloseTo(1, 1);
    expect(ball.airborne).toBe(false);
  });
});

describe("a ball on any phone", () => {
  it("rolls the same at 30, 60, 90, 120 and 144 pictures a second, and at 12 on a phone that has a lot to do", () => {
    const world = place((x, z) => 2 + Math.sin(z * 0.15) * 0.8 + x * x * 0.01);
    const steer = (_: Ball, t: number): KartInput => ({ steer: Math.sin(t) * 0.5, throttle: 1, brake: 0 });
    const ends = [12, 60, 30, 90, 120, 144].map((fps) => roll(world, at(world), steer, 6, fps).ball);
    for (const end of ends) {
      expect(Math.hypot(end.x - ends[1].x, end.z - ends[1].z)).toBeLessThan(0.17);
      expect(Math.abs(rollSpeed(end) - rollSpeed(ends[1]))).toBeLessThan(0.15);
    }
  });

  it("makes up no more than a moment after a long pause, and carries on", () => {
    const moving = roll(LEVEL, at(LEVEL), go, 4).ball;
    const after = stepBall(moving, go, 30, LEVEL).kart;
    expect(far(after) - far(moving)).toBeLessThan(1.2);
  });
});

import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { BATLINGS, CAROUSEL, COASTER_BOARDED, NPCS, SOFT_ANIMALS, STARS } from "@/game/world/funfair/layout";
import { CAROUSEL_RING, SLIDE_LENGTH, slideAt } from "@/game/world/funfair/rides";
import { RUN_TRACK, nearestOnRun, onRun, runHalf } from "@/game/world/funfair/run";
import { BALL_STAND, COASTER_SITE, DISH, LAKE, PATHS } from "@/game/world/funfair/sites";
import { terrainHeight } from "@/game/world/funfair/terrain";
import { poseAt } from "@/game/world/track";
import { BALL, HOLD, rollSpeed, standingBall, stepBall, type Ball } from "./ball";
import { BALL_HOME, FAIR_GROUND, FORK, fromStart } from "./fairSite";
import { DRIVE, setDownSpot } from "./freeDrive";
import { wrapYaw, type KartInput } from "./kart";

const go: KartInput = { steer: 0, throttle: 1, brake: 0 };
const idle: KartInput = { steer: 0, throttle: 0, brake: 0 };
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

function roll(ball: Ball, input: (ball: Ball, t: number) => KartInput, seconds: number, fps = 60): Ball {
  let now = ball;
  for (let i = 0; i < seconds * fps; i++) now = stepBall(now, input(now, i / fps), 1 / fps, FAIR_GROUND).kart;
  return now;
}
/** A ball standing on the middle of the run, facing the way the race goes. */
function onTheRun(along: number): Ball {
  const p = poseAt(RUN_TRACK, along);
  return standingBall(FAIR_GROUND, { x: p.x, z: p.z, yaw: Math.atan2(p.dirX, p.dirZ) });
}

describe("the fair as a place to roll", () => {
  it("is as high as the ground a child sees, which is drawn from a grid, all but the same as the true one", () => {
    const rng = createRng(3);
    for (let i = 0; i < 800; i++) {
      const x = randRange(rng, -80, 80);
      const z = randRange(rng, -80, 80);
      if (terrainHeight(x, z) < 0.5) continue;
      expect(Math.abs(FAIR_GROUND.ground(x, z) - terrainHeight(x, z)), `${x},${z}`).toBeLessThan(0.3);
    }
  });

  it("is smooth in the marble run and on the paths, and grass everywhere else, the short way too", () => {
    expect(FAIR_GROUND.surface(-20, 56)).toBe("road");
    expect(FAIR_GROUND.surface(-4, 70)).toBe("road");
    expect(FAIR_GROUND.surface(70.4, -3)).toBe("road");
    expect(FAIR_GROUND.surface(49.2, -9)).toBe("sand");
    expect(FAIR_GROUND.surface(-20, 45)).toBe("sand");
    expect(FAIR_GROUND.surface(LAKE.x + LAKE.radius - 1, LAKE.z)).toBe("water");
  });

  it("lets the ball wait on the crest of the run's bank, where one push sends it down and off the way the race goes", () => {
    expect(BALL_HOME).toMatchObject(BALL_STAND);
    const ball = standingBall(FAIR_GROUND, BALL_HOME);
    expect(roll(ball, () => idle, 3)).toMatchObject({ x: ball.x, z: ball.z });
    const down = roll(ball, () => go, 1.4);
    expect(onRun(down.x, down.z)).toBe(true);
    const on = nearestOnRun(roll(down, () => go, 6).x, roll(down, () => go, 6).z)!;
    expect(on.distance).toBeLessThan(2);
    expect(fromStart(on)).toBeGreaterThan(35);
    expect(fromStart(on)).toBeLessThan(90);
  });

  it("rolls right round the run by itself while Milo runs and nobody steers, over the fork and all", () => {
    let ball = onTheRun(0);
    let far = 0;
    let was = 0;
    let seconds = 0;
    while (far < RUN_TRACK.length && seconds < 60) {
      ball = stepBall(ball, go, 1 / 60, FAIR_GROUND).kart;
      seconds += 1 / 60;
      const now = nearestOnRun(ball.x, ball.z);
      expect(now, `out of the run at ${ball.x.toFixed(1)},${ball.z.toFixed(1)}`).not.toBeNull();
      expect(now!.distance).toBeLessThan(runHalf(now!.way, now!.along) + 0.2);
      const along = fromStart(now!);
      far += along - was > RUN_TRACK.length / 2 ? along - was - RUN_TRACK.length : along - was < -RUN_TRACK.length / 2 ? along - was + RUN_TRACK.length : along - was;
      was = along;
    }
    expect(seconds).toBeGreaterThan(38);
    expect(seconds).toBeLessThan(52);
  });

  it("rolls the other way round the run just as well", () => {
    const p = poseAt(RUN_TRACK, 0);
    const ball = roll(standingBall(FAIR_GROUND, { x: p.x, z: p.z, yaw: Math.atan2(-p.dirX, -p.dirZ) }), () => go, 30);
    const now = nearestOnRun(ball.x, ball.z)!;
    expect(now.distance).toBeLessThan(4.5);
    expect(fromStart(now)).toBeGreaterThan(150);
    expect(fromStart(now)).toBeLessThan(330);
  });

  it("knows how far round the run a place is, the short way counted by its share of the long one", () => {
    expect(FORK.out).toBeGreaterThan(FORK.in + 80);
    expect(fromStart({ way: "run", along: 40 })).toBe(40);
    expect(fromStart({ way: "short", along: 0 })).toBeCloseTo(FORK.in, 6);
    const half = fromStart({ way: "short", along: 43.6 });
    expect(half).toBeCloseTo((FORK.in + FORK.out) / 2, 0);
  });
});

describe("a ball that cannot be stuck, lost or hurt anybody", () => {
  it("never goes into the lake, out to sea or through anything, whatever is pressed", () => {
    const rng = createRng(18);
    const starts = [BALL_HOME, { x: 0, z: 27, yaw: Math.PI }, { ...DISH, yaw: 1 }, { x: 40, z: -8, yaw: 2 }, { x: -70, z: 30, yaw: -1 }, { x: 10, z: -46, yaw: 0 }, { x: 60, z: 62, yaw: 1 }, { x: 0, z: 19, yaw: Math.PI }];
    for (const start of starts) {
      let ball = standingBall(FAIR_GROUND, start);
      for (let turn = 0; turn < 60; turn++) {
        const input: KartInput = { steer: randRange(rng, -1, 1) * (rng() < 0.4 ? 0 : 1), throttle: rng() < 0.75 ? 1 : 0, brake: rng() < 0.18 ? 1 : 0 };
        for (let i = 0; i < 45; i++) {
          ball = stepBall(ball, input, 1 / 30, FAIR_GROUND).kart;
          const where = `${ball.x.toFixed(1)},${ball.z.toFixed(1)}`;
          expect(FAIR_GROUND.support(ball.x, ball.z), where).toBeGreaterThan(BALL.wade - 0.15);
          expect(rollSpeed(ball), where).toBeLessThanOrEqual(BALL.top + 0.01);
          for (const thing of FAIR_GROUND.obstacles) {
            if (Math.abs(thing.x - ball.x) < 8 && Math.abs(thing.z - ball.z) < 8) expect(apart(thing, ball) - thing.reach, `${where} in something at ${thing.x},${thing.z}`).toBeGreaterThan(BALL.radius - 0.3);
          }
        }
      }
    }
  }, 60000);

  it("stops and lets Milo out anywhere on the island, dry and level with him wherever there is such a place", () => {
    const rng = createRng(7);
    let tried = 0;
    let dry = 0;
    for (let i = 0; i < 260; i++) {
      const spot = { x: randRange(rng, -84, 84), z: randRange(rng, -84, 84), yaw: randRange(rng, -3, 3) };
      if (FAIR_GROUND.ground(spot.x, spot.z) < BALL.wade || FAIR_GROUND.obstacles.some((o) => apart(o, spot) < o.reach + BALL.radius)) continue;
      tried++;
      const moving: Ball = { ...standingBall(FAIR_GROUND, spot), speed: randRange(rng, -2.8, 13), drift: randRange(rng, -4, 4) };
      const still = roll(moving, () => HOLD, 2.4);
      expect(rollSpeed(still), `${spot.x},${spot.z}`).toBe(0);
      const out = setDownSpot(still, FAIR_GROUND);
      expect(apart(out, still)).toBeGreaterThan(1.4);
      expect(apart(out, still)).toBeLessThan(DRIVE.reach);
      for (const thing of FAIR_GROUND.obstacles) expect(apart(thing, out) - thing.reach, `${out.x},${out.z}`).toBeGreaterThan(0.45);
      if (FAIR_GROUND.support(out.x, out.z) > 0) dry++;
    }
    expect(tried).toBeGreaterThan(150);
    expect(dry).toBe(tried);
  }, 40000);

  it("never lets the ball wait where a ride sets Milo down: a kerb round the carousel and a cushion at the foot of the slide keep it off", () => {
    const foot = slideAt(SLIDE_LENGTH);
    const off = [foot];
    for (let i = 0; i < 24; i++) off.push({ ...foot, x: CAROUSEL.x + Math.sin(i * 0.2618) * CAROUSEL_RING.off, z: CAROUSEL.z + Math.cos(i * 0.2618) * CAROUSEL_RING.off });
    for (const spot of off) {
      for (let i = 0; i < 24; i++) {
        // As near as it can be brought to rest, from any side.
        const angle = i * 0.2618;
        const near = { x: spot.x + Math.sin(angle) * 1.5, z: spot.z + Math.cos(angle) * 1.5 };
        expect(FAIR_GROUND.obstacles.some((o) => apart(o, near) < o.reach + BALL.radius), `${spot.x.toFixed(1)},${spot.z.toFixed(1)} from ${angle.toFixed(1)}`).toBe(true);
      }
    }
    // Neither is in the way of a ball on the paths.
    for (const path of PATHS) {
      for (let i = 1; i < path.length; i++) {
        for (let t = 0; t <= 1; t += 0.05) {
          const at = { x: path[i - 1].x + (path[i].x - path[i - 1].x) * t, z: path[i - 1].z + (path[i].z - path[i - 1].z) * t };
          expect(apart(at, CAROUSEL)).toBeGreaterThan(CAROUSEL_RING.off + 1.7);
          expect(apart(at, foot)).toBeGreaterThan(BALL.radius + 1);
        }
      }
    }
  });

  it("goes round the boarded end of the coaster and its steps from either side, never in between its legs", () => {
    for (let x = COASTER_BOARDED.from - 1.2; x <= COASTER_BOARDED.to; x += 0.45) {
      for (const side of [-1, 1]) {
        let ball: Ball = { ...standingBall(FAIR_GROUND, { x, z: COASTER_SITE.z + side * 5, yaw: side > 0 ? Math.PI : 0 }), speed: 9 };
        for (let i = 0; i < 180; i++) {
          ball = stepBall(ball, go, 1 / 60, FAIR_GROUND).kart;
          if (ball.x > COASTER_BOARDED.from && ball.x < COASTER_BOARDED.to) expect(Math.abs(ball.z - COASTER_SITE.z), `${x.toFixed(1)} ${side}`).toBeGreaterThan(BALL.radius + 0.5);
        }
      }
    }
  });

  it("can be got moving again from hard against anything there is", () => {
    for (const thing of FAIR_GROUND.obstacles) {
      for (const angle of [0, 2, 4]) {
        const spot = { x: thing.x + Math.sin(angle) * (thing.reach + BALL.radius + 0.01), z: thing.z + Math.cos(angle) * (thing.reach + BALL.radius + 0.01) };
        if (FAIR_GROUND.ground(spot.x, spot.z) < 0.2 || FAIR_GROUND.obstacles.some((o) => o !== thing && apart(o, spot) < o.reach + BALL.radius)) continue;
        // Nose against it: back for a moment, a turn one way or the other, and off again.
        const furthest = [1, -1].map((side) => {
          let most = 0;
          roll(standingBall(FAIR_GROUND, { ...spot, yaw: angle + Math.PI }), (now, t) => {
            most = Math.max(most, apart(now, spot));
            return t < 1.2 ? { steer: 0, throttle: 0, brake: 1 } : { steer: t < 2.2 ? side : 0, throttle: 1, brake: 0 };
          }, 5, 30);
          return most;
        });
        expect(Math.max(...furthest), `${thing.x.toFixed(1)},${thing.z.toFixed(1)} ${angle}`).toBeGreaterThan(3);
      }
    }
  }, 60000);

  it("reaches the five stars that lie where the ball goes, and brings Milo near every friend, batling and soft animal", () => {
    const clear = (spot: { x: number; z: number }, room: number) =>
      Array.from({ length: 24 }, (_, i) => ({ x: spot.x + Math.sin(i * 0.2618) * room, z: spot.z + Math.cos(i * 0.2618) * room })).some((p) => FAIR_GROUND.ground(p.x, p.z) > 0 && FAIR_GROUND.obstacles.every((o) => apart(o, p) > o.reach + BALL.radius));
    for (const thing of [...NPCS, ...BATLINGS, ...SOFT_ANIMALS]) expect(clear(thing, 3), `${thing.id}`).toBe(true);
    for (const id of ["dish", "bowl", "hilltop", "long-way", "valley", "north-run", "west-run"]) {
      const star = STARS.find((s) => s.id === `funfair-star-${id}`)!;
      expect(FAIR_GROUND.obstacles.every((o) => apart(o, star) > o.reach + BALL.radius), id).toBe(true);
    }
  });
});

describe("the two ways at the fork", () => {
  it("take a ball round by the long way a good second quicker than by the short, at any pace a child runs at", () => {
    for (const throttle of [1, 0.6]) {
      const times = ([false, true] as const).map((short) => {
        const from = poseAt(RUN_TRACK, FORK.in - 6);
        let ball = standingBall(FAIR_GROUND, { x: from.x, z: from.z, yaw: Math.atan2(from.dirX, from.dirZ) });
        ball = { ...ball, speed: 8.6 * (0.6 + 0.4 * throttle) };
        for (let i = 0; i < 60 * 25; i++) {
          const near = nearestOnRun(ball.x, ball.z)!;
          if (near && near.way === "run" && near.along > FORK.out + 2 && near.along < FORK.out + 20) return i / 60;
          const at = near ? fromStart(near) : 0;
          // At the mouth the child chooses: straight on, or left with the swing of the run.
          const choosing = at > FORK.in - 5 && at < FORK.in + 16;
          const steer = choosing ? Math.max(-1, Math.min(1, wrapYaw(ball.yaw - (short ? 0.06 : 0.75)) * 2)) : 0;
          ball = stepBall(ball, { steer, throttle, brake: 0 }, 1 / 60, FAIR_GROUND).kart;
        }
        return Infinity;
      });
      expect(times[0], `${throttle}`).toBeLessThan(16);
      expect(times[1], `${throttle}`).toBeLessThan(20);
      expect(times[1] - times[0], `${throttle}`).toBeGreaterThan(1);
    }
  });
});

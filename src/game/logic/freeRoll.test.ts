import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { RUN_TRACK } from "@/game/world/funfair/run";
import { poseAt } from "@/game/world/track";
import { BALL, rollSpeed, standingBall, type Ball } from "./ball";
import { BALL_HOME, FAIR_GROUND } from "./fairSite";
import { DRIVE, hopIn, nearKart, waitingKart, type DriveEvent, type DriveState } from "./freeDrive";
import { leaveBall, tickRoll } from "./freeRoll";
import type { KartInput } from "./kart";
import { NOSED } from "./nosedIn";
import { boardVehicle, leaveVehicle, leftStanding, tickVehicle, vehicleIn, waitingVehicle } from "./vehicles";

const go: KartInput = { steer: 0, throttle: 1, brake: 0 };
const idle: KartInput = { steer: 0, throttle: 0, brake: 0 };

function run(state: DriveState, input: KartInput | null, seconds: number, fps = 60): { state: DriveState; events: DriveEvent[]; took: number } {
  const events: DriveEvent[] = [];
  let now = state.time;
  let took = Infinity;
  for (let i = 1; i <= seconds * fps; i++) {
    const step = tickRoll(state, (now += 1 / fps), input, FAIR_GROUND);
    state = step.state;
    events.push(...step.events);
    if (took === Infinity && step.events.some((e) => e.type === "out")) took = i / fps;
  }
  return { state, events, took };
}
/** Milo in the ball at a spot, rolling as it says. */
const rolling = (ball: Ball): DriveState => ({ kart: ball, mode: "driving", time: 100 });

describe("getting into the ball and out of it", () => {
  it("waits on its stand until Milo steps in, and goes nowhere by itself", () => {
    const parked = waitingKart(BALL_HOME, FAIR_GROUND, 5);
    expect(nearKart(parked, { x: BALL_HOME.x + 2, z: BALL_HOME.z + 1 })).toBe(true);
    const later = run(parked, go, 5).state;
    expect(later.kart).toEqual(parked.kart);
    const { state, events } = hopIn(parked, 60);
    expect(events).toEqual([{ type: "in" }]);
    expect(run(state, idle, 3).state.kart).toMatchObject({ x: BALL_HOME.x, z: BALL_HOME.z });
    expect(rollSpeed(run(state, go, 2).state.kart)).toBeGreaterThan(3);
  });

  it("lets him out at once where it stands, and stays there however steep the bank is", () => {
    const p = poseAt(RUN_TRACK, 200);
    const bank = standingBall(FAIR_GROUND, { x: p.x - p.dirZ * 3.4, z: p.z + p.dirX * 3.4, yaw: 1 });
    const { state, events } = leaveBall(rolling(bank), FAIR_GROUND);
    expect(state.mode).toBe("parked");
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: "out" });
    expect(run(state, go, 10).state.kart).toEqual(bank);
  });

  it("stops for him within two seconds from any speed, forwards, backwards, sideways, up hill or down, and in the air", () => {
    const rng = createRng(41);
    for (let along = 0; along < RUN_TRACK.length; along += 9) {
      const p = poseAt(RUN_TRACK, along);
      const still = standingBall(FAIR_GROUND, { x: p.x, z: p.z, yaw: Math.atan2(p.dirX, p.dirZ) });
      const moving: Ball = { ...still, speed: randRange(rng, -3, BALL.top - 3), drift: randRange(rng, -5, 5), y: still.y + randRange(rng, 0, 0.6), airborne: along % 2 === 0 };
      const asked = leaveBall(rolling(moving), FAIR_GROUND);
      expect(asked.state.mode).toBe("stopping");
      const { state, events, took } = run(asked.state, go, 3);
      expect(took, `${along}`).toBeLessThan(2);
      expect(state.mode).toBe("parked");
      expect(events.filter((e) => e.type === "out")).toHaveLength(1);
      const out = events.find((e) => e.type === "out") as { x: number; z: number };
      expect(Math.hypot(out.x - state.kart.x, out.z - state.kart.z)).toBeLessThan(DRIVE.reach);
      // He can step straight back in.
      expect(nearKart(state, out)).toBe(true);
    }
  });

  it("stops and waits while the child's hands are busy, on a hill too, and goes on when they are free again", () => {
    const p = poseAt(RUN_TRACK, 205);
    const down = { ...standingBall(FAIR_GROUND, { x: p.x, z: p.z, yaw: Math.atan2(p.dirX, p.dirZ) }), speed: 8 };
    const { state } = run(rolling(down), null, 2);
    expect(state.mode).toBe("driving");
    expect(rollSpeed(state.kart)).toBe(0);
    const waited = run(state, null, 5).state;
    expect([waited.kart.x, waited.kart.z]).toEqual([state.kart.x, state.kart.z]);
    expect(rollSpeed(run(waited, go, 1.5).state.kart)).toBeGreaterThan(3);
  });

  it("carries on from the new time when the clock is put back or has stood still", () => {
    const state = rolling(standingBall(FAIR_GROUND, BALL_HOME));
    const back = tickRoll(state, 20, go, FAIR_GROUND).state;
    expect(back.kart).toEqual(state.kart);
    expect(back.time).toBe(20);
    expect(tickRoll(back, 20.1, go, FAIR_GROUND).state.kart.speed).toBeGreaterThan(0);
  });
});

describe("the fair's ball among the things to drive", () => {
  const ball = vehicleIn("funfair")!;

  it("is what there is to drive at the fair", () => {
    expect(ball.kind).toBe("ball");
    expect(ball.home).toEqual(BALL_HOME);
    expect(ball.roads).toBe(FAIR_GROUND);
  });

  it("is boarded, rolled, left and left standing the way every other vehicle is", () => {
    let state = boardVehicle(waitingVehicle(ball, 0), ball, 1).state;
    expect(state.mode).toBe("driving");
    let now = 1;
    for (let i = 0; i < 120; i++) state = tickVehicle(state, (now += 1 / 60), go, ball).state;
    expect(rollSpeed(state.kart)).toBeGreaterThan(3);
    const stood = leftStanding(state, ball, now);
    expect(stood.mode).toBe("parked");
    expect(stood.kart).toMatchObject({ x: state.kart.x, z: state.kart.z, speed: 0 });
    let events: DriveEvent[] = [];
    ({ state, events } = leaveVehicle(state, ball));
    for (let i = 0; i < 240 && state.mode !== "parked"; i++) {
      const step = tickVehicle(state, (now += 1 / 60), go, ball);
      state = step.state;
      events.push(...step.events);
    }
    expect(events.some((e) => e.type === "out")).toBe(true);
  });
});

describe("the ball up against something, with only Go held", () => {
  /** Rolls on for ten seconds with Go held: the longest time that it stays within a metre of one place. */
  function stays(from: { x: number; z: number; yaw: number }, rate = 60): number {
    let state = rolling(standingBall(FAIR_GROUND, from));
    let at = { x: from.x, z: from.z, since: state.time };
    let longest = 0;
    for (let i = 0; i < 10 * rate; i++) {
      state = tickRoll(state, state.time + 1 / rate, go, FAIR_GROUND).state;
      const { x, z } = state.kart;
      expect(FAIR_GROUND.ground(x, z)).toBeGreaterThan(BALL.wade - 0.05);
      if (Math.hypot(x - at.x, z - at.z) > 1) at = { x, z, since: state.time };
      longest = Math.max(longest, state.time - at.since);
    }
    return longest;
  }
  const clear = ({ x, z }: { x: number; z: number }) => FAIR_GROUND.obstacles.every((thing) => Math.hypot(thing.x - x, thing.z - z) > thing.reach + BALL.radius);

  it("comes round from the edge of the sea by itself, wherever on the shore it was rolled there", () => {
    const stayed: number[] = [];
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * 2 * Math.PI;
      let shore = 20;
      while (FAIR_GROUND.ground(Math.sin(a) * shore, Math.cos(a) * shore) > BALL.wade) shore += 0.5;
      const from = { x: Math.sin(a) * (shore - 5), z: Math.cos(a) * (shore - 5) };
      // At 59.9 pictures a second each of them ends with a tiny short step, in which it touches nothing.
      if (clear(from)) for (const off of [-0.5, 0, 0.2]) stayed.push(stays({ ...from, yaw: a + off }, 59.9));
    }
    expect(stayed.length).toBeGreaterThan(200);
    expect(Math.max(...stayed)).toBeLessThan(3);
  });

  it("comes round from whatever stands about at the fair", () => {
    const stayed: number[] = [];
    for (const thing of FAIR_GROUND.obstacles) {
      for (const yaw of [0, 1.6, 3.1, -1.6]) {
        const off = thing.reach + BALL.radius + 0.6;
        const from = { x: thing.x - Math.sin(yaw) * off, z: thing.z - Math.cos(yaw) * off };
        if (clear(from) && FAIR_GROUND.ground(from.x, from.z) > 0.2) stayed.push(stays({ ...from, yaw }));
      }
    }
    expect(stayed.length).toBeGreaterThan(100);
    // A little longer where it starts from a stand on the steep side of a mound.
    expect(Math.max(...stayed)).toBeLessThan(5);
  });

  it("comes round gently, to the side the wheel is held to, and not at all with Go up", () => {
    const thing = FAIR_GROUND.obstacles.find((one) => one.reach > 1.5)!;
    const start = rolling(standingBall(FAIR_GROUND, { x: thing.x, z: thing.z - thing.reach - BALL.radius - 0.02, yaw: 0 }));
    let state = start;
    let most = 0;
    for (let i = 0; i < 90; i++) {
      const next = tickRoll(state, state.time + 1 / 60, go, FAIR_GROUND).state;
      most = Math.max(most, Math.abs(next.kart.yaw - state.kart.yaw) * 60);
      state = next;
    }
    expect(Math.abs(state.kart.yaw)).toBeGreaterThan(0.3);
    expect(most).toBeLessThan(BALL.swingMost + NOSED.turn);
    expect(run(start, idle, 3).state.kart.yaw).toBe(0);
  });
});

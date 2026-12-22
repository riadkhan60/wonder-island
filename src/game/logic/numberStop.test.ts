import { describe, expect, it } from "vitest";
import { NUMBER_STOP, engineNumber, lineMarks, numbersOf, startNumberStop, stopGlow, tickNumberStop, type NumberStopEvent, type NumberStopState } from "./numberStop";
import { NUMBER_STEP } from "@/game/world/railway/tracks";
import { stoppingDistance, type EngineInput } from "./railEngine";

const GO: EngineInput = { steer: 0, throttle: 1, brake: 0 };
const BRAKE: EngineInput = { steer: 0, throttle: 0, brake: 1 };
const NOTHING: EngineInput = { steer: 0, throttle: 0, brake: 0 };
type Driver = (state: NumberStopState) => EngineInput;

function play(state: NumberStopState, driver: Driver, seconds: number, until: (s: NumberStopState) => boolean = (s) => s.phase === "done") {
  let s = state;
  const events: NumberStopEvent[] = [];
  for (let t = 0; t < seconds && !until(s); t += 1 / 30) {
    const step = tickNumberStop(s, s.time + 1 / 30, driver(s));
    s = step.state;
    events.push(...step.events);
  }
  return { s, events, types: events.map((e) => e.type) };
}

/** Drives to a number and stops there, forwards or backwards. */
const to = (aim: (s: NumberStopState) => number): Driver => (s) => {
  const gap = (aim(s) - engineNumber(s.engine)) * NUMBER_STEP;
  const { speed } = s.engine;
  if (gap > 0) return speed > 0 && stoppingDistance(speed) >= gap - 0.2 ? BRAKE : GO;
  if (speed < 0 && (speed * speed) / 10 >= -gap - 0.2) return GO;
  return gap < -0.8 ? BRAKE : NOTHING;
};

describe("Stop at the Number", () => {
  it("finishes every round for a driver who stops at the numbers", () => {
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed <= 12; seed++) {
        const { s, types } = play(startNumberStop(round, seed, 0), to((x) => x.target), 300);
        expect(s.phase, `round ${round}, seed ${seed}`).toBe("done");
        expect(types.filter((t) => t === "right")).toHaveLength(NUMBER_STOP.need);
        expect(types.filter((t) => t === "ask")).toHaveLength(NUMBER_STOP.need);
        expect(new Set(s.asked).size).toBe(NUMBER_STOP.need);
        for (const n of s.asked) expect(numbersOf(round)).toContain(n);
      }
    }
  });

  it("starts at nought, facing up the numbers", () => {
    const s = startNumberStop(1, 3, 0);
    expect(engineNumber(s.engine)).toBeCloseTo(0, 1);
    expect(engineNumber(play(s, () => GO, 3).s.engine)).toBeGreaterThan(5);
    expect(startNumberStop(2, 9, 0)).toEqual(startNumberStop(2, 9, 0));
  });

  it("says which number it is at when the engine stops elsewhere, once, and lights the place after two slips", () => {
    // One with room on both sides of its number.
    const start = { ...startNumberStop(1, 4, 0), target: 50, asked: [50] };
    const miss = play(start, to((s) => s.target - 8), 60, (s) => s.slips > 0);
    const slip = miss.events.find((e) => e.type === "slip")!;
    expect(slip).toMatchObject({ target: start.target, side: "before" });
    expect(slip.type === "slip" && Math.abs(slip.at - (start.target - 8))).toBeLessThanOrEqual(1);
    // Standing on does not count again.
    expect(play(miss.s, () => NOTHING, 5).types).toEqual([]);
    expect(stopGlow(miss.s)).toBeNull();
    const past = play(miss.s, to((s) => s.target + 9), 60, (s) => s.slips > 1);
    expect(past.events.find((e) => e.type === "slip")).toMatchObject({ side: "past" });
    expect(stopGlow(play(past.s, () => NOTHING, 0.2).s)).toBe(start.target);
    // And back again to the number, in reverse, is just as right.
    const back = play(past.s, to((s) => s.target), 60, (s) => s.right > 0);
    expect(back.types).toContain("right");
    expect(stopGlow(back.s)).toBeNull();
  });

  it("lights the place after a long quiet spell", () => {
    const { s, types } = play(startNumberStop(3, 4, 0), () => NOTHING, 40);
    expect(types).toEqual(["ask", "glow"]);
    expect(stopGlow(s)).toBe(s.target);
  });

  it("keeps the engine to the numbers: it stops a little past either end, and comes back", () => {
    let last = 0;
    let jolt = 0;
    const top = play(startNumberStop(1, 1, 0), (s) => {
      jolt = Math.max(jolt, last - s.engine.speed);
      last = s.engine.speed;
      return GO;
    }, 40).s;
    // Slowed, and never stopped dead.
    expect(jolt).toBeLessThan(1);
    expect(engineNumber(top.engine)).toBeLessThan(100 + NUMBER_STOP.spare + 0.1);
    expect(engineNumber(top.engine)).toBeGreaterThan(100 + NUMBER_STOP.spare - 1);
    expect(top.engine.speed).toBeLessThan(0.3);
    const bottom = play(startNumberStop(1, 1, 0), () => BRAKE, 20).s;
    expect(engineNumber(bottom.engine)).toBeGreaterThan(-NUMBER_STOP.spare - 0.1);
    expect(engineNumber(play(top, () => BRAKE, 5).s.engine)).toBeLessThan(97);
  });

  it("counts an engine that has run on past 100 as being at 100, as there is nothing further on", () => {
    let hundred: NumberStopState | null = null;
    for (let seed = 1; !hundred; seed++) if (startNumberStop(1, seed, 0).target === 100) hundred = startNumberStop(1, seed, 0);
    const { types } = play(hundred, () => GO, 40, (s) => s.right > 0 || s.slips > 0);
    expect(types).toContain("right");
    expect(types).not.toContain("slip");
  });

  it("notices when a little push brings the engine to the number", () => {
    const start = startNumberStop(3, 4, 0);
    const near = NUMBER_STOP.near[2];
    const short = play(start, to((s) => s.target - near - 0.3), 60, (s) => s.slips > 0).s;
    expect(short.slips).toBe(1);
    // Put just inside, less than one number from where it was.
    const at = engineNumber(short.engine);
    const on = (short.target - near + 0.05 - at) * NUMBER_STEP;
    expect(on / NUMBER_STEP).toBeLessThan(NUMBER_STOP.moved);
    const nudged = { ...short, stood: null, engine: { ...short.engine, along: short.engine.along + on * short.engine.way } };
    expect(play(nudged, () => NOTHING, 3, (s) => s.right > 0).types).toContain("right");
  });

  it("asks for tens, then the fives between, then any other number, with fewer numbers to read", () => {
    expect(numbersOf(1)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(numbersOf(2)).toContain(35);
    expect(numbersOf(3).every((n) => n % 5 !== 0)).toBe(true);
    expect([1, 2, 3].map((r) => lineMarks(r).label)).toEqual([10, 10, 50]);
    // Stopping at the next number written is never near enough.
    for (const near of NUMBER_STOP.near) expect(near).toBeLessThan(5);
  });
});

import { describe, expect, it } from "vitest";
import { RAILS, HALT_IDS, NUMBER_STEP } from "@/game/world/railway/tracks";
import {
  ENGINE,
  chosenWay,
  engineAtRest,
  enginePose,
  onTurntable,
  pointsAhead,
  standingEngine,
  stepEngine,
  stoppingDistance,
  type Engine,
  type EngineEvent,
  type EngineInput,
} from "./railEngine";

const rails = { graph: RAILS };
const GO: EngineInput = { steer: 0, throttle: 1, brake: 0 };
const BRAKE: EngineInput = { steer: 0, throttle: 0, brake: 1 };
const NOTHING: EngineInput = { steer: 0, throttle: 0, brake: 0 };
const left: EngineInput = { ...GO, steer: -1 };

/** Drives until `until` says stop, or for `seconds`. */
function drive(engine: Engine, input: EngineInput | ((e: Engine) => EngineInput), seconds: number, until?: (e: Engine) => boolean, on: { graph: typeof RAILS; shut?: readonly string[] } = rails) {
  const events: EngineEvent[] = [];
  let e = engine;
  let time = 0;
  for (; time < seconds && !until?.(e); time += 1 / 30) {
    const step = stepEngine(e, typeof input === "function" ? input(e) : input, 1 / 30, on);
    e = step.engine;
    events.push(...step.events);
  }
  return { e, events, time, types: events.map((x) => x.type) };
}

const start = () => standingEngine({ edge: "loop-near", along: 100 });
/** The long north side, where the numbers are. */
const north = () => standingEngine({ edge: "loop-far", along: 160 });

describe("driving an engine", () => {
  it("gathers speed slowly, coasts a long way, and takes a while to stop", () => {
    const off = drive(north(), GO, 60, (e) => e.speed >= 8);
    expect(off.time).toBeGreaterThan(3);
    expect(off.time).toBeLessThan(5);
    const coast = drive(off.e, NOTHING, 3);
    expect(coast.e.speed).toBeGreaterThan(5);
    const stop = drive(off.e, BRAKE, 10, (e) => e.speed === 0);
    expect(stop.e.along - off.e.along).toBeCloseTo(stoppingDistance(off.e.speed), 0);
    expect(stop.e.along - off.e.along).toBeGreaterThan(5 * NUMBER_STEP);
  });

  it("backs up when the brake is held at a standstill, more slowly than it goes, and stops for Go", () => {
    const moment = drive(north(), BRAKE, 0.2);
    expect(moment.e.speed).toBe(0);
    const back = drive(north(), BRAKE, 4);
    expect(back.e.speed).toBeCloseTo(-ENGINE.reverseTop, 5);
    expect(back.e.along).toBeLessThan(north().along - 5);
    expect(drive(back.e, GO, 3).e.speed).toBeGreaterThan(0);
  });

  it("stands still by itself with nobody touching anything", () => {
    const { e, events } = drive(start(), NOTHING, 5);
    expect(e).toEqual(start());
    expect(events).toEqual([]);
    expect(engineAtRest(e)).toBe(true);
  });

  it("makes up no more than a moment of a long pause", () => {
    const going = { ...north(), speed: 10 };
    expect(stepEngine(going, NOTHING, 60, rails).engine.along - going.along).toBeLessThan(1.1);
    expect(stepEngine(going, NOTHING, -5, rails).engine).toEqual(going);
  });

  it("comes to the same place however the time is cut up", () => {
    let fine = north();
    for (let i = 0; i < 120; i++) fine = stepEngine(fine, GO, 1 / 60, rails).engine;
    let coarse = north();
    for (let i = 0; i < 40; i++) coarse = stepEngine(coarse, GO, 1 / 20, rails).engine;
    expect(coarse.along).toBeCloseTo(fine.along, 5);
  });

  it("whistles once for each pull of the cord", () => {
    expect(drive(start(), { ...NOTHING, whistle: true }, 1).types).toEqual(["whistle"]);
    const again = drive(drive(start(), { ...NOTHING, whistle: true }, 0.2).e, NOTHING, 0.2).e;
    expect(drive(again, { ...NOTHING, whistle: true }, 0.2).types).toEqual(["whistle"]);
  });

  it("points the way the rails run", () => {
    // East along the south side, then west along the north side.
    expect(enginePose(standingEngine({ edge: "loop-far", along: 5 }), RAILS).yaw).toBeCloseTo(Math.PI / 2, 2);
    expect(Math.sin(enginePose(north(), RAILS).yaw)).toBeCloseTo(-1, 2);
    expect(Math.sin(enginePose({ ...north(), way: -1 }, RAILS).yaw)).toBeCloseTo(1, 2);
  });
});

describe("bends", () => {
  const bendAhead = () => standingEngine({ edge: "loop-far", along: 5 });

  it("wobbles once in a bend taken too fast, slows right down, and nothing worse", () => {
    const { e, types } = drive(bendAhead(), GO, 60, (one) => one.along > 80);
    expect(types.filter((t) => t === "wobble")).toHaveLength(1);
    expect(e.edge).toBe("loop-far");
    let slowest = Infinity;
    drive(bendAhead(), (one) => {
      if (one.shaken) slowest = Math.min(slowest, one.speed);
      return GO;
    }, 60, (one) => one.along > 70);
    expect(slowest).toBeLessThan(6);
    expect(slowest).toBeGreaterThan(3);
  });

  it("goes round smoothly, and sooner, for a driver who brakes first", () => {
    const careful = (e: Engine): EngineInput => (e.along > 27 && e.along < 36 && e.speed > 7.6 ? BRAKE : GO);
    const slow = drive(bendAhead(), careful, 60, (e) => e.along > 90);
    const fast = drive(bendAhead(), GO, 60, (e) => e.along > 90);
    expect(slow.types).not.toContain("wobble");
    expect(slow.time).toBeLessThan(fast.time);
  });
});

describe("points", () => {
  it("offers the ways there are, from left to right as seen from the cab", () => {
    const levers = (edge: string) => pointsAhead(standingEngine({ edge, along: 5 }), rails).map((w) => [w.edge, w.lever]);
    expect(levers("loop-near")).toEqual([["stem", -1], ["loop-far", 0]]);
    expect(levers("loop-far")).toEqual([["shed", -1], ["loop-near", 0]]);
    expect(levers("stem")).toEqual([["fork>left", -1], ["fork>middle", 0], ["fork>right", 1]]);
    expect(levers("fork>left")).toEqual([["left>north-1", -1], ["left>north-2", 0]]);
    expect(levers("fork>middle")).toEqual([["middle>north-3", 0], ["middle>halt-6", 1]]);
    expect(levers("fork>right")).toEqual([["right>halt-6", -1], ["right>halt-7", 0]]);
    expect(levers("left>north-1")).toEqual([["north-1>halt-1", -1], ["north-1>halt-2", 0]]);
    expect(levers("left>north-2")).toEqual([["north-2>halt-3", 0], ["north-2>halt-4", 1]]);
    expect(levers("middle>north-3")).toEqual([["north-3>halt-4", -1], ["north-3>halt-5", 0]]);
  });

  it("goes straight on unless told, round and round the loop", () => {
    const { types, e } = drive(start(), GO, 90);
    expect(e.edge.startsWith("loop")).toBe(true);
    expect(types.filter((t) => t === "points").length).toBeGreaterThan(3);
  });

  it("moves the lever one notch for each push, and only to ways there are", () => {
    const near = standingEngine({ edge: "stem", along: 5 });
    const one = drive(near, { ...NOTHING, steer: 1 }, 1);
    expect(one.types).toEqual(["lever"]);
    expect(one.e.lever).toBe(1);
    const let_go = drive(one.e, NOTHING, 0.1).e;
    // No further right than right.
    expect(drive(let_go, { ...NOTHING, steer: 1 }, 1).types).toEqual([]);
    const back = drive(let_go, { ...NOTHING, steer: -1 }, 0.1).e;
    expect(back.lever).toBe(0);
    expect(chosenWay(back, rails)?.edge).toBe("fork>middle");
    // On the loop there is nothing to the right.
    expect(drive(start(), { ...NOTHING, steer: 1 }, 1).types).toEqual([]);
  });

  it("takes the branch when the lever says so, and sets itself straight again after", () => {
    const { e } = drive(start(), left, 60, (one) => !one.edge.startsWith("loop"));
    expect(e.edge).toBe("stem");
    expect(e.lever).toBe(0);
  });

  it("goes past a line that is shut as if it were not there", () => {
    const shut = { graph: RAILS, shut: ["stem", "shed"] };
    const { e, types } = drive(start(), left, 60, undefined, shut);
    expect(e.edge.startsWith("loop")).toBe(true);
    expect(types).not.toContain("lever");
  });
});

describe("the ends of the lines", () => {
  it("stops by itself, gently, short of the buffers of every halt, and can always back out to the loop", () => {
    for (const [i, halt] of HALT_IDS.entries()) {
      const last = Object.values(RAILS.edges).find((edge) => edge.to.node === halt)!;
      const there = drive(standingEngine({ edge: last.id, along: 0 }), GO, 30, (e) => e.speed === 0 && e.along > 1);
      expect(there.e.along, halt).toBeCloseTo(last.track.length - ENGINE.stopShort, 2);
      expect(there.events.filter((x) => x.type === "end"), halt).toEqual([{ type: "end", node: halt }]);
      // Go goes on being held: nothing more happens.
      const still = drive(there.e, GO, 2);
      expect(still.e.along).toBeCloseTo(there.e.along, 5);
      expect(still.types).toEqual([]);
      if (i % 3 !== 0) continue;
      const out = drive(there.e, BRAKE, 90, (e) => e.edge.startsWith("loop"));
      expect(out.e.edge, halt).toBe("loop-near");
      expect(out.e.way).toBe(1);
    }
  });

  it("turns round on the turntable, and drives off the way it came", () => {
    const there = drive(standingEngine({ edge: "shed", along: 0 }), GO, 30, (e) => e.speed === 0 && e.along > 1);
    expect(there.e.along).toBeCloseTo(RAILS.edges.shed.track.length, 3);
    expect(onTurntable(there.e, rails)).toBe(true);
    const before = enginePose(there.e, RAILS).yaw;
    const round = drive(there.e, GO, 10, (e) => e.way === -1);
    expect(round.types).toEqual(["turning", "turned"]);
    expect(round.time).toBeGreaterThan(ENGINE.turnTime - 0.1);
    expect(Math.cos(enginePose(round.e, RAILS).yaw - before)).toBeCloseTo(-1, 3);
    expect(onTurntable(round.e, rails)).toBe(false);
    const off = drive(round.e, GO, 20, (e) => e.edge !== "shed");
    expect(off.e.edge).toBe("loop-far");
    expect(off.e.way).toBe(-1);
  });

  it("finishes a turn it has begun, even with Go let go", () => {
    const there = drive(standingEngine({ edge: "shed", along: 0 }), GO, 30, (e) => e.turn > 0.2);
    expect(engineAtRest(there.e)).toBe(false);
    expect(drive(there.e, NOTHING, 5).e).toMatchObject({ turn: 0, way: -1, speed: 0 });
  });
});

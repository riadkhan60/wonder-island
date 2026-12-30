import { describe, expect, it } from "vitest";
import { INNER_LOOP, RAILS } from "@/game/world/railway/tracks";
import { BASE_HEIGHT } from "@/game/world/railway/terrain";
import { poseAt } from "@/game/world/track";
import { DRIVE, hopIn, type DriveEvent, type DriveState } from "./freeDrive";
import { BUFFERS, brakeHelps, climbIn, drivenEngine, hopDown, tickEngine, waitingEngine, type EngineLine } from "./railDrive";
import { ENGINE, standingEngine, type EngineInput } from "./railEngine";
import { ENGINE_HOME, ENGINE_LINE, LOOP_LINE, RAILWAY_GROUND, RAILWAY_LINES, loopAlong, onLoop, pointsShown } from "./railwaySite";

const LINE: EngineLine = { rails: RAILWAY_LINES, ground: RAILWAY_GROUND, home: ENGINE_HOME };
const GO: EngineInput = { steer: 0, throttle: 1, brake: 0 };

function drive(state: DriveState, seconds: number, input: EngineInput | null): { state: DriveState; events: DriveEvent[] } {
  const events: DriveEvent[] = [];
  let s = state;
  for (let i = 1; i <= seconds * 30; i++) {
    const step = tickEngine(s, state.time + i / 30, input, LINE);
    s = step.state;
    events.push(...step.events);
  }
  return { state: s, events };
}

describe("places on the loop", () => {
  it("finds the stretch of line at any distance round it, and how far round an engine is", () => {
    for (let s = 0; s < INNER_LOOP.length; s += 3.7) {
      const at = onLoop(s);
      const here = poseAt(RAILS.edges[at.edge].track, at.along);
      const there = poseAt(INNER_LOOP, s);
      expect(Math.hypot(here.x - there.x, here.z - there.z), `${s}`).toBeLessThan(0.1);
      expect(loopAlong(at)).toBeCloseTo(s, 5);
    }
    expect(onLoop(-9)).toEqual(onLoop(INNER_LOOP.length - 9));
    expect(loopAlong({ edge: "stem", along: 3 })).toBeNull();
  });

  it("shuts off the branch and the shed line for the games of the loop", () => {
    for (const id of LOOP_LINE.shut!) expect(RAILS.edges[id]).toBeDefined();
  });
});

describe("driving the engine about", () => {
  it("waits at the station by the crossing, facing over it, its wheels level with the rails", () => {
    const { kart, mode } = waitingEngine(LINE, 4);
    expect(mode).toBe("parked");
    expect(kart.x).toBeCloseTo(-9, 1);
    expect(kart.z).toBeCloseTo(38, 1);
    expect(kart.y).toBeCloseTo(BASE_HEIGHT, 2);
    expect(Math.sin(kart.yaw)).toBeCloseTo(1, 3);
  });

  it("turns round as Milo climbs in if it stands the wrong way round the loop, where no points could be taken", () => {
    const back = waitingEngine(ENGINE_LINE, 0, standingEngine({ edge: "loop-far", along: 50, way: -1 }));
    const seated = climbIn(back, ENGINE_LINE, 1);
    expect(seated.events).toEqual([{ type: "in" }, { type: "engine", event: { type: "turning" } }]);
    const { state, events } = drive(seated.state, ENGINE.turnTime + 0.5, GO);
    expect(events).toContainEqual({ type: "engine", event: { type: "turned" } });
    expect(state.engine!.way).toBe(1);
    // The right way round, or off the loop, it is left as it stands.
    for (const at of [{ edge: "loop-far", along: 50, way: 1 as const }, { edge: "shed", along: 10, way: -1 as const }]) {
      const left = climbIn(waitingEngine(ENGINE_LINE, 0, standingEngine(at)), ENGINE_LINE, 1);
      expect(left.events).toEqual([{ type: "in" }]);
      expect(left.state.engine!.turn).toBe(0);
    }
  });

  it("is handed over by a game facing the way round that reaches every halt", () => {
    const given = drivenEngine({ ...standingEngine({ edge: "loop-far", along: 50, way: -1 }), speed: 3 }, ENGINE_LINE, 0).engine!;
    expect(given).toMatchObject({ way: 1, speed: 0, edge: "loop-far", along: 50 });
  });

  it("shows the way the points ahead will take it, on the line it will take, and nothing where there is one way on", () => {
    const before = { ...standingEngine(onLoop(-9)), lever: 0 as const };
    const on = pointsShown(before)!;
    expect(on).toMatchObject({ lever: 0, edge: "loop-far" });
    const left = pointsShown({ ...before, lever: -1 })!;
    expect(left).toMatchObject({ lever: -1, edge: "stem" });
    // Past the points and pointing on along the line.
    const pose = poseAt(RAILS.edges.stem.track, 6);
    expect(Math.hypot(left.x - pose.x, left.z - pose.z)).toBeLessThan(3);
    expect(Math.sin(left.yaw) * pose.dirX + Math.cos(left.yaw) * pose.dirZ).toBeGreaterThan(0.9);
    // Its sign stands at the points themselves, square to the cab.
    expect(Math.hypot(left.sign.x - RAILS.nodes.branch.x, left.sign.z - RAILS.nodes.branch.z)).toBeLessThan(0.01);
    expect(Math.sin(left.sign.yaw)).toBeCloseTo(1, 1);
    expect(pointsShown(standingEngine({ edge: "loop-far", along: 50, way: -1 }))).toBeNull();
    // Nothing is worked out again while nothing about it changes.
    const again = pointsShown({ ...before, lever: -1 });
    expect(pointsShown({ ...before, along: before.along + 0.5, lever: -1 })).toBe(again);
  });

  it("never creeps while nobody is in it", () => {
    const parked = waitingEngine(LINE, 0);
    expect(drive(parked, 5, GO).state.engine).toEqual(parked.engine);
  });

  it("goes with Milo in it, and tells of its whistle", () => {
    const seated = hopIn(waitingEngine(LINE, 0), 0).state;
    const { state, events } = drive(seated, 3, { ...GO, whistle: true });
    expect(state.kart.speed).toBeGreaterThan(5);
    expect(state.kart.x).toBeGreaterThan(-4);
    expect(events[0]).toEqual({ type: "engine", event: { type: "whistle" } });
  });

  it("pulls up by itself while the child is busy with something else, and stays put", () => {
    const going = drive(hopIn(waitingEngine(LINE, 0), 0).state, 4, GO).state;
    const { state } = drive(going, 5, null);
    expect(state.kart.speed).toBe(0);
    expect(state.mode).toBe("driving");
    expect(drive(state, 3, null).state.kart.x).toBe(state.kart.x);
  });

  it("is pulled up before Milo gets down, however fast it was going, and then he stands beside it", () => {
    const going = drive(hopIn(waitingEngine(LINE, 0), 0).state, 4, GO).state;
    const asked = hopDown(going, LINE);
    expect(asked.state.mode).toBe("stopping");
    expect(asked.events).toEqual([]);
    const { state, events } = drive(asked.state, 5, GO);
    expect(state.mode).toBe("parked");
    const out = events.filter((e) => e.type === "out");
    expect(out).toHaveLength(1);
    // From a standing engine he is down at once.
    expect(hopDown({ ...state, mode: "driving" }, LINE).events).toHaveLength(1);
  });

  it("is pulled up just as well while it backs, wherever it is and however slow the phone, for a child who gets down or is busy", () => {
    const BACK: EngineInput = { steer: 0, throttle: 0, brake: 1 };
    let backed = 0;
    for (const edge of Object.values(RAILS.edges)) {
      for (const share of [0.3, 0.7]) {
        for (const way of [1, -1] as const) {
          const from = hopIn(waitingEngine(LINE, 0, standingEngine({ edge: edge.id, along: edge.track.length * share, way })), 0).state;
          const backing = drive(from, 1.5, BACK).state;
          if (backing.kart.speed >= 0) continue;
          backed++;
          for (const frames of [8, 30, 120]) {
            const what = `${edge.id} ${share} ${way} at ${frames} a second`;
            let down = hopDown(backing, LINE).state;
            let busy = backing;
            for (let i = 1; i <= frames * 2; i++) {
              down = tickEngine(down, backing.time + i / frames, BACK, LINE).state;
              busy = tickEngine(busy, backing.time + i / frames, null, LINE).state;
            }
            expect(down.mode, what).toBe("parked");
            expect(busy, what).toMatchObject({ mode: "driving", engine: { speed: 0 } });
          }
        }
      }
    }
    // Only an engine up against the end of its line has nowhere to back to.
    expect(backed).toBeGreaterThan(Object.values(RAILS.edges).length * 2);
  });

  it("finishes its turn on the turntable before he gets down", () => {
    const table = { ...standingEngine({ edge: "shed", along: RAILS.edges.shed.track.length }) };
    const turning = drive(hopIn(waitingEngine(LINE, 0, table), 0).state, 1, GO).state;
    expect(turning.engine!.turn).toBeGreaterThan(0.1);
    const asked = hopDown(turning, LINE);
    expect(asked.state.mode).toBe("stopping");
    expect(drive(asked.state, 4, null).state).toMatchObject({ mode: "parked", engine: { turn: 0, way: -1 } });
  });

  it("sets him down near enough to climb back in, on dry level ground clear of its wheels, wherever it stops", () => {
    for (const edge of Object.values(RAILS.edges)) {
      for (let along = 0; along <= edge.track.length; along += 1.5) {
        const parked = waitingEngine(LINE, 0, standingEngine({ edge: edge.id, along }));
        const [out] = hopDown({ ...parked, mode: "driving" }, LINE).events;
        if (out?.type !== "out") throw new Error("not set down");
        const what = `${edge.id} at ${along}`;
        expect(Math.hypot(out.x - parked.kart.x, out.z - parked.kart.z), what).toBeLessThan(DRIVE.reach);
        expect(out.y, what).toBeGreaterThan(BASE_HEIGHT - 0.7);
        expect(Math.hypot(out.x - parked.kart.x, out.z - parked.kart.z), what).toBeGreaterThan(1.5);
        for (const thing of RAILWAY_GROUND.obstacles) expect(Math.hypot(out.x - thing.x, out.z - thing.z) - thing.reach, what).toBeGreaterThan(0.4);
      }
    }
  });
});

describe("the end of a siding", () => {
  /** On the way up to the first halt with Go held, and what happened there. */
  const arriving = () => ({ ...waitingEngine(LINE, 0, standingEngine({ edge: "north-1>halt-1", along: 6, way: 1 })), mode: "driving" as const });
  const kinds = (events: readonly DriveEvent[]) => events.map((e) => (e.type === "engine" ? e.event.type : e.type));
  const upTo = (state: DriveState, input: EngineInput, until: (s: DriveState) => boolean) => {
    let s = state;
    for (let i = 0; i < 40 * 30 && !until(s); i++) s = tickEngine(s, s.time + 1 / 30, input, LINE).state;
    expect(until(s)).toBe(true);
    return s;
  };
  const there = () => upTo(arriving(), GO, (s) => s.engine!.along > 6 && s.engine!.speed === 0);

  it("tells a child who holds Go there of the brake, once, and lights it until the engine is well clear", () => {
    const end = there();
    expect(brakeHelps(end)).toBe(false);
    const early = drive(end, BUFFERS.tell - 0.2, GO);
    expect(kinds(early.events)).toEqual([]);
    const told = drive(early.state, 1, GO);
    expect(kinds(told.events)).toEqual(["buffers"]);
    expect(brakeHelps(told.state)).toBe(true);
    // A hand that lets go for a while has not been helped yet.
    const idle = drive(told.state, 20, { ...GO, throttle: 0 });
    expect(kinds(idle.events)).toEqual([]);
    expect(brakeHelps(idle.state)).toBe(true);
    const back = upTo(idle.state, { steer: 0, throttle: 0, brake: 1 }, (s) => !brakeHelps(s));
    expect(Math.hypot(back.kart.x - end.kart.x, back.kart.z - end.kart.z)).toBeCloseTo(BUFFERS.clear, 0);
  });

  it("says nothing to a child who only stands there, or who backs out at once", () => {
    const end = there();
    expect(kinds(drive(end, 30, { ...GO, throttle: 0 }).events)).toEqual([]);
    expect(kinds(drive(end, 6, { steer: 0, throttle: 0, brake: 1 }).events)).not.toContain("buffers");
  });

  it("rolls back to the points by itself for a child who knows only Go, and goes down the other line", () => {
    const end = there();
    const waits = drive(end, BUFFERS.roll - 0.2, GO).state;
    expect(waits.kart).toMatchObject({ x: end.kart.x, z: end.kart.z });
    const next = upTo(waits, GO, (s) => s.engine!.edge === "north-1>halt-2");
    expect(next.engine!.speed).toBeGreaterThan(0);
    // And so on for as long as Go is held: it is never stuck.
    let s: DriveState = next;
    const been = new Set<string>();
    for (let i = 0; i < 180 * 30; i++) {
      s = tickEngine(s, s.time + 1 / 30, GO, LINE).state;
      been.add(s.engine!.edge);
    }
    expect(been).toContain("north-1>halt-1");
  });

  it("stops rolling as soon as Go is let go of, and leaves the brake to the child", () => {
    const rolling = upTo(there(), GO, (s) => s.engine!.speed < -1);
    const let1 = drive(rolling, 6, { ...GO, throttle: 0 });
    expect(let1.state.engine!.speed).toBe(0);
    const on = drive(let1.state, 1, GO).state;
    expect(on.engine!.speed).toBeGreaterThan(0);
  });

  it("does nothing of the kind on the turntable, which turns it round for Go", () => {
    const shed = { ...waitingEngine(LINE, 0, standingEngine({ edge: "shed", along: 4, way: 1 })), mode: "driving" as const };
    const { events } = drive(shed, 40, GO);
    expect(kinds(events)).toContain("turned");
    expect(kinds(events)).not.toContain("buffers");
  });
});

import { describe, expect, it } from "vitest";
import { ISLET, POND } from "@/game/world/garden/sites";
import { poseAt } from "@/game/world/track";
import type { FlightHands } from "./dragonflyFlight";
import { GARDEN_AIR } from "./gardenAir";
import { LAPS, POND_TRACK, lapsGuide, nextRing, ringsOf, rivalPose, startLaps, tickLaps, type LapsEvent, type LapsState } from "./pondLaps";
import { angleDelta, clamp } from "@/game/core/math";

const FRAME = 1 / 30;
const STILL: FlightHands = { go: 0, turn: 0, lift: 0 };

function fly(state: LapsState, seconds: number, hands: (s: LapsState) => FlightHands | null) {
  const events: LapsEvent[] = [];
  let s = state;
  for (let t = 0; t < seconds && s.phase !== "done"; t += FRAME) {
    const step = tickLaps(s, s.time + FRAME, hands(s), GARDEN_AIR);
    s = step.state;
    events.push(...step.events);
  }
  return { s, events };
}
/** Hands that fly for the next ring: well, or without ever going up or down. */
const pilot = (lifts = true) => (s: LapsState): FlightHands => {
  const ring = nextRing(s) ?? lapsGuide(s);
  const { x, y, z, yaw } = s.flyer;
  const turn = clamp(-angleDelta(yaw, Math.atan2(ring.x - x, ring.z - z)) * 3, -1, 1);
  return { go: 1, turn, lift: lifts ? clamp(ring.y - y, -1, 1) : 0 };
};
const count = (events: LapsEvent[], type: LapsEvent["type"]) => events.filter((e) => e.type === type).length;

describe("the course round the pond", () => {
  it("is a loop over the water, inside the reeds and round the islet, clear of everything", () => {
    for (let s = 0; s < POND_TRACK.length; s += 0.5) {
      const p = poseAt(POND_TRACK, s);
      const out = Math.hypot(p.x - POND.x, p.z - POND.z);
      expect(out).toBeLessThan(POND.radius - 4);
      expect(Math.hypot(p.x - ISLET.x, p.z - ISLET.z)).toBeGreaterThan(ISLET.outer);
      for (const r of GARDEN_AIR.rounds) expect(Math.hypot(r.x - p.x, r.z - p.z)).toBeGreaterThan(r.radius + 1);
    }
  });

  it("hangs its rings a good way apart: all at one height first, then high and low", () => {
    const heights = [1, 2, 3].map((round) => ringsOf(round).map((r) => r.y));
    expect(new Set(heights[0]).size).toBe(1);
    for (const some of heights.slice(1)) expect(Math.max(...some) - Math.min(...some)).toBeGreaterThan(3);
    for (const round of [1, 2, 3]) {
      const rings = ringsOf(round);
      expect(rings.length).toBeGreaterThanOrEqual(6);
      rings.forEach((r, i) => {
        const next = rings[(i + 1) % rings.length];
        const far = Math.hypot(next.x - r.x, next.z - r.z);
        expect(far).toBeGreaterThan(9);
        // At her best pace she can climb from each to the next.
        expect(Math.abs(next.y - r.y)).toBeLessThan((far / 10) * 4.6);
        expect(r.y).toBeGreaterThan(1.5);
      });
    }
  });
});

describe("Pond Laps", () => {
  it("waits for the word, and then lets the child fly", () => {
    const ready = fly(startLaps(1, 4, 0), LAPS.ready - 0.2, () => ({ go: 1, turn: 0, lift: 0 }));
    expect(ready.events).toEqual([{ type: "ready" }]);
    expect(ready.s.flyer.speed).toBe(0);
    const going = fly(ready.s, 2, pilot());
    expect(going.events[0]).toEqual({ type: "go" });
    expect(going.s.flyer.speed).toBeGreaterThan(4);
  });

  it("is flown through ring after ring, lap after lap, and is always a finished race", () => {
    for (const round of [1, 2, 3]) {
      const { s, events } = fly(startLaps(round, round, 0), 240, pilot());
      const laps = LAPS.laps[round - 1];
      expect(s.phase, `round ${round}`).toBe("done");
      expect(count(events, "lap")).toBe(laps - 1);
      expect(count(events, "ring")).toBeGreaterThan(laps * ringsOf(round).length * 0.85);
      expect(count(events, "finish")).toBe(1);
      expect(events[events.length - 1]).toEqual({ type: "done", passed: true });
      // She is still in the air with Milo on her back, for the child to go on with.
      expect(s.flyer.mode).toBe("flying");
    }
  });

  it("gives a little puff of speed for a ring", () => {
    let s = startLaps(1, 4, 0);
    for (let t = 0; t < 30; t += FRAME) {
      const before = s.flyer.speed;
      const step = tickLaps(s, s.time + FRAME, pilot()(s), GARDEN_AIR);
      s = step.state;
      if (step.events.some((e) => e.type === "ring")) {
        expect(s.flyer.speed).toBeGreaterThan(before + 1);
        return;
      }
    }
    throw new Error("no ring was flown through");
  });

  it("costs nothing to miss a ring, and after two the next lights up, is called, and draws her in", () => {
    const { s, events } = fly(startLaps(2, 4, 0), 240, pilot(false));
    expect(s.phase).toBe("done");
    expect(count(events, "miss")).toBeGreaterThan(1);
    const calls = events.filter((e) => e.type === "call");
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) expect(call.type === "call" && ["up", "down", "left", "right", "ahead"]).toContain(call.type === "call" && call.way);
  });

  it("draws a child who never goes up or down through lit rings that hang too high for them", () => {
    let s = startLaps(2, 4, 0);
    let high = 0;
    for (let t = 0; t < 60 && s.phase !== "done"; t += FRAME) {
      const before = s;
      const step = tickLaps(s, s.time + FRAME, pilot(false)(s), GARDEN_AIR);
      s = step.state;
      const ring = nextRing(before);
      if (ring && step.events.some((e) => e.type === "ring") && ring.y > 5) high++;
    }
    expect(high).toBeGreaterThan(2);
  });

  it("calls left for a ring on her left and right for one on her right", () => {
    const start = fly(startLaps(1, 4, 0), LAPS.ready + 0.1, () => STILL).s;
    const [first, second] = ringsOf(1);
    for (const [turned, way] of [[0.9, "right"], [-0.9, "left"]] as const) {
      // Just past the first ring, facing a little to one side of the second, with one miss behind her already.
      const yaw = Math.atan2(second.x - first.x, second.z - first.z) + turned;
      const past = { ...start.flyer, x: first.x + first.dirX * 3, y: first.y, z: first.z + first.dirZ * 3, yaw };
      const s: LapsState = { ...start, misses: LAPS.litAfter - 1, progress: first.along + 2.9, flyer: past };
      expect(fly(s, 0.1, () => STILL).events.find((e) => e.type === "call")).toEqual({ type: "call", way });
    }
  });

  it("calls the way to the lit ring that is really the way to it", () => {
    let s = fly(startLaps(2, 4, 0), LAPS.ready + 0.1, () => STILL).s;
    const ring = ringsOf(2)[0];
    s = { ...s, misses: LAPS.litAfter - 1, next: 0, flyer: { ...s.flyer, y: ring.y + 6 } };
    // Flying over the first ring is the second miss; the next ring is then called from up there.
    const { events } = fly(s, 6, (at) => ({ ...pilot(false)(at), lift: 0 }));
    expect(events.find((e) => e.type === "call")).toEqual({ type: "call", way: "down" });
  });

  it("counts no lap for a child who goes straight over the middle", () => {
    const s = fly(startLaps(1, 4, 0), LAPS.ready + 0.1, () => STILL).s;
    const middle = (at: LapsState): FlightHands => {
      // To and fro over the islet, from one side of the pond to the other.
      const goal = Math.floor(at.played / 6) % 2 === 0 ? { x: POND.x, z: POND.z - 15 } : { x: POND.x, z: POND.z + 15 };
      return { go: 1, turn: clamp(-angleDelta(at.flyer.yaw, Math.atan2(goal.x - at.flyer.x, goal.z - at.flyer.z)) * 3, -1, 1), lift: at.flyer.y < 5 ? 1 : 0 };
    };
    const { s: after, events } = fly(s, 40, middle);
    expect(count(events, "lap")).toBe(0);
    expect(after.phase).toBe("race");
  });

  it("shows the way back to a child who has flown off, and lets them carry on from where they were", () => {
    const s = fly(startLaps(1, 4, 0), LAPS.ready + 6, pilot()).s;
    const off = fly({ ...s, flyer: { ...s.flyer, x: 40, y: 13, z: 20 } }, LAPS.astrayAfter + 1, () => STILL);
    expect(count(off.events, "astray")).toBe(1);
    expect(off.s.progress).toBeCloseTo(s.progress, 3);
    // It is said again now and then for as long as they stay away, and at once when they fly off another time.
    expect(count(fly(off.s, LAPS.still - 2, () => STILL).events, "astray")).toBe(0);
    expect(count(fly(off.s, LAPS.still * 3, () => STILL).events, "astray")).toBe(3);
    const back = fly({ ...off.s, flyer: s.flyer }, 0.5, () => STILL).s;
    expect(count(fly({ ...back, flyer: off.s.flyer }, LAPS.astrayAfter + 1, () => STILL).events, "astray")).toBe(1);
    expect(fly(off.s, 240, pilot()).s.phase).toBe("done");
  });

  it("says how to fly on to a child who does nothing, now and then, and waits", () => {
    const { s, events } = fly(startLaps(1, 4, 0), 60, () => null);
    expect(count(events, "waiting")).toBeGreaterThanOrEqual(2);
    expect(count(events, "waiting")).toBeLessThan(6);
    expect(s.phase).toBe("race");
    // The others do not fly off without them.
    for (const rival of s.rivals) expect(rival.progress - s.progress).toBeLessThan(LAPS.wait + 1);
  });

  it("brings two flyers, then three, who keep near Milo and never leave the course", () => {
    expect(startLaps(1, 1, 0).rivals.map((r) => r.id)).toEqual(["glint", "twizzle"]);
    expect(startLaps(2, 1, 0).rivals).toHaveLength(2);
    expect(startLaps(3, 1, 0).rivals.map((r) => r.id)).toEqual(["glint", "twizzle", "sunbeam"]);
    let s = startLaps(3, 1, 0);
    const places = new Set<number>();
    for (let t = 0; t < 40; t += FRAME) {
      s = tickLaps(s, s.time + FRAME, pilot()(s), GARDEN_AIR).state;
      for (let i = 0; i < 3; i++) {
        expect(Math.abs(s.rivals[i].progress - s.progress)).toBeLessThan(40);
        const p = rivalPose(s, i);
        expect(Math.hypot(p.x - POND.x, p.z - POND.z)).toBeLessThan(POND.radius - 2.5);
        expect(p.y).toBeGreaterThan(1);
      }
      places.add(s.rivals.filter((r) => r.progress > s.progress).length);
    }
    expect(places.size).toBeGreaterThan(1);
  });

  it("does not fly a long pause through", () => {
    const s = fly(startLaps(1, 4, 0), 10, pilot()).s;
    const after = tickLaps(s, s.time + 200, pilot()(s), GARDEN_AIR).state;
    expect(after.progress - s.progress).toBeLessThan(2);
    expect(after.rivals[0].progress - s.rivals[0].progress).toBeLessThan(2);
  });
});

describe("a child who only pushes forward", () => {
  const FORWARD: FlightHands = { go: 1, turn: 0, lift: 0 };

  it("is not left among the bulrushes: her nose comes round to the next ring, and on she flies", () => {
    for (const round of [1, 2, 3]) {
      const { s, events } = fly(startLaps(round, 4, 0), 400, () => FORWARD);
      // The last round has a lap more, and rings she would have to go up and down for.
      if (round < 3) expect(s.phase, `round ${round}`).toBe("done");
      expect(s.progress, `round ${round}`).toBeGreaterThan(1.5 * POND_TRACK.length);
      expect(count(events, "waiting"), `round ${round}`).toBeLessThanOrEqual(2);
    }
  });

  it("has her turn gently, and never against the child's own turning", () => {
    let s = fly(startLaps(1, 4, 0), LAPS.ready + 0.1, () => FORWARD).s;
    for (let t = 0; t < 8; t += FRAME) {
      const on = tickLaps(s, s.time + FRAME, FORWARD, GARDEN_AIR).state;
      expect(Math.abs(angleDelta(s.flyer.yaw, on.flyer.yaw))).toBeLessThan(LAPS.noseTurn * FRAME * 1.3);
      s = on;
    }
    const turning = fly({ ...s, held: 60, nosing: true }, FRAME * 1.5, () => ({ go: 1, turn: 1, lift: 0 }));
    expect(turning.s.nosing).toBe(false);
    expect(turning.s.held).toBe(0);
  });

  it("is told where the next ring is, which is lit then, with the way shown to it", () => {
    const start = fly(startLaps(1, 4, 0), LAPS.ready + 0.1, () => STILL).s;
    const ring = nextRing(start)!;
    const to = Math.atan2(ring.x - start.flyer.x, ring.z - start.flyer.z);
    const told = (yaw: number, y = ring.y) => {
      const { s, events } = fly({ ...start, flyer: { ...start.flyer, yaw, y } }, LAPS.still + 0.5, () => STILL);
      expect(s.lit).toBe(1);
      return events.flatMap((e) => (e.type === "waiting" ? [e.way] : []));
    };
    expect(told(to)).toEqual(["ahead"]);
    // A ring behind her is not straight on.
    expect(["left", "right"]).toContain(told(to + Math.PI)[0]);
    // Turned a quarter to her left, she has it on her right.
    expect(told(to + 1.5)).toEqual(["right"]);
    expect(told(to - 1.5)).toEqual(["left"]);
    expect(told(to, ring.y + 3)).toEqual(["down"]);
  });
});

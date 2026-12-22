import { describe, expect, it } from "vitest";
import { CABIN_PATH, CABLE_CAR } from "@/game/world/peaks/courses";
import {
  CABIN_TOP_SPEED,
  CABLE_REACH,
  cabinAt,
  cableStopNear,
  rideDuration,
  rideOver,
  startCableRide,
} from "./cableRide";

const apart = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** How far a point is from the nearest point of a path of straight pieces. */
function offPath(p: { x: number; y: number; z: number }, path: readonly { x: number; y: number; z: number }[]): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const lengthSq = d.x * d.x + d.y * d.y + d.z * d.z;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * d.x + (p.y - a.y) * d.y + (p.z - a.z) * d.z) / lengthSq));
    best = Math.min(best, apart(p, { x: a.x + d.x * t, y: a.y + d.y * t, z: a.z + d.z * t }));
  }
  return best;
}

const angleBetween = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe("a ride on the cable car", () => {
  const duration = rideDuration(CABIN_PATH);
  const first = CABIN_PATH[0];
  const last = CABIN_PATH[CABIN_PATH.length - 1];

  it("goes to the other station from the one Milo got in at", () => {
    expect(startCableRide("bottom", 5)).toEqual({ from: "bottom", to: "top", start: 5 });
    expect(startCableRide("top", 7)).toEqual({ from: "top", to: "bottom", start: 7 });
  });

  it("takes Milo up from the bottom station to the top one, and back down again", () => {
    const up = startCableRide("bottom", 10);
    expect(apart(cabinAt(up, CABIN_PATH, 10), first)).toBeLessThan(0.01);
    expect(apart(cabinAt(up, CABIN_PATH, 10 + duration), last)).toBeLessThan(0.01);
    const down = startCableRide("top", 10);
    expect(apart(cabinAt(down, CABIN_PATH, 10), last)).toBeLessThan(0.01);
    expect(apart(cabinAt(down, CABIN_PATH, 10 + duration), first)).toBeLessThan(0.01);
  });

  it("follows the cable over its towers all the way", () => {
    const up = startCableRide("bottom", 0);
    const down = startCableRide("top", 0);
    for (let t = 0; t <= duration; t += duration / 200) {
      expect(offPath(cabinAt(up, CABIN_PATH, t), CABIN_PATH)).toBeLessThan(0.01);
      expect(offPath(cabinAt(down, CABIN_PATH, t), CABIN_PATH)).toBeLessThan(0.01);
    }
    // It passes over each tower, rather than cutting the corner below it.
    for (const tower of CABIN_PATH.slice(1, -1)) {
      let nearest = Infinity;
      for (let t = 0; t <= duration; t += 0.01) nearest = Math.min(nearest, apart(cabinAt(up, CABIN_PATH, t), tower));
      expect(nearest).toBeLessThan(0.1);
    }
  });

  it("leaves gently, glides along at an even pace and comes gently to a stop", () => {
    const up = startCableRide("bottom", 0);
    const step = 0.05;
    const speeds: number[] = [];
    for (let t = 0; t + step <= duration + 1e-9; t += step) {
      speeds.push(apart(cabinAt(up, CABIN_PATH, t), cabinAt(up, CABIN_PATH, t + step)) / step);
    }
    expect(speeds[0]).toBeLessThan(0.5);
    expect(speeds.at(-1)!).toBeLessThan(0.5);
    expect(Math.max(...speeds)).toBeLessThan(CABIN_TOP_SPEED + 0.01);
    const middle = speeds[Math.floor(speeds.length / 2)];
    expect(middle).toBeGreaterThan(CABIN_TOP_SPEED - 0.01);
    // Never a jolt: the speed changes a little at a time.
    for (let i = 1; i < speeds.length; i++) expect(Math.abs(speeds[i] - speeds[i - 1])).toBeLessThan(0.2);
  });

  it("is a short, calm ride of about a quarter of a minute", () => {
    expect(duration).toBeGreaterThan(10);
    expect(duration).toBeLessThan(20);
  });

  it("faces the way it is going, all the way", () => {
    const uphill = Math.atan2(last.x - first.x, last.z - first.z);
    const up = startCableRide("bottom", 0);
    const down = startCableRide("top", 0);
    for (let t = 0; t <= duration; t += duration / 20) {
      expect(angleBetween(cabinAt(up, CABIN_PATH, t).yaw, uphill)).toBeLessThan(1e-9);
      expect(angleBetween(cabinAt(down, CABIN_PATH, t).yaw, uphill + Math.PI)).toBeLessThan(1e-9);
    }
  });

  it("says how far along the ride is, from 0 at the start to 1 at the end", () => {
    const up = startCableRide("bottom", 3);
    expect(cabinAt(up, CABIN_PATH, 3).along).toBe(0);
    expect(cabinAt(up, CABIN_PATH, 3 + duration / 2).along).toBeCloseTo(0.5, 5);
    expect(cabinAt(up, CABIN_PATH, 3 + duration).along).toBe(1);
  });

  it("waits at a station before it leaves and once it has arrived", () => {
    const up = startCableRide("bottom", 10);
    expect(apart(cabinAt(up, CABIN_PATH, 4), first)).toBeLessThan(0.01);
    expect(apart(cabinAt(up, CABIN_PATH, 10 + duration + 30), last)).toBeLessThan(0.01);
  });

  it("is over once the cabin has stopped at the other station, and not before", () => {
    const up = startCableRide("bottom", 10);
    expect(rideOver(up, CABIN_PATH, 10)).toBe(false);
    expect(rideOver(up, CABIN_PATH, 10 + duration - 0.01)).toBe(false);
    expect(rideOver(up, CABIN_PATH, 10 + duration)).toBe(true);
  });

  it("still starts and stops gently on a cable too short to reach full speed", () => {
    const short = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 2 },
    ];
    const ride = startCableRide("bottom", 0);
    const time = rideDuration(short);
    expect(Number.isFinite(time)).toBe(true);
    expect(apart(cabinAt(ride, short, time), short[1])).toBeLessThan(0.01);
    const step = 0.05;
    for (let t = 0; t + step <= time; t += step) {
      expect(apart(cabinAt(ride, short, t), cabinAt(ride, short, t + step)) / step).toBeLessThan(CABIN_TOP_SPEED);
    }
  });
});

describe("getting into the cable car", () => {
  const along = (stop: { x: number; z: number }, distance: number) => ({ x: stop.x + distance, y: 0, z: stop.z });

  it("lets Milo in where he stands by either station", () => {
    expect(cableStopNear(CABLE_CAR.bottom, CABLE_CAR)).toBe("bottom");
    expect(cableStopNear(CABLE_CAR.top, CABLE_CAR)).toBe("top");
    expect(cableStopNear(along(CABLE_CAR.bottom, CABLE_REACH - 0.1), CABLE_CAR)).toBe("bottom");
    expect(cableStopNear(along(CABLE_CAR.top, -(CABLE_REACH - 0.1)), CABLE_CAR)).toBe("top");
  });

  it("does not from further away", () => {
    expect(cableStopNear(along(CABLE_CAR.bottom, CABLE_REACH + 0.1), CABLE_CAR)).toBeNull();
    expect(cableStopNear({ x: 0, z: 0 }, CABLE_CAR)).toBeNull();
  });
});

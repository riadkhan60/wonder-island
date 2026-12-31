import { describe, expect, it } from "vitest";
import { onItsWay } from "./idling";

const kart = (speed: number, yaw = 0) => ({ x: 0, z: 0, yaw, speed });

describe("whether a vehicle gets its driver anywhere", () => {
  it("does not while it stands or creeps", () => {
    expect(onItsWay(kart(0))).toBe(false);
    expect(onItsWay(kart(0.9), { x: 0, z: 10 })).toBe(false);
    expect(onItsWay(kart(-0.9))).toBe(false);
  });

  it("does while it drives about with nowhere it has to be", () => {
    expect(onItsWay(kart(5))).toBe(true);
    expect(onItsWay(kart(-3, 2))).toBe(true);
  });

  it("does on the way to where it is wanted, forwards or backwards, and not on the way away from there", () => {
    const ahead = { x: 0, z: 10 };
    expect(onItsWay(kart(5), ahead)).toBe(true);
    expect(onItsWay(kart(5, Math.PI), ahead)).toBe(false);
    expect(onItsWay(kart(-5), ahead)).toBe(false);
    expect(onItsWay(kart(-5, Math.PI), ahead)).toBe(true);
    expect(onItsWay(kart(5, 1.2), ahead)).toBe(true);
    expect(onItsWay(kart(5, 1.2), { x: 10, z: 0 })).toBe(true);
    expect(onItsWay(kart(5, -1.2), { x: 10, z: 0 })).toBe(false);
  });
});

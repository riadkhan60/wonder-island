import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { MOVERS, PARK_GEAR, STARS, supportHeight } from "@/game/world/city/layout";
import { AVENUE, CIRCUIT, LAMP_SITES } from "@/game/world/city/sites";
import type { MoverSpec } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { STILL, carriedAt, legsDid } from "./movers";

const belt = (id: string) => MOVERS.find((m): m is Extract<MoverSpec, { kind: "belt" }> => m.kind === "belt" && m.id.includes(id))!;
const wheel = MOVERS.find((m): m is Extract<MoverSpec, { kind: "wheel" }> => m.kind === "wheel")!;
const [east, west] = [belt("east"), belt("west")];

/** Somebody who only stands there, for so many seconds. */
const stand = (x: number, z: number, seconds: number, dt = 1 / 60) => {
  let [px, pz, turned, far] = [x, z, 0, 0];
  for (let t = 0; t < seconds; t += dt) {
    const by = carriedAt(MOVERS, px, pz, supportHeight(px, pz));
    px += by.vx * dt;
    pz += by.vz * dt;
    turned += by.spin * dt;
    far += Math.hypot(by.vx, by.vz) * dt;
  }
  return { x: px, z: pz, turned, far };
};

describe("the moving pavements", () => {
  it("lie flat on the avenue, one on each side, clear of the race road and of the lamps", () => {
    for (const { x, z, halfWidth, halfLength, y } of [east, west]) {
      expect(Math.abs(x) + halfWidth).toBeLessThanOrEqual(AVENUE.half);
      expect(Math.abs(x) - halfWidth).toBeGreaterThan(1.8);
      for (const at of [z - halfLength, z, z + halfLength]) expect(supportHeight(x, at)).toBeCloseTo(y, 5);
      expect(z + halfLength).toBeLessThan(CIRCUIT.corners[0].z - CIRCUIT.halfWidth);
      expect(z - halfLength).toBeGreaterThanOrEqual(AVENUE.to);
      for (const lamp of LAMP_SITES) expect(Math.max(Math.abs(lamp.x - x) - halfWidth, Math.abs(lamp.z - z) - halfLength)).toBeGreaterThan(1);
    }
    expect(east.x).toBeGreaterThan(0);
    expect(west.x).toBeLessThan(0);
  });

  it("carry whoever stands on one up the avenue, and on the other down it, straight along and to the very end", () => {
    const up = stand(east.x + 0.4, east.z + east.halfLength - 0.1, 30);
    expect(up.x).toBeCloseTo(east.x + 0.4, 6);
    expect(up.z).toBeLessThan(east.z - east.halfLength + 0.01);
    expect(up.z).toBeGreaterThan(east.z - east.halfLength - 0.2);
    const down = stand(west.x, west.z - west.halfLength + 0.1, 30);
    expect(down.z).toBeGreaterThan(west.z + west.halfLength - 0.01);
    expect(up.turned).toBe(0);
    // A star waits a few steps on from where the one up the avenue ends.
    const star = STARS.find((s) => s.id === "city-star-pavement")!;
    expect(Math.hypot(star.x - up.x, star.z - up.z)).toBeLessThan(4);
  });

  it("are quicker than standing, slower than walking, and begin and end softly", () => {
    expect(east.speed).toBeGreaterThan(1.5);
    // Whoever walks against it still gets on.
    expect(east.speed).toBeLessThan(PLAYER.walkSpeed * 0.75);
    const at = (along: number) => Math.abs(carriedAt(MOVERS, east.x, east.z + east.halfLength - along, east.y).vz);
    expect(at(0.02)).toBeLessThan(east.speed * 0.5);
    expect(at(1.5)).toBeCloseTo(east.speed, 6);
    expect(at(2 * east.halfLength - 0.02)).toBeLessThan(east.speed * 0.5);
    for (let along = 0; along < 2 * east.halfLength; along += 0.1) expect(at(along)).toBeGreaterThan(0.2);
  });

  it("carry nobody beside them, above them or anywhere else", () => {
    expect(carriedAt(MOVERS, east.x + east.halfWidth + 0.05, east.z, east.y)).toBe(STILL);
    expect(carriedAt(MOVERS, east.x, east.z - east.halfLength - 0.05, east.y)).toBe(STILL);
    expect(carriedAt(MOVERS, east.x, east.z, east.y + 1)).toBe(STILL);
    expect(carriedAt(MOVERS, 0, east.z, east.y)).toBe(STILL);
    expect(carriedAt(undefined, east.x, east.z, east.y)).toBe(STILL);
    expect(STILL).toEqual({ vx: 0, vz: 0, spin: 0 });
  });
});

describe("the big gear that lies flat in the park", () => {
  it("is just where Milo steps up onto it", () => {
    expect(wheel).toMatchObject({ x: PARK_GEAR.x, z: PARK_GEAR.z, radius: PARK_GEAR.radius });
    expect(wheel.y).toBeCloseTo(PARK_GEAR.y + PARK_GEAR.height, 6);
  });

  it("takes whoever stands on it round, turning them as it turns, and never off its edge", () => {
    for (const r of [0.5, 2, PARK_GEAR.radius - 0.3]) {
      const round = (Math.PI * 2) / Math.abs(wheel.spin);
      const half = stand(wheel.x + r, wheel.z, round / 2);
      expect(Math.hypot(half.x - (wheel.x - r), half.z - wheel.z)).toBeLessThan(0.2);
      expect(Math.abs(half.turned)).toBeCloseTo(Math.PI, 1);
      const whole = stand(wheel.x + r, wheel.z, round);
      expect(Math.hypot(whole.x - (wheel.x + r), whole.z - wheel.z)).toBeLessThan(0.2);
      expect(Math.hypot(whole.x - wheel.x, whole.z - wheel.z)).toBeLessThan(r + 0.1);
    }
    // Beside it he stands on grass that keeps still, a little lower.
    const beside = wheel.x + wheel.radius + 0.4;
    expect(carriedAt(MOVERS, beside, wheel.z, supportHeight(beside, wheel.z))).toBe(STILL);
    // Slow enough to walk about on.
    expect(Math.abs(wheel.spin) * wheel.radius).toBeLessThan(PLAYER.walkSpeed * 0.6);
  });

  it("turns whoever faces its middle so that they face it still", () => {
    const quarter = Math.PI / 2 / Math.abs(wheel.spin);
    const { x, z, turned } = stand(wheel.x, wheel.z + 3, quarter);
    // He stood south of the middle and looked north.
    const yaw = Math.PI + turned;
    const towards = Math.atan2(wheel.x - x, wheel.z - z);
    expect(Math.abs(Math.sin(yaw - towards))).toBeLessThan(0.03);
    expect(Math.cos(yaw - towards)).toBeGreaterThan(0.99);
  });

  it("carries the same at 30 to 144 frames a second", () => {
    const usual = stand(wheel.x + 3, wheel.z, 5);
    for (const rate of [30, 90, 120, 144]) {
      const now = stand(wheel.x + 3, wheel.z, 5, 1 / rate);
      expect(Math.hypot(now.x - usual.x, now.z - usual.z)).toBeLessThan(0.12);
    }
  });
});

describe("ground that moves", () => {
  it("is not mistaken for steps: whoever only stands there is standing, and whoever walks walks as anywhere", () => {
    const ground = carriedAt(MOVERS, east.x, east.z, east.y);
    const dt = 1 / 60;
    expect(legsDid(ground.vx * dt, ground.vz * dt, ground, dt)).toBeCloseTo(0, 9);
    expect(legsDid(PLAYER.walkSpeed * dt + ground.vx * dt, ground.vz * dt, ground, dt)).toBeCloseTo(PLAYER.walkSpeed * dt, 9);
    // Against it he walks just as hard, and gets on more slowly.
    expect(legsDid(0, PLAYER.walkSpeed * dt + ground.vz * dt, ground, dt)).toBeCloseTo(PLAYER.walkSpeed * dt, 9);
    expect(legsDid(0.05, 0, STILL, dt)).toBeCloseTo(0.05, 9);
  });

  it("is found in the city and nowhere else so far", () => {
    for (const world of ALL_WORLDS) expect(world.movers, world.id).toBe(world.id === "city" ? MOVERS : undefined);
  });
});

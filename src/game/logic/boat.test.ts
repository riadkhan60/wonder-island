import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { BOAT, BOAT_TOP, driftOf, mooredBoat, partBoats, stepBoat, type Boat, type BoatWater } from "./boat";
import { IDLE, type KartEvent, type KartInput } from "./kart";

const STEP = 1 / 60;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
const BACK: KartInput = { steer: 0, throttle: 0, brake: 1 };

/** A round lake a hundred metres across, or a small pool. */
const lake = (radius = 50, obstacles: BoatWater["obstacles"] = []): BoatWater => ({
  edge: (x, z) => Math.hypot(x, z) - radius,
  support: () => 0,
  ground: () => 0,
  surface: () => "water",
  deepWater: -1,
  obstacles,
});

function sail(boat: Boat, seconds: number, input: KartInput, water = lake(500)): { boat: Boat; events: KartEvent[] } {
  let now = boat;
  const events: KartEvent[] = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    const step = stepBoat(now, input, STEP, water);
    now = step.kart;
    events.push(...step.events);
  }
  return { boat: now, events };
}

const still = () => mooredBoat({ x: 0, z: 0, yaw: 0 });

describe("the boat", () => {
  it("gathers way slowly: half its speed after a second and more, nearly all of it after six", () => {
    expect(sail(still(), 1, GO).boat.speed).toBeLessThan(BOAT_TOP * 0.45);
    expect(sail(still(), 6, GO).boat.speed).toBeGreaterThan(BOAT_TOP * 0.93);
    expect(sail(still(), 60, GO).boat.speed).toBeLessThanOrEqual(BOAT_TOP + 1e-6);
  });

  it("glides on when the pedal is let go, and comes to rest by itself", () => {
    const under = sail(still(), 8, GO).boat;
    const soon = sail(under, 1, IDLE).boat;
    expect(soon.speed).toBeGreaterThan(under.speed * 0.45);
    const later = sail(under, 12, IDLE).boat;
    expect(later.speed).toBe(0);
    expect(later.z - under.z).toBeGreaterThan(8);
    expect(later.z - under.z).toBeLessThan(18);
  });

  it("turns in a wide curve, and not at all lying still", () => {
    const lying = sail(still(), 1, { ...IDLE, steer: 1 }).boat;
    expect(lying.yaw).toBe(0);
    let boat = sail(still(), 6, GO).boat;
    const xs: number[] = [];
    for (let i = 0; i < 60 * 8; i++) {
      boat = stepBoat(boat, { ...GO, steer: 1 }, STEP, lake(500)).kart;
      xs.push(boat.x);
    }
    const width = Math.max(...xs) - Math.min(...xs);
    expect(width).toBeGreaterThan(10);
    expect(width).toBeLessThan(26);
  });

  it("turns to the right with the wheel to the right, and slides outwards, to the left, until it settles", () => {
    const turning = sail(sail(still(), 6, GO).boat, 1, { ...GO, steer: 1 }).boat;
    // From south (+z) the right is west (-x).
    expect(turning.yaw).toBeLessThan(-0.5);
    expect(turning.drift).toBeLessThan(-0.8);
    expect(Math.abs(turning.drift)).toBeLessThan(turning.speed * 0.5);
    expect(Math.abs(sail(turning, 3, GO).boat.drift)).toBeLessThan(0.05);
  });

  it("stops for the brake, and then backs up gently", () => {
    const under = sail(still(), 6, GO).boat;
    const slowed = sail(under, 1.3, BACK).boat;
    expect(slowed.speed).toBe(0);
    const backing = sail(slowed, 3, BACK).boat;
    expect(backing.speed).toBeCloseTo(-BOAT.backTop, 5);
    expect(backing.z).toBeLessThan(slowed.z);
  });

  it("is turned softly aside by the shore: one bump, and it slides along it", () => {
    const start = { ...mooredBoat({ x: 0, z: 0, yaw: 0.9 }) };
    const { boat, events } = sail(start, 14, GO, lake(30));
    expect(events.filter((e) => e.type === "bump").length).toBeGreaterThanOrEqual(1);
    expect(events.length).toBeLessThan(5);
    expect(Math.hypot(boat.x, boat.z)).toBeLessThanOrEqual(30 - BOAT.reach + 1e-3);
    const later = sail(boat, 2, { ...GO, steer: 0.6 }, lake(30)).boat;
    expect(Math.hypot(later.x - boat.x, later.z - boat.z)).toBeGreaterThan(0.5);
  });

  it("comes round by itself with go and the wheel held, even nose to the shore", () => {
    const water = lake(20);
    const stuck = sail(mooredBoat({ x: 0, z: 18, yaw: 0 }), 2, GO, water).boat;
    const round = sail(stuck, 6, { ...GO, steer: 1 }, water).boat;
    expect(Math.hypot(round.x - stuck.x, round.z - stuck.z)).toBeGreaterThan(5);
  });

  it("goes round a buoy it runs into, and never through it", () => {
    const buoy = { x: 0.3, z: 10, reach: 0.5 };
    let boat = still();
    for (let i = 0; i < 600; i++) {
      boat = stepBoat(boat, GO, STEP, lake(60, [buoy])).kart;
      expect(Math.hypot(boat.x - buoy.x, boat.z - buoy.z)).toBeGreaterThan(buoy.reach + BOAT.reach - 0.02);
    }
    expect(boat.z).toBeGreaterThan(14);
  });

  it("never leaves the water, whatever is done with the wheel and the pedals", () => {
    const rng = createRng(5);
    const water = lake(16, [{ x: 4, z: 4, reach: 1 }]);
    let boat = still();
    for (let i = 0; i < 4000; i++) {
      const input = { steer: randRange(rng, -1, 1), throttle: rng() < 0.7 ? 1 : 0, brake: rng() < 0.25 ? 1 : 0 };
      for (let k = 0; k < 8; k++) boat = stepBoat(boat, input, STEP, water).kart;
      expect(water.edge(boat.x, boat.z)).toBeLessThanOrEqual(-BOAT.reach + 0.02);
      expect(Number.isFinite(boat.yaw + boat.speed + boat.drift)).toBe(true);
    }
  });

  it("makes up no more than a moment of a long pause", () => {
    const under = sail(still(), 6, GO).boat;
    expect(stepBoat(under, GO, 30, lake(500)).kart.z - under.z).toBeLessThan(1);
  });

  it("nudges two boats that touch apart, and shoves neither", () => {
    const a = { ...mooredBoat({ x: 0, z: 0, yaw: 0 }), speed: 6 };
    const b = mooredBoat({ x: 0.2, z: 2, yaw: 0 });
    const met = partBoats(a, b)!;
    expect(Math.hypot(met.a.x - met.b.x, met.a.z - met.b.z)).toBeCloseTo(2 * BOAT.reach, 5);
    expect(met.a.speed).toBeGreaterThan(1);
    expect(met.a.speed).toBeLessThan(6);
    expect(met.b.speed).toBe(0);
    expect(partBoats(a, mooredBoat({ x: 9, z: 0, yaw: 0 }))).toBeNull();
  });

  it("takes a plain kart for a boat that is not sliding", () => {
    const plain: Partial<Boat> = { ...still() };
    delete plain.drift;
    expect(driftOf(plain as Boat)).toBe(0);
    expect(stepBoat(plain as Boat, GO, STEP, lake()).kart.drift).toBe(0);
  });
});

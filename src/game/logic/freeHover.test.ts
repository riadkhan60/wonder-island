import { describe, expect, it } from "vitest";
import { roadSpot } from "@/game/world/city/circuit";
import { CANAL } from "@/game/world/city/sites";
import { supportHeight } from "@/game/world/city/layout";
import { terrainHeight } from "@/game/world/city/terrain";
import { CITY_AIR, CITY_GROUND, RACER_HOME } from "./cityDriving";
import { DRIVE, hopIn, waitingKart, type DriveEvent, type DriveState } from "./freeDrive";
import { leaveHover, tickHover } from "./freeHover";
import { HOVER, restingHover, type Hover, type HoverInput } from "./hover";
import { leftStanding, tickVehicle, vehicleIn, waitingVehicle } from "./vehicles";

const STEP = 1 / 60;
const GO: HoverInput = { steer: 0, throttle: 1, brake: 0 };
const BACK: HoverInput = { steer: 0, throttle: 0, brake: 1 };

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (x: number, z: number, yaw: number, over: Partial<Hover> = {}): DriveState => ({
  kart: { ...restingHover({ x, z, yaw }, CITY_AIR, terrainHeight(x, z)), ...over },
  mode: "driving",
  time: 0,
});

function run(state: DriveState, seconds: number, input: HoverInput | null | ((t: number) => HoverInput | null)): { state: DriveState; events: DriveEvent[] } {
  let now = state;
  const events: DriveEvent[] = [];
  for (let i = 1; i <= Math.round(seconds / STEP); i++) {
    const step = tickHover(now, state.time + i * STEP, typeof input === "function" ? input(i * STEP) : input, CITY_AIR, CITY_GROUND);
    now = step.state;
    events.push(...step.events);
  }
  return { state: now, events };
}

const outOf = (events: readonly DriveEvent[]) => events.filter((event): event is Extract<DriveEvent, { type: "out" }> => event.type === "out");

describe("the hover racer between the games", () => {
  it("is what there is to drive in Cogwheel City", () => {
    const vehicle = vehicleIn("city")!;
    expect(vehicle.kind).toBe("hover");
    expect(vehicle.home).toEqual(RACER_HOME);
    expect(vehicle.roads).toBe(CITY_GROUND);
    expect(vehicle.own).toBeDefined();
  });

  it("waits still in its bay, and goes where it is driven once Milo is in", () => {
    const vehicle = vehicleIn("city")!;
    const parked = waitingVehicle(vehicle, 0);
    expect(tickVehicle(parked, 5, GO, vehicle).state.kart).toEqual(parked.kart);
    let state = hopIn(parked, 5).state;
    const events: DriveEvent[] = [];
    for (let i = 1; i <= 120; i++) {
      const step = tickVehicle(state, 5 + i * STEP, { ...GO, hop: i > 60 && i < 70 }, vehicle);
      state = step.state;
      events.push(...step.events);
    }
    expect(apart(state.kart, RACER_HOME)).toBeGreaterThan(12);
    expect(events.filter((event) => event.type === "hover" && event.event.type === "hop")).toHaveLength(1);
    // Left standing where it is, it keeps its place and forgets its hurry.
    const left = leftStanding(state, vehicle, 9);
    expect(left.mode).toBe("parked");
    expect(apart(left.kart, state.kart)).toBe(0);
    expect(left.kart.speed).toBe(0);
  });

  it("pulls up by itself while the child's hands are busy, sliding or not, and can be driven on", () => {
    const spot = roadSpot(30, 0);
    const busy = run(at(spot.x, spot.z, spot.yaw, { speed: HOVER.top, drift: 5 }), 2.5, null);
    expect(busy.state.mode).toBe("driving");
    expect(busy.state.kart.speed).toBe(0);
    expect((busy.state.kart as Hover).drift).toBe(0);
    expect(run(busy.state, 1, GO).state.kart.speed).toBeGreaterThan(5);
  });

  it("lets Milo out at any moment: standing, at full speed, sliding, backwards, in the middle of a hop, against a wall and on the water", () => {
    const road = roadSpot(30, 0);
    const wall = CITY_AIR.obstacles[0];
    const beside = { x: wall.x + wall.reach + HOVER.radius + 0.01, z: wall.z };
    const cases: Record<string, DriveState> = {
      standing: at(road.x, road.z, road.yaw),
      flatOut: at(road.x, road.z, road.yaw, { speed: HOVER.top * HOVER.boost, boost: 1 }),
      sliding: at(road.x, road.z, road.yaw + 0.8, { speed: 12, drift: -7 }),
      backwards: at(road.x, road.z, road.yaw, { speed: -HOVER.backTop }),
      hopping: run(at(road.x, road.z, road.yaw, { speed: 12 }), 0.4, { ...GO, hop: true }).state,
      wall: run(at(beside.x, beside.z, -Math.PI / 2), 1, GO).state,
      water: run(at(-60, CANAL.z, Math.PI / 2), 0.5, GO).state,
    };
    expect(cases.hopping.kart.airborne).toBe(true);
    for (const [name, start] of Object.entries(cases)) {
      const asked = leaveHover(start, CITY_GROUND);
      const { state, events } = asked.state.mode === "parked" ? asked : (() => {
        const on = run(asked.state, 4, GO);
        return { state: on.state, events: [...asked.events, ...on.events] };
      })();
      expect(outOf(events), name).toHaveLength(1);
      expect(state.mode, name).toBe("parked");
      expect(state.kart.speed, name).toBe(0);
      expect(state.kart.airborne, name).toBe(false);
      const [out] = outOf(events);
      // On his feet, near enough to hop straight back in, and not in anything.
      expect(out.y, name).toBeCloseTo(supportHeight(out.x, out.z), 6);
      expect(apart(out, state.kart), name).toBeLessThanOrEqual(DRIVE.reach);
      expect(terrainHeight(out.x, out.z), name).toBeGreaterThan(-0.6);
      for (const thing of CITY_GROUND.obstacles) expect(apart(out, thing), name).toBeGreaterThanOrEqual(thing.reach + DRIVE.room - 1e-6);
      // It pulls up within a couple of seconds, wherever it was going.
      expect(apart(state.kart, start.kart), name).toBeLessThan(22);
      // A racer nobody drives stands still.
      expect(run(state, 3, GO).state.kart).toEqual(state.kart);
    }
    // Out of one that stands, he is out at once.
    expect(leaveHover(cases.standing, CITY_GROUND).state.mode).toBe("parked");
  });

  it("comes down from a hop on the spot, and stops sliding sideways, before it lets him out", () => {
    const road = roadSpot(30, 0);
    const up = run(at(road.x, road.z, road.yaw), 0.4, { steer: 0, throttle: 0, brake: 0, hop: true }).state;
    expect(up.kart.airborne).toBe(true);
    expect(up.kart.speed).toBe(0);
    const slipping = at(road.x, road.z, road.yaw, { drift: -6 });
    for (const start of [up, slipping]) {
      const asked = leaveHover(start, CITY_GROUND);
      expect(asked.state.mode).toBe("stopping");
      expect(asked.events).toEqual([]);
      const { state, events } = run(asked.state, 2, null);
      expect(outOf(events)).toHaveLength(1);
      expect(state.kart.airborne).toBe(false);
      expect((state.kart as Hover).drift).toBe(0);
      expect(state.kart.y).toBeCloseTo(terrainHeight(state.kart.x, state.kart.z), 6);
    }
  });

  it("asks nothing of a racer that nobody is in", () => {
    const parked = waitingKart(RACER_HOME, CITY_GROUND, 3);
    expect(leaveHover(parked, CITY_GROUND)).toEqual({ state: parked, events: [] });
    expect(tickHover(parked, 8, BACK, CITY_AIR, CITY_GROUND)).toEqual({ state: { ...parked, time: 8 }, events: [] });
  });
});

import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { createRng } from "@/game/core/rng";
import { CANYON_ROADS, KART_HOME } from "./canyonDriving";
import { DRIVE, drivenKart, hopIn, hopOut, nearKart, setDownSpot, tickDrive, waitingKart, type DriveEvent, type DriveState } from "./freeDrive";
import { IDLE, KART, parkedKart, type Kart, type KartInput, type KartWorld } from "./kart";

const STEP = 1 / 60;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };

/** Level road as far as anyone can drive, with nothing on it unless `over` says so. */
const flat = (over: Partial<KartWorld> = {}): KartWorld => ({ support: () => 0, ground: () => 0, surface: () => "road", deepWater: -1, obstacles: [], ...over });

/** The game moved on frame by frame for so long, with every event it gave. */
function drive(state: DriveState, seconds: number, input: KartInput | null, world: KartWorld): { state: DriveState; events: DriveEvent[] } {
  const events: DriveEvent[] = [];
  let s = state;
  const frames = Math.round(seconds / STEP);
  for (let frame = 1; frame <= frames; frame++) {
    const step = tickDrive(s, state.time + frame * STEP, input, world);
    s = step.state;
    events.push(...step.events);
  }
  return { state: s, events };
}

/** Milo in a kart standing at a spot. */
const seated = (world: KartWorld, spot = { x: 0, z: 0, yaw: 0 }, now = 0): DriveState => hopIn(waitingKart(spot, world, now), now).state;

/** Milo in a kart going flat out along the road. */
function flatOut(world: KartWorld): DriveState {
  const { state } = drive(seated(world), 4, GO, world);
  expect(state.kart.speed).toBeCloseTo(KART.top, 1);
  return state;
}

const types = (events: readonly DriveEvent[]) => events.map((event) => event.type);

describe("the kart waiting for Milo", () => {
  it("stands parked on the ground where it is put, pointing the way it is put", () => {
    const world = flat({ support: () => 3 });
    const state = waitingKart({ x: 4, z: -7, yaw: 1.2 }, world, 50);
    expect(state.mode).toBe("parked");
    expect(state.time).toBe(50);
    expect(state.kart).toEqual(parkedKart({ x: 4, z: -7, yaw: 1.2 }, world));
    expect(state.kart.y).toBe(3);
  });

  it("stands in its bay in the canyon, clear of everything there", () => {
    const state = waitingKart(KART_HOME, CANYON_ROADS, 0);
    for (const thing of CANYON_ROADS.obstacles) {
      expect(Math.hypot(thing.x - state.kart.x, thing.z - state.kart.z)).toBeGreaterThan(thing.reach + KART.radius);
    }
    expect(CANYON_ROADS.ground(state.kart.x, state.kart.z)).toBeGreaterThan(CANYON_ROADS.deepWater);
  });

  it("does not move whatever the pedals do, and has nothing to tell", () => {
    const world = flat();
    const state = waitingKart({ x: 1, z: 2, yaw: 0.5 }, world, 0);
    const after = drive(state, 2, { steer: 1, throttle: 1, brake: 0 }, world);
    expect(after.state.kart).toEqual(state.kart);
    expect(after.state.mode).toBe("parked");
    expect(after.events).toEqual([]);
    expect(after.state.time).toBeCloseTo(2, 9);
    // Not moved on at all: it is the very same kart, tick after tick.
    expect(after.state.kart).toBe(state.kart);
  });

  it("stays put on a hill", () => {
    const hill = flat({ support: (x) => x * 0.4, ground: (x) => x * 0.4 });
    const state = waitingKart({ x: 5, z: 0, yaw: Math.PI / 2 }, hill, 0);
    expect(drive(state, 3, IDLE, hill).state.kart).toEqual(state.kart);
  });
});

describe("hopping in", () => {
  it("can be done from beside the kart, and not from further off", () => {
    const state = waitingKart({ x: 10, z: 10, yaw: 0 }, flat(), 0);
    expect(nearKart(state, { x: 10 + DRIVE.reach - 0.01, z: 10 })).toBe(true);
    expect(nearKart(state, { x: 10, z: 10 - DRIVE.reach + 0.01 })).toBe(true);
    expect(nearKart(state, { x: 10 + DRIVE.reach + 0.01, z: 10 })).toBe(false);
    expect(nearKart(state, { x: 10 + DRIVE.reach * 0.8, z: 10 + DRIVE.reach * 0.8 })).toBe(false);
  });

  it("can be done from further off where what waits is wider than a kart", () => {
    const state = waitingKart({ x: 10, z: 10, yaw: 0 }, flat(), 0);
    expect(nearKart(state, { x: 10, z: 10 + DRIVE.reach + 0.9 }, DRIVE.reach + 1)).toBe(true);
    expect(nearKart(state, { x: 10, z: 10 + DRIVE.reach + 1.1 }, DRIVE.reach + 1)).toBe(false);
  });

  it("cannot be done from high over the kart: on a wall beside it perhaps, but not floating down over it", () => {
    const state = waitingKart({ x: 10, z: 10, yaw: 0 }, flat({ support: () => 3 }), 0);
    const beside = { x: 11, z: 10 };
    expect(nearKart(state, { ...beside, y: 3 })).toBe(true);
    expect(nearKart(state, { ...beside, y: 5 })).toBe(true);
    expect(nearKart(state, { ...beside, y: 8 })).toBe(false);
    expect(nearKart(state, { ...beside, y: -2 })).toBe(false);
  });

  it("reaches a child standing right against the kart, and one just set down beside it", () => {
    expect(DRIVE.reach).toBeGreaterThan(KART.radius + 1);
    expect(DRIVE.reach).toBeGreaterThan(DRIVE.aside * 1.5);
  });

  it("puts Milo at the wheel of the kart just as it stands", () => {
    const parked = waitingKart({ x: 3, z: 4, yaw: 1 }, flat(), 7);
    const { state, events } = hopIn(parked, 7);
    expect(state).toEqual({ ...parked, mode: "driving" });
    expect(events).toEqual([{ type: "in" }]);
  });

  it("starts from the moment he hops in: a kart that has stood for an hour does not lurch off", () => {
    const world = flat();
    const parked = waitingKart({ x: 0, z: 0, yaw: 0 }, world, 0);
    const { state } = hopIn(parked, 3600);
    expect(state.time).toBe(3600);
    expect(state.kart).toBe(parked.kart);
    // One frame of the go pedal from a standstill, and no more than that.
    const first = tickDrive(state, 3600 + STEP, GO, world).state;
    expect(first.kart.speed).toBeCloseTo(KART.accel * STEP, 6);
    expect(first.kart.z).toBeLessThan(KART.accel * STEP * STEP + 1e-9);
  });

  it("is nothing new to a child already in the kart", () => {
    const world = flat();
    const driving = seated(world);
    expect(nearKart(driving, { x: 0, z: 0 })).toBe(false);
    expect(hopIn(driving, 99)).toEqual({ state: driving, events: [] });
    const stopping = hopOut(flatOut(world), world).state;
    expect(stopping.mode).toBe("stopping");
    expect(nearKart(stopping, { x: stopping.kart.x, z: stopping.kart.z })).toBe(false);
    expect(hopIn(stopping, 99)).toEqual({ state: stopping, events: [] });
  });
});

describe("driving about", () => {
  it("goes where the child drives it: off along the way it points, faster and faster", () => {
    const world = flat();
    const { state } = drive(seated(world, { x: 0, z: 0, yaw: Math.PI / 2 }), 1.5, GO, world);
    expect(state.mode).toBe("driving");
    expect(state.kart.speed).toBeGreaterThan(10);
    expect(state.kart.x).toBeGreaterThan(8);
    expect(state.kart.z).toBeCloseTo(0, 6);
  });

  it("drives no faster than its gear allows", () => {
    const world = flat();
    let state = seated(world, { x: 0, z: 0, yaw: Math.PI / 2 });
    for (let frame = 1; frame <= Math.round(10 / STEP); frame++) state = tickDrive(state, frame * STEP, GO, world, 0.6).state;
    expect(state.kart.speed).toBeLessThanOrEqual(0.6 * KART.top + 0.01);
    expect(state.kart.speed).toBeGreaterThan(0.6 * KART.top - 0.5);
    // At the kart's own gear it goes as fast as ever.
    expect(drive(seated(world, { x: 0, z: 0, yaw: Math.PI / 2 }), 10, GO, world).state.kart.speed).toBeCloseTo(KART.top, 1);
  });

  it("drives at the kart's full pace, with the wheel and the brake the child's own", () => {
    const world = flat();
    const fast = flatOut(world);
    // Wheel to the right: the kart turns to its right, which is the way its heading falls.
    const turned = drive(fast, 0.5, { steer: 1, throttle: 1, brake: 0 }, world).state;
    expect(turned.kart.yaw).toBeLessThan(fast.kart.yaw - 0.2);
    const braked = drive(fast, 0.5, { steer: 0, throttle: 0, brake: 1 }, world).state;
    expect(braked.kart.speed).toBeLessThan(fast.kart.speed - 8);
  });

  it("backs up when the brake is held at a standstill", () => {
    const world = flat();
    const { state } = drive(seated(world), 1.5, { steer: 0, throttle: 0, brake: 1 }, world);
    expect(state.kart.speed).toBeLessThan(-2);
    expect(state.kart.z).toBeLessThan(-1);
  });

  it("tells of what happens to the kart, for the sound of it, and lets it come round by itself with only Go held", () => {
    const world = flat({ obstacles: [{ x: 0, z: 12, reach: 1 }] });
    let state = seated(world);
    const events: ReturnType<typeof drive>["events"] = [];
    while (events.length === 0) {
      const next = drive(state, 1 / 60, GO, world);
      state = next.state;
      events.push(...next.events);
    }
    // It bumped softly, and stands against the thing it met.
    expect(state.kart.z).toBeLessThan(12 - 1 - KART.radius + 0.05);
    expect(state.kart.z).toBeGreaterThan(12 - 1 - KART.radius - 0.5);
    const after = drive(state, 4, GO, world);
    expect([...events, ...after.events].map((event) => event.type === "kart" && event.event.type)).toEqual(["bump"]);
    expect(after.state.kart.z).toBeGreaterThan(14);
  });

  it("pulls up by itself while the child's hands are busy with something else", () => {
    const world = flat();
    const fast = flatOut(world);
    const { state, events } = drive(fast, 2, null, world);
    expect(state.kart.speed).toBe(0);
    // Milo is still in it, and it is the child's again as soon as they are back.
    expect(state.mode).toBe("driving");
    expect(types(events)).not.toContain("out");
    expect(drive(state, 1, GO, world).state.kart.speed).toBeGreaterThan(5);
  });

  it("stands still with hands and feet off everything, even on a hill", () => {
    const hill = flat({ support: (x) => x * 0.3, ground: (x) => x * 0.3 });
    const state = seated(hill, { x: 5, z: 0, yaw: Math.PI / 2 });
    expect(drive(state, 3, IDLE, hill).state.kart.x).toBeCloseTo(5, 6);
  });

  it("makes up no more than a moment of a long pause, and nothing of time that has not passed", () => {
    const world = flat();
    const fast = flatOut(world);
    const late = tickDrive(fast, fast.time + 30, GO, world).state;
    expect(Math.hypot(late.kart.x - fast.kart.x, late.kart.z - fast.kart.z)).toBeLessThan(KART.top * 0.1 + 0.01);
    expect(late.time).toBe(fast.time + 30);
    const same = tickDrive(fast, fast.time, GO, world);
    expect(same.state.kart).toEqual(fast.kart);
    expect(same.events).toEqual([]);
    const earlier = tickDrive(fast, fast.time - 5, GO, world);
    expect(earlier.state.kart).toEqual(fast.kart);
    expect(earlier.events).toEqual([]);
  });

  it("carries on from the new time if the clock is put back, rather than waiting for the old time to come round", () => {
    const world = flat();
    const fast = flatOut(world);
    const back = tickDrive(fast, fast.time - 100, GO, world).state;
    expect(back.time).toBe(fast.time - 100);
    const on = tickDrive(back, back.time + STEP, GO, world).state;
    expect(on.kart.z).toBeGreaterThan(fast.kart.z + KART.top * STEP * 0.9);
    // And a kart standing parked keeps the new time too.
    const parked = waitingKart({ x: 0, z: 0, yaw: 0 }, world, 50);
    expect(tickDrive(parked, 20, GO, world).state.time).toBe(20);
  });
});

describe("hopping out", () => {
  it("sets Milo down at once beside a kart that is standing", () => {
    const world = flat();
    const state = seated(world, { x: 2, z: 3, yaw: 0 }, 9);
    const out = hopOut(state, world);
    expect(out.state).toEqual({ ...state, mode: "parked" });
    expect(out.events).toEqual([{ type: "out", ...setDownSpot(state.kart, world) }]);
  });

  it("pulls a moving kart up first, however the pedals are pressed, and then sets him down", () => {
    const world = flat();
    const fast = flatOut(world);
    const asked = hopOut(fast, world);
    expect(asked.state).toEqual({ ...fast, mode: "stopping" });
    expect(asked.events).toEqual([]);
    // Flat out and the wheel hard over: the kart stops all the same, in a straight line.
    const { state, events } = drive(asked.state, 1.5, { steer: 1, throttle: 1, brake: 0 }, world);
    expect(state.mode).toBe("parked");
    expect(state.kart.speed).toBe(0);
    expect(state.kart.yaw).toBeCloseTo(fast.kart.yaw, 6);
    // From full pace it stops in under a second, within the length of a few karts.
    expect(Math.hypot(state.kart.x - fast.kart.x, state.kart.z - fast.kart.z)).toBeLessThan(8);
    expect(types(events)).toEqual(["out"]);
    expect(events[0]).toEqual({ type: "out", ...setDownSpot(state.kart, world) });
  });

  it("stops a kart that was backing up just the same", () => {
    const world = flat();
    const backing = drive(seated(world), 1.5, { steer: 0, throttle: 0, brake: 1 }, world).state;
    expect(backing.kart.speed).toBeLessThan(-2);
    const { state, events } = drive(hopOut(backing, world).state, 1.5, { steer: 0, throttle: 0, brake: 1 }, world);
    expect(state.mode).toBe("parked");
    expect(state.kart.speed).toBe(0);
    expect(types(events)).toEqual(["out"]);
  });

  it("waits for a kart in the air to come down and stop", () => {
    // A ledge two metres high, and the kart driven off the end of it.
    const ledge = flat({ support: (_x, z) => (z < 20 ? 2 : 0), ground: (_x, z) => (z < 20 ? 2 : 0) });
    let state = seated(ledge);
    while (!state.kart.airborne) state = tickDrive(state, state.time + STEP, GO, ledge).state;
    const asked = hopOut(state, ledge);
    expect(asked.state.mode).toBe("stopping");
    expect(asked.events).toEqual([]);
    const still = tickDrive(asked.state, state.time + STEP, GO, ledge);
    expect(still.state.kart.airborne).toBe(true);
    expect(still.state.mode).toBe("stopping");
    const { state: down, events } = drive(asked.state, 3, GO, ledge);
    expect(down.mode).toBe("parked");
    expect(down.kart.airborne).toBe(false);
    expect(down.kart.y).toBe(0);
    expect(types(events)).toEqual(["kart", "out"]);
  });

  it("does not set him down from a kart that is still dropping, even one with no pace at all", () => {
    const world = flat();
    // A kart three metres up with nothing under it, going nowhere but down.
    const falling = drivenKart({ ...parkedKart({ x: 0, z: 0, yaw: 0 }, world), y: 3, airborne: true }, 0);
    const asked = hopOut(falling, world);
    expect(asked.state.mode).toBe("stopping");
    expect(asked.events).toEqual([]);
    const first = tickDrive(asked.state, STEP, null, world);
    expect(first.state.mode).toBe("stopping");
    expect(types(first.events)).not.toContain("out");
    const { state, events } = drive(asked.state, 2, null, world);
    expect(state.mode).toBe("parked");
    expect(state.kart.y).toBe(0);
    const out = events.find((event) => event.type === "out");
    expect(out).toEqual({ type: "out", ...setDownSpot(state.kart, world) });
    expect(out && out.type === "out" && out.y).toBe(0);
  });

  it("leaves the kart where it stopped, for Milo to come back to", () => {
    const world = flat();
    const { state } = drive(hopOut(flatOut(world), world).state, 1.5, null, world);
    const later = drive(state, 5, GO, world);
    expect(later.state.kart).toEqual(state.kart);
    expect(nearKart(later.state, { x: state.kart.x + 1.5, z: state.kart.z })).toBe(true);
    // And he can hop straight back in from where he was set down.
    const spot = setDownSpot(state.kart, world);
    expect(nearKart(later.state, spot)).toBe(true);
    expect(hopIn(later.state, later.state.time).state.mode).toBe("driving");
  });

  it("is nothing new to a child on their feet, or one whose kart is already pulling up", () => {
    const world = flat();
    const parked = waitingKart({ x: 0, z: 0, yaw: 0 }, world, 0);
    expect(hopOut(parked, world)).toEqual({ state: parked, events: [] });
    const stopping = hopOut(flatOut(world), world).state;
    expect(hopOut(stopping, world)).toEqual({ state: stopping, events: [] });
  });
});

describe("where Milo is set down", () => {
  const at = (yaw: number): Kart => parkedKart({ x: 10, z: 20, yaw }, flat());
  const off = (kart: Kart, spot: { x: number; z: number }) => Math.hypot(spot.x - kart.x, spot.z - kart.z);

  it("is to the left of the kart on open ground, clear of its bumpers, facing the way it points", () => {
    // Pointing south, the driver's left is east; pointing east, it is north.
    expect(setDownSpot(at(0), flat())).toEqual({ x: 10 + DRIVE.aside, y: 0, z: 20, yaw: 0 });
    const east = setDownSpot(at(Math.PI / 2), flat());
    expect(east.x).toBeCloseTo(10, 9);
    expect(east.z).toBeCloseTo(20 - DRIVE.aside, 9);
    expect(east.yaw).toBe(Math.PI / 2);
    expect(DRIVE.aside).toBeGreaterThan(KART.radius + DRIVE.room);
  });

  it("is on whatever he will stand on there: on top of a deck, not on the ground under it", () => {
    const raised = flat({ support: () => 1.5, ground: () => 1.5 });
    expect(setDownSpot(parkedKart({ x: 0, z: 0, yaw: 0 }, raised), raised).y).toBe(1.5);
    const deck = flat({ support: () => 1.5, ground: () => 0.25 });
    expect(setDownSpot(parkedKart({ x: 0, z: 0, yaw: 0 }, deck), deck).y).toBe(1.5);
  });

  it("is on the other side when something stands on the left", () => {
    const world = flat({ obstacles: [{ x: 10 + DRIVE.aside, z: 20, reach: 0.5 }] });
    expect(setDownSpot(at(0), world)).toEqual({ x: 10 - DRIVE.aside, y: 0, z: 20, yaw: 0 });
  });

  it("gives everything that stands there room: he is never set down against it", () => {
    // Just within reach of where he would stand, and just out of it.
    const near = flat({ obstacles: [{ x: 10 + DRIVE.aside + 0.5 + DRIVE.room - 0.01, z: 20, reach: 0.5 }] });
    expect(setDownSpot(at(0), near).x).toBeCloseTo(10 - DRIVE.aside, 9);
    const clear = flat({ obstacles: [{ x: 10 + DRIVE.aside + 0.5 + DRIVE.room + 0.01, z: 20, reach: 0.5 }] });
    expect(setDownSpot(at(0), clear).x).toBeCloseTo(10 + DRIVE.aside, 9);
    // Room for all of him: more than his own half-width.
    expect(DRIVE.room).toBeGreaterThan(PLAYER.radius);
  });

  it("is behind the kart when both sides are taken, as in a parking bay between its posts", () => {
    const world = flat({
      obstacles: [
        { x: 10 + DRIVE.aside, z: 20, reach: 0.6 },
        { x: 10 - DRIVE.aside, z: 20, reach: 0.6 },
      ],
    });
    const spot = setDownSpot(at(0), world);
    // Behind and to the left: the kart points south, so behind it is north.
    expect(spot.z).toBeLessThan(20 - 1);
    expect(spot.x).toBeGreaterThan(10 + 1);
    expect(off(at(0), spot)).toBeCloseTo(DRIVE.aside, 9);
  });

  it("is never in water too deep to stand in", () => {
    // The sea to the east of the kart.
    const shore = flat({ ground: (x) => (x > 11 ? -3 : 0), deepWater: -1 });
    expect(setDownSpot(at(0), shore)).toEqual({ x: 10 - DRIVE.aside, y: 0, z: 20, yaw: 0 });
  });

  it("is on dry ground rather than in a pool, where there is any", () => {
    const pool = flat({ surface: (x) => (x > 11 ? "water" : "sand") });
    expect(setDownSpot(at(0), pool).x).toBeCloseTo(10 - DRIVE.aside, 9);
    // In the middle of a pool he is set down in the shallows, on the left as ever.
    const wet = flat({ surface: () => "water" });
    expect(setDownSpot(at(0), wet).x).toBeCloseTo(10 + DRIVE.aside, 9);
  });

  it("is up on the dry bank rather than in the shallows, even where the bank stands higher than the kart", () => {
    // Shallow water from x = 9.5 on to the east, and to the west a bank a metre and a half above it.
    const shallows = flat({
      support: (x) => (x < 9.5 ? 1 : -0.5),
      ground: (x) => (x < 9.5 ? 1 : -0.5),
      surface: (x) => (x < 9.5 ? "sand" : "water"),
    });
    const spot = setDownSpot(parkedKart({ x: 10, z: 20, yaw: 0 }, shallows), shallows);
    expect(spot.x).toBeCloseTo(10 - DRIVE.aside, 9);
    expect(spot.y).toBe(1);
  });

  it("is level with the kart rather than down a drop or up a bank, where it can be", () => {
    const drop = flat({ support: (x) => (x > 11 ? -2 : 0), ground: (x) => (x > 11 ? -2 : 0), deepWater: -5 });
    expect(setDownSpot(at(0), drop).x).toBeCloseTo(10 - DRIVE.aside, 9);
    const bank = flat({ support: (x) => (x > 11 ? 2 : 0), ground: (x) => (x > 11 ? 2 : 0) });
    expect(setDownSpot(at(0), bank).x).toBeCloseTo(10 - DRIVE.aside, 9);
    // A gentle slope is level enough.
    const slope = flat({ support: (x) => (x - 10) * 0.2, ground: (x) => (x - 10) * 0.2 });
    const spot = setDownSpot(at(0), slope);
    expect(spot.x).toBeCloseTo(10 + DRIVE.aside, 9);
    expect(spot.y).toBeCloseTo(DRIVE.aside * 0.2, 9);
  });

  it("is further off when everything close by is taken", () => {
    // A ring of posts all round the kart, just where he would be set down.
    const posts = Array.from({ length: 24 }, (_, post) => {
      const angle = (post / 24) * Math.PI * 2;
      return { x: 10 + Math.sin(angle) * DRIVE.aside, z: 20 + Math.cos(angle) * DRIVE.aside, reach: 0.3 };
    });
    const spot = setDownSpot(at(0), flat({ obstacles: posts }));
    expect(off(at(0), spot)).toBeGreaterThan(DRIVE.aside * 1.2);
    expect(off(at(0), spot)).toBeLessThan(DRIVE.reach);
    expect(spot.x).toBeGreaterThan(10);
    expect(spot.z).toBeCloseTo(20, 9);
  });

  it("is the kart's own seat if there is nowhere at all to stand", () => {
    const walled = flat({ obstacles: [{ x: 10, z: 20, reach: 30 }] });
    expect(setDownSpot(at(0.7), walled)).toEqual({ x: 10, y: 0, z: 20, yaw: 0.7 });
  });

  it("is always clear of everything, wherever the kart stops among a scatter of things", () => {
    const rng = createRng(11);
    for (let trial = 0; trial < 300; trial++) {
      const obstacles = Array.from({ length: 14 }, () => ({ x: 10 + (rng() - 0.5) * 9, z: 20 + (rng() - 0.5) * 9, reach: 0.2 + rng() * 0.9 }));
      const world = flat({ obstacles, ground: (x, z) => (Math.sin(x * 1.3) + Math.cos(z * 0.7) < -1.6 ? -3 : 0) });
      const kart = at(rng() * Math.PI * 2 - Math.PI);
      const spot = setDownSpot(kart, world);
      if (spot.x === kart.x && spot.z === kart.z) continue;
      for (const thing of obstacles) expect(Math.hypot(thing.x - spot.x, thing.z - spot.z), `trial ${trial}`).toBeGreaterThanOrEqual(thing.reach + DRIVE.room);
      expect(world.ground(spot.x, spot.z), `trial ${trial}`).toBeGreaterThanOrEqual(world.deepWater);
      expect(off(kart, spot), `trial ${trial}`).toBeGreaterThanOrEqual(DRIVE.aside - 1e-9);
    }
  });

  it("is somewhere free beside the kart's own bay in the canyon", () => {
    const state = waitingKart(KART_HOME, CANYON_ROADS, 0);
    const spot = setDownSpot(state.kart, CANYON_ROADS);
    expect(Math.hypot(spot.x - state.kart.x, spot.z - state.kart.z)).toBeGreaterThan(KART.radius);
    for (const thing of CANYON_ROADS.obstacles) expect(Math.hypot(thing.x - spot.x, thing.z - spot.z)).toBeGreaterThanOrEqual(thing.reach + DRIVE.room);
  });
});

describe("a kart Milo is already in", () => {
  it("is his to drive on from wherever a game has left it, at the pace it has", () => {
    const world = flat();
    const kart: Kart = { ...parkedKart({ x: 5, z: 6, yaw: 2 }, world), speed: 4 };
    const state = drivenKart(kart, 12);
    expect(state).toEqual({ kart, mode: "driving", time: 12 });
    expect(tickDrive(state, 12 + STEP, GO, world).state.kart.speed).toBeGreaterThan(4);
  });
});

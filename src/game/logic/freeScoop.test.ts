import { describe, expect, it } from "vitest";
import { DIGGING } from "./diggerDig";
import { hopIn, waitingKart, type DriveEvent, type DriveState } from "./freeDrive";
import { digSpot, FREE_SCOOP, leaveDigger, tickDigger, type DiggerInput } from "./freeScoop";
import { type KartWorld } from "./kart";
import { DIGGER_HOME, TOWN_ROADS } from "./townSite";
import { vehicleIn } from "./vehicles";

const STEP = 1 / 60;
const STILL: DiggerInput = { steer: 0, throttle: 0, brake: 0, scoop: false };
const SCOOP: DiggerInput = { ...STILL, scoop: true };
const GO: DiggerInput = { ...STILL, throttle: 1 };

/** Level road as far as anyone can drive, with nothing on it unless `over` says so. */
const flat = (over: Partial<KartWorld> = {}): KartWorld => ({ support: () => 0, ground: () => 0, surface: () => "road", deepWater: -1, obstacles: [], ...over });

const seated = (world: KartWorld): DriveState => hopIn(waitingKart({ x: 0, z: 0, yaw: 0 }, world, 0), 0).state;

/** The digger moved on for so long, with every event it gave and when. */
function run(state: DriveState, seconds: number, input: DiggerInput | null, world: KartWorld): { state: DriveState; events: DriveEvent[] } {
  const events: DriveEvent[] = [];
  let s = state;
  for (let frame = 1; frame <= Math.round(seconds / STEP); frame++) {
    const step = tickDigger(s, state.time + frame * STEP, input, world, 0.6);
    s = step.state;
    events.push(...step.events);
  }
  return { state: s, events };
}

const does = (events: readonly DriveEvent[]) => events.flatMap((event) => (event.type === "dig" ? [event.does] : []));
/** One whole scoop, and a little more. */
const WHOLE = FREE_SCOOP.turn + DIGGING.scoopTime + DIGGING.tipTime + 0.1;

describe("a scoop on a free ride in the digger", () => {
  it("goes down, comes up full, tips and is folded up again, once for a press", () => {
    const world = flat();
    const { state, events } = run(tickDigger(seated(world), STEP, SCOOP, world, 0.6).state, WHOLE, STILL, world);
    expect(does(events)).toEqual(["tip", "pour"]);
    expect(state.scoop).toBeUndefined();
    expect(does(tickDigger(seated(world), STEP, SCOOP, world, 0.6).events)).toEqual(["scoop"]);
  });

  it("does not begin again while the arm is moving, however often Scoop is pressed", () => {
    const world = flat();
    expect(does(run(seated(world), DIGGING.scoopTime + DIGGING.tipTime - 0.1, SCOOP, world).events)).toEqual(["scoop", "tip", "pour"]);
  });

  it("stands still while the arm is down, and drives on with Go still held", () => {
    const world = flat();
    const going = run(seated(world), 2, GO, world).state;
    const down = tickDigger(going, going.time + STEP, { ...GO, scoop: true }, world, 0.6).state;
    const standing = run(down, 1.3, GO, world).state;
    expect(standing.kart.speed).toBe(0);
    expect(run(standing, 1.5, GO, world).state.kart.speed).toBeGreaterThan(2);
  });

  it("does nothing while Milo is not at the levers or a card is up, but finishes what it began", () => {
    const world = flat();
    const parked = waitingKart({ x: 0, z: 0, yaw: 0 }, world, 0);
    expect(tickDigger(parked, STEP, SCOOP, world, 0.6)).toEqual({ state: { ...parked, time: STEP }, events: [] });
    const begun = tickDigger(seated(world), STEP, SCOOP, world, 0.6).state;
    expect(run(begun, WHOLE, null, world).state.scoop).toBeUndefined();
  });

  it("lets Milo out in the middle of a scoop as soon as the arm is folded up", () => {
    const world = flat();
    const begun = tickDigger(seated(world), STEP, SCOOP, world, 0.6).state;
    const asked = leaveDigger(begun, world);
    expect(asked.state.mode).toBe("stopping");
    expect(asked.events).toEqual([]);
    expect(run(asked.state, 0.5, STILL, world).state.mode).toBe("stopping");
    const { state, events } = run(asked.state, WHOLE, STILL, world);
    expect(state.mode).toBe("parked");
    expect(events.filter((event) => event.type === "out")).toHaveLength(1);
    // With the arm folded up he is out at once.
    expect(leaveDigger(seated(world), world).state.mode).toBe("parked");
  });

  it("puts the bucket down beside a friend, never on one, and turns the arm there before it goes down", () => {
    const friend = { x: 0, z: 2.4, reach: 0.6 };
    const world = flat({ obstacles: [friend] });
    const { state, events } = tickDigger(seated(world), STEP, SCOOP, world, 0.6);
    expect(does(events)).toEqual(["scoop"]);
    const slew = state.scoop!.slew;
    expect(Math.abs(slew)).toBeGreaterThan(0.3);
    for (const out of [1.3, 2, 2.7]) expect(Math.hypot(Math.sin(slew) * out - friend.x, Math.cos(slew) * out - friend.z)).toBeGreaterThan(friend.reach + 0.35);
    expect(state.scoop!.busy).toBeGreaterThan(DIGGING.scoopTime + FREE_SCOOP.turn - 2 * STEP);
  });

  it("keeps clear of the little ones too, wherever they are just now, and digs straight ahead where they are further off", () => {
    const world = flat();
    const here = { x: 0, z: 0, yaw: 0 };
    for (const near of [[{ x: 0.3, z: 1.8 }], [{ x: 0, z: 2.6 }, { x: 1.5, z: 1.4 }]]) {
      const { state } = tickDigger(seated(world), STEP, { ...SCOOP, near }, world, 0.6);
      const slew = state.scoop!.slew;
      expect(slew).toBe(digSpot(here, world, 0, near));
      expect(slew).not.toBe(0);
      for (const kit of near) for (const out of FREE_SCOOP.passes) expect(Math.hypot(Math.sin(slew) * out - kit.x, Math.cos(slew) * out - kit.z)).toBeGreaterThan(0.7);
    }
    expect(digSpot(here, world, 0, [{ x: 0, z: 4 }, { x: 0, z: -3 }])).toBe(0);
  });

  it("only shakes its head, so to say, where there is no room for the arm at all", () => {
    const crowd = Array.from({ length: 16 }, (_, i) => ({ x: 2.4 * Math.sin((i * Math.PI) / 8), z: 2.4 * Math.cos((i * Math.PI) / 8), reach: 0.6 }));
    const world = flat({ obstacles: crowd });
    const { state, events } = tickDigger(seated(world), STEP, SCOOP, world, 0.6);
    expect(does(events)).toEqual(["tight"]);
    expect(state.scoop).toBeUndefined();
  });

  it("reaches only for ground as high as its own tracks, not into a hole and not onto a bank", () => {
    const here = { x: 0, z: 0, yaw: 0 };
    for (const beyond of [-1.5, 1.2]) {
      const slew = digSpot(here, flat({ support: (_x, z) => (z > 1 ? beyond : 0) }), 0)!;
      for (const out of FREE_SCOOP.passes) expect(Math.cos(slew) * out, `${beyond}`).toBeLessThanOrEqual(1);
      expect(digSpot(here, flat({ support: (x, z) => (Math.hypot(x, z) > 1 ? beyond : 0) }), 0)).toBeNull();
    }
    // A slope that the tracks climb easily is neither.
    expect(digSpot(here, flat({ support: (_x, z) => 0.12 * z }), 0)).toBe(0);
  });

  it("waits with its arm folded up while the digger is in the air", () => {
    const world = flat();
    const seat = seated(world);
    const jumping = { ...seat, kart: { ...seat.kart, y: 0.6, lift: 1, airborne: true } };
    const { state, events } = tickDigger(jumping, STEP, SCOOP, world, 0.6);
    expect(does(events)).toEqual([]);
    expect(state.scoop).toBeUndefined();
  });

  it("digs straight ahead in the town's own bay, and never where a friend or a house stands", () => {
    expect(digSpot(DIGGER_HOME, TOWN_ROADS, TOWN_ROADS.support(DIGGER_HOME.x, DIGGER_HOME.z))).toBe(0);
    let turned = 0;
    const near = TOWN_ROADS.obstacles.filter((thing) => thing.reach < 1.5).slice(0, 60);
    for (const thing of near) {
      const slew = digSpot({ x: thing.x, z: thing.z - thing.reach - 1, yaw: 0 }, TOWN_ROADS, TOWN_ROADS.support(thing.x, thing.z - thing.reach - 1));
      if (slew === null) continue;
      expect(Math.abs(slew), `${thing.x}, ${thing.z}`).toBeGreaterThan(0.3);
      turned++;
    }
    expect(turned).toBeGreaterThan(30);
  });

  it("is what the town's digger does, and no other vehicle", () => {
    const town = vehicleIn("town")!;
    const milo = hopIn(waitingKart(town.home, town.roads, 0), 0).state;
    expect(does(town.own!.tick(milo, STEP, { ...SCOOP, whistle: false, hop: false }, null).events)).toEqual(["scoop"]);
  });
});

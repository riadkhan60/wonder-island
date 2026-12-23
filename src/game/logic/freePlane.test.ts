import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { angleDelta } from "@/game/core/math";
import { createRng, randRange } from "@/game/core/rng";
import { solids } from "@/game/world/clearance";
import { getWorld } from "@/game/world/worlds";
import { AIRFIELD_SKY, PLANE_BAYS, PLANE_FIELD } from "./airfieldSite";
import { hopIn, nearKart, type DriveEvent, type DriveState } from "./freeDrive";
import { ALONE, leavePlane, leftPlane, tickPlane, type PlaneField } from "./freePlane";
import { PLANE, asPlane, parkedPlane, type Plane, type PlaneInput } from "./plane";

const DT = 1 / 60;
const world = getWorld("airfield");
const NONE: PlaneInput = { steer: 0, throttle: 0, brake: 0 };
const GO: PlaneInput = { ...NONE, throttle: 1 };

type At = { x: number; y: number; z: number };

/** Buttercup somewhere, with Milo at her wheel. */
function flying(at: Partial<Plane> & { x: number; z: number; yaw: number }, height?: number): DriveState {
  const plane = parkedPlane(at, AIRFIELD_SKY);
  const y = height === undefined ? plane.y : Math.max(height, AIRFIELD_SKY.top(at.x, at.z) + 0.5);
  return { mode: "driving", time: 0, kart: { ...plane, speed: height === undefined ? 0 : PLANE.cruise, ...at, y, level: y, airborne: height !== undefined } as Plane };
}

/** Moves her on in time, with the child's hands on her or without, and looks at every moment. */
function on(from: DriveState, seconds: number, input: PlaneInput | null = null, milo: (now: number) => At | null = () => null, look: (state: DriveState, events: DriveEvent[], now: number) => boolean | void = () => {}, dt = DT, field: PlaneField = PLANE_FIELD) {
  let state = from;
  const events: DriveEvent[] = [];
  const end = from.time + seconds;
  while (state.time < end - 1e-9) {
    const now = Math.min(end, state.time + dt);
    const step = tickPlane(state, now, input, field, milo(now));
    state = step.state;
    events.push(...step.events);
    if (look(state, step.events, now) === true) break;
  }
  return { state, events };
}

const outs = (events: readonly DriveEvent[]) => events.filter((e) => e.type === "out" || e.type === "jump");

describe("getting out on the ground", () => {
  it("sets Milo down at once beside her when she stands, on his feet, and she waits there for him", () => {
    for (const bay of PLANE_BAYS) {
      const { state, events } = leavePlane(flying(bay), PLANE_FIELD);
      expect(events).toHaveLength(1);
      const [out] = events;
      if (out.type !== "out") throw new Error(`he should step out, not ${out.type}`);
      expect(Math.hypot(out.x - bay.x, out.z - bay.z)).toBeGreaterThan(1.5);
      expect(out.y).toBeCloseTo(world.supportHeight(out.x, out.z), 1);
      expect(state.mode).toBe("parked");
      expect(state.alone).toBeUndefined();
      expect(nearKart(state, out)).toBe(true);
      // However long he is away, she stays where she is.
      const later = on(state, 30, GO, () => out);
      expect(later.state.kart).toBe(state.kart);
      expect(later.events).toEqual([]);
    }
  });

  it("pulls up first when she rolls", () => {
    const rolling = on(flying(PLANE_BAYS[0]), 1.2, GO).state;
    expect(rolling.kart.speed).toBeGreaterThan(3);
    const asked = leavePlane(rolling, PLANE_FIELD);
    expect(asked.events).toEqual([]);
    expect(asked.state.mode).toBe("stopping");
    const { state, events } = on(asked.state, 5, GO, undefined, (now) => now.mode === "parked");
    expect(outs(events).map((e) => e.type)).toEqual(["out"]);
    expect(state.time - asked.state.time).toBeLessThan(2.5);
    expect(state.kart.speed).toBe(0);
  });

  it("lets him wade ashore from her where the water is shallow", () => {
    // Off the beach in the south, a few steps out.
    let z = 80;
    while (world.groundHeight(-8, z) > -0.4) z += 0.5;
    const { events } = leavePlane(flying({ x: -8, z, yaw: 0 }), PLANE_FIELD);
    expect(events.map((e) => e.type)).toEqual(["out"]);
    const [out] = events as Extract<DriveEvent, { type: "out" }>[];
    expect(world.groundHeight(out.x, out.z)).toBeGreaterThan(world.config.deepWaterLimit);
    expect(out.y).toBeCloseTo(world.groundHeight(out.x, out.z), 6);
  });

  it("never sets him down inside anything that stands beside her", () => {
    const things = solids("airfield").filter((thing) => world.groundHeight(thing.x, thing.z) > 0.6);
    let tried = 0;
    for (const thing of things) {
      for (const [side, yaw] of [[0, 0], [1, 1], [2, 2.5], [3, 4], [4, 5.5]]) {
        // As close to it as she can roll, with it to her left, to her right, before her and behind her.
        const angle = side * 1.25;
        const reach = thing.reach + 1.1;
        const at = { x: thing.x + Math.sin(angle) * reach, z: thing.z + Math.cos(angle) * reach, yaw: angle + yaw };
        if (AIRFIELD_SKY.roads.obstacles.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < o.reach)) continue;
        const [out] = leavePlane(flying(at), PLANE_FIELD).events;
        if (out.type !== "out") throw new Error(`he should step out, not ${out.type}`);
        tried++;
        for (const other of things) expect(Math.hypot(other.x - out.x, other.z - out.z), `beside ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`).toBeGreaterThan(other.reach + PLAYER.radius);
      }
    }
    expect(tried).toBeGreaterThan(300);
  });

  it("does nothing when nobody is in her, or he is on his way out already", () => {
    const parked: DriveState = { ...flying(PLANE_BAYS[1]), mode: "parked" };
    expect(leavePlane(parked, PLANE_FIELD)).toEqual({ state: parked, events: [] });
    const stopping: DriveState = { ...on(flying(PLANE_BAYS[0]), 1, GO).state, mode: "stopping" };
    expect(leavePlane(stopping, PLANE_FIELD)).toEqual({ state: stopping, events: [] });
  });
});

describe("getting out in the air", () => {
  it("is a jump, at once, out of her seat: up a little, and on the way she flew", () => {
    const state = flying({ x: 20, z: 40, yaw: 1 }, 18);
    const { state: left, events } = leavePlane(state, PLANE_FIELD);
    expect(events[0]).toMatchObject({ type: "jump", x: 20, z: 40, yaw: 1 });
    const [jump] = events as Extract<DriveEvent, { type: "jump" }>[];
    expect(jump.y).toBeCloseTo(18 + PLANE.seat - PLAYER.centerHeight, 6);
    expect(jump.vy).toBeGreaterThan(4);
    expect(jump.vx).toBeCloseTo((Math.sin(1) * PLANE.cruise) / 2, 6);
    expect(jump.vz).toBeCloseTo((Math.cos(1) * PLANE.cruise) / 2, 6);
    expect(left.mode).toBe("parked");
    expect(left.alone).toBeDefined();
    // She waggles her wings to him, and is not to be got into again till she is home.
    expect(asPlane(left.kart).waggle).toBeGreaterThan(0);
    expect(events).toContainEqual({ type: "plane", event: { type: "waggle" } });
    expect(nearKart(left, { x: 20, z: 40 })).toBe(false);
  });

  it("waits till a loop is over: nobody falls out of her upside down", () => {
    const looping = on(flying({ x: 0, z: 100, yaw: 0 }, 20), 0.4, { ...NONE, hop: true }).state;
    expect(asPlane(looping.kart).loop).toBeGreaterThan(0);
    const asked = leavePlane(looping, PLANE_FIELD);
    expect(asked.events).toEqual([]);
    const { state, events } = on(asked.state, 3, GO, undefined, (now) => now.mode === "parked");
    expect(outs(events).map((e) => e.type)).toEqual(["jump"]);
    expect(state.time - asked.state.time).toBeLessThan(PLANE.loopTime);
    expect(asPlane(state.kart).loop).toBe(0);
  });

  it("is a jump from deep water too, where there is nothing to step out onto", () => {
    const { state, events } = leavePlane(flying({ x: 0, z: 124, yaw: 0 }), PLANE_FIELD);
    expect(outs(events).map((e) => e.type)).toEqual(["jump"]);
    expect(state.alone).toBeDefined();
  });
});

describe("while the child's hands are busy", () => {
  it("she flies on level in the air, and pulls up on the ground", () => {
    const up = on(flying({ x: -60, z: 90, yaw: Math.PI / 2 }, 20), 5);
    expect(up.state.mode).toBe("driving");
    expect(up.state.kart.airborne).toBe(true);
    expect(up.state.kart.y).toBeCloseTo(20, 0);
    const rolling = on(flying(PLANE_BAYS[0]), 1.2, GO).state;
    expect(rolling.kart.speed).toBeGreaterThan(5);
    const down = on(rolling, 1.2);
    expect(down.state.kart.speed).toBe(0);
    expect(down.state.mode).toBe("driving");
  });
});

/** Milo floating down from where he jumped, and then standing where he landed. */
function floating(from: At): (now: number) => At {
  const ground = Math.max(0, world.supportHeight(from.x, from.z));
  return (now) => ({ ...from, y: Math.max(ground, from.y - PLAYER.chuteFall * now) });
}

/** Everywhere over the island and the sea round it, low, higher and as high as she goes, pointing every way. */
const starts: { x: number; z: number; y: number; yaw: number }[] = [];
{
  const rng = createRng(4);
  for (let x = -150; x <= 150; x += 25) {
    for (let z = -150; z <= 150; z += 25) {
      if (Math.hypot(x, z) > 155) continue;
      for (const y of [4, 15, AIRFIELD_SKY.ceiling]) starts.push({ x, z, y, yaw: randRange(rng, -Math.PI, Math.PI) });
    }
  }
}

/** She as somebody left her there: first flown for a moment, so that she is where a child could have flown her. */
const leftAt = (start: { x: number; z: number; y: number; yaw: number }) => leavePlane(on(flying(start, start.y), 1.5, NONE).state, PLANE_FIELD).state;

describe("her flight home", () => {
  /** What is wrong with where she is, if anything: she touches something, or is inside it. */
  function touching(plane: Plane): string | null {
    const { x, y, z } = plane;
    if (!plane.airborne) return null;
    if (y < AIRFIELD_SKY.top(x, z) - 0.05) return `under the ground at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`;
    const thing = AIRFIELD_SKY.rounds.find((r) => y < r.top - 0.05 && Math.hypot(r.x - x, r.z - z) < r.radius + 0.9);
    if (thing) return `into what stands at ${thing.x.toFixed(0)}, ${thing.z.toFixed(0)}, ${y.toFixed(1)} high`;
    return null;
  }

  const flights = starts.map((start) => {
    const left = leftAt(start);
    const begun = left.time;
    const milo = floating({ x: left.kart.x, y: left.kart.y, z: left.kart.z });
    const faults: string[] = [];
    let rests = 0;
    let was = asPlane(left.kart);
    // How suddenly she begins to rise or sink, and slows, with nobody in her way.
    const harshest = { up: 0, slows: 0 };
    let rose = was.lift;
    const { x, z } = milo(1000);
    const alone = PLANE_BAYS.every((bay) => Math.hypot(bay.x - x, bay.z - z) > 30);
    const { state, events } = on(left, 60, null, (now) => milo(now - begun), (now) => {
      const plane = asPlane(now.kart);
      const rises = (plane.y - was.y) / DT;
      if (alone && now.alone?.down) {
        if (plane.airborne) harshest.up = Math.max(harshest.up, Math.abs(rises - rose) / DT);
        if (plane.speed > 2) harshest.slows = Math.max(harshest.slows, (was.speed - plane.speed) / DT);
      }
      rose = rises;
      const fault = touching(plane);
      if (fault) faults.push(fault);
      const moved = Math.hypot(plane.x - was.x, plane.z - was.z);
      if (moved > 24 * DT) faults.push(`a leap of ${moved.toFixed(2)}`);
      if (Math.abs(plane.y - was.y) > 14 * DT) faults.push(`a drop of ${(plane.y - was.y).toFixed(2)}`);
      if (Math.abs(angleDelta(was.yaw, plane.yaw)) > 2.7 * DT) faults.push(`whipped round by ${angleDelta(was.yaw, plane.yaw).toFixed(2)}`);
      was = plane;
      if (now.alone?.rests && rests === 0) rests = now.time - begun;
      return now.alone === undefined;
    });
    return { start, state, events, faults, rests, harshest, milo: milo(1000) };
  });

  it("brings her to one of her bays from anywhere, and touches nothing on the way", () => {
    expect(flights.length).toBeGreaterThan(330);
    for (const { start, state, faults, milo } of flights) {
      const from = `from ${start.x}, ${start.z}, ${start.y} high`;
      expect(faults.slice(0, 3), from).toEqual([]);
      const far = (at: { x: number; z: number }, bay: { x: number; z: number }) => Math.hypot(bay.x - at.x, bay.z - at.z);
      const bay = PLANE_BAYS.reduce((best, b) => (far(state.kart, b) < far(state.kart, best) ? b : best));
      // Just in its middle; or on its strip, a little before or behind Milo, if he stands there himself.
      expect(far(state.kart, bay), from).toBeLessThan(far(milo, bay) < 24 ? 22 : 0.05);
      expect(Math.abs(angleDelta(state.kart.yaw, bay.yaw)), from).toBeLessThan(0.02);
      expect(state.mode, from).toBe("parked");
      expect(state.alone, from).toBeUndefined();
      expect(state.kart, from).toMatchObject({ speed: 0, airborne: false, lift: 0 });
      expect(state.kart.y, from).toBeCloseTo(AIRFIELD_SKY.roads.support(state.kart.x, state.kart.z), 3);
    }
  });

  it("does not keep him waiting", () => {
    const ashore = flights.filter((f) => world.supportHeight(f.milo.x, f.milo.z) > world.config.deepWaterLimit);
    expect(ashore.length).toBeGreaterThan(150);
    // Jumped from no higher than the clouds, he can get in again soon after he has come down.
    const soon = ashore.filter((f) => f.start.y < 20).map((f) => f.rests).sort((a, b) => a - b);
    expect(soon[Math.floor(soon.length / 2)]).toBeLessThan(11);
    expect(soon[soon.length - 1]).toBeLessThan(17);
    // From as high as she goes he floats for twenty seconds, and she is there soon after him.
    for (const { rests, start } of flights) expect(rests, `from ${start.x}, ${start.z}, ${start.y} high`).toBeLessThan(ALONE.waits + 16);
  });

  it("ends in the bay nearest to where Milo came down", () => {
    const nearestTo = (at: { x: number; z: number }) => PLANE_BAYS.reduce((best, bay) => (Math.hypot(bay.x - at.x, bay.z - at.z) < Math.hypot(best.x - at.x, best.z - at.z) ? bay : best)).id;
    for (const { state, milo, start } of flights) expect(nearestTo(state.kart), `from ${start.x}, ${start.z}`).toBe(nearestTo(milo));
  });

  it("is smooth: no corner in her way up or down, and no sharper a stop than wheels can make", () => {
    for (const { start, harshest } of flights) {
      const from = `from ${start.x}, ${start.z}, ${start.y} high`;
      expect(harshest.up, from).toBeLessThan(25);
      expect(harshest.slows, from).toBeLessThan(9);
    }
  });

  it("is told of: she lands once, on the ground", () => {
    for (const { events } of flights) {
      const lands = events.flatMap((e) => (e.type === "plane" && e.event.type === "land" ? [e.event] : []));
      expect(lands).toHaveLength(1);
      expect(lands[0].water).toBe(false);
      expect(outs(events)).toEqual([]);
    }
  });

  it("looks like flying: she leans into her bends, points her nose down on the way down, and slows to a stop", () => {
    const { start } = flights.find((f) => f.start.y === 15)!;
    const left = leftAt(start);
    let lean = 0;
    let down = 0;
    let lastSpeed = Infinity;
    on(left, 60, null, floating({ ...start }), ({ kart, alone }) => {
      const plane = asPlane(kart);
      lean = Math.max(lean, Math.abs(plane.turning));
      down = Math.min(down, plane.lift);
      if (alone && !kart.airborne) {
        expect(kart.speed).toBeLessThanOrEqual(lastSpeed + 1e-6);
        lastSpeed = kart.speed;
      }
      return alone === undefined;
    });
    expect(lean).toBeGreaterThan(0.4);
    expect(down).toBeLessThan(-3);
    expect(lastSpeed).toBe(0);
  });

  it("goes the same at any picture rate", () => {
    const left = leftAt({ x: 70, z: -70, y: 12, yaw: 2 });
    const milo = floating({ x: 70, y: 12, z: -70 });
    const home = (fps: number) => on(left, 60, null, (now) => milo(now - left.time), (now) => now.alone === undefined, 1 / fps).state;
    // Two of the small steps she is moved on by make one picture at 30 a second: just the same flight.
    const both = [30, 60].map((fps) => on(left, 6, null, () => null, undefined, 1 / fps).state.kart);
    for (const key of ["x", "y", "z", "yaw", "speed"] as const) expect(both[0][key], key).toBeCloseTo(both[1][key], 6);
    const steady = home(60);
    for (const fps of [30, 90, 144]) {
      const other = home(fps);
      expect(Math.hypot(other.kart.x - steady.kart.x, other.kart.z - steady.kart.z), `${fps}`).toBeLessThan(0.05);
      expect(Math.abs(other.time - steady.time), `${fps}`).toBeLessThan(1.5);
    }
  });

  it("lets a long pause go by", () => {
    const left = leftAt({ x: 10, z: 60, y: 14, yaw: 0 });
    const step = tickPlane(left, left.time + 60, null, PLANE_FIELD, null);
    expect(Math.hypot(step.state.kart.x - left.kart.x, step.state.kart.z - left.kart.z)).toBeLessThan(2);
    expect(step.state.time).toBe(left.time + 60);
  });

  it("begins with lifting off, where he left her on the water", () => {
    let lifted = 0;
    for (let i = 0; i < 160; i++) {
      const angle = (i / 160) * Math.PI * 2;
      // Close to the shore, out at sea, and as far out as the wind lets her float.
      const out = [104, 118, 140, 161][i % 4];
      const [x, z] = [Math.sin(angle) * out, Math.cos(angle) * out];
      if (world.supportHeight(x, z) > world.config.deepWaterLimit) continue;
      const left = leavePlane(flying({ x, z, yaw: angle * 3 }), PLANE_FIELD).state;
      // Near the shore he wades out of her instead.
      if (!left.alone) continue;
      lifted++;
      let bumps = 0;
      const up = on(left, 12, null, () => ({ x, y: 3.9, z }), (now, events) => {
        bumps += events.filter((e) => e.type === "plane" && e.event.type === "bump").length;
        return now.kart.airborne;
      });
      expect(up.state.kart.airborne, `${x.toFixed(0)}, ${z.toFixed(0)}`).toBe(true);
      expect(up.state.time, `${x.toFixed(0)}, ${z.toFixed(0)}`).toBeLessThan(6);
      expect(bumps).toBe(0);
    }
    expect(lifted).toBeGreaterThan(120);
  });

  it("does not begin with running at what stands in the water: she turns to where there is room first", () => {
    let starts = 0;
    let least = Infinity;
    for (const thing of AIRFIELD_SKY.roads.obstacles) {
      for (let k = 0; k < 8; k++) {
        // On deep water a little way off it, pointing right at it.
        const away = (k / 8) * Math.PI * 2;
        const [x, z] = [thing.x + Math.sin(away) * (thing.reach + 12), thing.z + Math.cos(away) * (thing.reach + 12)];
        if (Math.hypot(x, z) < 80 || AIRFIELD_SKY.roads.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.reach + 3)) continue;
        const left = leavePlane(flying({ x, z, yaw: away + Math.PI }), PLANE_FIELD).state;
        if (!left.alone) continue;
        starts++;
        const up = on(left, 12, null, () => ({ x, y: 3.9, z }), ({ kart }) => {
          for (const o of AIRFIELD_SKY.roads.obstacles) least = Math.min(least, Math.hypot(o.x - kart.x, o.z - kart.z) - o.reach);
          return kart.airborne;
        });
        expect(up.state.kart.airborne, `${x.toFixed(0)}, ${z.toFixed(0)}`).toBe(true);
      }
    }
    expect(starts).toBeGreaterThan(30);
    expect(least).toBeGreaterThan(1.5);
  });
});

describe("her way down", () => {
  /** The airfield with something high on it that is not there. */
  function withHill(under: (x: number, z: number) => boolean, high: number): PlaneField {
    const { sky } = PLANE_FIELD;
    return { ...PLANE_FIELD, sky: { ...sky, top: (x, z) => Math.max(sky.top(x, z), under(x, z) ? high : -Infinity) } };
  }

  it("goes over nothing that is too high for it: with a hill before a bay she comes to it from the other side", () => {
    for (const bay of PLANE_BAYS) {
      for (const [way, other] of [bay.ways, [bay.ways[1], bay.ways[0]]]) {
        const [sin, cos] = [Math.sin(way.yaw), Math.cos(way.yaw)];
        const before = (x: number, z: number) => -(x - bay.x) * sin - (z - bay.z) * cos;
        const hill = (x: number, z: number) => before(x, z) > way.touch + 12 && before(x, z) < way.touch + 24 && Math.abs((x - bay.x) * cos - (z - bay.z) * sin) < 30;
        const top = world.groundHeight(bay.x, bay.z) + 8;
        // From far out on that side, coming straight in.
        const start = { x: bay.x - sin * 90, z: bay.z - cos * 90, yaw: way.yaw };
        const landed = (field: PlaneField) => {
          const left = leavePlane(flying(start, 17), field).state;
          let yaw = NaN;
          on(left, 60, null, () => ({ x: bay.x + cos * 8, y: 1.6, z: bay.z - sin * 8 }), ({ kart }, events) => {
            if (hill(kart.x, kart.z) && field !== PLANE_FIELD) expect(kart.y, bay.id).toBeGreaterThan(top);
            if (events.some((e) => e.type === "plane" && e.event.type === "land")) yaw = kart.yaw;
            return !Number.isNaN(yaw);
          }, DT, field);
          return yaw;
        };
        expect(Math.abs(angleDelta(landed(PLANE_FIELD), way.yaw)), bay.id).toBeLessThan(0.05);
        expect(Math.abs(angleDelta(landed(withHill(hill, top)), other.yaw)), bay.id).toBeLessThan(0.05);
      }
    }
  });

  it("is over after a minute whatever happens: if she finds none she is in her bay by then", () => {
    const nowhere = withHill(() => true, 30);
    const left = leavePlane(flying({ x: 40, z: 50, yaw: 0 }, 34), nowhere).state;
    const { state } = on(left, 70, null, () => walksAt(40, 50), (now) => now.alone === undefined, DT, nowhere);
    expect(state.time - left.time).toBeGreaterThan(50);
    expect(state.time - left.time).toBeLessThan(62);
    expect(state).toMatchObject({ mode: "parked", kart: { airborne: false, speed: 0 } });
    expect(PLANE_BAYS.some((bay) => bay.x === state.kart.x && bay.z === state.kart.z)).toBe(true);
  });
});

/** Milo standing somewhere. */
function walksAt(x: number, z: number): At {
  return { x, y: world.supportHeight(x, z), z };
}

describe("her flight home, with Milo about", () => {
  /** The nearest she came to him, from the middle of the one to the middle of the other. */
  function nearestTo(start: { x: number; z: number; y: number; yaw: number }, milo: (now: number, plane: Plane) => At) {
    const left = leftAt(start);
    let nearest = Infinity;
    let at = milo(0, asPlane(left.kart));
    const { state } = on(left, 60, null, () => at, (now) => {
      const plane = asPlane(now.kart);
      if (now.time - left.time > 2) nearest = Math.min(nearest, Math.hypot(plane.x - at.x, plane.y + 0.9 - at.y - 0.6, plane.z - at.z));
      at = milo(now.time - left.time, plane);
      return now.alone === undefined || now.alone.rests;
    });
    return { nearest, state };
  }
  const walks = walksAt;

  it("never comes down on him, wherever he stands in and before the bay", () => {
    const rng = createRng(21);
    for (const bay of PLANE_BAYS) {
      for (let i = 0; i < 40; i++) {
        const [away, angle] = [randRange(rng, 0, 24), randRange(rng, 0, 7)];
        const stands = walks(bay.x + Math.sin(angle) * away, bay.z + Math.cos(angle) * away);
        const { nearest, state } = nearestTo({ x: bay.x + 30, z: bay.z - 20, y: 14, yaw: i }, () => stands);
        expect(nearest, `at the ${bay.id}, ${away.toFixed(1)} off`).toBeGreaterThan(2);
        expect(state.kart.airborne).toBe(false);
        // Wherever she stops, she stands clear of everything there.
        expect(AIRFIELD_SKY.roads.obstacles.every((o) => Math.hypot(o.x - state.kart.x, o.z - state.kart.z) > o.reach - 0.8)).toBe(true);
      }
    }
  });

  it("nor when he runs about in her way, or straight towards her", () => {
    const rng = createRng(8);
    for (let i = 0; i < 60; i++) {
      const bay = PLANE_BAYS[i % PLANE_BAYS.length];
      let at: At = walks(bay.x + randRange(rng, -9, 9), bay.z + randRange(rng, -9, 9));
      let yaw = randRange(rng, 0, 7);
      let until = 0;
      const runs = (now: number, plane: Plane): At => {
        if (i % 2 === 0) yaw = Math.atan2(plane.x - at.x, plane.z - at.z);
        else if (now > until) [yaw, until] = [randRange(rng, 0, 7), now + randRange(rng, 0.4, 1.5)];
        const [x, z] = [at.x + Math.sin(yaw) * PLAYER.runSpeed * DT, at.z + Math.cos(yaw) * PLAYER.runSpeed * DT];
        // He stays about the bay, and stops short of a plane that stands still.
        const stops = Math.hypot(x - plane.x, z - plane.z) < 2.2 && plane.speed < 1;
        if (Math.hypot(x - bay.x, z - bay.z) < 14 && !stops) at = walks(x, z);
        return at;
      };
      const { nearest } = nearestTo({ x: bay.x + 40, z: bay.z + 10, y: 16, yaw: i }, runs);
      expect(nearest, `run ${i} at the ${bay.id}`).toBeGreaterThan(1.7);
    }
  });

  it("nor when he runs straight across before her as she rolls, however late: she sees him coming from the side", () => {
    let least = Infinity;
    for (const bay of PLANE_BAYS) {
      for (const way of bay.ways) {
        const [sin, cos] = [Math.sin(way.yaw), Math.cos(way.yaw)];
        // He waits a few steps beside her strip, so far along it, and sets off when she is so near.
        for (let spot = 6 - way.touch; spot <= -2; spot += 3) {
          for (let gap = 4; gap <= 14; gap += 2) {
            for (const aside of [-7, -5, 5, 7]) {
              let across: number = aside;
              const at = () => walks(bay.x + sin * spot - cos * across, bay.z + cos * spot + sin * across);
              const left = leavePlane(flying({ x: bay.x - sin * 90, z: bay.z - cos * 90, yaw: way.yaw }, 17), PLANE_FIELD).state;
              on(left, 40, null, at, ({ kart, alone }) => {
                const milo = at();
                const ahead = (milo.x - kart.x) * sin + (milo.z - kart.z) * cos;
                if (!kart.airborne && (across !== aside || ahead < gap)) across -= Math.sign(aside) * PLAYER.runSpeed * DT;
                // Past his way already it is he who would run into her.
                if (kart.speed > 0.5 && ahead > 0) least = Math.min(least, Math.hypot(milo.x - kart.x, milo.z - kart.z));
                return alone === undefined || alone.rests;
              });
            }
          }
        }
      }
    }
    expect(least).toBeGreaterThan(1.2);
  });

  it("can be got into again as soon as she stands", () => {
    const left = leftAt({ x: 20, z: 0, y: 10, yaw: 1 });
    let offered: DriveState | null = null;
    on(left, 60, null, () => walks(3, 26), (now) => {
      if (!nearKart(now, now.kart)) return;
      offered = now;
      return true;
    });
    expect(offered).not.toBeNull();
    const state = offered! as DriveState;
    expect(state.kart).toMatchObject({ speed: 0, airborne: false });
    const { state: boarded } = hopIn(state, state.time);
    expect(boarded.mode).toBe("driving");
    expect(boarded.alone).toBeUndefined();
    // And she goes where the child steers her, from then on.
    expect(on(boarded, 2, GO).state.kart.speed).toBeGreaterThan(4);
  });
});

describe("left standing when Milo goes off some other way", () => {
  it("stays where she stands on the ground", () => {
    const rolled = on(on(flying(PLANE_BAYS[0]), 1.5, GO).state, 3).state;
    const left = leftPlane(rolled, 99, PLANE_FIELD);
    expect(left).toMatchObject({ mode: "parked", time: 99 });
    expect([left.kart.x, left.kart.z]).toEqual([rolled.kart.x, rolled.kart.z]);
  });

  it("is in a bay at once when she was in the air, on her way home, or out on deep water", () => {
    const aloft = flying({ x: 50, z: 30, yaw: 0 }, 20);
    for (const state of [aloft, leftAt({ x: 50, z: 30, y: 20, yaw: 0 }), flying({ x: 0, z: 124, yaw: 0 })]) {
      const left = leftPlane(state, 99, PLANE_FIELD);
      expect(left.alone).toBeUndefined();
      expect(left.mode).toBe("parked");
      expect(PLANE_BAYS.some((bay) => bay.x === left.kart.x && bay.z === left.kart.z)).toBe(true);
      expect(left.kart).toMatchObject({ airborne: false, speed: 0 });
    }
    expect(leftPlane(aloft, 99, PLANE_FIELD).kart).toMatchObject({ x: 62, z: 47 });
  });
});

describe("her bays, to come down to", () => {
  it("can each be come to in two ways, one the other way about, along a strip that is free and level", () => {
    for (const bay of PLANE_BAYS) {
      expect(bay.ways).toHaveLength(2);
      expect(Math.abs(angleDelta(bay.ways[0].yaw, bay.ways[1].yaw)), bay.id).toBeGreaterThan(2);
      const floor = AIRFIELD_SKY.roads.support(bay.x, bay.z);
      for (const way of bay.ways) {
        expect(way.touch).toBeGreaterThanOrEqual(8);
        // From where she touches down to a little past the middle, for when she hops over somebody.
        for (let s = -way.touch; s <= ALONE.beyond; s += 0.5) {
          const [x, z] = [bay.x + Math.sin(way.yaw) * s, bay.z + Math.cos(way.yaw) * s];
          const where = `${bay.id}, ${s} from its middle`;
          expect(Math.abs(AIRFIELD_SKY.roads.support(x, z) - floor), where).toBeLessThan(0.4);
          // Her wings are allowed for in how far things reach.
          expect(AIRFIELD_SKY.roads.obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.reach), where).toBe(true);
        }
      }
    }
  });
});

import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { CIRCUIT_TRACK, LAP_LENGTH, roadSpot } from "@/game/world/canyon/circuit";
import { CIRCUIT } from "@/game/world/canyon/sites";
import { bendAt } from "@/game/world/track";
import { CANYON_ROADS, CIRCUIT_ROAD, circuitPlace, withRounds } from "./canyonDriving";
import { KART, parkedKart, stepKart, turnRate, type Kart, type KartEvent, type KartInput, type KartWorld } from "./kart";
import { cornerSpeed, driverInput, nearEnough, newDriver, type Driver, type DriverPlan, type Seen } from "./kartDriver";

const FPS = 60;

/** A place just behind the start line, right of the middle of the road, that the driving starts from. */
const BEHIND_LINE = roadSpot(-9, 2.2);

interface Lap {
  /** Seconds from the start to each time the line is crossed. */
  laps: number[];
  events: KartEvent[];
  /** Every sixtieth of a second: where the kart was, and its place on the circuit. */
  path: { kart: Kart; along: number; distance: number; side: number }[];
}

interface Outing {
  /** What is done to the driver's pedals and wheel before the kart gets them. */
  tweak?: (input: KartInput, kart: Kart) => KartInput;
  world?: KartWorld;
  from?: { x: number; z: number; yaw: number };
  /** The longest it is given, in seconds. */
  limit?: number;
  /** What the driver can see on the road. */
  seen?: readonly Seen[];
  /** How many times a second the driver and the kart are moved on: sixty, unless the phone is a slow one. */
  fps?: number;
}

/** Lets a driver drive a kart round the canyon's circuit from just behind the start line, right of the middle of the road, for so many laps. */
function race(plan: DriverPlan, laps: number, outing: Outing = {}): Lap {
  const { tweak = (input) => input, world = CANYON_ROADS, from = BEHIND_LINE, limit = 200, seen = [], fps = FPS } = outing;
  let kart = parkedKart(from, world);
  let driver: Driver = newDriver(circuitPlace(kart.x, kart.z).along);
  const out: Lap = { laps: [], events: [], path: [] };
  let travelled = 0;
  let before = driver.along;
  for (let frame = 0; frame < limit * fps && out.laps.length < laps; frame++) {
    const drive = driverInput(kart, driver, 1 / fps, CIRCUIT_ROAD, plan, seen);
    driver = drive.driver;
    const step = stepKart(kart, tweak(drive.input, kart), 1 / fps, world);
    kart = step.kart;
    out.events.push(...step.events);
    const place = circuitPlace(kart.x, kart.z, driver.along);
    let gained = place.along - before;
    if (gained > LAP_LENGTH / 2) gained -= LAP_LENGTH;
    if (gained < -LAP_LENGTH / 2) gained += LAP_LENGTH;
    travelled += gained;
    before = place.along;
    out.path.push({ kart, ...place });
    // The grid is a few metres short of the line, so the first lap is that much longer than the others.
    if (travelled >= LAP_LENGTH * (out.laps.length + 1) - 0.001) out.laps.push((frame + 1) / fps);
  }
  return out;
}

const BEST: DriverPlan = { lane: 0, pace: 1 };

describe("how fast a kart can take a bend", () => {
  it("is flat out round a wide bend, and slower the tighter the bend", () => {
    expect(cornerSpeed(60)).toBe(KART.top);
    expect(cornerSpeed(30)).toBe(KART.top);
    const hairpin = cornerSpeed(11);
    expect(hairpin).toBeLessThan(KART.top - 0.5);
    expect(hairpin).toBeGreaterThan(12);
    expect(cornerSpeed(6)).toBeLessThan(hairpin - 2);
    expect(cornerSpeed(3)).toBeLessThan(cornerSpeed(6));
  });

  it("is a speed at which the kart really turns that tightly", () => {
    for (const radius of [4, 6, 8, 11, 12.5]) {
      const speed = cornerSpeed(radius);
      expect(speed / turnRate(speed), `radius ${radius}`).toBeLessThanOrEqual(radius + 0.01);
      // And not needlessly slow: a little faster, and it would run wide.
      expect((speed + 0.5) / turnRate(speed + 0.5), `radius ${radius}`).toBeGreaterThan(radius);
    }
  });

  it("is never slower than a walk, however tight the bend", () => {
    expect(cornerSpeed(0.5)).toBeGreaterThan(2);
    expect(cornerSpeed(0)).toBeGreaterThan(2);
  });
});

describe("a driver at full pace on the canyon's circuit", () => {
  const pedals: KartInput[] = [];
  const { laps, events, path } = race(BEST, 2, {
    tweak: (input) => {
      pedals.push(input);
      return input;
    },
  });

  it("gets round, lap after lap", () => {
    expect(laps).toHaveLength(2);
  });

  it("stays on the road all the way, and touches nothing", () => {
    for (const at of path) expect(at.distance, `${at.along.toFixed(0)} m round`).toBeLessThan(CIRCUIT.halfWidth - KART.radius * 0.5);
    expect(events).toEqual([]);
  });

  it("laps in a little over half a minute: a flying lap is not far off top speed all the way", () => {
    const flying = laps[1] - laps[0];
    // Flat out along the middle of the road, with no bends to slow for. Cutting the bends a little makes the lap a little shorter than that.
    const ideal = LAP_LENGTH / KART.top;
    expect(flying).toBeGreaterThan(ideal * 0.96);
    expect(flying).toBeLessThan(ideal * 1.06);
    // A lap from a standing start is only a little slower.
    expect(laps[0]).toBeLessThan(flying + 4);
  });

  it("is flat out down the straights and slows for the hairpin, the tightest bend of the lap", () => {
    const top = Math.max(...path.map((at) => at.kart.speed));
    expect(top).toBeCloseTo(KART.top, 3);
    // The tightest bend of the lap, and how fast the driver is going in the middle of it.
    let tightest = 0;
    let where = 0;
    for (let along = 0; along < LAP_LENGTH; along += 1) {
      const bend = Math.abs(bendAt(CIRCUIT_TRACK, along, 3));
      if (bend > tightest) {
        tightest = bend;
        where = along;
      }
    }
    expect(1 / tightest).toBeLessThan(11.5);
    const there = path.filter((at) => Math.abs(at.along - where) < 4).map((at) => at.kart.speed);
    expect(there.length).toBeGreaterThan(0);
    expect(Math.max(...there)).toBeLessThan(KART.top - 0.5);
    expect(Math.min(...there)).toBeGreaterThan(10);
  });

  it("keeps a little of the wheel in hand, even round the hairpin", () => {
    for (const at of path) expect(Math.abs(at.kart.steer), `${at.along.toFixed(0)} m round`).toBeLessThan(0.95);
  });

  it("slows for a bend in good time: it never has to stamp on the brake", () => {
    expect(Math.max(...pedals.map((input) => input.brake))).toBeLessThan(0.85);
    expect(Math.max(...pedals.map((input) => input.brake))).toBeGreaterThan(0);
  });

  it("drives smoothly: it does not saw at the wheel down a straight", () => {
    // The start straight, well clear of the bends at either end.
    const straight = path.filter((at) => at.along > 8 && at.along < 30 && at.kart.speed > 10);
    expect(straight.length).toBeGreaterThan(30);
    for (const at of straight) expect(Math.abs(at.kart.steer)).toBeLessThan(0.25);
  });
});

describe("a driver on a slow phone", () => {
  it("drives just as well when it is moved on thirty times a second, or only twenty", () => {
    const smooth = race(BEST, 2);
    for (const fps of [30, 20]) {
      const { laps, events, path } = race(BEST, 2, { fps });
      expect(laps, `${fps} a second`).toHaveLength(2);
      expect(events, `${fps} a second`).toEqual([]);
      for (const at of path) expect(at.distance, `${fps} a second, ${at.along.toFixed(0)} m round`).toBeLessThan(CIRCUIT.halfWidth - KART.radius);
      // And laps in the same time, to within half a second.
      expect(Math.abs(laps[1] - laps[0] - (smooth.laps[1] - smooth.laps[0])), `${fps} a second`).toBeLessThan(0.5);
    }
  });

  it("gets round something it has bumped into, and past another kart, at twenty a second", () => {
    const barrel = { ...roadSpot(40, 0), reach: 1.2 };
    const { path } = race(BEST, 1, { world: withRounds(CANYON_ROADS, [barrel]), from: roadSpot(36.5, 0), limit: 30, fps: 20 });
    const past = path.findIndex((at) => at.along > 46 && at.along < 100);
    expect(past).toBeGreaterThan(0);
    expect(past / 20).toBeLessThan(8);
  });
});

describe("drivers of different pace", () => {
  const paces = [1, 0.93, 0.86, 0.78];
  const times = paces.map((pace) => {
    const { laps } = race({ lane: 0, pace }, 2);
    return laps[1] - laps[0];
  });

  it("lap slower the less of the kart's pace they use, and each about as much slower as that", () => {
    for (let i = 1; i < times.length; i++) {
      expect(times[i], `pace ${paces[i]}`).toBeGreaterThan(times[i - 1] + 1);
      const share = times[0] / times[i];
      expect(share, `pace ${paces[i]}`).toBeGreaterThan(paces[i] - 0.04);
      expect(share, `pace ${paces[i]}`).toBeLessThan(paces[i] + 0.04);
    }
  });

  it("never go faster than their share of the kart's top speed", () => {
    const { path } = race({ lane: 0, pace: 0.8 }, 1);
    for (const at of path) expect(at.kart.speed).toBeLessThanOrEqual(KART.top * 0.8 + 0.2);
  });
});

describe("a driver's lane", () => {
  it("is kept down the straights: to the right of the middle of the road, or to the left", () => {
    for (const lane of [-3, -1.5, 1.5, 3]) {
      const { path, events } = race({ lane, pace: 0.9 }, 1);
      const straight = path.filter((at) => at.along > 12 && at.along < 30);
      expect(straight.length, `lane ${lane}`).toBeGreaterThan(20);
      // How far across the road it is: more than nothing on the right.
      for (const at of straight) expect(at.side, `lane ${lane} at ${at.along.toFixed(0)}`).toBeCloseTo(lane, 0);
      expect(events, `lane ${lane}`).toEqual([]);
      // Even out in a lane it never leaves the road.
      for (const at of path) expect(at.distance, `lane ${lane} at ${at.along.toFixed(0)}`).toBeLessThan(CIRCUIT.halfWidth + 0.2);
    }
  });

  it("is kept round the bends as well, on the inside of them and on the outside", () => {
    for (const lane of [-3, 3]) {
      const { laps, path } = race({ lane, pace: 1 }, 2);
      const flying = path.slice(Math.round(laps[0] * FPS));
      expect(flying.length, `lane ${lane}`).toBeGreaterThan(20 * FPS);
      for (const at of flying) expect(Math.abs(at.side - lane), `lane ${lane} at ${at.along.toFixed(0)}`).toBeLessThan(0.6);
      // It has slowed enough for each bend, tighter as it is on the inside, to have a little of the wheel in hand.
      for (const at of flying) expect(Math.abs(at.kart.steer), `lane ${lane} at ${at.along.toFixed(0)}`).toBeLessThan(0.97);
    }
  });

  it("is never off the road, however far out it is asked for", () => {
    for (const lane of [-40, 40]) {
      const { path, events } = race({ lane, pace: 0.9 }, 1);
      expect(events, `lane ${lane}`).toEqual([]);
      for (const at of path) expect(at.distance, `lane ${lane} at ${at.along.toFixed(0)}`).toBeLessThan(CIRCUIT.halfWidth + 0.2);
      // It keeps as far over to that side as the road lets it.
      const straight = path.filter((at) => at.along > 14 && at.along < 30);
      for (const at of straight) expect(at.side * Math.sign(lane), `lane ${lane}`).toBeGreaterThan(CIRCUIT.halfWidth - KART.radius - 1.2);
    }
  });
});

describe("a driver in trouble", () => {
  it("finds its way back to the road from out on the sand, pointing the wrong way", () => {
    // Twelve metres off the outside of the start straight, facing away from it.
    const lost = { ...roadSpot(20, 12), yaw: 0 };
    const { path } = race(BEST, 1, { from: lost, limit: 60 });
    const back = path.findIndex((at) => at.distance < CIRCUIT.halfWidth - 1 && at.kart.speed > 8);
    expect(back).toBeGreaterThan(0);
    expect(back / FPS).toBeLessThan(12);
    // And from then on it is racing again, the right way round.
    const later = path[Math.min(path.length - 1, back + 5 * FPS)];
    expect(later.distance).toBeLessThan(CIRCUIT.halfWidth);
    expect(later.along).toBeGreaterThan(path[back].along + 40);
  });

  it("turns round where it is when it faces the wrong way, slowly and without leaving the road", () => {
    // On the start straight, in the middle of the first bend, and in the middle of the hairpin: and how far
    // on it should be eight seconds later. The bends are slower to get going again in than the straight.
    for (const [along, far] of [
      [20, 94],
      [55, 84],
      [343, 80],
    ]) {
      const spot = roadSpot(along, 0);
      const { path, events } = race(BEST, 1, { from: { ...spot, yaw: spot.yaw + Math.PI }, limit: 8 });
      expect(events, `at ${along}`).toEqual([]);
      // Which way it points, measured from the way the road runs where it is: a half turn to begin with.
      const askew = (at: { kart: Kart; along: number }) => {
        const road = roadSpot(at.along, 0).yaw;
        return Math.abs(Math.atan2(Math.sin(at.kart.yaw - road), Math.cos(at.kart.yaw - road)));
      };
      expect(askew(path[0]), `at ${along}`).toBeGreaterThan(Math.PI * 0.9);
      const round = path.findIndex((at) => askew(at) < Math.PI / 6);
      expect(round, `at ${along}`).toBeGreaterThan(0);
      expect(round / FPS, `at ${along}`).toBeLessThan(4);
      for (const at of path.slice(0, round)) expect(at.kart.speed, `at ${along}`).toBeLessThan(KART.top / 2);
      // All the while, and after, its middle is never more than a wheel off the road.
      for (const at of path) expect(at.distance, `at ${along}`).toBeLessThan(CIRCUIT.halfWidth + 0.5);
      // Then it is off up the road.
      const last = path[path.length - 1];
      const gone = (((last.along - along) % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
      expect(gone, `at ${along}`).toBeGreaterThan(far);
      expect(gone, `at ${along}`).toBeLessThan(LAP_LENGTH / 2);
    }
  });

  it("knows that it is stuck when it is pressed against something and hardly moving, not when it brushes by", () => {
    // What a driver makes of a second pressed against something, at a speed.
    const after = (speed: number) => {
      const kart: Kart = { ...parkedKart(roadSpot(20, 0), CANYON_ROADS), speed, touching: true };
      let driver = newDriver(20);
      for (let frame = 0; frame < FPS / 2; frame++) driver = driverInput(kart, driver, 1 / FPS, CIRCUIT_ROAD, BEST).driver;
      return driver;
    };
    expect(after(KART.crawl).backing).toBeGreaterThan(0);
    expect(after(0).backing).toBeGreaterThan(0);
    expect(after(8).backing).toBe(0);
    expect(after(8).dodge).toBe(0);
    // And never without touching anything.
    let driver = newDriver(20);
    const still = parkedKart(roadSpot(20, 0), CANYON_ROADS);
    for (let frame = 0; frame < FPS; frame++) driver = driverInput(still, driver, 1 / FPS, CIRCUIT_ROAD, { lane: 0, pace: 0 }).driver;
    expect(driver.backing).toBe(0);
  });

  it("comes to a full stop when it is to stand still, and not only nearly, however many frames a second there are", () => {
    for (const fps of [30, 60, 90, 120, 144, 240]) {
      let kart: Kart = { ...parkedKart(roadSpot(20, 0), CANYON_ROADS), speed: 9 };
      let driver = newDriver(20);
      let hardest = 0;
      for (let frame = 0; frame < 3 * fps; frame++) {
        const drive = driverInput(kart, driver, 1 / fps, CIRCUIT_ROAD, { lane: 0, pace: 0 });
        driver = drive.driver;
        hardest = Math.max(hardest, drive.input.brake);
        kart = stepKart(kart, drive.input, 1 / fps, CANYON_ROADS).kart;
      }
      expect(kart.speed, `${fps}`).toBe(0);
      // It braked on the way, and rolled only the last of it.
      expect(hardest, `${fps}`).toBeGreaterThan(0.5);
    }
  });

  it("eases onto the speed it means to go with a light brake, and only to stand still rolls the last of it", () => {
    const over = (pace: number) => {
      const kart: Kart = { ...parkedKart(roadSpot(20, 0), CANYON_ROADS), speed: KART.top * pace + 0.25 };
      return driverInput(kart, newDriver(20), 1 / FPS, CIRCUIT_ROAD, { lane: 0, pace }).input;
    };
    const easing = over(0.4);
    expect(easing.throttle).toBe(0);
    expect(easing.brake).toBeGreaterThan(0);
    expect(easing.brake * KART.brake).toBeLessThan(KART.coast);
    expect(over(0)).toMatchObject({ throttle: 0, brake: 0 });
  });

  it("backs away from something it has driven nose-first into without seeing it, and goes round it", () => {
    // A barrel left in the middle of the start straight, that the driver knows nothing of.
    const barrel = { ...roadSpot(40, 0), reach: 1.2 };
    const blocked = withRounds(CANYON_ROADS, [barrel]);
    // Put down right in front of it.
    const { laps, path } = race(BEST, 1, { world: blocked, from: roadSpot(36.5, 0), limit: 90 });
    expect(laps).toHaveLength(1);
    // It ran into it, backed away, and was past it a few seconds later.
    const hit = path.findIndex((at) => at.kart.touching);
    expect(hit).toBeGreaterThan(0);
    const backing = path.findIndex((at) => at.kart.speed < -1);
    expect(backing).toBeGreaterThan(hit);
    const past = path.findIndex((at) => at.along > 46 && at.along < 100);
    expect(past).toBeGreaterThan(backing);
    expect(past / FPS).toBeLessThan(8);
    for (const at of path) expect(Math.hypot(at.kart.x - barrel.x, at.kart.z - barrel.z)).toBeGreaterThan(barrel.reach + KART.radius - 1e-6);
  });

  it("does not go on backing away once it is free: it backs up only a little way", () => {
    const barrel = { ...roadSpot(40, 0), reach: 1.2 };
    const { path } = race(BEST, 1, { world: withRounds(CANYON_ROADS, [barrel]), from: roadSpot(36.5, 0), limit: 20 });
    const furthestBack = Math.min(...path.slice(0, 6 * FPS).map((at) => at.along));
    expect(furthestBack).toBeGreaterThan(36.5 - 4);
  });

  it("stops backing away as soon as it meets something behind it", () => {
    // One barrel in front of it and another close behind.
    const front = { ...roadSpot(40, 0), reach: 1.2 };
    const back = { ...roadSpot(33.9, 0), reach: 1.5 };
    const { laps, path } = race(BEST, 1, { world: withRounds(CANYON_ROADS, [front, back]), from: roadSpot(36.5, 0), limit: 90 });
    expect(laps).toHaveLength(1);
    // It backs into the one behind, and is on its way forward again at once.
    const met = path.findIndex((at) => at.kart.touching && at.kart.speed < 0);
    expect(met).toBeGreaterThan(0);
    const forward = path.findIndex((at, frame) => frame > met && at.kart.speed > 0.5);
    expect(forward).toBeGreaterThan(met);
    expect((forward - met) / FPS).toBeLessThan(0.4);
  });

  it("steers round something it can see coming, without touching it or slowing much", () => {
    const barrel = { ...roadSpot(60, 0.4), reach: 1 };
    const { laps, events, path } = race(BEST, 1, { world: withRounds(CANYON_ROADS, [barrel]), seen: [barrel] });
    expect(laps).toHaveLength(1);
    expect(events).toEqual([]);
    const passing = path.filter((at) => at.along > 30 && at.along < 80);
    expect(Math.min(...passing.map((at) => at.kart.speed))).toBeGreaterThan(13);
    // It goes round on the side with more room, and no further out than it needs to.
    const beside = passing.filter((at) => Math.abs(at.along - 60) < 1);
    expect(beside.length).toBeGreaterThan(0);
    for (const at of beside) {
      expect(at.side).toBeLessThan(0.4 - (barrel.reach + KART.radius));
      expect(at.side).toBeGreaterThan(-CIRCUIT.halfWidth + KART.radius);
    }
    // Then it comes back to its own lane.
    const after = path.filter((at) => at.along > 110 && at.along < 115);
    expect(after.length).toBeGreaterThan(0);
  });

  it("goes round something it sees right in front of it at the start, slowly", () => {
    const barrel = { ...roadSpot(40, 0), reach: 1.2 };
    const { laps, events, path } = race(BEST, 1, { world: withRounds(CANYON_ROADS, [barrel]), from: roadSpot(34, 0), seen: [barrel], limit: 90 });
    expect(laps).toHaveLength(1);
    // It squeezes by without so much as a brush.
    expect(events).toEqual([]);
    for (const at of path) expect(at.kart.touching).toBe(false);
    const past = path.findIndex((at) => at.along > 46 && at.along < 100);
    expect(past / FPS).toBeLessThan(6);
  });

  it("goes round something it is pressed right up behind: on the side there is room, or the nearer side", () => {
    // Close to either edge of the road, where there is room on one side only. And in the middle
    // of the road, a little to one side of what is in front of it or a little to the other.
    for (const [lane, across, side] of [
      [-3, -3, 1],
      [3, 3, -1],
      [0, 0.6, -1],
      [0, -0.6, 1],
    ]) {
      const barrel = { ...roadSpot(40, across), reach: 1.2 };
      const from = roadSpot(40 - barrel.reach - KART.radius - 0.02, lane);
      const { events, path } = race({ lane, pace: 1 }, 1, { world: withRounds(CANYON_ROADS, [barrel]), from, seen: [barrel], limit: 30 });
      const told = `in lane ${lane} behind something at ${across}`;
      const past = path.findIndex((at) => at.along > 46 && at.along < 100);
      expect(past, told).toBeGreaterThan(0);
      expect(past / FPS, told).toBeLessThan(7);
      // Nothing worse than a nudge on the way, and it never leaves the road altogether.
      for (const event of events) {
        expect(event.type, told).toBe("bump");
        if (event.type === "bump") expect(event.speed, told).toBeLessThan(3);
      }
      for (const at of path.slice(0, past)) expect(at.distance, told).toBeLessThan(CIRCUIT.halfWidth + KART.radius);
      // Which side of it the kart goes by: 1 is on its right.
      const beside = path.slice(0, past).filter((at) => Math.abs(at.along - 40) < 0.5);
      expect(beside.length, told).toBeGreaterThan(0);
      for (const at of beside) expect(Math.sign(at.side - across), told).toBe(side);
    }
  });

  it("goes round something it has bumped into on the side with more road, and is back in its lane soon after", () => {
    for (const lane of [-3, 0, 3]) {
      const barrel = { ...roadSpot(40, lane), reach: 1.2 };
      const { events, path } = race({ lane, pace: 1 }, 1, { world: withRounds(CANYON_ROADS, [barrel]), from: roadSpot(36.5, lane), limit: 30 });
      // One bump, and no more.
      expect(events.filter((event) => event.type === "bump"), `lane ${lane}`).toHaveLength(1);
      const past = path.findIndex((at) => at.along > 46 && at.along < 100);
      expect(past, `lane ${lane}`).toBeGreaterThan(0);
      expect(past / FPS, `lane ${lane}`).toBeLessThan(6);
      // It goes by on the side nearer the middle of the road, and never leaves the road altogether.
      const beside = path.filter((at) => Math.abs(at.along - 40) < 1);
      expect(beside.length, `lane ${lane}`).toBeGreaterThan(0);
      for (const at of beside) expect(Math.abs(at.side), `lane ${lane}`).toBeLessThan(Math.max(Math.abs(lane), 4.2));
      for (const at of path.slice(0, past)) expect(at.distance, `lane ${lane}`).toBeLessThan(CIRCUIT.halfWidth + KART.radius);
      // A little further on it has forgotten all about it.
      const later = path.filter((at) => at.along > 80 && at.along < 100);
      expect(later.length, `lane ${lane}`).toBeGreaterThan(10);
      for (const at of later) expect(Math.abs(at.side - lane), `lane ${lane} at ${at.along.toFixed(0)}`).toBeLessThan(0.5);
    }
  });

  it("goes round what it cannot see in just the same way when there is something else in sight", () => {
    const barrel = { ...roadSpot(40, 0), reach: 1.2 };
    // Further up the road, and well over to one side.
    const other = { ...roadSpot(58, -3.4), reach: 1 };
    const { events, path } = race(BEST, 1, { world: withRounds(CANYON_ROADS, [barrel, other]), from: roadSpot(36.5, 0), seen: [other], limit: 30 });
    expect(events.filter((event) => event.type === "bump")).toHaveLength(1);
    const past = path.findIndex((at) => at.along > 46 && at.along < 100);
    expect(past).toBeGreaterThan(0);
    expect(past / FPS).toBeLessThan(6);
  });

  it("pulls up behind something standing right across the road, in good time and without stamping on the brake", () => {
    // Three barrels side by side at the end of the start straight, with no room to get by.
    const wall = [-3.2, 0, 3.2].map((side) => ({ ...roadSpot(36, side), reach: 1.2 }));
    const pedals: KartInput[] = [];
    const { events, path } = race(BEST, 1, {
      world: withRounds(CANYON_ROADS, wall),
      seen: wall,
      limit: 12,
      tweak: (input) => {
        pedals.push(input);
        return input;
      },
    });
    expect(events).toEqual([]);
    expect(Math.max(...path.map((at) => at.kart.speed))).toBeGreaterThan(KART.top - 1);
    // There it waits, a metre short of them.
    const last = path[path.length - 1];
    expect(Math.abs(last.kart.speed)).toBeLessThan(0.1);
    const short = 36 - last.along - (1.2 + KART.radius);
    expect(short).toBeGreaterThan(0.5);
    expect(short).toBeLessThan(1.5);
    expect(Math.max(...pedals.map((input) => input.brake))).toBeLessThan(0.8);
  });
});

/** Two or more karts on the circuit together, each with a driver that sees the others ahead of it. */
function together(entries: { plan: DriverPlan; from: { x: number; z: number; yaw: number } }[], seconds: number) {
  const karts = entries.map((entry) => parkedKart(entry.from, CANYON_ROADS));
  const drivers = karts.map((kart) => newDriver(circuitPlace(kart.x, kart.z).along));
  const travelled = entries.map(() => 0);
  const events: KartEvent[][] = entries.map(() => []);
  let closest = Infinity;
  for (let frame = 0; frame < seconds * FPS; frame++) {
    const before = karts.map((kart) => kart);
    for (let i = 0; i < karts.length; i++) {
      const others = before.filter((_, j) => j !== i);
      const seen: Seen[] = others.map((other) => ({ x: other.x, z: other.z, reach: KART.radius, pace: other.speed }));
      const drive = driverInput(before[i], drivers[i], 1 / FPS, CIRCUIT_ROAD, entries[i].plan, seen);
      const was = drivers[i].along;
      drivers[i] = drive.driver;
      const world = withRounds(CANYON_ROADS, others.map((other) => ({ x: other.x, z: other.z, reach: KART.radius })));
      const step = stepKart(before[i], drive.input, 1 / FPS, world);
      karts[i] = step.kart;
      events[i].push(...step.events);
      let gained = drive.driver.along - was;
      if (gained > LAP_LENGTH / 2) gained -= LAP_LENGTH;
      if (gained < -LAP_LENGTH / 2) gained += LAP_LENGTH;
      travelled[i] += gained;
    }
    for (let i = 0; i < karts.length; i++) {
      for (let j = i + 1; j < karts.length; j++) closest = Math.min(closest, Math.hypot(karts[i].x - karts[j].x, karts[i].z - karts[j].z));
    }
  }
  return { karts, drivers, travelled, events, closest };
}

describe("a driver among other karts", () => {
  it("takes another kart's place on the road from what it is told, when it is told it, rather than working it out", () => {
    // A kart standing in the lane a little way up the straight, and a driver coming up behind it.
    const kart: Kart = { ...parkedKart(roadSpot(10, 2), CANYON_ROADS), speed: 12 };
    const driver = newDriver(10);
    const stood = roadSpot(25, 2);
    const plan: DriverPlan = { lane: 2, pace: 1 };
    const sees = (seen: readonly Seen[]) => driverInput(kart, driver, 1 / FPS, CIRCUIT_ROAD, plan, seen).input;
    const plain: Seen = { x: stood.x, z: stood.z, reach: KART.radius, pace: 0 };
    const unseen = sees([]);
    const found = sees([plain]);
    // It sees it, and steers to go round it.
    expect(found.steer).not.toBeCloseTo(unseen.steer, 3);
    // Told just where it is, it does just as it does when it works that out for itself.
    const told = sees([{ ...plain, along: 25, side: 2 }]);
    for (const key of ["steer", "throttle", "brake"] as const) expect(told[key], key).toBeCloseTo(found[key], 9);
    // Told it is far up the road, it takes that as so: nothing in the way.
    expect(sees([{ ...plain, along: 125, side: 2 }])).toEqual(unseen);
  });

  it("overtakes a slower kart ahead of it without touching it", () => {
    const { travelled, events, closest } = together(
      [
        { plan: { lane: 0, pace: 1 }, from: BEHIND_LINE },
        { plan: { lane: 0, pace: 0.7 }, from: roadSpot(15, 0) },
      ],
      30,
    );
    // The quick one started twenty-four metres behind and finishes well ahead.
    expect(travelled[0]).toBeGreaterThan(travelled[1] + 24 + 20);
    expect(events[0]).toEqual([]);
    expect(events[1]).toEqual([]);
    expect(closest).toBeGreaterThan(KART.radius * 2 + 0.2);
    // And it lost hardly any time doing it: it is about where it would have been with the road to itself.
    const alone = together([{ plan: { lane: 0, pace: 1 }, from: BEHIND_LINE }], 30);
    expect(travelled[0]).toBeGreaterThan(alone.travelled[0] - 6);
  });

  it("overtakes a kart only a little slower than itself, without touching it or cutting in on it", () => {
    // One a fair bit slower, and one that is hardly slower at all: how far ahead of each it should be a minute later.
    for (const [slower, lead] of [
      [0.93, 20],
      [0.97, 10],
    ]) {
      const { travelled, events, closest } = together(
        [
          { plan: { lane: 0, pace: 1 }, from: roadSpot(-12, 0) },
          { plan: { lane: 0, pace: slower }, from: roadSpot(-4, 0) },
        ],
        60,
      );
      // It started eight metres behind.
      expect(travelled[0] - 8, `pace ${slower}`).toBeGreaterThan(travelled[1] + lead);
      expect(events[0], `pace ${slower}`).toEqual([]);
      expect(events[1], `pace ${slower}`).toEqual([]);
      expect(closest, `pace ${slower}`).toBeGreaterThan(KART.radius * 2 + 0.2);
    }
  });

  it("is not moved out of its lane by a kart following close behind it", () => {
    // How far it strays from its lane in twelve seconds, with something that close behind it all the way.
    const strays = (follower?: { back: number; over: number }) => {
      let kart = parkedKart(roadSpot(5, 0), CANYON_ROADS);
      let driver = newDriver(5);
      let worst = 0;
      for (let frame = 0; frame < 12 * FPS; frame++) {
        const place = circuitPlace(kart.x, kart.z, driver.along);
        const seen: Seen[] = follower ? [{ ...roadSpot(place.along - follower.back, place.side + follower.over), reach: KART.radius, pace: kart.speed }] : [];
        const drive = driverInput(kart, driver, 1 / FPS, CIRCUIT_ROAD, { lane: 0, pace: 0.8 }, seen);
        driver = drive.driver;
        kart = stepKart(kart, drive.input, 1 / FPS, CANYON_ROADS).kart;
        worst = Math.max(worst, Math.abs(circuitPlace(kart.x, kart.z, driver.along).side));
      }
      return worst;
    };
    const alone = strays();
    // Half a metre to one side of its tracks, and more than a metre.
    expect(strays({ back: 2.3, over: 0.5 })).toBeLessThan(alone + 0.05);
    expect(strays({ back: 2.3, over: 1.2 })).toBeLessThan(alone + 0.05);
  });

  it("does not cut in on a kart it has just passed: it holds its line until it is well clear of it", () => {
    // Flat out in the lane it pulled out into, with the slower kart it went round two metres behind it.
    const lane = -(KART.radius * 2 + 0.6);
    const slow = KART.top * 0.8;
    let kart: Kart = { ...parkedKart(roadSpot(5, lane), CANYON_ROADS), speed: KART.top };
    let driver = newDriver(5);
    let passed = 3;
    const beside: number[] = [];
    let side = lane;
    for (let frame = 0; frame < 2 * FPS; frame++) {
      passed += slow / FPS;
      const seen: Seen[] = [{ ...roadSpot(passed, 0), reach: KART.radius, pace: slow }];
      const drive = driverInput(kart, driver, 1 / FPS, CIRCUIT_ROAD, BEST, seen);
      driver = drive.driver;
      kart = stepKart(kart, drive.input, 1 / FPS, CANYON_ROADS).kart;
      const place = circuitPlace(kart.x, kart.z, driver.along);
      side = place.side;
      // With less than a kart's half-width or so of clear road between the two of them, it has not started back.
      if (place.along - passed - KART.radius * 2 < 1.2) beside.push(side);
    }
    expect(beside.length).toBeGreaterThan(10);
    for (const at of beside) expect(Math.abs(at - lane)).toBeLessThan(0.05);
    // Once it is clear, it goes back to its own lane.
    expect(Math.abs(side)).toBeLessThan(0.5);
  });

  it("stays in its lane behind a kart up the road that it is not catching", () => {
    const speed = KART.top * 0.8;
    let kart: Kart = { ...parkedKart(roadSpot(2, 0), CANYON_ROADS), speed };
    let driver = newDriver(2);
    // Twelve metres ahead in the same lane, at the same speed, down the start straight.
    let other = 14;
    let worst = 0;
    for (let frame = 0; frame < 2 * FPS; frame++) {
      other += speed / FPS;
      const seen: Seen[] = [{ ...roadSpot(other, 0), reach: KART.radius, pace: speed }];
      const drive = driverInput(kart, driver, 1 / FPS, CIRCUIT_ROAD, { lane: 0, pace: 0.8 }, seen);
      driver = drive.driver;
      kart = stepKart(kart, drive.input, 1 / FPS, CANYON_ROADS).kart;
      worst = Math.max(worst, Math.abs(circuitPlace(kart.x, kart.z, driver.along).side));
    }
    expect(worst).toBeLessThan(0.1);
    expect(kart.speed).toBeGreaterThan(speed - 0.3);
  });

  it("takes no notice of a quicker kart that pulls in just ahead of it and draws away", () => {
    const pace = 0.8;
    let kart = parkedKart(roadSpot(-40, 0), CANYON_ROADS);
    let driver = newDriver(LAP_LENGTH - 40);
    // The quick one turns up three metres ahead, in the same lane, once this one is up to speed.
    let quick: number | null = null;
    let worst = 0;
    let slowest = Infinity;
    for (let frame = 0; frame < 6 * FPS; frame++) {
      const place = circuitPlace(kart.x, kart.z, driver.along);
      const along = place.along > LAP_LENGTH / 2 ? place.along - LAP_LENGTH : place.along;
      if (quick === null && along > -8) quick = along + 3;
      const seen: Seen[] = quick === null ? [] : [{ ...roadSpot(quick, 0), reach: KART.radius, pace: KART.top }];
      if (quick !== null) quick += KART.top / FPS;
      const drive = driverInput(kart, driver, 1 / FPS, CIRCUIT_ROAD, { lane: 0, pace }, seen);
      driver = drive.driver;
      kart = stepKart(kart, drive.input, 1 / FPS, CANYON_ROADS).kart;
      if (quick !== null) {
        worst = Math.max(worst, Math.abs(circuitPlace(kart.x, kart.z, driver.along).side));
        slowest = Math.min(slowest, kart.speed);
      }
    }
    expect(quick).not.toBeNull();
    // It neither pulls out nor slows down.
    expect(worst).toBeLessThan(0.2);
    expect(slowest).toBeGreaterThan(KART.top * pace - 0.3);
  });

  it("waits behind what it cannot get past, close by and without touching it", () => {
    // Two slow karts side by side that fill the road, going along it together at a steady pace.
    const pace = KART.top * 0.6;
    let wall = 12;
    let kart = parkedKart(BEHIND_LINE, CANYON_ROADS);
    let driver = newDriver(circuitPlace(kart.x, kart.z).along);
    const events: KartEvent[] = [];
    let closest = Infinity;
    let behind = 0;
    const speeds: number[] = [];
    // How often it changes from one pedal to the other.
    let changes = 0;
    let braking = false;
    for (let frame = 0; frame < 30 * FPS; frame++) {
      wall += pace / FPS;
      const pair: Seen[] = [-1.6, 1.6].map((side) => ({ ...roadSpot(wall, side), reach: KART.radius, pace }));
      const drive = driverInput(kart, driver, 1 / FPS, CIRCUIT_ROAD, BEST, pair);
      driver = drive.driver;
      const step = stepKart(kart, drive.input, 1 / FPS, withRounds(CANYON_ROADS, pair));
      kart = step.kart;
      events.push(...step.events);
      for (const other of pair) closest = Math.min(closest, Math.hypot(kart.x - other.x, kart.z - other.z));
      behind = (((wall - driver.along) % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
      if (frame > 10 * FPS) {
        if (drive.input.brake > 0 !== braking) changes++;
        braking = drive.input.brake > 0;
        speeds.push(kart.speed);
        // Still behind them, and not hanging far back.
        expect(behind).toBeGreaterThan(KART.radius * 2);
        expect(behind).toBeLessThan(6);
      }
    }
    expect(events).toEqual([]);
    expect(closest).toBeGreaterThan(KART.radius * 2 + 0.1);
    // At their pace, not stopping and starting.
    expect(Math.min(...speeds)).toBeGreaterThan(pace - 1);
    expect(Math.max(...speeds)).toBeLessThan(pace + 1);
    expect(changes).toBeLessThan(10);
  });

  it("goes round two slow karts on the same side when there is no room between them", () => {
    // One a little ahead of the other, and too close together to drive between.
    const pace = KART.top * 0.5;
    let front = 22;
    let kart = parkedKart(BEHIND_LINE, CANYON_ROADS);
    let driver = newDriver(circuitPlace(kart.x, kart.z).along);
    const events: KartEvent[] = [];
    let closest = Infinity;
    let travelled = 0;
    for (let frame = 0; frame < 20 * FPS; frame++) {
      front += pace / FPS;
      const pair: Seen[] = [
        { ...roadSpot(front, 1.2), reach: KART.radius, pace },
        { ...roadSpot(front - 3, -1.4), reach: KART.radius, pace },
      ];
      const drive = driverInput(kart, driver, 1 / FPS, CIRCUIT_ROAD, BEST, pair);
      let gained = drive.driver.along - driver.along;
      if (gained < -LAP_LENGTH / 2) gained += LAP_LENGTH;
      travelled += gained;
      driver = drive.driver;
      const step = stepKart(kart, drive.input, 1 / FPS, withRounds(CANYON_ROADS, pair));
      kart = step.kart;
      events.push(...step.events);
      for (const other of pair) closest = Math.min(closest, Math.hypot(kart.x - other.x, kart.z - other.z));
    }
    expect(events).toEqual([]);
    expect(closest).toBeGreaterThan(KART.radius * 2 + 0.2);
    // It started thirty-one metres behind the one in front, and is well past both.
    expect(travelled - 9).toBeGreaterThan(front + 15);
  });

  it("goes round one thing at a time: something far up the road does not stop it passing what is near", () => {
    // A barrel on the left close by, and another on the right further on: there is no room to
    // pass both on the same side, but plenty to go right of the first and then left of the second.
    const near = { ...roadSpot(40, -2), reach: 1 };
    const far = { ...roadSpot(62, 2), reach: 1 };
    // Whichever of the two it is told of first.
    for (const seen of [[near, far], [far, near]]) {
      const { laps, events, path } = race(BEST, 1, { world: withRounds(CANYON_ROADS, [near, far]), seen });
      expect(laps).toHaveLength(1);
      expect(events).toEqual([]);
      const between = path.filter((at) => at.along > 20 && at.along < 100);
      expect(Math.min(...between.map((at) => at.kart.speed))).toBeGreaterThan(13);
    }
  });

  it("drives just the same when it is shown only what is near enough to matter, which in a crowd strung out along the road is only a few of them", () => {
    const rng = createRng(84);
    let shown = 0;
    let all = 0;
    let minded = 0;
    for (let i = 0; i < 1500; i++) {
      const along = randRange(rng, 0, LAP_LENGTH);
      const side = randRange(rng, -6, 6);
      const spot = roadSpot(along, side);
      const kart: Kart = { ...parkedKart({ x: spot.x, z: spot.z, yaw: spot.yaw + randRange(rng, -0.7, 0.7) }, CANYON_ROADS), speed: randRange(rng, -2, KART.top) };
      // A crowd all up and down the road from it, or only a few: some with their place on the road known, some out past its edges, and
      // some coming the other way, where there are few of them as fast as a child can who is driving the wrong way round.
      const few = i % 2 === 0;
      const crowd = Array.from({ length: few ? 3 : 24 }, () => {
        const [ahead, across] = [randRange(rng, -70, 90), randRange(rng, -9, 9)];
        const { x, z } = roadSpot(along + ahead, across);
        const seen: Seen = { x, z, reach: KART.radius, pace: randRange(rng, few ? -KART.top : -4, KART.top) };
        return { side: across, seen: Math.abs(across) <= CIRCUIT.halfWidth ? { ...seen, along: (along + ahead + LAP_LENGTH) % LAP_LENGTH, side: across } : seen };
      });
      // The kart itself is one of the crowd, as in a race.
      const me: Seen = { x: kart.x, z: kart.z, reach: KART.radius, pace: kart.speed, along, side };
      const mine = few ? 1 : 9;
      const everyone = [...crowd.slice(0, mine).map((thing) => thing.seen), me, ...crowd.slice(mine).map((thing) => thing.seen)];
      const across = [...crowd.slice(0, mine).map((thing) => thing.side), side, ...crowd.slice(mine).map((thing) => thing.side)];
      const near = nearEnough(everyone.map((seen) => ({ kart: seen === me ? kart : { ...kart, x: seen.x, z: seen.z } })), everyone, across)(mine);
      expect(near).not.toContain(mine);
      const plan: DriverPlan = { lane: randRange(rng, -3, 3), pace: randRange(rng, 0.4, 1) };
      const drive = (seen: readonly Seen[]) => driverInput(kart, newDriver(along), 1 / FPS, CIRCUIT_ROAD, plan, seen);
      const whole = drive(crowd.map((thing) => thing.seen));
      expect(drive(near.map((k) => everyone[k])), `crowd ${i}`).toEqual(whole);
      shown += near.length;
      all += crowd.length;
      // Often enough the crowd does change what it does, or this would show nothing.
      if (JSON.stringify(whole) !== JSON.stringify(drive([]))) minded++;
    }
    expect(minded).toBeGreaterThan(350);
    expect(shown / all).toBeLessThan(0.4);
  });

  it("is shown a kart level with it however far apart the two are across the road, one at each side of it", () => {
    const [mine, other] = [roadSpot(20, -CIRCUIT.halfWidth), roadSpot(20, CIRCUIT.halfWidth + 3)];
    const karts = [mine, other].map((spot) => parkedKart(spot, CANYON_ROADS));
    const seen: Seen[] = karts.map(({ x, z }) => ({ x, z, reach: KART.radius, pace: 0 }));
    const near = nearEnough(karts.map((kart) => ({ kart })), seen, [-CIRCUIT.halfWidth, CIRCUIT.halfWidth + 3]);
    expect(near(0)).toEqual([1]);
    expect(near(1)).toEqual([0]);
  });

  it("keeps out of the way of a kart beside it", () => {
    // Two karts of the same pace set off side by side, both wanting the middle of the road.
    const { events, closest } = together(
      [
        { plan: { lane: 0, pace: 0.9 }, from: roadSpot(-4, -1.1) },
        { plan: { lane: 0, pace: 0.9 }, from: roadSpot(-4, 1.1) },
      ],
      30,
    );
    expect(events[0]).toEqual([]);
    expect(events[1]).toEqual([]);
    expect(closest).toBeGreaterThan(KART.radius * 2 + 0.1);
  });
});

describe("a child who never touches the brake", () => {
  // The same steering, with the go pedal held down all the way round.
  const flatOut = race(BEST, 2, { tweak: (input) => ({ steer: input.steer, throttle: 1, brake: 0 }) });
  const careful = race(BEST, 2);

  it("still gets round: nothing on the circuit has to be braked for", () => {
    expect(flatOut.laps).toHaveLength(2);
  });

  it("runs wide at the hairpin, and loses a little time for it", () => {
    const widest = Math.max(...flatOut.path.map((at) => at.distance));
    expect(widest).toBeGreaterThan(Math.max(...careful.path.map((at) => at.distance)) + 0.5);
    const lost = flatOut.laps[1] - flatOut.laps[0] - (careful.laps[1] - careful.laps[0]);
    expect(lost).toBeGreaterThan(-0.5);
    expect(lost).toBeLessThan(6);
  });
});

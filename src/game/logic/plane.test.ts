import { describe, expect, it } from "vitest";
import { angleDelta } from "@/game/core/math";
import { createRng, randRange } from "@/game/core/rng";
import { PLANE, parkedPlane, planePose, pushedOn, stepPlane, type AirRound, type AirSpace, type Hall, type Plane, type PlaneEvent, type PlaneInput } from "./plane";

const STEP = 1 / 60;
const NONE: PlaneInput = { steer: 0, throttle: 0, brake: 0 };
/** Go on the ground, Up in the air. */
const UP: PlaneInput = { steer: 0, throttle: 1, brake: 0 };
/** Slow on the ground, Down in the air. */
const DOWN: PlaneInput = { steer: 0, throttle: 0, brake: 1 };
const LOOP: PlaneInput = { ...NONE, hop: true };

/** Level meadow as far as the eye can see, with whatever a test puts on it. */
const meadow = (over: Partial<AirSpace> = {}): AirSpace => ({
  roads: { support: () => 0, ground: () => 0, surface: () => "road", deepWater: -Infinity, obstacles: [] },
  top: () => 0,
  flat: () => true,
  rounds: [],
  halls: [],
  edge: 165,
  ceiling: 45,
  ...over,
});
/** Ground she cannot come down on anywhere. */
const rough = (over: Partial<AirSpace> = {}) => meadow({ flat: () => false, ...over });

const waiting = (over: Partial<Plane> = {}): Plane => ({ ...parkedPlane({ x: 0, z: 0, yaw: 0 }, meadow()), ...over });
/** In the air, level, at her easy pace. */
const aloft = (over: Partial<Plane> = {}): Plane => ({ ...waiting(), airborne: true, y: 10, level: 10, speed: PLANE.cruise, ...over, ...(over.y !== undefined && over.level === undefined ? { level: over.y } : {}) });

type Hands = PlaneInput | ((t: number, now: Plane) => PlaneInput);

function fly(plane: Plane, seconds: number, input: Hands, sky = meadow(), dt = STEP, look: (now: Plane, before: Plane, t: number) => void = () => {}): { plane: Plane; events: PlaneEvent[] } {
  let now = plane;
  const events: PlaneEvent[] = [];
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    const step = stepPlane(now, typeof input === "function" ? input(i * dt, now) : input, dt, sky);
    look(step.plane, now, (i + 1) * dt);
    now = step.plane;
    events.push(...step.events);
  }
  return { plane: now, events };
}

const of = (events: readonly PlaneEvent[], type: PlaneEvent["type"]) => events.filter((event) => event.type === type);
const tree = (x: number, z: number, over: Partial<AirRound> = {}): AirRound => ({ x, z, radius: 2.2, top: 8, over: true, ...over });
const tower = (x: number, z: number, over: Partial<AirRound> = {}): AirRound => ({ x, z, radius: 3, top: 60, over: false, ...over });

describe("the plane on the ground", () => {
  it("stands where she is until the child does something", () => {
    const { plane, events } = fly(waiting(), 5, NONE);
    expect(plane).toMatchObject({ x: 0, y: 0, z: 0, yaw: 0, speed: 0, airborne: false });
    expect(events).toEqual([]);
  });

  it("gathers speed with Go held, and lifts off by herself after a short run, not before she is quick enough", () => {
    let run = 0;
    const { plane, events } = fly(waiting(), 4, UP, meadow(), STEP, (now, before) => {
      if (!before.airborne && now.airborne) {
        run = now.z;
        expect(now.speed).toBeGreaterThanOrEqual(PLANE.fly);
      }
      if (!now.airborne) expect(now.y).toBe(0);
    });
    expect(run).toBeGreaterThan(5);
    expect(run).toBeLessThan(14);
    expect(of(events, "takeoff")).toHaveLength(1);
    expect(plane.airborne).toBe(true);
    expect(plane.y).toBeGreaterThan(4);
  });

  it("does not lift off right under a tree's crown, where the air would have to push her aside: a little further on", () => {
    for (const side of [-1.4, 0.8, 1.6, 2.4]) {
      let lifted = Infinity;
      // Its trunk is slim, so she rolls by; its crown is not.
      const { plane } = fly(waiting({ speed: PLANE.fly - 0.2 }), 3, UP, meadow({ rounds: [tree(side, 3)] }), STEP, (now, before) => {
        expect(Math.hypot(now.x - before.x, now.z - before.z), `${side}`).toBeLessThan((now.speed + 1) * STEP);
        if (now.airborne && !before.airborne) lifted = now.z;
      });
      expect(lifted, `${side}`).toBeGreaterThan(3);
      expect(plane.airborne).toBe(true);
    }
  });

  it("stays down without Go, however quick she still is", () => {
    const { plane, events } = fly(waiting({ speed: 16 }), 8, NONE);
    expect(of(events, "takeoff")).toEqual([]);
    expect(plane.airborne).toBe(false);
    expect(plane.speed).toBe(0);
    // She rolls out by herself, not for ever.
    expect(plane.z).toBeGreaterThan(20);
    expect(plane.z).toBeLessThan(48);
  });

  it("is slowed softly by the pedal, and backs up only when it is pressed anew", () => {
    const landed = fly(aloft({ y: 6 }), 9, DOWN, meadow(), STEP, (now, before) => {
      if (!now.airborne && !before.airborne) expect((before.speed - now.speed) / STEP).toBeLessThan(9);
    }).plane;
    expect(landed.airborne).toBe(false);
    expect(landed.speed).toBe(0);
    // Still held: she stands.
    const still = fly(landed, 3, DOWN).plane;
    expect(still.speed).toBe(0);
    expect(still.z).toBe(landed.z);
    // Let go and pressed again: she backs up, slowly.
    const backing = fly(fly(still, 0.2, NONE).plane, 3, DOWN).plane;
    expect(backing.speed).toBeLessThan(-1);
    expect(backing.speed).toBeGreaterThanOrEqual(-PLANE.back);
    expect(backing.z).toBeLessThan(still.z - 3);
  });

  it("turns on the spot, both ways, so she can always face where there is room", () => {
    for (const side of [-1, 1]) {
      const turned = fly(waiting(), 1.5, { ...NONE, steer: side }).plane;
      expect(turned.x).toBeCloseTo(0, 6);
      expect(turned.z).toBeCloseTo(0, 6);
      expect(-turned.yaw * side).toBeGreaterThan(1);
      expect(-turned.yaw * side).toBeLessThan(2.2);
    }
  });

  it("keeps to the ground over a kerb and over the top of a rise, however quickly she rolls, till Go lifts her off", () => {
    const kerb = meadow({ roads: { ...meadow().roads, support: (_x, z) => (z < 10 ? 0.35 : 0), ground: () => 0 } });
    const rise = meadow({ roads: { ...meadow().roads, support: (_x, z) => 3 * Math.exp(-((z - 14) ** 2) / 30), ground: () => 0 } });
    for (const ground of [kerb, rise]) {
      for (const hands of [NONE, DOWN]) {
        const { plane, events } = fly(waiting({ speed: 15, y: ground.roads.support(0, 0) }), 6, hands, ground, STEP, (now) => expect(now.y).toBeCloseTo(ground.roads.support(now.x, now.z), 9));
        expect(events).toEqual([]);
        if (hands === NONE) expect(plane.z).toBeGreaterThan(16);
      }
      expect(of(fly(waiting({ speed: 8 }), 3, UP, ground).events, "takeoff")).toHaveLength(1);
    }
  });

  it("bumps softly off what is in her way, and gets away again", () => {
    const post = meadow({ roads: { ...meadow().roads, obstacles: [{ x: 0, z: 6, reach: 1 }] } });
    const { plane, events } = fly(waiting(), 3, UP, post, STEP, (now) => expect(Math.hypot(now.x, now.z - 6)).toBeGreaterThan(1.85));
    expect(of(events, "bump").length).toBeGreaterThanOrEqual(1);
    const away = fly(plane, 3, { ...DOWN, steer: 0.6 }, post).plane;
    expect(Math.hypot(away.x, away.z - 6)).toBeGreaterThan(4);
  });

  it("does not lift off right in front of something too high to clear", () => {
    const wall = [-9, -6, -3, 0, 3, 6, 9].map((x) => tree(x, 22, { top: 12, radius: 2.4 }));
    const walled = meadow({ rounds: wall, roads: { ...meadow().roads, obstacles: wall.map((t) => ({ x: t.x, z: t.z, reach: 1 })) } });
    // Quick enough and with Go held, but only a few lengths before the trees.
    const near = fly(waiting({ z: 12, speed: 8.9 }), 3, UP, walled).plane;
    expect(near.airborne).toBe(false);
    // From further back she is up and over in time.
    const far = fly(waiting({ z: -22 }), 7, UP, walled, STEP, (now) => {
      if (Math.abs(now.z - 22) < 2.4) expect(now.y).toBeGreaterThan(12);
    }).plane;
    expect(far.z).toBeGreaterThan(26);
  });
});

describe("the plane in the air", () => {
  it("flies on level and straight at an easy pace with nothing pressed", () => {
    const { plane, events } = fly(aloft(), 9, NONE);
    expect(plane.y).toBeCloseTo(10, 6);
    expect(plane.x).toBeCloseTo(0, 6);
    expect(plane.z).toBeCloseTo(PLANE.cruise * 9, 3);
    expect(plane.speed).toBeCloseTo(PLANE.cruise, 6);
    expect(events).toEqual([]);
  });

  it("is quicker on the way down and slower on the way up, and never slow", () => {
    const down = fly(aloft({ y: 44 }), 4, DOWN, rough()).plane;
    const up = fly(aloft({ y: 4 }), 5, UP).plane;
    expect(down.speed).toBeGreaterThan(PLANE.cruise + 3.5);
    expect(down.y).toBeLessThan(26);
    expect(up.speed).toBeLessThan(PLANE.cruise - 3);
    expect(up.y).toBeGreaterThan(23);
    for (const hands of [UP, DOWN, NONE, { ...UP, steer: 1 }]) fly(aloft(), 12, hands, rough(), STEP, (now) => expect(now.speed).toBeGreaterThan(6));
  });

  it("gains nothing by pushing at the ground or at the top of the sky", () => {
    // Held up over rough ground, she is not coming down, so she is not quicker.
    expect(fly(aloft({ y: 4 }), 8, DOWN, rough()).plane.speed).toBeCloseTo(PLANE.cruise, 1);
    expect(fly(aloft({ y: 44 }), 9, UP).plane.speed).toBeCloseTo(PLANE.cruise, 1);
  });

  it("turns the way the wheel turns, as far to one side as to the other, and keeps her height", () => {
    const left = fly(aloft(), 4, { ...NONE, steer: -1 }).plane;
    const right = fly(aloft(), 4, { ...NONE, steer: 1 }).plane;
    // Heading south, the left is the east.
    expect(left.x).toBeGreaterThan(5);
    expect(right.x).toBeCloseTo(-left.x, 6);
    expect(right.z).toBeCloseTo(left.z, 6);
    expect(left.y).toBeCloseTo(10, 6);
    // She leans into the turn: to the left for a left turn.
    expect(planePose(left).lean).toBeLessThan(-0.4);
    expect(planePose(right).lean).toBeGreaterThan(0.4);
  });

  it("turns round within thirty metres", () => {
    let across = 0;
    fly(aloft(), 7, { ...NONE, steer: 1 }, meadow(), STEP, (now) => (across = Math.max(across, -now.x)));
    expect(across).toBeGreaterThan(18);
    expect(across).toBeLessThan(30);
  });

  it("answers smoothly: no jerk in how she climbs, turns or goes", () => {
    const rng = createRng(5);
    let hands: PlaneInput = NONE;
    fly(aloft({ y: 20 }), 60, (t) => {
      if (Math.round(t * 60) % 40 === 0) hands = { steer: randRange(rng, -1, 1), throttle: rng() < 0.4 ? 1 : 0, brake: rng() < 0.4 ? 1 : 0 };
      return hands;
    }, rough(), STEP, (now, before) => {
      expect(Math.abs(now.lift - before.lift)).toBeLessThan(1.1);
      expect(Math.abs(now.speed - before.speed)).toBeLessThan(0.3);
      expect(Math.abs(planePose(now).lean - planePose(before).lean)).toBeLessThan(0.12);
      expect(Math.abs(planePose(now).pitch - planePose(before).pitch)).toBeLessThan(0.09);
    });
  });

  it("keeps to the sky: no higher than its soft top", () => {
    let top = 0;
    fly(aloft({ y: 20 }), 14, UP, meadow(), STEP, (now) => (top = Math.max(top, now.y)));
    expect(top).toBeGreaterThan(42);
    expect(top).toBeLessThanOrEqual(45);
  });
});

describe("coming down", () => {
  it("lands softly wherever it is flat, from any height and at any pace, with Down held", () => {
    for (const y of [2, 3, 5, 9, 16, 30, 44]) {
      for (const speed of [9, 14, 18]) {
        const { plane, events } = fly(aloft({ y, speed }), 14, DOWN, meadow(), STEP, (now, before) => {
          if (!before.airborne || now.airborne) return;
          expect(-before.lift, `from ${y} at ${speed}`).toBeLessThan(1.5);
          expect(now.y).toBe(0);
        });
        expect(of(events, "land"), `from ${y} at ${speed}`).toHaveLength(1);
        expect(plane.airborne).toBe(false);
        expect(plane.speed).toBe(0);
      }
    }
  });

  it("is down from ten metres within five seconds, and stands within thirty metres of there", () => {
    let down = 0;
    let at = 0;
    const { plane } = fly(aloft(), 12, DOWN, meadow(), STEP, (now, before, t) => {
      if (before.airborne && !now.airborne) [down, at] = [t, now.z];
    });
    expect(down).toBeGreaterThan(1.5);
    expect(down).toBeLessThan(5);
    expect(plane.z - at).toBeLessThan(30);
  });

  it("goes round again if Down is let go of just before the ground", () => {
    let low = 99;
    const { plane, events } = fly(aloft({ y: 5 }), 8, (_, now) => {
      if (now.y < 1) low = Math.min(low, now.y);
      return low < 1 ? NONE : DOWN;
    });
    expect(low).toBeLessThan(1);
    expect(of(events, "land")).toEqual([]);
    expect(plane.y).toBeGreaterThan(PLANE.air - 0.2);
  });

  it("takes off again at once when Go is pressed as she rolls", () => {
    const down = fly(aloft({ y: 3 }), 3, (_, now) => (now.airborne ? DOWN : NONE)).plane;
    expect(down.airborne).toBe(false);
    const { plane } = fly(down, 2, UP);
    expect(plane.airborne).toBe(true);
    expect(plane.y).toBeGreaterThan(2);
  });

  it("says whether it was on water that she came down", () => {
    const lake = meadow({ water: (x: number, z: number) => z > 40 });
    const grass = fly(aloft({ y: 3 }), 3, DOWN, lake).events;
    const water = fly(aloft({ y: 3, z: 60 }), 3, DOWN, lake).events;
    expect(of(grass, "land")[0]).toMatchObject({ water: false });
    expect(of(water, "land")[0]).toMatchObject({ water: true });
  });
});

describe("what holds her up", () => {
  it("keeps air under her over ground she cannot come down on, however long Down is held", () => {
    fly(aloft({ y: 12 }), 11, DOWN, rough(), STEP, (now, _, t) => {
      expect(now.y).toBeGreaterThan(PLANE.air - 0.3);
      if (t > 6) expect(now.y).toBeLessThan(PLANE.air + 0.3);
    });
  });

  it("comes down again only where there is room to roll", () => {
    // A lawn begins at z = 60; before it there is nothing but stones.
    const stones = meadow({ flat: (_x, z) => z > 60 });
    let at = 0;
    fly(aloft({ y: 6 }), 9, DOWN, stones, STEP, (now, before) => {
      if (before.airborne && !now.airborne) at = now.z;
    });
    expect(at).toBeGreaterThan(60);
    // And not at the far end of one either: this one is over before she has room.
    const patch = meadow({ flat: (_x, z) => z > 60 && z < 66 });
    expect(of(fly(aloft({ y: 6 }), 9, DOWN, patch).events, "land")).toEqual([]);
  });

  it("rises for a hill before she is there, at every pace, with Down held too", () => {
    const hill = (x: number, z: number) => 7 * Math.exp(-((x * x + (z - 60) ** 2) / 260));
    for (const speed of [9, 14, 18]) {
      for (const hands of [NONE, DOWN]) {
        for (const x of [0, 8, 14]) {
          let low = 99;
          fly(aloft({ y: 2, speed, x }), 8, hands, rough({ top: hill, roads: { ...meadow().roads, support: hill, ground: hill } }), STEP, (now) => (low = Math.min(low, now.y - hill(now.x, now.z))));
          expect(low, `${speed} at ${x}`).toBeGreaterThan(1.1);
        }
      }
    }
  });

  it("rises over trees and roofs, and comes back to the height the child left her at", () => {
    const wood = rough({ rounds: [tree(0, 50), tree(3, 57, { top: 9 }), tree(-2, 63)] });
    let over = 99;
    const { plane } = fly(aloft({ y: 3 }), 12, NONE, wood, STEP, (now) => {
      for (const t of wood.rounds) if (Math.hypot(now.x - t.x, now.z - t.z) < t.radius + 0.9) over = Math.min(over, now.y - t.top);
    });
    expect(over).toBeGreaterThan(0.5);
    expect(over).toBeLessThan(5);
    expect(plane.y).toBeCloseTo(3, 0);
    // Whoever flew high above them anyway is not moved at all.
    fly(aloft({ y: 20 }), 6, NONE, wood, STEP, (now) => expect(now.y).toBeCloseTo(20, 6));
  });

  it("slides round what is tall, on whichever side she is nearer to, whatever the child does with the wheel", () => {
    for (let x = -6; x <= 6; x += 0.5) {
      for (const steer of [-1, -0.4, 0, 0.4, 1]) {
        for (const speed of [10, 14, 18]) {
          const label = `${x} aside, wheel ${steer}, at ${speed}`;
          const sky = rough({ rounds: [tower(0, 60)] });
          fly(aloft({ x, speed }), 7, { ...NONE, steer: steer * 0.3 }, sky, STEP, (now, before) => {
            expect(Math.hypot(now.x, now.z - 60), label).toBeGreaterThan(3 + 1.1);
            expect(now.speed, label).toBeGreaterThan(6);
            expect(Math.hypot(now.x - before.x, now.z - before.z), label).toBeLessThan(0.45);
          });
          // Steered at it from close by, all the way.
          fly(aloft({ x, z: 34, speed }), 7, (_, now) => ({ ...NONE, steer: Math.max(-1, Math.min(1, steer + 2 * Math.sin(now.yaw - Math.atan2(-now.x, 60 - now.z)))) }), sky, STEP, (now, before) => {
            expect(Math.hypot(now.x, now.z - 60), `${label}, steered at it`).toBeGreaterThan(3 + 1.1);
            // Round it, and not up along it.
            expect(now.y, `${label}, steered at it`).toBeLessThan(10.5);
            expect(Math.hypot(now.x - before.x, now.z - before.z), `${label}, steered at it`).toBeLessThan(0.45);
          });
        }
      }
    }
  });

  it("gets past a tower with nothing pressed, and past two that stand close together, from any side", () => {
    const pair = rough({ rounds: [tower(0, 60), tower(8.5, 57, { radius: 0.5 })] });
    for (let way = 0; way < 32; way++) {
      const angle = (way * Math.PI) / 16;
      for (const aside of [-4, 0, 2, 4, 8]) {
        const from = { x: 4 - Math.sin(angle) * 45 + Math.cos(angle) * aside, z: 58 - Math.cos(angle) * 45 - Math.sin(angle) * aside, yaw: Math.atan2(Math.sin(angle), Math.cos(angle)) };
        const { plane } = fly(aloft(from), 7, NONE, pair, STEP, (now) => {
          for (const t of pair.rounds) expect(Math.hypot(now.x - t.x, now.z - t.z), `${way}, ${aside}`).toBeGreaterThan(t.radius + 1.1);
        });
        // She is through, and out on the other side.
        expect((plane.x - 4) * Math.sin(angle) + (plane.z - 58) * Math.cos(angle), `${way}, ${aside}`).toBeGreaterThan(20);
      }
    }
  });

  it("rises over crowns that stand too close together to go between, however she comes at them, and never hangs before them", () => {
    const held: string[] = [];
    for (const gap of [0, 0.5, 1.2, 2]) {
      for (const third of [[], [tree(0, 43, { radius: 1.6, top: 12 })], [tower(5.5, 41, { top: 18 })]]) {
        const half = 1.6 + gap / 2;
        const grove = rough({ rounds: [tree(-half, 40, { radius: 1.6, top: 11 }), tree(half, 40, { radius: 1.6, top: 11 }), ...third] });
        for (let x = -1.5; x <= 1.5; x += 0.25) {
          for (const hands of [DOWN, NONE, { ...DOWN, steer: 0.15 }]) {
            const label = `${gap} between them, ${third.length} behind, ${x} aside, ${hands.brake ? "down" : "nothing"} ${hands.steer}`;
            let [still, longest] = [0, 0];
            fly(aloft({ x, z: 24, y: 3 }), 8, hands, grove, STEP, (now, before) => {
              still = Math.hypot(now.x - before.x, now.z - before.z) < 0.06 ? still + STEP : 0;
              longest = Math.max(longest, still);
              for (const t of grove.rounds) if (now.y < t.top - 0.3) expect(Math.hypot(now.x - t.x, now.z - t.z), label).toBeGreaterThan(t.radius + 0.7);
              expect(Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z), label).toBeLessThan(0.75);
            });
            if (longest > 0.9) held.push(`${label}: ${longest.toFixed(1)} s`);
          }
        }
      }
    }
    expect(held).toEqual([]);
  });

  it("is turned for home at the edge of the sky, and told of it once", () => {
    for (let way = 0; way < 16; way++) {
      const yaw = (way * Math.PI) / 8 - Math.PI + 0.01;
      for (const hands of [NONE, DOWN, { ...NONE, steer: 1 }, { ...UP, steer: -0.3 }]) {
        fly(aloft({ yaw }), 40, hands, rough(), STEP, (now) => expect(Math.hypot(now.x, now.z)).toBeLessThanOrEqual(165));
      }
      const { plane, events } = fly(aloft({ yaw }), 16, NONE);
      expect(of(events, "edge")).toHaveLength(1);
      expect(Math.hypot(plane.x, plane.z)).toBeLessThan(110);
    }
  });

  it("is turned for home on the water too, and told of it", () => {
    const out = waiting({ x: 120, yaw: Math.PI / 2, speed: 8 });
    const { plane, events } = fly(out, 20, (_, now) => ({ ...NONE, throttle: now.speed < 8 ? 1 : 0 }), meadow(), STEP, (now) => expect(Math.hypot(now.x, now.z)).toBeLessThanOrEqual(165));
    expect(of(events, "edge")).toHaveLength(1);
    expect(of(events, "takeoff")).toEqual([]);
    expect(plane.x).toBeLessThan(130);
    // Whoever only stands there is not turned about.
    expect(fly(waiting({ x: 150, yaw: Math.PI / 2 }), 3, NONE).plane.yaw).toBeCloseTo(Math.PI / 2, 9);
  });
});

describe("the push of a ring", () => {
  it("carries her on quicker for a moment, and lets go of her softly", () => {
    let most = 0;
    const { plane } = fly(pushedOn(aloft()), 5, NONE, meadow(), STEP, (now, before) => {
      most = Math.max(most, now.speed);
      expect(Math.abs(now.speed - before.speed)).toBeLessThan(0.3);
    });
    expect(most).toBeGreaterThan(PLANE.cruise * 1.25);
    expect(most).toBeLessThan(PLANE.cruise * 1.4);
    expect(plane.speed).toBeCloseTo(PLANE.cruise, 0);
    expect(plane.z).toBeGreaterThan(PLANE.cruise * 5 + 5);
  });
});

describe("the hangar she can fly through", () => {
  const HALL: Hall = { x: 0, z: 0, halfLength: 9, radius: 8.5, thick: 0.35, floor: 0 };
  const field = (over: Partial<AirSpace> = {}) => meadow({ halls: [HALL], ...over });
  /** Whether she has room: well inside under the roof, or well over it, or clear of it altogether. */
  const clear = (p: Plane) => {
    if (Math.abs(p.x) > HALL.halfLength) return true;
    const inside = Math.hypot(p.z, p.y + 0.9) <= HALL.radius - 1.6;
    const over = Math.hypot(p.z, p.y) >= HALL.radius + HALL.thick;
    return inside || over;
  };

  it("lets her through from either end, low and in the middle or off to one side", () => {
    for (const way of [-1, 1]) {
      for (const z of [-6, -4, -1, 0, 2, 5]) {
        for (const y of [2, 3.5, 5]) {
          let inside = 0;
          const { plane } = fly(aloft({ x: -40 * way, z, y, yaw: (way * Math.PI) / 2 }), 6, NONE, field(), STEP, (now) => {
            expect(clear(now), `${way} at ${z}, ${y}: ${now.x.toFixed(1)} ${now.z.toFixed(1)} ${now.y.toFixed(1)}`).toBe(true);
            if (Math.abs(now.x) < 1 && now.y < 6.5) inside++;
          });
          // Far to the side and high up at once it is the shoulder of the roof that is before her, and she may go over.
          if (Math.hypot(z, y + 0.9) < 7.5) expect(inside, `${way} at ${z}, ${y}`).toBeGreaterThan(0);
          expect(plane.x * way).toBeGreaterThan(30);
        }
      }
    }
  });

  it("takes her over the roof if she comes higher, or from the side", () => {
    for (const y of [8, 9, 11]) {
      fly(aloft({ x: -40, y, yaw: Math.PI / 2 }), 6, NONE, field(), STEP, (now) => {
        if (Math.abs(now.x) < 9) expect(now.y).toBeGreaterThan(8.85);
      });
    }
    for (const x of [-8, 0, 6]) {
      for (const y of [2, 4, 7]) {
        fly(aloft({ x, z: -40, y }), 6, NONE, field(), STEP, (now) => expect(clear(now), `${x} at ${y}: ${now.z.toFixed(1)} ${now.y.toFixed(1)}`).toBe(true));
      }
    }
  });

  it("takes her in when Down is held on the way to it, though she is still higher than its roof", () => {
    for (const way of [-1, 1]) {
      for (const y of [8, 9.5, 11]) {
        for (const z of [-4, 0, 4]) {
          let inside = 0;
          const { plane } = fly(aloft({ x: -31 * way, z, y, yaw: (way * Math.PI) / 2 }), 5, (_, now) => (now.x * way < -10 ? DOWN : NONE), field({ flat: () => false }), STEP, (now) => {
            expect(clear(now), `${way} at ${z}, ${y}: ${now.x.toFixed(1)} ${now.z.toFixed(1)} ${now.y.toFixed(1)}`).toBe(true);
            if (Math.abs(now.x) < 1 && now.y < 6.5) inside++;
          });
          expect(inside, `${way} at ${z}, ${y}`).toBeGreaterThan(0);
          expect(plane.x * way).toBeGreaterThan(20);
        }
      }
    }
  });

  it("keeps her off its walls and its roof whatever is pressed inside, and always lets her out", () => {
    for (const steer of [-1, 0, 1]) {
      for (const pedals of [NONE, UP]) {
        for (const from of [-24, -16, -11]) {
          const { plane } = fly(aloft({ x: from, y: 3, yaw: Math.PI / 2 }), 5, (_, now) => (Math.abs(now.x) < 10 ? { ...pedals, steer } : NONE), field(), STEP, (now, before) => {
            expect(clear(now), `${steer} from ${from}: ${now.x.toFixed(1)} ${now.z.toFixed(1)} ${now.y.toFixed(1)}`).toBe(true);
            expect(Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z)).toBeLessThan(0.5);
          });
          expect(Math.abs(plane.x)).toBeGreaterThan(12);
        }
      }
    }
  });

  it("turns her in softly, however much aslant she comes to it", () => {
    let [quickest, early, through] = [0, 0, 0];
    for (const way of [-1, 1]) {
      for (let slant = -50; slant <= 50; slant += 10) {
        for (let aim = -6; aim <= 6; aim += 2) {
          for (const y of [2, 4]) {
            const lean = (slant * Math.PI) / 180;
            const yaw = (way * Math.PI) / 2 + lean;
            // On her way to a point of its open end, from 26 metres before it.
            const far = 26 / Math.cos(lean);
            const from = { x: -9 * way - Math.sin(yaw) * far, z: aim - Math.cos(yaw) * far, y, yaw };
            fly(aloft(from), 4.5, NONE, field(), STEP, (now, before) => {
              if (!clear(now)) throw new Error(`${way} aslant by ${slant} to ${aim}, ${y}: ${now.x.toFixed(1)} ${now.z.toFixed(1)} ${now.y.toFixed(1)}`);
              quickest = Math.max(quickest, Math.abs(angleDelta(before.yaw, now.yaw)) / STEP);
              // Till she is nearly there, the way she points is the child's own.
              if (now.x * way < -9 - 7) early = Math.max(early, Math.abs(angleDelta(yaw, now.yaw)));
              if (now.x * way >= 0 && before.x * way < 0 && now.y < 6.5) through++;
            });
          }
        }
      }
    }
    expect(through).toBeGreaterThan(200);
    expect(quickest).toBeLessThan(PLANE.swerve + 0.3);
    expect(early).toBeLessThan(1e-6);
  });

  it("lets her come down inside it, and take off out of it", () => {
    const { plane } = fly(aloft({ x: -30, y: 3, yaw: Math.PI / 2 }), 9, (_, now) => (now.x > -14 ? DOWN : NONE), field());
    expect(plane.airborne).toBe(false);
    const inside = waiting({ x: -5, yaw: Math.PI / 2 });
    const { plane: out } = fly(inside, 5, UP, field(), STEP, (now) => expect(clear(now)).toBe(true));
    expect(out.x).toBeGreaterThan(20);
    expect(out.y).toBeGreaterThan(5);
  });
});

describe("the loop", () => {
  it("goes up, over and round, and comes out just where she would have been", () => {
    let high = 0;
    let back = 0;
    const looped = fly(aloft(), PLANE.loopTime + 0.3, LOOP, meadow(), STEP, (now) => {
      const pose = planePose(now);
      high = Math.max(high, pose.y - now.y);
      expect(pose.y).toBeGreaterThan(now.y - 0.01);
      back = Math.max(back, now.z - pose.z);
    });
    const straight = fly(aloft(), PLANE.loopTime + 0.3, NONE).plane;
    expect(high).toBeCloseTo(PLANE.loopRadius * 2, 1);
    expect(back).toBeCloseTo(PLANE.loopRadius, 1);
    expect(of(looped.events, "loop")).toHaveLength(1);
    expect(looped.plane.loop).toBe(0);
    expect(planePose(looped.plane)).toEqual(planePose(straight));
  });

  it("turns her nose right round, beginning and ending softly", () => {
    let turned = 0;
    fly(aloft(), PLANE.loopTime + 0.1, LOOP, meadow(), STEP, (now, before, t) => {
      const step = planePose(now).pitch - planePose(before).pitch;
      const round = Math.atan2(Math.sin(step), Math.cos(step));
      expect(round).toBeGreaterThan(-0.001);
      expect(round).toBeLessThan(t < 0.15 || t > PLANE.loopTime - 0.15 ? 0.035 : 0.1);
      turned += round;
    });
    expect(turned).toBeCloseTo(Math.PI * 2, 3);
  });

  it("is one loop for one press, and another for a press made before the first is over", () => {
    expect(of(fly(aloft({ y: 20 }), 6, LOOP).events, "loop")).toHaveLength(1);
    const twice = fly(aloft({ y: 20 }), 6, (t) => (t < 0.1 || (t > 1.4 && t < 1.5) ? LOOP : NONE));
    expect(of(twice.events, "loop")).toHaveLength(2);
  });

  it("leaves the wheel and the pedals to the child all the while", () => {
    const looped = fly(aloft(), 3, (t) => ({ ...UP, steer: 0.6, hop: t < 0.2 })).plane;
    const flown = fly(aloft(), 3, { ...UP, steer: 0.6 }).plane;
    expect(looped.x).toBeCloseTo(flown.x, 9);
    expect(looped.y).toBeCloseTo(flown.y, 9);
  });

  it("is flown to its end before she touches down, however low it is begun and however hard Down is held: nobody rolls along on their head", () => {
    for (const y of [1, 1.3, 1.6, 2, 2.6, 3.4]) {
      for (const dt of [1 / 120, 1 / 60, 1 / 20]) {
        let looped = 0;
        const { plane, events } = fly(aloft({ y, lift: -PLANE.down }), 6, (t) => ({ ...DOWN, hop: t < 0.2 }), meadow(), dt, (now) => {
          if (now.loop === 0) return;
          looped++;
          expect(now.airborne, `${y} at ${dt.toFixed(3)}`).toBe(true);
          expect(now.y, `${y} at ${dt.toFixed(3)}`).toBeGreaterThan(0.5);
        });
        expect(looped, `${y}`).toBeGreaterThan(1);
        // And then she comes down as she would have.
        expect(of(events, "land"), `${y}`).toHaveLength(1);
        expect(plane).toMatchObject({ airborne: false, loop: 0, y: 0 });
      }
    }
  });

  it("waits for a moment till a tower beside her is past, and is a waggle if that takes too long", () => {
    const near = rough({ rounds: [tower(9, 14)] });
    let at = 0;
    const soon = fly(aloft({ z: 2 }), 3, LOOP, near, STEP, (now, before) => {
      if (now.loop > 0 && before.loop === 0) at = now.z;
    });
    expect(of(soon.events, "loop")).toHaveLength(1);
    // The loop reaches out ahead of her: it begins once all of it is clear of the tower.
    expect(at).toBeGreaterThan(14);
    const row = rough({ rounds: [tower(9, 14), tower(9, 26), tower(9, 38), tower(9, 50)] });
    const late = fly(aloft({ z: 2 }), 2.5, LOOP, row);
    expect(of(late.events, "loop")).toEqual([]);
    expect(of(late.events, "waggle")).toHaveLength(1);
  });

  it("is a waggle of the wings where there is no room for one: on the ground, and under a roof", () => {
    const ground = fly(waiting(), 2, LOOP);
    expect(of(ground.events, "loop")).toEqual([]);
    expect(of(ground.events, "waggle")).toHaveLength(1);
    const hall = meadow({ halls: [{ x: 0, z: 0, halfLength: 30, radius: 8.5, thick: 0.35, floor: 0 }] });
    let leaned = 0;
    const under = fly(aloft({ x: -28, y: 3, yaw: Math.PI / 2 }), 2.4, LOOP, hall, STEP, (now) => (leaned = Math.max(leaned, Math.abs(planePose(now).lean))));
    expect(of(under.events, "loop")).toEqual([]);
    expect(of(under.events, "waggle")).toHaveLength(1);
    expect(leaned).toBeGreaterThan(0.2);
  });
});

describe("the plane on any phone", () => {
  it("flies the same way at thirty pictures a second as at a hundred and forty-four", () => {
    const hands = (t: number): PlaneInput => ({ steer: Math.sin(t * 0.9), throttle: t % 5 < 2 ? 1 : 0, brake: t % 5 > 3.4 ? 1 : 0, hop: t > 6 && t < 6.2 });
    const wood = meadow({ rounds: [tree(10, 40), tower(-12, 70)] });
    const at = (fps: number) => fly(waiting(), 14, hands, wood, 1 / fps).plane;
    const steady = at(60);
    for (const fps of [30, 45, 90, 144]) {
      const other = at(fps);
      expect(Math.hypot(other.x - steady.x, other.z - steady.z), `${fps}`).toBeLessThan(1.6);
      expect(Math.abs(other.y - steady.y), `${fps}`).toBeLessThan(0.6);
    }
  });

  it("flies just the same way on a phone that manages only ten or twenty pictures a second", () => {
    const wood = meadow({ rounds: [tree(6, 40), tower(-12, 70)] });
    for (const hands of [{ ...UP, steer: 0.7 }, { ...DOWN, steer: -0.4 }, { ...UP, hop: true }]) {
      const at = (fps: number) => fly(waiting({ speed: 6 }), 9, hands, wood, 1 / fps).plane;
      const steady = at(60);
      for (const fps of [10, 20, 30]) {
        const other = at(fps);
        for (const what of ["x", "y", "z", "speed", "yaw"] as const) expect(other[what], `${what} at ${fps}`).toBeCloseTo(steady[what], 6);
      }
    }
  });

  it("makes up no more than a moment of a long pause", () => {
    for (const pause of [0.5, 4, 30]) {
      const { plane } = stepPlane(aloft(), NONE, pause, meadow());
      expect(Math.hypot(plane.x, plane.z)).toBeCloseTo(PLANE.cruise * 0.1, 6);
    }
  });
});

describe("a child who presses anything at all", () => {
  it("never flies into anything, never stands still in the air, and never leaves the sky", () => {
    const rng = createRng(20261224);
    const hill = (x: number, z: number) => 6 * Math.exp(-(((x + 60) ** 2 + (z - 40) ** 2) / 300)) + 4 * Math.exp(-(((x - 50) ** 2 + (z + 60) ** 2) / 200));
    const rounds: AirRound[] = [
      ...Array.from({ length: 60 }, () => {
        const [x, z] = [randRange(rng, -90, 90), randRange(rng, -90, 90)];
        return tree(x, z, { radius: randRange(rng, 1.4, 2.8), top: hill(x, z) + randRange(rng, 5, 9) });
      }),
      ...[[15, 40], [23, 37], [-62, 48], [80, 70], [70, 20]].map(([x, z], i) => tower(x, z, { radius: [3.4, 0.5, 5.2, 3, 3.2][i], top: hill(x, z) + [13, 22, 13, 14, 16][i] })),
    ].filter((r) => Math.abs(r.z) > 14 || Math.abs(r.x) > 60);
    const hall: Hall = { x: 30, z: 0, halfLength: 9, radius: 8.5, thick: 0.35, floor: 0 };
    const sky = meadow({
      top: hill,
      roads: { ...meadow().roads, support: hill, ground: hill, obstacles: rounds.map((r) => ({ x: r.x, z: r.z, reach: 0.8 })) },
      flat: (x, z) => hill(x, z) < 0.05 && rounds.every((r) => Math.hypot(r.x - x, r.z - z) > r.radius + 2.6) && Math.abs(Math.abs(z) - 8.5) > 2.6,
      rounds,
      halls: [hall],
    });
    let landings = 0;
    const wrong: string[] = [];
    for (let flight = 0; flight < 260 && wrong.length < 5; flight++) {
      let hands: PlaneInput = NONE;
      let until = 0;
      const start = aloft({ x: randRange(rng, -100, 100), z: randRange(rng, -100, 100), y: 26, yaw: randRange(rng, -3.1, 3.1) });
      const steady = flight % 5;
      const { events } = fly(start, 24, (t) => {
        if (t < until) return hands;
        until = t + randRange(rng, 0.1, steady === 0 ? 6 : 2);
        hands = { steer: [-1, 0, 1, randRange(rng, -1, 1)][Math.floor(rng() * 4)], throttle: rng() < 0.3 ? 1 : 0, brake: rng() < (steady === 1 ? 0.9 : 0.45) ? 1 : 0, hop: rng() < 0.15 };
        return hands;
      }, sky, STEP, (now, before, t) => {
        const say = (what: string) => wrong.push(`flight ${flight}, ${t.toFixed(2)} s, at ${now.x.toFixed(1)}, ${now.y.toFixed(1)}, ${now.z.toFixed(1)}: ${what}`);
        if (now.y - hill(now.x, now.z) < -1e-6) say("in the ground");
        if (Math.hypot(now.x, now.z) > 165 || now.y > 45) say("out of the sky");
        if (!now.airborne) return;
        if (now.speed <= 6) say(`only ${now.speed}`);
        for (const r of rounds) if (now.y < r.top - 0.3 && Math.hypot(now.x - r.x, now.z - r.z) < r.radius + 0.7) say(`in the thing at ${r.x.toFixed(1)}, ${r.z.toFixed(1)}`);
        if (Math.abs(now.x - hall.x) < hall.halfLength - 0.2 && Math.hypot(now.z, now.y + 0.9) > hall.radius - 1 && Math.hypot(now.z, now.y) < hall.radius) say("in the wall of the hall");
        // And she never jumps: every moment is a small step on from the one before.
        if (before.airborne && Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z) > 0.75) say(`jumped from ${before.x.toFixed(2)}, ${before.y.toFixed(2)}, ${before.z.toFixed(2)}`);
      });
      landings += of(events, "land").length;
    }
    expect(wrong).toEqual([]);
    expect(landings).toBeGreaterThan(60);
  });
});

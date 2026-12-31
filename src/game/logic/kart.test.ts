import { describe, expect, it } from "vitest";
import { KART, IDLE, flightDistance, halting, meetKarts, parkedKart, pressingOn, riderCentre, stepKart, type Kart, type KartEvent, type KartInput, type KartWorld } from "./kart";

/** Level road with nothing on it, unless told otherwise. */
function world(over: Partial<KartWorld> = {}): KartWorld {
  return { support: () => 0, ground: () => 0, surface: () => "road", deepWater: -0.75, obstacles: [], ...over };
}

const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
const STOP: KartInput = { steer: 0, throttle: 0, brake: 1 };

/** Drives for a while, a frame at a time, and tells everything that happened. */
function drive(kart: Kart, input: KartInput, seconds: number, where: KartWorld = world(), fps = 60): { kart: Kart; events: KartEvent[]; path: Kart[] } {
  const events: KartEvent[] = [];
  const path: Kart[] = [];
  let now = kart;
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    const step = stepKart(now, input, 1 / fps, where);
    now = step.kart;
    events.push(...step.events);
    path.push(now);
  }
  return { kart: now, events, path };
}

/** A kart at the middle of the world, pointing south (+z), standing still. */
const start = (over: Partial<Kart> = {}): Kart => ({ ...parkedKart({ x: 0, z: 0, yaw: 0 }, world()), ...over });

describe("a parked kart", () => {
  it("stands on the ground where it is put, pointing the way it is told, and stays there", () => {
    const hill = world({ support: () => 2.5, ground: () => 2.5 });
    const kart = parkedKart({ x: 3, z: -4, yaw: 1.2 }, hill);
    expect(kart).toMatchObject({ x: 3, y: 2.5, z: -4, yaw: 1.2, speed: 0, airborne: false });
    const later = drive(kart, IDLE, 2, hill);
    expect(later.kart).toEqual(kart);
    expect(later.events).toEqual([]);
  });

  it("carries Milo with the middle of his body as high above the wheels as when he stands", () => {
    const kart = start({ x: 2, y: 3, z: 5 });
    expect(riderCentre(kart)).toEqual({ x: 2, y: 3 + KART.seat, z: 5 });
    expect(KART.seat).toBeGreaterThan(0.4);
    expect(KART.seat).toBeLessThan(0.9);
  });
});

describe("the go pedal", () => {
  it("speeds the kart up the way it points", () => {
    const south = drive(start(), GO, 1).kart;
    expect(south.speed).toBeCloseTo(KART.accel, 1);
    expect(south.z).toBeGreaterThan(3);
    expect(Math.abs(south.x)).toBeLessThan(1e-9);
    // Pointing east, it goes east.
    const east = drive(start({ yaw: Math.PI / 2 }), GO, 1).kart;
    expect(east.x).toBeCloseTo(south.z, 6);
    expect(Math.abs(east.z)).toBeLessThan(1e-6);
  });

  it("never takes the kart past its top speed on the road", () => {
    const { path } = drive(start(), GO, 6);
    for (const kart of path) expect(kart.speed).toBeLessThanOrEqual(KART.top + 1e-9);
    expect(path[path.length - 1].speed).toBeCloseTo(KART.top, 6);
    // It is at full speed within three seconds: quick enough to feel like a racing kart.
    expect(path[3 * 60].speed).toBeCloseTo(KART.top, 6);
  });

  it("goes as fast as the pedal is pressed: half way down for half the speed", () => {
    const half = drive(start(), { steer: 0, throttle: 0.5, brake: 0 }, 6).kart;
    expect(half.speed).toBeCloseTo(KART.top / 2, 1);
  });
});

describe("letting go and braking", () => {
  it("rolls to a gentle stop when both pedals are let go, and stays stopped", () => {
    const rolling = start({ speed: KART.top });
    const { path } = drive(rolling, IDLE, 8);
    expect(path[59].speed).toBeLessThan(KART.top);
    expect(path[59].speed).toBeGreaterThan(KART.top - KART.coast - 0.5);
    const last = path[path.length - 1];
    expect(last.speed).toBe(0);
    expect(path[path.length - 60].z).toBe(last.z);
  });

  it("stops far sooner on the brake than by rolling", () => {
    const rolled = drive(start({ speed: KART.top }), IDLE, 10).kart.z;
    const braked = drive(start({ speed: KART.top }), STOP, 0.9);
    const stoppedAt = braked.path.find((kart) => kart.speed <= 0)!;
    expect(stoppedAt).toBeDefined();
    expect(stoppedAt.z).toBeLessThan(rolled / 3);
    // From top speed the kart stops in a little more than its own stopping distance.
    expect(stoppedAt.z).toBeLessThan((KART.top * KART.top) / (2 * KART.brake) + 0.6);
  });

  it("lets the brake win when both pedals are pressed, so squeezing everything is always safe", () => {
    const both = drive(start({ speed: 10 }), { steer: 0, throttle: 1, brake: 1 }, 0.3).kart;
    expect(both.speed).toBeLessThan(10 - KART.brake * 0.3 + 0.5);
  });
});

describe("reversing", () => {
  it("backs up when the brake is held at a standstill, slowly", () => {
    const { path } = drive(start(), STOP, 4);
    const last = path[path.length - 1];
    expect(last.speed).toBeCloseTo(-KART.reverseTop, 6);
    expect(last.z).toBeLessThan(-8);
    for (const kart of path) expect(kart.speed).toBeGreaterThanOrEqual(-KART.reverseTop - 1e-9);
    expect(KART.reverseTop).toBeLessThan(KART.top / 3);
  });

  it("comes to a stop before it backs up: braking from a drive never flips straight into reverse", () => {
    const { path } = drive(start({ speed: 6 }), STOP, 0.6);
    const stopped = path.findIndex((kart) => kart.speed <= 0);
    expect(stopped).toBeGreaterThan(5);
    // It waits a moment at a standstill before it starts to go backwards: long enough to feel, never a bother.
    expect(KART.reverseWait).toBeGreaterThan(0.15);
    expect(KART.reverseWait).toBeLessThan(0.5);
    const waits = Math.round(KART.reverseWait * 60);
    for (let i = stopped; i < stopped + waits - 1; i++) expect(path[i].speed, `frame ${i}`).toBe(0);
    expect(drive(path[stopped], STOP, 1.5).kart.speed).toBeLessThan(-1);
  });

  it("stops backing up and drives off forwards when the go pedal is pressed", () => {
    const backing = start({ speed: -KART.reverseTop });
    const { path } = drive(backing, GO, 2);
    expect(path[2].speed).toBeGreaterThan(-KART.reverseTop);
    expect(path[path.length - 1].speed).toBeGreaterThan(5);
    // It rolls back a little way first, never a jolt.
    expect(Math.min(...path.map((kart) => kart.z))).toBeLessThan(-0.2);
  });

  it("rolls to a stop from reverse when the pedals are let go", () => {
    const last = drive(start({ speed: -KART.reverseTop }), IDLE, 4).kart;
    expect(last.speed).toBe(0);
  });
});

describe("steering", () => {
  const RIGHT: KartInput = { steer: 1, throttle: 1, brake: 0 };
  const LEFT: KartInput = { steer: -1, throttle: 1, brake: 0 };

  it("does not turn a kart that is standing still", () => {
    const kart = drive(start(), { steer: 1, throttle: 0, brake: 0 }, 2).kart;
    expect(kart.yaw).toBe(0);
    expect(kart.x).toBe(0);
  });

  it("turns to the right of the way the kart is going, and to the left", () => {
    // Going south, the right hand is to the west: smaller x.
    const right = drive(start(), RIGHT, 1.5).kart;
    expect(right.x).toBeLessThan(-1);
    const left = drive(start(), LEFT, 1.5).kart;
    expect(left.x).toBeCloseTo(-right.x, 6);
    expect(left.z).toBeCloseTo(right.z, 6);
    // Going north, the right hand is to the east.
    const north = drive(start({ yaw: Math.PI }), RIGHT, 1.5).kart;
    expect(north.x).toBeGreaterThan(1);
  });

  it("turns the wheels smoothly: a tap does not jerk the kart round", () => {
    const rolling = start({ speed: 8 });
    const tap = stepKart(rolling, RIGHT, 1 / 60, world()).kart;
    expect(tap.steer).toBeGreaterThan(0);
    expect(tap.steer).toBeLessThan(0.5);
    expect(drive(rolling, RIGHT, 0.5).kart.steer).toBeCloseTo(1, 6);
    // And they straighten again by themselves.
    expect(drive({ ...rolling, steer: 1 }, GO, 0.5).kart.steer).toBeCloseTo(0, 6);
  });

  /** The radius of the circle a kart drives when held at a speed with the wheels turned all the way. */
  function turningRadius(speed: number): number {
    const held = (kart: Kart): Kart => ({ ...kart, speed });
    let kart = start({ speed, steer: 1 });
    let turned = 0;
    let travelled = 0;
    for (let i = 0; i < 120; i++) {
      const next = held(stepKart(kart, { steer: 1, throttle: 0, brake: 0 }, 1 / 60, world()).kart);
      turned += Math.abs(next.yaw - kart.yaw);
      travelled += Math.hypot(next.x - kart.x, next.z - kart.z);
      kart = next;
    }
    return travelled / turned;
  }

  it("turns tighter the slower the kart goes, so braking for a bend really helps", () => {
    const fast = turningRadius(KART.top);
    const medium = turningRadius(10);
    const slow = turningRadius(5);
    expect(slow).toBeLessThan(medium);
    expect(medium).toBeLessThan(fast);
    // Flat out it cannot follow the hairpin of the canyon's circuit (11 to its middle, 16 to its outside edge)
    // without running wide, and at an easy pace it turns well inside it.
    expect(fast).toBeGreaterThan(12.5);
    expect(fast).toBeLessThan(16);
    expect(medium).toBeLessThan(8);
    expect(slow).toBeLessThan(3.5);
  });

  it("swings the back of the kart to the side it is steered when reversing, like a real car", () => {
    const backing: KartInput = { steer: 1, throttle: 0, brake: 1 };
    const kart = drive(start({ speed: -KART.reverseTop }), backing, 0.6).kart;
    // Facing south and backing north, its right is still the west.
    expect(kart.z).toBeLessThan(-1);
    expect(kart.x).toBeLessThan(-0.3);
  });

  it("keeps the heading between minus a half turn and a half turn however long it circles", () => {
    const { path } = drive(start({ speed: 6 }), RIGHT, 20);
    for (const kart of path) {
      expect(kart.yaw).toBeGreaterThanOrEqual(-Math.PI);
      expect(kart.yaw).toBeLessThanOrEqual(Math.PI);
    }
  });
});

describe("what is under the wheels", () => {
  const sand = world({ surface: () => "sand" });
  const pool = world({ surface: () => "water" });

  it("is slower on sand than on the road, and slower still in shallow water", () => {
    const onSand = drive(start(), GO, 6, sand).kart.speed;
    const inWater = drive(start(), GO, 6, pool).kart.speed;
    expect(onSand).toBeCloseTo(KART.top * KART.sandShare, 6);
    expect(inWater).toBeCloseTo(KART.top * KART.waterShare, 6);
    expect(KART.sandShare).toBeLessThan(0.8);
    expect(KART.sandShare).toBeGreaterThan(0.5);
    expect(KART.waterShare).toBeLessThan(KART.sandShare);
    // Never to a standstill: a kart that leaves the road can always drive back onto it.
    expect(inWater).toBeGreaterThan(3);
  });

  it("slows down quickly but not at once when it runs off the road at speed", () => {
    // Road to the north of z = 10, sand beyond.
    const edge = world({ surface: (_x, z) => (z < 10 ? "road" : "sand") });
    const { path } = drive(start({ z: 9.9, speed: KART.top }), GO, 2, edge);
    expect(path[5].speed).toBeGreaterThan(KART.top * KART.sandShare + 2);
    expect(path[5].speed).toBeLessThan(KART.top);
    expect(path[path.length - 1].speed).toBeCloseTo(KART.top * KART.sandShare, 6);
  });

  it("is turned back by deep water with a splash, and can back out of it", () => {
    // The sea bed drops away south of z = 10: knee-deep at 12, far too deep by 14.
    const shore = world({ ground: (_x, z) => (z < 10 ? 0 : -(z - 10) * 0.5), surface: (_x, z) => (z < 10 ? "sand" : "water") });
    const { kart, events, path } = drive(start({ z: 5, speed: 8 }), GO, 4, shore);
    for (const at of path) expect(shore.ground(at.x, at.z)).toBeGreaterThanOrEqual(shore.deepWater);
    expect(events.some((event) => event.type === "splash")).toBe(true);
    expect(kart.z).toBeGreaterThan(10);
    const out = drive(kart, STOP, 3, shore).kart;
    expect(out.z).toBeLessThan(kart.z - 3);
  });

  it("splashes once however long it is pressed against the water, and again when it comes back to it later", () => {
    const shore = world({ ground: (_x, z) => (z < 10 ? 0 : -(z - 10) * 0.5), surface: (_x, z) => (z < 10 ? "sand" : "water") });
    const wet = (events: KartEvent[]) => events.filter((event) => event.type === "splash").length;
    for (const yaw of [0, 0.5, 1.2]) {
      const pressed = drive(start({ z: 5, speed: 8, yaw }), GO, 12, shore);
      expect(wet(pressed.events), `turned ${yaw}`).toBe(1);
      // Off it for longer than it stays quiet, and at it again.
      const off = drive(pressed.kart, STOP, KART.splashPause + 1, shore);
      expect(wet(off.events)).toBe(0);
      expect(wet(drive(off.kart, GO, 4, shore).events), `turned ${yaw}, again`).toBe(1);
    }
    // Let down to it as slowly as a kart can go, it makes no splash at all.
    const slow = drive(start({ z: 12.7, speed: 0 }), { ...GO, throttle: 0.03 }, 6, shore);
    expect(wet(slow.events)).toBe(0);
  });
});

describe("bumping into things", () => {
  const cactus = { x: 0, z: 10, reach: 1 };
  const withCactus = world({ obstacles: [cactus] });
  const gap = (kart: Kart) => Math.hypot(kart.x - cactus.x, kart.z - cactus.z) - cactus.reach - KART.radius;

  it("never drives into something round and solid: it bumps off it softly", () => {
    const { kart, events, path } = drive(start(), GO, 3, withCactus);
    for (const at of path) expect(gap(at)).toBeGreaterThan(-1e-6);
    const bumps = events.filter((event) => event.type === "bump");
    expect(bumps.length).toBeGreaterThanOrEqual(1);
    // The first bump tells how hard it was, for the sound of it.
    expect(bumps[0]).toMatchObject({ type: "bump" });
    expect((bumps[0] as Extract<KartEvent, { type: "bump" }>).speed).toBeGreaterThan(5);
    // It is held there, pushing against the cactus, going nowhere fast.
    expect(kart.speed).toBeLessThan(2);
    expect(kart.z).toBeLessThan(cactus.z);
  });

  it("can always get away again: backwards, or by steering round", () => {
    const stuck = drive(start(), GO, 3, withCactus).kart;
    const backed = drive(stuck, STOP, 2, withCactus).kart;
    expect(backed.z).toBeLessThan(stuck.z - 2);
    // Steering against it, the kart slides round and carries on south.
    const round = drive(stuck, { steer: 1, throttle: 1, brake: 0 }, 4, withCactus);
    for (const at of round.path) expect(gap(at)).toBeGreaterThan(-1e-6);
    expect(Math.hypot(round.kart.x, round.kart.z - cactus.z)).toBeGreaterThan(5);
  });

  it("keeps most of its speed when it only brushes past something", () => {
    // Its middle passes just inside the reach of the cactus: a glancing touch.
    const brushing = start({ x: cactus.reach + KART.radius - 0.15, speed: 12 });
    const { kart, events, path } = drive(brushing, GO, 1.5, withCactus);
    for (const at of path) expect(gap(at)).toBeGreaterThan(-1e-6);
    expect(events.some((event) => event.type === "bump")).toBe(true);
    expect(kart.z).toBeGreaterThan(cactus.z + 3);
    expect(Math.min(...path.map((at) => at.speed))).toBeGreaterThan(8);
  });

  it("stops against it within a moment when no foot is down: only a kart that presses on keeps a crawl", () => {
    // Rolling at the cactus with the pedals let go, from just short of it.
    const rolling = start({ z: cactus.z - cactus.reach - KART.radius - 0.2, speed: 6 });
    const { kart, events } = drive(rolling, IDLE, 0.25, withCactus);
    expect(events.filter((event) => event.type === "bump")).toHaveLength(1);
    expect(kart.speed).toBe(0);
    // The same with a foot on the go pedal: held at a crawl, to steer away with.
    expect(drive(rolling, GO, 0.25, withCactus).kart.speed).toBeCloseTo(KART.crawl, 6);
  });

  it("says nothing when nothing is touched", () => {
    const clear = start({ x: 6 });
    expect(drive(clear, GO, 3, withCactus).events).toEqual([]);
  });

  it("bumps only once for one long push, not once a frame", () => {
    const { events } = drive(start(), GO, 4, withCactus);
    expect(events.filter((event) => event.type === "bump").length).toBeLessThanOrEqual(2);
  });

  it("is moved out of the way by something that rolls into it from behind", () => {
    // Another kart, say, that has come to overlap this one.
    const pushed = stepKart(start(), IDLE, 1 / 60, world({ obstacles: [{ x: 0, z: -0.8, reach: KART.radius }] })).kart;
    expect(pushed.z).toBeGreaterThan(0.5);
  });

  /** Posts dotted over the ground well away from the middle of the world, none of them within reach of the others. */
  const farPosts = (count: number) => {
    const posts = [];
    for (let i = 0; i < count; i++) {
      const turn = (i * 2.399963) % (2 * Math.PI);
      const away = 40 + (i % 17) * 6;
      posts.push({ x: Math.cos(turn) * away, z: Math.sin(turn) * away, reach: 0.3 + (i % 5) * 0.2 });
    }
    return posts;
  };

  it("bumps into one thing among hundreds just as it does into that thing alone", () => {
    const many = world({ obstacles: [...farPosts(150), cactus, ...farPosts(150)] });
    for (const input of [GO, { steer: 0.6, throttle: 1, brake: 0 }, STOP]) {
      const alone = drive(start(), input, 4, withCactus);
      expect(drive(start(), input, 4, many)).toEqual(alone);
    }
    // And when it starts right on top of something big, and is pushed a long way out of it at once.
    const boulder = { x: 0.3, z: 0.2, reach: 6 };
    expect(drive(start(), GO, 2, world({ obstacles: [...farPosts(200), boulder] }))).toEqual(drive(start(), GO, 2, world({ obstacles: [boulder] })));
    // Pushed out of something big onto something else, a long way from where it started.
    const pushedOnto = [{ x: 0.5, z: 0, reach: 6 }, { x: -7.5, z: 0.1, reach: 0.3 }];
    const onto = drive(start(), GO, 2, world({ obstacles: pushedOnto }));
    expect(Math.hypot(onto.path[0].x + 7.5, onto.path[0].z - 0.1)).toBeCloseTo(0.3 + KART.radius, 6);
    expect(drive(start(), GO, 2, world({ obstacles: [...farPosts(200), ...pushedOnto] }))).toEqual(onto);
  });

  it("never ends up inside anything in a crowd of things, wherever it is driven", () => {
    // A grid of posts with room for a kart between any two.
    const posts = [];
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) if (i !== 0 || j !== 0) posts.push({ x: i * 6 + (j % 3) * 0.7, z: j * 6 + (i % 2) * 0.9, reach: 0.4 + ((i * 7 + j * 3 + 100) % 4) * 0.3 });
    const crowd = world({ obstacles: posts });
    let kart = start();
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let bumps = 0;
    for (let f = 0; f < 60 * 40; f++) {
      const step = stepKart(kart, { steer: random() * 2 - 1, throttle: random() < 0.85 ? 1 : 0, brake: random() < 0.05 ? 1 : 0 }, 1 / 60, crowd);
      kart = step.kart;
      bumps += step.events.filter((event) => event.type === "bump").length;
      for (const post of posts) expect(Math.hypot(kart.x - post.x, kart.z - post.z), `frame ${f}`).toBeGreaterThan(post.reach + KART.radius - 1e-6);
    }
    expect(bumps).toBeGreaterThan(3);
  });

  it("will not climb a step taller than its wheels: a kerb, a podium, the back of the ramp", () => {
    // A wall half a metre high across the road at z = 6.
    const wall = world({ support: (_x, z) => (z >= 6 ? 0.5 : 0) });
    const { kart, events, path } = drive(start(), GO, 3, wall);
    for (const at of path) expect(at.z).toBeLessThan(6);
    expect(events.some((event) => event.type === "bump")).toBe(true);
    expect(drive(kart, STOP, 2, wall).kart.z).toBeLessThan(kart.z - 2);
    expect(KART.climb).toBeLessThan(0.5);
  });
});

describe("in water that is too deep", () => {
  /** A bay that gets deeper all the way out: too deep to go into from z = 5 on. */
  const bay = world({ ground: (_x, z) => -0.15 * z, support: (_x, z) => -0.15 * z });

  it("is let in by nobody, but whoever has come down in it gets out where it is less deep", () => {
    expect(bay.deepWater).toBeGreaterThan(-1.2);
    expect(bay.deepWater).toBeLessThan(-0.6);
    const edge = -bay.deepWater / 0.15;
    expect(drive(start(), GO, 6, bay).kart.z).toBeLessThan(edge + 1e-6);
    // Out of the air: with the nose straight out to sea Go alone is enough, and from any other way the wheel turned to the beach.
    for (const yaw of [0, 1, 2, -0.6, -2.4]) {
      let kart: Kart = start({ z: edge + 1.5, y: 0.5, yaw, speed: 3, airborne: true });
      while (kart.airborne) kart = stepKart(kart, GO, 1 / 60, bay, true).kart;
      const down = kart.z;
      expect(down, `nose at ${yaw}`).toBeGreaterThan(edge);
      for (let t = 0; t < 12; t += 1 / 60) {
        const off = Math.sin(kart.yaw);
        const steer = yaw === 0 || (Math.abs(off) < 0.1 && Math.cos(kart.yaw) < 0) ? 0 : -Math.sign(off);
        kart = stepKart(kart, { ...GO, steer }, 1 / 60, bay, true).kart;
        expect(kart.z, `nose at ${yaw}, ${t.toFixed(1)} s after it came down`).toBeLessThan(down + 0.01);
      }
      expect(kart.z, `nose at ${yaw}`).toBeLessThan(edge);
    }
  });
});

describe("pressing on", () => {
  const BOTH: KartInput = { steer: 0, throttle: 1, brake: 1 };

  it("is a foot on the go pedal alone while the kart goes forwards", () => {
    expect(pressingOn(3, GO)).toBe(true);
    expect(pressingOn(0.01, { throttle: 0.2, brake: 0 })).toBe(true);
  });

  it("is a foot on the brake while the kart backs", () => {
    expect(pressingOn(-3, STOP)).toBe(true);
    expect(pressingOn(-0.01, { throttle: 0, brake: 0.2 })).toBe(true);
    // Both pedals down: backing is still the brake's doing.
    expect(pressingOn(-3, BOTH)).toBe(true);
  });

  it("is not braking, coasting, or both pedals at once while it goes forwards", () => {
    expect(pressingOn(3, STOP)).toBe(false);
    expect(pressingOn(3, IDLE)).toBe(false);
    expect(pressingOn(3, BOTH)).toBe(false);
  });

  it("is not the go pedal while it is still rolling back, nor rolling back with no pedal", () => {
    expect(pressingOn(-3, GO)).toBe(false);
    expect(pressingOn(-3, IDLE)).toBe(false);
  });

  it("is nothing at all for a kart that stands still", () => {
    for (const input of [GO, STOP, BOTH, IDLE]) expect(pressingOn(0, input)).toBe(false);
  });
});

describe("a kart that is being stopped for its driver", () => {
  it("is braked while it goes forwards, and comes to rest about as soon as a kart can", () => {
    expect(halting({ speed: 9 })).toEqual(STOP);
    let kart = start({ speed: KART.top });
    let frames = 0;
    while (kart.speed !== 0 && frames < 600) {
      kart = stepKart(kart, halting(kart), 1 / 60, world()).kart;
      frames++;
    }
    expect(frames / 60).toBeCloseTo(KART.top / KART.brake, 1);
    expect(kart.z).toBeCloseTo((KART.top * KART.top) / (2 * KART.brake), 0);
  });

  it("is given the go pedal while it backs, which stops it without sending it forwards", () => {
    expect(halting({ speed: -2 })).toEqual(GO);
    let kart = start({ speed: -KART.reverseTop });
    const path: number[] = [];
    for (let i = 0; i < 60; i++) {
      kart = stepKart(kart, halting(kart), 1 / 60, world()).kart;
      path.push(kart.speed);
    }
    expect(kart.speed).toBe(0);
    expect(Math.max(...path)).toBe(0);
    expect(path.findIndex((speed) => speed === 0) / 60).toBeCloseTo(KART.reverseTop / KART.brake, 1);
  });

  it("is left alone once it stands, and stays standing", () => {
    expect(halting({ speed: 0 })).toEqual(IDLE);
    expect(halting({ speed: -0 })).toEqual(IDLE);
    const stood = drive(start({ x: 4 }), halting({ speed: 0 }), 3);
    expect(stood.kart).toMatchObject({ x: 4, z: 0, speed: 0 });
  });

  it("never touches the wheel", () => {
    for (const speed of [-5, -0.1, 0, 0.1, 17]) expect(halting({ speed }).steer).toBe(0);
  });
});

describe("hills", () => {
  /** Ground that rises steadily to the south. */
  const slope = (grade: number) => world({ support: (_x, z) => z * grade, ground: (_x, z) => z * grade, surface: () => "sand" });

  it("keeps the wheels on the ground up hill and down", () => {
    const hill = slope(0.3);
    const { path } = drive(start(), GO, 2, hill);
    for (const kart of path) {
      expect(kart.airborne).toBe(false);
      expect(kart.y).toBeCloseTo(hill.support(kart.x, kart.z), 6);
    }
  });

  it("climbs more slowly than it drives on the flat, and never rolls back when let go", () => {
    const flat = drive(start(), GO, 1, slope(0)).kart;
    const climbing = drive(start(), GO, 1, slope(0.45)).kart;
    expect(climbing.speed).toBeLessThan(flat.speed - 1);
    expect(climbing.speed).toBeGreaterThan(2);
    const letGo = drive(climbing, IDLE, 6, slope(0.45));
    expect(letGo.kart.speed).toBe(0);
    for (const kart of letGo.path) expect(kart.speed).toBeGreaterThanOrEqual(0);
    // With no pedal held it is the hill's to stop, however slowly it was going: it rolls less far up one than along the flat.
    const rolling = (grade: number) => drive(start({ speed: KART.crawl }), IDLE, 3, slope(grade)).kart.z;
    expect(rolling(0.45)).toBeLessThan(rolling(0) * 0.6);
  });

  it("can be backed out of, and driven on up, however steep it is: a pedal held down always keeps a crawl", () => {
    for (const grade of [0.6, 1, 1.4]) {
      // Nose down the hill at a standstill, and the brake held.
      const backing = drive(start({ yaw: Math.PI }), STOP, 3, slope(grade)).kart;
      expect(backing.z, `backing up ${grade}`).toBeGreaterThan(3);
      expect(backing.speed, `backing up ${grade}`).toBeLessThanOrEqual(-KART.crawl);
      const going = drive(start(), GO, 3, slope(grade)).kart;
      expect(going.z, `going up ${grade}`).toBeGreaterThan(3);
      // It is the pedal that does it: let go, it stops where it is.
      expect(Math.abs(drive(backing, IDLE, 1, slope(grade)).kart.speed), `let go on ${grade}`).toBe(0);
    }
  });
});

describe("flying off a ramp", () => {
  /** A ramp like the canyon's: it rises 1.1 over 2.5 to a lip at z = 20, with level ground before and after it. */
  const RAMP = { foot: 17.5, lip: 20, height: 1.1 };
  const rise = RAMP.height / (RAMP.lip - RAMP.foot);
  const ramp = world({ support: (_x, z) => (z > RAMP.foot && z <= RAMP.lip ? (z - RAMP.foot) * rise : 0) });
  /** A kart that keeps a steady speed up the ramp. */
  const fly = (speed: number, input: KartInput = IDLE) => {
    const events: KartEvent[] = [];
    const path: Kart[] = [];
    let kart = start({ z: 10, speed });
    for (let i = 0; i < 600; i++) {
      const step = stepKart(kart, kart.airborne ? input : IDLE, 1 / 60, ramp);
      // Held at its speed until it leaves the ground, then left alone.
      kart = step.kart.airborne || events.some((event) => event.type === "takeoff") ? step.kart : { ...step.kart, speed };
      events.push(...step.events);
      path.push(kart);
      if (events.some((event) => event.type === "land")) break;
    }
    return { kart, events, path };
  };

  it("leaves the ground at the lip, sails through the air and comes down again", () => {
    const { events, path } = fly(12);
    expect(events.map((event) => event.type)).toEqual(["takeoff", "land"]);
    const takeoff = events[0] as Extract<KartEvent, { type: "takeoff" }>;
    expect(takeoff.z).toBeGreaterThan(RAMP.lip - 0.3);
    expect(takeoff.z).toBeLessThan(RAMP.lip + 0.3);
    const inAir = path.filter((kart) => kart.airborne);
    expect(inAir.length).toBeGreaterThan(30);
    // It goes on rising after the lip, higher than the ramp itself.
    expect(Math.max(...inAir.map((kart) => kart.y))).toBeGreaterThan(RAMP.height + 0.8);
    const last = path[path.length - 1];
    expect(last.airborne).toBe(false);
    expect(last.y).toBe(0);
  });

  it("flies further the faster it goes, as far as the rule of flight says", () => {
    let before = 0;
    for (const speed of [5, 8, 11, 14, 17]) {
      const { events } = fly(speed);
      const land = events.find((event) => event.type === "land") as Extract<KartEvent, { type: "land" }>;
      expect(land.distance, `at ${speed}`).toBeGreaterThan(before + 2);
      expect(land.distance, `at ${speed}`).toBeCloseTo(land.z - RAMP.lip, 0);
      // The same answer as working it out on paper, to within a wheel's width.
      expect(Math.abs(land.distance - flightDistance(speed, rise, RAMP.height)), `at ${speed}`).toBeLessThan(0.4);
      before = land.distance;
    }
  });

  it("works out a flight on paper: nothing at a standstill, and about four times as far at twice the speed once it is fast", () => {
    expect(flightDistance(0, rise, RAMP.height)).toBe(0);
    const far = flightDistance(16, rise, RAMP.height);
    const near = flightDistance(8, rise, RAMP.height);
    expect(far / near).toBeGreaterThan(3);
    expect(far / near).toBeLessThan(4);
    // Level ground and no ramp: no flight at all.
    expect(flightDistance(10, 0, 0)).toBe(0);
  });

  it("keeps its speed and its heading in the air: the pedals and the wheel do nothing up there", () => {
    const plain = fly(12).kart;
    const fiddled = fly(12, { steer: 1, throttle: 1, brake: 0 }).kart;
    expect(fiddled.x).toBeCloseTo(plain.x, 6);
    expect(fiddled.z).toBeCloseTo(plain.z, 6);
    expect(fiddled.yaw).toBe(0);
    const braked = fly(12, STOP).kart;
    expect(braked.z).toBeCloseTo(plain.z, 6);
  });

  it("floats a little: a long, slow arc that a child can watch", () => {
    const { path } = fly(14);
    const airTime = path.filter((kart) => kart.airborne).length / 60;
    expect(airTime).toBeGreaterThan(1.2);
    expect(airTime).toBeLessThan(2.6);
    expect(KART.gravity).toBeLessThan(12);
  });

  it("rolls up a kerb, or up the side of a ramp, and is not thrown into the air by it, however short the moments are", () => {
    for (const high of [0.05, 0.12, 0.2, 0.34]) {
      const kerb = world({ support: (_x, z) => (z > 10 ? high : 0) });
      for (const dt of [1 / 30, 1 / 60, 1 / 90, 1 / 120, 0.017, 0.0167, 0.01668]) {
        for (const speed of [4, 9, KART.top]) {
          let kart = start({ speed });
          let top = 0;
          for (let t = 0; t < 3.2; t += dt) {
            kart = { ...stepKart(kart, IDLE, dt, kerb).kart, speed };
            top = Math.max(top, kart.y);
          }
          expect(kart.z).toBeGreaterThan(11);
          expect(top, `up ${high} m at ${speed}, ${(dt * 1000).toFixed(2)} ms at a time`).toBeLessThan(high + 0.05);
        }
      }
    }
  });

  it("rises and falls with the ground: down a bank, and no more once that is behind it", () => {
    const bank = world({ support: (_x, z) => Math.max(0, 5 - z) * 0.6 });
    const { path } = drive(start({ y: 3, speed: 10 }), IDLE, 0.8, bank);
    for (const at of path.slice(1)) if (at.z < 5) expect(at.lift).toBeCloseTo(-0.6 * at.speed, 6);
    expect(path[path.length - 1].z).toBeGreaterThan(5.5);
    // The very first moment on level ground.
    expect(stepKart(start({ speed: 10, lift: -6 }), IDLE, 1 / 60, world()).kart.lift).toBe(0);
  });

  it("does not take off over a gentle bump in the ground", () => {
    const bumpy = world({ support: (_x, z) => Math.sin(z * 0.6) * 0.25 });
    const { events, path } = drive(start({ speed: KART.top }), GO, 3, bumpy);
    expect(events).toEqual([]);
    for (const kart of path) expect(kart.airborne).toBe(false);
  });
});

describe("time", () => {
  it("comes out the same whether a moment is taken in one go or in small steps", () => {
    const input: KartInput = { steer: 0.6, throttle: 1, brake: 0 };
    const oneGo = stepKart(start({ speed: 6 }), input, 0.08, world()).kart;
    const small = drive(start({ speed: 6 }), input, 0.08, world(), 240).kart;
    expect(oneGo.x).toBeCloseTo(small.x, 1);
    expect(oneGo.z).toBeCloseTo(small.z, 1);
    expect(oneGo.yaw).toBeCloseTo(small.yaw, 1);
  });

  it("does not leap ahead after a long pause, when the game was in the background", () => {
    const kart = stepKart(start({ speed: KART.top }), GO, 30, world()).kart;
    expect(kart.z).toBeLessThan(KART.top * 0.2);
  });

  it("stands still for no time at all", () => {
    const kart = start({ speed: 9 });
    expect(stepKart(kart, GO, 0, world())).toEqual({ kart, events: [] });
  });
});

describe("two karts that touch", () => {
  /** How far apart the middles of two karts are when their bumpers just meet. */
  const APART = KART.radius * 2;
  const DT = 1 / 60;
  /** A kart heading east at a speed. */
  const east = (x: number, z: number, speed: number, over: Partial<Kart> = {}): Kart => start({ x, z, yaw: Math.PI / 2, speed, ...over });
  const gap = (a: Kart, b: Kart) => Math.hypot(b.x - a.x, b.z - a.z);

  it("do not, while there is any room between them", () => {
    expect(meetKarts(east(0, 0, 10), east(APART + 0.01, 0, 3), DT, true)).toBeNull();
    expect(meetKarts(east(0, 0, 10), east(APART, 0, 3), DT, true)).toBeNull();
    expect(meetKarts(east(0, 0, 10), east(0, APART + 0.01, 3), DT, true)).toBeNull();
  });

  it("come apart again, and the one that ran into the other is the one put back", () => {
    const behind = east(0, 0, 17);
    const ahead = east(APART - 0.1, 0, 13);
    const met = meetKarts(behind, ahead, DT, true)!;
    expect(met.b.x).toBe(ahead.x);
    expect(met.b.z).toBe(ahead.z);
    expect(met.a.x).toBeCloseTo(-0.1, 9);
    expect(gap(met.a, met.b)).toBeCloseTo(APART, 9);
  });

  it("are slowed by how fast they were closing, not by how fast they were going", () => {
    const met = meetKarts(east(0, 0, 17), east(APART - 0.05, 0, 13), DT, true)!;
    expect(met.closing).toBeCloseTo(4, 9);
    // It keeps a little of the four metres a second it was catching up by, as it would off anything else, and rubs a little more away.
    expect(met.a.speed).toBeCloseTo(13 + 4 * KART.bumpKeep - KART.scrub * DT, 9);
    // The kart in front is neither pushed on nor slowed.
    expect(met.b.speed).toBe(13);
  });

  it("tells where they touched: half way between the two", () => {
    const met = meetKarts(east(0, 0, 17), east(APART - 0.1, 0, 13), DT, true)!;
    expect(met.x).toBeCloseTo((met.a.x + met.b.x) / 2, 9);
    expect(met.z).toBeCloseTo(0, 9);
  });

  it("come out the same whichever of the two is named first", () => {
    const behind = east(0, 0.4, 17);
    const ahead = east(APART - 0.3, 0, 13, { yaw: 1.2 });
    const one = meetKarts(behind, ahead, DT, true)!;
    const other = meetKarts(ahead, behind, DT, true)!;
    expect(other.closing).toBeCloseTo(one.closing, 12);
    for (const key of ["x", "z", "speed"] as const) {
      expect(other.a[key], key).toBeCloseTo(one.b[key], 12);
      expect(other.b[key], key).toBeCloseTo(one.a[key], 12);
    }
  });

  it("never shunt a kart that is standing still, whichever side it is run into from", () => {
    const parked = east(0, 0, 0);
    for (let turn = 0; turn < 8; turn++) {
      // A kart driving straight at the parked one from each point of the compass.
      const yaw = (turn * Math.PI) / 4;
      const from = start({ x: -Math.sin(yaw) * (APART - 0.2), z: -Math.cos(yaw) * (APART - 0.2), yaw, speed: 9 });
      const met = meetKarts(from, parked, DT, true)!;
      // Not so much as a new kart just like it: the very same one.
      expect(met.b, `from ${turn}`).toBe(parked);
      expect(gap(met.a, met.b), `from ${turn}`).toBeCloseTo(APART, 9);
      expect(met.a.speed, `from ${turn}`).toBeLessThan(9 * KART.bumpKeep + 1e-9);
      expect(met.a.speed, `from ${turn}`).toBeGreaterThanOrEqual(0);
    }
  });

  it("never shunt a kart that is driving away, however fast the one behind comes", () => {
    const ahead = east(APART - 0.3, 0, 5);
    const met = meetKarts(east(0, 0, 17), ahead, DT, true)!;
    expect(met.b).toBe(ahead);
    // And the one behind is never slowed to less than the pace of the one it ran into.
    expect(met.a.speed).toBeGreaterThanOrEqual(5);
    expect(met.a.speed).toBeLessThan(17);
  });

  it("slow a kart that only just catches the one in front to its pace, and no lower", () => {
    const met = meetKarts(east(0, 0, 10), east(APART - 0.05, 0, 9), DT, true)!;
    expect(met.closing).toBeCloseTo(1, 9);
    expect(met.a.speed).toBeCloseTo(9, 9);
    expect(met.b.speed).toBe(9);
  });

  it("know which of the two is pressing on, whichever is named first", () => {
    const rolling = east(0, 0, KART.crawl + 0.1);
    const parked = east(APART - 0.1, 0, 0);
    // Pressing on, it is held at a crawl; not pressing, it is slowed as far as a moment allows.
    expect(meetKarts(rolling, parked, DT, false, [true, false])!.a.speed).toBeCloseTo(KART.crawl, 9);
    expect(meetKarts(parked, rolling, DT, false, [false, true])!.b.speed).toBeCloseTo(KART.crawl, 9);
    expect(meetKarts(rolling, parked, DT, false, [false, true])!.a.speed).toBeCloseTo(KART.crawl + 0.1 - KART.scrub * DT, 9);
    expect(meetKarts(parked, rolling, DT, false, [true, false])!.b.speed).toBeCloseTo(KART.crawl + 0.1 - KART.scrub * DT, 9);
  });

  it("are put apart along the way the first points, when one is set down right on top of the other", () => {
    const rolling = east(3, 2, 5);
    const parked = east(3, 2, 0);
    const met = meetKarts(rolling, parked, DT, true)!;
    expect(met.b).toBe(parked);
    expect(met.a.x).toBeCloseTo(3 - APART, 9);
    expect(met.a.z).toBeCloseTo(2, 9);
    expect(met.closing).toBeCloseTo(5, 9);
  });

  it("bump once for one long push: after the first touch only a little speed is rubbed away each moment", () => {
    const first = meetKarts(east(0, 0, 17), east(APART - 0.05, 0, 13), DT, true)!;
    const later = meetKarts(east(0, 0, 17), east(APART - 0.05, 0, 13), DT, false)!;
    expect(later.a.speed).toBeCloseTo(17 - KART.scrub * DT, 9);
    expect(later.a.speed).toBeGreaterThan(first.a.speed + 2);
  });

  it("share the way back between them when both were coming at each other", () => {
    const one = east(0, 0, 9);
    const other = east(APART - 0.4, 0, 3, { yaw: -Math.PI / 2 });
    const met = meetKarts(one, other, DT, true)!;
    expect(met.closing).toBeCloseTo(12, 9);
    // Three quarters of the closing was the first kart's doing, so it goes back three quarters of the way.
    expect(met.a.x).toBeCloseTo(-0.3, 9);
    expect(met.b.x).toBeCloseTo(APART - 0.4 + 0.1, 9);
    expect(met.a.speed).toBeLessThan(9 * KART.bumpKeep + 1e-9);
    expect(met.b.speed).toBeLessThan(3 * KART.bumpKeep + 1e-9);
    expect(met.b.speed).toBeGreaterThanOrEqual(0);
  });

  it("stop nose to nose when two meet head on and nobody presses on", () => {
    let a = east(0, 0, 8);
    let b = east(APART + 1, 0, 8, { yaw: -Math.PI / 2 });
    let touching = false;
    const flat = world();
    for (let frame = 0; frame < 120; frame++) {
      a = stepKart(a, IDLE, DT, flat).kart;
      b = stepKart(b, IDLE, DT, flat).kart;
      const met = meetKarts(a, b, DT, !touching);
      touching = met !== null;
      if (met) ({ a, b } = met);
    }
    expect(a.speed).toBe(0);
    expect(b.speed).toBe(0);
    expect(gap(a, b)).toBeGreaterThanOrEqual(APART - 1e-9);
    // Each gave way as much as the other: they meet in the middle.
    expect(a.x + b.x).toBeCloseTo(APART + 1, 6);
  });

  it("cost very little when one only leans on the side of the other", () => {
    // Side by side, both heading east, the first steering a touch towards the second.
    const leaning = east(0, 0, 12, { yaw: Math.PI / 2 - 0.15 });
    const beside = east(0.2, APART - 0.05, 12);
    const met = meetKarts(leaning, beside, DT, true)!;
    expect(met.b).toEqual(beside);
    expect(met.a.speed).toBeGreaterThan(12 * 0.95);
    expect(met.a.speed).toBeLessThan(12);
    // It is slid sideways out of the way rather than held back.
    expect(met.a.z).toBeLessThan(leaning.z - 0.03);
    expect(Math.abs(met.a.x - leaning.x)).toBeLessThan(0.02);
  });

  it("keep a crawl when one presses on against the other, so it can always steer round", () => {
    const parked = east(APART + 0.5, 0, 0);
    let kart = east(0, 0, 0);
    let touching = false;
    const flat = world();
    let slowest = Infinity;
    let clear = -1;
    for (let frame = 0; frame < 6 * 60 && clear < 0; frame++) {
      // Go, and after two seconds of pushing, the wheel hard over to the right.
      kart = stepKart(kart, { steer: frame < 120 ? 0 : 1, throttle: 1, brake: 0 }, DT, flat).kart;
      const met = meetKarts(kart, parked, DT, !touching, [true, false]);
      touching = met !== null;
      if (met) {
        kart = met.a;
        expect(met.b).toEqual(parked);
        if (frame > 60) slowest = Math.min(slowest, kart.speed);
      }
      if (frame < 120) expect(gap(kart, parked)).toBeLessThan(APART + 0.5 + 1e-9);
      else if (gap(kart, parked) > APART + 0.5) clear = frame;
    }
    // Held there it keeps a crawl; and with the wheel over it has slid round and away within a second and a half.
    expect(slowest).toBeCloseTo(KART.crawl, 6);
    expect(clear).toBeGreaterThan(120);
    expect(clear).toBeLessThan(120 + 90);
  });

  it("come to rest against the other when nobody presses on", () => {
    const parked = east(APART + 0.3, 0, 0);
    let kart = east(0, 0, 5);
    let touching = false;
    const flat = world();
    for (let frame = 0; frame < 120; frame++) {
      kart = stepKart(kart, IDLE, DT, flat).kart;
      const met = meetKarts(kart, parked, DT, !touching);
      touching = met !== null;
      if (met) kart = met.a;
    }
    expect(kart.speed).toBe(0);
    expect(gap(kart, parked)).toBeCloseTo(APART, 6);
  });

  it("work the same for a kart that backs into another", () => {
    const behind = east(-(APART - 0.1), 0, 0);
    const backing = east(0, 0, -4);
    const met = meetKarts(backing, behind, DT, true)!;
    expect(met.b).toEqual(behind);
    expect(met.closing).toBeCloseTo(4, 9);
    expect(met.a.x).toBeCloseTo(0.1, 9);
    // Still backing, more slowly: it never bounces off forwards.
    expect(met.a.speed).toBeLessThan(0);
    expect(met.a.speed).toBeGreaterThan(-4 * KART.bumpKeep - 1e-9);
  });

  it("leave two karts alone that overlap but are already drawing apart", () => {
    const behind = east(0, 0, 6);
    const ahead = east(APART - 0.2, 0, 9);
    const met = meetKarts(behind, ahead, DT, false)!;
    // Still a touch, so that closing again straight away is not a second bump; but nothing is done to either.
    expect(met.closing).toBe(0);
    expect(met.a).toEqual(behind);
    expect(met.b).toEqual(ahead);
  });

  it("do not touch while either is in the air", () => {
    const flying = east(0, 0, 12, { y: 1.5, airborne: true });
    expect(meetKarts(flying, east(APART - 0.3, 0, 4), DT, true)).toBeNull();
    expect(meetKarts(east(APART - 0.3, 0, 4), flying, DT, true)).toBeNull();
  });
});

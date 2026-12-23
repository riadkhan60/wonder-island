import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { HOVER, HOVER_SEAT, asHover, hopReach, hopsOver, restingHover, stepHover, topOver, type Hover, type HoverEvent, type HoverInput, type HoverWorld } from "./hover";
import { parkedKart } from "./kart";

const STEP = 1 / 60;
const NONE: HoverInput = { steer: 0, throttle: 0, brake: 0 };
const GO: HoverInput = { steer: 0, throttle: 1, brake: 0 };
const BACK: HoverInput = { steer: 0, throttle: 0, brake: 1 };
const HOP: HoverInput = { ...GO, hop: true };

/** Level road as far as the eye can see, with whatever a test puts on it. */
const plain = (over: Partial<HoverWorld> = {}): HoverWorld => ({
  floor: () => 0,
  ground: () => 0,
  deepWater: -1,
  surface: () => "road",
  obstacles: [],
  strip: () => -1,
  ledge: () => null,
  // Where a test has a gap in the road it begins at z = 30, and the road is ten metres wide.
  crossing: () => ({ x: 0, z: 30, yaw: 0, wide: 4 }),
  ...over,
});

const rest = (over: Partial<Hover> = {}): Hover => ({ ...restingHover({ x: 0, z: 0, yaw: 0 }, plain()), ...over });

function fly(hover: Hover, seconds: number, input: HoverInput | ((t: number, now: Hover) => HoverInput), world = plain(), dt = STEP, look: (now: Hover, t: number) => void = () => {}): { hover: Hover; events: HoverEvent[] } {
  let now = hover;
  const events: HoverEvent[] = [];
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    const step = stepHover(now, typeof input === "function" ? input(i * dt, now) : input, dt, world);
    now = step.hover;
    events.push(...step.events);
    look(now, (i + 1) * dt);
  }
  return { hover: now, events };
}

const of = (events: readonly HoverEvent[], type: HoverEvent["type"]) => events.filter((event) => event.type === type);
/** Which way it really moves, set against the way it points: more than nothing when it slides to the right. */
const slideAngle = (h: Hover) => (Math.atan2(h.drift, h.speed) * 180) / Math.PI;

describe("the hover racer on the level", () => {
  it("is up to speed in two seconds and more, and goes no faster than the ground under it allows", () => {
    expect(fly(rest(), 1, GO).hover.speed).toBeLessThan(HOVER.top * 0.65);
    expect(fly(rest(), 2.4, GO).hover.speed).toBeGreaterThan(HOVER.top * 0.95);
    for (const surface of ["road", "sand", "water"] as const) {
      const speed = fly(rest(), 12, GO, plain({ surface: () => surface })).hover.speed;
      expect(speed, surface).toBeCloseTo(topOver(surface), 6);
    }
    expect(topOver("road")).toBe(HOVER.top);
    expect(topOver("sand")).toBeLessThan(HOVER.top * 0.8);
    expect(topOver("water")).toBeLessThan(topOver("sand"));
    expect(topOver("water")).toBeGreaterThan(6);
  });

  it("goes as fast as the pedal is pushed", () => {
    expect(fly(rest(), 12, { ...GO, throttle: 0.4 }).hover.speed).toBeCloseTo(HOVER.top * 0.4, 6);
  });

  it("glides on a long way when the pedal is let go, and comes to rest by itself", () => {
    const quick = fly(rest(), 4, GO).hover;
    const later = fly(quick, 9, NONE).hover;
    expect(later.speed).toBe(0);
    expect(later.z - quick.z).toBeGreaterThan(28);
    expect(later.z - quick.z).toBeLessThan(48);
  });

  it("stops for the brake within a few lengths, and only then backs up, gently", () => {
    const quick = fly(rest(), 4, GO).hover;
    const stopped = fly(quick, 1, BACK).hover;
    expect(stopped.speed).toBe(0);
    expect(stopped.z - quick.z).toBeLessThan(10);
    const backing = fly(stopped, 4, BACK).hover;
    expect(backing.speed).toBeCloseTo(-HOVER.backTop, 6);
    expect(backing.z).toBeLessThan(stopped.z - 8);
  });

  it("turns on the spot, with no pedal at all: right round in three seconds, without moving", () => {
    let turned = 0;
    let last = 0;
    const right = fly(rest(), 3, { ...NONE, steer: 1 }, plain(), STEP, (now) => {
      let by = now.yaw - last;
      if (by > Math.PI) by -= 2 * Math.PI;
      if (by < -Math.PI) by += 2 * Math.PI;
      turned += by;
      last = now.yaw;
    }).hover;
    // The wheel to the right turns its nose from south towards west: the heading goes down.
    expect(turned).toBeLessThan(-2 * Math.PI);
    expect(Math.hypot(right.x, right.z)).toBe(0);
  });

  it("points its nose where the wheel says, going backwards too", () => {
    const backing = fly(rest(), 2, BACK).hover;
    expect(backing.speed).toBeLessThan(0);
    expect(fly(backing, 0.5, { ...BACK, steer: 1 }).hover.yaw).toBeLessThan(-0.3);
    expect(fly(backing, 0.5, { ...BACK, steer: -1 }).hover.yaw).toBeGreaterThan(0.3);
  });

  it("slides on to the outside of a bend, and gathers itself again when the wheel is straight", () => {
    const quick = fly(rest(), 4, GO).hover;
    const right = fly(quick, 1.6, { ...GO, steer: 1 }).hover;
    // Pointing right of the way it goes: it slides to the left, a good deal, but not like a leaf.
    expect(right.yaw).toBeLessThan(-1.2);
    expect(slideAngle(right)).toBeLessThan(-14);
    expect(slideAngle(right)).toBeGreaterThan(-32);
    const left = fly(quick, 1.6, { ...GO, steer: -1 }).hover;
    expect(slideAngle(left)).toBeCloseTo(-slideAngle(right), 6);
    expect(Math.abs(fly(right, 2.6, GO).hover.drift)).toBeLessThan(0.12);
    // It never stops sliding dead: a moment on, it still slides.
    expect(Math.abs(fly(right, 0.4, GO).hover.drift)).toBeGreaterThan(1.5);
  });

  it("turns part of a slide into going forward", () => {
    const sliding = rest({ speed: 6, drift: -5 });
    const straight = rest({ speed: 6 });
    const a = fly(sliding, 0.6, GO).hover.speed;
    const b = fly(straight, 0.6, GO).hover.speed;
    expect(a - b).toBeGreaterThan(0.6);
    // But never past what the ground allows.
    expect(fly(rest({ speed: HOVER.top, drift: -7 }), 1, GO).hover.speed).toBeLessThanOrEqual(HOVER.top + 1e-6);
  });

  it("gets round a bend of twelve metres at full speed, and round a much tighter one slowly", () => {
    const wide = fly(fly(rest(), 4, GO).hover, 3, { ...GO, steer: 1 }).hover;
    const across: number[] = [];
    fly(wide, 6, { ...GO, steer: 1 }, plain(), STEP, (now) => across.push(now.x));
    expect((Math.max(...across) - Math.min(...across)) / 2).toBeLessThan(12.5);
    const slow: number[] = [];
    fly(rest(), 12, { steer: 1, throttle: 0.3, brake: 0 }, plain(), STEP, (now, t) => t > 5 && slow.push(now.x));
    expect((Math.max(...slow) - Math.min(...slow)) / 2).toBeLessThan(3.2);
  });
});

describe("the hop", () => {
  const at = (h: Hover, seconds: number, input: HoverInput, world = plain()) => fly(h, seconds, input, world);

  it("lifts it off, about two metres high, and sets it down a little more than a second later, however long the button is held", () => {
    const heights: number[] = [];
    const { hover, events } = fly(rest(), 3, { ...NONE, hop: true }, plain(), STEP, (now) => heights.push(now.y));
    expect(of(events, "hop")).toHaveLength(1);
    expect(of(events, "land")).toHaveLength(1);
    const top = Math.max(...heights);
    expect(top).toBeGreaterThan(1.9);
    expect(top).toBeLessThan(2.4);
    const up = heights.filter((y) => y > 0).length * STEP;
    expect(up).toBeGreaterThan(1.05);
    expect(up).toBeLessThan(1.35);
    expect(hover.y).toBe(0);
    expect(hover.airborne).toBe(false);
    // On the spot, straight up and down.
    expect(Math.hypot(hover.x, hover.z)).toBe(0);
  });

  it("keeps its speed in the air, and so goes further the faster it goes", () => {
    const quick = at(rest(), 4, GO).hover;
    let far = 0;
    const { events } = fly(quick, 1.6, HOP, plain(), STEP, (now) => {
      if (now.airborne) expect(now.speed).toBeCloseTo(quick.speed, 6);
      far = Math.max(far, now.z - quick.z);
    });
    const land = of(events, "land")[0] as Extract<HoverEvent, { type: "land" }>;
    expect(land.distance).toBeCloseTo(hopReach(quick.speed), 0);
    expect(hopReach(HOVER.top)).toBeGreaterThan(17);
    expect(hopReach(4)).toBeLessThan(5.5);
  });

  it("still answers the wheel up there: the whole of its flight bends that way", () => {
    const quick = at(rest(), 4, GO).hover;
    const right = fly(quick, 1, (t) => ({ ...GO, steer: 1, hop: t < 0.1 })).hover;
    const straight = fly(quick, 1, (t) => ({ ...GO, hop: t < 0.1 })).hover;
    expect(right.airborne && straight.airborne).toBe(true);
    expect(straight.x).toBe(0);
    expect(right.x).toBeLessThan(-3);
  });

  it("hops again when the button is pressed again, and not in the air", () => {
    const press = (times: readonly number[]) => (t: number): HoverInput => ({ ...GO, hop: times.some((at) => t >= at && t < at + 0.08) });
    expect(of(fly(rest(), 5, press([0.5, 2.5])).events, "hop")).toHaveLength(2);
    expect(of(fly(rest(), 5, press([0.5, 0.9])).events, "hop")).toHaveLength(1);
  });

  it("remembers a press that comes just before it is down again", () => {
    // It is down about 1.2 seconds after the first.
    const twice = (t: number): HoverInput => ({ ...NONE, hop: (t >= 0 && t < 0.1) || (t >= 1.05 && t < 1.1) });
    expect(of(fly(rest(), 4, twice).events, "hop")).toHaveLength(2);
  });

  it("asked for a little before an edge it hops off at, waits for the edge itself", () => {
    // The ground ends at z = 30 and begins again at z = 41; from z = 15 on, a hop is meant for the edge.
    const gap = plain({ floor: (_x, z) => (z > 30 && z < 41 ? -1.6 : 0), ledge: (_x, z, yaw) => (Math.cos(yaw) > 0.5 && z >= 15 && z <= 30 ? 30 - z : null) });
    for (const early of [15.5, 20, 25, 29.9]) {
      let hopped = -1;
      const { events } = fly(rest(), 6, (_t, now) => ({ ...GO, hop: now.z >= early && now.z < early + 1.5 }), gap, STEP, (now) => {
        if (hopped < 0 && now.airborne) hopped = now.z;
        // It never comes down between the banks.
        if (now.z > 30.5 && now.z < 41) expect(now.y, `asked at ${early}, now at ${now.z}`).toBeGreaterThan(-0.35);
      });
      expect(of(events, "hop"), `asked at ${early}`).toHaveLength(1);
      expect(hopped, `asked at ${early}`).toBeGreaterThan(29.4);
      expect(hopped, `asked at ${early}`).toBeLessThan(30.9);
    }
    // A moment too late is soon enough as well.
    const late = fly(rest(), 6, (_t, now) => ({ ...GO, hop: now.z >= 30.6 && now.z < 33 }), gap);
    expect(of(late.events, "hop")).toHaveLength(1);
  });

  it("carries even a slow racer over from the edge, and hops at once for one that stands before it", () => {
    const gap = plain({ floor: (_x, z) => (z > 30 && z < 41 ? -1.6 : 0), ledge: (_x, z, yaw) => (Math.cos(yaw) > 0.5 && z >= 15 && z <= 30 ? 30 - z : null) });
    let lowest = Infinity;
    const slow = fly(rest({ z: 27 }), 4, (_t, now) => ({ steer: 0, throttle: 0.35, brake: 0, hop: now.z >= 28 }), gap, STEP, (now) => (lowest = Math.min(lowest, now.y)));
    expect(of(slow.events, "hop")).toHaveLength(1);
    expect(slow.hover.z).toBeGreaterThan(41);
    expect(lowest).toBeGreaterThan(-0.35);
    expect(of(fly(rest({ z: 20 }), 0.2, { ...NONE, hop: true }, gap).events, "hop")).toHaveLength(1);
  });

  it("carries it over however slowly it came and whatever the wheel does up there, and sets it down on the road beyond", () => {
    const gap = plain({ floor: (_x, z) => (z > 30 && z < 41 ? -1.6 : 0), ledge: (_x, z, yaw) => (Math.cos(yaw) > 0.5 && z >= 15 && z <= 30 ? 30 - z : null) });
    const short: string[] = [];
    let over = 0;
    for (const speed of [0, 2, 5, 9, HOVER.top]) {
      for (const x of [-4.5, 0, 4.5]) {
        for (const drift of [-6, 0, 6]) {
          for (const wheel of [-1, 0, 1]) {
            const { events } = fly(rest({ x, z: 28.8, speed, drift }), 2.6, (t, now) => ({ steer: now.airborne ? wheel : 0, throttle: speed / HOVER.top, brake: 0, hop: t < 0.1 }), gap);
            const [land] = of(events, "land") as Extract<HoverEvent, { type: "land" }>[];
            if (land && land.z > 41 && Math.abs(land.x) < 4.2) over++;
            else short.push(`from ${x}, going ${speed}, sliding ${drift}, the wheel at ${wheel}: down at ${land?.x.toFixed(1)}, ${land?.z.toFixed(1)}`);
          }
        }
      }
    }
    expect(short).toEqual([]);
    expect(over).toBe(135);
  });

  it("comes down as softly where the road beyond lies lower, and it is longer in the air", () => {
    const step = plain({ floor: (_x, z) => (z > 30 ? (z < 41 ? -3 : -1.5) : 0), ledge: (_x, z, yaw) => (Math.cos(yaw) > 0.5 && z >= 15 && z <= 30 ? 30 - z : null) });
    for (const x of [-9, 0, 9]) {
      let was = rest({ x, z: 29 });
      const jolts: number[] = [];
      const { events } = fly(was, 1.5, (t) => ({ ...NONE, steer: Math.sign(x), hop: t < 0.1 }), step, STEP, (now) => {
        if (was.airborne) jolts.push(Math.abs(now.x - was.x) / STEP);
        was = now;
      });
      const [land] = of(events, "land") as Extract<HoverEvent, { type: "land" }>[];
      expect(land.z, `from ${x}`).toBeGreaterThan(41);
      expect(Math.abs(land.x), `from ${x}`).toBeLessThan(4.2);
      expect(Math.max(...jolts), `from ${x}`).toBeLessThan(6);
    }
  });

  it("changes nothing in a hop that is quick and straight enough by itself, and leaves the next one to itself again", () => {
    const gap = plain({ floor: (_x, z) => (z > 30 && z < 41 ? -1.6 : 0), ledge: (_x, z, yaw) => (Math.cos(yaw) > 0.5 && z >= 15 && z <= 30 ? 30 - z : null) });
    const start = rest({ x: 1, z: 29.9, speed: HOVER.top });
    const bent = (t: number): HoverInput => ({ ...GO, steer: 0.25, hop: t < 0.1 });
    const [over, free] = [fly(start, 1.1, bent, gap).hover, fly(start, 1.1, bent).hover];
    expect([over.airborne, free.airborne]).toEqual([true, true]);
    expect(over.crosses).not.toBeNull();
    expect(free.x).toBeLessThan(0);
    for (const what of ["x", "z", "yaw", "speed", "drift"] as const) expect(over[what], what).toBeCloseTo(free[what], 9);
    // Down again, it hops at its own speed, and the wheel bends that as ever.
    const { hover: beyond } = fly(start, 1.4, bent, gap);
    expect([beyond.airborne, beyond.crosses]).toEqual([false, null]);
    const slow = { ...beyond, speed: 2, drift: 0 };
    const again = (t: number): HoverInput => ({ ...NONE, steer: 1, hop: t < 0.1 });
    expect(fly(slow, 1, again, gap)).toEqual(fly(slow, 1, again));
  });

  it("never keeps a press waiting long: further than a moment from the edge it hops at once, and can hop again there", () => {
    const gap = plain({ floor: (_x, z) => (z > 30 && z < 41 ? -1.6 : 0), ledge: (_x, z, yaw) => (Math.cos(yaw) > 0.5 && z >= 6 && z <= 30 ? 30 - z : null) });
    for (const speed of [2, 4, 7, 11, HOVER.top]) {
      const throttle = speed / HOVER.top;
      for (let from = 7; from < 30; from += 3) {
        let pressed = -1;
        let hopped = -1;
        fly(rest({ z: from, speed }), 3, (t) => ({ steer: 0, throttle, brake: 0, hop: t < 0.1 }), gap, STEP, (now, t) => {
          if (pressed < 0) pressed = t;
          if (hopped < 0 && now.airborne) hopped = t;
        });
        expect(hopped, `${speed} metres a second, from ${from}`).toBeGreaterThan(0);
        expect(hopped - pressed, `${speed} metres a second, from ${from}`).toBeLessThan(1.8);
      }
    }
    // Slowly from far off: a hop there and then, and another over the gap for a second press.
    const again = fly(rest({ z: 10, speed: 5 }), 7, (t, now) => ({ steer: 0, throttle: 5 / HOVER.top, brake: 0, hop: t < 0.1 || (now.z > 26 && now.z < 29) }), gap);
    expect(again.events.flatMap((e) => (e.type === "hop" ? [e.over] : []))).toEqual([false, true]);
    expect(again.hover.z).toBeGreaterThan(41);
    // Standing well before the edge it goes straight up, and never leaps into the gap; standing at the edge, it leaps over.
    expect(fly(rest({ z: 20 }), 1.5, { ...NONE, hop: true }, gap).hover.z).toBeCloseTo(20, 3);
    expect(fly(rest({ z: 29 }), 1.5, { ...NONE, hop: true }, gap).hover.z).toBeGreaterThan(41);
  });

  it("forgets a hop it was asked for when it turns away from the edge", () => {
    const gap = plain({ ledge: (_x, z, yaw) => (Math.cos(yaw) > 0.5 && z >= 15 && z <= 30 ? 30 - z : null) });
    const { events } = fly(rest({ z: 18, speed: 8 }), 5, (t) => ({ steer: t > 0.4 ? 1 : 0, throttle: 0.5, brake: 0, hop: t > 0.2 && t < 0.3 }), gap);
    expect(of(events, "hop")).toHaveLength(0);
    // Or when it stops short of it, and goes on later.
    const stopped = fly(rest({ z: 18, speed: 8 }), 6, (t) => (t < 0.1 ? { ...GO, hop: true } : t < 2 ? { ...NONE, brake: t < 1 ? 0.8 : 0 } : { ...GO, throttle: 0.5 }), gap);
    expect(of(stopped.events, "hop")).toHaveLength(0);
    expect(stopped.hover.z).toBeGreaterThan(31);
  });

  it("tells of a press that waits, as it crouches for the hop, and nothing of one that is made there and then", () => {
    const gap = plain({ ledge: (_x, z, yaw) => (Math.cos(yaw) > 0.5 && z >= 6 && z <= 30 ? 30 - z : null) });
    const early = fly(rest({ z: 15, speed: 12 }), 3, (t) => ({ ...GO, hop: t > 0.2 && t < 0.4 }), gap);
    expect(early.events.map((e) => e.type)).toEqual(["crouch", "hop", "land"]);
    // Pressed again as it waits, that is heard again.
    const twice = fly(rest({ z: 15, speed: 12 }), 3, (t) => ({ ...GO, hop: (t > 0.2 && t < 0.4) || (t > 0.6 && t < 0.7) }), gap);
    expect(twice.events.map((e) => e.type)).toEqual(["crouch", "crouch", "hop", "land"]);
    expect(fly(rest({ z: 29 }), 3, (t) => ({ ...NONE, hop: t < 0.2 }), gap).events.map((e) => e.type)).toEqual(["hop", "land"]);
    const free = fly(rest(), 3, (t) => ({ ...NONE, hop: t < 0.2 }));
    expect(free.events.map((e) => e.type)).toEqual(["hop", "land"]);
    // And has nothing to wait for after that.
    expect(free.hover.waits).toBe(false);
  });

  describe("where a press is kept for the edge, as it is in a race", () => {
    /** The edge at 30 is seen from 75 metres before it, on a road ten metres wide. */
    const race = plain({
      floor: (_x, z) => (z > 30 && z < 41 ? -1.6 : 0),
      ledge: (x, z, yaw) => (Math.cos(yaw) > 0.5 && Math.abs(x) <= 5 && z >= -45 && z <= 30 ? (30 - z) / Math.cos(yaw) : null),
      keeps: (x, z) => Math.abs(x) <= 11 && z >= -55 && z <= 30,
    });
    /** Where it left the ground each time, and whether that took it over. */
    const hops = (events: readonly HoverEvent[]) => events.flatMap((e) => (e.type === "hop" ? [{ z: e.z, over: e.over }] : []));

    it("hops at the edge and is over, however early Hop was pressed, however slowly it comes and however often it is pressed again", () => {
      for (const speed of [2, 5, 9, HOVER.top]) {
        for (let from = -44; from < 30; from += 6) {
          for (const again of [false, true]) {
            const what = `${speed} metres a second, pressed at ${from}${again ? " and again and again" : ""}`;
            let lowest = Infinity;
            let still = 0;
            const { hover, events } = fly(rest({ z: from, speed }), 78 / speed + 2, (t) => ({ steer: 0, throttle: speed / HOVER.top, brake: 0, hop: t < 0.1 || (again && t < 60 / speed && t % 0.4 < 0.1) }), race, STEP, (now) => {
              if (now.z > 30.5 && now.z < 41) lowest = Math.min(lowest, now.y);
              if (now.waits && now.airborne) still++;
            });
            const [first] = hops(events);
            expect(first.over, what).toBe(true);
            expect(first.z, what).toBeGreaterThan(30 - HOVER.brink - 0.1);
            expect(lowest, what).toBeGreaterThan(-0.35);
            expect(hover.z, what).toBeGreaterThan(41);
            // It has been made, and is not waited for any longer.
            expect(still, what).toBe(0);
            expect(of(events, "crouch").length, what)[again ? "toBeGreaterThanOrEqual" : "toBe"](1);
          }
        }
      }
    });

    it("is not forgotten when it stops on the way, or backs off a little, and goes on later", () => {
      const stopped = fly(rest({ z: -20, speed: 12 }), 14, (t) => (t < 0.1 ? { ...GO, hop: true } : t < 5 ? { ...NONE, brake: 1 } : { ...GO, throttle: 0.6 }), race);
      expect(hops(stopped.events)).toEqual([{ z: expect.closeTo(30, 0), over: true }]);
      expect(stopped.hover.z).toBeGreaterThan(41);
    });

    it("leaps over from the brink, whether it stops there with the press kept, or is asked for the hop as it stands there", () => {
      // Pressed far off, it coasts to a stop a metre before the edge.
      const kept = fly({ ...rest({ z: 28.4, speed: 1.2 }), waits: true }, 4, NONE, race);
      expect(hops(kept.events).map((hop) => hop.over)).toEqual([true]);
      expect(kept.hover.z).toBeGreaterThan(41);
      const asked = fly(rest({ z: 29 }), 2, (t) => ({ ...NONE, hop: t < 0.1 }), race);
      expect(hops(asked.events).map((hop) => hop.over)).toEqual([true]);
      expect(asked.hover.z).toBeGreaterThan(41);
    });

    it("is not lost when it swings about on the road, runs off it a little, or stands across it for a while", () => {
      let [across, beside] = [0, 0];
      const seen: Hover[] = [];
      // A driver who holds the wheel right over, now this way and now that, and always a moment too late; and who calms down before the edge.
      const wild = (t: number, now: Hover): HoverInput => {
        seen.push(now);
        const { x, z, yaw } = now.z > 5 ? now : seen[Math.max(0, seen.length - 24)];
        const way = x * 0.12 + Math.sin(yaw);
        return { steer: z > 5 ? Math.max(-1, Math.min(1, way * 2)) : Math.sign(way), throttle: 0.7, brake: 0, hop: t < 0.1 };
      };
      const { hover, events } = fly(rest({ x: 3, z: -40, yaw: 0.4, speed: 9 }), 12, wild, race, STEP, (now) => {
        if (now.waits && Math.cos(now.yaw) < 0.5) across++;
        if (now.waits && Math.abs(now.x) > 5) beside++;
      });
      expect(across).toBeGreaterThan(5);
      expect(beside).toBeGreaterThan(5);
      expect(hops(events).map((hop) => hop.over)).toEqual([true]);
      expect(hover.z).toBeGreaterThan(41);
      // Pressed, turned right across the road and stopped; then round again and on.
      const stands = fly(rest({ z: -20, speed: 6 }), 20, (t, now) => (t < 0.2 ? { ...GO, hop: true } : t < 1 ? { ...NONE, brake: 1, steer: 1 } : t < 4 ? NONE : { steer: Math.max(-1, Math.min(1, now.yaw * 2 + now.x * 0.25)), throttle: 0.5, brake: 0 }), race, STEP, (now, t) => {
        if (t > 1.5 && t < 4) expect([Math.cos(now.yaw) < 0.5, now.waits, now.airborne]).toEqual([true, true, false]);
      });
      expect(hops(stands.events).map((hop) => hop.over)).toEqual([true]);
    });

    it("is made at the edge though it comes there sliding sideways, faster than the way it points says", () => {
      const lost: string[] = [];
      let over = 0;
      for (const yaw of [-0.95, -0.5, 0, 0.5, 0.95]) {
        for (const drift of [-7, -3, 0, 3, 7]) {
          for (const speed of [2, 8, HOVER.top]) {
            for (let short = 0.1; short < 0.6; short += 0.045) {
              const { events } = fly({ ...rest({ z: 30 - short, yaw, speed, drift }), waits: true }, 0.4, { ...NONE, throttle: speed / HOVER.top }, race, STEP, (now) => {
                if (now.z > 30 && !now.airborne) lost.push(`turned ${yaw}, sliding ${drift}, going ${speed}, from ${short.toFixed(2)}`);
              });
              over += hops(events).filter((hop) => hop.over).length;
            }
          }
        }
      }
      expect(lost).toEqual([]);
      expect(over).toBeGreaterThan(500);
    });

    it("is made whichever way it points as it comes over the edge, backwards too, and sets it down on the road beyond", () => {
      const lost: string[] = [];
      let over = 0;
      for (let yaw = -3.1; yaw < 3.2; yaw += 0.31) {
        for (const speed of [-5, 2, 8, HOVER.top]) {
          for (const drift of [-9, -4, 0, 4, 9]) {
            // Only what is on its way over it.
            if (speed * Math.cos(yaw) + drift * Math.sin(yaw) < 4) continue;
            for (const x of [-9, -4, 0, 4, 9]) {
              for (const steer of [-1, 0, 1]) {
                const { events } = fly({ ...rest({ x, z: 29.95, yaw, speed, drift }), waits: true }, 1.5, { steer, throttle: 0.5, brake: 0 }, race);
                const [land] = of(events, "land") as Extract<HoverEvent, { type: "land" }>[];
                if (hops(events)[0]?.over && land && land.z > 41 && Math.abs(land.x) < 4.2) over++;
                else lost.push(`turned ${yaw.toFixed(1)}, going ${speed}, sliding ${drift}, from ${x}, the wheel at ${steer}: ${events.map((e) => e.type).join(", ")}, down at ${land?.x.toFixed(1)}, ${land?.z.toFixed(1)}`);
              }
            }
          }
        }
      }
      expect(lost).toEqual([]);
      expect(over).toBeGreaterThan(1500);
    });

    it("is not made where there is no way over the edge, but kept there too, for when it has come round to where there is", () => {
      const wall = plain({ ...race, crossing: (x, z) => (x < -6 ? null : race.crossing(x, z)) });
      const past = fly({ ...rest({ x: -8, z: 29, speed: 6 }), waits: true }, 0.3, { ...NONE, throttle: 0.4 }, wall);
      expect(past.events).toEqual([]);
      expect(past.hover.z).toBeGreaterThan(30);
      // On to the edge there, back a little, and over it further along.
      const round = fly({ ...rest({ x: -8, z: 29.8, yaw: Math.PI / 2, speed: 5 }), waits: true }, 6, (t, now) => ({ steer: t < 0.7 ? 0 : Math.max(-1, Math.min(1, now.yaw * 2)), throttle: 0.4, brake: 0 }), wall);
      expect(hops(round.events).map((hop) => hop.over)).toEqual([true]);
      expect(round.hover.z).toBeGreaterThan(41);
    });

    it("hops at once for a press while it is turned across the road, and keeps that for the edge as well, whether one was kept already or not", () => {
      for (const waits of [false, true]) {
        const { hover, events } = fly({ ...rest({ z: -10, yaw: Math.PI / 2 }), waits }, 2, (t) => ({ ...NONE, hop: t < 0.1 }), race);
        expect(hops(events).map((hop) => hop.over)).toEqual([false]);
        expect(hover.waits).toBe(true);
        const on = fly(hover, 14, (_t, now) => ({ steer: Math.max(-1, Math.min(1, now.yaw * 2 + now.x * 0.25)), throttle: 0.5, brake: 0 }), race);
        expect(hops(on.events).map((hop) => hop.over)).toEqual([true]);
        expect(on.hover.z).toBeGreaterThan(41);
      }
    });

    it("lets it go when it has left that stretch of road, and hops at once wherever there is no edge ahead", () => {
      const turned = fly(rest({ z: -20, speed: 8 }), 9, (t, now) => ({ steer: t > 0.4 && Math.cos(now.yaw) > -0.98 ? 1 : 0, throttle: 0.6, brake: 0, hop: t > 0.1 && t < 0.3 }), race);
      expect(hops(turned.events)).toEqual([]);
      expect(turned.hover.z).toBeLessThan(-55);
      expect(turned.hover.waits).toBe(false);
      // Or when it went down into the gap where that is no longer kept, further off to the side.
      expect(fly({ ...rest({ x: 14, z: 29.5, speed: 6 }), waits: true }, 0.5, { ...NONE, throttle: 0.4 }, race).hover.waits).toBe(false);
      expect(hops(fly(rest({ z: -60, speed: 3 }), 1, (t) => ({ ...NONE, hop: t < 0.1 }), race).events).map((hop) => hop.over)).toEqual([false]);
      expect(hops(fly(rest({ z: 43, speed: 3 }), 1, (t) => ({ ...NONE, hop: t < 0.1 }), race).events).map((hop) => hop.over)).toEqual([false]);
    });

    it("knows that a press is for the edge from as far as that is seen, standing still too", () => {
      for (const speed of [0, 4, HOVER.top]) {
        for (const z of [-44, -10, 20, 29.5]) expect(hopsOver(rest({ z, speed }), race), `${z} at ${speed}`).toBe(true);
        for (const z of [-46, 31, 45]) expect(hopsOver(rest({ z, speed }), race), `${z} at ${speed}`).toBe(false);
      }
      expect(hopsOver(rest({ z: 0, yaw: Math.PI, speed: 4 }), race)).toBe(false);
    });
  });

  it("knows whether a press just now would carry it over", () => {
    const gap = plain({ floor: (_x, z) => (z > 30 && z < 41 ? -1.6 : 0), ledge: (_x, z, yaw) => (Math.cos(yaw) > 0.5 && z >= 6 && z <= 30 ? 30 - z : null) });
    let yes = 0;
    for (const speed of [0, 3, 8, HOVER.top]) {
      for (let z = 8; z < 34; z += 1.3) {
        const from = rest({ z, speed });
        const { hover } = fly(from, 4, (t) => ({ steer: 0, throttle: speed / HOVER.top, brake: 0, hop: t < 0.1 }), gap, STEP);
        const said = hopsOver(from, gap);
        if (!said) continue;
        yes++;
        expect(hover.z, `from ${z} at ${speed}`).toBeGreaterThan(41);
        expect(hopsOver({ ...from, airborne: true }, gap)).toBe(false);
      }
    }
    expect(yes).toBeGreaterThan(12);
    expect(hopsOver(rest({ z: 20, speed: 3 }), gap)).toBe(false);
  });

  it("lifts Milo to a star that hangs too high to jump to, and only a hop does", () => {
    // What picks a star up is the middle of Milo, sitting in the racer.
    const middle = (h: Hover) => h.y + HOVER_SEAT;
    let highest = 0;
    fly(rest(), 2, { ...NONE, hop: true }, plain(), STEP, (now) => (highest = Math.max(highest, middle(now))));
    expect(highest).toBeGreaterThan(3);
    expect(middle(rest())).toBeLessThan(1.1);
  });
});

describe("the boost strips", () => {
  const strips = plain({ strip: (_x, z) => (z > 40 && z < 44 ? 0 : z > 90 && z < 94 ? 1 : -1) });

  it("push it along a third faster than its top for a good second, once for each strip", () => {
    let most = 0;
    let quickFor = 0;
    const { events, hover } = fly(rest(), 12, GO, strips, STEP, (now) => {
      most = Math.max(most, now.speed);
      if (now.speed > HOVER.top * 1.05 && now.z < 88) quickFor += STEP;
    });
    expect(of(events, "boost").map((event) => (event as { strip: number }).strip)).toEqual([0, 1]);
    expect(most).toBeGreaterThan(HOVER.top * 1.3);
    expect(most).toBeLessThanOrEqual(HOVER.top * HOVER.boost + 1e-6);
    expect(quickFor).toBeGreaterThan(1);
    expect(quickFor).toBeLessThan(2.2);
    expect(hover.speed).toBeCloseTo(HOVER.top, 6);
  });

  it("push it with the pedal let go too, but not past the brake", () => {
    const rolling = rest({ z: 38, speed: 6 });
    expect(fly(rolling, 1.2, NONE, strips).hover.speed).toBeGreaterThan(HOVER.top);
    expect(fly(rest({ z: 38, speed: 12 }), 1.3, BACK, strips).hover.speed).toBeLessThanOrEqual(0);
  });

  it("do nothing to a racer that flies over them, and work again the next time round", () => {
    const { events } = fly(rest({ z: 32, speed: 12 }), 1, (t) => ({ ...GO, hop: t < 0.05 }), strips);
    expect(of(events, "boost")).toHaveLength(0);
    // On over the first, back over it, and on again.
    const back = fly(rest({ z: 38, speed: 6 }), 9, (t) => (t < 0.6 ? GO : t < 6 ? BACK : GO), strips);
    expect(of(back.events, "boost").length).toBeGreaterThanOrEqual(3);
  });
});

describe("the hover racer among other things", () => {
  it("floats over water slowly, with one splash, and up the bank on the other side by itself", () => {
    // A canal as in the city: banks that fall 1.6 metres in 2.6, and 5.2 metres of water.
    const bank = (z: number) => {
      const d = Math.abs(z - 40) - 2.6;
      return d <= 0 ? 0 : Math.min(1.6, (d / 2.6) * 1.6);
    };
    const canal = plain({ floor: (_x, z) => bank(z), surface: (_x, z) => (Math.abs(z - 40) <= 2.6 ? "water" : "road") });
    for (const throttle of [0.1, 0.3, 1]) {
      let wet = Infinity;
      const { hover, events } = fly({ ...rest(), y: 1.6 }, 60 / (throttle * HOVER.top) + 6, { ...GO, throttle }, canal, STEP, (now) => {
        if (Math.abs(now.z - 40) < 2) wet = Math.min(wet, now.speed);
        expect(now.y).toBeGreaterThanOrEqual(bank(now.z) - 0.35);
      });
      expect(hover.z, `with ${throttle} of the pedal`).toBeGreaterThan(46);
      expect(hover.y).toBeCloseTo(1.6, 6);
      expect(of(events, "bump")).toHaveLength(0);
      if (throttle === 1) {
        expect(of(events, "splash")).toHaveLength(1);
        expect(wet).toBeLessThan(HOVER.top * 0.75);
      }
    }
  });

  it("bumps softly off what stands in its way: one bump for one push, and it slides on round it", () => {
    const tree = plain({ obstacles: [{ x: 0.6, z: 30, reach: 0.5 }] });
    let nearest = Infinity;
    const { hover, events } = fly(rest(), 8, GO, tree, STEP, (now) => (nearest = Math.min(nearest, Math.hypot(now.x - 0.6, now.z - 30))));
    expect(nearest).toBeGreaterThan(0.5 + HOVER.radius - 0.02);
    expect(of(events, "bump")).toHaveLength(1);
    expect(hover.z).toBeGreaterThan(40);
  });

  it("is kept out of a post whichever way it comes at it", () => {
    const post = plain({ obstacles: [{ x: 0, z: 0, reach: 0.4 }] });
    for (let k = 0; k < 16; k++) {
      const yaw = (k * Math.PI) / 8;
      let nearest = Infinity;
      // Not quite at its middle, so that it goes by on one side.
      const from = rest({ x: -Math.sin(yaw) * 20 + Math.cos(yaw) * 0.5, z: -Math.cos(yaw) * 20 - Math.sin(yaw) * 0.5, yaw });
      const { hover } = fly(from, 5, GO, post, STEP, (now) => (nearest = Math.min(nearest, Math.hypot(now.x, now.z))));
      expect(nearest, `heading ${k}`).toBeGreaterThan(0.4 + HOVER.radius - 0.01);
      expect(Math.hypot(hover.x, hover.z), `heading ${k}`).toBeGreaterThan(8);
    }
  });

  it("stands against a wall it is pushed at squarely, quietly, and comes away from it whichever way it likes", () => {
    const wall = plain({ obstacles: Array.from({ length: 21 }, (_, i) => ({ x: (i - 10) * 1.5, z: 20, reach: 1 })) });
    const against = fly(rest(), 6, GO, wall);
    expect(of(against.events, "bump").length).toBeLessThanOrEqual(2);
    expect(against.hover.z).toBeLessThan(20 - 1 - HOVER.radius + 0.6);
    // Turned on the spot and driven off.
    const away = fly(against.hover, 4, (t) => ({ steer: t < 1.4 ? 1 : 0, throttle: t < 1.4 ? 0 : 1, brake: 0 }), wall).hover;
    expect(away.z).toBeLessThan(against.hover.z - 8);
    const backed = fly(against.hover, 3, BACK, wall).hover;
    expect(backed.z).toBeLessThan(against.hover.z - 6);
  });

  it("floats up over something low, and is turned aside by something high", () => {
    const step = (height: number) => plain({ floor: (_x, z) => (z > 20 && z < 26 ? height : 0) });
    const low: number[] = [];
    const over = fly(rest(), 5, GO, step(0.6), STEP, (now) => low.push(now.y));
    expect(over.hover.z).toBeGreaterThan(40);
    expect(of(over.events, "bump")).toHaveLength(0);
    // It comes up to it over a few frames, not in one, and is not thrown up by it.
    expect(low.filter((y) => y > 0.02 && y < 0.55).length).toBeGreaterThan(3);
    expect(Math.max(...low)).toBeLessThan(0.95);
    const against = fly(rest(), 5, GO, step(1.2));
    expect(against.hover.z).toBeLessThan(20.01);
    expect(of(against.events, "bump").length).toBeGreaterThanOrEqual(1);
  });

  it("is turned back by deep water, with a splash, and can always leave it", () => {
    const shore = plain({ ground: (_x, z) => (z > 30 ? -2 : 0), floor: () => 0, surface: (_x, z) => (z > 25 ? "water" : "road") });
    const out = fly(rest(), 8, GO, shore);
    expect(out.hover.z).toBeLessThanOrEqual(30);
    expect(of(out.events, "splash").length).toBeGreaterThanOrEqual(1);
    expect(fly(out.hover, 3, BACK, shore).hover.z).toBeLessThan(22);
    // Along the shore it slides on, whichever way the shore runs.
    expect(fly({ ...out.hover, yaw: 0.9 }, 3, GO, shore).hover.x).toBeGreaterThan(8);
    const eastShore = plain({ ground: (x) => (x > 30 ? -2 : 0) });
    expect(fly(rest({ x: 29.8, yaw: 0.7 }), 3, GO, eastShore).hover.z).toBeGreaterThan(8);
  });

  it("comes out of anything: in a crowded yard, whatever is done, it is never inside a thing, never lost, and always gets going again", () => {
    const rng = createRng(16);
    const things = Array.from({ length: 60 }, () => ({ x: randRange(rng, -24, 24), z: randRange(rng, -24, 24), reach: randRange(rng, 0.3, 2.2) })).filter((t) => Math.hypot(t.x, t.z) > 4);
    const yard = plain({
      obstacles: things,
      ground: (x, z) => (Math.hypot(x, z) > 26 ? -3 : 0),
      surface: (x) => (x > 8 ? "water" : "sand"),
      floor: (x, z) => (Math.hypot(x + 6, z - 6) < 2 ? 0.5 : 0),
    });
    let now = rest();
    for (let push = 0; push < 2000; push++) {
      const input: HoverInput = { steer: randRange(rng, -1, 1), throttle: rng() < 0.6 ? 1 : 0, brake: rng() < 0.25 ? 1 : 0, hop: rng() < 0.2 };
      now = fly(now, randRange(rng, 0.1, 0.8), input, yard).hover;
      expect(Number.isFinite(now.x + now.y + now.z + now.yaw + now.speed + now.drift)).toBe(true);
      expect(Math.hypot(now.x, now.z)).toBeLessThanOrEqual(26.01);
      // Pinched between two things it may lean on both, but it is never in the middle of one.
      for (const thing of things) expect(Math.hypot(now.x - thing.x, now.z - thing.z), `push ${push}`).toBeGreaterThan(thing.reach + HOVER.radius * 0.4);
    }
    // From wherever it is left, some way of holding the wheel and Go for a few seconds takes it off.
    for (let k = 0; k < 40; k++) {
      now = fly(now, 1.5, { steer: randRange(rng, -1, 1), throttle: 1, brake: 0 }, yard).hover;
      const off = [-1, 0, 1].some((steer) => [0, 1].some((back) => {
        const there = fly(now, 3, { steer, throttle: 1 - back, brake: back }, yard).hover;
        return Math.hypot(there.x - now.x, there.z - now.z) > 1.2;
      }));
      expect(off, `left at ${now.x.toFixed(1)}, ${now.z.toFixed(1)}`).toBe(true);
    }
  }, 30_000);
});

describe("the hover racer's clock", () => {
  /** A drive with a bit of everything in it. */
  const plan = (t: number): HoverInput => ({
    steer: t < 2 ? 0 : t < 3.5 ? 0.8 : t < 5 ? -0.6 : t < 6 ? 0 : 0.3,
    throttle: t < 8 ? 1 : 0,
    brake: t > 9 ? 1 : 0,
    hop: t > 6 && t < 6.2,
  });

  it("drives the same way at 30, 60, 90, 120 and 144 frames a second", () => {
    const world = plain({ strip: (_x, z) => (z > 20 && z < 24 ? 0 : -1) });
    const end = (rate: number) => fly(rest(), 9, plan, world, 1 / rate).hover;
    const usual = end(60);
    expect(Math.hypot(usual.x, usual.z)).toBeGreaterThan(40);
    for (const rate of [30, 90, 120, 144]) {
      const other = end(rate);
      // About a hundred and thirty metres of driving: they end within a metre and a half of each other.
      expect(Math.hypot(other.x - usual.x, other.z - usual.z), `${rate} a second`).toBeLessThan(1.5);
    }
  });

  it("takes one long frame just as two short ones", () => {
    let slow = rest();
    let quick = rest();
    for (let i = 0; i < 270; i++) {
      const input = plan(i / 30);
      slow = stepHover(slow, input, 1 / 30, plain()).hover;
      quick = stepHover(stepHover(quick, input, 1 / 60, plain()).hover, input, 1 / 60, plain()).hover;
    }
    expect(slow.x).toBeCloseTo(quick.x, 6);
    expect(slow.z).toBeCloseTo(quick.z, 6);
  });

  it("makes up no more than a moment of a long pause", () => {
    const quick = fly(rest(), 4, GO).hover;
    expect(stepHover(quick, GO, 30, plain()).hover.z - quick.z).toBeLessThan(2);
  });

  it("takes a plain kart for a racer that neither slides nor is being pushed along", () => {
    const kart = parkedKart({ x: 3, z: 4, yaw: 1 }, { support: () => 0.5 });
    const racer = asHover(kart);
    expect(racer).toMatchObject({ x: 3, y: 0.5, z: 4, yaw: 1, speed: 0, drift: 0, boost: 0, strip: -1, wish: 0 });
    expect(asHover(racer)).toEqual(racer);
  });
});

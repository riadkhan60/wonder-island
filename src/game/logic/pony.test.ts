import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { GAITS, IDLE_REINS, PONY, backCentre, gaitOf, hurdleAhead, standingPony, stepPony, turnPace, type Gait, type Hurdle, type Pony, type PonyEvent, type PonyInput, type PonyWorld } from "./pony";
import type { DriveSurface } from "./kart";

/** A wide flat field, with whatever a test puts in it. */
function field(hurdles: readonly Hurdle[] = [], more: Partial<PonyWorld> = {}): PonyWorld {
  return { support: () => 0, ground: () => 0, surface: () => "road" as DriveSurface, deepWater: -0.75, obstacles: [], hurdles, ...more };
}
const KINDS = {
  hedge: { deep: 0.9, high: 0.85 },
  log: { deep: 0.8, high: 0.6 },
  brook: { deep: 3.5, high: 0 },
  fence: { deep: 0.3, high: 0.75 },
} as const;
const hurdle = (kind: Hurdle["kind"], z = 0, more: Partial<Hurdle> = {}): Hurdle => ({ id: `${kind} at ${z}`, kind, x: 0, z, yaw: 0, half: 5, ...KINDS[kind], ...more });

const go: PonyInput = { ...IDLE_REINS, throttle: 1 };
const at = (z: number, speed: number, yaw = 0, x = 0): Pony => {
  const pony = standingPony({ x, z, yaw }, field());
  return { ...pony, kart: { ...pony.kart, speed }, mind: { ...pony.mind, gait: gaitOf(speed) } };
};

interface Ride {
  pony: Pony;
  events: PonyEvent[];
  trail: { x: number; y: number; z: number; speed: number; gait: Gait; time: number; up: boolean }[];
}
/** Rides for a while with the reins a test holds, at so many pictures a second. */
function ride(from: Pony, seconds: number, reins: PonyInput | ((pony: Pony, time: number) => PonyInput), world: PonyWorld, fps = 60): Ride {
  let pony = from;
  const events: PonyEvent[] = [];
  const trail: Ride["trail"] = [];
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    const step = stepPony(pony, typeof reins === "function" ? reins(pony, i / fps) : reins, 1 / fps, world);
    pony = step.pony;
    events.push(...step.events);
    const { x, y, z, speed } = pony.kart;
    trail.push({ x, y, z, speed, gait: pony.mind.gait, time: (i + 1) / fps, up: pony.mind.leap !== null });
  }
  return { pony, events, trail };
}
const PACES: Record<Exclude<Gait, "stand">, number> = PONY.tops;

describe("how Domino goes", () => {
  it("goes up through walk, trot, canter and gallop, and settles into each before the next", () => {
    const { trail, events } = ride(standingPony({ x: 0, z: 0, yaw: 0 }, field()), 6, go, field());
    expect(events.filter((e) => e.type === "gait").map((e) => e.type === "gait" && e.gait)).toEqual(["walk", "trot", "canter", "gallop"]);
    for (const gait of ["walk", "trot", "canter"] as const) {
      const steady = trail.filter((p) => Math.abs(p.speed - PACES[gait]) < 1e-6).length / 60;
      expect(steady, gait).toBeGreaterThan(0.25);
      expect(steady, gait).toBeLessThan(0.4);
    }
    const full = trail.find((p) => p.speed >= PONY.tops.gallop - 1e-6)!;
    expect(full.time).toBeGreaterThan(2.6);
    expect(full.time).toBeLessThan(4.2);
    expect(Math.max(...trail.map((p) => p.speed))).toBeCloseTo(PONY.tops.gallop, 5);
  });

  it("names a pace by the gait it is", () => {
    expect([0, 1, 2.4, 3, 5, 7, 8.5, 10, 12.5, 14, -1].map(gaitOf)).toEqual(["stand", "walk", "walk", "trot", "trot", "canter", "canter", "gallop", "gallop", "gallop", "walk"]);
    expect([...GAITS]).toEqual(["stand", "walk", "trot", "canter", "gallop"]);
  });

  it("keeps to the pace the child asks for: half way is no gallop", () => {
    const { trail, pony } = ride(standingPony({ x: 0, z: 0, yaw: 0 }, field()), 8, { ...go, throttle: 0.4 }, field());
    expect(pony.kart.speed).toBeCloseTo(PONY.tops.gallop * 0.4, 5);
    expect(pony.mind.gait).toBe("trot");
    expect(trail.every((p) => p.gait !== "gallop")).toBe(true);
  });

  it("turns the tighter the slower she goes", () => {
    const radius = (gait: Exclude<Gait, "stand">) => {
      const { trail } = ride(at(0, PACES[gait]), 4, { ...go, throttle: PACES[gait] / PONY.tops.gallop, steer: 1 }, field());
      const last = trail.slice(60);
      return (Math.max(...last.map((p) => p.x)) - Math.min(...last.map((p) => p.x))) / 2;
    };
    const walk = radius("walk");
    const trot = radius("trot");
    const canter = radius("canter");
    expect(walk).toBeLessThan(1.3);
    expect(trot).toBeGreaterThan(walk);
    expect(trot).toBeLessThan(3);
    expect(canter).toBeGreaterThan(trot * 1.5);
    expect(canter).toBeLessThan(6.6);
    // Flat out she needs half the width of a meadow, so easing off for a bend is worth it.
    expect(PONY.tops.gallop / turnPace(PONY.tops.gallop)).toBeGreaterThan(canter * 2.5);
    expect(PONY.tops.gallop / turnPace(PONY.tops.gallop)).toBeLessThan(22);
  });

  it("turns to the right when the reins are pulled right, going on, standing and stepping back alike", () => {
    // Yaw 0 looks along +z, and her right is then -x.
    const on = ride(at(0, 5), 1, { ...go, throttle: 0.4, steer: 1 }, field()).pony.kart;
    expect(on.x).toBeLessThan(-1);
    expect(on.yaw).toBeLessThan(-1);
    const spot = ride(standingPony({ x: 3, z: 4, yaw: 0 }, field()), 1, { ...IDLE_REINS, steer: 1 }, field()).pony.kart;
    expect([spot.x, spot.z]).toEqual([3, 4]);
    expect(spot.yaw).toBeLessThan(-1.1);
    expect(spot.yaw).toBeGreaterThan(-1.6);
    expect(ride(at(0, -1.4), 1, { ...IDLE_REINS, brake: 1, steer: 1 }, field()).pony.kart.yaw).toBeLessThan(-1);
  });

  it("comes to a stand at a word from any pace, and slows down by herself when nobody asks for more", () => {
    const whoa = ride(at(0, PONY.tops.gallop), 1.2, { ...IDLE_REINS, brake: 1 }, field());
    expect(whoa.trail.findIndex((p) => p.speed === 0) / 60).toBeLessThan(1);
    expect(whoa.trail[whoa.trail.findIndex((p) => p.speed === 0)].z).toBeLessThan(7);
    const eased = ride(at(0, PONY.tops.gallop), 6, IDLE_REINS, field());
    expect(eased.pony.kart.speed).toBe(0);
    expect(eased.pony.mind.gait).toBe("stand");
    // Down through every gait on the way, and never up again.
    expect(eased.events.map((e) => e.type === "gait" && e.gait)).toEqual(["canter", "trot", "walk", "stand"]);
    for (let i = 1; i < eased.trail.length; i++) expect(eased.trail[i].speed).toBeLessThanOrEqual(eased.trail[i - 1].speed + 1e-9);
  });

  it("steps back after a moment when Whoa is held on, slowly, and stands again when it is let go", () => {
    const back = ride(standingPony({ x: 0, z: 0, yaw: 0 }, field()), 2, { ...IDLE_REINS, brake: 1 }, field());
    expect(back.trail[15].z).toBe(0);
    expect(back.pony.kart.z).toBeLessThan(-1);
    expect(back.pony.kart.speed).toBeCloseTo(-PONY.back, 5);
    const stood = ride(back.pony, 1, IDLE_REINS, field());
    expect(stood.pony.kart.speed).toBe(0);
    // And straight on again when she is asked to go.
    expect(ride(back.pony, 1, go, field()).pony.kart.speed).toBeGreaterThan(2);
  });

  it("wades at a trot at most and goes through long grass at a canter, slowing down without a jolt", () => {
    for (const [surface, top] of [["water", PONY.tops.trot], ["sand", PONY.tops.canter]] as const) {
      const world = field([], { surface: (_x, z) => (z > 0 ? surface : "road") });
      const { trail } = ride(at(-3, PONY.tops.gallop), 4, go, world);
      for (let i = 1; i < trail.length; i++) expect(trail[i - 1].speed - trail[i].speed, surface).toBeLessThan(0.4);
      expect(trail[trail.length - 1].speed, surface).toBeCloseTo(top, 3);
      // It costs her nothing for good: off it again she gallops on.
      expect(ride(at(-60, 5), 9, go, field([], { surface: (_x, z) => (z > -50 && z < -40 ? surface : "road") })).pony.kart.speed).toBeCloseTo(PONY.tops.gallop, 3);
    }
  });

  it("goes a little slower up a hill, and never rolls down one", () => {
    const hill = field([], { support: (_x, z) => Math.max(0, z) * 0.4, ground: (_x, z) => Math.max(0, z) * 0.4 });
    const up = ride(at(5, PONY.tops.gallop), 4, go, hill).pony.kart;
    expect(up.speed).toBeLessThan(PONY.tops.gallop * 0.92);
    expect(up.speed).toBeGreaterThan(PONY.tops.gallop * 0.6);
    expect(up.y).toBeCloseTo(up.z * 0.4, 5);
    const stood = ride(standingPony({ x: 0, z: 8, yaw: Math.PI }, hill), 3, IDLE_REINS, hill).pony.kart;
    expect([stood.z, stood.speed]).toEqual([8, 0]);
  });

  it("covers the same ground at 30, 60, 90, 120 and 144 pictures a second, jumps and all", () => {
    const world = field([hurdle("hedge", 40), hurdle("brook", 90)], { surface: (_x, z) => (z > 120 ? "sand" : "road") });
    const reins = (pony: Pony, time: number): PonyInput => ({ throttle: 1, brake: 0, steer: time > 13 ? 0.5 : 0, jump: (pony.kart.z > 28 && pony.kart.z < 34) || pony.kart.z > 76 });
    const runs = [30, 60, 90, 120, 144].map((fps) => ride(standingPony({ x: 0, z: 0, yaw: 0 }, world), 15, reins, world, fps));
    const [first] = runs;
    expect(first.events.filter((e) => e.type === "leap")).toHaveLength(2);
    for (const run of runs) {
      expect(run.events.map((e) => e.type)).toEqual(first.events.map((e) => e.type));
      expect(Math.hypot(run.pony.kart.x - first.pony.kart.x, run.pony.kart.z - first.pony.kart.z)).toBeLessThan(1.6);
    }
  });

  it("makes up no more than a moment of a pause", () => {
    const before = at(0, PONY.tops.gallop);
    expect(stepPony(before, go, 30, field()).pony.kart.z).toBeLessThan(1.4);
  });

  it("moves her legs with the ground she covers, and stands still when she stands", () => {
    const { pony } = ride(at(0, PONY.tops.gallop), 1, go, field());
    expect(pony.mind.stride).toBeGreaterThan(2);
    expect(pony.mind.stride).toBeLessThan(4);
    const still = ride(standingPony({ x: 0, z: 0, yaw: 0 }, field()), 1, IDLE_REINS, field()).pony;
    expect(still.mind.stride).toBe(0);
  });

  it("puts the middle of Milo's body on her back", () => {
    expect(backCentre({ x: 1, y: 2, z: 3 })).toEqual({ x: 1, y: 2 + PONY.seat, z: 3 });
    expect(PONY.seat).toBeGreaterThan(1.4);
    expect(PONY.seat).toBeLessThan(2);
  });
});

describe("how Domino jumps", () => {
  /** Rides straight at a jump at a steady pace and presses once, so many seconds before its near edge. */
  function press(kind: Hurdle["kind"], pace: number, before: number, fps = 60, askew = 0) {
    const h = hurdle(kind, 0);
    const near = h.deep / 2 / Math.cos(askew);
    const run = near + pace * 1.8 + 4;
    const start = at(-run * Math.cos(askew), pace, askew, -run * Math.sin(askew));
    const pressAt = (run - near) / pace - before;
    let first = true;
    const reins = (_: Pony, time: number): PonyInput => {
      const jump = time >= pressAt - 1e-9 && first;
      if (jump) first = false;
      return { throttle: pace / PONY.tops.gallop, brake: 0, steer: 0, jump };
    };
    return { h, ...ride(start, (run + 12) / pace + 2.5, reins, field([h]), fps) };
  }

  it("clears every kind of jump at every gait, asked at any time from well before it to the last moment, with room to spare", () => {
    for (const kind of ["hedge", "log", "brook", "fence"] as const) {
      for (const pace of [1.4, ...Object.values(PONY.tops)]) {
        for (const before of [1.75, 1.2, 0.8, 0.5, 0.35, 0.24]) {
          if (pace * before < 0.45) continue;
          const name = `${kind} at ${pace}, ${before} s before`;
          const { h, trail, events } = press(kind, pace, before);
          expect(events.filter((e) => e.type === "leap"), name).toHaveLength(1);
          expect(events.filter((e) => e.type === "over"), name).toHaveLength(0);
          const above = trail.filter((p) => Math.abs(p.z) <= h.deep / 2);
          expect(above.length, name).toBeGreaterThan(0);
          for (const p of above) {
            expect(p.up, name).toBe(true);
            expect(p.y, name).toBeGreaterThan(h.high + 0.15);
          }
          // Down again on the far side, clear of it, and going on.
          const land = trail.find((p, i) => i > 0 && !p.up && trail[i - 1].up)!;
          expect(land.z, name).toBeGreaterThan(h.deep / 2 + 0.5);
          expect(land.y, name).toBe(0);
          expect(Math.max(...trail.map((p) => p.y)), name).toBeLessThan(2.6);
        }
      }
    }
  });

  it("is over the middle of every hedge high enough for Milo to catch a star there, however she is asked", () => {
    for (const pace of [1.4, ...Object.values(PONY.tops)]) {
      for (const before of [1.6, 0.6, 0.4, 0.25]) {
        if (pace * before < 0.45) continue;
        const { trail } = press("hedge", pace, before);
        const mid = trail.reduce((a, b) => (Math.abs(b.z) < Math.abs(a.z) ? b : a));
        expect(mid.y, `${pace}, ${before}`).toBeGreaterThan(1.6);
      }
    }
  });

  it("gives a little burst for a jump asked in good time, and none for one asked late", () => {
    const good = press("hedge", PONY.tops.gallop, 0.8);
    const late = press("hedge", PONY.tops.gallop, 0.3);
    const leap = (r: typeof good) => r.events.find((e) => e.type === "leap");
    const land = (r: typeof good) => r.events.find((e) => e.type === "land");
    expect(leap(good)).toMatchObject({ clean: true, kind: "hedge", id: good.h.id });
    expect(land(good)).toMatchObject({ clean: true, id: good.h.id });
    expect(leap(late)).toMatchObject({ clean: false });
    expect(Math.max(...good.trail.map((p) => p.speed))).toBeGreaterThan(PONY.tops.gallop + 1);
    expect(good.pony.kart.speed).toBeCloseTo(PONY.tops.gallop, 1);
  });

  it("takes a jump at a slant too, both ways", () => {
    for (const askew of [-0.8, -0.4, 0.4, 0.8]) {
      const { trail, events, h } = press("hedge", PONY.tops.canter, 0.7, 60, askew);
      expect(events.filter((e) => e.type === "leap"), String(askew)).toHaveLength(1);
      for (const p of trail) if (Math.abs(p.z) <= h.deep / 2) expect(p.y, String(askew)).toBeGreaterThan(h.high + 0.1);
    }
  });

  it("steps over a jump nobody asked her to leap: slowly, high enough, without ever stopping, and then goes on", () => {
    for (const kind of ["hedge", "log", "brook", "fence"] as const) {
      for (const pace of [1.4, ...Object.values(PONY.tops)]) {
        const h = hurdle(kind, 0);
        const { trail, events, pony } = ride(at(-pace * 2 - 4, pace), 9, { ...go, throttle: pace / PONY.tops.gallop }, field([h]));
        const name = `${kind} at ${pace}`;
        expect(events.filter((e) => e.type === "leap"), name).toHaveLength(0);
        expect(events.filter((e) => e.type === "over"), name).toEqual([{ type: "over", id: h.id, kind }]);
        for (const p of trail) {
          expect(p.speed, name).toBeGreaterThan(1.2);
          if (Math.abs(p.z) <= h.deep / 2) {
            expect(p.y, name).toBeGreaterThanOrEqual(h.high);
            expect(p.speed, name).toBeLessThan(2.6);
          }
        }
        for (let i = 1; i < trail.length; i++) expect(Math.abs(trail[i].y - trail[i - 1].y), name).toBeLessThan(0.08);
        expect(pony.kart.z, name).toBeGreaterThan(4);
        expect(pony.kart.speed, name).toBeCloseTo(pace, 1);
      }
    }
  });

  it("jumps on a press and not on a hold: held down since long before is one hop, and pressed again in time is a leap", () => {
    const h = hurdle("hedge", 0);
    const held = ride(at(-60, PONY.tops.gallop), 7, { ...go, jump: true }, field([h]));
    expect(held.events.filter((e) => e.type === "hop")).toHaveLength(1);
    expect(held.events.filter((e) => e.type === "leap")).toHaveLength(0);
    expect(held.events.filter((e) => e.type === "over")).toHaveLength(1);
    // Tapping away as fast as can be works as well as one good press.
    const tapped = ride(at(-60, PONY.tops.gallop), 7, (_, time) => ({ ...go, jump: Math.floor(time * 10) % 2 === 0 }), field([h]));
    expect(tapped.events.filter((e) => e.type === "leap")).toHaveLength(1);
    for (const p of tapped.trail) if (Math.abs(p.z) <= h.deep / 2) expect(p.y).toBeGreaterThan(h.high + 0.15);
  });

  it("gives a small hop in the open, without losing any pace, and one on the spot when she stands", () => {
    let first = true;
    const once = (): PonyInput => {
      const jump = first;
      first = false;
      return { ...go, jump };
    };
    const { trail, events } = ride(at(0, PONY.tops.gallop), 1, once, field());
    expect(events.map((e) => e.type)).toEqual(["hop", "land"]);
    expect(Math.max(...trail.map((p) => p.y))).toBeGreaterThan(0.35);
    expect(Math.max(...trail.map((p) => p.y))).toBeLessThan(0.8);
    expect(trail.filter((p) => p.up).length / 60).toBeCloseTo(PONY.hop.takes, 1);
    expect(Math.min(...trail.map((p) => p.speed))).toBeCloseTo(PONY.tops.gallop, 5);
    first = true;
    const still = ride(standingPony({ x: 0, z: 0, yaw: 0 }, field([hurdle("hedge", 9)])), 1, () => ({ ...once(), throttle: 0 }), field([hurdle("hedge", 9)]));
    expect(still.events.map((e) => e.type)).toEqual(["hop", "land"]);
    expect(still.pony.kart.z).toBe(0);
  });

  it("leaps from a stand when a jump is close in front of her", () => {
    for (const near of [0.5, 1.2, 2.4]) {
      const h = hurdle("hedge", 0);
      const { events, trail, pony } = ride(standingPony({ x: 0, z: -h.deep / 2 - near, yaw: 0 }, field([h])), 3, (_, time) => ({ ...IDLE_REINS, jump: time < 0.1 }), field([h]));
      expect(events.filter((e) => e.type === "leap"), String(near)).toHaveLength(1);
      for (const p of trail) if (Math.abs(p.z) <= h.deep / 2) expect(p.y, String(near)).toBeGreaterThan(h.high + 0.1);
      expect(pony.kart.z).toBeGreaterThan(h.deep / 2 + 0.5);
      expect(pony.kart.speed).toBe(0);
    }
  });

  it("forgets a jump the child has turned away from", () => {
    const h = hurdle("hedge", 0);
    const { events } = ride(at(-14, 8.5), 3, (_, time) => ({ ...go, throttle: 0.6, steer: time > 0.1 ? 1 : 0, jump: time < 0.05 }), field([h]));
    expect(events.filter((e) => e.type === "leap")).toHaveLength(0);
  });

  it("leaps a jump she has said she will even when she is slowed down on the way, or never sets off at all", () => {
    const h = hurdle("hedge", 0);
    // Let go right after the press: she still leaps it.
    const eased = ride(at(-16, PONY.tops.gallop), 6, (_, time) => ({ ...IDLE_REINS, jump: time < 0.05 }), field([h]));
    expect(eased.events.filter((e) => e.type === "leap")).toHaveLength(1);
    // Stopped short of it: she stands, and has forgotten it by the time she is asked to go on.
    const stopped = ride(at(-20, PONY.tops.gallop), 3, (_, time) => ({ ...IDLE_REINS, brake: 1, jump: time < 0.05 }), field([h]));
    expect(stopped.events.filter((e) => e.type === "leap")).toHaveLength(0);
    expect(stopped.pony.mind.asked).toBeNull();
  });

  it("answers a press that comes when she is already stepping over, so it is never a dead button", () => {
    const h = hurdle("hedge", 0);
    let first = true;
    const { events } = ride(at(-8, 2.4), 6, (pony) => {
      const jump = first && pony.kart.z > -h.deep / 2 - 0.1;
      if (jump) first = false;
      return { ...go, throttle: 0.2, jump };
    }, field([h]));
    expect(events.filter((e) => e.type === "late")).toEqual([{ type: "late", id: h.id, kind: "hedge" }]);
    expect(events.filter((e) => e.type === "leap")).toHaveLength(0);
    expect(events.filter((e) => e.type === "over")).toHaveLength(1);
  });

  it("never stands on top of a jump: let go or told Whoa there, she steps down on the far side first", () => {
    const h = hurdle("hedge", 0);
    for (const brake of [0, 1]) {
      const { pony } = ride(at(-3, 2.4), 6, (p) => (p.kart.z < 0 ? { ...go, throttle: 0.2 } : { ...IDLE_REINS, brake: brake && p.kart.z < 1.6 ? 1 : 0 }), field([h]));
      expect(pony.kart.speed, String(brake)).toBe(0);
      expect(pony.kart.y, String(brake)).toBeLessThan(0.2);
      expect(pony.kart.z, String(brake)).toBeGreaterThan(h.deep / 2);
    }
  });

  it("does not step back over a jump: she stands", () => {
    const h = hurdle("hedge", 0);
    const { pony } = ride(standingPony({ x: 0, z: 4, yaw: 0 }, field([h])), 6, { ...IDLE_REINS, brake: 1 }, field([h]));
    expect(pony.kart.z).toBeGreaterThan(h.deep / 2);
    expect(pony.kart.y).toBeLessThan(0.25);
    // And she walks on out of there.
    expect(ride(pony, 2, go, field([h])).pony.kart.z).toBeGreaterThan(5);
  });

  it("sees the nearest jump she is heading for, and none that lies beside her, behind her or past its ends", () => {
    const [near, far] = [hurdle("hedge", 10), hurdle("log", 30)];
    expect(hurdleAhead({ x: 0, z: 0, yaw: 0 }, [far, near], 40)).toEqual({ hurdle: near, near: 10 - 0.45, deep: near.deep });
    expect(hurdleAhead({ x: 0, z: 0, yaw: 0 }, [far, near], 5)).toBeNull();
    expect(hurdleAhead({ x: 0, z: 0, yaw: Math.PI }, [far, near], 40)).toBeNull();
    expect(hurdleAhead({ x: 7, z: 0, yaw: 0 }, [far, near], 40)).toBeNull();
    expect(hurdleAhead({ x: 0, z: 0, yaw: Math.PI / 2 }, [far, near], 40)).toBeNull();
    // Coming round a bend towards one she is not pointing quite at it yet; but one straight ahead comes first.
    const [bent, beyond] = [{ x: 6, z: 0, yaw: 0 }, hurdle("log", 14, { half: 9 })];
    expect(hurdleAhead(bent, [near], 40)!.hurdle).toBe(near);
    expect(hurdleAhead(bent, [near, beyond], 40)!.hurdle).toBe(beyond);
    expect(hurdleAhead({ ...bent, z: 7 }, [near], 40)).toBeNull();
    // From the other side it is the same jump.
    expect(hurdleAhead({ x: 0, z: 20, yaw: Math.PI }, [near], 40)!.near).toBeCloseTo(9.55, 5);
  });
});

describe("what is in Domino's way", () => {
  const tree = { x: 0, z: 10, reach: 0.4 };

  it("stops softly at a tree, never inside it, and can always turn away or step back", () => {
    const world = field([], { obstacles: [tree] });
    const { trail, events, pony } = ride(at(0, PONY.tops.gallop), 3, go, world);
    for (const p of trail) expect(Math.hypot(p.x - tree.x, p.z - tree.z)).toBeGreaterThan(tree.reach + PONY.radius - 1e-6);
    expect(events.filter((e) => e.type === "bump")).toHaveLength(1);
    for (const steer of [-0.6, 0.6]) {
      const away = ride(pony, 2, { ...go, steer }, world).trail;
      expect(Math.max(...away.map((p) => Math.hypot(p.x - pony.kart.x, p.z - pony.kart.z)))).toBeGreaterThan(3);
    }
    const back = ride(pony, 2, { ...IDLE_REINS, brake: 1 }, world).pony;
    expect(back.kart.z).toBeLessThan(pony.kart.z - 1);
  });

  it("is turned by deep water, slides along it, and is never in it, in the air either", () => {
    const world = field([], { ground: (x) => (x > 5 ? -3 : 0), support: (x) => (x > 5 ? -3 : 0) });
    for (const jump of [false, true]) {
      const { trail, events } = ride(at(0, PONY.tops.canter, 1.1), 4, (_, time) => ({ ...go, jump: jump && Math.floor(time * 6) % 2 === 0 }), world);
      for (const p of trail) expect(p.x).toBeLessThanOrEqual(5);
      expect(trail[trail.length - 1].z).toBeGreaterThan(4);
      if (!jump) expect(events.filter((e) => e.type === "shy").length).toBeGreaterThanOrEqual(1);
    }
  });

  it("shies once however long she is pressed against deep water, and again when she comes back to it later", () => {
    const world = field([], { ground: (x) => (x > 5 ? -3 : 0), support: (x) => (x > 5 ? -3 : 0) });
    const shies = (events: PonyEvent[]) => events.filter((e) => e.type === "shy").length;
    for (const yaw of [Math.PI / 2, 1.1, 0.4]) {
      const pressed = ride(at(0, PONY.tops.canter, yaw), 14, () => go, world);
      expect(shies(pressed.events), `turned ${yaw}`).toBe(1);
      const off = ride(pressed.pony, 4, { ...IDLE_REINS, brake: 1 }, world);
      expect(shies(off.events)).toBe(0);
      expect(shies(ride(off.pony, 5, () => go, world).events), `turned ${yaw}, again`).toBe(1);
    }
  });

  it("cannot be stuck: from anywhere among trees, walls, jumps and water, some way of riding gets her away", () => {
    const rng = createRng(5);
    const obstacles = Array.from({ length: 30 }, () => ({ x: randRange(rng, -20, 20), z: randRange(rng, -20, 20), reach: randRange(rng, 0.3, 1.2) }));
    const world = field([hurdle("hedge", 6), hurdle("log", -7, { yaw: 1.2 })], { obstacles, ground: (x) => (x > 18 ? -3 : 0), support: (x) => (x > 18 ? -3 : 0) });
    let pony = standingPony({ x: 0, z: 0, yaw: 0 }, world);
    let reins: PonyInput = go;
    let still = 0;
    let freed = 0;
    let where = pony.kart;
    // Whatever holds her up, a child who turns, walks on or steps back is soon out of it.
    const ways: PonyInput[] = [-1, 0, 1].flatMap((steer) => [{ ...go, steer }, { ...IDLE_REINS, brake: 1, steer }]);
    for (let i = 0; i < 60 * 120; i++) {
      // Now and then something else, as a small child's hands do.
      if (i % 40 === 0) reins = { throttle: rng() < 0.7 ? 1 : 0, brake: rng() < 0.2 ? 1 : 0, steer: randRange(rng, -1, 1), jump: rng() < 0.3 };
      pony = stepPony(pony, reins, 1 / 60, world).pony;
      const { x, z } = pony.kart;
      expect(Number.isFinite(x + z + pony.kart.y + pony.kart.yaw + pony.kart.speed)).toBe(true);
      expect(x).toBeLessThanOrEqual(18);
      for (const o of obstacles) expect(Math.hypot(o.x - x, o.z - z)).toBeGreaterThan(o.reach + PONY.radius - 0.35);
      if (Math.hypot(x - where.x, z - where.z) > 1) {
        where = pony.kart;
        still = 0;
      } else if (++still % 120 === 0) {
        const far = ways.map((way) => ride(pony, 4, way, world).pony.kart).map((to) => Math.hypot(to.x - x, to.z - z));
        expect(Math.max(...far), `${x.toFixed(1)}, ${z.toFixed(1)}: ${far.map((f) => f.toFixed(1))}`).toBeGreaterThan(1.5);
        freed++;
      }
    }
    expect(freed).toBeGreaterThan(5);
  });
});

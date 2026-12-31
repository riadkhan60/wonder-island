/** What floats round a sleeping cloud and how it looks at every moment: its bubbles, its breath, its yawn and its nightcap. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { HOME_LID, BOAT } from "@/game/chapter/sea";
import { NEAR, risen, snoresOf } from "@/game/chapter/snores";
import { RESCUE, newSea, type SeaState } from "@/game/chapter/rescue";
import { fly } from "@/test/bigRescue";
import { bounds, corners, facesOf, paintedIn, ready, triangles } from "@/test/models";
import { GREAT_BLANKET } from "./clouds";
import { CLOUDS, SNORES } from "./palette";
import { CAP, SNORE, awakeLook, buildNightcap, cloudLook, greatLook, newLook, snoreLook } from "./snoring";

const at = (over: Partial<SeaState["islands"]["snow"]>, now = 100): SeaState => {
  const sea = newSea([], 0);
  return { ...sea, now, islands: { ...sea.islands, snow: { ...sea.islands.snow, ...over } } };
};
const look = (sea: SeaState) => cloudLook(sea, "snow", newLook());

describe("a cloud asleep", () => {
  it("breathes in and out slowly with its eyes shut, and no two of them together", () => {
    const heights: number[] = [];
    for (let now = 100; now < 112; now += 0.05) {
      const { face, awake, tall, wide } = look(at({}, now));
      expect(face).toBe("asleep");
      expect(awake).toBe(0);
      heights.push(tall);
      // What it takes in height it gives in width: it is soft, and does not grow.
      expect(Math.abs(wide * wide * tall - 1)).toBeLessThan(0.02);
    }
    expect(Math.max(...heights)).toBeGreaterThan(1.02);
    expect(Math.max(...heights)).toBeLessThan(1.07);
    expect(Math.min(...heights)).toBeGreaterThan(0.95);
    const breaths = heights.filter((tall, i) => i > 0 && i < heights.length - 1 && tall > heights[i - 1] && tall >= heights[i + 1]).length;
    expect(breaths).toBeGreaterThanOrEqual(2);
    expect(breaths).toBeLessThanOrEqual(4);
    expect(cloudLook(at({}), "forest", newLook()).tall).not.toBeCloseTo(look(at({})).tall, 3);
  });

  it("is seen to breathe just as it is heard to: every one of them, and the great one", () => {
    const sleeps = newSea([], 0);
    const all = [...GUEST_WORLDS, "airfield"] as const;
    for (const world of all) {
      const tall = (now: number) => (world === "airfield" ? greatLook({ ...sleeps, now }, newLook()) : cloudLook({ ...sleeps, now }, world, newLook())).tall - 1;
      // As far as it goes, in the middle of a breath.
      const most = Math.max(...Array.from({ length: 160 }, (_, i) => tall(100 + i * 0.04)));
      for (let now = 100; now < 107; now += 0.13) expect(tall(now) / most, `${world} ${now}`).toBeCloseTo(risen(world, now), 1);
    }
  });

  it("wobbles for a moment whenever one of its bubbles pops", () => {
    const { islands } = newSea([], 0);
    const popped = islands.snow.popped.map((_, i) => (i === 0 ? 100 : null));
    const tall = (now: number, pops: (number | null)[]) => look(at({ popped: pops }, now)).tall;
    const none = islands.snow.popped.map(() => null);
    let most = 0;
    for (let t = 0; t < 0.6; t += 0.02) most = Math.max(most, Math.abs(tall(100 + t, popped) - tall(100 + t, none)));
    expect(most).toBeGreaterThan(0.05);
    expect(most).toBeLessThan(0.16);
    expect(tall(101.6, popped)).toBeCloseTo(tall(101.6, none), 2);
  });

  it("yawns and stretches at the last of them, and then has its eyes open for good, but for a blink", () => {
    const popped = newSea([], 0).islands.snow.popped.map(() => 100);
    const yawning = look(at({ stage: "waking", since: 100, popped }, 100 + RESCUE.wakes * 0.6));
    expect(yawning.face).toBe("yawning");
    expect(yawning.tall).toBeGreaterThan(1.1);
    const up = 100 + RESCUE.wakes;
    const awake = look(at({ stage: "waking", since: 100, popped, up }, up + 1.5));
    expect(awake.face).toBe("awake");
    // Its colour comes over it as it gets up.
    expect(look(at({ stage: "waking", since: 100, popped, up }, up + 0.05)).awake).toBeLessThan(0.2);
    expect(awake.awake).toBeGreaterThan(0.9);
    let shut = 0;
    let blinks = 0;
    let was = "awake";
    for (let now = 200; now < 230; now += 1 / 60) {
      const { face } = look(at({ stage: "following", since: 110, popped, up }, now));
      expect(["awake", "blinking"]).toContain(face);
      if (face === "blinking") shut++;
      if (face === "blinking" && was === "awake") blinks++;
      was = face;
    }
    expect(blinks).toBeGreaterThan(4);
    expect(blinks).toBeLessThan(14);
    expect(shut / (30 * 60)).toBeLessThan(0.06);
  });

  it("goes over from one look to the next without a jerk", () => {
    const popped = newSea([], 0).islands.snow.popped.map((_, i, all) => 100 - (all.length - 1 - i) * 1.3);
    let was: number | null = null;
    for (let now = 90; now < 110; now += 1 / 60) {
      const stage = now < 100 ? "asleep" : now < 104 ? "waking" : "boarding";
      const up = now >= 100 + RESCUE.wakes ? 100 + RESCUE.wakes : null;
      const { tall } = look(at({ stage, since: now < 100 ? 0 : now < 104 ? 100 : 104, popped: popped.map((pop) => (pop <= now ? pop : null)), up }, now));
      if (was !== null) expect(Math.abs(tall - was), `at ${(now - 100).toFixed(2)}`).toBeLessThan(0.03);
      was = tall;
    }
  });
});

describe("a cloud that is wide awake", () => {
  const looks = (seed: number, seconds = 40) => Array.from({ length: seconds * 60 }, (_, i) => ({ now: i / 60, ...awakeLook(i / 60, seed, newLook()) }));

  it("has all its colour and its eyes open, and blinks for a moment every few seconds, at times of its own", () => {
    const shut = new Map<number, Set<number>>();
    for (const seed of [0, 1, 7, 17]) {
      const all = looks(seed);
      expect(all.every(({ awake, up, away }) => awake === 1 && up === 0 && away === 0)).toBe(true);
      expect(new Set(all.map(({ face }) => face))).toEqual(new Set(["awake", "blinking"]));
      const blinks = all.filter(({ face }, i) => face === "blinking" && all[i - 1]?.face !== "blinking").length;
      expect(blinks, `${seed}`).toBeGreaterThanOrEqual(8);
      expect(blinks, `${seed}`).toBeLessThanOrEqual(16);
      shut.set(seed, new Set(all.flatMap(({ face }, i) => (face === "blinking" ? [i] : []))));
      // An eighth of a second or so, and not longer.
      expect(shut.get(seed)!.size / blinks, `${seed}`).toBeLessThan(12);
    }
    for (const [a, one] of shut) for (const [b, other] of shut) if (a < b) expect([...one].filter((i) => other.has(i)).length / one.size, `${a} and ${b}`).toBeLessThan(0.5);
  });

  it("breathes lightly, and not in step with the next one", () => {
    const [one, other] = [looks(3), looks(4)].map((all) => all.map(({ tall }) => tall));
    expect(Math.max(...one)).toBeGreaterThan(1.01);
    expect(Math.max(...one)).toBeLessThan(1.03);
    expect(Math.min(...one)).toBeLessThan(0.99);
    expect(Math.max(...one.map((tall, i) => Math.abs(tall - other[i])))).toBeGreaterThan(0.01);
    for (const { tall, wide } of looks(3)) expect(Math.abs(wide * wide * tall - 1)).toBeLessThan(0.02);
  });
});

describe("the great cloud", () => {
  const great = (over: Partial<SeaState>) => greatLook({ ...newSea([...GUEST_WORLDS], 0), ...over }, newLook());

  it("sleeps through everything, wobbles at every Hooray, and wakes and floats up when it has heard enough", () => {
    expect(great({ now: 50 }).face).toBe("asleep");
    expect(great({ now: 50 }).up).toBe(0);
    const moved = [0.05, 0.1, 0.15, 0.3].map((t) => Math.abs(great({ now: 60 + t, phase: "round", since: 58, cheers: [60] }).tall - great({ now: 60 + t, phase: "round", since: 58 }).tall));
    expect(Math.max(...moved)).toBeGreaterThan(0.03);
    // At the second Hooray it is said that it opens one eye: so it does, a little after the shout, and keeps it open.
    const round = (t: number, cheers: readonly number[]) => great({ now: 60 + t, phase: "round", since: 50, cheers }).face;
    expect(round(5, [60])).toBe("asleep");
    expect(round(0.1, [56, 60])).toBe("asleep");
    for (const t of [0.5, 2, 5]) expect(round(t, [56, 60])).toBe("peeping");
    const opening = (t: number) => great({ now: 70 + t, phase: "opening", since: 70 });
    expect(opening(0.7).face).toBe("yawning");
    expect(opening(0.7)).toMatchObject({ up: 0, away: 0 });
    expect(opening(3).face).toBe("awake");
    let was = opening(0);
    for (let t = 0; t < RESCUE.great.opens; t += 1 / 30) {
      const is = opening(t);
      for (const way of ["up", "away"] as const) {
        expect(is[way]).toBeGreaterThanOrEqual(was[way] - 1e-9);
        // No faster than twenty metres in a second.
        expect(is[way] - was[way]).toBeLessThan(20 / 30);
      }
      was = is;
    }
    // The airfield is to be seen, under it and before it.
    expect(was.up).toBeGreaterThan(HOME_LID.top);
    expect(Math.max(...GREAT_BLANKET.map(({ z, sz }) => z + sz)) - was.away).toBeLessThan(-12);
    expect(great({ now: 90, phase: "done", since: 80 })).toMatchObject({ up: was.up, away: was.away });
    // And it goes nowhere before it has woken up.
    for (const phase of ["flying", "round"] as const) expect(great({ now: 90, phase, since: 80 })).toMatchObject({ up: 0, away: 0 });
  });

  it("floats up and away before her, and she never comes too near", () => {
    const from = { ...newSea(GUEST_WORLDS, 0), phase: "round" as const, cheers: [-9, -5], since: -12 };
    let [nearest, furthest] = [Infinity, 0];
    fly((sea) => ({ steer: 0, throttle: 0, brake: 0, hop: sea.now > 0.2 }), {
      from,
      fps: 60,
      look: (sea) => {
        if (sea.phase !== "opening") return;
        const { x, y, z } = sea.plane;
        const { up, away } = greatLook(sea, newLook());
        for (const puff of GREAT_BLANKET) {
          // Room for more than all of her and the camera's look at its face.
          const off = Math.hypot((x - puff.x) / (puff.sx + 9), (y + 1 - BOAT.deck - up - puff.y) / (puff.sy + 9), (z - puff.z + away) / (puff.sz + 9));
          expect(off, `${(sea.now - sea.since).toFixed(2)} s`).toBeGreaterThan(1);
        }
        const [face] = GREAT_BLANKET;
        nearest = Math.min(nearest, z - (face.z + face.sz - away));
        furthest = Math.max(furthest, z - (face.z + face.sz - away));
      },
    });
    // It stays before her with its face: neither under her nose nor far off.
    expect(nearest).toBeGreaterThan(12);
    expect(furthest).toBeLessThan(65);
  });

  it("wears a nightcap, which sits on its head", () => {
    const cap = buildNightcap();
    ready(cap);
    expect(triangles(cap)).toBeLessThan(760);
    const box = bounds(corners(cap));
    expect(box.max.y - box.min.y).toBeGreaterThan(5);
    // Its brim goes all the way into the puff it sits on.
    const brim = corners(cap).filter((p) => p.y < box.min.y + 0.35);
    const head = GREAT_BLANKET[0];
    for (const p of brim) {
      const [x, y, z] = [CAP.x + p.x, CAP.y + p.y, CAP.z + p.z];
      expect(((x - head.x) / head.sx) ** 2 + ((y - head.y) / head.sy) ** 2 + ((z - head.z) / head.sz) ** 2).toBeLessThan(1);
    }
    expect(CAP.y + box.max.y + BOAT.deck).toBeGreaterThan(HOME_LID.top + 2);
    expect(new Set(facesOf(cap).map((face) => face.colour.getHexString())).size).toBeGreaterThanOrEqual(3);
    expect(paintedIn(cap, CLOUDS.pompom).length).toBeGreaterThan(20);
  });
});

describe("a bubble of a snore", () => {
  it("is big enough to fly at, and smaller than how near is near enough", () => {
    expect(SNORE.radius).toBeGreaterThan(1.2);
    expect(SNORE.radius).toBeLessThan(NEAR.reach * 0.5);
    // Its note fits in it.
    expect(SNORE.note).toBeLessThan(SNORE.radius * 1.5);
  });

  it("floats there until he comes, swells and is gone in a moment, and its note flies up out of it", () => {
    const calm = snoreLook(null, 50, 0);
    expect(calm.bubble).toBeGreaterThan(0.9);
    expect(calm.bubble).toBeLessThan(1.1);
    expect(calm.note).toBe(1);
    expect(calm.up).toBe(0);
    let was = snoreLook(50, 50, 0);
    expect(was.bubble).toBeCloseTo(calm.bubble, 1);
    let most = 0;
    for (let t = 0; t < 1.4; t += 1 / 60) {
      const now = snoreLook(50, 50 + t, 0);
      most = Math.max(most, now.bubble);
      expect(now.up).toBeGreaterThanOrEqual(was.up);
      if (t > 0.25) expect(now.bubble).toBe(0);
      was = now;
    }
    expect(most).toBeGreaterThan(1.15);
    expect(most).toBeLessThan(1.6);
    expect(was).toMatchObject({ bubble: 0, note: 0 });
    expect(snoreLook(50, 50.5, 0).note).toBeGreaterThan(0.5);
    expect(snoreLook(50, 50.5, 0).up).toBeGreaterThan(1);
  });

  it("has a note that is told from the bubble, from the cloud and from the sea", () => {
    const light = (hex: string) => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }).l;
    expect(Math.abs(light(SNORES.note) - light(SNORES.tint))).toBeGreaterThan(0.3);
    expect(Math.max(...GUEST_WORLDS.map(snoresOf)) * 18).toBeGreaterThan(snoresTotal());
  });
});
const snoresTotal = (): number => GUEST_WORLDS.reduce((sum, world) => sum + snoresOf(world), 0);

import { describe, expect, it } from "vitest";
import { ARCHES, CASTLE_FRIENDS, hurdlesInRound } from "@/game/world/castle/layout";
import { COURSE_HALF } from "@/game/world/castle/sites";
import { COURSE, COURSE_LAP, courseDistance, courseNearest } from "@/game/world/castle/terrain";
import { bendAt, poseAt } from "@/game/world/track";
import { eager, halting, idle, rideRace, skilled, steady, steerOn } from "@/test/castleGames";
import { CASTLE_PARK, courseGround } from "./castleSite";
import { GALLOP, gallopGuide, jumpNow, riderPose, startGallop, tickGallop, type GallopEvent, type GallopState } from "./gallopRace";
import { IDLE_REINS, PONY, standingPony, stepPony, type PonyInput } from "./pony";

const SEEDS = [3, 17, 58, 104, 221, 390];
const ground = (race: GallopState) => courseGround(race.round - 1);
const go = (more: Partial<PonyInput> = {}): PonyInput => ({ ...IDLE_REINS, throttle: 1, ...more });
const kinds = (events: readonly GallopEvent[]) => events.map((e) => e.type);

/** Two ponies in the same place, each two metres long and not quite one wide. */
function overlaps(a: { x: number; z: number; yaw: number }, b: { x: number; z: number }): boolean {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  return Math.abs(dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)) < 1.9 && Math.abs(dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw)) < 0.95;
}

describe("the Castle Gallop", () => {
  it("lines all seven friends up with Milo, two rows of four behind the line, nobody in anybody's way", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS) {
        const race = startGallop(round, seed, 5);
        expect(race.phase).toBe("ready");
        expect(new Set(race.riders.map((r) => r.id))).toEqual(new Set(CASTLE_FRIENDS));
        const spots = [race.pony.kart, ...race.riders.map((_, i) => riderPose(race, i))];
        for (const [i, a] of spots.entries()) {
          const at = courseNearest(a.x, a.z)!;
          expect(at.distance).toBeLessThan(COURSE_HALF - PONY.radius);
          expect(at.along).toBeGreaterThan(COURSE_LAP - 9);
          for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2);
        }
      }
    }
    // Who stands where is drawn afresh.
    expect(new Set(Array.from({ length: 40 }, (_, seed) => startGallop(1, seed, 0).riders.map((r) => r.id).join())).size).toBeGreaterThan(20);
  });

  it("is two laps, two laps and three, with four jumps a lap, six and eight, and nobody goes before the word", () => {
    expect(GALLOP.laps).toEqual([2, 2, 3]);
    for (const [i, jumps] of [4, 6, 8].entries()) {
      const { race, events } = rideRace(i + 1, 9, skilled);
      expect(race.place).not.toBeNull();
      expect(events.filter((e) => e.type === "pony" && e.event.type === "leap")).toHaveLength(jumps * GALLOP.laps[i]);
      expect(events.filter((e) => e.type === "lap")).toHaveLength(GALLOP.laps[i] - 1);
      expect(hurdlesInRound(i)).toHaveLength(jumps);
    }
    let race = startGallop(1, 4, 0);
    const start = { ...race.pony.kart };
    for (let t = 1; t < GALLOP.ready * 60 - 2; t++) race = tickGallop(race, t / 60, go({ jump: true }), ground(race)).state;
    expect(race.phase).toBe("ready");
    expect([race.pony.kart.x, race.pony.kart.z]).toEqual([start.x, start.z]);
    expect(race.riders.every((r) => r.speed === 0)).toBe(true);
  });

  it("finishes at any place, cheers, and lets the last of the friends come in", () => {
    let late = 0;
    for (const seed of SEEDS) {
      const { race, events } = rideRace(1, seed, steady);
      expect(race.phase).toBe("done");
      expect(kinds(events).filter((k) => k === "finish")).toHaveLength(1);
      expect(events[events.length - 1]).toEqual({ type: "done", passed: true });
      expect(events).toContainEqual({ type: "finish", place: race.place! });
      const before = race.riders.filter((r) => r.home !== null && r.home < race.place!).length;
      expect(before).toBe(race.place! - 1);
      late += race.riders.filter((r) => r.home !== null && r.home > race.place!).length;
      // Domino has pulled up past the line, and nobody stands on top of her or of one another.
      expect(race.pony.kart.speed).toBe(0);
      const spots = [race.pony.kart, ...race.riders.map((_, i) => riderPose(race, i))];
      for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z), `${seed}: ${i}`).toBeGreaterThan(1.4);
    }
    expect(late).toBeGreaterThan(SEEDS.length);
  }, 30_000);

  it("keeps every friend on the course, out of one another and out of Milo's way, over every jump and never in a wall", () => {
    for (const [round, rider] of [[1, eager], [2, steady], [3, skilled], [1, halting]] as const) {
      let near = 0;
      let crowded = 0;
      let frames = 0;
      let seen = 0;
      rideRace(round, 58, rider, {
        look: (race) => {
          if (race.phase !== "race" || seen++ % 4 !== 0) return;
          frames++;
          const poses = race.riders.map((_, i) => riderPose(race, i));
          const { kart } = race.pony;
          for (const [i, a] of poses.entries()) {
            expect(Math.abs(race.riders[i].side)).toBeLessThan(COURSE_HALF + 0.3);
            expect(a.y).toBeGreaterThan(CASTLE_PARK.support(a.x, a.z) - 0.01);
            // Side by side there is a hand's breadth between them, and nobody rides on another's heels, but for a moment as one makes way.
            if (overlaps(a, kart)) near++;
            for (const b of poses.slice(i + 1)) if (overlaps(a, b)) crowded++;
          }
        },
      });
      expect(near / frames, `Milo, round ${round}`).toBeLessThan(0.025);
      expect(crowded / frames, `the friends, round ${round}`).toBeLessThan(0.04);
    }
  }, 30_000);

  it("takes every friend over every jump, most with a leap and a few stepping over, never through it", () => {
    let leapt = 0;
    let stepped = 0;
    const jumps = hurdlesInRound(2).filter((h) => h.high > 0);
    for (const seed of [3, 17]) {
      const over = new Map<string, number>();
      rideRace(3, seed, skilled, {
        look: (race) => {
          race.riders.forEach((r, i) => {
            const pose = riderPose(race, i);
            for (const h of jumps) {
              const from = Math.abs((((r.progress - h.along) % COURSE_LAP) + COURSE_LAP * 1.5) % COURSE_LAP - COURSE_LAP / 2);
              if (from > h.deep / 2) continue;
              expect(pose.y - CASTLE_PARK.support(pose.x, pose.z), `${r.id} over ${h.id}`).toBeGreaterThan(h.high);
              over.set(`${r.id} ${h.id} ${Math.floor(r.progress / COURSE_LAP)}`, r.leap ? 1 : 0);
            }
          });
        },
      });
      for (const jumped of over.values()) {
        if (jumped) leapt++;
        else stepped++;
      }
    }
    expect(leapt).toBeGreaterThan(150);
    expect(stepped).toBeGreaterThan(10);
    expect(stepped).toBeLessThan(leapt / 2);
  });

  it("tells a child who stands still what to do every twelve seconds or so, and one who has wandered off where the way is", () => {
    const { events } = rideRace(1, 5, idle, { fps: 30, most: 60 });
    expect(kinds(events).filter((k) => k === "waiting").length).toBeGreaterThanOrEqual(4);
    expect(kinds(events)).not.toContain("astray");
    // Backwards is no way on either.
    const back = rideRace(1, 5, () => ({ ...IDLE_REINS, brake: 1 }), { fps: 30, most: 40 });
    expect(kinds(back.events)).toContain("waiting");
    expect(back.race.progress).toBeLessThan(0);
    // Ridden straight off over the park, she is shown the way back to where she left it.
    let race = rideRace(1, 5, skilled, { most: 12 }).race;
    const left = race.progress;
    const told: string[] = [];
    for (let i = 1; i < 60 * 30; i++) {
      const away = Math.atan2(-race.pony.kart.x, -race.pony.kart.z) - race.pony.kart.yaw;
      const step = tickGallop(race, 12 + i / 60, go({ steer: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(away), Math.cos(away)) * 2)), throttle: 0.5 }), ground(race));
      race = step.state;
      told.push(...kinds(step.events).filter((k) => k === "astray" || k === "waiting"));
    }
    expect(told.filter((k) => k === "astray").length).toBeGreaterThanOrEqual(2);
    expect(race.astray).toBe(true);
    const way = gallopGuide(race);
    expect(courseDistance(way.x, way.z)).toBeLessThan(0.5);
    expect(Math.abs(courseNearest(way.x, way.z)!.along - ((race.progress + COURSE_LAP) % COURSE_LAP))).toBeLessThan(12);
    expect(race.progress - left).toBeLessThan(40);
  });

  it("counts only the way round: across the park is no short cut, and from wherever she is the arrow brings her back to it and round", () => {
    for (const place of [{ x: 0, z: 20 }, { x: 25, z: 44 }, { x: -30, z: 45 }, { x: -52, z: -45 }, { x: 40, z: -35 }]) {
      let race = rideRace(1, 5, skilled, { most: 14 }).race;
      const had = race.progress;
      race = { ...race, pony: standingPony({ ...place, yaw: 1 }, CASTLE_PARK) };
      race = tickGallop(race, race.time + 1 / 60, IDLE_REINS, ground(race)).state;
      expect(race.progress, `${place.x}, ${place.z}`).toBeLessThan(had + 1);
    }
    // From just off the way she only has to follow the arrow.
    let race = rideRace(1, 5, skilled, { most: 14 }).race;
    const at = poseAt(COURSE, race.progress);
    race = { ...race, pony: standingPony({ x: at.x - at.dirZ * 11, z: at.z + at.dirX * 11, yaw: 0 }, CASTLE_PARK) };
    const had = race.progress;
    for (let i = 1; i < 60 * 12; i++) {
      const way = gallopGuide(race);
      const { kart } = race.pony;
      const off = Math.atan2(way.x - kart.x, way.z - kart.z) - kart.yaw;
      race = tickGallop(race, 14 + i / 60, go({ throttle: 0.6, steer: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(off), Math.cos(off)) * 2)) }), ground(race)).state;
    }
    expect(race.progress).toBeGreaterThan(had + 40);
  });

  it("lights the Jump button in good time for the first jumps, and Leo calls; then a child who jumps well is left to it, until two are missed", () => {
    // Pressed the moment it is lit, every jump is a clean one.
    let calls = 0;
    let missing = false;
    const lit: number[] = [];
    const { events } = rideRace(2, 17, (race) => ({ steer: steerOn(race), throttle: 0.9, brake: 0, jump: !missing && race.progress % 60 < 59 && jumpNow(race) }), {
      look: (race, now) => {
        for (const e of now) {
          if (e.type === "call") {
            calls++;
            lit.push(race.progress);
          }
        }
        missing = race.progress > COURSE_LAP * 0.5 && race.progress < COURSE_LAP;
      },
    });
    expect(calls).toBeGreaterThanOrEqual(3);
    // The first two are called; then she is left to it, and called again after two missed.
    expect(lit.filter((p) => p < COURSE_LAP * 0.5)).toHaveLength(2);
    expect(lit.filter((p) => p > COURSE_LAP * 0.5).length).toBeGreaterThan(0);
    const leaps = events.flatMap((e) => (e.type === "pony" && e.event.type === "leap" ? [e.event.clean] : []));
    expect(leaps.length).toBeGreaterThan(5);
    expect(leaps.filter((clean) => clean).length / leaps.length).toBeGreaterThan(0.9);
    // One who does not hear it, or cannot find the button, is called once for each jump and not all the way up to it.
    const deaf = rideRace(1, 17, (race) => ({ steer: steerOn(race), throttle: 0.7, brake: 0, jump: false }), { most: 60 });
    const over = deaf.events.filter((e) => e.type === "pony" && e.event.type === "over").length;
    expect(over).toBeGreaterThan(2);
    expect(kinds(deaf.events).filter((k) => k === "call").length).toBeLessThanOrEqual(over + 1);
  });

  it("does not take a key held since before the start for the word to jump", () => {
    const { events } = rideRace(1, 17, (race) => ({ steer: steerOn(race), throttle: 0.7, brake: 0, jump: true }), { most: 20 });
    expect(events.filter((e) => e.type === "pony" && (e.event.type === "hop" || e.event.type === "leap"))).toEqual([]);
  });

  it("says only what is true: at the pace on each banner Domino keeps to the mown way through the bend, and flat out she cannot at the sharpest", () => {
    const through = (from: number, throttle: number) => {
      const start = poseAt(COURSE, from);
      let pony = standingPony({ x: start.x, z: start.z, yaw: Math.atan2(start.dirX, start.dirZ) }, CASTLE_PARK);
      const pace = throttle * PONY.tops.gallop;
      pony = { kart: { ...pony.kart, speed: pace }, mind: { ...pony.mind, gait: throttle < 0.7 ? "canter" : "gallop" } };
      let out = 0;
      for (let i = 0; i < 60 * 5; i++) {
        const { kart } = pony;
        const at = courseNearest(kart.x, kart.z)!;
        // The child turns when the bend is there, not before: aiming only just ahead.
        const to = poseAt(COURSE, at.along + 2 + pace * 0.3);
        const off = Math.atan2(to.x - kart.x, to.z - kart.z) - kart.yaw;
        out = Math.max(out, at.distance);
        pony = stepPony(pony, { steer: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(off), Math.cos(off)) * 3)), throttle, brake: 0, jump: false }, 1 / 60, { ...CASTLE_PARK, hurdles: [] }).pony;
        if (at.along > from + 40) break;
      }
      return out;
    };
    const canters = ARCHES.filter((a) => a.word === "canter");
    for (const arch of canters) expect(through(arch.along, PONY.tops.canter / PONY.tops.gallop), arch.id).toBeLessThan(COURSE_HALF - 1);
    expect(Math.max(...canters.map((arch) => through(arch.along, 1)))).toBeGreaterThan(COURSE_HALF);
    // And between a gallop banner and the next one the way never bends too sharply to gallop.
    for (const arch of ARCHES.filter((a) => a.word === "gallop")) for (let d = 0; d < 20; d++) expect(Math.abs(bendAt(COURSE, arch.along + d)), arch.id).toBeLessThan(1 / 13.2);
  });

  it("speaks of a bend only when she has really run wide of one at a gallop, and not over and over", () => {
    const { events } = rideRace(1, 17, (race) => ({ steer: steerOn(race) * 0.55, throttle: 1, brake: 0, jump: false }), { most: 60 });
    const wide = events.filter((e) => e.type === "wide").length;
    expect(wide).toBeGreaterThan(0);
    expect(wide).toBeLessThan(4);
    expect(kinds(rideRace(1, 17, steady).events)).not.toContain("wide");
    // A child who canters and lets her wander off the mown way is not told to go more slowly: that is not why.
    let off = 0;
    const wandered = rideRace(1, 17, (race) => ({ steer: race.progress % 100 > 28 && race.progress % 100 < 48 ? 0 : steerOn(race), throttle: 0.7, brake: 0, jump: false }), {
      most: 60,
      look: (race) => {
        if (courseDistance(race.pony.kart.x, race.pony.kart.z) > COURSE_HALF + 1.5) off++;
      },
    });
    expect(off).toBeGreaterThan(30);
    expect(kinds(wandered.events)).not.toContain("wide");
  });

  it("names a friend he passes now and then, and always tells the place", () => {
    const { events } = rideRace(3, 390, steady);
    const passed = events.flatMap((e) => (e.type === "passed" ? [e.rider] : []));
    expect(passed.length).toBeGreaterThan(1);
    for (const rider of passed) expect(CASTLE_FRIENDS).toContain(rider);
    // Never two in a breath.
    let last = -Infinity;
    rideRace(3, 390, steady, {
      look: (race, now) => {
        if (!now.some((e) => e.type === "passed")) return;
        expect(race.played - last).toBeGreaterThan(4);
        last = race.played;
      },
    });
  });

  it("goes the same at 30, 60, 90, 120 and 144 pictures a second", () => {
    for (const rider of [skilled, steady]) {
      const runs = [30, 60, 90, 120, 144].map((fps) => rideRace(1, 104, rider, { fps }));
      const took = runs.map((r) => r.took);
      expect(Math.max(...took) - Math.min(...took), took.map((t) => t.toFixed(1)).join()).toBeLessThan(took[1] * 0.02);
      const places = runs.map((r) => r.race.place!);
      expect(Math.max(...places) - Math.min(...places), places.join()).toBeLessThanOrEqual(1);
    }
  }, 30_000);

  it("stands still while the child's hands are busy with something else, and the others wait too", () => {
    let race = rideRace(1, 5, skilled, { most: 12 }).race;
    for (let i = 1; i < 60 * 8; i++) race = tickGallop(race, 12 + i / 60, null, ground(race)).state;
    expect(race.pony.kart.speed).toBe(0);
    const had = race.progress;
    for (const r of race.riders) expect(r.progress - had).toBeLessThan(GALLOP.wait + 6);
  });

  it("does not run on by itself, nor count time that nobody saw go by", () => {
    const race = rideRace(1, 5, skilled, { most: 12 }).race;
    const later = tickGallop(race, race.time + 600, go(), ground(race)).state;
    expect(later.progress - race.progress).toBeLessThan(2);
    expect(tickGallop(later, later.time, go(), ground(later))).toEqual({ state: later, events: [] });
  });
});

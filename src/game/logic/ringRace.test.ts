import { describe, expect, it } from "vitest";
import { TAU, angleDelta } from "@/game/core/math";
import { createRng } from "@/game/core/rng";
import { COURSES, RINGS, RING_REACH } from "@/game/world/airfield/courses";
import { AIRFIELD_FRIENDS, laidGround } from "@/game/world/airfield/layout";
import { HANGAR, HANGARS } from "@/game/world/airfield/sites";
import { terrainHeight } from "@/game/world/airfield/terrain";
import { nearestOnTrack, poseAt, wrapAlong } from "@/game/world/track";
import { HELD, LITTLE_TAPS, ace, anyButton, backwards, cutter, dizzy, flyRings, halting, idle, keys, rests, steady, tapping, wobbly, type Pilot } from "@/test/airfieldGames";
import { RACE_SKY } from "./airfieldSite";
import { PLANE, type PlaneInput } from "./plane";
import { RING_RACE, calledWay, courseOf, isTaken, nextRing, placeNow, raceGlow, riderNamed, riderPose, ringGuide, startRingRace, tickRingRace, type RingRaceEvent, type RingRaceState } from "./ringRace";

const SEEDS = [3, 17, 58, 104, 221, 390];
const NOTHING: PlaneInput = { steer: 0, throttle: 0, brake: 0 };
const kinds = (events: readonly RingRaceEvent[]) => events.map((e) => e.type);
const count = (events: readonly RingRaceEvent[], type: RingRaceEvent["type"]) => events.filter((e) => e.type === type).length;
const ringsIn = (round: number) => RINGS[round - 1].length * RING_RACE.laps[round - 1];

/** A race that is under way, with Buttercup set down where the test wants her. */
function underWay(round: number, over: (race: RingRaceState) => Partial<RingRaceState> = () => ({}), seed = 5): RingRaceState {
  let race = startRingRace(round, seed, 0);
  for (let i = 1; race.phase === "ready"; i++) race = tickRingRace(race, i / 60, null, RACE_SKY).state;
  return { ...race, ...over(race) };
}
/** So many seconds of a race, with the same hands all the time or with hands that look. */
function on(race: RingRaceState, seconds: number, hands: PlaneInput | null | Pilot, look: (now: RingRaceState) => void = () => {}): { race: RingRaceState; events: RingRaceEvent[] } {
  const events: RingRaceEvent[] = [];
  const from = race.time;
  let now = race;
  for (let i = 1; i <= Math.round(seconds * 60); i++) {
    const step = tickRingRace(now, from + i / 60, typeof hands === "function" ? hands(now) : hands, RACE_SKY);
    now = step.state;
    events.push(...step.events);
    look(now);
  }
  return { race: now, events };
}
/** Buttercup so many metres before a ring, so far to its right and above it, flying straight at it. */
function before(race: RingRaceState, ring: number, far: number, side = 0, up = 0): Partial<RingRaceState> {
  const rings = RINGS[race.round - 1];
  const at = rings[ring % rings.length];
  const along = Math.floor(ring / rings.length) * courseOf(race.round).length + at.along;
  const y = at.y + up;
  const plane = { ...race.plane, x: at.x - at.dirX * far - at.dirZ * side, z: at.z - at.dirZ * far + at.dirX * side, y, level: y, yaw: Math.atan2(at.dirX, at.dirZ), speed: PLANE.cruise, lift: 0, turning: 0, steer: 0 };
  return { plane, progress: along - far, next: ring };
}

/** How near two planes are to touching: less than 1 and they do. Each is four metres across its wings, under four long and two high. */
const nearness = (a: { x: number; y: number; z: number; yaw: number }, b: { x: number; y: number; z: number }) => {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const along = Math.abs(dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)) / 3.4;
  const side = Math.abs(dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw)) / 3.6;
  return Math.max(along, side, Math.abs(b.y - a.y) / 1.5);
};

describe("the start of the Ring Race", () => {
  it("has all seven friends in the air with Milo, each in a place of their own, and him in the last row where he sees them all", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of SEEDS) {
        const race = startRingRace(round, seed, 5);
        expect(race.phase).toBe("ready");
        expect(new Set(race.riders.map((r) => r.id))).toEqual(new Set(AIRFIELD_FRIENDS));
        const spots = [race.plane, ...race.riders.map((_, i) => riderPose(race, i))];
        for (const [i, a] of spots.entries()) {
          expect(a.y).toBeGreaterThan(Math.max(0, terrainHeight(a.x, a.z), laidGround(a.x, a.z)) + 2);
          for (const b of spots.slice(i + 1)) expect(nearness(a, b), `${round} ${seed}`).toBeGreaterThan(1.2);
        }
        for (const r of race.riders) expect(r.progress).toBeGreaterThan(race.progress - 0.01);
      }
    }
    // Who flies where is drawn afresh.
    expect(new Set(Array.from({ length: 40 }, (_, seed) => startRingRace(1, seed, 0).riders.map((r) => r.id).join())).size).toBeGreaterThan(20);
  });

  it("flies them all up to the line together, at an easy pace, whatever the child does meanwhile, and gives the word before the first is there", () => {
    for (const round of [1, 2, 3]) {
      let race = startRingRace(round, 9, 0);
      const before = race;
      const events: RingRaceEvent[] = [];
      let i = 0;
      while (race.phase === "ready") {
        const last = race;
        const step = tickRingRace(race, ++i / 60, { steer: 1, throttle: 1, brake: 0, hop: true }, RACE_SKY);
        race = step.state;
        events.push(...step.events);
        if (race.phase !== "ready") break;
        const moved = Math.hypot(race.plane.x - last.plane.x, race.plane.z - last.plane.z);
        expect(moved * 60).toBeCloseTo(RING_RACE.upTo, 1);
        // Nobody gets any further ahead of anybody.
        race.riders.forEach((r, k) => expect(r.progress - race.progress).toBeCloseTo(before.riders[k].progress - before.progress, 6));
      }
      expect(i / 60).toBeCloseTo(RING_RACE.ready, 1);
      expect(kinds(events)).toEqual(["ready", "go"]);
      for (const r of race.riders) expect(r.progress).toBeLessThan(0);
      expect(race.progress).toBeGreaterThan(-25);
      expect(race.plane.airborne).toBe(true);
      // A Loop held since before the word is no loop.
      expect(on(race, 1, { ...NOTHING, hop: true }).race.plane.loop).toBe(0);
      expect(on(on(race, 0.1, NOTHING).race, 0.5, { ...NOTHING, hop: true }).race.plane.loop).toBeGreaterThan(0);
    }
  });
});

describe("the laps", () => {
  it("are two, two and three, with every ring to be flown through once a lap", () => {
    expect(RING_RACE.laps).toEqual([2, 2, 3]);
    for (const round of [1, 2, 3]) {
      const { race, events } = flyRings(round, 9, ace);
      expect(race.phase).toBe("done");
      expect(events.filter((e) => e.type === "lap")).toEqual(Array.from({ length: RING_RACE.laps[round - 1] - 1 }, (_, i) => ({ type: "lap", lap: i + 1, left: RING_RACE.laps[round - 1] - i - 1 })));
      expect(count(events, "ring") + count(events, "miss")).toBe(ringsIn(round));
      // Whoever flies as well as can be flies through all but every one of them.
      expect(count(events, "miss"), `${round}`).toBeLessThanOrEqual(1);
      expect(race.progress).toBeGreaterThanOrEqual(courseOf(round).length * RING_RACE.laps[round - 1]);
    }
    expect(COURSES.map((_, i) => courseOf(i + 1))).toEqual(COURSES);
    // A round there is none of is flown as the nearest there is.
    expect(startRingRace(0, 1, 0).round).toBe(1);
    expect(startRingRace(9, 1, 0).round).toBe(3);
  });

  it("take a minute or two, not a second", () => {
    const took = [1, 2, 3].map((round) => flyRings(round, 17, steady).took);
    expect(took[0]).toBeGreaterThan(40);
    expect(took[0]).toBeLessThan(65);
    expect(took[2]).toBeGreaterThan(85);
    expect(took[2]).toBeLessThan(125);
    expect(took[1]).toBeGreaterThan(took[0]);
    expect(took[2]).toBeGreaterThan(took[1]);
  });

  it("are finished at any place, with a cheer, and the others come home one after another", () => {
    let late = 0;
    for (const seed of SEEDS) {
      const { race, events } = flyRings(1, seed, steady);
      expect(count(events, "finish")).toBe(1);
      expect(events[events.length - 1]).toEqual({ type: "done", passed: true });
      expect(events).toContainEqual({ type: "finish", place: race.place! });
      const homes = race.riders.map((r) => r.home).filter((home) => home !== null);
      expect(homes.filter((home) => home < race.place!)).toHaveLength(race.place! - 1);
      expect(new Set([...homes, race.place]).size).toBe(homes.length + 1);
      expect(Math.max(...homes, race.place!)).toBe(homes.length + 1);
      late += homes.filter((home) => home > race.place!).length;
      expect(events.filter((e) => e.type === "home").map((e) => e.place).sort((a, b) => a - b)).toEqual([...homes].sort((a, b) => a - b));
    }
    expect(late).toBeGreaterThan(SEEDS.length);
  }, 30_000);
});

describe("a ring", () => {
  it("gives a push when it is flown through, more notes to the tune for every one in a row, and nothing is lost by missing one", () => {
    const race = underWay(1, (r) => before(r, 2, 6));
    const through = on(race, 1, NOTHING);
    expect(through.events).toContainEqual({ type: "ring", row: 1 });
    expect(through.race.next).toBe(3);
    expect(through.race.plane.speed).toBeGreaterThan(PLANE.cruise + 1.5);
    const again = on({ ...through.race, ...before(through.race, 3, 6) }, 1, NOTHING);
    expect(again.events).toContainEqual({ type: "ring", row: 2 });

    const past = on(underWay(1, (r) => before(r, 2, 6, RING_REACH + 4)), 1.2, NOTHING);
    expect(count(past.events, "ring")).toBe(0);
    expect(count(past.events, "miss")).toBe(1);
    expect(past.race.next).toBe(3);
    expect(past.race.plane.speed).toBeCloseTo(PLANE.cruise, 0);
    expect(past.race.progress).toBeGreaterThan(race.progress);
    // The row begins again after a miss.
    expect(on({ ...past.race, row: 4, ...before(past.race, 3, 6, RING_REACH + 4) }, 1.2, NOTHING).race.row).toBe(0);
  });

  it("counts if Milo is inside it, whichever side of its middle, and not if he passes by it, over it or under it", () => {
    const passes = (side: number, up: number) => {
      // Set down so near that nothing has the time to draw her in.
      const { events } = on(underWay(2, (r) => before(r, 5, 0.4, side, up)), 0.1, NOTHING);
      return count(events, "ring") === 1;
    };
    for (const [side, up] of [[0, 0], [3.9, 0], [-3.9, 0], [0, 3.9], [0, -3.9], [2.7, 2.7], [-2.7, -2.7]]) expect(passes(side, up), `${side}, ${up}`).toBe(true);
    for (const [side, up] of [[4.6, 0], [-4.6, 0], [0, 4.6], [3.4, 3.4], [-3.4, 3.4]]) expect(passes(side, up), `${side}, ${up}`).toBe(false);
  });

  it("draws her gently in if she would only just miss it, twice as much while the rings are called, and lets a child who flies by fly by", () => {
    const over = (side: number, up: number, calling: boolean) => {
      const { race, events } = on(underWay(2, (r) => ({ ...before(r, 5, 18, side, up), calling, idle: 0, said: true })), 1.45, NOTHING);
      return { through: count(events, "ring") === 1, race };
    };
    for (const side of [-1, 1]) {
      expect(over(side * 5.4, 0, false).through, `${side}`).toBe(true);
      expect(over(side * 8.4, 0, false).through, `${side}`).toBe(false);
    }
    expect(over(0, 4.9, false).through).toBe(true);
    // Never at a pace that a child would see her slide at.
    let most = 0;
    let last = underWay(2, (r) => ({ ...before(r, 5, 20, 6, 0), calling: true }));
    on(last, 1.4, NOTHING, (now) => {
      const { dirX, dirZ } = RINGS[1][5];
      const aside = (p: { x: number; z: number }) => -p.x * dirZ + p.z * dirX;
      most = Math.max(most, Math.abs(aside(now.plane) - aside(last.plane)) * 60);
      last = now;
    });
    expect(most).toBeGreaterThan(1);
    expect(most).toBeLessThan(5.5);
  });

  it("is shown to fly to next, and is the one the way leads to", () => {
    const race = underWay(1);
    expect(nextRing(race)).toEqual(RINGS[0][0]);
    const { race: last } = flyRings(1, 3, ace, { most: 400 });
    expect(nextRing(last)).toBeNull();
    const far = underWay(1, (r) => before(r, 3, 45));
    const guide = ringGuide(far);
    const on = nearestOnTrack(COURSES[0], guide.x, guide.z)!;
    expect(on.distance).toBeLessThan(0.5);
    expect(on.along - far.progress).toBeGreaterThan(5);
    expect(on.along).toBeLessThanOrEqual(RINGS[0][3].along + 1);
  });
});

describe("a child who needs a hand", () => {
  it("has the first two rings called, the way each of them hangs, in good time and once each", () => {
    for (const round of [1, 2, 3]) {
      const calls: { ring: number; away: number; way: string }[] = [];
      flyRings(round, 58, ace, {
        most: 40,
        look: (race, events) => {
          for (const e of events) {
            if (e.type !== "call") continue;
            const ring = nextRing(race)!;
            calls.push({ ring: race.next, away: Math.hypot(ring.x - race.plane.x, ring.z - race.plane.z) / race.plane.speed, way: e.way });
          }
        },
      });
      expect(calls.map((c) => c.ring)).toEqual([0, 1]);
      for (const c of calls) {
        expect(c.away).toBeGreaterThan(1.2);
        expect(c.away).toBeLessThan(3.2);
      }
    }
  });

  it("has them called again after two missed, until two are caught, and the button that is needed glows", () => {
    // High over the second course, with nobody touching the pedals: she passes over the rings.
    const high = on(underWay(2, (r) => ({ ...before(r, 1, 30, 0, 12), calling: false, caught: 0, missed: 0 })), 12, (now) => ({ ...NOTHING, steer: ace(now)!.steer }), (now) => {
      if (!now.calling) expect(raceGlow(now)).toBeNull();
    });
    expect(count(high.events.slice(0, high.events.findIndex((e) => e.type === "call")), "miss")).toBe(2);
    expect(high.race.calling).toBe(true);
    // Whoever follows the glow alone is soon back in the rings, and then nobody calls any more.
    const { race, events } = on(high.race, 30, keys);
    expect(count(events, "ring")).toBeGreaterThan(3);
    expect(count(events, "call")).toBeGreaterThan(0);
    expect(race.calling).toBe(false);
    expect(raceGlow(race)).toBeNull();
  });

  it("calls up for a ring that hangs higher, down for a lower one, and left and right for one to the side", () => {
    const glow = (side: number, up: number, yaw = 0) =>
      raceGlow(underWay(2, (r) => {
        const at = before(r, 5, 24, side, up);
        return { ...at, plane: { ...at.plane!, yaw: at.plane!.yaw + yaw }, calling: true };
      }));
    expect(glow(0, -4)).toBe("up");
    expect(glow(0, 4)).toBe("down");
    expect(glow(-9, 0)).toBe("right");
    expect(glow(9, 0)).toBe("left");
    expect(glow(0, 0)).toBeNull();
    // It is the way she has to turn that counts, not the side of the course she is on.
    expect(glow(0, 0, 0.6)).toBe("right");
    expect(glow(0, 0, -0.6)).toBe("left");
    // Nothing glows for anybody who needs no help.
    expect(raceGlow(underWay(2, (r) => ({ ...before(r, 5, 24, 0, -4), calling: false })))).toBeNull();
  });

  it("is shown the way by the arrow just as the glow and the words have it, on the course and off it", () => {
    let [aside, up] = [0, 0];
    for (const astray of [false, true]) {
      for (const side of [-24, -9, 0, 9, 24]) {
        for (const high of [-4, 0, 4]) {
          for (const yaw of [-2.4, -0.6, 0, 0.6, 2.4]) {
            const race = underWay(2, (r) => {
              const at = before(r, 5, 24, side, high);
              return { ...at, plane: { ...at.plane!, yaw: at.plane!.yaw + yaw }, calling: !astray, astray };
            });
            const [glow, guide, what] = [raceGlow(race), ringGuide(race), `${astray} ${side} ${high} ${yaw}`];
            const right = -angleDelta(race.plane.yaw, Math.atan2(guide.x - race.plane.x, guide.z - race.plane.z));
            if (glow === "right" || glow === "left") expect(Math.sign(right), what).toBe(glow === "right" ? 1 : -1);
            else if (glow) expect(Math.sign(guide.y - race.plane.y), what).toBe(glow === "up" ? 1 : -1);
            else expect(Math.max(Math.abs(right) / 0.25, Math.abs(guide.y - race.plane.y) / 1.6), what).toBeLessThanOrEqual(1.0001);
            if (glow === "right" || glow === "left") aside++;
            else if (glow) up++;
            // He who has flown off is brought back to the very ring he left out.
            if (astray) expect(guide, what).toEqual({ x: RINGS[1][5].x, y: RINGS[1][5].y, z: RINGS[1][5].z });
            else expect(guide.y, what).toBe(RINGS[1][5].y);
          }
        }
      }
    }
    expect(Math.min(aside, up)).toBeGreaterThan(5);
  });

  it("needs neither Up nor Down in the first round: she keeps to the height of the rings by herself", () => {
    const { race, events } = flyRings(1, 104, (r) => ({ ...ace(r)!, throttle: 0, brake: 0 }));
    expect(race.phase).toBe("done");
    expect(count(events, "miss")).toBeLessThanOrEqual(1);
    // In the others she stays where she is flown, and that is what the pedals are for.
    const level = flyRings(2, 104, (r) => ({ ...ace(r)!, throttle: 0, brake: 0 }));
    expect(count(level.events, "miss")).toBeGreaterThan(5);
    expect(count(level.events, "ring")).toBeGreaterThan(5);
  });

  it("finishes without touching anything at all, in every round, and is told how to steer", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of [3, 58]) {
        for (const hands of [idle, () => null] as Pilot[]) {
          const told: number[] = [];
          const { race, events, took } = flyRings(round, seed, hands, { look: (now, heard) => heard.forEach((e) => e.type === "waiting" && told.push(now.played)) });
          expect(race.phase, `${round}`).toBe("done");
          expect(took).toBeLessThan(200);
          expect(count(events, "waiting")).toBeGreaterThan(1);
          // Now and then, and not on and on.
          told.slice(1).forEach((at, i) => expect(at - told[i]).toBeGreaterThan(12));
          expect(count(events, "astray")).toBe(0);
        }
      }
    }
  }, 60_000);

  it("finishes with nothing but taps as well, on the right buttons or on any at all, and about as soon as without touching anything", () => {
    for (const round of [1, 2, 3]) {
      const alone = flyRings(round, 5, idle).took;
      for (const [hold, every] of LITTLE_TAPS) {
        for (const pilot of [tapping(keys, hold, every, (race) => race.played), anyButton<RingRaceState>(hold, every, 7, (race) => race.played)]) {
          const { race, took } = flyRings(round, 5, pilot, { fps: 30, most: 300 });
          expect(race.phase, `round ${round}, ${hold} of ${every}`).toBe("done");
          expect(took, `round ${round}, ${hold} of ${every}`).toBeLessThan(alone * 1.2);
        }
      }
      // Nor does the Loop button held down keep her from it.
      expect(flyRings(round, 5, () => ({ ...NOTHING, hop: true }), { fps: 30, most: 300 }).race.phase, `${round}`).toBe("done");
    }
  });

  it("comes home too if he never lets go of a button: she takes him a good way round by herself, now and then", () => {
    const wrong: string[] = [];
    const never: [string, () => Pilot][] = [
      ...HELD.map((held): [string, () => Pilot] => [JSON.stringify(held), () => () => held]),
      ["any button, one after another", () => anyButton<RingRaceState>(3, 3, 7, (s) => s.played)],
    ];
    for (const round of [1, 2, 3]) {
      for (const [name, pilot] of never) {
        let [mark, since, longest] = [0, 0, 0];
        const { race, took } = flyRings(round, 5, pilot(), {
          fps: 30,
          most: 500,
          look: (s, events) => {
            if (s.phase !== "race") since = s.played;
            if (s.progress > mark + RING_RACE.stuck.under) [mark, since] = [s.progress, s.played];
            longest = Math.max(longest, s.played - since);
            // Nothing is asked of him that he cannot do just now.
            const asked = events.filter((e) => ["waiting", "astray", "call"].includes(e.type)).map((e) => e.type);
            if (isTaken(s) && (asked.length > 0 || raceGlow(s) !== null || calledWay(s) !== null)) wrong.push(`round ${round}, ${name}: asked for ${asked.join() || "a button"} at ${s.played.toFixed(1)}`);
          },
        });
        if (race.phase !== "done" || took > 360 || longest > RING_RACE.stuck.after + 22) wrong.push(`round ${round}, ${name}: ${race.phase} after ${took.toFixed(0)} s, ${longest.toFixed(0)} s in one place`);
      }
    }
    expect(wrong.slice(0, 8)).toEqual([]);
  });

  it("is back on the course soon from wherever he lets go, and never flown round and round one place", () => {
    const rng = createRng(29);
    const wrong: string[] = [];
    for (let i = 0; i < 240; i++) {
      const round = 1 + (i % 3);
      const from = underWay(round, (race) => {
        const progress = race.progress + rng() * courseOf(round).length;
        const at = poseAt(courseOf(round), progress + rng() * 60);
        const [way, far, side] = [rng() * TAU, Math.sqrt(rng()) * (RACE_SKY.edge - 10), rng() * 24 - 12];
        // Anywhere at all; or beside the course a little further round, and flying it the wrong way.
        const [x, z, y, yaw] = i % 4 === 0 ? [Math.sin(way) * far, Math.cos(way) * far, 14 + rng() * 26, rng() * TAU] : [at.x - at.dirZ * side, at.z + at.dirX * side, at.y, Math.atan2(-at.dirX, -at.dirZ) + rng() - 0.5];
        return { progress, next: RINGS[round - 1].filter((ring) => ring.along < progress).length, idle: 9, plane: { ...race.plane, x, y, z, level: y, yaw, speed: PLANE.cruise, lift: 0, turning: 0, steer: 0 } };
      });
      let now = from;
      while (now.progress < from.progress + 5 && now.time < from.time + 30) now = tickRingRace(now, now.time + 1 / 30, null, RACE_SKY).state;
      if (now.progress < from.progress + 5) wrong.push(`round ${round}, from ${from.plane.x.toFixed(0)} ${from.plane.z.toFixed(0)}, ${from.progress.toFixed(0)} m round: still at ${now.plane.x.toFixed(0)} ${now.plane.z.toFixed(0)}`);
    }
    expect(wrong).toEqual([]);
  }, 30_000);

  it("is never taken along like that while he gets round, however he flies, and has the wheel again right after", () => {
    for (const pilot of [ace, steady, keys, wobbly, halting, idle, cutter]) for (const round of [1, 3]) flyRings(round, 5, pilot, { fps: 30, look: (s) => expect(isTaken(s)).toBe(false) });
    // For as long as she takes him nothing he holds turns her, though she loops for him; and then the first touch does.
    let taken = false;
    let done = false;
    const right: PlaneInput = { steer: 1, throttle: 0, brake: 0 };
    flyRings(1, 5, () => right, {
      most: 60,
      look: (s) => {
        if (done) return;
        if (taken && !isTaken(s)) {
          done = true;
          let after = s;
          for (let i = 1; i <= 75; i++) after = tickRingRace(after, s.time + i / 60, right, RACE_SKY).state;
          expect(angleDelta(s.plane.yaw, after.plane.yaw)).toBeLessThan(-0.3);
        }
        if (!taken && isTaken(s)) {
          const [turned, looped] = [on(s, 1, right).race.plane, on(s, 1, { ...right, hop: true }).race.plane];
          expect(turned.loop).toBe(0);
          expect(looped.loop).toBeGreaterThan(0);
          expect(angleDelta(turned.yaw, looped.yaw)).toBeCloseTo(0, 1);
        }
        taken = isTaken(s);
      },
    });
    expect(done).toBe(true);
  });

  it("has the wheel for some seconds in between, but not for as long again if he gets nowhere with it", () => {
    for (const round of [1, 2, 3]) {
      const waits: number[] = [];
      let was: RingRaceState | null = null;
      flyRings(round, 5, () => HELD[0], {
        fps: 30,
        most: 150,
        look: (s) => {
          if (was && isTaken(s) === isTaken(was)) return;
          // The time before the word go is not his: nobody can get on then.
          if (isTaken(s) && !isFinite(was!.till)) expect(s.played - s.since).toBeGreaterThan(RING_RACE.stuck.after - 0.1);
          // Not the first time, and not when he had got on for a while.
          if (was && isTaken(s) && isFinite(was.till) && s.progress - was.progress < RING_RACE.stuck.under) waits.push(s.played - was.played);
          was = s;
        },
      });
      expect(waits.length, `${round}`).toBeGreaterThan(1);
      expect(Math.min(...waits), `${round}`).toBeGreaterThan(5);
      expect(Math.max(...waits), `${round}`).toBeLessThan(12);
    }
  });

  it("steers for as long as a tap lasts, even while she finds her own way", () => {
    let from: RingRaceState | null = null;
    flyRings(2, 9, dizzy(3), { most: 40, look: (race) => void (from ??= race.phase === "race" && race.played - race.since > 3 ? race : null) });
    const lost = on(from!, 3, NOTHING).race;
    expect(lost.led).toBe(true);
    const [left, right] = [-1, 1].map((steer) => on(lost, 0.3, { ...NOTHING, steer }).race);
    expect(angleDelta(right.plane.yaw, left.plane.yaw)).toBeGreaterThan(0.1);
    expect(left.led && right.led).toBe(true);
    // And she loops for him without giving up her way.
    const loops = on(lost, 0.5, { ...NOTHING, hop: true }).race;
    expect(loops.plane.loop).toBeGreaterThan(0);
    expect(loops.led).toBe(true);
    // Held for longer, she is the child's.
    expect(on(lost, 1.4, { ...NOTHING, steer: 1 }).race.led).toBe(false);
  });

  it("is left alone while she flies as she should: nobody takes the wheel on a straight, or while a child steers", () => {
    // Hands off on a long straight: she flies as she always does.
    const straight = underWay(1, () => ({}));
    on(straight, 3, NOTHING, (now) => expect(now.led).toBe(false));
    // Hands on, and off the course: she goes where she is steered.
    const away = underWay(1, (r) => ({ ...before(r, 4, 20, 14), idle: 0 }));
    on(away, 1.5, { ...NOTHING, steer: 0.3 }, (now) => expect(now.led).toBe(false));
    const { yaw } = on(away, 1.5, { ...NOTHING, steer: 0.3 }).race.plane;
    expect(yaw).toBeLessThan(away.plane.yaw - 0.2);
    // Hands off for a while: she finds her way back, and is let go of when she is on it again.
    const back = on(away, 10, NOTHING);
    expect(back.race.progress).toBeGreaterThan(away.progress + 60);
    expect(nearestOnTrack(COURSES[0], back.race.plane.x, back.race.plane.z)!.distance).toBeLessThan(9);
    let led = 0;
    on(away, 20, NOTHING, (now) => {
      if (now.led) led++;
    });
    expect(led).toBeGreaterThan(30);
    expect(led).toBeLessThan(20 * 60 * 0.8);
  });
});

describe("a child who flies somewhere else", () => {
  it("is shown the way after a few seconds, and again every so often, but only while it is needed", () => {
    for (const pilot of [backwards(30), dizzy(30)]) {
      const { race, events } = flyRings(1, 17, pilot);
      expect(race.phase).toBe("done");
      expect(count(events, "astray")).toBeGreaterThanOrEqual(2);
      expect(count(events, "astray")).toBeLessThanOrEqual(4);
      let first = Infinity;
      let shown = false;
      flyRings(1, 17, pilot, {
        most: 80,
        look: (now, told) => {
          if (told.some((e) => e.type === "astray") && first === Infinity) first = now.played - now.since;
          if (now.astray) shown = true;
          if (now.phase === "race" && now.played - now.since > 45) expect(now.astray).toBe(false);
        },
      });
      expect(first).toBeLessThan(9);
      expect(shown).toBe(true);
    }
  }, 30_000);

  it("wins nothing by it: no lap is flown the wrong way, and none across", () => {
    // However long he flies the wrong way, it is no lap: and once he has done so for long enough, she turns round with him.
    const wrong = on(underWay(1), RING_RACE.stuck.after - 0.5, backwards(100));
    expect(wrong.race.progress).toBeLessThan(40);
    expect(count(wrong.events, "lap")).toBe(0);
    // Straight across the garden from one side of the lagoon to the other, past half of the rings.
    const across = underWay(1, (r) => ({ ...before(r, 2, 2), next: 2 }));
    const west = { ...across, plane: { ...across.plane, x: 60, z: -34, yaw: -Math.PI / 2 } };
    const over = on(west, 9, (now) => ({ ...NOTHING, steer: Math.sin(now.played) * 0.06 }));
    expect(over.race.plane.x).toBeLessThan(-40);
    expect(over.race.progress - across.progress).toBeLessThan(60);
    // Whoever leaves out every other ring and cuts the corners gets round, but wins nothing by it.
    let behind = 0;
    for (const round of [1, 2, 3]) {
      const [cuts, flies] = [cutter, ace].map((pilot) => [5, 42, 58].map((seed) => flyRings(round, seed, pilot, { fps: 30 }).race));
      expect(cuts.map((race) => race.phase)).toEqual(["done", "done", "done"]);
      const places = (races: RingRaceState[]) => races.reduce((sum, race) => sum + race.place!, 0);
      expect(places(cuts), `${round}`).toBeGreaterThanOrEqual(places(flies) - 1);
      behind += places(cuts) - places(flies);
    }
    expect(behind).toBeGreaterThan(0);
  }, 30_000);

  it("finds the race again at the ring that was left out, flown through from whichever side or flown past", () => {
    // Beyond the third ring and well away from the course, on the way back to it.
    const lost = (side: number) =>
      underWay(1, (r) => {
        const at = before(r, 2, -30, side);
        return { ...at, plane: { ...at.plane!, yaw: at.plane!.yaw + Math.PI }, progress: RINGS[0][2].along - 12, astray: true, moved: r.played - 9, told: r.played };
      });
    let found: RingRaceState | null = null;
    const back = on(lost(0), 3.4, NOTHING, (now) => {
      if (now.next === 3) found ??= now;
    });
    expect(count(back.events, "ring")).toBe(1);
    // At that very ring, and not where he had got to before.
    expect(found!.progress).toBeGreaterThanOrEqual(RINGS[0][2].along);
    expect(found!.astray).toBe(false);
    expect(back.race.next).toBe(3);
    expect(back.race.astray).toBe(false);
    expect(Math.abs(back.race.progress - RINGS[0][2].along)).toBeLessThan(3.5);
    const past = on(lost(10), 3.4, NOTHING);
    expect(count(past.events, "ring")).toBe(0);
    expect(count(past.events, "miss")).toBe(1);
    expect(past.race.astray).toBe(false);
    // Too far away it is not found.
    expect(on(lost(18), 3.4, NOTHING).race.next).toBe(2);
    // The line hangs in the first ring of a lap: coming back to that one ends the lap too.
    const line = underWay(1, (r) => {
      const at = before(r, 8, -20);
      return { ...at, plane: { ...at.plane!, yaw: at.plane!.yaw + Math.PI }, progress: COURSES[0].length - 12, astray: true, moved: r.played - 9, told: r.played };
    });
    expect(on(line, 2, NOTHING).events).toContainEqual({ type: "lap", lap: 1, left: 1 });
  });

  it("is shown the way to the line when the last ring is behind him", () => {
    for (const round of [1, 2, 3]) {
      const last = ringsIn(round);
      const course = courseOf(round);
      // Past the last ring of all, turned round, and with her wheel held a little to one side for good.
      const lost = (yaw: number) =>
        underWay(round, (r) => {
          const at = before(r, last - 1, -12);
          return { ...at, next: last, plane: { ...at.plane!, yaw: at.plane!.yaw + yaw } };
        });
      expect(nextRing(lost(0))).toBeNull();
      // As long as he is on the course there is no ring to call, so nothing glows, whichever way she is turned.
      for (const yaw of [0.6, -0.6]) expect(raceGlow({ ...lost(yaw), calling: true }), `${round} ${yaw}`).toBeNull();
      for (const yaw of [2.4, -2.4]) {
        const strayed = on(lost(yaw), 4, { ...NOTHING, steer: Math.sign(yaw) * 0.25 }).race;
        expect(strayed.phase, `${round} ${yaw}`).toBe("race");
        expect(strayed.astray, `${round} ${yaw}`).toBe(true);
        // The arrow points at the course between the last ring and the line.
        const guide = ringGuide(strayed);
        const near = nearestOnTrack(course, guide.x, guide.z)!;
        expect(near.distance).toBeLessThan(0.5);
        expect(wrapAlong(course, near.along - RINGS[round - 1].at(-1)!.along)).toBeLessThan(course.length - RINGS[round - 1].at(-1)!.along + 7);
        // The button that glows takes him there: a child who presses that one, and holds the wheel a little to one side whenever none does, is soon home.
        expect(raceGlow(strayed), `${round} ${yaw}`).not.toBeNull();
        const { race } = on(strayed, 40, (now) => {
          const glows = raceGlow(now);
          return { steer: glows === "right" ? 1 : glows === "left" ? -1 : Math.sign(yaw) * 0.1, throttle: glows === "up" ? 1 : 0, brake: glows === "down" ? 1 : 0 };
        });
        expect(race.place, `${round} ${yaw}`).not.toBeNull();
      }
    }
  }, 30_000);

  it("has found the race again at the ring he comes back to, however aslant he catches it", () => {
    for (const round of [1, 2, 3]) for (const yaw of [2, 2.4, 2.8, -2, -2.4, -2.8]) {
      const lost = underWay(round, (r) => {
        const at = before(r, 2, 6);
        const ring = RINGS[round - 1][2];
        const way = at.plane!.yaw + yaw;
        // Through it on the side that he comes from, with its middle still in front of him.
        const right = -ring.dirZ * Math.sin(way) + ring.dirX * Math.cos(way);
        const aside = -3 * Math.sign(right);
        const [x, z] = [ring.x - ring.dirZ * aside - Math.sin(way) * 4, ring.z + ring.dirX * aside - Math.cos(way) * 4];
        return { ...at, plane: { ...at.plane!, yaw: way, x, z }, progress: ring.along - 25, astray: true, moved: r.played - 9, told: r.played };
      });
      let caught: RingRaceState | null = null;
      const { events } = on(lost, 1, NOTHING, (now) => {
        if (now.next === 3) caught ??= now;
      });
      expect(count(events, "ring"), `${round} ${yaw}`).toBe(1);
      expect(caught!.astray, `${round} ${yaw}`).toBe(false);
      expect(caught!.progress, `${round} ${yaw}`).toBeGreaterThanOrEqual(RINGS[round - 1][2].along);
    }
  });

  it("keeps all the way he has got: no ring he catches, and none he comes back to, puts him back by as much as a hand", () => {
    for (const round of [1, 2, 3]) for (const pilot of [ace, wobbly, dizzy(12)]) {
      let far = -Infinity;
      flyRings(round, 23, pilot, {
        fps: 30,
        look: (now) => {
          expect(now.progress, `${round} at ${now.played.toFixed(1)} s`).toBeGreaterThanOrEqual(far);
          far = now.progress;
        },
      });
      expect(far).toBeGreaterThan(courseOf(round).length);
    }
  }, 30_000);

  it("is waited for: the others fly round on one wheel till Milo comes, near enough to be seen, and go on when he does", () => {
    for (const round of [1, 2, 3]) {
      let together = Infinity;
      let furthest = 0;
      let looked = false;
      const crowded: string[] = [];
      const left: number[] = [];
      const { race } = flyRings(round, 104, dizzy(45), {
        look: (now) => {
          const on = now.riders.filter((r) => r.circle !== null && r.home === null);
          const since = now.played - now.since;
          if (now.phase !== "race" || since > 60) return;
          if (since > 45) {
            if (on.length === 0) left.push(since);
            return;
          }
          // Once she takes him along he is coming, and they go on, one after another.
          if (now.till > 0) return;
          if (on.length === 7) together = Math.min(together, since);
          now.riders.forEach((_, i) => {
            const at = riderPose(now, i);
            furthest = Math.max(furthest, Math.hypot(at.x - now.plane.x, at.z - now.plane.z));
          });
          // All go round the same place, one behind the other.
          if (since < together + 6) return;
          if (new Set(on.map((r) => r.progress)).size !== 1) crowded.push(`${since.toFixed(1)} s: more than one wheel`);
          // Evenly spread in each of its rows, once they have had a while to it.
          for (const row of since > together + 13 ? [0, 1] : []) {
            looked = true;
            const turns = on.filter((r) => r.rank % 2 === row).map((r) => ((r.circle!.turned % TAU) + TAU) % TAU).sort((a, b) => a - b);
            const gaps = turns.map((t, i) => (i > 0 ? t - turns[i - 1] : t - turns[turns.length - 1] + TAU));
            if (Math.max(...gaps) > (TAU / turns.length) * 1.4) crowded.push(`${since.toFixed(1)} s: row ${row} is spread ${gaps.map((g) => g.toFixed(1)).join(" ")}`);
          }
          for (const i of now.riders.keys()) for (let k = i + 1; k < 7; k++) if (nearness(riderPose(now, i), riderPose(now, k)) < 1) crowded.push(`${since.toFixed(1)} s: ${now.riders[i].id} and ${now.riders[k].id}`);
        },
      });
      expect(together, `${round}`).toBeLessThan(12);
      expect(looked, `${round}`).toBe(true);
      expect(furthest, `${round}`).toBeLessThan(135);
      expect(crowded.slice(0, 3), `${round}`).toEqual([]);
      expect(left[0], `${round}`).toBeLessThan(60);
      expect(race.phase).toBe("done");
    }
  }, 30_000);

  it("is waited for where there is room to go round: clear of the hangars, the windsock and everything else", () => {
    // Milo stops coming where the place to wait would be in or beside a hangar, or beside the windsock.
    for (const [round, from] of [[3, 7], [3, 8.5], [3, 12], [3, 13.5], [2, 26]] as const) {
      const faults: string[] = [];
      let waited = 0;
      flyRings(round, 17, rests(from), {
        most: from + 40,
        look: (now) => {
          now.riders.forEach((r, i) => {
            if (!r.circle) return;
            waited++;
            const at = riderPose(now, i);
            const where = `${r.id} at ${at.x.toFixed(0)}, ${at.z.toFixed(0)}`;
            if (at.y < RACE_SKY.top(at.x, at.z) + 1.5) faults.push(`${where}: too low`);
            for (const thing of RACE_SKY.rounds) if (at.y < thing.top && Math.hypot(at.x - thing.x, at.z - thing.z) < thing.radius + PLANE.berth) faults.push(`${where}: beside a thing`);
            for (const h of HANGARS) if (at.y < 1.6 + HANGAR.radius + 2 && Math.abs(at.x - h.x) < HANGAR.halfLength + 2 && Math.abs(at.z - h.z) < HANGAR.radius + 2) faults.push(`${where}: at the ${h.id} hangar`);
          });
        },
      });
      expect(waited, `${round}, ${from}`).toBeGreaterThan(3000);
      expect(faults.slice(0, 3), `${round}, ${from}`).toEqual([]);
    }
  }, 30_000);
});

describe("the seven friends", () => {
  it("line up in another order every time, and each is found by name, so that nobody is drawn in somebody else's plane", () => {
    const orders = new Set<string>();
    for (const seed of SEEDS) {
      const race = startRingRace(1, seed, 0);
      orders.add(race.riders.map((r) => r.id).join());
      for (const id of AIRFIELD_FRIENDS) expect(race.riders[riderNamed(race, id)].id).toBe(id);
    }
    expect(orders.size).toBeGreaterThan(3);
  });

  it("keep out of one another, out of Milo's way and out of everything that stands about", () => {
    for (const [round, pilot] of [[1, steady], [2, keys], [3, ace], [1, halting], [3, wobbly], [2, dizzy(25)]] as const) {
      let [frames, near, crowded] = [0, 0, 0];
      const faults: string[] = [];
      for (const seed of [58, 104]) {
        let seen = 0;
        flyRings(round, seed, pilot, {
          fps: 30,
          look: (race) => {
            if (race.phase === "ready" || seen++ % 2 !== 0) return;
            frames++;
            const poses = race.riders.map((_, i) => riderPose(race, i));
            for (const [i, a] of poses.entries()) {
              const id = `${race.riders[i].id} at ${race.played.toFixed(1)} s of ${seed}`;
              if (nearness(race.plane, a) < 1) near++;
              for (const b of poses.slice(i + 1)) if (nearness(a, b) < 1) crowded++;
              const ground = Math.max(0, terrainHeight(a.x, a.z), laidGround(a.x, a.z));
              if (a.y < ground + 1) faults.push(`${id}: ${(a.y - ground).toFixed(1)} over the ground`);
              for (const thing of RACE_SKY.rounds) if (a.y < thing.top && Math.hypot(a.x - thing.x, a.z - thing.z) < thing.radius + 1) faults.push(`${id}: in the thing at ${thing.x.toFixed(0)}, ${thing.z.toFixed(0)}`);
              for (const h of HANGARS) {
                const [aside, high] = [Math.abs(a.z - h.z), a.y - 1.6 + 0.9];
                const middle = Math.hypot(aside, high);
                if (Math.abs(a.x - h.x) < HANGAR.halfLength + 1 && middle > HANGAR.radius - 1.6 && middle < HANGAR.radius + 1.5) faults.push(`${id}: in the ${h.id} hangar's roof`);
              }
            }
          },
        });
      }
      expect(faults.slice(0, 3), `round ${round}`).toEqual([]);
      expect(near / frames, `Milo, round ${round}`).toBeLessThan(0.02);
      expect(crowded / frames, `the friends, round ${round}`).toBeLessThan(0.04);
    }
  }, 60_000);

  it("fly smoothly, at a pace a plane can fly at, and nobody turns or jumps all at once", () => {
    for (const [round, pilot] of [[1, dizzy(30)], [2, steady], [3, halting]] as const) {
      let last: ReturnType<typeof riderPose>[] | null = null;
      const faults: string[] = [];
      flyRings(round, 17, pilot, {
        look: (race) => {
          const poses = race.riders.map((_, i) => riderPose(race, i));
          poses.forEach((a, i) => {
            const b = last?.[i];
            if (!b) return;
            const id = `${race.riders[i].id} at ${race.played.toFixed(2)} s`;
            const moved = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) * 60;
            if (moved < 7 || moved > 27) faults.push(`${id}: ${moved.toFixed(1)} m/s`);
            const aside = Math.abs(angleDelta(a.yaw, Math.atan2(a.x - b.x, a.z - b.z)));
            if (aside > 0.6) faults.push(`${id}: points ${aside.toFixed(2)} to the side of where it flies`);
            const turned = Math.abs(Math.atan2(Math.sin(a.yaw - b.yaw), Math.cos(a.yaw - b.yaw))) * 60;
            if (turned > 2.4) faults.push(`${id}: turns at ${turned.toFixed(1)}`);
            if (Math.abs(a.lean - b.lean) * 60 > 4 || Math.abs(a.pitch - b.pitch) * 60 > 4) faults.push(`${id}: tips over at once`);
            if (Math.abs(a.lean) > 0.9 || Math.abs(a.pitch) > 0.75) faults.push(`${id}: leans ${a.lean.toFixed(2)}, points ${a.pitch.toFixed(2)}`);
          });
          last = poses;
        },
      });
      expect(faults.slice(0, 4), `round ${round}`).toEqual([]);
    }
  }, 30_000);

  it("fly through nearly all of the rings that Milo sees them come to", () => {
    for (const [round, pilot] of [[1, ace], [2, steady], [3, idle]] as const) {
      const { length } = courseOf(round);
      const past = (progress: number, ring: { along: number }) => ((progress - ring.along) % length + length * 1.5) % length - length / 2;
      let [through, passed] = [0, 0];
      let last: RingRaceState | null = null;
      for (const seed of [3, 221]) {
        last = null;
        flyRings(round, seed, pilot, {
          fps: 30,
          look: (race) => {
            // All together at the start, the outermost of them pass the first ring by.
            for (const [i, r] of last && race.phase === "race" && race.played > 10 ? race.riders.entries() : []) {
              if (r.progress < race.progress + 2) continue;
              for (const ring of RINGS[round - 1]) {
                const [from, to] = [past(last!.riders[i].progress, ring), past(r.progress, ring)];
                if (!(from < 0 && to >= 0 && to - from < 5)) continue;
                passed++;
                if (Math.hypot(r.side, r.up) < RING_REACH - 0.6) through++;
              }
            }
            last = race;
          },
        });
      }
      expect(passed, `round ${round}`).toBeGreaterThan(15);
      expect(through / passed, `round ${round}`).toBeGreaterThan(0.9);
    }
  }, 30_000);

  it("never hang right behind Milo, between him and whoever looks over his shoulder", () => {
    // Behind one who flies on evenly hardly ever, and behind one who sways far from side to side never for more than a moment.
    for (const [pilot, share, most] of [[ace, 0.03, 1.5], [keys, 0.03, 1.5], [steady, 0.08, 2.5]] as const) {
      let [frames, hidden, longest] = [0, 0, 0];
      for (const [round, seed] of [[1, 3], [2, 58], [3, 390]]) {
        const since = new Array<number>(AIRFIELD_FRIENDS.length).fill(0);
        flyRings(round, seed, pilot, {
          fps: 30,
          look: (race) => {
            if (race.phase !== "race") return;
            frames++;
            const { plane } = race;
            race.riders.forEach((_, i) => {
              const a = riderPose(race, i);
              const [dx, dz] = [a.x - plane.x, a.z - plane.z];
              const behind = -(dx * Math.sin(plane.yaw) + dz * Math.cos(plane.yaw));
              const aside = Math.abs(dx * Math.cos(plane.yaw) - dz * Math.sin(plane.yaw));
              const hides = behind > 2 && behind < 11 && aside < 2 && a.y > plane.y - 1.5;
              since[i] = hides ? since[i] + 1 / 30 : 0;
              if (hides) hidden++;
              longest = Math.max(longest, since[i]);
            });
          },
        });
      }
      expect(hidden / frames).toBeLessThan(share);
      expect(longest).toBeLessThan(most);
    }
  }, 30_000);

  it("are named as Milo passes them, now and then and not all at once", () => {
    const told: { at: number; id: string }[] = [];
    flyRings(3, 17, ace, {
      look: (race, events) => {
        for (const e of events) if (e.type === "passed") told.push({ at: race.played, id: e.rider });
      },
    });
    expect(told.length).toBeGreaterThan(1);
    told.slice(1).forEach((e, i) => expect(e.at - told[i].at).toBeGreaterThan(4.9));
  });
});

describe("the places", () => {
  it("are what a child sees: who is ahead is ahead, and side by side nobody changes places to and fro", () => {
    let last = 0;
    let changes = 0;
    const { race } = flyRings(1, 390, steady, {
      look: (now) => {
        const place = placeNow(now);
        expect(place).toBeGreaterThanOrEqual(1);
        expect(place).toBeLessThanOrEqual(8);
        if (now.phase === "race") {
          const ahead = now.riders.filter((r) => r.progress > now.progress).length + 1;
          expect(Math.abs(place - ahead)).toBeLessThanOrEqual(2);
          if (last !== 0 && place !== last) changes++;
        }
        last = place;
      },
    });
    expect(placeNow(race)).toBe(race.place);
    expect(changes).toBeLessThan(40);
  });

  it("go to who flies well: the best wins most of the time, the steady ones are in front as often as not, and nobody is always last", () => {
    const places = (pilot: Pilot, seeds: number) => [1, 2, 3].map((round) => Array.from({ length: seeds }, (_, i) => flyRings(round, i * 37 + 5, pilot, { fps: 30 }).race.place!));
    const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
    const best = places(ace, 8).flat();
    const good = places(steady, 8).flat();
    const weak = places(wobbly, 5).flat();
    const lazy = places(idle, 3).flat();
    expect(best.filter((p) => p === 1).length / best.length).toBeGreaterThan(0.6);
    expect(best.filter((p) => p === 1).length / best.length).toBeLessThan(1);
    expect(mean(good)).toBeGreaterThan(1.5);
    expect(mean(good)).toBeLessThan(4);
    expect(mean(weak)).toBeLessThan(7);
    expect(mean(weak)).toBeGreaterThan(mean(good));
    expect(mean(lazy)).toBeGreaterThan(mean(good));
  }, 240_000);
});

describe("the race as a whole", () => {
  it("is the same from the same seed, and another from another", () => {
    const [a, b, c] = [7, 7, 8].map((seed) => flyRings(2, seed, steady));
    expect(a.race).toEqual(b.race);
    expect(a.events).toEqual(b.events);
    expect(c.race.riders).not.toEqual(a.race.riders);
  });

  it("is the same race at any number of pictures a second", () => {
    for (const pilot of [steady, idle]) {
      const runs = [30, 45, 60, 90, 144].map((fps) => flyRings(2, 58, pilot, { fps }));
      const took = runs.map((r) => r.took);
      expect(Math.max(...took) - Math.min(...took)).toBeLessThan(Math.max(...took) * 0.06);
      const rings = runs.map((r) => count(r.events, "ring"));
      expect(Math.max(...rings) - Math.min(...rings)).toBeLessThanOrEqual(5);
    }
  }, 30_000);

  it("does not move on while the game is paused, and takes no leap after a pause", () => {
    const race = underWay(1);
    expect(tickRingRace(race, race.time, NOTHING, RACE_SKY)).toEqual({ state: race, events: [] });
    const later = tickRingRace(race, race.time + 60, NOTHING, RACE_SKY).state;
    expect(later.time).toBe(race.time + 60);
    expect(later.progress - race.progress).toBeLessThan(2.5);
    const done = { ...race, phase: "done" as const };
    expect(tickRingRace(done, race.time + 1, NOTHING, RACE_SKY).events).toEqual([]);
  });

  it("flies on past the line for the cheer, by herself, whatever is pressed", () => {
    let from: RingRaceState | null = null;
    const { race, events } = flyRings(1, 3, ace, { look: (now) => (from ??= now.phase === "finish" ? now : null) });
    const start = from! as RingRaceState;
    expect(race.played - start.played).toBeCloseTo(RING_RACE.cheer, 1);
    expect(nearestOnTrack(COURSES[0], race.plane.x, race.plane.z)!.distance).toBeLessThan(5);
    expect(Math.hypot(race.plane.x - start.plane.x, race.plane.z - start.plane.z)).toBeGreaterThan(30);
    expect(events.slice(events.findIndex((e) => e.type === "finish")).every((e) => ["finish", "home", "plane", "done"].includes(e.type))).toBe(true);
    const on = poseAt(COURSES[0], race.progress);
    expect(Math.abs(race.plane.y - on.y)).toBeLessThan(3);
  });
});

import { describe, expect, it } from "vitest";
import { sayingTime } from "@/game/audio/director";
import { createRng, randRange } from "@/game/core/rng";
import { CIRCUIT_TRACK, HOP_LINE, LAP_LENGTH, ROAD_CALLS, onRoad, roadNearest, roadSpot } from "@/game/world/city/circuit";
import { WORLD } from "@/game/world/city/config";
import { NPCS } from "@/game/world/city/layout";
import { CIRCUIT } from "@/game/world/city/sites";
import { canalDistance, terrainHeight } from "@/game/world/city/terrain";
import { poseAt } from "@/game/world/track";
import { CITY_AIR, CITY_CUP } from "./cityDriving";
import { HOVER, restingHover, type HoverInput } from "./hover";
import { HOVER_CUP, HOVER_RACERS, hoverGlow, hoverGuide, hoverLap, lookForWays, startHoverCup, tickHoverCup, type HoverCupEvent, type HoverCupState } from "./hoverCup";
import { wrapYaw } from "./kart";

const STEP = 1 / 60;
const NONE: HoverInput = { steer: 0, throttle: 0, brake: 0 };
const GO: HoverInput = { steer: 0, throttle: 1, brake: 0 };
/** Go pumped rather than held: lifted for a blink three times a second. Up against something, a nose does not come round by itself then, and what is told of Back is the way out. */
const PUMPED = (t: number): HoverInput => (Math.floor(t * 60 + 0.5) % 20 === 0 ? NONE : GO);
const L = LAP_LENGTH;

type Hand = (s: HoverCupState, t: number) => HoverInput;

/** The wheel turned towards a point. */
const towards = (racer: HoverCupState["milo"]["racer"], x: number, z: number, keen = 2) => Math.max(-1, Math.min(1, -wrapYaw(Math.atan2(x - racer.x, z - racer.z) - racer.yaw) * keen));

/** A child who looks up the road, holding so much of the pedal, and hops the canal or does not. */
const steady = (throttle = 1, hop = true, look = 0.35): Hand => (s) => {
  const { racer } = s.milo;
  const { along } = roadNearest(racer.x, racer.z);
  const to = roadSpot(along + 7 + racer.speed * look, 0);
  const steer = towards(racer, to.x, to.z);
  return { steer, throttle: Math.abs(steer) > 0.95 ? throttle * 0.6 : throttle, brake: 0, hop: hop && along > HOP_LINE.from && along < HOP_LINE.edge };
};

interface Run {
  state: HoverCupState;
  events: HoverCupEvent[];
  t: number;
}

function race(state: HoverCupState, hand: Hand, seconds: number, look: (s: HoverCupState, events: readonly HoverCupEvent[], t: number) => void = () => {}, dt = STEP, enough: (s: HoverCupState) => boolean = () => false): Run {
  let s = state;
  const events: HoverCupEvent[] = [];
  let t = 0;
  while (t < seconds && s.phase !== "done" && !enough(s)) {
    t += dt;
    const step = tickHoverCup(s, state.time + t, hand(s, t), CITY_CUP);
    // As the hub of the city's games does.
    lookForWays(step.state, CITY_CUP, step.state.time - s.time);
    s = step.state;
    events.push(...step.events);
    look(s, step.events, t);
  }
  return { state: s, events, t };
}

/** Whether a racer can be at a place: on the ground, with nothing too near, and no water too deep for it. */
const roomFor = (x: number, z: number) =>
  terrainHeight(x, z) > WORLD.deepWaterLimit + 0.05 && CITY_AIR.floor(x, z, 9) < terrainHeight(x, z) + 1 && CITY_AIR.obstacles.every((o) => Math.hypot(o.x - x, o.z - z) >= o.reach + HOVER.radius);

const start = (round = 1, seed = 1) => startHoverCup(round, seed, 0, CITY_CUP);
/** On the grid, with the word just given. */
const off = (round = 1, seed = 1) => race(start(round, seed), () => NONE, HOVER_CUP.readyAt[2] + 0.02).state;
const of = <T extends HoverCupEvent["type"]>(events: readonly HoverCupEvent[], type: T) => events.filter((e): e is Extract<HoverCupEvent, { type: T }> => e.type === type);
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** How far apart two racers are, one of which may be flying over the other. */
const clear = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** The same race with nobody in it but Milo, for what has nothing to do with the others. */
const alone = (s: HoverCupState): HoverCupState => ({ ...s, rivals: [], place: 1 });
/** The same race with Milo standing somewhere on the road, having got there by driving. */
const standing = (s: HoverCupState, along: number, side: number, turned = 0): HoverCupState => {
  const spot = roadSpot(along, side);
  const there = put(s, spot.x, spot.z, spot.yaw + turned);
  return { ...there, milo: { ...there.milo, far: along, near: roadNearest(spot.x, spot.z) } };
};
/** The same race with Milo put somewhere else on the way. */
const put = (s: HoverCupState, x: number, z: number, yaw: number, speed = 0): HoverCupState => ({
  ...s,
  milo: { ...s.milo, racer: { ...restingHover({ x, z, yaw }, CITY_AIR, terrainHeight(x, z)), speed } },
});

describe("the start of the Hover Cup", () => {
  it("has all seven friends of the city in it, lined up on the road in front of Milo, where he sees them all", () => {
    expect([...HOVER_RACERS].sort()).toEqual(NPCS.map((npc) => npc.id).sort());
    for (let seed = 1; seed <= 12; seed++) {
      const s = start(1, seed);
      const all = [s.milo.racer, ...s.rivals.map((r) => r.racer)];
      expect(all).toHaveLength(8);
      for (const [i, a] of all.entries()) {
        expect(onRoad(a.x, a.z)).toBe(true);
        for (const b of all.slice(i + 1)) expect(apart(a, b)).toBeGreaterThan(2 * HOVER.radius + 0.5);
      }
      // Nobody stands behind him, between him and the camera.
      expect(s.place).toBe(8);
      expect(s.rivals.filter((r) => r.far > s.milo.far)).toHaveLength(7);
      expect(new Set(s.rivals.map((r) => r.id)).size).toBe(7);
    }
  });

  it("is two laps at first and then three", () => {
    expect([1, 2, 3].map((round) => start(round).laps)).toEqual([2, 3, 3]);
  });

  it("is waved away with words, and nobody moves before the word go, whatever is pressed", () => {
    let first = -1;
    const { events } = race(start(), () => ({ ...GO, hop: true }), 4, (s, _events, t) => {
      const moved = s.rivals.some((r) => r.racer.speed > 0) || s.milo.racer.speed > 0 || s.milo.racer.airborne;
      if (moved && first < 0) first = t;
    });
    expect(events.slice(0, 3).map((e) => e.type)).toEqual(["ready", "steady", "go"]);
    expect(first).toBeGreaterThan(HOVER_CUP.readyAt[2]);
    expect(first).toBeLessThan(HOVER_CUP.readyAt[2] + 0.2);
  });

  it("draws who is quick afresh for each race, and the same for the same race", () => {
    const quickest = new Map<string, number>();
    for (let seed = 1; seed <= 140; seed++) {
      const s = start(1, seed);
      const best = [...s.rivals].sort((a, b) => b.pace - a.pace)[0].id;
      quickest.set(best, (quickest.get(best) ?? 0) + 1);
    }
    expect(quickest.size).toBe(7);
    for (const [id, times] of quickest) expect(times, id).toBeGreaterThan(8);
    expect(start(2, 9)).toEqual(start(2, 9));
  });
});

describe("a race of the Hover Cup", () => {
  it("is won by a child who drives well, from the back of the grid, in any round", () => {
    for (const round of [1, 2, 3]) {
      const places: number[] = [];
      for (let seed = 1; seed <= 6; seed++) {
        const { state, events } = race(off(round, seed), steady(), 200);
        expect(state.phase).toBe("done");
        const [finish] = of(events, "finish");
        places.push(finish.placing);
      }
      expect(places.filter((p) => p === 1).length, `round ${round}: ${places}`).toBeGreaterThanOrEqual(4);
      expect(Math.max(...places), `round ${round}: ${places}`).toBeLessThanOrEqual(3);
    }
  }, 60_000);

  it("has somebody close by to race for a child who drives fairly well, and somebody to catch for one who drives gently", () => {
    const table = (hand: (seed: number) => Hand) =>
      [1, 2, 3].map((round) =>
        [1, 2, 3, 4].map((seed) => {
          let furthest = 0;
          let near = 0;
          let steps = 0;
          const { state } = race(off(round, seed), hand(seed), 260, (s) => {
            if (s.phase !== "race") return;
            steps++;
            furthest = Math.max(furthest, Math.max(...s.rivals.map((r) => r.far)) - s.milo.far);
            if (s.rivals.some((r) => Math.abs(r.far - s.milo.far) < 35)) near++;
          });
          // Somebody is within a few lengths of him most of the way, and the leader never out of sight.
          expect(near / steps, `round ${round}, seed ${seed}`).toBeGreaterThan(0.5);
          expect(furthest, `round ${round}, seed ${seed}`).toBeLessThan(75);
          return state.place;
        }),
      );
    const mean = (places: readonly number[]) => places.reduce((sum, p) => sum + p, 0) / places.length;
    const fair = table((seed) => steady(0.74, seed % 2 === 0));
    expect(mean(fair[0]), `${fair}`).toBeLessThan(2);
    expect(mean(fair[2]), `${fair}`).toBeGreaterThan(1.4);
    expect(mean(fair[2]), `${fair}`).toBeLessThan(4.5);
    const gentle = table(() => steady(0.6, false));
    expect(mean(gentle[0]), `${gentle}`).toBeLessThan(5.6);
    expect(mean(gentle.flat()), `${gentle}`).toBeLessThan(7);
    expect(gentle[0].every((place) => place < 8), `${gentle}`).toBe(true);
  }, 90_000);

  it("has a friend gliding along close behind whoever leads in the first round, and he still comes first", () => {
    for (let seed = 1; seed <= 4; seed++) {
      let [led, near, last] = [0, 0, Infinity];
      const { state } = race(off(1, seed), steady(), 200, (s) => {
        if (s.phase !== "race" || s.place !== 1 || s.lap < 1) return;
        const back = Math.min(...s.rivals.map((r) => s.milo.far - r.far));
        led++;
        if (back < 14) near++;
        if (s.milo.far > s.laps * LAP_LENGTH - 30) last = Math.min(last, back);
      });
      expect(state.place, `seed ${seed}`).toBe(1);
      expect(led, `seed ${seed}`).toBeGreaterThan(100);
      expect(near / led, `seed ${seed}`).toBeGreaterThan(0.75);
      // The last stretch is his.
      expect(last, `seed ${seed}`).toBeGreaterThan(4.5);
    }
  }, 60_000);

  it("leaves whoever leads by himself in later rounds: there nobody keeps close behind him for his sake", () => {
    for (const round of [2, 3]) {
      let [led, near] = [0, 0];
      for (const seed of [1, 2]) {
        race(off(round, seed), steady(), 200, (s) => {
          if (s.phase !== "race" || s.place !== 1 || s.lap < 1) return;
          led++;
          if (Math.min(...s.rivals.map((r) => s.milo.far - r.far)) < 14) near++;
        });
      }
      expect(led, `round ${round}`).toBeGreaterThan(100);
      expect(near / led, `round ${round}`).toBeLessThan(0.3);
    }
  }, 60_000);

  it("is finished in any place, and everybody is cheered: the round is always won", () => {
    const { state, events } = race(off(3, 2), steady(0.5, false), 400);
    expect(state.phase).toBe("done");
    expect(of(events, "finish")).toHaveLength(1);
    const [done] = of(events, "done");
    expect(done.passed).toBe(true);
    expect(done.placing).toBe(of(events, "finish")[0].placing);
    expect(done.placing).toBeGreaterThan(3);
  }, 30_000);

  it("ends, once a friend is home, at the line for everybody: a slow child finishes the lap they are on, and not another", () => {
    const { events, state } = race(off(2, 3), steady(0.4, false), 400);
    expect(state.phase).toBe("done");
    const [home, flag, finish] = (["home", "flag", "finish"] as const).map((type) => events.findIndex((e) => e.type === type));
    expect(home).toBeGreaterThan(0);
    expect(flag).toBeGreaterThan(home);
    expect(finish).toBeGreaterThan(flag);
    // He is told of it once, and no new lap begins after the first is home.
    expect(of(events, "flag")).toHaveLength(1);
    expect(events.slice(home, finish).filter((e) => e.type === "lap")).toEqual([]);
  }, 30_000);

  it("puts the flag out as the first friend comes home, and tells of it once nothing else is being said of the road: the canal is heard to its end", () => {
    const s = standing(alone(off()), HOP_LINE.edge - HOVER_CUP.callAt - 1, 0);
    const [first] = off().rivals;
    // The first friend comes over the line just after the canal is called.
    const from: HoverCupState = { ...s, lap: 1, rivals: [{ ...first, far: 2 * L - 9, racer: { ...first.racer, speed: 12 } }] };
    let [called, home, out, told] = [-1, -1, -1, -1];
    race(from, steady(0.5, false), 9, (now, events, t) => {
      if (of(events, "canal").length) called = t;
      if (of(events, "home").length) home = t;
      if (of(events, "flag").length) told = t;
      if (out < 0 && now.flag) out = t;
    });
    expect(called).toBeGreaterThan(0);
    expect(home).toBeGreaterThan(called);
    expect(home - called).toBeLessThan(1.5);
    expect(out).toBe(home);
    expect(told - called).toBeGreaterThan(HOVER_CUP.hushed - 0.05);
    expect(told - called).toBeLessThan(HOVER_CUP.hushed + 0.1);
    // With nothing else to say it is told there and then.
    const quiet: HoverCupState = { ...from, milo: standing(s, 215, 0).milo };
    let [at, then] = [-1, -1];
    race(quiet, steady(0.3, false), 3, (_now, events, t) => {
      if (of(events, "home").length) at = t;
      if (of(events, "flag").length) then = t;
    });
    expect(at).toBeGreaterThan(0);
    expect(then).toBe(at);
    // A friend he gets past just after it is not named, for that would be said over it; and is, when there is no such news.
    const slow = { ...off().rivals[1], far: 228, side: 3, pace: 0.05, racer: { ...first.racer, speed: 0 } };
    const named = (home: number) => of(race({ ...quiet, place: 3, rivals: [{ ...quiet.rivals[0], far: home }, slow] }, steady(0.6, false), 3).events, "place").map((e) => e.passed);
    expect(named(2 * L - 9)).toEqual([null]);
    expect(named(L)).toEqual([slow.id]);
  });

  it("can be finished at a tenth of the speed, and standing still half the time, the first time of asking", () => {
    const crawl = race(off(1, 5), steady(0.1, false), 420);
    expect(crawl.state.phase).toBe("done");
    // A second of Go, a second of nothing at all.
    const dozing: Hand = (s, t) => (Math.floor(t) % 2 === 0 ? steady(1, false)(s, t) : { ...NONE, brake: s.milo.racer.speed > 0 ? 1 : 0 });
    for (const round of [1, 3]) {
      const doze = race(off(round, 6), dozing, 300);
      expect(doze.state.phase, `round ${round}`).toBe("done");
    }
  }, 60_000);

  it("waits for a child who does nothing for as long as they like: the others come home, get out of the way, and one lap still finishes it", () => {
    const { state, events } = race(off(2, 4), () => NONE, 300);
    expect(state.phase).toBe("race");
    expect(of(events, "home").map((e) => e.placing)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const rival of state.rivals) {
      expect(rival.racer.speed).toBe(0);
      expect(onRoad(rival.racer.x, rival.racer.z)).toBe(true);
      // Past the line, on either side of the road, with room for Milo to glide in between.
      expect(((rival.far % L) + L) % L).toBeGreaterThan(3);
      expect(Math.abs(rival.side)).toBeGreaterThan(HOVER_CUP.touch + 0.5);
    }
    const on = race(state, steady(), 90);
    expect(on.state.phase).toBe("done");
    expect(of(on.events, "nudge")).toEqual([]);
    expect(of(on.events, "finish")[0].placing).toBe(8);
  }, 30_000);

  it("counts a lap only when he crosses the line having gone round, and says which is the last", () => {
    const { events, state } = race(off(3, 1), steady(), 200);
    expect(of(events, "lap")).toEqual([
      { type: "lap", lap: 1, last: false },
      { type: "lap", lap: 2, last: false },
      { type: "lap", lap: 3, last: true },
    ]);
    expect(hoverLap(state)).toBe(3);
  }, 30_000);

  it("gives nothing for a short cut through the city: the lap he skipped a piece of has to be driven again, and it says so once", () => {
    // Straight up the avenue and over the square to the road behind the tower, on foot of the pedal: put there.
    let s = off(1, 2);
    s = race(s, steady(), 4).state;
    const before = s.milo.far;
    const behind = roadSpot(L * 0.47, 0);
    const cut = race(put(s, behind.x, behind.z, behind.yaw, 8), steady(), 3);
    expect(cut.state.milo.far).toBeLessThan(before);
    expect(of(cut.events, "skipped")).toHaveLength(1);
    // On round to the line: it is still the first lap, and it is said to be.
    const line = race(cut.state, steady(), 25);
    expect(of(line.events, "finish")).toEqual([]);
    expect(hoverLap(line.state)).toBe(1);
    // Going off over the grass and back on again a little further on is no short cut.
    const kerb = roadSpot(10, CIRCUIT.halfWidth + 5);
    const back = roadSpot(24, 0);
    const near = race(put(race(put(standing(off(1, 2), 2, 0), kerb.x, kerb.z, kerb.yaw), () => NONE, 0.1).state, back.x, back.z, back.yaw), () => NONE, 0.1);
    expect(near.state.milo.far).toBeCloseTo(24, 0);
    expect(of(near.events, "skipped")).toEqual([]);
  }, 30_000);

  it("counts nothing for backing over the line and coming on again", () => {
    let s = race(off(1, 3), steady(), 3).state;
    expect(hoverLap(s)).toBe(1);
    const events: HoverCupEvent[] = [];
    for (let k = 0; k < 3; k++) {
      const spot = roadSpot(4, 0);
      const over = race(put(s, spot.x, spot.z, spot.yaw), (_s, t) => (t < 4 ? { ...NONE, brake: 1 } : GO), 7);
      s = over.state;
      events.push(...over.events);
    }
    expect(of(events, "lap")).toEqual([]);
    expect(of(events, "finish")).toEqual([]);
    expect(hoverLap(s)).toBe(1);
    // Right round the wrong way, he is no further back than just before the start.
    for (let back = 20; back < L + 60; back += 20) {
      const spot = roadSpot(4 - back, 0);
      s = race(alone(put(s, spot.x, spot.z, spot.yaw)), () => NONE, 0.05).state;
      expect(s.milo.far).toBeGreaterThan(-L - 1);
    }
    expect(s.milo.far).toBeGreaterThan(-80);
  }, 30_000);
});

describe("the others in the race", () => {
  it("keep to the road, keep their distance from one another and from Milo, and all hop the canal but Pascal, who likes the water", () => {
    for (let seed = 1; seed <= 4; seed++) {
      let closest = Infinity;
      let nearMilo = Infinity;
      const wet = new Map<string, number>();
      race(off(3, seed), steady(0.8), 130, (s) => {
        const all = s.rivals.map((r) => r.racer);
        for (const [i, a] of all.entries()) {
          expect(roadNearest(a.x, a.z).distance, s.rivals[i].id).toBeLessThan(CIRCUIT.halfWidth - 0.4);
          expect(Number.isFinite(a.x + a.y + a.z + a.yaw + a.speed)).toBe(true);
          for (const b of all.slice(i + 1)) closest = Math.min(closest, clear(a, b));
          nearMilo = Math.min(nearMilo, clear(a, s.milo.racer));
          if (canalDistance(a.x, a.z) < -1) {
            const over = a.y - WORLD.seaLevel;
            wet.set(s.rivals[i].id, Math.min(wet.get(s.rivals[i].id) ?? Infinity, over));
          }
        }
      });
      expect(closest, `seed ${seed}`).toBeGreaterThan(1.75);
      expect(nearMilo, `seed ${seed}`).toBeGreaterThan(1.6);
      for (const [id, over] of wet) {
        if (id === "pascal") expect(over).toBeLessThan(0.05);
        else expect(over, id).toBeGreaterThan(1.2);
      }
      expect(wet.size).toBe(7);
    }
  }, 60_000);

  it("go round Milo when he stands in the middle of the road, without waiting behind him for long, and never push him", () => {
    for (const seed of [7, 12, 20]) {
      for (const side of [-2.4, 0, 1.5]) {
        const spot = roadSpot(90, side);
        let far = 0;
        const behind = new Map<string, number>();
        const { state } = race(standing(off(1, seed), 90, side, 0.6), () => NONE, 40, (now) => {
          far = Math.max(far, apart(now.milo.racer, spot));
          for (const rival of now.rivals) {
            expect(apart(rival.racer, now.milo.racer), rival.id).toBeGreaterThan(1.6);
            if (rival.far > 78 && rival.far < 90) behind.set(rival.id, (behind.get(rival.id) ?? 0) + STEP);
          }
        });
        expect(far, `at ${side}`).toBeLessThan(0.05);
        for (const rival of state.rivals) expect(rival.far, `${rival.id} past ${side}`).toBeGreaterThan(130);
        // At the most as long as it takes to let the whole field go by first.
        for (const [id, waited] of behind) expect(waited, `${id} behind him at ${side}, race ${seed}`).toBeLessThan(9.5);
      }
    }
  }, 60_000);

  it("give the ground themselves when one of them has come too near to Milo standing still", () => {
    for (const [along, side] of [
      [0.9, 0.4],
      [-1.2, 0],
      [0, 1.1],
      [-0.6, -1.3],
    ]) {
      let s = race(off(1, 7), steady(), 5).state;
      const spot = roadSpot(150, 0);
      s = put(s, spot.x, spot.z, spot.yaw + 1);
      const at = roadSpot(150 + along, side);
      const [first, ...rest] = s.rivals;
      s = { ...s, rivals: [{ ...first, far: 150 + along, side, sidling: 0, racer: { ...first.racer, x: at.x, z: at.z, y: s.milo.racer.y, speed: 6, airborne: false } }, ...rest.map((r) => ({ ...r, far: r.far - 60 }))] };
      const { state } = race(s, () => NONE, 0.5);
      expect(apart(state.milo.racer, spot), `${along}, ${side}`).toBeLessThan(1e-6);
      expect(apart(state.milo.racer, state.rivals[0].racer), `${along}, ${side}`).toBeGreaterThan(1.95);
    }
  });

  it("slow him to their own pace when he runs into the back of one, and are helped on a little", () => {
    const from = race(off(1, 7), steady(), 5).state;
    const behind = roadSpot(200, 0);
    const [first, ...rest] = from.rivals;
    const at = roadSpot(203.2, 0);
    const s: HoverCupState = {
      ...put(from, behind.x, behind.z, behind.yaw, HOVER.top),
      rivals: [{ ...first, far: 203.2, side: 0, sidling: 0, racer: { ...first.racer, x: at.x, z: at.z, y: from.milo.racer.y, speed: 7, airborne: false } }, ...rest.map((r) => ({ ...r, far: r.far - 60 }))],
    };
    let touched = false;
    race(s, () => GO, 1, (now, events) => {
      const [{ racer }] = now.rivals;
      expect(apart(racer, now.milo.racer)).toBeGreaterThan(1.75);
      if (!of(events, "nudge").length || touched) return;
      touched = true;
      expect(now.milo.racer.speed).toBeLessThan(9);
      expect(now.milo.racer.speed).toBeGreaterThan(5);
      expect(racer.speed).toBeGreaterThan(8.5);
    });
    expect(touched).toBe(true);
  });

  it("give way softly when he drives into them: one nudge, and he is slowed to their pace at most", () => {
    const s = off(1, 7);
    let nudges = 0;
    const last = new Map<string, number>();
    const events: HoverCupEvent[] = [];
    // Straight at the back of the one in front of him on the grid, who has just set off.
    const ram: Hand = (now) => {
      const next = [...now.rivals].filter((r) => r.far > now.milo.far).sort((a, b) => a.far - b.far)[0];
      return next ? { steer: towards(now.milo.racer, next.racer.x, next.racer.z), throttle: 1, brake: 0 } : steady()(now, 0);
    };
    race(s, ram, 25, (now, found, t) => {
      events.push(...found);
      for (const { racer } of of(found, "nudge")) {
        expect(t - (last.get(racer) ?? -9), `${racer} at ${t}`).toBeGreaterThan(HOVER_CUP.nudgeEvery - 0.05);
        last.set(racer, t);
      }
      nudges += of(found, "nudge").length;
      expect(now.milo.racer.speed).toBeGreaterThan(-1);
      for (const rival of now.rivals) expect(apart(rival.racer, now.milo.racer)).toBeGreaterThan(1.5);
    });
    expect(nudges).toBeGreaterThan(0);
    expect(nudges).toBeLessThan(40);
    for (const nudge of of(events, "nudge")) expect(HOVER_RACERS).toContain(nudge.racer);
  }, 30_000);

  it("ease off well ahead of Milo, and pick up a little when he is well ahead of them, but never past the best he can do", () => {
    const lap = (hand: Hand) => {
      const s = off(3, 8);
      const from = Math.max(...s.rivals.map((r) => r.far));
      return Math.max(...race(s, hand, 30).state.rivals.map((r) => r.far)) - from;
    };
    const waiting = lap(() => NONE);
    const chased = lap(steady(0.8));
    expect(waiting).toBeLessThan(chased * 0.86);
    // Milo far in front of them all.
    let s = off(3, 8);
    const spot = roadSpot(200, 0);
    s = put(s, spot.x, spot.z, spot.yaw);
    s = { ...s, milo: { ...s.milo, far: 200 } };
    let most = 0;
    race(s, () => NONE, 10, (now) => (most = Math.max(most, ...now.rivals.map((r) => r.racer.speed))));
    expect(most).toBeLessThanOrEqual(HOVER.top * HOVER.boost);
    // How fast each of them goes a second on, by itself on the straight by the garden, with Milo so far ahead of where it begins to wait for him.
    const first = off(1, 8);
    const pace = (ahead: number) =>
      first.rivals.map((r) => {
        const one = { ...first, rivals: [{ ...r, far: 175, side: 0, racer: { ...r.racer, speed: 11 } }], milo: { ...first.milo, far: 175 - HOVER_CUP.easeFrom + HOVER_CUP.easeStep * r.rank + ahead } };
        // Milo himself is well off the road, in nobody's way.
        return race(put(one, 0, 20, 0), () => NONE, 1).state.rivals[0].racer.speed;
      });
    const after = pace(100);
    pace(16).forEach((beside, i) => expect(after[i]).toBeGreaterThan(beside * 1.1));
  }, 30_000);

  it("are pushed along by the boost strips they float over, as Milo is", () => {
    const from = race(off(1, 7), steady(), 5).state;
    const [first] = from.rivals;
    const quickest = (side: number) => {
      let most = 0;
      const s = { ...from, rivals: [{ ...first, far: 300, side, lane: side - CITY_CUP.line(306), sidling: 0, racer: { ...first.racer, speed: 11 } }], milo: { ...from.milo, far: 300 } };
      race(put(s, 0, 20, 0), () => NONE, 1.3, (now) => (most = Math.max(most, now.rivals[0].racer.speed)));
      return most;
    };
    expect(quickest(0)).toBeGreaterThan(HOVER.top);
    expect(quickest(-3)).toBeLessThan(HOVER.top);
  });

  it("come home over the line, and pull up past it clear of one another", () => {
    const came = new Map<string, number>();
    const { state } = race(off(1, 9), () => NONE, 200, (s, events, t) => {
      for (const { racer } of of(events, "home")) came.set(racer, t);
      // Each is in its place soon after it is home, and stays there.
      for (const rival of s.rivals) if (t - (came.get(rival.id) ?? t) > 6) expect(rival.racer.speed, `${rival.id}, ${(t - came.get(rival.id)!).toFixed(1)} seconds after it came home`).toBe(0);
    });
    const spots = state.rivals.map((r) => r.racer);
    for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) expect(apart(a, b)).toBeGreaterThan(2.2);
    expect(state.rivals.map((r) => r.home).sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  }, 30_000);
});

describe("Milo's place", () => {
  it("is one more than the friends in front of him, tells of every change, and names whoever he gets past now and then", () => {
    let last = HOVER_CUP.miloFrom + 1;
    let named = 0;
    let lastNamed = -Infinity;
    race(off(2, 11), steady(0.9), 120, (s, events, t) => {
      if (s.phase === "race") expect(Math.abs(s.place - 1 - s.rivals.filter((r) => r.home !== null || r.far > s.milo.far).length)).toBeLessThanOrEqual(1);
      for (const event of of(events, "place")) {
        expect(event.was).toBe(last);
        last = event.place;
        if (event.passed) {
          expect(event.place).toBeLessThan(event.was);
          expect(t - lastNamed).toBeGreaterThan(HOVER_CUP.nameEvery - 0.1);
          lastNamed = t;
          named++;
        }
      }
      if (s.phase === "race") expect(s.place).toBe(last);
    });
    expect(named).toBeGreaterThan(1);
  }, 30_000);

  it("names nobody just after the road ahead has been told of, so that a bend, the canal or a lap is heard to its end", () => {
    const early: string[] = [];
    let told = 0;
    let named = 0;
    for (const [round, seed] of [[1, 2], [2, 11], [3, 4]] as const) {
      let what = "";
      let at = -Infinity;
      race(off(round, seed), steady(1), 60, (_, events, t) => {
        for (const event of events) {
          if (event.type === "place" && event.passed) {
            named++;
            if (t - at < HOVER_CUP.hushed - 0.05) early.push(`${event.passed}, ${(t - at).toFixed(1)} seconds after ${what}`);
          } else if (["bend", "canal", "over", "wet", "lap", "skipped", "flag"].includes(event.type)) {
            what = event.type;
            at = t;
            told++;
          }
        }
      });
    }
    expect(early).toEqual([]);
    expect(told).toBeGreaterThan(12);
    expect(named).toBeGreaterThan(2);
  }, 30_000);
});

describe("two racers side by side", () => {
  it("do not swap places to and fro: one has to get a little way in front to take the other's", () => {
    const from = race(off(1, 3), steady(), 6).state;
    const [first] = from.rivals;
    const beside = (ahead: number, place: number) => {
      const s: HoverCupState = { ...from, place, rivals: [{ ...first, far: from.milo.far + ahead, side: from.milo.near.side > 0 ? -3 : 3, racer: { ...first.racer, speed: from.milo.racer.speed } }] };
      return of(tickHoverCup(s, s.time + 1 / 240, NONE, CITY_CUP).events, "place").map((e) => e.place);
    };
    expect(beside(0.3, 1)).toEqual([]);
    expect(beside(-0.3, 2)).toEqual([]);
    expect(beside(1, 1)).toEqual([2]);
    expect(beside(-1, 2)).toEqual([1]);
  });
});

describe("what Jett calls", () => {
  it("comes once for each bend, on the first lap", () => {
    const { events } = race(off(1, 1), steady(), 27);
    expect(of(events, "bend").map((e) => e.way)).toEqual(ROAD_CALLS.map((call) => call.way));
    expect(of(events, "canal")).toHaveLength(1);
  }, 30_000);

  it("is heard to its end before he is at the canal, and wherever in it a child presses Hop, or a little after, he is over", () => {
    const line = sayingTime("Here comes the canal! Press Hop!") / 1000;
    for (const pace of [0.35, 0.7, 1]) {
      for (const after of [0.02, 0.6, 1.4, 2.1, line, line + 0.7]) {
        const what = `at ${pace}, pressed ${after.toFixed(2)} seconds after it began`;
        let called = -1;
        let there = -1;
        // From well before it, over the boost strips on the way.
        const from = standing(alone(off()), HOP_LINE.edge - 110, 0);
        const hand: Hand = (s, t) => ({ ...steady(pace, false)(s, t), hop: called >= 0 && t - called >= after && t - called < after + 0.15 });
        const { events } = race(from, hand, 125 / (HOVER.top * pace) + 4, (s, found, t) => {
          if (of(found, "canal").length) called = t;
          if (there < 0 && s.milo.near.along >= HOP_LINE.edge) there = t;
        });
        expect(there - called, what).toBeGreaterThan(line + 0.7);
        expect(of(events, "over"), what).toHaveLength(1);
        expect(of(events, "wet"), what).toEqual([]);
      }
    }
  }, 60_000);

  it("takes Hop held down since long before the call as a press for the canal: he hops where it goes down, and next at the edge", () => {
    for (const [pedal, dt] of [[1, STEP], [0.5, 1 / 30], [0.25, 1 / 20]] as const) {
      const which = `at ${pedal} of the pedal`;
      const { events } = race(standing(alone(off()), HOP_LINE.edge - HOVER_CUP.callAt - 40, 0), (s, t) => ({ ...steady(pedal, false)(s, t), hop: true }), 60, undefined, dt, (s) => s.milo.near.along > HOP_LINE.far + 3 && !s.milo.racer.airborne);
      const did = of(events, "hover").map((e) => e.event);
      expect(did.filter((e) => e.type === "hop"), which).toEqual([expect.objectContaining({ over: false }), expect.objectContaining({ over: true })]);
      expect(did.filter((e) => e.type === "crouch"), which).toHaveLength(1);
      expect(of(events, "over"), which).toHaveLength(1);
      expect(of(events, "wet"), which).toEqual([]);
    }
  });

  it("says nothing of the hop once he has it, and calls it again on the lap after a splash", () => {
    const dry = race(off(3, 1), steady(1, true), 200);
    expect(of(dry.events, "canal")).toHaveLength(1);
    expect(of(dry.events, "over")).toHaveLength(3);
    const wet = race(off(3, 1), steady(1, false), 200);
    expect(of(wet.events, "canal")).toHaveLength(3);
    expect(of(wet.events, "wet")).toHaveLength(3);
    expect(of(wet.events, "over")).toEqual([]);
    // Over it on the first lap and through it on the second: called again on the third.
    const once = race(off(3, 1), (s, t) => steady(1, hoverLap(s) === 1)(s, t), 200);
    expect(once.events.filter((e) => e.type === "canal" || e.type === "over" || e.type === "wet").map((e) => e.type)).toEqual(["canal", "over", "wet", "canal", "wet"]);
  }, 30_000);

  it("lights Hop from there to the canal, on every lap and at any speed, where one press carries him clean over, and nowhere else", () => {
    const s = alone(off());
    let lit = 0;
    for (const speed of [0, 1.5, 5, 9, 12, HOVER.top]) {
      const pace = Math.max(0.3, speed / HOVER.top);
      for (let along = 3; along < L; along += along > 255 && along < 350 ? 4.3 : 12) {
        const there = standing(s, along, 0);
        const from: HoverCupState = { ...there, milo: { ...there.milo, racer: { ...there.milo.racer, speed } } };
        const glow = hoverGlow(from, CITY_CUP);
        expect(glow, `at ${along}, going ${speed}`).toBe(along >= HOP_LINE.edge - HOVER_CUP.callAt && along <= HOP_LINE.edge + 1 ? "hop" : null);
        if (glow !== "hop") continue;
        lit++;
        let done = false;
        const over = race(from, (now, t) => (done ? NONE : { ...steady(pace, false)(now, t), hop: t < 0.1 }), 26, (now) => (done ||= now.milo.near.along > HOP_LINE.far + 1));
        expect(of(over.events, "wet"), `pressed at ${along}, going ${speed}`).toEqual([]);
        expect(of(over.events, "over"), `pressed at ${along}, going ${speed}`).toHaveLength(1);
      }
    }
    expect(lit).toBeGreaterThan(90);
    // Not for one who is driving back the way he came, beside the road, or in the air.
    const on = standing(s, HOP_LINE.edge - 20, 0);
    for (const turned of [Math.PI, Math.PI / 2]) expect(hoverGlow(standing(s, HOP_LINE.edge - 20, 0, turned), CITY_CUP)).toBeNull();
    expect(hoverGlow(standing(s, HOP_LINE.far + 6, 0, Math.PI), CITY_CUP)).toBeNull();
    expect(hoverGlow(standing(s, HOP_LINE.edge - 20, CIRCUIT.halfWidth + 3), CITY_CUP)).toBeNull();
    expect(hoverGlow({ ...on, milo: { ...on.milo, racer: { ...on.milo.racer, airborne: true, y: 3 } } }, CITY_CUP)).toBeNull();
  }, 60_000);

  it("goes out once Hop has been pressed, for the press is kept; and a child who then stops is shown what to press to go on", () => {
    let s = standing(alone(off()), HOP_LINE.edge - 50, 0);
    expect(hoverGlow(s, CITY_CUP)).toBe("hop");
    // One who stands there without having pressed it is told to go on first, and that is what is lit then.
    const waiting = race(s, () => NONE, HOVER_CUP.quiet + 0.1).state;
    expect(waiting.hint).toBe("go");
    expect(hoverGlow(waiting, CITY_CUP)).toBe("go");
    const pressed = race(s, (_s, t) => ({ ...NONE, hop: t < 0.1 }), 5);
    s = pressed.state;
    // Heard once, and he crouches for it.
    expect(of(pressed.events, "hover").map((e) => e.event.type)).toEqual(["crouch"]);
    expect(s.milo.racer.waits).toBe(true);
    expect(hoverGlow(s, CITY_CUP)).toBeNull();
    // He stands there: after a quiet spell he is told to hold Go, and that is what is lit, with the press still kept.
    s = race(s, () => NONE, HOVER_CUP.quiet).state;
    expect(s.hint).toBe("go");
    expect(hoverGlow(s, CITY_CUP)).toBe("go");
    expect(s.milo.racer.waits).toBe(true);
    const on = race(s, steady(1, false), 7);
    expect(of(on.events, "over")).toHaveLength(1);
    expect(of(on.events, "wet")).toEqual([]);
    expect(on.state.milo.racer.waits).toBe(false);
  }, 30_000);

  it("calls the canal, keeps the press and tells of the hop on the rim of the road as well as in the middle", () => {
    for (const side of [CIRCUIT.halfWidth + 1.2, 0, -CIRCUIT.halfWidth - 1.2]) {
      const { state, events } = race(standing(alone(off()), HOP_LINE.edge - 18, side), (_s, t) => ({ steer: 0, throttle: t < 6 ? 0.6 : 0, brake: 0, hop: t > 1 && t < 1.1 }), 6.5);
      expect(events.flatMap((e) => (["canal", "over", "wet"].includes(e.type) ? [e.type] : [])), `${side} metres to the side`).toEqual(["canal", "over"]);
      expect(state.hopped, `${side} metres to the side`).toBe(true);
    }
  });

  it("tells him that he is over whichever way he points as he comes to the edge, for the press he made is kept", () => {
    for (const turned of [-2, -1.4, -0.9, 0, 0.9, 1.4, 2]) {
      const there = standing(alone(off()), HOP_LINE.edge - 0.6, 0, turned);
      // Sliding on along the road, across which he has turned.
      const slide: Partial<HoverCupState["milo"]["racer"]> = { speed: 9 * Math.cos(turned), drift: 9 * Math.sin(turned), waits: true };
      const { state, events } = race({ ...there, milo: { ...there.milo, racer: { ...there.milo.racer, ...slide } } }, () => NONE, 2.2);
      expect(events.flatMap((e) => (["canal", "over", "wet"].includes(e.type) ? [e.type] : [])), `turned ${turned}`).toEqual(["over"]);
      expect(state.hopped, `turned ${turned}`).toBe(true);
    }
    // Back over it, the wrong way round the lap, is not what he was asked for.
    const back = race(standing(alone(off()), HOP_LINE.far + 4, 0, Math.PI), (_s, t) => ({ steer: 0, throttle: t < 1.5 ? 0.6 : 0, brake: 0, hop: t < 0.1 }), 3);
    expect(back.state.milo.near.along).toBeLessThan(HOP_LINE.edge);
    expect(of(back.events, "hover").some((e) => e.event.type === "hop" && e.event.over)).toBe(true);
    expect(of(back.events, "over")).toEqual([]);
    expect(back.state.hopped).toBe(false);
  });

  it("speaks of the water he flew over too when he only just missed the edge, and not when he hopped out of the water", () => {
    /** Over the edge without a hop, and then one so far beyond it. */
    const late = (beyond: number) => {
      let pressed = false;
      let after = -1;
      return race(standing(alone(off()), HOP_LINE.edge - 45, 0), (s, t) => {
        const { along } = s.milo.near;
        if (!pressed && along >= HOP_LINE.edge + beyond && along < HOP_LINE.far) {
          pressed = true;
          after = t;
        }
        return { ...steady(1, false)(s, t), hop: pressed && t - after < 0.15 };
      }, 9);
    };
    const just = late(0.4);
    expect(of(just.events, "wet")).toEqual([]);
    expect(of(just.events, "over")).toHaveLength(1);
    // He has it, and is not told of it again on the next lap.
    expect(just.state.hopped).toBe(true);
    const swum = late(6);
    expect(of(swum.events, "wet")).toHaveLength(1);
    expect(of(swum.events, "over")).toEqual([]);
    expect(swum.state.hopped).toBe(false);
  }, 30_000);
});

describe("a child who does not get on", () => {
  /** Told so many times, this long apart. */
  const told = (s: HoverCupState, hand: Hand, seconds: number) => {
    const times: { t: number; hint: string }[] = [];
    const { state } = race(s, hand, seconds, (_s, events, t) => of(events, "hint").forEach((e) => times.push({ t, hint: e.hint })));
    return { times, state };
  };

  it("is told what to do after a quiet spell, and again after each next one, with Go lit", () => {
    const { times, state } = told(off(), () => NONE, 60);
    expect(times.length).toBeGreaterThanOrEqual(4);
    expect(times[0].t).toBeGreaterThan(7.9);
    expect(times[0].t).toBeLessThan(14);
    for (let i = 1; i < times.length; i++) {
      expect(times[i].t - times[i - 1].t).toBeGreaterThan(7.9);
      expect(times[i].t - times[i - 1].t).toBeLessThan(14);
    }
    expect(times.every((time) => time.hint === "go")).toBe(true);
    expect(hoverGlow(state, CITY_CUP)).toBe("go");
  });

  it("is shown Back when he is up against something, and only until he is clear of it", () => {
    // With his nose against a lamp beside the road, and Go pumped.
    const thing = CITY_AIR.obstacles.map((o) => ({ ...o, ...roadNearest(o.x, o.z) })).filter((o) => o.reach < 0.5 && o.distance > CIRCUIT.halfWidth + 1 && o.distance < CIRCUIT.halfWidth + 4)[0];
    const road = roadSpot(thing.along, 0);
    const yaw = Math.atan2(thing.x - road.x, thing.z - road.z);
    const gap = thing.reach + HOVER.radius + 0.05;
    const from = put(alone(off()), thing.x - Math.sin(yaw) * gap, thing.z - Math.cos(yaw) * gap, yaw);
    const { times, state } = told(from, (_, t) => PUMPED(t), HOVER_CUP.quiet + 1);
    expect(times.map((time) => time.hint)).toEqual(["back"]);
    expect(hoverGlow(state, CITY_CUP)).toBe("back");
    // He holds Back: it stays lit until he is a length away, and no longer; and nobody tells him anything else at once.
    let dark = -1;
    const { events } = race(state, () => ({ ...NONE, brake: 1 }), 3, (s) => {
      const away = apart(s.milo.racer, state.milo.racer);
      if (dark < 0 && hoverGlow(s, CITY_CUP) !== "back") dark = away;
      expect(hoverGlow(s, CITY_CUP), `${away.toFixed(1)} metres away`).toBe(away < HOVER_CUP.clearOf ? "back" : null);
    });
    expect(dark).toBeGreaterThan(1.5);
    expect(dark).toBeLessThan(4);
    expect(of(events, "hint")).toEqual([]);
    // If he then stands there, he is told what to do now, and that is not Back.
    const next = told(race(state, () => ({ ...NONE, brake: 1 }), 1.5).state, () => NONE, 14);
    expect(next.times).toHaveLength(1);
    expect(next.times[0].hint).not.toBe("back");
  });

  it("is told soon that this is the wrong way round, and again a while after, and the arrow turns him", () => {
    let s = race(off(), steady(), 5).state;
    const { racer } = s.milo;
    s = { ...s, milo: { ...s.milo, racer: { ...racer, yaw: wrapYaw(racer.yaw + Math.PI), speed: 6, drift: 0 } } };
    const back: Hand = (now) => {
      const { along } = roadNearest(now.milo.racer.x, now.milo.racer.z);
      const to = roadSpot(along - 10, 0);
      return { steer: towards(now.milo.racer, to.x, to.z), throttle: 0.6, brake: 0 };
    };
    const { times, state } = told(s, back, 30);
    expect(times[0].hint).toBe("turn");
    expect(times[0].t).toBeLessThan(4);
    expect(times.length).toBeGreaterThanOrEqual(3);
    expect(times.every((time) => time.hint === "turn")).toBe(true);
    const guide = hoverGuide(state, CITY_CUP)!;
    const { along } = roadNearest(state.milo.racer.x, state.milo.racer.z);
    const pose = poseAt(CIRCUIT_TRACK, along);
    expect(Math.sin(guide.yaw) * pose.dirX + Math.cos(guide.yaw) * pose.dirZ).toBeGreaterThan(0.6);
  });

  it("is told before long, wherever on the lap he does nothing but drive in circles; and never to hold Go when that is what he does", () => {
    const silent: string[] = [];
    const idle: string[] = [];
    const circles = { "hard right": { steer: 1, throttle: 1, brake: 0 }, "hard left at half speed": { steer: -1, throttle: 0.5, brake: 0 }, "slowly round": { steer: -1, throttle: 0.33, brake: 0 }, "round backwards": { steer: 1, throttle: 0, brake: 1 } };
    for (const [name, input] of Object.entries(circles)) {
      for (let along = 17; along < L; along += 48) {
        for (const side of [-2.5, 2.5]) {
          const spot = roadSpot(along, side);
          if (canalDistance(spot.x, spot.z) < 4) continue;
          const from = { ...standing(alone(off()), along, side), mark: along };
          // Off what they run into, some circles do go along the road: then he gets on, and there is nothing to tell him.
          let furthest = along;
          let last = 0;
          let longest = 0;
          race(from, () => input, 30, (now, events, t) => {
            const [hint] = of(events, "hint");
            if (hint?.hint === "go" && input.throttle > 0 && now.milo.racer.speed > 1.5) idle.push(`${name}, ${along}, ${side}`);
            if (hint || now.milo.far >= furthest + 5) [furthest, last] = [now.milo.far, t];
            longest = Math.max(longest, t - last);
          }, 1 / 30);
          if (longest > 18) silent.push(`${name}, ${along}, ${side}: ${longest.toFixed(0)} s`);
        }
      }
    }
    expect(silent.length, silent.slice(0, 5).join("; ")).toBe(0);
    expect(idle).toEqual([]);
  }, 30_000);

  it("is left alone when he has gone back a way and now goes along the road again, however slowly", () => {
    // He was sixty metres further on before he turned back, and a while has gone by.
    const s = { ...standing(alone(off()), 40, 0), mark: 100 };
    const { events, state } = race({ ...s, quietSince: s.clock - 9 }, (now) => ({ ...steady()(now, 0), throttle: now.milo.racer.speed < 3 ? 0.5 : 0 }), 15);
    expect(state.milo.far).toBeGreaterThan(70);
    expect(state.milo.far).toBeLessThan(100);
    expect(of(events, "hint")).toEqual([]);
    // And after a short cut the lap has begun again behind him: what he has got on since then counts, not where he was before.
    const across = roadSpot(230, 0);
    const cut = race(alone(put(race(alone(off()), steady(), 6).state, across.x, across.z, across.yaw)), steady(0.5), 4);
    expect(of(cut.events, "skipped")).toHaveLength(1);
    expect(cut.state.milo.far).toBeLessThan(0);
    expect(cut.state.clock - cut.state.quietSince).toBeLessThan(2);
  });

  it("has done what he was told as soon as he gets on again from there, though he had been further on before", () => {
    // Facing the wrong way at forty metres, with a hundred behind him already.
    const spot = roadSpot(40, 0);
    const lost = { ...standing(alone(off()), 40, 0), mark: 100 };
    const back = { ...lost, milo: { ...lost.milo, racer: { ...lost.milo.racer, yaw: wrapYaw(spot.yaw + Math.PI) } } };
    let toldAt: number | null = null;
    let doneAt: number | null = null;
    race(back, (now) => (now.hint === "turn" || toldAt !== null ? steady()(now, 0) : { steer: 0, throttle: 0, brake: 0 }), 30, (now, events) => {
      if (of(events, "hint").length > 0) toldAt ??= now.milo.far;
      else if (toldAt !== null && now.hint === null) doneAt ??= now.milo.far;
    });
    expect(toldAt).not.toBeNull();
    expect(doneAt).not.toBeNull();
    expect(doneAt! - toldAt!).toBeGreaterThanOrEqual(5);
    expect(doneAt! - toldAt!).toBeLessThan(6);
  });

  it("is not told to hold Back while he does, with Go held down as well and something behind him", () => {
    const thing = CITY_AIR.obstacles.map((o) => ({ ...o, ...roadNearest(o.x, o.z) })).filter((o) => o.reach < 0.5 && o.distance > CIRCUIT.halfWidth + 1 && o.distance < CIRCUIT.halfWidth + 4)[0];
    const road = roadSpot(thing.along, 0);
    const yaw = Math.atan2(thing.x - road.x, thing.z - road.z);
    const gap = thing.reach + HOVER.radius + 0.05;
    const from = put(alone(off()), thing.x - Math.sin(yaw) * gap, thing.z - Math.cos(yaw) * gap, wrapYaw(yaw + Math.PI));
    const { times, state } = told(from, () => ({ steer: 0, throttle: 1, brake: 1 }), 45);
    expect(apart(state.milo.racer, from.milo.racer)).toBeLessThan(1);
    expect(times.length).toBeGreaterThanOrEqual(3);
    expect(times.filter((time) => time.hint === "back")).toEqual([]);
    expect(hoverGlow(state, CITY_CUP)).toBe("go");
  });

  it("is told the way back when he has wandered off, and shown it by the arrow", () => {
    const s = put(off(), 0, 20, 0);
    const { times, state } = told(s, () => NONE, 25);
    expect(times.length).toBeGreaterThanOrEqual(2);
    expect(times.every((time) => time.hint === "road")).toBe(true);
    expect(hoverGuide(state, CITY_CUP)).not.toBeNull();
    // On the road and pointing along it there is no arrow: the road shows the way.
    expect(hoverGuide(off(), CITY_CUP)).toBeNull();
    // It never leads him on to the road where that would skip a piece of the lap: then it leads to where he left it.
    const beyond = roadSpot(200, 14);
    const far = race(alone(put(race(off(), steady(), 5).state, beyond.x, beyond.z, 0)), () => NONE, 0.1).state;
    const left = roadSpot(far.milo.far, 0);
    expect(hoverGuide(far, CITY_CUP)!.distance).toBeCloseTo(apart(far.milo.racer, left), 3);
    // Away long enough to have driven there, he is shown the nearest road.
    expect(hoverGuide(race(far, () => NONE, 20).state, CITY_CUP)!.distance).toBeLessThan(20);
  });

  it("is led round whatever stands between him and the road: a child who does just what the arrow says, a little late, is back on it from anywhere", () => {
    const race1 = alone(race(off(1, 3), steady(), 6).state);
    /** All over the city; and close together where there are corners to be caught in: by the water wheel and the footbridge, behind the Gear Works, in the Glass Garden, among the reels and round the boards. */
    const starts: [number, number][] = [];
    const over = (fromX: number, toX: number, fromZ: number, toZ: number, step: number) => {
      for (let x = fromX; x <= toX; x += step) for (let z = fromZ; z <= toZ; z += step) if (roomFor(x, z) && roadNearest(x, z).distance > CIRCUIT.halfWidth + HOVER_CUP.offRoad) starts.push([x, z]);
    };
    over(-88, 88, -88, 88, 8);
    over(-54, -30, -8, 8, 2);
    over(-46, -28, 54, 72, 3);
    over(-6, 12, -18, 4, 3);
    const rng = createRng(17);
    const lost: string[] = [];
    let longest = 0;
    for (const [x, z] of starts) {
      const wanted: HoverInput[] = [];
      const LATE = Math.round(0.25 / STEP);
      const away = put(race1, x, z, randRange(rng, -3, 3));
      const { t, state } = race(
        // Where he came from is forgotten: the nearest road is where he belongs.
        { ...away, milo: { ...away.milo, far: roadNearest(x, z).along, near: roadNearest(x, z), off: true } },
        (s) => {
          const guide = hoverGuide(s, CITY_CUP);
          const turn = guide ? wrapYaw(guide.yaw - s.milo.racer.yaw) : 0;
          // Arrow keys: hard over one way or the other, or let go.
          const steer = Math.abs(turn) < 0.12 ? 0 : turn > 0 ? -1 : 1;
          wanted.push(s.hint === "back" ? { steer, throttle: 0, brake: 1 } : { steer, throttle: 1, brake: 0 });
          return wanted[Math.max(0, wanted.length - 1 - LATE)];
        },
        90,
        undefined,
        STEP,
        (s) => s.milo.near.distance <= CIRCUIT.halfWidth,
      );
      if (state.milo.near.distance > CIRCUIT.halfWidth) lost.push(`from ${x}, ${z}: still at ${state.milo.racer.x.toFixed(1)}, ${state.milo.racer.z.toFixed(1)}`);
      else longest = Math.max(longest, t);
    }
    expect(starts.length).toBeGreaterThan(400);
    expect(lost).toEqual([]);
    expect(longest).toBeLessThan(45);
  }, 240_000);

  it("gets on by doing just what he is told, from anywhere and any way round", () => {
    const rng = createRng(5);
    const base = alone(race(off(1, 3), steady(), 6).state);
    const hints = new Set<string>();
    for (let n = 0; n < 60; n++) {
      // On the road as often as off it.
      let [x, z] = [0, 0];
      if (n % 2 === 0) {
        const spot = roadSpot(randRange(rng, 0, L), randRange(rng, -4, 4));
        [x, z] = [spot.x, spot.z];
      } else {
        do [x, z] = [randRange(rng, -80, 80), randRange(rng, -80, 80)];
        while (!roomFor(x, z));
      }
      let yaw = randRange(rng, -3, 3);
      const pushing = n % 10 === 9;
      if (pushing) {
        // With his nose right up against something, the pedal pumped, and the road straight on behind it.
        do {
          const thing = CITY_AIR.obstacles[Math.floor(rng() * CITY_AIR.obstacles.length)];
          const { along, side } = roadNearest(thing.x, thing.z);
          const road = roadSpot(along, Math.max(-CIRCUIT.halfWidth, Math.min(CIRCUIT.halfWidth, side)));
          const from = Math.atan2(thing.x - road.x, thing.z - road.z);
          const reach = thing.reach + HOVER.radius + 0.1;
          [x, z] = [thing.x + Math.sin(from) * reach, thing.z + Math.cos(from) * reach];
          yaw = from + Math.PI;
        } while (!roomFor(x, z));
      }
      const from = put(base, x, z, yaw);
      /** Waits to be told, and then does it, to the letter, until told something else. */
      let hint = "";
      let since = 0;
      let on = 0;
      let mark = Infinity;
      const obey: Hand = (s, t) => {
        const { racer } = s.milo;
        const guide = hoverGuide(s, CITY_CUP);
        if (hint === "") return pushing ? PUMPED(t) : NONE;
        if (hint === "back" && t - since < 1.2) return { steer: 1, throttle: 0, brake: 1 };
        if (guide) return { steer: towards(racer, racer.x + Math.sin(guide.yaw) * 9, racer.z + Math.cos(guide.yaw) * 9), throttle: 0.7, brake: 0 };
        return steady(0.7, false)(s, t);
      };
      race(from, obey, 75, (s, events, t) => {
        for (const event of of(events, "hint")) {
          hint = event.hint;
          since = t;
          hints.add(hint);
        }
        const { distance } = roadNearest(s.milo.racer.x, s.milo.racer.z);
        if (hint !== "" && distance < CIRCUIT.halfWidth && mark === Infinity) mark = s.milo.far;
        if (mark !== Infinity) on = Math.max(on, s.milo.far - mark);
      });
      expect(on, `from ${x.toFixed(1)}, ${z.toFixed(1)}, last told "${hint}"`).toBeGreaterThan(15);
    }
    expect([...hints].sort()).toEqual(["back", "go", "road", "turn"]);
  }, 120_000);
});

describe("the end of the race", () => {
  it("pulls Milo up by himself a little past the line, lets him be cheered, and then is done, with him still in his racer on the road", () => {
    for (const throttle of [1, 0.25]) {
      let over = 0;
      const { events, state } = race(off(1, 2), steady(throttle), 260, (s) => {
        if (s.phase === "finish") over += STEP;
      });
      const types = events.map((e) => e.type);
      // He is told how many boosts he caught.
      expect(of(events, "done")[0].boosts).toBe(of(events, "hover").filter((e) => e.event.type === "boost").length);
      expect(types.indexOf("done")).toBeGreaterThan(types.indexOf("finish"));
      expect(over).toBeGreaterThan(2.4);
      expect(over).toBeLessThan(HOVER_CUP.cheerMost + 0.05);
      expect(onRoad(state.milo.racer.x, state.milo.racer.z)).toBe(true);
      expect(state.milo.racer.speed).toBeLessThan(0.5);
      expect(((state.milo.far % L) + L) % L).toBeLessThan(30);
      // Nothing more happens however long it is left.
      expect(tickHoverCup(state, state.time + 5, GO, CITY_CUP).events).toEqual([]);
    }
  }, 30_000);
});

describe("everybody coming home", () => {
  /** Everybody as they are at the very end: Milo at the front in the middle of the road, and all seven at rest in their places behind him, on either side. */
  function together(state: HoverCupState, what: string) {
    const { racer, near } = state.milo;
    expect(Math.abs(near.along - CITY_CUP.front.along), `${what}: Milo along the road`).toBeLessThan(1);
    expect(Math.abs(near.side), `${what}: Milo from the middle`).toBeLessThan(1.2);
    expect(Math.abs(racer.speed), `${what}: Milo's speed`).toBeLessThan(0.5);
    expect(Math.abs(wrapYaw(racer.yaw - roadSpot(near.along, 0).yaw)), `${what}: Milo looks along the road`).toBeLessThan(0.3);
    expect([...state.rivals.map((r) => r.home)].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8].filter((place) => place !== state.place));
    for (const rival of state.rivals) {
      expect(rival.racer.speed, `${what}: ${rival.id} at the end`).toBeLessThan(0.6);
      const behind = near.along - (rival.far % L);
      expect(behind, `${what}: ${rival.id} behind him`).toBeGreaterThan(1.4);
      expect(behind, `${what}: ${rival.id} behind him`).toBeLessThan(CITY_CUP.front.along);
      expect(Math.abs(rival.side), `${what}: ${rival.id} leaves the middle free`).toBeGreaterThan(2.2);
      for (const other of state.rivals) if (other !== rival) expect(clear(rival.racer, other.racer), `${what}: ${rival.id} and ${other.id}`).toBeGreaterThan(2);
    }
    expect(Math.abs(state.rivals.filter((r) => r.side < 0).length - 3.5)).toBe(0.5);
  }

  /** The last metres of the last lap: Milo so far to the side, going so fast and turned so far, with so many friends home before him and the others on their way. */
  function lastMetres(side: number, speed: number, turned: number, home: number): HoverCupState {
    const s = off(1, 3);
    const spot = roadSpot(2 * L - 2, side);
    const racer = { ...restingHover({ ...spot, yaw: spot.yaw + turned }, CITY_AIR), speed };
    const rivals = s.rivals.map((rival, i) => {
      const at = i < home ? CITY_CUP.home[i] : { along: -40 * (i + 1 - home), side: i % 2 === 0 ? -1 : 1 };
      const there = 2 * L + at.along;
      return { ...rival, far: there, side: at.side, home: i < home ? i + 1 : null, waits: i < home ? CITY_CUP.home[i] : null, stop: i < home ? there : 0, racer: restingHover(roadSpot(there, at.side), CITY_AIR) };
    });
    return { ...s, laps: 2, lap: 2, homes: home, flag: home > 0, rivals, place: home + 1, milo: { ...s.milo, far: 2 * L - 2, near: roadNearest(spot.x, spot.z), racer } };
  }

  it("sees Milo glide to the front by himself, wherever and however he came over the line, past friends who are waiting there, touching nobody if he comes in straight and not on a boost, and seldom if he does not", () => {
    let [all, touched] = [0, 0];
    for (const home of [0, 1, 4, 7]) {
      for (const side of [-4.2, -2, 0, 3, 4.6]) {
        for (const speed of [2, 8, 15.5, 20.9]) {
          for (const turned of [-0.35, 0, 0.35]) {
            const what = `${home} home, ${side} to the side, ${speed} m/s, turned ${turned}`;
            const { state, events } = race(lastMetres(side, speed, turned, home), (s) => ({ ...GO, steer: towards(s.milo.racer, 5, 45) }), 12);
            expect(of(events, "finish")[0].placing, what).toBe(home + 1);
            expect(state.phase, what).toBe("done");
            expect(state.clock - state.since, what).toBeLessThan(HOVER_CUP.cheerMost - 0.1);
            together(state, what);
            const nudges = of(events, "nudge").length;
            all++;
            if (nudges > 0) touched++;
            if (Math.abs(side) <= 2 && turned === 0 && speed > 2 && speed <= HOVER.top) expect(nudges, what).toBe(0);
          }
        }
      }
    }
    expect(touched / all).toBeLessThan(0.3);
  }, 90_000);

  it("does not let one who waits there hold him up: it is the friend who gives the ground, all of it", () => {
    for (const [ahead, aside] of [[1.6, 0.4], [1.4, -0.9], [0.5, 1.6]]) {
      const alone = race(lastMetres(0, 9, 0, 0), () => GO, 0.6).state;
      expect(alone.phase).toBe("finish");
      const { far, racer } = alone.milo;
      const spot = roadSpot(far + ahead, aside);
      const beside = { ...alone, rivals: alone.rivals.map((r, i) => (i === 0 ? { ...r, far: far + ahead, side: aside, home: 1, waits: CITY_CUP.home[0], stop: far + ahead, racer: { ...r.racer, ...spot, speed: 0 } } : r)) };
      const after = (s: HoverCupState) => tickHoverCup(s, s.time + 1 / 60, GO, CITY_CUP).state;
      const [free, held] = [after(alone), after(beside)];
      expect(apart(held.milo.racer, free.milo.racer), `${ahead} ahead, ${aside} to the side`).toBeLessThan(1e-9);
      expect(held.milo.racer.speed).toBeCloseTo(free.milo.racer.speed, 9);
      expect(apart(held.rivals[0].racer, held.milo.racer)).toBeGreaterThan(apart(spot, racer));
    }
  });

  /** What is behind the camera, which flies this far behind Milo, nobody sees. */
  const BEHIND = 9;

  it("is soon after Milo, however far in front he was: they glide in from behind him, one after another, and are all in their places when it is done", () => {
    for (const [round, seed] of [[1, 1], [2, 5], [3, 9], [1, 14]]) {
      let finished = 0;
      let before = off(round, seed);
      const order: string[] = [];
      const { state, events } = race(before, steady(1), 260, (s) => {
        if (s.phase === "finish" && before.phase === "race") {
          // In the order they were in.
          order.push(...before.rivals.filter((r) => r.home === null).sort((a, b) => b.far - a.far).map((r) => r.id));
        }
        if (s.phase === "finish") finished += STEP;
        for (const [i, rival] of s.rivals.entries()) {
          const was = before.rivals[i];
          // Whoever is moved on by more than a racer can go was out of sight, and still is.
          if (rival.far - was.far > 0.5) {
            expect(s.milo.far - was.far, `${rival.id} before`).toBeGreaterThan(BEHIND);
            expect(s.milo.far - rival.far, `${rival.id} after`).toBeGreaterThan(BEHIND);
          }
          for (const other of s.rivals.slice(i + 1)) if (s.phase === "finish") expect(clear(rival.racer, other.racer), `${rival.id} and ${other.id}`).toBeGreaterThan(1.5);
        }
        before = s;
      });
      expect(finished).toBeLessThan(7);
      together(state, `round ${round}, race ${seed}`);
      const homes = of(events, "home").map((e) => e.racer);
      expect(homes.filter((id) => order.includes(id))).toEqual(order);
    }
  }, 60_000);

  it("does not keep a child waiting who comes in after everybody else", () => {
    let finished = 0;
    race(off(1, 3), steady(0.2), 400, (s) => {
      if (s.phase === "finish") finished += STEP;
    });
    expect(finished).toBeGreaterThan(HOVER_CUP.cheer - 0.05);
    expect(finished).toBeLessThan(HOVER_CUP.cheer + 1.5);
  }, 60_000);

  it("moves nobody he could see, should he slide over the line looking back", () => {
    const on = race(off(1, 1), steady(1), 60, () => {}).state;
    expect(on.phase === "done" || on.phase === "race").toBe(true);
    const spot = roadSpot(L * 2 - 0.05, 0);
    // Sliding over the line backwards, at the end of the last lap, with everybody far behind.
    const s = off(1, 1);
    const last = { ...s, laps: 2, lap: 2, milo: { ...s.milo, far: L * 2 - 0.05, near: roadNearest(spot.x, spot.z), racer: { ...restingHover({ x: spot.x, z: spot.z, yaw: spot.yaw + Math.PI }, CITY_AIR), speed: -4 } } };
    const { state } = race(last, () => ({ ...NONE, brake: 1 }), 0.2);
    expect(state.phase).toBe("finish");
    for (const [i, rival] of state.rivals.entries()) expect(rival.far - last.rivals[i].far).toBeLessThan(3);
  });
});

describe("the race's clock", () => {
  it("runs the same race at 30, 60, 90, 120 and 144 frames a second", () => {
    const at = (rate: number) => race(off(2, 5), steady(0.85), 200, undefined, 1 / rate);
    const usual = at(60);
    for (const rate of [30, 90, 120, 144]) {
      const other = at(rate);
      expect(other.state.phase).toBe("done");
      // When Milo is over the line: how long he is cheered goes by who is still coming in.
      expect(Math.abs(other.state.since - usual.state.since), `${rate} a second`).toBeLessThan(1.2);
      expect(Math.abs(other.state.place - usual.state.place), `${rate} a second`).toBeLessThanOrEqual(1);
      expect(of(other.events, "lap")).toEqual(of(usual.events, "lap"));
    }
  }, 60_000);

  it("takes one long frame just as so many short ones", () => {
    const s = race(off(2, 5), steady(), 3).state;
    const long = tickHoverCup(s, s.time + 6 * STEP, GO, CITY_CUP).state;
    let short = s;
    for (let i = 1; i <= 6; i++) short = tickHoverCup(short, s.time + i * STEP, GO, CITY_CUP).state;
    expect(long.milo.far).toBeCloseTo(short.milo.far, 6);
    long.rivals.forEach((rival, i) => expect(rival.far).toBeCloseTo(short.rivals[i].far, 6));
  });

  it("does not leap ahead after a long pause", () => {
    const s = race(off(), steady(), 6).state;
    const on = tickHoverCup(s, s.time + 60, GO, CITY_CUP).state;
    expect(on.milo.far - s.milo.far).toBeLessThan(3);
    for (const [i, rival] of on.rivals.entries()) expect(rival.far - s.rivals[i].far).toBeLessThan(3);
  });
});

import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { PLAYER } from "@/game/config/player";
import { WORLD } from "@/game/world/castle/config";
import {
  BALLOON,
  BUBBLE_STOPS,
  COURSE_HURDLES,
  DRAGONET_NEST,
  FREE_HURDLES,
  HAYSTACKS,
  HOME,
  MEADOW_FENCES,
  MUSIC_BOX,
  NPCS,
  PONY_PLACE,
  SHUTTERS,
  SIGNPOST,
  STARS,
  STAR_HURDLES,
  STEPS,
  hurdlesInRound,
  supportHeight,
} from "@/game/world/castle/layout";
import { BROOKS, COURSE_HALF, HILL, MAZE_SITE, SPAWN } from "@/game/world/castle/sites";
import { COURSE, brookDistance, courseDistance, moatDistance, terrainHeight } from "@/game/world/castle/terrain";
import { solids } from "@/game/world/clearance";
import { poseAt } from "@/game/world/track";
import { CASTLE_GROUND, CASTLE_PARK, courseGround } from "./castleSite";
import { hopIn, waitingKart, type DriveState } from "./freeDrive";
import { getDown, tickRiding } from "./freeRide";
import { wrapYaw } from "./kart";
import { IDLE_REINS, PONY, backCentre, standingPony, stepPony, type Pony, type PonyEvent, type PonyInput, type PonyWorld } from "./pony";

type Spot = { x: number; z: number };

/** Steers from place to place, easing off where the way bends, and says how it went. */
function rideTo(from: Spot & { yaw: number }, way: readonly Spot[], pace: number, world: PonyWorld = CASTLE_PARK, longest = 90): { pony: Pony; there: boolean; events: PonyEvent[]; seconds: number } {
  let pony = standingPony(from, world);
  const events: PonyEvent[] = [];
  let next = 0;
  let i = 0;
  for (; i < longest * 60 && next < way.length; i++) {
    const { kart } = pony;
    const to = way[next];
    if (Math.hypot(to.x - kart.x, to.z - kart.z) < 1.5) {
      next++;
      continue;
    }
    const off = wrapYaw(Math.atan2(to.x - kart.x, to.z - kart.z) - kart.yaw);
    const reins: PonyInput = { throttle: (Math.abs(off) > 0.7 ? 1.5 : pace) / PONY.tops.gallop, brake: Math.abs(off) > 0.9 && kart.speed > 2 ? 1 : 0, steer: Math.max(-1, Math.min(1, -off * 2.5)), jump: false };
    const step = stepPony(pony, reins, 1 / 60, world);
    pony = step.pony;
    events.push(...step.events);
  }
  return { pony, there: next === way.length, events, seconds: i / 60 };
}

/** The park in half-metre squares: how high each is, and whether a pony can stand in the middle of it. Worked out once for every test here. */
const SIZE = 0.5;
const ACROSS = 401;
const squareAt = (v: number) => Math.round((v + 100) / SIZE);
const grid = (() => {
  const high = new Float32Array(ACROSS * ACROSS);
  const free = new Uint8Array(ACROSS * ACROSS);
  for (let i = 0; i < ACROSS; i++) {
    for (let j = 0; j < ACROSS; j++) {
      const [x, z] = [i * SIZE - 100, j * SIZE - 100];
      high[i * ACROSS + j] = CASTLE_PARK.support(x, z);
      free[i * ACROSS + j] = CASTLE_PARK.ground(x, z) >= CASTLE_PARK.deepWater ? 1 : 0;
    }
  }
  for (const o of CASTLE_PARK.obstacles) {
    const far = o.reach + PONY.radius;
    for (let i = Math.max(0, squareAt(o.x - far)); i <= Math.min(ACROSS - 1, squareAt(o.x + far)); i++) {
      for (let j = Math.max(0, squareAt(o.z - far)); j <= Math.min(ACROSS - 1, squareAt(o.z + far)); j++) {
        if (Math.hypot(i * SIZE - 100 - o.x, j * SIZE - 100 - o.z) < far) free[i * ACROSS + j] = 0;
      }
    }
  }
  return { high, free };
})();

/** Where a pony can get to from where Domino waits; `shut` closes some of the ground. */
function ridable(shut: (x: number, z: number) => boolean = () => false): (p: Spot) => boolean {
  const { high, free } = grid;
  const seen = new Uint8Array(ACROSS * ACROSS);
  const start = squareAt(PONY_PLACE.x) * ACROSS + squareAt(PONY_PLACE.z);
  seen[start] = 1;
  const queue = [start];
  while (queue.length) {
    const at = queue.pop()!;
    for (const step of [ACROSS, -ACROSS, 1, -1]) {
      const to = at + step;
      if (to < 0 || to >= seen.length || seen[to] || !free[to] || Math.abs(high[to] - high[at]) > PONY.climb) continue;
      if (shut(Math.floor(to / ACROSS) * SIZE - 100, (to % ACROSS) * SIZE - 100)) continue;
      seen[to] = 1;
      queue.push(to);
    }
  }
  return (p) => seen[squareAt(p.x) * ACROSS + squareAt(p.z)] === 1;
}

describe("the castle as a place to ride", () => {
  const everywhere = ridable();

  it("starts Domino on dry, level grass by the stables with nothing near her", () => {
    expect(terrainHeight(PONY_PLACE.x, PONY_PLACE.z)).toBeGreaterThan(1.2);
    for (const o of CASTLE_PARK.obstacles) expect(Math.hypot(o.x - PONY_PLACE.x, o.z - PONY_PLACE.z) - o.reach).toBeGreaterThan(2);
    expect(courseDistance(PONY_PLACE.x, PONY_PLACE.z)).toBeGreaterThan(COURSE_HALF + 1);
  });

  it("takes her all over the park, into the courtyard, up Orchard Hill and to the gate of the maze", () => {
    const places: Record<string, Spot> = {
      home: { x: SPAWN.x, z: SPAWN.z - 4 },
      courtyard: { x: 4, z: -8 },
      hall: { x: -6, z: -17 },
      den: BUBBLE_STOPS[0].stand,
      orchard: { x: HILL.x, z: HILL.z + 1 },
      "maze gate": { x: MAZE_SITE.x - MAZE_SITE.half - 3, z: MAZE_SITE.z },
      "north-west sea": { x: -56, z: -52 },
      "north-east sea": { x: 63, z: -44 },
      "east sea": { x: 74, z: 12 },
      "south-west": { x: -30, z: 66 },
    };
    for (const [name, place] of Object.entries(places)) expect(everywhere(place), name).toBe(true);
    for (let s = 0; s < COURSE.length; s += 4) expect(everywhere(poseAt(COURSE, s)), `course at ${s}`).toBe(true);
    for (const h of FREE_HURDLES) {
      const before = { x: h.x - Math.sin(h.yaw) * (h.deep / 2 + 2), z: h.z - Math.cos(h.yaw) * (h.deep / 2 + 2) };
      if (terrainHeight(before.x, before.z) > 0.2) expect(everywhere(before), h.id).toBe(true);
    }
  });

  it("goes over each of the three crossings by itself: the great bridge, the small one and the ford", () => {
    for (const open of ["great", "north", "ford"] as const) {
      const only = ridable((x, z) => moatDistance(x, z) < 0.5 && (x < -20 ? "ford" : z > 0 ? "great" : "north") !== open);
      expect(only({ x: 4, z: -8 }), open).toBe(true);
    }
    expect(ridable((x, z) => moatDistance(x, z) < 0.5)({ x: 4, z: -8 })).toBe(false);
  });

  it("really rides over them, out of the park and through the castle, without a bump or a wetting", () => {
    const ways: Record<string, { from: Spot & { yaw: number }; way: Spot[] }> = {
      "great bridge": { from: { x: 0, z: 37, yaw: Math.PI }, way: [{ x: 0, z: 30 }, { x: 0, z: 12 }, { x: 0, z: 3 }] },
      "small bridge": { from: { x: 3, z: -8, yaw: Math.PI }, way: [{ x: 7.2, z: -20 }, { x: 7.2, z: -29 }, { x: 7.2, z: -46 }] },
      ford: { from: { x: -46, z: 3, yaw: Math.PI / 2 }, way: [{ x: -40, z: 3 }, { x: -24, z: 3 }, { x: -12, z: 3 }] },
    };
    for (const [name, { from, way }] of Object.entries(ways)) {
      const { there, events, seconds } = rideTo(from, way, PONY.tops.trot);
      expect(there, name).toBe(true);
      expect(events.filter((e) => e.type === "bump" || e.type === "shy"), name).toEqual([]);
      expect(seconds, name).toBeLessThan(20);
    }
  });

  it("keeps her on the bridges: ridden at the side of one she never leaves it", () => {
    for (const [x, z, yaw] of [[0, 21, Math.PI / 2], [0, 21, -2.2], [7.2, -37, Math.PI / 2], [7.2, -37, 0.8]] as const) {
      let pony = standingPony({ x, z, yaw }, CASTLE_PARK);
      for (let i = 0; i < 300; i++) {
        pony = stepPony(pony, { ...IDLE_REINS, throttle: 1, jump: i % 40 < 5 }, 1 / 60, CASTLE_PARK).pony;
        if (moatDistance(pony.kart.x, pony.kart.z) < 0) expect(pony.kart.y).toBeGreaterThan(1.3);
      }
    }
  });

  it("goes round everything that stands about, and never through it: friends, shutters, steps, hay, home, the balloon, the signpost, the music box and the nest", () => {
    const things = [
      ...NPCS.map((n) => ({ name: n.id, x: n.x, z: n.z, reach: 0.7 })),
      ...SHUTTERS.map((s) => ({ name: s.id, x: s.x, z: s.z, reach: 0.8 })),
      ...STEPS.map((s, i) => ({ name: `step ${i}`, x: s.x, z: s.z, reach: s.radius })),
      ...HAYSTACKS.map((h, i) => ({ name: `hay ${i}`, x: h.x, z: h.z, reach: h.capRadius })),
      { name: "home", x: HOME.x, z: HOME.z, reach: HOME.radius },
      { name: "balloon", x: BALLOON.x, z: BALLOON.z, reach: 1.6 },
      { name: "signpost", x: SIGNPOST.x, z: SIGNPOST.z, reach: 0.3 },
      { name: "music box", x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: 0.6 },
      { name: "nest", x: DRAGONET_NEST.x, z: DRAGONET_NEST.z, reach: DRAGONET_NEST.radius },
    ];
    let met = 0;
    for (const thing of things) {
      for (let turn = 0; turn < 8; turn++) {
        const yaw = (turn * Math.PI) / 4;
        const from = { x: thing.x - Math.sin(yaw) * (thing.reach + 4), z: thing.z - Math.cos(yaw) * (thing.reach + 4), yaw };
        if (!everywhere(from)) continue;
        let pony = standingPony(from, CASTLE_PARK);
        let nearest = Infinity;
        for (let i = 0; i < 180; i++) {
          pony = stepPony(pony, { ...IDLE_REINS, throttle: 1 }, 1 / 60, CASTLE_PARK).pony;
          nearest = Math.min(nearest, Math.hypot(pony.kart.x - thing.x, pony.kart.z - thing.z));
        }
        expect(nearest, `${thing.name}, from ${turn}`).toBeGreaterThan(thing.reach + PONY.radius - 0.02);
        if (nearest < thing.reach + PONY.radius + 0.3) met++;
      }
    }
    // Most of them are really ridden up to, so the test does look at them.
    expect(met).toBeGreaterThan(things.length);
  });

  it("is water in the brooks and the ford, long grass off the course in a race, and good going everywhere else", () => {
    expect(CASTLE_PARK.surface(-31, 3)).toBe("water");
    expect(CASTLE_PARK.surface(0, 21)).toBe("road");
    expect(CASTLE_PARK.surface(0, 5)).toBe("road");
    const brook = BROOKS[0].points[1];
    expect(brookDistance(brook.x, brook.z)).toBe(0);
    expect(CASTLE_PARK.surface(brook.x, brook.z)).toBe("water");
    const race = courseGround(0);
    const on = poseAt(COURSE, 200);
    expect(race.surface(on.x, on.z)).toBe("road");
    expect(race.surface(on.x - on.dirZ * 9, on.z + on.dirX * 9)).toBe("sand");
    expect(CASTLE_PARK.surface(on.x - on.dirZ * 9, on.z + on.dirX * 9)).toBe("road");
  });

  it("has every jump to leap when she is ridden for fun, and in a race only those of that race", () => {
    for (const h of [...COURSE_HURDLES, ...STAR_HURDLES, ...MEADOW_FENCES]) if (h.kind !== "brook") expect(CASTLE_PARK.hurdles, h.id).toContain(h);
    for (const round of [0, 1, 2]) expect(courseGround(round).hurdles).toEqual(hurdlesInRound(round));
    expect(courseGround(1)).toBe(courseGround(1));
  });

  it("leaps the brooks anywhere they can be reached, not only where the course goes over", () => {
    let leapt = 0;
    for (const { points } of BROOKS) {
      for (let i = 0; i + 1 < points.length; i++) {
        const [a, b] = [points[i], points[i + 1]];
        for (const [side, share] of [-1, 1].flatMap((s) => [0.2, 0.35, 0.5, 0.65, 0.8].map((t) => [s, t]))) {
          const [x, z] = [a.x + (b.x - a.x) * share, a.z + (b.z - a.z) * share];
          const across = Math.atan2((b.z - a.z) * side, -(b.x - a.x) * side);
          const from = { x: x - Math.sin(across) * 9, z: z - Math.cos(across) * 9, yaw: across };
          const to = { x: x + Math.sin(across) * 4, z: z + Math.cos(across) * 4 };
          const clear = Array.from({ length: 27 }, (_, k) => ({ x: from.x + Math.sin(across) * k * 0.5, z: from.z + Math.cos(across) * k * 0.5 }));
          if (!everywhere(to) || clear.some((p) => terrainHeight(p.x, p.z) < -0.3 || CASTLE_PARK.obstacles.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.reach + 1.2))) continue;
          let pony = standingPony(from, CASTLE_PARK);
          const kinds: string[] = [];
          for (let t = 0; t < 240; t++) {
            const step = stepPony(pony, { ...IDLE_REINS, throttle: 0.6, jump: t === 60 }, 1 / 60, CASTLE_PARK);
            pony = step.pony;
            kinds.push(...step.events.filter((e) => e.type === "leap").map((e) => (e.type === "leap" ? e.kind : "")));
            if (brookDistance(pony.kart.x, pony.kart.z) < 0.9 && terrainHeight(pony.kart.x, pony.kart.z) > 0) expect(pony.mind.leap, `${x.toFixed(0)}, ${z.toFixed(0)}`).not.toBeNull();
          }
          expect(kinds, `${x.toFixed(0)}, ${z.toFixed(0)}`).toEqual(["brook"]);
          leapt++;
        }
      }
    }
    expect(leapt).toBeGreaterThan(20);
  });

  it("brings Milo to each star over a hedge by a leap, at any gait from a walk to a gallop and from both sides", () => {
    const ridden = STARS.filter((s) => s.ride === "riding");
    expect(ridden).toHaveLength(3);
    for (const star of ridden) {
      const hedge = STAR_HURDLES.find((h) => h.x === star.x && h.z === star.z)!;
      for (const side of [0, Math.PI]) {
        for (const pace of [2.2, 5, 8.5, 12.5]) {
          for (const before of [1.3, 0.7, 0.35]) {
            const yaw = hedge.yaw + side;
            const run = 9;
            if (pace * before > run - 1) continue;
            let pony = standingPony({ x: hedge.x - Math.sin(yaw) * run, z: hedge.z - Math.cos(yaw) * run, yaw }, CASTLE_PARK);
            pony = { kart: { ...pony.kart, speed: pace }, mind: { ...pony.mind, gait: "gallop" } };
            let nearest = Infinity;
            for (let i = 0; i < 480; i++) {
              const near = run - hedge.deep / 2 - (i / 60) * pace;
              pony = stepPony(pony, { ...IDLE_REINS, throttle: pace / PONY.tops.gallop, jump: near < pace * before && near > pace * before - 0.4 }, 1 / 60, CASTLE_PARK).pony;
              const milo = backCentre(pony.kart);
              nearest = Math.min(nearest, Math.hypot(milo.x - star.x, milo.y - star.y, milo.z - star.z));
            }
            expect(nearest, `${star.id} at ${pace}, ${before} s before`).toBeLessThan(PLAYER.collectRadius - 0.05);
          }
        }
      }
    }
  });

  it("keeps her out of the sea, the moat and everything that stands, whatever the hands do, and lets her go on", () => {
    const rng = createRng(8);
    let farthest = 0;
    for (let run = 0; run < 12; run++) {
      let pony = standingPony({ ...PONY_PLACE, yaw: randRange(rng, -3, 3) }, CASTLE_PARK);
      let reins: PonyInput = IDLE_REINS;
      for (let i = 0; i < 60 * 40; i++) {
        if (i % 50 === 0) reins = { throttle: rng() < 0.85 ? 1 : 0, brake: rng() < 0.12 ? 1 : 0, steer: rng() < 0.5 ? 0 : randRange(rng, -1, 1), jump: rng() < 0.3 };
        pony = stepPony(pony, reins, 1 / 60, CASTLE_PARK).pony;
        const { x, y, z } = pony.kart;
        if (CASTLE_PARK.ground(x, z) < WORLD.deepWaterLimit) throw new Error(`in deep water at ${x}, ${z}`);
        if (y < CASTLE_PARK.support(x, z) - 0.7) throw new Error(`under the ground at ${x}, ${z}`);
        farthest = Math.max(farthest, Math.hypot(x - PONY_PLACE.x, z - PONY_PLACE.z));
      }
    }
    expect(farthest).toBeGreaterThan(60);
  }, 30_000);
});

describe("riding about between the games", () => {
  const waiting = (at: Spot & { yaw: number }): DriveState => waitingKart(at, CASTLE_PARK, 0);
  const mounted = (at: Spot & { yaw: number }) => hopIn(waiting(at), 0).state;
  const reins = (more: Partial<PonyInput>): PonyInput => ({ ...IDLE_REINS, ...more });

  it("sets Milo down dry and clear of everything from wherever he asks, and always beside her", () => {
    const rng = createRng(21);
    const everywhere = ridable();
    const things = solids("castle");
    let tried = 0;
    while (tried < 200) {
      const at = { x: randRange(rng, -84, 84), z: randRange(rng, -84, 84), yaw: randRange(rng, -3.1, 3.1) };
      if (!everywhere(at)) continue;
      tried++;
      const { state, events } = getDown(mounted(at), CASTLE_GROUND);
      expect(state.mode).toBe("parked");
      expect(events).toHaveLength(1);
      const out = events[0];
      if (out.type !== "out") throw new Error("Milo did not get down");
      const where = `${at.x.toFixed(1)}, ${at.z.toFixed(1)}`;
      expect(Math.hypot(out.x - at.x, out.z - at.z), where).toBeLessThan(3);
      expect(CASTLE_GROUND.ground(out.x, out.z), where).toBeGreaterThan(WORLD.deepWaterLimit);
      expect(out.y, where).toBeCloseTo(supportHeight(out.x, out.z), 5);
      for (const thing of things) expect(Math.hypot(thing.x - out.x, thing.z - out.z) - thing.reach, where).toBeGreaterThan(PLAYER.radius);
    }
  }, 30_000);

  it("pulls up first when he asks to get down at a gallop, lands from a leap, and then sets him down", () => {
    let state = mounted({ x: 0, z: 60, yaw: Math.PI / 2 });
    let now = 0;
    for (let i = 0; i < 60; i++) state = tickRiding(state, (now += 1 / 60), reins({ throttle: 0.5, jump: i > 45 }), CASTLE_PARK, CASTLE_GROUND).state;
    expect(state.kart.airborne).toBe(true);
    const asked = getDown(state, CASTLE_GROUND);
    expect(asked.events).toEqual([]);
    expect(asked.state.mode).toBe("stopping");
    state = asked.state;
    const events: string[] = [];
    for (let i = 0; i < 180 && state.mode !== "parked"; i++) {
      const step = tickRiding(state, (now += 1 / 60), null, CASTLE_PARK, CASTLE_GROUND);
      state = step.state;
      events.push(...step.events.map((e) => e.type));
    }
    expect(state.mode).toBe("parked");
    expect(events.filter((e) => e === "out")).toHaveLength(1);
    expect(state.kart.airborne).toBe(false);
  });

  it("comes to a stand while the child's hands are busy, waits, and does not take a key held all along for a new word to jump", () => {
    let state = mounted({ x: 0, z: 60, yaw: Math.PI / 2 });
    let now = 0;
    for (let i = 0; i < 120; i++) state = tickRiding(state, (now += 1 / 60), reins({ throttle: 0.6 }), CASTLE_PARK, CASTLE_GROUND).state;
    for (let i = 0; i < 90; i++) state = tickRiding(state, (now += 1 / 60), null, CASTLE_PARK, CASTLE_GROUND).state;
    expect(state.kart.speed).toBe(0);
    expect(state.mode).toBe("driving");
    const { x, z } = state.kart;
    const step = tickRiding(state, (now += 1 / 60), reins({ jump: true }), CASTLE_PARK, CASTLE_GROUND);
    expect(step.events).toEqual([]);
    expect([step.state.kart.x, step.state.kart.z]).toEqual([x, z]);
    // Let go and pressed again it is one.
    const loose = tickRiding(step.state, (now += 1 / 60), reins({}), CASTLE_PARK, CASTLE_GROUND).state;
    expect(tickRiding(loose, (now += 1 / 60), reins({ jump: true }), CASTLE_PARK, CASTLE_GROUND).events).toEqual([{ type: "pony", event: { type: "hop" } }]);
  });

  it("stands where she was left, however long that is", () => {
    const state = waiting(PONY_PLACE);
    const later = tickRiding(state, 900, reins({ throttle: 1 }), CASTLE_PARK, CASTLE_GROUND);
    expect(later.state).toEqual({ ...state, time: 900 });
    expect(later.events).toEqual([]);
  });

  it("goes on from where a game has left her, though it told nothing of her gait", () => {
    const state: DriveState = { ...mounted({ x: 0, z: 60, yaw: Math.PI / 2 }), kart: { ...standingPony({ x: 0, z: 60, yaw: Math.PI / 2 }, CASTLE_PARK).kart, speed: 8 } };
    const { state: on, events } = tickRiding(state, 0.1, reins({ throttle: 1 }), CASTLE_PARK, CASTLE_GROUND);
    expect(on.kart.speed).toBeGreaterThan(8);
    expect(on.pony?.gait).toBe("canter");
    // She was cantering already: nobody is told that she has begun to.
    expect(events).toEqual([]);
  });
});

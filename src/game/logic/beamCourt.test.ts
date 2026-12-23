import { describe, expect, it } from "vitest";
import { createRng, pick, randInt, randRange } from "@/game/core/rng";
import { BEAM_COURT } from "@/game/world/city/sites";
import { BENCH } from "./workbench";
import {
  BEAMS,
  beamsHint,
  beamsNow,
  dealBeams,
  pickMirror,
  pressBeams,
  startBeams,
  tickBeams,
  traceBeams,
  type BeamBoard,
  type BeamEvent,
  type BeamState,
} from "./beamCourt";

const DEG = Math.PI / 180;
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 31 + 1);
const ROUNDS = [1, 2, 3] as const;
const TURNS = [0, 1, 2] as const;
const each = (look: (board: BeamBoard, round: 1 | 2 | 3, turn: number, label: string, seed: number) => void, seeds = SEEDS) => {
  for (const round of ROUNDS) for (const turn of TURNS) for (const seed of seeds) look(dealBeams(round, seed, turn), round, turn, `round ${round}, turn ${turn}, seed ${seed}`, seed);
};
const of = <T extends BeamEvent["type"]>(events: readonly BeamEvent[], type: T) => events.filter((e): e is Extract<BeamEvent, { type: T }> => e.type === type);
/** How far apart two ways a mirror can stand are: half a turn round it is the same again. */
const apart = (a: number, b: number) => Math.abs(((((a - b + Math.PI / 2) % Math.PI) + Math.PI) % Math.PI) - Math.PI / 2);
const litNow = (board: BeamBoard, angles: readonly number[]) => new Set(traceBeams(board, angles).flatMap((ray) => (ray.ends.kind === "flower" ? [ray.ends.at] : [])));

const play = (s: BeamState, seconds: number, turn: number | ((s: BeamState, t: number) => number) = 0, dt = 1 / 60, talking = false) => {
  let state = s;
  const events: BeamEvent[] = [];
  const times: { t: number; event: BeamEvent }[] = [];
  const steps = Math.round(seconds / dt);
  for (let i = 1; i <= steps; i++) {
    const step = tickBeams(state, s.time + i * dt, typeof turn === "number" ? turn : turn(state, i * dt), talking);
    state = step.state;
    for (const event of step.events) {
      events.push(event);
      times.push({ t: i * dt, event });
    }
  }
  return { state, events, times };
};
const fresh = (round: number, seed: number) => play(startBeams(round, seed, 0), 0.1).state;
/** A child who does what the hint says, until the turn is over. */
const obeyed = (s: BeamState, most = 60, dt = 1 / 60) => {
  let now = s;
  const events: BeamEvent[] = [];
  let t = 0;
  while (now.phase === "play" && t < most) {
    const hint = beamsHint(now);
    if (hint.kind === "pick") now = pickMirror(now, hint.mirror).state;
    const step = tickBeams(now, now.time + dt, hint.kind === "turn" ? hint.way : 0);
    now = step.state;
    events.push(...step.events);
    t += dt;
  }
  return { state: now, events, t };
};
/** A round with its first turns done, and a later one in front of the child. */
const later = (round: number, seed: number, turn: number) => {
  let s = fresh(round, seed);
  for (let i = 0; i < turn; i++) s = play(obeyed(s).state, BENCH.rest + 0.2).state;
  expect(s).toMatchObject({ phase: "play", turn, right: turn });
  return s;
};

describe("the courts of Bounce the Beam", () => {
  it("have the mirrors and flowers that their turn is about", () => {
    each((board, round, turn, label) => {
      const glasses = board.mirrors.filter((m) => m.glass).length;
      const mirrors = board.mirrors.length - glasses;
      expect({ mirrors, glasses, flowers: board.flowers.length, together: board.together }, label).toEqual(
        round === 1
          ? { mirrors: 1, glasses: 0, flowers: turn + 1, together: false }
          : round === 2
            ? { mirrors: [2, 3, 4][turn], glasses: 0, flowers: 1, together: false }
            : { mirrors: turn, glasses: 1, flowers: 2, together: true },
      );
      expect(board.plan.length, label).toBe(round === 1 ? turn + 1 : round === 2 ? [2, 3, 3][turn] : turn + 1);
      // From the back of the court to the front, as the buttons go through them.
      for (let i = 1; i < board.mirrors.length; i++) expect(board.mirrors[i].z).toBeGreaterThanOrEqual(board.mirrors[i - 1].z);
    });
  }, 30_000);

  it("stand inside the court that there is in the city, and everything has room to turn", () => {
    each((board, _round, _turn, label) => {
      const things = [
        ...board.mirrors.map((m) => ({ ...m, r: BEAMS.mirror / 2 })),
        ...board.hedges.map((h) => ({ ...h, r: h.radius })),
        ...board.flowers.map((f) => ({ ...f, r: BEAMS.flower })),
        { ...board.lantern, r: BEAMS.lantern },
      ];
      things.forEach((a, i) => {
        expect(Math.abs(a.x) + a.r, label).toBeLessThanOrEqual(BEAM_COURT.halfX);
        expect(Math.abs(a.z) + a.r, label).toBeLessThanOrEqual(BEAM_COURT.halfZ);
        for (const b of things.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r, label).toBeGreaterThan(0.25);
      });
    });
  }, 30_000);

  it("can be done: with the mirrors as planned, there is light on every flower that is to have it", () => {
    each((board, round, _turn, label) => {
      const angles = [...board.start];
      if (round === 1) {
        for (const { mirror, angle, flower } of board.plan) {
          angles[mirror] = angle;
          expect([...litNow(board, angles)], label).toEqual([flower]);
        }
        expect(board.plan.map((step) => step.flower).sort()).toEqual(board.flowers.map((_, i) => i));
        return;
      }
      for (const { mirror, angle } of board.plan) angles[mirror] = angle;
      expect(litNow(board, angles).size, label).toBe(board.flowers.length);
    });
  }, 30_000);

  it("begin with something to do: the first mirror's light goes to nothing, and it is a good way off", () => {
    each((board, round, turn, label) => {
      const rays = traceBeams(board, board.start);
      expect(litNow(board, board.start).size, label).toBe(round === 3 && [...litNow(board, board.start)].length > 0 ? 1 : 0);
      if (round !== 3) {
        expect(rays[0].ends, label).toEqual({ kind: "mirror", at: board.plan[0].mirror });
        expect(["edge", "hedge"], label).toContain(rays[1].ends.kind);
        expect(rays, label).toHaveLength(2);
      }
      for (const { mirror, angle } of board.plan) expect(apart(board.start[mirror], angle), `${label}, mirror ${mirror}`).toBeGreaterThan(14 * DEG);
      if (round === 3 && turn === 0) expect(litNow(board, board.start).size, label).toBe(1);
    });
    // In the third round the half that goes straight on may be on a flower, and no light that has been bounced.
    for (let seed = 1; seed <= 1500; seed++) {
      const board = dealBeams(3, seed, 1 + (seed % 2));
      for (const ray of traceBeams(board, board.start)) if (ray.ends.kind === "flower" && Math.abs(Math.sin(ray.angle - board.lantern.angle)) > 1e-9) throw new Error(`seed ${seed}: bounced to a flower already`);
    }
  }, 30_000);

  it("in the second round cannot be done with fewer mirrors than it is about", () => {
    for (const turn of TURNS) {
      for (const seed of SEEDS.slice(0, 14)) {
        const board = dealBeams(2, seed, turn);
        const first = board.plan[0].mirror;
        const need = board.plan.length;
        /** The fewest mirrors that bring light to the flower, turning them one after the other. */
        const tryAll = (angles: number[], mirror: number, used: number[]): number => {
          let best = Infinity;
          const next = new Map<number, number>();
          for (let a = 0; a < Math.PI; a += 0.5 * DEG) {
            const now = angles.map((was, i) => (i === mirror ? a : was));
            const rays = traceBeams(board, now);
            const at = rays.findIndex((ray) => ray.ends.kind === "mirror" && ray.ends.at === mirror);
            const out = rays[at + 1];
            if (!out) continue;
            if (out.ends.kind === "flower") best = Math.min(best, used.length + 1);
            if (out.ends.kind === "mirror" && !used.includes(out.ends.at) && !next.has(out.ends.at)) next.set(out.ends.at, a);
          }
          if (used.length + 1 < need - 1) for (const [to, a] of next) best = Math.min(best, tryAll(angles.map((was, i) => (i === mirror ? a : was)), to, [...used, mirror]));
          return best;
        };
        expect(tryAll([...board.start], first, []), `turn ${turn}, seed ${seed}`).toBeGreaterThanOrEqual(need);
      }
    }
  }, 60_000);

  it("in the last turn of the third round light neither flower by the glass alone", () => {
    for (const seed of SEEDS.slice(0, 30)) {
      const board = dealBeams(3, seed, 2);
      const glass = board.mirrors.findIndex((m) => m.glass);
      for (let a = 0; a < Math.PI; a += 0.5 * DEG) {
        const rays = traceBeams(board, board.start.map((was, i) => (i === glass ? a : was)));
        const at = rays.findIndex((ray) => ray.ends.kind === "mirror" && ray.ends.at === glass);
        const from = rays[at];
        for (const ray of rays) if (ray.ends.kind === "flower" && Math.hypot(ray.x0 - from.x1, ray.z0 - from.z1) < 1e-6) throw new Error(`seed ${seed}: straight from the glass`);
      }
    }
  }, 30_000);

  it("are others each time, with the flowers all over the court, and as much to be turned one way as the other", () => {
    const seen = new Set<string>();
    const quarters = [0, 0, 0, 0];
    let right = 0;
    let turns = 0;
    each((board, round, _turn, _label, seed) => {
      seen.add(JSON.stringify(board));
      for (const flower of board.flowers) quarters[(flower.x > 0 ? 1 : 0) + (flower.z > 0 ? 2 : 0)]++;
      const s = { ...startBeams(round, 1, 0), board, angles: board.start, pick: board.plan[0].mirror, awake: board.flowers.map(() => false) } as BeamState;
      const hint = beamsHint(s);
      if (hint.kind === "turn") {
        turns++;
        if (hint.way > 0) right++;
      }
      void seed;
    });
    expect(seen.size).toBe(SEEDS.length * 9);
    const all = quarters.reduce((a, b) => a + b, 0);
    for (const n of quarters) expect(n / all).toBeGreaterThan(0.15);
    expect(turns).toBeGreaterThan(SEEDS.length * 6);
    expect(right / turns).toBeGreaterThan(0.4);
    expect(right / turns).toBeLessThan(0.6);
    expect(dealBeams(3, 77, 2)).toEqual(dealBeams(3, 77, 2));
    // The lantern stands on every side of the court, and somewhere else in each turn.
    const sides = [0, 0, 0, 0];
    for (const round of ROUNDS) {
      for (const seed of SEEDS) {
        const lanterns = TURNS.map((turn) => dealBeams(round, seed, turn).lantern);
        for (const { x, z } of lanterns) sides[Math.abs(x) === BEAM_COURT.halfX - BEAMS.lantern ? (x < 0 ? 0 : 1) : z < 0 ? 2 : 3]++;
        expect(new Set(lanterns.map(({ x, z }) => `${x} ${z}`)).size).toBe(3);
      }
    }
    for (const n of sides) expect(n / (SEEDS.length * 9)).toBeGreaterThan(0.12);
  }, 30_000);
});

describe("the light", () => {
  it("goes straight to the first thing in its way, and comes off a mirror as it went on", () => {
    const rng = createRng(5);
    let bounces = 0;
    each((board, _round, _turn, label) => {
      const angles = board.mirrors.map(() => randRange(rng, 0, Math.PI));
      const rays = traceBeams(board, angles);
      expect(rays[0], label).toMatchObject({ x0: board.lantern.x, z0: board.lantern.z, half: false });
      for (const ray of rays) {
        const length = Math.hypot(ray.x1 - ray.x0, ray.z1 - ray.z0);
        const [dx, dz] = [Math.cos(ray.angle), Math.sin(ray.angle)];
        expect(ray.x0 + dx * length).toBeCloseTo(ray.x1, 6);
        expect(ray.z0 + dz * length).toBeCloseTo(ray.z1, 6);
        // Nothing in the way before its end, and all of it in the court.
        let room = Infinity;
        for (let d = 0.02; d < length - 0.02; d += 0.05) {
          const [x, z] = [ray.x0 + dx * d, ray.z0 + dz * d];
          for (const h of board.hedges) room = Math.min(room, Math.hypot(x - h.x, z - h.z) - h.radius);
          for (const f of board.flowers) room = Math.min(room, Math.hypot(x - f.x, z - f.z) - BEAMS.flower);
          if (ray !== rays[0]) room = Math.min(room, Math.hypot(x - board.lantern.x, z - board.lantern.z) - BEAMS.lantern);
          room = Math.min(room, BEAM_COURT.halfX - Math.abs(x), BEAM_COURT.halfZ - Math.abs(z));
        }
        expect(room, label).toBeGreaterThan(-1e-6);
        // Nor does it go through a mirror.
        board.mirrors.forEach((m, at) => {
          const [nx, nz] = [Math.cos(angles[at]), Math.sin(angles[at])];
          const [a, b] = [(ray.x0 - m.x) * nx + (ray.z0 - m.z) * nz, (ray.x1 - m.x) * nx + (ray.z1 - m.z) * nz];
          if (a * b >= 0 || Math.min(Math.abs(a), Math.abs(b)) < 1e-6 || Math.abs(dx * nx + dz * nz) < 0.02) return;
          const part = a / (a - b);
          const beside = Math.abs((ray.x0 + (ray.x1 - ray.x0) * part - m.x) * nz - (ray.z0 + (ray.z1 - ray.z0) * part - m.z) * nx);
          expect(beside, label).toBeGreaterThan(BEAMS.mirror / 2 - 1e-6);
        });
        if (ray.ends.kind !== "mirror") continue;
        const { x, z, glass } = board.mirrors[ray.ends.at];
        expect(Math.hypot(ray.x1 - x, ray.z1 - z), label).toBeLessThanOrEqual(BEAMS.mirror / 2 + 1e-6);
        const [nx, nz] = [Math.cos(angles[ray.ends.at]), Math.sin(angles[ray.ends.at])];
        expect((ray.x1 - x) * nx + (ray.z1 - z) * nz, label).toBeCloseTo(0, 6);
        const from = rays.filter((other) => Math.hypot(other.x0 - ray.x1, other.z0 - ray.z1) < 1e-9);
        const across = dx * nx + dz * nz;
        const along = -dx * nz + dz * nx;
        const bounced = from.filter((other) => {
          const [ox, oz] = [Math.cos(other.angle), Math.sin(other.angle)];
          return Math.abs(ox * nx + oz * nz + across) < 1e-6 && Math.abs(-ox * nz + oz * nx - along) < 1e-6;
        });
        if (rays.length < BEAMS.rays) expect(bounced, label).toHaveLength(1);
        if (bounced.length > 0) bounces++;
        // A glass lets half of it straight on.
        const on = from.filter((other) => Math.abs(Math.sin(other.angle - ray.angle)) < 1e-9 && Math.cos(other.angle - ray.angle) > 0);
        if (rays.length < BEAMS.rays) expect(on, label).toHaveLength(glass ? 1 : 0);
        if (glass) for (const other of from) expect(other.half).toBe(true);
      }
    });
    expect(bounces).toBeGreaterThan(300);
  }, 60_000);

  it("does not go on for ever between two mirrors that face each other", () => {
    const board: BeamBoard = {
      lantern: { x: -6, z: 0, angle: 0 },
      mirrors: [
        { x: 0, z: 0, glass: true },
        { x: 5, z: 0, glass: false },
      ],
      hedges: [],
      flowers: [{ x: 0, z: 5 }],
      start: [0.01, 0.005],
      plan: [],
      together: false,
    };
    expect(traceBeams(board, [0, 0]).length).toBeLessThanOrEqual(BEAMS.rays);
    expect(traceBeams(board, [0.001, 0.0005]).length).toBeLessThanOrEqual(BEAMS.rays);
  });
});

describe("a round of Bounce the Beam", () => {
  it("is won by three courts with all their flowers awake, and is kept before the cheer", () => {
    for (const round of ROUNDS) {
      let s = fresh(round, 12);
      const events: BeamEvent[] = [];
      for (const turn of TURNS) {
        expect(s.board).toEqual(dealBeams(round, 12, turn));
        const done = obeyed(s);
        const rest = play(done.state, 5);
        events.push(...done.events, ...rest.events);
        s = rest.state;
      }
      expect(s).toMatchObject({ phase: "done", right: 3 });
      expect(of(events, "right").map((e) => e.right)).toEqual([1, 2, 3]);
      expect(events.slice(-3).map((e) => e.type)).toEqual(["right", "finish", "done"]);
      expect(of(events, "wake")).toHaveLength(round === 2 ? 3 : 6);
    }
  });

  it("wakes a flower only once the light has been on it for a little, not when it brushes by", () => {
    const s = later(1, 9, 0);
    const [step] = s.board.plan;
    const on = { ...s, angles: [step.angle] };
    const short = play(on, BEAMS.wake - 0.1);
    expect(of(short.events, "wake")).toEqual([]);
    expect(short.state.glow[0]).toBeGreaterThan(0.8);
    // Taken away before that, the flower goes back to sleep.
    const away = play({ ...short.state, angles: s.board.start }, 1.5);
    expect(away.state.glow[0]).toBe(0);
    expect(of(away.events, "wake")).toEqual([]);
    const awake = play(on, BEAMS.wake + 0.1);
    expect(of(awake.events, "wake")).toEqual([{ type: "wake", flower: 0, left: 0 }]);
    expect(awake.state).toMatchObject({ phase: "rest", right: 1, awake: [true] });
  });

  it("in the first round has flowers that stay awake, and each has its turn of the light", () => {
    const s = later(1, 9, 2);
    const [first] = s.board.plan;
    const one = play({ ...s, angles: [first.angle] }, 1.2);
    expect(of(one.events, "wake")).toEqual([{ type: "wake", flower: first.flower, left: 2 }]);
    const away = play({ ...one.state, angles: s.board.start }, 3);
    expect(away.state.awake.filter(Boolean)).toHaveLength(1);
    expect(away.state.glow[first.flower!]).toBe(1);
    expect(away.state.phase).toBe("play");
  });

  it("in the third round has sisters who only wake together: one with light and one without waits", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const s = later(3, seed, 0);
      const [straight] = [...litNow(s.board, s.angles)];
      const waits = play(s, 3);
      expect(waits.state).toMatchObject({ phase: "play", awake: [false, false] });
      expect(waits.state.glow[straight]).toBe(1);
      expect(waits.state.glow[1 - straight]).toBe(0);
      const both = play({ ...waits.state, angles: [s.board.plan[0].angle] }, 1.2);
      expect(of(both.events, "wake").map((e) => e.left)).toEqual([1, 0]);
      expect(both.state.phase).toBe("rest");
    }
  });

  it("tells once of a sister who has her light and waits, if it was the child who brought it", () => {
    let told = 0;
    for (const seed of SEEDS.slice(0, 20)) {
      const s = later(3, seed, 2);
      const { events, state } = obeyed(s);
      const half = of(events, "half");
      expect(half.length, `seed ${seed}`).toBeLessThanOrEqual(2);
      expect(new Set(half.map((e) => e.flower)).size).toBe(half.length);
      told += half.length;
      expect(state.awake).toEqual([true, true]);
    }
    expect(told).toBeGreaterThan(12);
    // Light that was there to begin with is nothing to be told of.
    for (const seed of SEEDS.slice(0, 20)) expect(of(play(later(3, seed, 0), 3).events, "half")).toEqual([]);
  });

  it("asks for each turn as it is", () => {
    for (const round of ROUNDS) {
      const { board } = startBeams(round, 9, 0);
      expect(of(play(startBeams(round, 9, 0), 0.1).events, "ask")).toEqual([
        { type: "ask", round, turn: 0, first: true, flowers: board.flowers.length, mirrors: board.mirrors.length },
      ]);
    }
  });
});

describe("turning the mirrors", () => {
  it("goes the way a clock goes with the right button, and the light swings twice as far", () => {
    const s = later(2, 9, 0);
    const mirror = s.board.plan[0].mirror;
    expect(s.pick).toBe(mirror);
    for (const way of [1, -1] as const) {
      const { state } = play(s, 0.3, way);
      const turned = state.angles[mirror] - s.angles[mirror];
      expect(Math.sign(turned)).toBe(way);
      expect(Math.abs(turned)).toBeGreaterThan(1 * DEG);
      const swing = traceBeams(state.board, state.angles)[1].angle - traceBeams(s.board, s.angles)[1].angle;
      expect(Math.sin(swing)).toBeCloseTo(Math.sin(2 * turned), 6);
      // Only the one that is picked out.
      state.angles.forEach((a, i) => i !== mirror && expect(a).toBe(s.angles[i]));
    }
    // Half a push of a stick is half as quick.
    expect(Math.abs(play(s, 0.3, 0.5).state.angles[mirror] - s.angles[mirror])).toBeCloseTo(Math.abs(play(s, 0.3, 1).state.angles[mirror] - s.angles[mirror]) / 2, 6);
    expect(play(s, 0.5, 0.05).state.angles).toEqual(s.angles);
  });

  it("catches on whatever the light comes to, rests there for a moment, and goes on if the button is still held", () => {
    let caught = 0;
    for (const seed of SEEDS.slice(0, 24)) {
      const s = later(2, seed, 1);
      const mirror = s.board.plan[0].mirror;
      const { times, state } = play(s, 11, 1);
      for (const { t, event } of times) {
        if (event.type !== "catch") continue;
        caught++;
        const at = play(s, t, 1).state;
        // The light is on the very middle of it.
        const ray = traceBeams(at.board, at.angles)[1];
        const thing = event.thing.kind === "flower" ? at.board.flowers[event.thing.at] : at.board.mirrors[event.thing.at];
        const off = Math.abs((thing.x - ray.x0) * Math.sin(ray.angle) - (thing.z - ray.z0) * Math.cos(ray.angle));
        expect(off).toBeLessThan(1e-6);
        // And comes to it, unless it is a mirror that is seen from the side.
        const seen = event.thing.kind === "flower" || Math.abs(Math.cos(ray.angle - at.angles[event.thing.at])) > 0.02;
        if (seen) expect(ray.ends).toEqual(event.thing);
        expect(play(at, BEAMS.rest - 0.05, 1).state.angles).toEqual(at.angles);
        expect(Math.abs(play(at, BEAMS.rest + 0.3, 1).state.angles[mirror] - at.angles[mirror])).toBeGreaterThan(1 * DEG);
      }
      // All the way round in the time.
      expect(state.angles[mirror] - s.angles[mirror]).toBeGreaterThan(Math.PI * 0.9);
    }
    expect(caught).toBeGreaterThan(20);
  }, 30_000);

  it("settles on the middle of a thing when the button is let go near it, and stays put anywhere else", () => {
    let settled = 0;
    for (const seed of SEEDS) {
      const s = later(1, seed, 0);
      const { angle } = s.board.plan[0];
      for (const off of [-3.5, 2, 3.5]) {
        const near = tickBeams({ ...s, angles: [angle + off * DEG] }, s.time + 1 / 60, off > 0 ? -1 : 1).state;
        const { state, events } = play(near, 0.6);
        expect(apart(state.angles[0], angle), `seed ${seed}, off ${off}`).toBeLessThan(1e-9);
        expect(of(events, "catch")).toHaveLength(1);
        settled++;
      }
      const away = tickBeams({ ...s, angles: [angle + 20 * DEG] }, s.time + 1 / 60, 1).state;
      expect(play(away, 1).state.angles).toEqual(away.angles);
    }
    expect(settled).toBe(SEEDS.length * 3);
  }, 30_000);

  it("tells once of what it has caught, though the button is let go there", () => {
    let caught = 0;
    for (const seed of SEEDS.slice(0, 24)) {
      let now = later(2, seed, 1);
      for (let i = 0; i < 700; i++) {
        const step = tickBeams(now, now.time + 1 / 60, 1);
        now = step.state;
        if (of(step.events, "catch").length === 0) continue;
        caught++;
        expect(of(play(now, 1).events, "catch")).toEqual([]);
        expect(play(now, 1).state.angles).toEqual(now.angles);
        break;
      }
    }
    expect(caught).toBeGreaterThan(12);
  });

  it("settles on what the light is on already, however near to its rim", () => {
    let settled = 0;
    for (let seed = 1; seed < 400; seed++) {
      const s = startBeams(1, seed, 0);
      const [{ x, z }, flower] = [s.board.mirrors[0], s.board.flowers[0]];
      const reach = (Math.asin(BEAMS.flower / Math.hypot(flower.x - x, flower.z - z)) / 2 / DEG) * 0.97;
      if (reach < BEAMS.near + 0.3) continue;
      const near = tickBeams({ ...play(s, 0.1).state, angles: [s.board.plan[0].angle + reach * DEG] }, 0.12, -1).state;
      expect(apart(play(near, 0.6).state.angles[0], s.board.plan[0].angle), `seed ${seed}`).toBeLessThan(1e-9);
      settled++;
    }
    expect(settled).toBeGreaterThan(20);
  });

  it("does not catch on a flower that is awake already", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const s = later(1, seed, 2);
      const awake = [true, false, false];
      const { events } = play({ ...s, awake, glow: [1, 0, 0] }, 9, 1);
      expect(of(events, "catch").map((e) => e.thing.at).sort()).toEqual([1, 2]);
    }
  });

  it("never jumps", () => {
    const rng = createRng(21);
    for (const round of ROUNDS) {
      for (const seed of SEEDS.slice(0, 10)) {
        let now = later(round, seed, seed % 3);
        let way = 0;
        for (let i = 0; i < 600 && now.phase === "play"; i++) {
          if (i % 25 === 0) way = pick(rng, [-1, 0, 1]);
          if (i % 90 === 0) now = pickMirror(now, randInt(rng, 0, now.board.mirrors.length - 1)).state;
          const was = now.angles;
          now = tickBeams(now, now.time + 1 / 60, way).state;
          if (now.phase === "play") now.angles.forEach((a, k) => expect(Math.abs(a - was[k])).toBeLessThanOrEqual((BEAMS.quick * DEG) / 60 + 1e-9));
        }
      }
    }
  }, 30_000);

  it("is done to the mirror that is picked out: up and down go through them, a tap picks one, and go takes the next", () => {
    const s = { ...later(2, 9, 2), pick: 1 };
    expect(pressBeams(s, "up")).toMatchObject({ state: { pick: 0 }, events: [{ type: "pick", mirror: 0 }] });
    expect(pressBeams(s, "down")).toMatchObject({ state: { pick: 2 }, events: [{ type: "pick", mirror: 2 }] });
    expect(pressBeams({ ...s, pick: 0 }, "up").state.pick).toBe(3);
    expect(pressBeams({ ...s, pick: 3 }, "go").state.pick).toBe(0);
    expect(pickMirror(s, 3)).toMatchObject({ state: { pick: 3 }, events: [{ type: "pick", mirror: 3 }] });
    expect(pickMirror(s, 1).events).toEqual([]);
    expect(pickMirror(s, 9)).toEqual({ state: s, events: [] });
    const one = later(1, 9, 0);
    // Where there is only the one, the press is heard and nothing changes.
    expect(pressBeams(one, "go")).toMatchObject({ state: { pick: one.pick, angles: one.angles }, events: [{ type: "end" }] });
    for (const phase of ["rest", "finish", "done"] as const) expect(pressBeams({ ...one, phase }, "go").events).toEqual([]);
    const over = obeyed(later(2, 9, 0)).state;
    expect(over.phase).toBe("rest");
    expect(pressBeams(over, "up")).toEqual({ state: over, events: [] });
    expect(play(over, 0.3, 1).state.angles).toEqual(over.angles);
  });

  it("works on a mirror that has no light on it too, and says so once", () => {
    const s = later(2, 9, 1);
    const dark = s.board.plan[2].mirror;
    const { state, events } = play(pickMirror(s, dark).state, 1, 1);
    expect(state.angles[dark]).toBeGreaterThan(s.angles[dark] + 5 * DEG);
    expect(of(events, "dark")).toEqual([{ type: "dark", mirror: dark }]);
    expect(of(play(play(state, 0.3).state, 1, -1).events, "dark")).toEqual([]);
    expect(of(play(s, 1, 1).events, "dark")).toEqual([]);
  });

  it("never says of a mirror that the light comes to that it waits for its light, however long it is turned and through whatever it is turned", () => {
    // Seen from the side a mirror lets its light go past: for that moment there is none on it.
    const said: string[] = [];
    let past = 0;
    for (const round of ROUNDS) {
      for (const seed of SEEDS.slice(0, 24)) {
        const turn = seed % 3;
        const s = later(round, seed, turn);
        // The first mirror on the light's way, and the second once the first has been turned to it.
        const first = round === 1 ? s.board.plan.slice(0, 1) : s.board.plan;
        first.slice(0, 2).forEach(({ mirror }, step) => {
          const angles = s.angles.map((a, i) => (first.slice(0, step).some((one) => one.mirror === i) ? first.find((one) => one.mirror === i)!.angle : a));
          const from = { ...s, angles, pick: mirror };
          for (const way of [1, -1]) {
            for (const rate of [30, 60, 144]) {
              const { events } = play(from, 12, (now) => {
                if (!beamsNow(now).some(({ ends }) => ends.kind === "mirror" && ends.at === mirror)) past++;
                return now.pick === mirror ? way : 0;
              }, 1 / rate);
              if (of(events, "dark").length > 0) said.push(`round ${round}, seed ${seed}, mirror ${step + 1} of the way, ${way}, ${rate} a second`);
            }
          }
        });
      }
    }
    expect(past, "moments with the mirror seen from the side").toBeGreaterThan(400);
    expect(said).toEqual([]);
  }, 60_000);

  it("says that a mirror waits for its light just when it can stand no way that would bring it any", () => {
    const rng = createRng(33);
    const wrong: string[] = [];
    const found = { waits: 0, middle: 0, beside: 0 };
    for (const round of [2, 3] as const) {
      for (const seed of SEEDS) {
        const from = later(round, seed, seed % 3);
        const mirror = randInt(rng, 0, from.board.mirrors.length - 1);
        // The others every way there is, some of them so that their light comes close by the middle of this one.
        const angles = from.angles.map(() => randRange(rng, 0, Math.PI));
        const planned = from.board.plan.findIndex((step) => step.mirror === mirror);
        from.board.plan.slice(0, planned).forEach((step) => (angles[step.mirror] = step.angle + randRange(rng, -4, 4) * DEG));
        const falls = Array.from({ length: 360 }, (_, i) => traceBeams(from.board, angles.map((a, at) => (at === mirror ? (i * DEG) / 2 : a))).find(({ ends }) => ends.kind === "mirror" && ends.at === mirror)).filter((ray) => ray !== undefined);
        const told = of(play({ ...from, angles, pick: mirror }, 10, (now) => (now.pick === mirror ? 1 : 0)).events, "dark").length > 0;
        if (told === falls.length > 0) wrong.push(`round ${round}, seed ${seed}: light falls on it ${falls.length} ways of 360, and it is ${told ? "" : "not "}said to wait`);
        found[falls.length === 0 ? "waits" : falls.length > 340 ? "middle" : "beside"]++;
      }
    }
    expect(wrong).toEqual([]);
    for (const [what, times] of Object.entries(found)) expect(times, what).toBeGreaterThan(8);
  }, 30_000);
});

describe("the help in Bounce the Beam", () => {
  it("is true from every state there can be: whoever does what it says wakes the flowers", () => {
    const rng = createRng(8);
    for (const seed of SEEDS) {
      for (const round of ROUNDS) {
        let s = later(round, seed, seed % 3);
        for (let i = 0; i < 6 && s.phase === "play"; i++) {
          s = pickMirror(s, randInt(rng, 0, s.board.mirrors.length - 1)).state;
          s = play(s, randRange(rng, 0.2, 2.5), pick(rng, [-1, 0, 1])).state;
        }
        if (s.phase !== "play") continue;
        const { state, t } = obeyed(s);
        expect(state.phase, `round ${round}, seed ${seed}`).toBe(seed % 3 === 2 ? "finish" : "rest");
        expect(t, `round ${round}, seed ${seed}`).toBeLessThan(26);
      }
    }
  }, 60_000);

  it("takes the short way round", () => {
    for (const seed of SEEDS) {
      const s = later(1, seed, 0);
      const { angle } = s.board.plan[0];
      for (const off of [-60, -20, 25, 70]) expect(beamsHint({ ...s, angles: [angle + off * DEG] })).toEqual({ kind: "turn", way: off > 0 ? -1 : 1 });
      // With more flowers than one, to the nearest that sleeps.
      const more = startBeams(1, seed, 2);
      const three = { ...more, ...{ board: dealBeams(1, seed, 2), awake: [false, false, false] } };
      for (const awake of [[false, false, false], [true, false, false], [false, true, false]]) {
        const by = three.board.plan
          .filter((step) => !awake[step.flower!])
          .map((step) => ((((step.angle - three.board.start[0] + Math.PI / 2) % Math.PI) + Math.PI) % Math.PI) - Math.PI / 2)
          .sort((a, b) => Math.abs(a) - Math.abs(b));
        expect(beamsHint({ ...three, angles: three.board.start, awake })).toEqual({ kind: "turn", way: by[0] > 0 ? 1 : -1 });
      }
    }
  });

  it("is lit after a quiet spell, and again after each next one, and never over somebody talking", () => {
    for (const round of ROUNDS) {
      const s = fresh(round, 6);
      const told = of(play(s, 45).events, "remind");
      expect(told.length).toBeGreaterThanOrEqual(4);
      expect(told.map((e) => e.plain)).toEqual([true, ...told.slice(1).map(() => false)]);
      expect(told[1].hint).toEqual(beamsHint(s));
      expect(of(play(s, BENCH.quiet + 4, 0, 1 / 60, true).events, "remind")).toEqual([]);
    }
  });

  it("is lit too for a child who has been turning for a long while", () => {
    const s = later(2, 6, 2);
    // To and fro, and never where the light should go.
    const { state, times } = play(s, 60, (_, t) => (Math.floor(t * 2) % 2 ? 1 : -1));
    const [first] = times.filter((h) => h.event.type === "remind");
    expect(first.t).toBeGreaterThan(BEAMS.long);
    expect(first.t).toBeLessThan(BEAMS.long + BENCH.quiet + 2);
    expect(state.lit).toBe(true);
  });

  it("is lit as soon for a child who goes from mirror to mirror", () => {
    const late: string[] = [];
    let helped = 0;
    for (const round of [2, 3] as const) {
      for (const seed of SEEDS.slice(0, 24)) {
        // So long at every mirror, turning it a little to and fro.
        const spell = [2, 3.5, 6, 8][seed % 4];
        let now = later(round, seed, seed % 3);
        let next = spell;
        let told = Infinity;
        let t = 0;
        for (; t < 60 && now.phase === "play" && told === Infinity; t += 1 / 60) {
          if (t >= next) {
            now = pressBeams(now, "go").state;
            next += spell;
          }
          const step = tickBeams(now, now.time + 1 / 60, Math.floor(t * 1.5) % 2 ? 1 : -1);
          now = step.state;
          if (of(step.events, "remind").length > 0) told = t;
        }
        // One who has the flowers awake by then needs no help.
        if (now.phase !== "play") continue;
        helped++;
        if (told > BEAMS.long + BENCH.quiet + 2 || told < BEAMS.long) late.push(`round ${round}, seed ${seed}, ${spell} s at each: ${told}`);
      }
    }
    expect(helped).toBeGreaterThan(30);
    expect(late).toEqual([]);
  }, 30_000);

  it("is said again to whoever goes on doing something else, and not to whoever does what it says", () => {
    for (const round of ROUNDS) {
      const s = { ...later(round, 6, 2), lit: true };
      const wrong = play(s, 40, (now) => {
        const hint = beamsHint(now);
        return hint.kind === "turn" ? -hint.way : 1;
      });
      expect(of(wrong.events, "remind").length, `round ${round}, the wrong way`).toBeGreaterThanOrEqual(3);
      if (round === 2) {
        // One mirror after another, and never the one that glows.
        let now: BeamState = s;
        let picked = 0;
        let told = 0;
        for (let i = 0; i < 40 * 60; i++) {
          const hint = beamsHint(now);
          const others = now.board.mirrors.flatMap((_, at) => (at === now.pick || (hint.kind === "pick" && at === hint.mirror) ? [] : [at]));
          if (i % 120 === 0) {
            const to = pickMirror(now, others[(i / 120) % others.length]);
            picked += to.events.length;
            now = to.state;
          }
          const step = tickBeams(now, now.time + 1 / 60, 0);
          now = step.state;
          told += of(step.events, "remind").length;
        }
        expect(picked).toBe(20);
        expect(told, "another mirror").toBeGreaterThanOrEqual(3);
      }
      // Slowly, but as it says: a moment of turning, and a long look at it.
      let slow: BeamState = s;
      let told = 0;
      for (let i = 0; i < 150 * 30 && slow.phase === "play"; i++) {
        const hint = beamsHint(slow);
        const busy = i % 210 < 15;
        if (busy && hint.kind === "pick") slow = pickMirror(slow, hint.mirror).state;
        const step = tickBeams(slow, slow.time + 1 / 30, busy && hint.kind === "turn" ? hint.way : 0);
        slow = step.state;
        told += of(step.events, "remind").length;
      }
      expect(told, `round ${round}, as it says`).toBe(0);
    }
  }, 30_000);

  it("lets the slowest child do it: once it is lit, a mirror stops for good where it should", () => {
    for (const round of ROUNDS) {
      for (const seed of SEEDS.slice(0, 16)) {
        // Sees everything a second and a half late, and does nothing for half of the time.
        let now: BeamState = { ...later(round, seed, seed % 3), lit: true };
        const seen: ReturnType<typeof beamsHint>[] = [];
        let t = 0;
        for (; now.phase === "play" && t < 150; t += 1 / 30) {
          seen.push(beamsHint(now));
          const hint = seen[Math.max(0, seen.length - 45)];
          const busy = Math.floor(t / 2) % 2 === 0;
          if (busy && hint.kind === "pick") now = pickMirror(now, hint.mirror).state;
          now = tickBeams(now, now.time + 1 / 30, busy && hint.kind === "turn" ? hint.way : 0).state;
        }
        expect(now.phase, `round ${round}, seed ${seed}`).toBe(seed % 3 === 2 ? "finish" : "rest");
        expect(t, `round ${round}, seed ${seed}`).toBeLessThan(90);
      }
    }
  }, 60_000);

  it("is done by whoever goes on holding the arrow that glowed: the mirror goes on by itself to the next flower on that side", () => {
    const stuck: string[] = [];
    for (const round of ROUNDS) {
      for (const seed of SEEDS.slice(0, 20)) {
        // How long after its glow has gone out each child lets go of the arrow: at once, a little later, or not before another thing is asked for.
        for (const late of [0, 0.8, 2.5, Infinity]) {
          let now: BeamState = fresh(round, seed);
          let holds: 1 | 0 | -1 = 0;
          let out = 0;
          let t = 0;
          for (; now.right < now.need && t < 240; t += 1 / 30) {
            const hint = now.lit ? beamsHint(now) : null;
            if (hint?.kind === "turn" && hint.way !== holds) holds = hint.way;
            if (hint?.kind === "pick") {
              holds = 0;
              now = pickMirror(now, hint.mirror).state;
            }
            out = hint?.kind === "turn" ? 0 : out + 1 / 30;
            if (out > late) holds = 0;
            now = tickBeams(now, now.time + 1 / 30, holds).state;
          }
          if (now.right < now.need) stuck.push(`round ${round}, seed ${seed}, letting go ${late} s after it, at turn ${now.turn + 1}`);
        }
      }
    }
    expect(stuck).toEqual([]);
  }, 60_000);
});

describe("the light as it is to be seen", () => {
  it("is what the rules go by", () => {
    for (const round of ROUNDS) {
      const s = later(round, 14, 2);
      const { state } = play(s, 1.3, 1);
      expect(beamsNow(state)).toEqual(traceBeams(state.board, state.angles));
    }
  });

  it("goes the same at 30, 60, 90, 120 and 144 frames a second", () => {
    for (const round of ROUNDS) {
      let happened = 0;
      // Courts in which nothing hangs by a hair: a mirror let go in the very frame in which it was to turn on, or a flower awake just as the light leaves it.
      for (const seed of [2, 4, 7, 12, 17, 22]) {
        const s = later(round, seed, 1);
        const told = (rate: number) => {
          const { times, state } = play(s, 8, (_, t) => (t < 5 ? 1 : 0), 1 / rate);
          return { times: times.map((h) => [h.event.type, h.t] as const), angles: state.angles };
        };
        const usual = told(60);
        happened += usual.times.length;
        for (const rate of [30, 90, 120, 144]) {
          const now = told(rate);
          expect(now.times.map((h) => h[0]), `round ${round}, seed ${seed}, ${rate}`).toEqual(usual.times.map((h) => h[0]));
          now.times.forEach((h, i) => expect(Math.abs(h[1] - usual.times[i][1]), `round ${round}, seed ${seed}, ${rate}: ${h[0]}`).toBeLessThan(0.12));
          now.angles.forEach((a, i) => expect(Math.abs(a - usual.angles[i])).toBeLessThan(2.5 * DEG));
        }
      }
      expect(happened, `round ${round}`).toBeGreaterThan(3);
    }
  });
});

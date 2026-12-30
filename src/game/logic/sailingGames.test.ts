/** The two games of Puffin Harbour that are sailed: the regatta, and the chart. */
import { describe, expect, it } from "vitest";
import { BOAT, type Boat } from "./boat";
import { COMPASS_GAME, compassGuide, compassHelp, sameSquare, squareAt, squareLook, squareName, squaresAlong, startCompass, tickCompass, type CompassEvent, type CompassState } from "./captainsCompass";
import { COMPASS_COURSE, REGATTA_COURSES, waterEdge } from "./harbourSite";
import { IDLE, wrapYaw, type KartInput } from "./kart";
import { REGATTA, lapNow, nextBuoy, pointTowards, regattaGlow, regattaGuide, startRegatta, tickRegatta, type RegattaCourse, type RegattaEvent, type RegattaState } from "./regatta";

const STEP = 1 / 30;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
const BACK: KartInput = { steer: 0, throttle: 0, brake: 1 };

/** A child's hands: the wheel hard over or not at all, following the arrow. */
function follow(boat: Boat, yaw: number): KartInput {
  const off = wrapYaw(yaw - boat.yaw);
  return { steer: Math.abs(off) < 0.12 ? 0 : off > 0 ? -1 : 1, throttle: 1, brake: 0 };
}

describe("Harbour Regatta", () => {
  type Hands = (s: RegattaState) => KartInput;
  const skilled: Hands = (s) => {
    const guide = regattaGuide(s, REGATTA_COURSES[s.round - 1]);
    return guide ? follow(s.milo.boat, guide.yaw) : IDLE;
  };

  function sail(round: number, seed: number, hands: Hands, seconds: number, look: (s: RegattaState) => void = () => {}): { state: RegattaState; events: RegattaEvent[] } {
    const course = REGATTA_COURSES[round - 1];
    let state = startRegatta(round, seed, 0, course);
    const events: RegattaEvent[] = [];
    for (let i = 1; i <= seconds / STEP && state.phase !== "done"; i++) {
      const step = tickRegatta(state, i * STEP, hands(state), course);
      state = step.state;
      events.push(...step.events);
      look(state);
    }
    return { state, events };
  }
  const of = <T extends RegattaEvent["type"]>(events: RegattaEvent[], type: T) => events.filter((e): e is Extract<RegattaEvent, { type: T }> => e.type === type);

  it("has its buoys, its start and its waiting places on open water, apart from one another", () => {
    for (const course of REGATTA_COURSES) {
      for (const spot of [...course.buoys, ...course.grid, ...course.home]) expect(waterEdge(spot.x, spot.z), `${spot.x},${spot.z}`).toBeLessThan(-BOAT.reach - 1);
      for (const [i, a] of course.grid.entries()) for (const b of course.grid.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2 * BOAT.reach + 1);
      for (const [i, a] of course.buoys.entries()) for (const b of course.buoys.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2 * REGATTA.reach);
    }
  });

  it("is two laps of four buoys against two, two of six against three, and three of six against three", () => {
    expect([1, 2, 3].map((r) => startRegatta(r, 1, 0, REGATTA_COURSES[r - 1])).map((s) => [s.laps, s.buoys, s.rivals.length])).toEqual([
      [2, 4, 2],
      [2, 6, 3],
      [3, 6, 3],
    ]);
  });

  it.each([1, 2, 3])("round %i is sailed to the end by following the arrow, buoys in order, laps told once each", (round) => {
    const { state, events } = sail(round, 3, skilled, 400);
    expect(state.phase).toBe("done");
    const { laps, buoys } = state;
    expect(events.slice(0, 3).map((e) => e.type)).toEqual(["ready", "steady", "go"]);
    expect(of(events, "buoy").map((e) => e.buoy)).toEqual(Array.from({ length: laps * buoys - 1 }, (_, i) => (i % buoys) + 1));
    expect(of(events, "lap").map((e) => [e.lap, e.last])).toEqual(Array.from({ length: laps - 1 }, (_, i) => [i + 2, i + 2 === laps]));
    expect(of(events, "finish")).toHaveLength(1);
    expect(of(events, "astray")).toHaveLength(0);
    expect(of(events, "done")[0]).toMatchObject({ passed: true, placing: state.milo.home });
    // A lap is a pleasant sail, not a slog.
    expect(state.played / laps).toBeLessThan(75);
  });

  it("leads round a jetty or the Rock to the next buoy, from wherever on the water Milo has strayed", () => {
    const course = REGATTA_COURSES[2];
    for (const [index, buoy] of course.buoys.entries()) {
      for (let x = -44; x <= 44; x += 8) {
        for (let z = -50; z <= 16; z += 6) {
          if (waterEdge(x, z) > -BOAT.reach) continue;
          // Nose on to the buoy, as a child who went straight for it would be: the hardest way to be stuck behind something.
          let state = startRegatta(3, 1, 0, course);
          const yaw = Math.atan2(buoy.x - x, buoy.z - z);
          state = { ...state, phase: "race", rivals: [], touching: [], milo: { ...state.milo, rounded: index, boat: { ...state.milo.boat, x, z, yaw } } };
          let i = 0;
          for (; i < 45 / STEP && state.milo.rounded === index; i++) state = tickRegatta(state, state.time + STEP, skilled(state), course).state;
          expect(state.milo.rounded, `buoy ${index + 1} from ${x},${z}`).toBe(index + 1);
        }
      }
    }
  }, 60000);

  it("can be won, and can be lost, and both are finished", () => {
    const placings = [1, 2, 3, 4, 5, 6].map((seed) => sail(1, seed, skilled, 400).state.milo.home);
    expect(placings.filter((p) => p === 1).length).toBeGreaterThanOrEqual(3);
    let last = 0;
    const slow: Hands = (s) => ({ ...skilled(s), throttle: 0.3 });
    const { state, events } = sail(1, 2, slow, 600);
    last = state.milo.home!;
    expect(last).toBe(3);
    expect(of(events, "done")[0]).toEqual({ type: "done", placing: 3, passed: true });
  });

  it("waits for as long as a child likes with the wheel left alone, and can still be finished", () => {
    const course = REGATTA_COURSES[1];
    let { state } = sail(2, 4, () => IDLE, 500);
    expect(state.phase).toBe("race");
    expect(state.homes).toBe(3);
    expect(state.rivals.every((r) => Math.abs(r.boat.speed) < 0.5), "the others lie waiting").toBe(true);
    for (let i = 0; i < 400 / STEP && state.phase !== "done"; i++) state = tickRegatta(state, state.time + STEP, skilled(state), course).state;
    expect(state.phase).toBe("done");
    expect(state.milo.home).toBe(4);
  });

  it("brings the other boats home from every start, always on the water and never stuck", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of [1, 2, 3, 4]) {
        const { state } = sail(round, seed, () => IDLE, 500, (s) => {
          for (const rival of s.rivals) if (waterEdge(rival.boat.x, rival.boat.z) > -BOAT.reach + 0.6) expect.fail(`${rival.id} is ashore`);
        });
        expect(state.homes, `round ${round} seed ${seed}`).toBe(state.rivals.length);
      }
    }
  }, 60_000);

  it("eases the others off when they are far ahead", () => {
    const course = REGATTA_COURSES[0];
    const start = startRegatta(1, 5, 0, course);
    const at = (z: number): RegattaState => ({ ...start, phase: "race", milo: { ...start.milo, boat: { ...start.milo.boat, x: -20, z } } });
    const speedAfter = (s: RegattaState, idle: boolean) => {
      let now = s;
      for (let i = 0; i < 8 / STEP; i++) now = tickRegatta(now, now.time + STEP, idle ? IDLE : GO, course).state;
      return Math.max(...now.rivals.map((r) => r.boat.speed));
    };
    const near = { ...at(5), milo: { ...start.milo, rounded: 4 } };
    expect(speedAfter(at(5), true)).toBeLessThan(speedAfter(near, true) * 0.9);
  });

  it("tells a child at another buoy which is next and which way it lies, now and then", () => {
    const course = REGATTA_COURSES[0];
    const start = startRegatta(1, 5, 0, course);
    let s: RegattaState = { ...start, phase: "race", milo: { ...start.milo, boat: { ...start.milo.boat, x: -4, z: -38 } } };
    const events: RegattaEvent[] = [];
    for (let i = 0; i < 10 / STEP; i++) {
      const step = tickRegatta(s, s.time + STEP, IDLE, course);
      s = step.state;
      events.push(...step.events);
    }
    const astray = of(events, "astray");
    expect(astray).toHaveLength(2);
    expect(astray[0]).toEqual({ type: "astray", at: 3, next: 1, point: pointTowards({ x: -4, z: -38 }, course.buoys[0]) });
    expect(s.milo.rounded).toBe(0);
  });

  /** A long straight beach beside the start, so that a boat put with her bow to it stays where she is. */
  const BEACH = REGATTA_COURSES[0].grid[0].x + 6;
  const shore: RegattaCourse = {
    ...REGATTA_COURSES[0],
    // The buoys out at sea, where he can sail to them.
    buoys: REGATTA_COURSES[0].buoys.map((buoy, i) => ({ x: BEACH - 20 - 15 * i, z: buoy.z })),
    water: { ...REGATTA_COURSES[0].water, obstacles: [], edge: (x) => x - BEACH, ground: (x) => (x - BEACH <= -BOAT.reach + 1e-3 ? 0 : -9) },
  };
  const beached = (): RegattaState => {
    let state = startRegatta(1, 3, 0, shore);
    while (state.phase !== "race") state = tickRegatta(state, state.time + STEP, IDLE, shore).state;
    // Without the other boats, who cannot get through such a beach either, and would lie in his way.
    return { ...state, rivals: [], touching: [], milo: { ...state.milo, boat: { ...state.milo.boat, x: BEACH - BOAT.reach - 0.2, yaw: Math.PI / 2 } } };
  };
  const on = (from: RegattaState, hands: (s: RegattaState, t: number) => KartInput, seconds: number, look: (s: RegattaState, e: RegattaEvent[]) => void = () => {}) => {
    let state = from;
    const events: RegattaEvent[] = [];
    for (let i = 1; i <= seconds / STEP; i++) {
      const step = tickRegatta(state, from.time + i * STEP, hands(state, i * STEP), shore);
      state = step.state;
      events.push(...step.events);
      look(state, step.events);
    }
    return { state, events };
  };
  /** Go pumped, so that her bow never comes round by itself. */
  const pump = (_: RegattaState, t: number): KartInput => (Math.floor(t / STEP + 0.5) % 9 === 0 ? IDLE : GO);

  it("tells a child who is held up on the beach to hold Brake, and lights it until the boat is well off", () => {
    const from = beached();
    let when = 0;
    const { state, events } = on(from, pump, 9, (s, e) => {
      if (!when && e.some((x) => x.type === "hint")) when = s.time - from.time;
    });
    expect(of(events, "hint").map((e) => e.hint)).toEqual(["back"]);
    expect(when).toBeGreaterThan(REGATTA.stood - 0.5);
    expect(when).toBeLessThan(REGATTA.stood + 2);
    expect(regattaGlow(state)).toBe("brake");
    // Still held up, he is told again, now and then; the pedal is lit all the while.
    const long = on(state, pump, 21, (s) => expect(regattaGlow(s)).toBe("brake"));
    expect(of(long.events, "hint").length).toBeGreaterThanOrEqual(1);
    expect(of(long.events, "hint").length).toBeLessThanOrEqual(2);
    // He backs off: lit until she is clear, and dark then.
    let dark = Infinity;
    on(long.state, () => BACK, 5, (s) => {
      const away = Math.hypot(s.milo.boat.x - from.milo.boat.x, s.milo.boat.z - from.milo.boat.z);
      if (regattaGlow(s) === null) dark = Math.min(dark, away);
      else expect(away).toBeLessThan(REGATTA.clearOf + 0.6);
    });
    expect(dark).toBeLessThan(REGATTA.clearOf + 0.6);
  });

  it("tells the way to the next buoy again when he has come no nearer for a good while, and lights Go for a boat that lies still", () => {
    const from = beached();
    const told: { t: number; hint: string }[] = [];
    const { state } = on(from, () => IDLE, 60, (s, e) => {
      for (const x of of(e, "hint")) told.push({ t: s.time - from.time, hint: x.hint });
    });
    expect(told.map((x) => x.hint)).toEqual(["way", "way", "way"]);
    expect(told[0].t).toBeGreaterThan(REGATTA.quiet - 4);
    expect(told[1].t - told[0].t).toBeGreaterThan(REGATTA.quietAgain - 0.5);
    expect(regattaGlow(state)).toBe("go");
    // The way told is the way from there.
    const last = of(on(from, () => IDLE, 16).events, "hint")[0];
    expect(last).toMatchObject({ next: 1, point: pointTowards(from.milo.boat, shore.buoys[0]) });
    // Once he sails on for it, nothing is lit and nothing more is said.
    const { x, z } = shore.buoys[0];
    const going = on(state, (s) => (s.time - state.time < 2 ? BACK : follow(s.milo.boat, Math.atan2(x - s.milo.boat.x, z - s.milo.boat.z))), 12);
    expect(regattaGlow(going.state)).toBeNull();
    expect(of(going.events, "hint")).toEqual([]);
  });

  it.each([1, 2, 3])("says nothing of the kind to a child who sails round %i well", (round) => {
    expect(of(sail(round, 3, skilled, 400).events, "hint")).toEqual([]);
  });

  it("brings the bow round for a child who only holds Go, so that the beach is no end of the race", () => {
    const from = beached();
    const { state } = on(from, () => GO, 6);
    expect(Math.hypot(state.milo.boat.x - from.milo.boat.x, state.milo.boat.z - from.milo.boat.z)).toBeGreaterThan(5);
  });

  it("says which way a buoy lies by the compass", () => {
    const from = { x: 0, z: 0 };
    expect(pointTowards(from, { x: 0, z: -9 })).toBe("north");
    expect(pointTowards(from, { x: 9, z: 0 })).toBe("east");
    expect(pointTowards(from, { x: 0, z: 9 })).toBe("south");
    expect(pointTowards(from, { x: -9, z: 0 })).toBe("west");
    expect(pointTowards(from, { x: -9, z: -9 })).toBe("north-west");
  });

  it("counts the lap Milo is on, and the buoy after the last is the first again", () => {
    const s = startRegatta(1, 1, 0, REGATTA_COURSES[0]);
    expect(lapNow(s)).toBe(1);
    expect(lapNow({ ...s, milo: { ...s.milo, rounded: 4 } })).toBe(2);
    expect(lapNow({ ...s, milo: { ...s.milo, rounded: 8 } })).toBe(2);
    expect(nextBuoy(s, { rounded: 4 })).toBe(0);
  });
});

describe("the arrow of Captain's Compass", () => {
  it("leads to every square from wherever on the water Milo is, round the Rock and the jetties", () => {
    const course = COMPASS_COURSE;
    for (const col of [0, 1, 2, 3]) {
      for (const row of [0, 1, 2, 3]) {
        if (course.shut.some((s) => s.col === col && s.row === row)) continue;
        const square = { col, row };
        const to = { x: course.columns[col], z: course.rows[row] };
        for (let x = -44; x <= 44; x += 11) {
          for (let z = -50; z <= 16; z += 6) {
            if (waterEdge(x, z) > -BOAT.reach) continue;
            let state = startCompass(1, 1, 0, course);
            state = { ...state, said: true, stops: 3, clue: { ...state.clue, square }, boat: { ...state.boat, x, z, yaw: Math.atan2(to.x - x, to.z - z) } };
            let far = Infinity;
            for (let i = 0; i < 45 / STEP && far > COMPASS_GAME.within; i++) {
              const guide = compassGuide(state, course)!;
              far = guide.distance;
              state = tickCompass(state, state.time + STEP, follow(state.boat, guide.yaw), course).state;
            }
            expect(far, `${squareName(square)} from ${x},${z}`).toBeLessThanOrEqual(COMPASS_GAME.within);
          }
        }
      }
    }
  }, 60000);
});

describe("Captain's Compass", () => {
  const course = COMPASS_COURSE;
  const of = <T extends CompassEvent["type"]>(events: CompassEvent[], type: T) => events.filter((e): e is Extract<CompassEvent, { type: T }> => e.type === type);

  function run(state: CompassState, seconds: number, hands: (s: CompassState) => KartInput): { state: CompassState; events: CompassEvent[] } {
    let s = state;
    const events: CompassEvent[] = [];
    for (let i = 0; i < seconds / STEP && s.phase !== "done"; i++) {
      const step = tickCompass(s, s.time + STEP, hands(s), course);
      s = step.state;
      events.push(...step.events);
    }
    return { state: s, events };
  }
  /** Follows the arrow that would show, and stops in the square's middle. */
  const pilot = (s: CompassState): KartInput => {
    const guide = compassGuide({ ...s, stops: COMPASS_GAME.leadAfter }, course);
    if (!guide || s.phase !== "sail") return IDLE;
    const { square } = s.clue;
    const near = sameSquare(squareAt(course, s.boat.x, s.boat.z), square) && guide.distance < 6.5;
    return near ? (s.boat.speed > 0.3 ? BACK : IDLE) : follow(s.boat, guide.yaw);
  };

  it("names its squares A to D from the west and 1 to 4 from the south", () => {
    expect(squareName(squareAt(course, course.columns[0], course.rows[0])!)).toBe("A1");
    expect(squareName(squareAt(course, course.columns[3], course.rows[3])!)).toBe("D4");
    expect(course.columns[3]).toBeGreaterThan(course.columns[0]);
    // North is the way z falls.
    expect(course.rows[3]).toBeLessThan(course.rows[0]);
    expect(squareAt(course, 0, 60)).toBeNull();
  });

  it("asks for three different squares in every round, never the rock's nor the one the boat is in", () => {
    for (const round of [1, 2, 3]) {
      const ends = new Set<string>();
      for (let seed = 0; seed < 120; seed++) {
        const s = startCompass(round, seed, 0, course);
        const { clue } = s;
        ends.add(squareName(clue.square));
        expect(squareName(clue.square)).not.toBe("A3");
        expect(sameSquare(clue.square, squareAt(course, s.boat.x, s.boat.z))).toBe(false);
        if (round === 1) expect(clue).toMatchObject({ from: null, legs: [] });
        else {
          expect(clue.legs).toHaveLength(round);
          const way = squaresAlong(clue.from!, clue.legs);
          expect(way[way.length - 1]).toEqual(clue.square);
          for (const square of way) {
            expect(squareName(square)).toMatch(/^[A-D][1-4]$/);
            expect(squareName(square)).not.toBe("A3");
          }
        }
        if (round === 2) expect(clue.from).toEqual(squareAt(course, s.boat.x, s.boat.z));
      }
      expect(ends.size, `round ${round}`).toBeGreaterThanOrEqual(8);
    }
  });

  it.each([1, 2, 3])("round %i is finished by sailing where the arrow would lead", (round) => {
    for (let seed = 0; seed < 14; seed++) {
      const { state, events } = run(startCompass(round, seed, 0, course), 400, pilot);
      expect(state.phase, `seed ${seed}: ${squareName(state.clue.square)} from ${state.boat.x.toFixed(1)},${state.boat.z.toFixed(1)}`).toBe("done");
      expect(of(events, "reached")).toHaveLength(3);
      expect(of(events, "ask")).toHaveLength(3);
      expect(of(events, "other")).toHaveLength(0);
      expect(new Set(state.asked.map(squareName)).size).toBe(3);
    }
  }, 40_000);

  it("tells which square a stop is in when it is another, once a stop, and then lights the right one and leads there", () => {
    let s = startCompass(1, 3, 0, course);
    s = run(s, 1, () => IDLE).state;
    expect(s.stops, "lying at the jetty is no stop").toBe(0);
    const others = [
      { col: 1, row: 0 },
      { col: 2, row: 1 },
      { col: 1, row: 1 },
      { col: 3, row: 1 },
    ].filter((square) => !sameSquare(square, s.clue.square));
    const events: CompassEvent[] = [];
    for (const [i, square] of others.slice(0, 3).entries()) {
      s = { ...s, boat: { ...s.boat, x: course.columns[square.col], z: course.rows[square.row], speed: 0 } };
      const on = run(s, 3, () => IDLE);
      s = on.state;
      events.push(...on.events);
      expect(s.stops).toBe(i + 1);
      expect(squareLook(s, square)).toBe("tried");
      expect(compassHelp(s)).toBe(i === 0 ? 0 : i === 1 ? 1 : 2);
      expect(squareLook(s, s.clue.square)).toBe(i === 0 ? "plain" : "glow");
    }
    expect(events.filter((e) => e.type !== "kart").map((e) => e.type)).toEqual(["other", "other", "glow", "other", "lead"]);
    expect(compassGuide(s, course)).not.toBeNull();
    expect(run(s, 200, pilot).state.right).toBeGreaterThan(0);
  });

  it("takes a stop past the chart's edge for one in the square beside it, where the chart shows the boat", () => {
    const [west, east] = [course.columns[0], course.columns[3]].map((x, i) => x + (i ? 1 : -1) * (course.size / 2));
    const [south, north] = [course.rows[0], course.rows[3]].map((z, i) => z + (i ? -1 : 1) * (course.size / 2));
    const near = (middles: readonly number[], at: number) => middles.reduce((best, m, i) => (Math.abs(at - m) < Math.abs(at - middles[best]) ? i : best), 0);
    let past = 0;
    for (let x = -46; x <= 46; x += 2) {
      for (let z = -56; z <= 26; z += 2) {
        if (course.water.edge(x, z) > -BOAT.reach || (x >= west && x <= east && z >= north && z <= south)) continue;
        past++;
        const beside = { col: near(course.columns, x), row: near(course.rows, z) };
        const start = startCompass(1, 3, 0, course);
        const { state, events } = run({ ...start, boat: { ...start.boat, x, z, speed: 0 }, spent: null }, 1.5, () => IDLE);
        const told = events.filter((e) => e.type === "reached" || e.type === "other");
        expect(told, `${x},${z}`).toEqual([expect.objectContaining({ type: sameSquare(beside, start.clue.square) ? "reached" : "other", square: beside })]);
        if (told[0].type === "other") expect(squareLook(state, beside)).toBe("tried");
      }
    }
    // A good fifth of the water lies past the chart's edge.
    expect(past).toBeGreaterThan(200);
  });

  it("takes no notice of a boat held up against something with the pedal down", () => {
    const start = startCompass(1, 3, 0, course);
    // Beside Puffin Rock, nose to it.
    const by = { ...start, boat: { ...start.boat, x: -16.6, z: -23.5, yaw: -Math.PI / 2 }, spent: null };
    expect(run(by, 1.2, () => GO).state.stops).toBe(0);
    expect(run(by, 1.2, () => IDLE).state.stops).toBe(sameSquare(start.clue.square, { col: 1, row: 2 }) ? 0 : 1);
  });

  it("shows the way after a long while, too, and never ends by itself", () => {
    const { state, events } = run(startCompass(3, 9, 0, course), 150, () => IDLE);
    expect(events.filter((e) => e.type !== "kart").map((e) => e.type)).toEqual(["ask", "glow", "lead"]);
    expect(state.phase).toBe("sail");
  });
});

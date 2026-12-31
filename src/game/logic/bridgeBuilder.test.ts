import { describe, expect, it } from "vitest";
import {
  BRIDGING,
  along,
  bridgeGuide,
  bridgeResult,
  chooseBridge,
  ditchRounds,
  plankLook,
  startBridge,
  tickBridge,
  type BridgeCourse,
  type BridgeEvent,
  type BridgeState,
} from "./bridgeBuilder";
import { IDLE, KART, type KartInput, type KartWorld } from "./kart";

const FPS = 60;
const STEP = 1 / FPS;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
const BRAKE: KartInput = { steer: 0, throttle: 0, brake: 1 };

const FLAT: KartWorld = { support: () => 0, ground: () => 0, surface: () => "road", deepWater: -1, obstacles: [] };

/** A stub new road on flat open ground: it runs south from the middle of the world, with three ditches across it, and the digger starts a little behind its start. */
const COURSE: BridgeCourse = {
  world: FLAT,
  start: { x: 0, z: -4, yaw: 0 },
  road: { x: 0, z: 0, yaw: 0, halfWidth: 3.5 },
  ditches: [16, 32, 48],
  area: { minX: -30, minZ: -30, maxX: 30, maxZ: 80 },
};

interface Played {
  state: BridgeState;
  events: BridgeEvent[];
}

/** Lets the game run on, a frame at a time, with the pedals and the wheel held as they are. */
function run(from: BridgeState, seconds: number, input: KartInput = IDLE, course = COURSE): Played {
  let state = from;
  const events: BridgeEvent[] = [];
  for (let frame = 1; frame <= Math.round(seconds * FPS); frame++) {
    const tick = tickBridge(state, from.time + frame * STEP, input, course);
    state = tick.state;
    events.push(...tick.events);
  }
  return { state, events };
}

/** Plays on with the pedals held until `done` says so. */
function until(from: BridgeState, input: KartInput, done: (state: BridgeState, events: readonly BridgeEvent[]) => boolean, course = COURSE): Played {
  let state = from;
  const events: BridgeEvent[] = [];
  for (let frame = 1; frame <= 30 * FPS; frame++) {
    const tick = tickBridge(state, from.time + frame * STEP, input, course);
    state = tick.state;
    events.push(...tick.events);
    if (done(state, tick.events)) return { state, events };
  }
  throw new Error("it never happened");
}

/** Everything that happened but the sounds of the digger. */
const told = (events: readonly BridgeEvent[]) => events.filter((event) => event.type !== "kart");
const of = <T extends BridgeEvent["type"]>(events: readonly BridgeEvent[], type: T) =>
  events.filter((event): event is Extract<BridgeEvent, { type: T }> => event.type === type);
const total = (lengths: readonly number[]) => lengths.reduce((sum, length) => sum + length, 0);
const gapOf = (state: BridgeState) => state.ditches[state.at].width - total(state.ditches[state.at].laid);
const where = (state: BridgeState) => along(COURSE, state.kart.x, state.kart.z);

/** A game that has just begun: the first ditch has been asked for, and nothing has been touched. */
const begun = (round = 1, seed = 7): BridgeState => tickBridge(startBridge(round, seed, 0, COURSE), STEP, IDLE, COURSE).state;

/** The digger driven up to the next ditch, the ditch measured, and the planks offered. */
const toChoose = (from: BridgeState) => until(from, GO, (state) => state.phase === "choose");

/** The plank that fits the gap now open; in the third round's first go, any plank offered fits, and this is the first. */
const fitting = (state: BridgeState) => (state.choices.includes(gapOf(state)) ? gapOf(state) : state.choices[0]);

/** The ditch at hand bridged: the planks that fit chosen and laid, until the digger may drive on. */
function bridgeIt(from: BridgeState): Played {
  let state = from;
  const events: BridgeEvent[] = [];
  for (let planks = 0; state.phase !== "drive"; planks++) {
    if (planks > 3) throw new Error("the ditch is never bridged");
    const chosen = chooseBridge(state, fitting(state));
    const after = until(chosen.state, IDLE, (each) => each.phase === "drive" || each.phase === "choose");
    state = after.state;
    events.push(...chosen.events, ...after.events);
  }
  return { state, events };
}

/** A whole round played: every ditch driven up to and bridged and every bridge crossed, and then, unless told not to wait for it, the cheer. */
function playRound(round: number, seed: number, cheer = true): Played {
  const first = tickBridge(startBridge(round, seed, 0, COURSE), STEP, IDLE, COURSE);
  let state = first.state;
  const events: BridgeEvent[] = [...first.events];
  for (let ditch = 0; state.phase === "drive"; ditch++) {
    if (ditch > 3) throw new Error("the round never ends");
    const there = toChoose(state);
    const built = bridgeIt(there.state);
    const over = until(built.state, GO, (each, now) => each.phase !== "drive" || now.some((event) => event.type === "across"));
    state = over.state;
    events.push(...there.events, ...built.events, ...over.events);
  }
  if (!cheer) return { state, events };
  const cheered = run(state, BRIDGING.cheer + 0.1);
  return { state: cheered.state, events: [...events, ...cheered.events] };
}

describe("Bridge Builder", () => {
  it("starts with the digger behind the first ditch and asks for it once", () => {
    const start = startBridge(1, 7, 0, COURSE);
    expect(start.phase).toBe("drive");
    expect(start.kart).toMatchObject({ x: 0, z: -4, yaw: 0, speed: 0 });
    expect(start.ditches.map((ditch) => ditch.along)).toEqual([16, 32, 48]);
    expect(start.ditches.every((ditch) => ditch.laid.length === 0)).toBe(true);
    expect(start.at).toBe(0);
    expect(start.choices).toEqual([]);
    expect(start.tried).toEqual([]);
    expect(bridgeResult(start)).toEqual({ right: 0, need: 3, passed: false });
    const first = tickBridge(start, STEP, IDLE, COURSE);
    expect(told(first.events)).toEqual([{ type: "ask", ditch: 0, first: true }]);
    expect(told(tickBridge(first.state, 2 * STEP, IDLE, COURSE).events)).toEqual([]);
    // A round there is none of is played as the nearest there is.
    expect(startBridge(0, 7, 0, COURSE).round).toBe(1);
    expect(startBridge(9, 7, 0, COURSE).round).toBe(3);
  });

  it("measures how far along the road a place is", () => {
    expect(along(COURSE, 0, 10)).toBeCloseTo(10, 9);
    expect(along(COURSE, 3, -2)).toBeCloseTo(-2, 9);
    const east: BridgeCourse = { ...COURSE, road: { x: 5, z: 5, yaw: Math.PI / 2, halfWidth: 3.5 } };
    expect(along(east, 12, 9)).toBeCloseTo(7, 9);
  });

  it("puts a row of rounds across the road at the near edge of every ditch not yet bridged, too close-set to squeeze through", () => {
    const s = begun();
    const rounds = ditchRounds(s, COURSE);
    for (const ditch of s.ditches) {
      const row = rounds.filter((round) => Math.abs(along(COURSE, round.x, round.z) - ditch.along) < 2);
      expect(row.length).toBeGreaterThan(0);
      for (const round of row) expect(along(COURSE, round.x, round.z) - round.reach).toBeCloseTo(ditch.along, 6);
      const sides = row.map((round) => round.x).sort((a, b) => a - b);
      expect(sides[0] - row[0].reach).toBeLessThanOrEqual(-COURSE.road.halfWidth);
      expect(sides[sides.length - 1] + row[0].reach).toBeGreaterThanOrEqual(COURSE.road.halfWidth);
      for (let i = 1; i < sides.length; i++) expect(sides[i] - sides[i - 1] - 2 * row[0].reach).toBeLessThan(2 * KART.radius);
    }
    expect(rounds.every((round) => s.ditches.some((ditch) => Math.abs(along(COURSE, round.x, round.z) - ditch.along) < 2))).toBe(true);
    // A ditch bridged has no row.
    const bridged = bridgeIt(toChoose(s).state).state;
    const left = ditchRounds(bridged, COURSE);
    expect(left.some((round) => along(COURSE, round.x, round.z) < 20)).toBe(false);
    expect(left.length).toBe((rounds.length * 2) / 3);
  });

  it("stops the digger at the edge of a ditch with no plank yet: it cannot drive in", () => {
    let s = begun();
    let furthest = -Infinity;
    for (let frame = 1; frame <= 8 * FPS; frame++) {
      s = tickBridge(s, s.time + STEP, GO, COURSE).state;
      furthest = Math.max(furthest, where(s));
    }
    expect(furthest).toBeLessThan(COURSE.ditches[0]);
    expect(furthest).toBeGreaterThan(COURSE.ditches[0] - BRIDGING.edge);
  });

  it("measures a ditch once the digger has stopped at its edge, then offers three planks", () => {
    const s = begun(1, 7);
    const width = s.ditches[0].width;
    // Stopped well short of the ditch and left standing there, nothing is measured.
    const short = run(run(run(s, 1.2, GO).state, 0.6, BRAKE).state, 2);
    expect(short.state.kart.speed).toBe(0);
    expect(short.state.still).toBeGreaterThanOrEqual(BRIDGING.settle);
    expect(where(short.state)).toBeLessThan(COURSE.ditches[0] - 5);
    expect(told(short.events)).toEqual([]);
    expect(short.state.phase).toBe("drive");
    // Driven up to its edge, the digger stops, stands a moment, and Hazel measures.
    const there = until(short.state, GO, (state) => state.phase === "measure");
    expect(told(there.events)).toEqual([{ type: "measure", ditch: 0, width, gap: width }]);
    expect(there.state.still).toBeGreaterThanOrEqual(BRIDGING.settle);
    expect(where(there.state)).toBeGreaterThan(COURSE.ditches[0] - BRIDGING.edge);
    const measuring = run(there.state, BRIDGING.measure - 0.1, GO);
    expect(told(measuring.events)).toEqual([]);
    const offered = run(measuring.state, 0.2, GO);
    const { choices } = offered.state;
    expect(told(offered.events)).toEqual([{ type: "choose", ditch: 0, gap: width, choices }]);
    expect(offered.state.phase).toBe("choose");
    expect(choices).toHaveLength(BRIDGING.choices);
    expect(choices).toContain(width);
    expect(new Set(choices).size).toBe(choices.length);
  });

  it("measures only a digger standing on the road, not one stopped beside it level with the ditch", () => {
    // The same drive and stop with the road set to one side, clear of the digger's way past the end of its row of posts.
    const aside: BridgeCourse = { ...COURSE, road: { ...COURSE.road, x: 9 } };
    const stop = (course: BridgeCourse) => {
      const up = until(tickBridge(startBridge(1, 7, 0, course), STEP, IDLE, course).state, GO, (state) => along(course, state.kart.x, state.kart.z) >= 12.9, course);
      const braked = until(up.state, BRAKE, (state) => state.kart.speed === 0, course);
      const stood = run(braked.state, 2, IDLE, course);
      return { state: stood.state, said: told([...up.events, ...braked.events, ...stood.events]) };
    };
    const beside = stop(aside);
    const ahead = along(aside, beside.state.kart.x, beside.state.kart.z);
    expect(ahead).toBeGreaterThan(COURSE.ditches[0] - BRIDGING.edge);
    expect(ahead).toBeLessThan(COURSE.ditches[0]);
    expect(beside.state.still).toBeGreaterThanOrEqual(BRIDGING.settle);
    expect(beside.said).toEqual([]);
    expect(beside.state.phase).toBe("drive");
    // On the road, the same stop is measured.
    expect(stop(COURSE).said.map((event) => event.type)).toEqual(["measure"]);
  });

  it("makes the posts and the ground with them once for the course, not every tick", () => {
    let reads = 0;
    const counted: BridgeCourse = {
      ...COURSE,
      world: {
        ...FLAT,
        get obstacles() {
          reads++;
          return [];
        },
      },
    };
    let s = tickBridge(startBridge(1, 7, 0, counted), STEP, IDLE, counted).state;
    const posts = ditchRounds(s, counted);
    const first = reads;
    expect(first).toBeGreaterThan(0);
    for (let frame = 1; frame <= FPS; frame++) s = tickBridge(s, s.time + STEP, GO, counted).state;
    expect(reads).toBe(first);
    expect(ditchRounds(s, counted)).toBe(posts);
  });

  it("holds the digger still while the ditch is measured and the planks are chosen and laid", () => {
    const s = until(begun(), GO, (state) => state.phase === "measure").state;
    // It was pushing on the posts at a crawl: the brakes take that away within a few frames.
    const braked = run(s, 0.1, GO).state;
    expect(braked.kart.speed).toBe(0);
    expect(where(braked)).toBeCloseTo(where(s), 2);
    const held = run(braked, BRIDGING.measure + 5, GO);
    expect(held.state.phase).toBe("choose");
    expect(held.state.kart.speed).toBe(0);
    expect(held.state.kart.x).toBeCloseTo(braked.kart.x, 9);
    expect(held.state.kart.z).toBeCloseTo(braked.kart.z, 9);
    const laying = run(chooseBridge(held.state, gapOf(held.state)).state, BRIDGING.lay - 0.1, GO);
    expect(laying.state.phase).toBe("lay");
    expect(laying.state.kart.speed).toBe(0);
  });

  it("lays a plank just as long as the gap", () => {
    const s = toChoose(begun(1, 7)).state;
    const width = s.ditches[0].width;
    const laid = chooseBridge(s, width);
    expect(laid.events).toEqual([{ type: "laid", ditch: 0, length: width, gap: 0 }]);
    expect(laid.state.phase).toBe("lay");
    expect(laid.state.ditches[0].laid).toEqual([width]);
    const laying = run(laid.state, BRIDGING.lay - 0.1);
    expect(told(laying.events)).toEqual([]);
    const done = run(laying.state, 0.2);
    expect(told(done.events)).toEqual([]);
    expect(done.state.phase).toBe("drive");
    expect(ditchRounds(done.state, COURSE).some((round) => along(COURSE, round.x, round.z) < 20)).toBe(false);
  });

  it("keeps a plank that is too short or too long off the ditch, says which, and keeps the same ditch", () => {
    let both = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = toChoose(begun(1, seed)).state;
      const gap = gapOf(s);
      const wrong = s.choices.filter((length) => length !== gap);
      if (wrong.some((length) => length < gap) && wrong.some((length) => length > gap)) both++;
      let state = s;
      wrong.forEach((length, i) => {
        const tried = chooseBridge(state, length);
        expect(told(tried.events)[0]).toEqual({ type: "slip", chosen: length, gap, short: length < gap, slips: i + 1 });
        state = tried.state;
        expect(state.phase).toBe("choose");
        expect(state.at).toBe(0);
        expect(state.ditches[0].laid).toEqual([]);
        expect(state.choices).toEqual(s.choices);
      });
      expect(state.tried).toEqual(wrong);
      expect(chooseBridge(state, gap).events).toEqual([{ type: "laid", ditch: 0, length: gap, gap: 0 }]);
    }
    expect(both).toBeGreaterThan(0);
  });

  it("needs two planks for each ditch in the third round, and measures what is left after the first", () => {
    const s = toChoose(begun(3, 7)).state;
    const width = s.ditches[0].width;
    expect(s.choices.every((length) => length < width)).toBe(true);
    // Whichever plank goes first, what is left is measured, and a plank that fits it is offered.
    for (const first of s.choices) {
      const laid = chooseBridge(s, first);
      expect(laid.events).toEqual([{ type: "laid", ditch: 0, length: first, gap: width - first }]);
      const measured = run(laid.state, BRIDGING.lay + 0.05);
      expect(told(measured.events)).toEqual([{ type: "measure", ditch: 0, width, gap: width - first }]);
      const offered = run(measured.state, BRIDGING.measure + 0.05);
      expect(told(offered.events)).toEqual([{ type: "choose", ditch: 0, gap: width - first, choices: offered.state.choices }]);
      expect(offered.state.choices).toContain(width - first);
      const second = chooseBridge(offered.state, width - first);
      expect(second.events).toEqual([{ type: "laid", ditch: 0, length: width - first, gap: 0 }]);
      const open = run(second.state, BRIDGING.lay + 0.05);
      expect(open.state.phase).toBe("drive");
      expect(open.state.ditches[0].laid).toEqual([first, width - first]);
    }
  });

  it("lets the digger drive across a bridged ditch and on to the next", () => {
    const bridged = bridgeIt(toChoose(begun(1, 7)).state).state;
    const across = until(bridged, GO, (state, events) => events.some((event) => event.type === "across"));
    expect(told(across.events)).toEqual([
      { type: "across", ditch: 0, right: 1, need: 3 },
      { type: "ask", ditch: 1, first: false },
    ]);
    // Told of as soon as the digger's back is clear of the far edge.
    const clear = COURSE.ditches[0] + bridged.ditches[0].width + KART.radius;
    expect(where(across.state)).toBeGreaterThanOrEqual(clear);
    expect(where(across.state)).toBeLessThan(clear + 0.25);
    expect(across.state.at).toBe(1);
    const next = until(across.state, GO, (state) => state.phase === "measure");
    expect(told(next.events)).toEqual([{ type: "measure", ditch: 1, width: bridged.ditches[1].width, gap: bridged.ditches[1].width }]);
    expect(where(next.state)).toBeLessThan(COURSE.ditches[1]);
  });

  it("keeps the digger at its gear", () => {
    let s = begun();
    let fastest = 0;
    for (let frame = 1; frame <= 3 * FPS; frame++) {
      s = tickBridge(s, s.time + STEP, GO, COURSE).state;
      fastest = Math.max(fastest, s.kart.speed);
    }
    expect(fastest).toBeLessThanOrEqual(BRIDGING.gear * KART.top + 0.01);
    expect(fastest).toBeGreaterThan(0.9 * BRIDGING.gear * KART.top);
  });

  it("digs ditches two to four wide, then four to seven, then six to nine", () => {
    const ranges: Record<number, [number, number]> = { 1: [2, 4], 2: [4, 7], 3: [6, 9] };
    for (const round of [1, 2, 3]) {
      const seen = new Set<number>();
      for (let seed = 1; seed <= 40; seed++) {
        const widths = startBridge(round, seed, 0, COURSE).ditches.map((ditch) => ditch.width);
        for (const width of widths) {
          expect(Number.isInteger(width)).toBe(true);
          expect(width).toBeGreaterThanOrEqual(ranges[round][0]);
          expect(width).toBeLessThanOrEqual(ranges[round][1]);
          seen.add(width);
        }
        // No two ditches in a row are the same width.
        for (let i = 1; i < widths.length; i++) expect(widths[i]).not.toBe(widths[i - 1]);
      }
      expect(seen.size).toBe(ranges[round][1] - ranges[round][0] + 1);
    }
  });

  it("always offers the plank that fits", () => {
    const places = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      for (const round of [1, 2, 3]) {
        const played = playRound(round, seed);
        const offers = of(played.events, "choose");
        expect(offers).toHaveLength(round === 3 ? 6 : 3);
        offers.forEach((offer, i) => {
          expect(offer.choices).toHaveLength(BRIDGING.choices);
          expect(new Set(offer.choices).size).toBe(BRIDGING.choices);
          expect(offer.choices.every((length) => Number.isInteger(length) && length >= 1)).toBe(true);
          if (round === 3 && i % 2 === 0) {
            // The first of two planks: every one offered is shorter than the ditch, and leaves room for a second.
            expect(offer.choices.every((length) => length >= 2 && length <= offer.gap - 2)).toBe(true);
          } else {
            expect(offer.choices).toContain(offer.gap);
            places.add(offer.choices.indexOf(offer.gap));
          }
        });
        expect(played.state.phase).toBe("done");
      }
    }
    // The planks lie in a mixed order, so the one that fits is not always in the same place.
    expect([...places].sort()).toEqual([0, 1, 2]);
  });

  it("ignores a plank tapped while one is being laid", () => {
    const s = toChoose(begun(1, 7)).state;
    const gap = gapOf(s);
    // A plank that is not offered is not there to tap.
    const missing = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((length) => !s.choices.includes(length)) ?? 10;
    expect(chooseBridge(s, missing)).toEqual({ state: s, events: [] });
    const laying = chooseBridge(s, gap).state;
    for (const length of s.choices) expect(chooseBridge(laying, length)).toEqual({ state: laying, events: [] });
    const halfway = run(laying, BRIDGING.lay / 2).state;
    expect(chooseBridge(halfway, gap)).toEqual({ state: halfway, events: [] });
    // Nor while driving, or while the ditch is being measured.
    const driving = begun();
    expect(chooseBridge(driving, 3)).toEqual({ state: driving, events: [] });
    const measuring = until(begun(), GO, (state) => state.phase === "measure").state;
    expect(chooseBridge(measuring, measuring.ditches[0].width)).toEqual({ state: measuring, events: [] });
  });

  it("lights the plank that fits after two slips or a while", () => {
    const s = toChoose(begun(1, 7)).state;
    const gap = gapOf(s);
    const wrong = s.choices.filter((length) => length !== gap);
    const before = run(s, BRIDGING.glowTime - 0.2);
    expect(told(before.events)).toEqual([]);
    expect(s.choices.map((length) => plankLook(before.state, length))).toEqual(["plain", "plain", "plain"]);
    const after = run(before.state, 0.4);
    expect(told(after.events)).toEqual([{ type: "glow" }]);
    expect(s.choices.map((length) => plankLook(after.state, length))).toEqual(s.choices.map((length) => (length === gap ? "glow" : "plain")));
    // Two planks that do not fit light it at once, and are shown as tried.
    const once = chooseBridge(s, wrong[0]);
    expect(of(once.events, "glow")).toEqual([]);
    expect(plankLook(once.state, wrong[0])).toBe("tried");
    expect(plankLook(once.state, gap)).toBe("plain");
    const twice = chooseBridge(once.state, wrong[1]);
    expect(told(twice.events)).toEqual([
      { type: "slip", chosen: wrong[1], gap, short: wrong[1] < gap, slips: 2 },
      { type: "glow" },
    ]);
    expect(s.choices.map((length) => plankLook(twice.state, length))).toEqual(s.choices.map((length) => (length === gap ? "glow" : "tried")));
    // A plank tried again is told of again, and the light, already on, stays as it is.
    const again = chooseBridge(twice.state, wrong[0]);
    expect(told(again.events)).toEqual([{ type: "slip", chosen: wrong[0], gap, short: wrong[0] < gap, slips: 3 }]);
    expect(again.state.tried).toEqual(twice.state.tried);
    expect(again.state.lit).toBe(true);
    // The plank laid, the light goes out and the slips start again.
    const laid = chooseBridge(again.state, gap).state;
    expect(laid.lit).toBe(false);
    expect(laid.slips).toBe(0);
    expect(laid.tried).toEqual([]);
  });

  it("shows the way to the ditch after twenty-five seconds on the way to it, and once more on the way to each of the others", () => {
    const start = begun(1, 7);
    // To the first of all it shows from the start, and to the others only then.
    expect(bridgeGuide(start, COURSE)).not.toBeNull();
    expect(bridgeGuide({ ...start, said: false }, COURSE)).toBeNull();
    expect(bridgeGuide({ ...start, at: 1 }, COURSE)).toBeNull();
    // Off the road a little way, and standing about.
    const strayed = { ...start, kart: { ...start.kart, x: -9, z: 6, yaw: -1.5 } };
    const before = run(strayed, BRIDGING.wayTime - 0.2);
    expect(told(before.events)).toEqual([]);
    expect(before.state.lit).toBe(false);
    const after = run(before.state, 0.4);
    expect(told(after.events)).toEqual([{ type: "way", ditch: 0, over: false }]);
    // The stub is open ground, so the way is straight to the middle of the road, just short of the ditch.
    const guide = bridgeGuide(after.state, COURSE)!;
    const edge = COURSE.ditches[0] - guide.distance * Math.cos(guide.yaw) - after.state.kart.z;
    expect(after.state.kart.x + Math.sin(guide.yaw) * guide.distance).toBeCloseTo(0, 6);
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThanOrEqual(BRIDGING.edge);
    // Told once; the arrow stays for as long as it is wanted.
    const later = run(after.state, 60);
    expect(told(later.events)).toEqual([]);
    expect(bridgeGuide(later.state, COURSE)).toEqual(guide);

    // At the ditch it goes out: no plank is lit by it, and the next ditch starts afresh.
    const measured = until({ ...later.state, kart: start.kart }, GO, (state) => state.phase === "measure").state;
    expect(bridgeGuide(measured, COURSE)).toBeNull();
    const offered = until(measured, IDLE, (state) => state.phase === "choose").state;
    expect(offered.choices.map((length) => plankLook(offered, length))).toEqual(["plain", "plain", "plain"]);
    const over = until(bridgeIt(offered).state, GO, (_, events) => events.some((event) => event.type === "across")).state;
    expect(told(run(over, BRIDGING.wayTime - 0.2, BRAKE).events)).toEqual([]);
    expect(told(run(over, BRIDGING.wayTime + 2, BRAKE).events)).toEqual([{ type: "way", ditch: 1, over: false }]);
  });

  it("does not show the way to a digger that is on it: only the time it stands or goes back counts", () => {
    const start = startBridge(1, 3, 0, COURSE);
    const creeping = run(start, BRIDGING.wayTime + 6, IDLE);
    expect(told(creeping.events).map((event) => event.type)).toContain("way");
    // On and on along the road without ever being stopped, for as long as it is.
    let s = start;
    let shown = false;
    for (let i = 0; i < 40; i++) {
      const on = run({ ...s, kart: start.kart }, 1.5, GO);
      s = on.state;
      shown ||= on.events.some((event) => event.type === "way");
    }
    expect(shown).toBe(false);
  });

  it("has the way ready before it is wanted, a little of the work at a time, so that the digger never stops to think", () => {
    let looks = 0;
    const world: KartWorld = { ...FLAT, support: () => (looks++, 0) };
    const course: BridgeCourse = { ...COURSE, world, area: { minX: -90, minZ: -90, maxX: 90, maxZ: 90 } };
    let state = startBridge(1, 7, 0, course);
    // Dealing the round looks at the ground under the digger, and no more.
    expect(looks).toBeLessThan(20);
    let most = 0;
    for (let frame = 1; frame <= BRIDGING.wayTime * 30; frame++) {
      looks = 0;
      state = tickBridge(state, frame / 30, IDLE, course).state;
      most = Math.max(most, looks);
    }
    expect(most).toBeGreaterThan(20);
    expect(most).toBeLessThan(500);
    looks = 0;
    state = run(state, 0.2, IDLE, course).state;
    expect(bridgeGuide(state, course)).not.toBeNull();
    expect(looks).toBeLessThan(200);
  });

  it("shows the way over a ditch that is bridged to a digger that stays on the near side of it", () => {
    for (const ditch of [0, 1, 2]) {
      let state = begun(3, 5);
      for (let at = 0; at < ditch; at++) state = until(bridgeIt(toChoose(state).state).state, GO, (_, events) => events.some((event) => event.type === "across")).state;
      const bridged = bridgeIt(toChoose(state).state).state;
      // The drive over it is timed from when the bridge is ready, not from when its last plank was let go.
      const ready = until(bridged, IDLE, (now) => now.phase === "drive").state;
      expect(told(run(ready, BRIDGING.wayTime - 0.2).events), `${ditch}`).toEqual([]);
      const late = run(ready, BRIDGING.wayTime + 0.2);
      expect(told(late.events), `${ditch}`).toEqual([{ type: "way", ditch, over: true }]);
      const guide = bridgeGuide(late.state, COURSE)!;
      expect(Math.abs(guide.yaw), `${ditch}`).toBeLessThan(0.05);
      // On past the far side of the widest ditch, where the digger is counted across.
      const far = COURSE.ditches[ditch] + bridged.ditches[ditch].width + KART.radius;
      expect(where(late.state) + guide.distance, `${ditch}`).toBeGreaterThan(far);
      const across = until(late.state, GO, (_, events) => events.some((event) => event.type === "across"));
      expect(told(across.events)[0], `${ditch}`).toMatchObject({ type: "across", ditch });
      // Once over, the help is put away: the way to the next ditch is the child's to find first.
      expect(across.state.lit, `${ditch}`).toBe(false);
      expect(bridgeGuide(across.state, COURSE), `${ditch}`).toBeNull();
    }
  });

  it("makes up no more than a tenth of a second for a long pause", () => {
    const s = begun();
    const later = tickBridge(s, s.time + 100, IDLE, COURSE);
    expect(later.state.played - s.played).toBeCloseTo(0.1, 9);
    expect(told(later.events)).toEqual([]);
    expect(later.state.time).toBe(s.time + 100);
  });

  it("finishes once the digger is across the third ditch", () => {
    const played = playRound(1, 7);
    const said = told(played.events);
    expect(of(said, "across")).toEqual([0, 1, 2].map((ditch) => ({ type: "across", ditch, right: ditch + 1, need: 3 })));
    const finish = said.findIndex((event) => event.type === "finish");
    expect(said.slice(finish - 1, finish + 2)).toEqual([{ type: "across", ditch: 2, right: 3, need: 3 }, { type: "finish" }, { type: "done", passed: true }]);
    expect(played.state.phase).toBe("done");
    expect(bridgeResult(played.state)).toEqual({ right: 3, need: 3, passed: true });
    expect(of(said, "ask").map((event) => event.ditch)).toEqual([0, 1, 2]);
    // The digger is brought to a stop for the cheer, which takes its time before the game is done.
    const crossed = playRound(1, 7, false).state;
    expect(crossed.phase).toBe("finish");
    const cheering = run(crossed, BRIDGING.cheer - 0.1, GO);
    expect(told(cheering.events)).toEqual([]);
    expect(cheering.state.kart.speed).toBe(0);
    expect(told(run(cheering.state, 0.2, GO).events)).toEqual([{ type: "done", passed: true }]);
    // Once it is done, nothing more happens.
    expect(told(run(played.state, 3, GO).events)).toEqual([]);
  });

  it("deals the same ditches and planks from the same seed", () => {
    expect(startBridge(2, 11, 0, COURSE)).toEqual(startBridge(2, 11, 0, COURSE));
    expect(told(playRound(2, 11).events)).toEqual(told(playRound(2, 11).events));
    const widths = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => startBridge(2, seed, 0, COURSE).ditches.map((ditch) => ditch.width).join(",")));
    expect(widths.size).toBeGreaterThan(1);
  });
});

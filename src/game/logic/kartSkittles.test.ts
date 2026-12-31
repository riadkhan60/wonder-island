import { describe, expect, it } from "vitest";
import { HAY_WALL } from "@/game/world/canyon/layout";
import { SKITTLE_LANE } from "@/game/world/canyon/sites";
import { CANYON_ROADS, CANYON_SKITTLES } from "./canyonDriving";
import { IDLE, KART, parkedKart, stepKart, wrapYaw, type KartInput, type KartWorld } from "./kart";
import {
  SKITTLES,
  choiceLook,
  chooseSkittles,
  skittleLook,
  skittlesGlow,
  skittlesResult,
  startSkittles,
  tickSkittles,
  type Skittle,
  type SkittleCourse,
  type SkittlesEvent,
  type SkittlesState,
} from "./kartSkittles";

const FPS = 60;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
const BRAKE: KartInput = { steer: 0, throttle: 0, brake: 1 };
/** The way down the lane, and the way back up it. */
const EAST = Math.PI / 2;
const WEST = -Math.PI / 2;

const LANE = CANYON_SKITTLES;
const { start, gap: GAP } = LANE;
/** The middle line of the lane, where the front skittle of a set stands along it, and where its last row does. */
const MIDDLE = start.z;
const HEAD = start.x + LANE.run;
const LAST_ROW = HEAD + (SKITTLES.rows - 1) * GAP;
/** How near the middle of a kart comes to the middle of a skittle before it falls. */
const REACH = KART.radius + SKITTLES.touch;
/** The skittles in a set, and the row each stands in. */
const SET = 10;
const ROW_OF = [0, 1, 1, 2, 2, 2, 3, 3, 3, 3];

/** The lane with nothing in the world but its wall of hay: a game is played just the same on it, and many games much faster. */
const BARE: SkittleCourse = { ...LANE, world: { ...CANYON_ROADS, obstacles: HAY_WALL.map((bale) => ({ x: bale.x, z: bale.z, reach: bale.radius })) } };
/** And with nothing in it at all, for a kart that is to drive round and round. */
const OPEN: SkittleCourse = { ...LANE, world: { ...CANYON_ROADS, obstacles: [] } };

/** Whoever is playing: what they do with the wheel and the pedals, and the answer they give when asked (none, while they think). */
interface Child {
  drive: (state: SkittlesState) => KartInput;
  answer: (state: SkittlesState) => number | null;
}

const knows = (state: SkittlesState) => state.sum!.answer;
const thinks = () => null;
/** Holds the go pedal down, never steers, and says nothing. */
const flatOut: Child = { drive: () => GO, answer: thinks };
/** The same, and knows the number bonds. */
const quick: Child = { drive: () => GO, answer: knows };
/** Does nothing at all. */
const idle: Child = { drive: () => IDLE, answer: thinks };

/**
 * A child who can drive and knows the bonds: aims at the first skittle still
 * standing, holds the wheel straight once it is close, and lets go of the
 * pedal past the last row.
 */
const bowler: Child = {
  drive: (state) => {
    const { kart } = state;
    if (kart.x > LAST_ROW + 0.5) return IDLE;
    const target = state.pins.find((pin) => pin.fell === 0);
    if (!target || target.x - kart.x < 3) return GO;
    const off = wrapYaw(Math.atan2(target.x - kart.x, target.z - kart.z) - kart.yaw);
    return { steer: Math.max(-1, Math.min(1, -2.5 * off)), throttle: 1, brake: 0 };
  },
  answer: knows,
};

interface Played {
  state: SkittlesState;
  events: SkittlesEvent[];
  seconds: number;
}

/** Plays a game on, a frame at a time, for so long or until something happens. */
function play(
  from: SkittlesState,
  child: Child,
  limit: number,
  until: (state: SkittlesState, events: SkittlesEvent[]) => boolean = () => false,
  fps = FPS,
  course: SkittleCourse = LANE,
): Played {
  let state = from;
  const events: SkittlesEvent[] = [];
  let frames = 0;
  const most = Math.round(limit * fps);
  while (frames < most) {
    const now: SkittlesEvent[] = [];
    const answer = state.phase === "ask" ? child.answer(state) : null;
    if (answer !== null) {
      const chosen = chooseSkittles(state, answer);
      state = chosen.state;
      now.push(...chosen.events);
    }
    const tick = tickSkittles(state, state.time + 1 / fps, child.drive(state), course);
    state = tick.state;
    now.push(...tick.events);
    events.push(...now);
    frames++;
    if (until(state, now)) break;
  }
  return { state, events, seconds: frames / fps };
}

const saw =
  (...types: SkittlesEvent["type"][]) =>
  (_: SkittlesState, events: SkittlesEvent[]) =>
    events.some((event) => types.includes(event.type));
const of = <T extends SkittlesEvent["type"]>(events: SkittlesEvent[], type: T) => events.filter((event): event is Extract<SkittlesEvent, { type: T }> => event.type === type);
/** Everything that happened but the sounds of the kart. */
const told = (events: SkittlesEvent[]) => events.filter((event) => event.type !== "kart");
const finished = (state: SkittlesState) => state.phase === "done";

/** A game that has just begun: the first set is stood up, and nothing has been touched. */
const begun = (round = 1, seed = 7, course: SkittleCourse = LANE): SkittlesState => tickSkittles(startSkittles(round, seed, 0, course), 1 / FPS, IDLE, course).state;

const standing = (state: SkittlesState) => state.pins.filter((pin) => pin.fell === 0).length;
/** How far to the right of the middle of the lane a set stands: its front skittle is on its middle line. */
const sideOf = (pins: readonly Skittle[]) => pins[0].z - MIDDLE;
/** The side of the lane away from the skittles: 1 on the right as the kart comes, -1 on the left. */
const awayFrom = (pins: readonly Skittle[]) => (sideOf(pins) > 0 ? -1 : 1);

/** The same game with the kart somewhere else: standing there, or rolling the way it points. */
function put(state: SkittlesState, spot: { x: number; z: number }, speed = 0, yaw = EAST): SkittlesState {
  return { ...state, kart: { ...parkedKart({ ...spot, yaw }, CANYON_ROADS), speed }, still: 0 };
}

/** A kart rolling down the lane from a little way before a skittle, on a line that passes so far to the right of it. */
function passing(state: SkittlesState, pin: number, aside: number, speed = 10): SkittlesState {
  const { x, z } = state.pins[pin];
  return put(state, { x: x - 4, z: z + aside }, speed);
}

/** A skittle at one end of the last row, and which way out from the set that end is (1 to the right): the end nearer the middle of the lane, where there is room to pass. */
function endPin(state: SkittlesState): { pin: number; out: number } {
  return sideOf(state.pins) > 0 ? { pin: 6, out: -1 } : { pin: 9, out: 1 };
}

/** A game whose first go has been counted and is being asked about: the kart went flat out down the middle. */
const asked = (round = 1, seed = 7, course: SkittleCourse = LANE): Played => play(begun(round, seed, course), flatOut, 20, saw("ask"), FPS, course);

/** A go thrown away: the kart taken flat out down the far side of the lane from the skittles and into the hay, and the game played on until the kart is back at the start. */
function missed(state: SkittlesState): Played {
  return play(put(state, { x: start.x, z: MIDDLE + awayFrom(state.pins) * 5 }), flatOut, 12, saw("back"));
}

/** Whole games of a child who never steers and knows the bonds, on the bare lane: each is played once, however many tests look at it. */
const QUICK_GAMES = new Map<string, Played>();
function quickGame(round: number, seed: number): Played {
  const key = `${round}/${seed}`;
  const known = QUICK_GAMES.get(key);
  if (known) return known;
  const game = play(startSkittles(round, seed, 0, BARE), quick, 120, finished, FPS, BARE);
  QUICK_GAMES.set(key, game);
  return game;
}

/** The skittles of each frame of a game as they are first stood up, for a child who never steers. */
const frames = (round: number, seed: number): (readonly Skittle[])[] => of(quickGame(round, seed).events, "set").map((set) => set.pins);

/** Whether ten skittles stand in a triangle behind their front one: row by row, and from left to right as the kart comes at them. */
function expectTriangle(pins: readonly Skittle[]): void {
  expect(pins).toHaveLength(SET);
  let pin = 0;
  for (let row = 0; row < SKITTLES.rows; row++) {
    for (let place = 0; place <= row; place++, pin++) {
      expect(pins[pin].x).toBeCloseTo(pins[0].x + row * GAP, 6);
      expect(pins[pin].z).toBeCloseTo(pins[0].z + (place - row / 2) * GAP, 6);
      expect(pins[pin].fell).toBe(0);
    }
  }
  expect(pin).toBe(SET);
}

describe("the skittle lane of Turbo Canyon, as Kart Skittles is played on it", () => {
  it("starts the kart in the middle of the west end of the lane, facing down it, a long run from the skittles", () => {
    expect(start).toEqual({ x: SKITTLE_LANE.west, z: SKITTLE_LANE.z, yaw: EAST });
    expect(HEAD).toBe(SKITTLE_LANE.head);
    expect(GAP).toBe(SKITTLE_LANE.gap);
    expect(LANE.halfWidth).toBe(SKITTLE_LANE.halfWidth);
    // Run enough to be flat out before the first skittle of either set is touched.
    expect(LANE.run - SKITTLES.between - REACH).toBeGreaterThan((KART.top * KART.top) / (2 * KART.accel) + 1);
  });

  it("is level and paved from behind the start to the hay, the whole width of the lane, with nothing standing on it", () => {
    const west = start.x - 2;
    const east = SKITTLE_LANE.east - 0.2;
    const level = CANYON_ROADS.support(start.x, start.z);
    for (let x = west; x <= east; x += 0.9) {
      for (let across = -LANE.halfWidth + 0.1; across <= LANE.halfWidth - 0.1; across += 0.59) {
        expect(CANYON_ROADS.surface(x, MIDDLE + across), `${x}, ${across}`).toBe("road");
        expect(CANYON_ROADS.support(x, MIDDLE + across)).toBeCloseTo(level, 6);
        expect(CANYON_ROADS.ground(x, MIDDLE + across)).toBeCloseTo(level, 6);
      }
    }
    for (const thing of CANYON_ROADS.obstacles) {
      const offX = Math.max(west - thing.x, 0, thing.x - east);
      const offZ = Math.max(Math.abs(thing.z - MIDDLE) - LANE.halfWidth, 0);
      expect(Math.hypot(offX, offZ), `something at ${thing.x}, ${thing.z}`).toBeGreaterThan(thing.reach);
    }
  });

  it("holds a kart that comes flat out down the lane softly in the hay, well past the last row of skittles", () => {
    for (const across of [-5, -3, -1, 0, 0.5, 2.5, 4, 5]) {
      let kart = parkedKart({ x: start.x, z: MIDDLE + across, yaw: EAST }, CANYON_ROADS);
      for (let i = 0; i < 6 * FPS; i++) kart = stepKart(kart, GO, 1 / FPS, CANYON_ROADS).kart;
      expect(kart.x, `${across}`).toBeGreaterThan(LAST_ROW + REACH + 0.5);
      expect(kart.x).toBeLessThan(SKITTLE_LANE.east);
      // It settles into the dip between two bales, never more than half a bale along the wall.
      expect(Math.abs(kart.z - MIDDLE - across)).toBeLessThanOrEqual(HAY_WALL[0].radius);
    }
  });

  it("has room across it for a set stood as far to one side as a set is ever stood, where the hay still holds a kart that goes for its end skittle", () => {
    const furthest = SKITTLES.aside + ((SKITTLES.rows - 1) / 2) * GAP;
    expect(furthest).toBeLessThanOrEqual(5);
    expect(furthest + SKITTLES.touch).toBeLessThan(LANE.halfWidth - 1);
  });
});

describe("a game of Kart Skittles as it starts", () => {
  it("stands the first set of skittles up, and waits for the kart at the start of the lane for as long as it likes", () => {
    const fresh = startSkittles(1, 7, 0, LANE);
    const first = tickSkittles(fresh, 1 / FPS, IDLE, LANE);
    expect(first.events).toEqual([{ type: "set", frame: 1, pins: fresh.pins, eased: false }]);
    expect(first.state).toMatchObject({ phase: "go", round: 1, frame: 1, go: 1, right: 0, misses: 0, sum: null, hit: null });
    expect(first.state.kart).toMatchObject({ x: start.x, z: start.z, yaw: EAST, speed: 0 });
    expectTriangle(first.state.pins);
    const waited = play(first.state, idle, 600, undefined, FPS, BARE);
    // Nothing comes of it but the light on Go.
    expect(waited.events).toEqual([{ type: "glow" }]);
    expect(waited.state.kart).toMatchObject({ x: start.x, z: start.z, yaw: EAST, speed: 0 });
    expect(waited.state.phase).toBe("go");
    expect(skittlesResult(waited.state)).toEqual({ right: 0, need: SKITTLES.need, passed: false });
  });

  it("stands ten skittles in a triangle that points up the lane at the kart: one in front, then two, three and four, a gap apart", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { pins } = begun(1, seed);
      expectTriangle(pins);
      expect(pins[0].x).toBeCloseTo(HEAD, 6);
    }
    expect(SKITTLES.rows).toBe(4);
  });

  it("stands each frame's set somewhere else across the lane: one near the middle, one a little to a side and one further, in any order and to either side", () => {
    const third = SKITTLES.aside / 3;
    const orders = new Set<string>();
    let right = 0;
    let all = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const sets = frames(1, seed);
      expect(sets).toHaveLength(SKITTLES.need);
      const bands = sets.map((pins) => Math.min(2, Math.floor(Math.abs(sideOf(pins)) / third)));
      expect([...bands].sort(), `seed ${seed}`).toEqual([0, 1, 2]);
      orders.add(bands.join(""));
      for (const pins of sets) {
        expectTriangle(pins);
        expect(Math.abs(sideOf(pins))).toBeLessThanOrEqual(SKITTLES.aside);
        if (sideOf(pins) > 0) right++;
        all++;
      }
    }
    expect(orders.size).toBeGreaterThanOrEqual(5);
    expect(right / all).toBeGreaterThan(0.35);
    expect(right / all).toBeLessThan(0.65);
  });

  it("stands twenty in round three: a second set in front of the first, each to a side of its own", () => {
    let apart = 0;
    let all = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const sets = frames(3, seed);
      expect(sets).toHaveLength(SKITTLES.need);
      for (const pins of sets) {
        expect(pins).toHaveLength(2 * SET);
        // The nearer set comes first.
        expectTriangle(pins.slice(0, SET));
        expectTriangle(pins.slice(SET));
        expect(pins[0].x).toBeCloseTo(HEAD - SKITTLES.between, 6);
        expect(pins[SET].x).toBeCloseTo(HEAD, 6);
        for (const head of [pins[0], pins[SET]]) expect(Math.abs(head.z - MIDDLE)).toBeLessThanOrEqual(SKITTLES.aside);
        if (Math.abs(pins[0].z - pins[SET].z) > 0.5) apart++;
        all++;
      }
      // Each of the two is near the middle in one frame, a little aside in another and further in the third.
      const third = SKITTLES.aside / 3;
      for (const first of [0, SET]) expect(sets.map((pins) => Math.min(2, Math.floor(Math.abs(pins[first].z - MIDDLE) / third))).sort()).toEqual([0, 1, 2]);
    }
    expect(apart / all).toBeGreaterThan(0.6);
    // The two sets are clear of each other, with room for a kart to straighten up between them.
    expect(SKITTLES.between).toBeGreaterThan(SKITTLES.rows * GAP);
  });

  it("plays a round there is none of like the nearest there is", () => {
    expect(startSkittles(0, 7, 0, LANE)).toEqual(startSkittles(1, 7, 0, LANE));
    expect(startSkittles(-3, 7, 0, LANE)).toEqual(startSkittles(1, 7, 0, LANE));
    expect(startSkittles(9, 7, 0, LANE)).toEqual(startSkittles(3, 7, 0, LANE));
    expect(startSkittles(3, 7, 0, LANE).round).toBe(3);
    expect(startSkittles(2, 7, 0, LANE).round).toBe(2);
  });

  it("is the same game for the same seed, and stands the skittles elsewhere for most others", () => {
    expect(startSkittles(1, 7, 0, LANE)).toEqual(startSkittles(1, 7, 0, LANE));
    const places = new Set(Array.from({ length: 40 }, (_, seed) => startSkittles(1, seed, 0, LANE).pins[0].z.toFixed(2)));
    expect(places.size).toBeGreaterThan(30);
  });
});

describe("driving at the skittles", () => {
  it("leaves the kart to the child, with the whole of its pace: the wheel, the go pedal, the brake and backing up all work as they do anywhere", () => {
    let state = begun();
    let kart = state.kart;
    const events: SkittlesEvent[] = [];
    for (let i = 0; i < 4 * FPS; i++) {
      const t = i / FPS;
      const input: KartInput = t < 1 ? { steer: 0.6, throttle: 1, brake: 0 } : t < 2.5 ? { steer: -1, throttle: 0, brake: 1 } : { steer: 0.2, throttle: 0.5, brake: 0 };
      kart = stepKart(kart, input, 1 / FPS, CANYON_ROADS).kart;
      const tick = tickSkittles(state, state.time + 1 / FPS, input, LANE);
      state = tick.state;
      events.push(...tick.events);
      expect(state.kart.x).toBeCloseTo(kart.x, 6);
      expect(state.kart.z).toBeCloseTo(kart.z, 6);
      expect(state.kart.yaw).toBeCloseTo(kart.yaw, 6);
      expect(state.kart.speed).toBeCloseTo(kart.speed, 6);
    }
    expect(told(events)).toEqual([]);
    expect(Math.hypot(state.kart.x - start.x, state.kart.z - start.z)).toBeGreaterThan(2);
  });

  it("is flat out well before the skittles", () => {
    const run = play(begun(), flatOut, 2.1);
    expect(run.state.kart.speed).toBeCloseTo(KART.top, 6);
    expect(run.state.kart.x).toBeLessThan(HEAD - REACH);
    expect(run.events).toEqual([]);
  });

  it("passes on what happens to the kart, for the sound of it: the bump into the hay", () => {
    const run = play(begun(), flatOut, 10, saw("count"));
    const bumps = of(run.events, "kart").filter((told) => told.event.type === "bump");
    expect(bumps).toHaveLength(1);
    expect(bumps[0].event.x).toBeGreaterThan(LAST_ROW);
  });
});

describe("knocking skittles over", () => {
  it("knocks over a skittle that the kart's bumper comes within a touch of, and leaves one standing that it passes just clear of", () => {
    const state = begun();
    const { pin, out } = endPin(state);
    const near = play(passing(state, pin, out * (REACH - 0.05)), flatOut, 0.7);
    expect(of(near.events, "fall").map((fall) => fall.pin)).toEqual([pin]);
    expect(near.state.pins[pin].fell).toBe(1);
    expect(standing(near.state)).toBe(SET - 1);
    const clear = play(passing(state, pin, out * (REACH + 0.05)), flatOut, 0.7);
    expect(of(clear.events, "fall")).toEqual([]);
    expect(standing(clear.state)).toBe(SET);
    // A skittle is big and soft: about as far across as Milo is.
    expect(SKITTLES.touch).toBeGreaterThanOrEqual(0.25);
    expect(SKITTLES.touch).toBeLessThanOrEqual(0.45);
  });

  it("tips a skittle over away from the kart, from where the two first touch, however seldom the picture is drawn", () => {
    const state = begun();
    for (const fps of [60, 10]) {
      // Straight at the front skittle, it falls straight down the lane.
      const front = play(passing(state, 0, 0), flatOut, 0.5, undefined, fps);
      const [first] = of(front.events, "fall");
      expect(first.pin).toBe(0);
      expect(first.yaw).toBeCloseTo(EAST, 6);
      expect(front.state.pins[0].yaw).toBe(first.yaw);
      // Caught by the side of the kart as it passes, it falls sideways and a little forwards.
      const { pin, out } = endPin(state);
      const by = REACH - 0.05;
      const glanced = play(passing(state, pin, out * by), flatOut, 0.7, undefined, fps);
      const [fall] = of(glanced.events, "fall");
      expect(fall.yaw).toBeCloseTo(Math.atan2(Math.sqrt(REACH * REACH - by * by), -out * by), 6);
      expect(glanced.state.pins[pin].yaw).toBe(fall.yaw);
    }
  });

  it("knocks them over in the order the kart meets them, even where a row or two go down between one picture and the next", () => {
    for (const fps of [60, 10]) {
      const state = begun();
      const head = state.pins[0];
      const down = play(put(state, { x: head.x - 3, z: head.z }, KART.top), flatOut, 0.6, undefined, fps);
      expect(of(down.events, "fall").map((fall) => ROW_OF[fall.pin])).toEqual([0, 1, 1, 2, 3, 3]);
      // And coming back up the lane at them, the back row first.
      const up = play(put(state, { x: LAST_ROW + 2, z: head.z }, KART.top, WEST), flatOut, 0.6, undefined, fps);
      expect(of(up.events, "fall").map((fall) => ROW_OF[fall.pin])).toEqual([3, 3, 2, 1, 1, 0]);
    }
  });

  it("knocks over the same skittles on a slow phone as on a fast one", () => {
    for (const round of [1, 3]) {
      for (let seed = 1; seed <= 12; seed++) {
        const downAt = (fps: number) => {
          const run = play(begun(round, seed, BARE), flatOut, 10, saw("count"), fps, BARE);
          return { pins: of(run.events, "fall").map((fall) => fall.pin), count: of(run.events, "count") };
        };
        const fast = downAt(60);
        expect(fast.count).toHaveLength(1);
        for (const fps of [30, 20, 10]) expect(downAt(fps), `round ${round}, seed ${seed}, ${fps} a second`).toEqual(fast);
      }
    }
  });

  it("knocks over what stands in the path of a kart that is never steered: always something, never everything, and not the same number every time", () => {
    for (const round of [1, 3]) {
      const counts = new Set<number>();
      for (let seed = 1; seed <= 60; seed++) {
        const state = begun(round, seed, BARE);
        const inPath = state.pins.filter((pin) => Math.abs(pin.z - MIDDLE) < REACH).length;
        const run = play(state, flatOut, 10, saw("count"), FPS, BARE);
        expect(of(run.events, "count")).toEqual([{ type: "count", fell: inPath, left: state.pins.length - inPath }]);
        expect(of(run.events, "miss")).toEqual([]);
        expect(inPath).toBeGreaterThanOrEqual(round === 3 ? 2 : 1);
        expect(inPath).toBeLessThanOrEqual(round === 3 ? 14 : 7);
        counts.add(inPath);
      }
      expect(counts.size, `round ${round}`).toBeGreaterThanOrEqual(4);
    }
  });

  it("does not slow the kart: the skittles are soft, and tip over at a touch", () => {
    const state = begun();
    const head = state.pins[0];
    const through = play(put(state, { x: head.x - 3, z: head.z }, KART.top), flatOut, 22 / FPS);
    expect(of(through.events, "fall")).toHaveLength(6);
    expect(of(through.events, "kart")).toEqual([]);
    expect(through.state.kart.speed).toBeCloseTo(KART.top, 6);
    expect(through.state.kart.x).toBeCloseTo(head.x - 3 + (KART.top * 22) / FPS, 3);
    expect(through.state.kart.z).toBeCloseTo(head.z, 6);
  });

  it("leaves a fallen skittle fallen: a second go down the same line knocks nothing over again", () => {
    const frame = play(begun(), quick, 30, saw("spare"));
    const falls = of(frame.events, "fall").map((fall) => fall.pin);
    expect(new Set(falls).size).toBe(falls.length);
    const [count] = of(frame.events, "count");
    expect(falls).toHaveLength(count.fell);
    expect(of(frame.events, "spare")).toEqual([{ type: "spare", fell: 0, left: count.left }]);
  });

  it("knocks a skittle over whichever way the kart comes at it: backing into the back row, tail first", () => {
    const state = begun();
    const backing = play(put(state, { x: LAST_ROW + 2, z: state.pins[0].z }), { drive: () => BRAKE, answer: thinks }, 1.6);
    const falls = of(backing.events, "fall");
    expect(falls.map((fall) => ROW_OF[fall.pin])).toEqual([3, 3, 2, 1, 1, 0]);
    expect(falls.slice(0, 2).map((fall) => fall.pin).sort()).toEqual([7, 8]);
    // Each falls away from the kart: up the lane.
    for (const fall of falls) expect(Math.sin(fall.yaw)).toBeLessThan(-0.5);
    expect(backing.state.kart.speed).toBeLessThan(0);
  });
});

describe("the end of a go", () => {
  it("comes once the kart has pulled up with some knocked over: held by the hay, with the go pedal still down", () => {
    const toFall = play(begun(), flatOut, 10, saw("fall"));
    const toCount = play(toFall.state, flatOut, 10, saw("count"));
    expect(toCount.seconds).toBeGreaterThan(SKITTLES.settle);
    expect(toCount.seconds).toBeLessThan(2);
    expect(toCount.state.phase).toBe("ask");
    expect(toCount.state.kart.speed).toBe(0);
    expect(toCount.state.kart.x).toBeGreaterThan(LAST_ROW + REACH);
  });

  it("comes once the kart has pulled up with some knocked over: stopped by the child among the skittles", () => {
    const state = begun();
    const head = state.pins[0];
    // Slowly at the front skittle, and on the brake as soon as it falls.
    const careful: Child = {
      drive: (now) => (standing(now) === SET ? { steer: 0, throttle: 0.3, brake: 0 } : now.kart.speed > 0 ? BRAKE : IDLE),
      answer: thinks,
    };
    const toFall = play(put(state, { x: head.x - 6, z: head.z }), careful, 10, saw("fall"));
    const toCount = play(toFall.state, careful, 10, saw("count"));
    expect(of(toCount.events, "count")).toEqual([{ type: "count", fell: 1, left: SET - 1 }]);
    expect(toCount.seconds).toBeGreaterThan(SKITTLES.settle);
    expect(toCount.seconds).toBeLessThan(SKITTLES.settle + 0.5);
    expect(toCount.state.kart.speed).toBe(0);
    expect(toCount.state.kart.x).toBeLessThan(head.x);
    // Pulled up is slower than a walk, for longer than a kart is slow when it only stops to back away.
    expect(SKITTLES.slow).toBe(1);
    expect(SKITTLES.settle).toBeGreaterThan(0.5);
    expect(SKITTLES.settle).toBeLessThan(1);
  });

  it("comes a while after the first skittle falls, however the kart is driven on: the kart is brought to a stop, and the count is made when it stands", () => {
    // Round and round with the go pedal down, on a lane with no hay to run into.
    const circles: Child = { drive: (now) => (standing(now) === SET ? GO : { steer: 1, throttle: 1, brake: 0 }), answer: thinks };
    const toFall = play(begun(1, 7, OPEN), circles, 10, saw("fall"), FPS, OPEN);
    // The kart is taken from the child that long after the first fall, though more went down after it.
    const toRoll = play(toFall.state, circles, 10, (state) => state.phase === "roll", FPS, OPEN);
    expect(of(toRoll.events, "fall").length).toBeGreaterThan(2);
    expect(toRoll.seconds).toBeGreaterThan(SKITTLES.window - 0.05);
    expect(toRoll.seconds).toBeLessThan(SKITTLES.window + 0.05);
    expect(of(toRoll.events, "count")).toEqual([]);
    expect(Math.abs(toRoll.state.kart.speed)).toBeGreaterThan(5);
    const toCount = play(toRoll.state, circles, 5, saw("count"), FPS, OPEN);
    expect(toCount.seconds).toBeGreaterThan(0.2);
    expect(toCount.seconds).toBeLessThan(KART.top / KART.brake + 0.1);
    expect(toCount.state.phase).toBe("ask");
    expect(toCount.state.kart.speed).toBe(0);
    // Long enough for a careful driver to come round for another try, and no longer.
    expect(SKITTLES.window).toBeGreaterThanOrEqual(3);
    expect(SKITTLES.window).toBeLessThanOrEqual(6);
  });

  it("counts what the kart knocks over while it is being brought to a stop", () => {
    const state = begun();
    const head = state.pins[0];
    // One skittle at the end of the back row fell a while ago; the kart has been round again, and is coming at the rest as its time runs out.
    const far = endPin(state).pin === 6 ? 9 : 6;
    const late: SkittlesState = {
      ...put(state, { x: head.x - REACH - 0.6, z: head.z }, 12),
      pins: state.pins.map((pin, i) => (i === far ? { ...pin, fell: 1 as const } : pin)),
      hit: state.played - SKITTLES.window + 0.03,
    };
    const toFall = play(late, flatOut, 2, saw("fall"));
    expect(toFall.state.phase).toBe("roll");
    const toCount = play(toFall.state, flatOut, 3, saw("count"));
    const falls = [...of(toFall.events, "fall"), ...of(toCount.events, "fall")].map((fall) => fall.pin);
    expect([...falls].sort()).toEqual([0, 1, 2, 4]);
    expect(of(toCount.events, "count")).toEqual([{ type: "count", fell: 5, left: 5 }]);
    expect(toCount.state.kart.speed).toBe(0);
    // It was braked all the way: the go pedal, still down, did nothing.
    expect(toCount.state.kart.x).toBeLessThan(head.x + 2.5);
  });

  it("waits for a kart that has pulled up on the run-up with nothing knocked over: half-way down, level with the skittles at the edge of the lane, a little behind the start", () => {
    const state = begun(1, 7, BARE);
    const edge = LANE.halfWidth - 0.2;
    const spots = [
      { x: start.x + 12, z: MIDDLE },
      { x: LAST_ROW - 0.2, z: MIDDLE + awayFrom(state.pins) * edge },
      { x: start.x + 5, z: MIDDLE + edge },
      { x: start.x + 5, z: MIDDLE - edge },
      { x: start.x - edge, z: MIDDLE },
    ];
    for (const spot of spots) {
      const waited = play(put(state, spot), idle, 20, undefined, FPS, BARE);
      expect(waited.events, `${spot.x}, ${spot.z}`).toEqual([]);
      expect(waited.state.phase).toBe("go");
    }
  });

  it("lights Go up for a child whose kart has stood for a long while, once, till it drives on, and as long again after it", () => {
    const early = play(begun(), idle, SKITTLES.glowTime - 1);
    expect(told(early.events)).toEqual([]);
    expect(skittlesGlow(early.state)).toBeNull();
    const late = play(early.state, idle, 2);
    expect(told(late.events)).toEqual([{ type: "glow" }]);
    expect(skittlesGlow(late.state)).toBe("go");
    const later = play(late.state, idle, 60);
    expect(told(later.events)).toEqual([]);
    expect(skittlesGlow(later.state)).toBe("go");
    // On its way again the light goes out, and the while begins anew.
    const on = play(later.state, flatOut, 1);
    expect(skittlesGlow(on.state)).toBeNull();
    // The kart that is back at the start for its second go has only just begun to stand there.
    const second = play(later.state, quick, 40, saw("back"));
    expect(second.state.go).toBe(2);
    expect(skittlesGlow(second.state)).toBeNull();
    expect(told(play(second.state, idle, SKITTLES.glowTime - 1).events)).toEqual([]);
    expect(told(play(second.state, idle, SKITTLES.glowTime + 1).events)).toEqual([{ type: "glow" }]);
    // Nor is it lit while a question is asked.
    expect(skittlesGlow(play(asked().state, idle, SKITTLES.glowTime + 2).state)).toBeNull();
  });

  it("calls a go that knocked nothing over a miss once the kart has pulled up past the last row, and after a moment sets the kart back at the start for the same go", () => {
    const state = begun();
    // Flat out down the far side of the lane from the skittles, and into the hay.
    const wide = put(state, { x: start.x, z: MIDDLE + awayFrom(state.pins) * 5 });
    const toMiss = play(wide, flatOut, 12, saw("miss"));
    expect(told(toMiss.events)).toEqual([{ type: "miss", misses: 1 }]);
    expect(toMiss.state.phase).toBe("pause");
    expect(toMiss.state.kart.speed).toBe(0);
    expect(toMiss.state.kart.x).toBeGreaterThan(LAST_ROW);
    const toBack = play(toMiss.state, flatOut, 5, saw("back"));
    expect(toBack.events).toEqual([{ type: "back", go: 1 }]);
    expect(toBack.seconds).toBeCloseTo(SKITTLES.rest, 1);
    expect(toBack.state).toMatchObject({ phase: "go", frame: 1, go: 1, misses: 1, hit: null, right: 0 });
    expect(toBack.state.kart).toMatchObject({ x: start.x, z: start.z, yaw: EAST, speed: 0 });
    expect(toBack.state.pins).toEqual(state.pins);
    // And the go is the child's again.
    const again = play(toBack.state, flatOut, 1);
    expect(again.state.kart.x).toBeGreaterThan(start.x + 3);
  });

  it("calls it a miss too when the kart has pulled up off the side of the lane, far behind the start, or just past the last row", () => {
    const state = begun(1, 7, BARE);
    const edge = LANE.halfWidth + 0.2;
    const spots = [
      { x: start.x + 5, z: MIDDLE + edge },
      { x: start.x + 5, z: MIDDLE - edge },
      { x: start.x - edge, z: MIDDLE },
      { x: LAST_ROW + 0.2, z: MIDDLE + awayFrom(state.pins) * (LANE.halfWidth - 0.2) },
    ];
    for (const spot of spots) {
      const lost = play(put(state, spot), idle, 3, saw("miss"), FPS, BARE);
      expect(told(lost.events), `${spot.x}, ${spot.z}`).toEqual([{ type: "miss", misses: 1 }]);
      expect(lost.seconds).toBeGreaterThan(SKITTLES.settle);
      expect(lost.seconds).toBeLessThan(SKITTLES.settle + 0.1);
    }
  });

  it("does not take a kart that only stops to back away for one that has pulled up", () => {
    const state = begun();
    // Down the far side of the lane into the hay, then straight on the brake and backwards out of it.
    const backsOut: Child = { drive: (now) => (now.kart.x < LAST_ROW + 1 && now.kart.speed >= 0 && !now.kart.touching ? GO : BRAKE), answer: thinks };
    const run = play(put(state, { x: start.x, z: MIDDLE + awayFrom(state.pins) * 5 }), backsOut, 6);
    expect(told(run.events)).toEqual([]);
    expect(run.state.phase).toBe("go");
    expect(run.state.kart.speed).toBeLessThan(0);
  });

  it("after two misses at a set stands it up again in the middle of the lane, where a kart that is not steered knocks six over", () => {
    const first = missed(begun());
    expect(told(first.events)).toEqual([{ type: "miss", misses: 1 }, { type: "back", go: 1 }]);
    const second = missed(first.state);
    const middle = second.state.pins;
    expect(told(second.events)).toEqual([{ type: "miss", misses: 2 }, { type: "set", frame: 1, pins: middle, eased: true }, { type: "back", go: 1 }]);
    expectTriangle(middle);
    expect(middle[0].x).toBeCloseTo(HEAD, 6);
    expect(middle[0].z).toBeCloseTo(MIDDLE, 9);
    expect(second.state).toMatchObject({ phase: "go", frame: 1, go: 1, misses: 2 });
    // A third miss leaves them there.
    const third = missed(second.state);
    expect(told(third.events)).toEqual([{ type: "miss", misses: 3 }, { type: "back", go: 1 }]);
    expect(third.state.pins).toEqual(middle);
    const hit = play(third.state, flatOut, 10, saw("count"));
    expect(of(hit.events, "count")).toEqual([{ type: "count", fell: 6, left: 4 }]);
    expect(SKITTLES.easeAfter).toBe(2);
  });

  it("stands both sets in the middle after two misses in round three", () => {
    const second = missed(missed(begun(3)).state);
    const middle = second.state.pins;
    expect(of(second.events, "set")).toEqual([{ type: "set", frame: 1, pins: middle, eased: true }]);
    expect(middle).toHaveLength(2 * SET);
    expectTriangle(middle.slice(0, SET));
    expectTriangle(middle.slice(SET));
    expect(middle[0].x).toBeCloseTo(HEAD - SKITTLES.between, 6);
    expect(middle[0].z).toBeCloseTo(MIDDLE, 9);
    expect(middle[SET].z).toBeCloseTo(MIDDLE, 9);
    const hit = play(second.state, flatOut, 10, saw("count"));
    expect(of(hit.events, "count")).toEqual([{ type: "count", fell: 12, left: 8 }]);
  });

  it("forgets the misses with the frame: the next set stands where it would have stood anyway", () => {
    const eased = missed(missed(begun()).state).state;
    const on = play(eased, quick, 40, (state) => state.frame === 2);
    const [next] = of(on.events, "set");
    expect(next).toEqual({ type: "set", frame: 2, pins: frames(1, 7)[1], eased: false });
    expect(on.state.misses).toBe(0);
    expect(Math.abs(sideOf(on.state.pins))).toBeGreaterThan(0.001);
  });
});

describe("the question", () => {
  it("asks, in round one, how many are left: so many fell, and how many more make ten", () => {
    const run = asked(1);
    const [count] = of(run.events, "count");
    const [ask] = of(run.events, "ask");
    expect(count.fell + count.left).toBe(SET);
    expect(count.fell).toBe(run.state.pins.filter((pin) => pin.fell === 1).length);
    expect(count.left).toBe(standing(run.state));
    expect(ask.about).toBe("left");
    expect(ask.sum.text).toBe(`${count.fell} + ? = 10`);
    expect(ask.sum.say).toBe(`${count.fell} and how many more make 10?`);
    expect(ask.sum.answer).toBe(count.left);
    expect(run.state.sum).toEqual(ask.sum);
    expect(run.state.phase).toBe("ask");
    // The count is told first, then the question.
    expect(told(run.events).map((event) => event.type).slice(-2)).toEqual(["count", "ask"]);
    expect(of(run.events, "count")).toHaveLength(1);
    expect(of(run.events, "ask")).toHaveLength(1);
  });

  it("asks, in round two, how many fell: so many are left, and how many more make ten", () => {
    const run = asked(2);
    const [count] = of(run.events, "count");
    const [ask] = of(run.events, "ask");
    expect(count.fell + count.left).toBe(SET);
    expect(count.fell).toBeGreaterThan(0);
    expect(ask.about).toBe("fell");
    expect(ask.sum.text).toBe(`${count.left} + ? = 10`);
    expect(ask.sum.answer).toBe(count.fell);
  });

  it("asks, in round three, how many of twenty are left", () => {
    const run = asked(3);
    const [count] = of(run.events, "count");
    const [ask] = of(run.events, "ask");
    expect(count.fell + count.left).toBe(2 * SET);
    expect(count.fell).toBeGreaterThan(0);
    expect(ask.about).toBe("left");
    expect(ask.sum.text).toBe(`${count.fell} + ? = 20`);
    expect(ask.sum.answer).toBe(count.left);
  });

  it("keeps the kart standing while it asks, whatever is done with the pedals", () => {
    const asking = asked().state;
    const pressed = play(asking, flatOut, 3);
    expect(pressed.events).toEqual([]);
    expect(pressed.state.kart).toMatchObject({ x: asking.kart.x, z: asking.kart.z, speed: 0 });
    const backed = play(asking, { drive: () => ({ steer: 1, throttle: 0, brake: 1 }), answer: thinks }, 3);
    expect(backed.state.kart).toMatchObject({ x: asking.kart.x, z: asking.kart.z, yaw: asking.kart.yaw, speed: 0 });
    expect(pressed.state.phase).toBe("ask");
  });

  it("takes the right answer, rests a moment from then however long the answer took, and sets the kart back at the start for a second go at the ones left", () => {
    const asking = play(asked().state, idle, 5).state;
    const answer = asking.sum!.answer;
    const chosen = chooseSkittles(asking, answer);
    expect(chosen.events).toEqual([{ type: "right", answer, right: 1, need: SKITTLES.need }]);
    expect(chosen.state.phase).toBe("pause");
    // The sum stays up through the rest, to be read with its answer in.
    expect(chosen.state.sum).toEqual(asking.sum);
    expect(skittlesResult(chosen.state)).toEqual({ right: 1, need: SKITTLES.need, passed: false });
    const rest = play(chosen.state, flatOut, 5, saw("back"));
    expect(rest.events).toEqual([{ type: "back", go: 2 }]);
    expect(rest.seconds).toBeCloseTo(SKITTLES.rest, 1);
    expect(rest.state).toMatchObject({ phase: "go", frame: 1, go: 2, sum: null, hit: null, right: 1 });
    expect(rest.state.kart).toMatchObject({ x: start.x, z: start.z, yaw: EAST, speed: 0 });
    // What fell stays fallen, and the rest stand where they stood.
    expect(rest.state.pins).toEqual(asking.pins);
    expect(SKITTLES.rest).toBeGreaterThanOrEqual(1);
    expect(SKITTLES.rest).toBeLessThanOrEqual(2.5);
  });

  it("marks another answer and leaves the question standing; a marked answer cannot be chosen again, and a number that is not offered is no answer", () => {
    const asking = asked().state;
    const sum = asking.sum!;
    const [wrong, other] = sum.choices.filter((number) => number !== sum.answer);
    const slipped = chooseSkittles(asking, wrong);
    expect(slipped.events).toEqual([{ type: "slip", chosen: wrong, slips: 1 }]);
    expect(slipped.state.phase).toBe("ask");
    expect(slipped.state.sum).toEqual(sum);
    expect(choiceLook(slipped.state, wrong)).toBe("tried");
    expect(choiceLook(slipped.state, other)).toBe("plain");
    expect(choiceLook(slipped.state, sum.answer)).toBe("plain");
    expect(skittlesResult(slipped.state).right).toBe(0);
    expect(chooseSkittles(slipped.state, wrong)).toEqual({ state: slipped.state, events: [] });
    const stray = Array.from({ length: 21 }, (_, number) => number).find((number) => !sum.choices.includes(number))!;
    expect(chooseSkittles(asking, stray)).toEqual({ state: asking, events: [] });
    expect(choiceLook(asking, stray)).toBe("plain");
    for (const number of sum.choices) expect(choiceLook(asking, number)).toBe("plain");
  });

  it("lights the right answer up once two others have been tried, and takes it then like any right answer", () => {
    const asking = asked().state;
    const sum = asking.sum!;
    const [wrong, other] = sum.choices.filter((number) => number !== sum.answer);
    const once = chooseSkittles(asking, wrong).state;
    const twice = chooseSkittles(once, other);
    expect(twice.events).toEqual([{ type: "slip", chosen: other, slips: 2 }, { type: "glow" }]);
    expect(choiceLook(twice.state, sum.answer)).toBe("glow");
    expect(choiceLook(twice.state, wrong)).toBe("tried");
    expect(choiceLook(twice.state, other)).toBe("tried");
    const right = chooseSkittles(twice.state, sum.answer);
    expect(right.events).toEqual([{ type: "right", answer: sum.answer, right: 1, need: SKITTLES.need }]);
    // The marks and the light go with the question.
    for (const number of sum.choices) expect(choiceLook(right.state, number)).toBe("plain");
    expect(SKITTLES.glowAfter).toBe(2);
  });

  it("lights it up by itself after a long while with the question, once, and not again when others are tried after that", () => {
    const asking = asked(1, 7, BARE).state;
    const sum = asking.sum!;
    const early = play(asking, idle, SKITTLES.glowTime - 1, undefined, FPS, BARE);
    expect(early.events).toEqual([]);
    expect(choiceLook(early.state, sum.answer)).toBe("plain");
    const late = play(early.state, idle, 2, undefined, FPS, BARE);
    expect(late.events).toEqual([{ type: "glow" }]);
    expect(choiceLook(late.state, sum.answer)).toBe("glow");
    const later = play(late.state, idle, 120, undefined, FPS, BARE);
    expect(later.events).toEqual([]);
    let state = later.state;
    for (const wrong of sum.choices.filter((number) => number !== sum.answer)) {
      const slipped = chooseSkittles(state, wrong);
      expect(slipped.events.map((event) => event.type)).toEqual(["slip"]);
      state = slipped.state;
    }
    expect(SKITTLES.glowTime).toBe(25);
  });

  it("counts the long while from when the question was asked, however long the go before it took", () => {
    // A long wait at the start, then the go.
    const slow = play(play(begun(1, 7, BARE), idle, SKITTLES.glowTime + 20, undefined, FPS, BARE).state, flatOut, 20, saw("ask"), FPS, BARE);
    const waited = play(slow.state, idle, SKITTLES.glowTime - 1, undefined, FPS, BARE);
    expect(waited.events).toEqual([]);
    expect(play(waited.state, idle, 2, undefined, FPS, BARE).events).toEqual([{ type: "glow" }]);
  });

  it("takes no answer when nothing is being asked: during a go, in the rest after an answer, or once the game is done", () => {
    const going = begun();
    expect(chooseSkittles(going, 4)).toEqual({ state: going, events: [] });
    const asking = asked().state;
    const resting = chooseSkittles(asking, asking.sum!.answer).state;
    for (const number of asking.sum!.choices) expect(chooseSkittles(resting, number)).toEqual({ state: resting, events: [] });
    const done = quickGame(1, 7).state;
    expect(done.phase).toBe("done");
    for (let number = 0; number <= 10; number++) expect(chooseSkittles(done, number)).toEqual({ state: done, events: [] });
  });

  it("offers three different answers, the right one among them in any place, none less than nothing or more than all the skittles", () => {
    const places = [0, 0, 0];
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed <= 20; seed++) {
        const asks = of(quickGame(round, seed).events, "ask");
        expect(asks).toHaveLength(SKITTLES.need);
        for (const { sum } of asks) {
          expect(sum.choices).toHaveLength(3);
          expect(new Set(sum.choices).size).toBe(3);
          expect(sum.choices).toContain(sum.answer);
          for (const choice of sum.choices) {
            expect(choice).toBeGreaterThanOrEqual(0);
            expect(choice).toBeLessThanOrEqual(round === 3 ? 20 : 10);
          }
          places[sum.choices.indexOf(sum.answer)]++;
        }
      }
    }
    for (const place of places) expect(place).toBeGreaterThan(35);
  });

  it("does not offer the same answers in the same order every time the same number falls", () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const { sum } = of(play(begun(1, seed, BARE), flatOut, 10, saw("ask"), FPS, BARE).events, "ask")[0];
      if (sum.answer === 4) orders.add(sum.choices.join(" "));
    }
    expect(orders.size).toBeGreaterThan(2);
  });

  it("nor in the same order in two frames of one game where the same number falls", () => {
    let pairs = 0;
    let differ = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const asks = of(quickGame(1, seed).events, "ask");
      for (let one = 0; one < asks.length; one++) {
        for (let other = one + 1; other < asks.length; other++) {
          if (asks[one].sum.text !== asks[other].sum.text) continue;
          pairs++;
          if (asks[one].sum.choices.join(" ") !== asks[other].sum.choices.join(" ")) differ++;
        }
      }
    }
    expect(pairs).toBeGreaterThan(5);
    expect(differ / pairs).toBeGreaterThan(0.5);
  });

  it("asks about none left when the whole set went down, and goes straight on to the next frame", () => {
    for (const round of [1, 2]) {
      const state = begun(round);
      const head = state.pins[0];
      // All but the front skittle fell a moment ago, and the kart is coming at that one.
      const almost: SkittlesState = { ...put(state, { x: head.x - 3, z: head.z }, 10), pins: state.pins.map((pin, i) => (i === 0 ? pin : { ...pin, fell: 1 as const })), hit: state.played };
      const run = play(almost, flatOut, 8, saw("ask"));
      expect(of(run.events, "count")).toEqual([{ type: "count", fell: SET, left: 0 }]);
      const [ask] = of(run.events, "ask");
      expect(ask.sum.text).toBe(round === 1 ? "10 + ? = 10" : "0 + ? = 10");
      expect(ask.sum.answer).toBe(round === 1 ? 0 : 10);
      const after = play(chooseSkittles(run.state, ask.sum.answer).state, idle, 5, saw("back"));
      expect(after.events).toEqual([
        { type: "set", frame: 2, pins: after.state.pins, eased: false },
        { type: "back", go: 1 },
      ]);
      expect(after.seconds).toBeCloseTo(SKITTLES.rest, 1);
      expect(after.state).toMatchObject({ phase: "go", frame: 2, go: 1, right: 1 });
      expect(standing(after.state)).toBe(SET);
    }
  });
});

describe("the second go", () => {
  /** A game at the start of the second go of its first frame, after a first go flat out down the middle. */
  const second = (round = 1): SkittlesState => play(begun(round), quick, 30, saw("back")).state;

  it("sends the kart at the ones left: what falls then is told at the end, with how many still stand, and nothing is asked", () => {
    const from = second();
    expect(from.go).toBe(2);
    const run = play(from, bowler, 12, saw("spare"));
    const falls = of(run.events, "fall");
    expect(falls.length).toBeGreaterThan(0);
    for (const fall of falls) expect(from.pins[fall.pin].fell).toBe(0);
    expect(of(run.events, "spare")).toEqual([{ type: "spare", fell: falls.length, left: standing(run.state) }]);
    expect(run.state.pins.filter((pin) => pin.fell === 2)).toHaveLength(falls.length);
    expect(run.state.pins.filter((pin) => pin.fell === 1)).toEqual(from.pins.filter((pin) => pin.fell === 1));
    expect(of(run.events, "ask")).toEqual([]);
    expect(of(run.events, "count")).toEqual([]);
    expect(run.state.phase).toBe("pause");
    expect(run.state.kart.speed).toBe(0);
  });

  it("is the last of the frame even when it knocks nothing over: that is no miss, and there is no third go", () => {
    const from = second();
    const run = play(from, flatOut, 12, saw("spare"));
    expect(told(run.events)).toEqual([{ type: "spare", fell: 0, left: standing(from) }]);
    const on = play(run.state, flatOut, 5, saw("back"));
    expect(on.events).toEqual([
      { type: "set", frame: 2, pins: on.state.pins, eased: false },
      { type: "back", go: 1 },
    ]);
  });

  it("waits, like the first, for a kart that has pulled up on the run-up with nothing more knocked over", () => {
    const waited = play(put(second(), { x: start.x + 12, z: MIDDLE }), idle, 20);
    expect(waited.events).toEqual([]);
    expect(waited.state).toMatchObject({ phase: "go", go: 2 });
  });

  it("tells of a clean sweep when the last ones fall", () => {
    const from = second();
    const head = from.pins[0];
    // Only the front skittle is left, and the kart is coming at it.
    const last: SkittlesState = { ...put(from, { x: head.x - 3, z: head.z }, 10), pins: from.pins.map((pin, i) => (i === 0 ? { ...pin, fell: 0 as const } : { ...pin, fell: 1 as const })) };
    const run = play(last, flatOut, 8, saw("spare"));
    expect(of(run.events, "fall").map((fall) => fall.pin)).toEqual([0]);
    expect(of(run.events, "spare")).toEqual([{ type: "spare", fell: 1, left: 0 }]);
    expect(run.state.pins[0].fell).toBe(2);
  });

  it("rests a moment, then stands a new set up for the next frame, with the kart back at the start", () => {
    const spare = play(second(), flatOut, 12, saw("spare")).state;
    const on = play(spare, flatOut, 5, saw("back"));
    expect(on.seconds).toBeCloseTo(SKITTLES.rest, 1);
    expect(on.events).toEqual([
      { type: "set", frame: 2, pins: on.state.pins, eased: false },
      { type: "back", go: 1 },
    ]);
    expect(on.state).toMatchObject({ phase: "go", frame: 2, go: 1, misses: 0, hit: null, sum: null, right: 1 });
    expect(on.state.kart).toMatchObject({ x: start.x, z: start.z, yaw: EAST, speed: 0 });
    expectTriangle(on.state.pins);
    expect(on.state.pins).toEqual(frames(1, 7)[1]);
  });

  it("is over a while after its first skittle falls too, with the kart brought to a stop", () => {
    const circles: Child = { drive: (now) => (now.hit === null ? bowler.drive(now) : { steer: 1, throttle: 1, brake: 0 }), answer: knows };
    const from = play(begun(1, 7, OPEN), { drive: (now) => (standing(now) === SET ? GO : BRAKE), answer: knows }, 30, saw("back"), FPS, OPEN).state;
    expect(from.go).toBe(2);
    const toFall = play(from, circles, 10, saw("fall"), FPS, OPEN);
    const toSpare = play(toFall.state, circles, 10, saw("spare"), FPS, OPEN);
    expect(toSpare.seconds).toBeGreaterThan(SKITTLES.window);
    expect(toSpare.seconds).toBeLessThan(SKITTLES.window + KART.top / KART.brake + 0.1);
    expect(toSpare.state.kart.speed).toBe(0);
  });
});

describe("how a skittle looks", () => {
  const looks = (state: SkittlesState) => state.pins.map((_, pin) => skittleLook(state, pin));

  it("stands until it is knocked over, lies where it fell through the question, and is cleared away for the second go", () => {
    const fresh = begun();
    expect(looks(fresh)).toEqual(fresh.pins.map(() => "up"));
    const asking = asked().state;
    const first = asking.pins.map((pin) => (pin.fell === 1 ? "down" : "up"));
    expect(first).toContain("down");
    expect(first).toContain("up");
    expect(looks(asking)).toEqual(first);
    const resting = chooseSkittles(asking, asking.sum!.answer).state;
    expect(looks(resting)).toEqual(first);
    const second = play(resting, idle, 5, saw("back")).state;
    expect(looks(second)).toEqual(asking.pins.map((pin) => (pin.fell === 1 ? "gone" : "up")));
    const spare = play(second, bowler, 12, saw("spare")).state;
    expect(looks(spare)).toEqual(spare.pins.map((pin) => (pin.fell === 1 ? "gone" : pin.fell === 2 ? "down" : "up")));
    expect(looks(spare)).toContain("down");
  });

  it("lies where it fell while the go lasts in round two as well, and is swept away before the question, which is how many fell", () => {
    const toFall = play(begun(2), flatOut, 10, saw("fall"));
    expect(looks(toFall.state)).toEqual(toFall.state.pins.map((pin) => (pin.fell === 1 ? "down" : "up")));
    const rolling = play(toFall.state, flatOut, 10, (state) => state.phase === "roll").state;
    expect(looks(rolling)).toEqual(rolling.pins.map((pin) => (pin.fell === 1 ? "down" : "up")));
    const asking = play(rolling, flatOut, 10, saw("ask")).state;
    const swept = asking.pins.map((pin) => (pin.fell === 1 ? "gone" : "up"));
    expect(swept).toContain("gone");
    expect(looks(asking)).toEqual(swept);
    const resting = chooseSkittles(asking, asking.sum!.answer).state;
    expect(looks(resting)).toEqual(swept);
    // What falls in the second go lies there to the end of the frame.
    const spare = play(resting, bowler, 20, saw("spare")).state;
    expect(looks(spare)).toEqual(spare.pins.map((pin) => (pin.fell === 1 ? "gone" : pin.fell === 2 ? "down" : "up")));
    expect(looks(spare)).toContain("down");
  });

  it("stays swept away to the end of a game that ends on a set knocked right over", () => {
    const third = play(begun(2, 7, BARE), quick, 120, (state) => state.frame === SKITTLES.need && state.phase === "go", FPS, BARE).state;
    const head = third.pins[0];
    const almost: SkittlesState = { ...put(third, { x: head.x - 3, z: head.z }, 10), pins: third.pins.map((pin, i) => (i === 0 ? pin : { ...pin, fell: 1 as const })), hit: third.played };
    const game = play(almost, quick, 20, finished, FPS, BARE);
    expect(told(game.events).map((event) => event.type)).toEqual(["fall", "count", "ask", "right", "finish", "done"]);
    const ending = play(almost, quick, 20, saw("finish"), FPS, BARE).state;
    expect(looks(ending)).toEqual(ending.pins.map(() => "gone"));
    expect(looks(game.state)).toEqual(game.state.pins.map(() => "gone"));
  });
});

describe("a whole game of Kart Skittles", () => {
  it("is three frames: a child who drives at the skittles and knows the bonds is done in three questions, in every round", () => {
    for (const round of [1, 2, 3]) {
      for (const fps of [60, 20]) {
        for (const seed of [1, 2, 3, 4]) {
          const game = play(startSkittles(round, seed, 0, LANE), bowler, 120, finished, fps);
          const where = `round ${round}, seed ${seed}, ${fps} a second`;
          expect(game.state.phase, where).toBe("done");
          expect(of(game.events, "set").map((set) => set.frame)).toEqual([1, 2, 3]);
          expect(of(game.events, "right").map((right) => right.right)).toEqual([1, 2, 3]);
          expect(of(game.events, "miss")).toEqual([]);
          expect(of(game.events, "slip")).toEqual([]);
          expect(of(game.events, "glow")).toEqual([]);
          // A child who aims knocks over a good few, and more with the second go.
          for (const count of of(game.events, "count")) expect(count.fell, where).toBeGreaterThanOrEqual(round === 3 ? 6 : 4);
          expect(of(game.events, "spare").some((spare) => spare.fell > 0), where).toBe(true);
          expect(told(game.events).map((event) => event.type).slice(-2)).toEqual(["finish", "done"]);
          expect(of(game.events, "done")).toEqual([{ type: "done", passed: true }]);
          expect(of(game.events, "finish")).toHaveLength(1);
          expect(skittlesResult(game.state)).toEqual({ right: 3, need: 3, passed: true });
          expect(game.seconds, where).toBeLessThan(75);
        }
      }
    }
    expect(SKITTLES.need).toBe(3);
  });

  it("is done as well by a child who never steers, in every round, with never a miss", () => {
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed <= 20; seed++) {
        const game = quickGame(round, seed);
        expect(game.state.phase, `round ${round}, seed ${seed}`).toBe("done");
        expect(of(game.events, "miss")).toEqual([]);
        expect(of(game.events, "right")).toHaveLength(3);
        for (const count of of(game.events, "count")) expect(count.fell).toBeGreaterThan(0);
      }
    }
  });

  it("is played on the canyon's lane just as on a bare one: nothing else there is in the way", () => {
    for (const round of [1, 3]) {
      for (const child of [quick, bowler]) {
        const canyon = play(startSkittles(round, 5, 0, LANE), child, 120, finished);
        const bare = play(startSkittles(round, 5, 0, BARE), child, 120, finished, FPS, BARE);
        expect(canyon.events).toEqual(bare.events);
        expect(canyon.state).toEqual(bare.state);
      }
    }
  });

  it("goes frame by frame in the same order: the set, the first go, the count, the question, the second go, the rest", () => {
    const game = play(startSkittles(1, 7, 0, LANE), quick, 120, finished);
    const kinds = told(game.events)
      .map((event) => event.type)
      .filter((type) => type !== "fall");
    const frame = ["count", "ask", "right", "back", "spare"];
    expect(kinds).toEqual(["set", ...frame, "set", "back", ...frame, "set", "back", ...frame, "finish", "done"]);
    expect(of(game.events, "back").map((back) => back.go)).toEqual([2, 1, 2, 1, 2]);
  });

  it("is passed once its third question is answered, and still gives the last frame its second go before it finishes", () => {
    const toThird = play(startSkittles(1, 7, 0, LANE), quick, 120, (state) => state.right === SKITTLES.need);
    expect(skittlesResult(toThird.state)).toEqual({ right: 3, need: 3, passed: true });
    expect(of(toThird.events, "finish")).toEqual([]);
    expect(toThird.state.phase).toBe("pause");
    const before = play(startSkittles(1, 7, 0, LANE), quick, 120, (state) => state.right === SKITTLES.need - 1);
    expect(skittlesResult(before.state).passed).toBe(false);
    const rest = play(toThird.state, quick, 60, finished);
    expect(told(rest.events).map((event) => event.type)).toEqual(["back", "spare", "finish", "done"]);
  });

  it("gives the finish a moment to be cheered, with the kart left where it stands, and is then done for good", () => {
    const toFinish = play(startSkittles(1, 7, 0, LANE), quick, 120, saw("finish"));
    expect(toFinish.state.phase).toBe("finish");
    const cheer = play(toFinish.state, flatOut, 10, finished);
    expect(cheer.events).toEqual([{ type: "done", passed: true }]);
    expect(cheer.seconds).toBeCloseTo(SKITTLES.cheer, 1);
    expect(cheer.state.kart).toMatchObject({ x: toFinish.state.kart.x, z: toFinish.state.kart.z, speed: 0 });
    expect(SKITTLES.cheer).toBeGreaterThanOrEqual(2);
    expect(SKITTLES.cheer).toBeLessThanOrEqual(4);
    const after = play(cheer.state, flatOut, 5);
    expect(after.events).toEqual([]);
    expect({ ...after.state, time: 0 }).toEqual({ ...cheer.state, time: 0 });
  });

  it("gets there as well for a child who tries the answers in turn: each one tried is marked, and after two the right one is lit", () => {
    const guesser: Child = { drive: () => GO, answer: (state) => state.sum!.choices.find((number) => !state.tried.includes(number))! };
    let slips = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const game = play(startSkittles(1, seed, 0, BARE), guesser, 120, finished, FPS, BARE);
      expect(game.state.phase).toBe("done");
      expect(of(game.events, "right")).toHaveLength(3);
      expect(of(game.events, "glow")).toHaveLength(of(game.events, "slip").filter((slip) => slip.slips === 2).length);
      for (const slip of of(game.events, "slip")) expect(slip.slips).toBeLessThanOrEqual(2);
      slips += of(game.events, "slip").length;
    }
    expect(slips).toBeGreaterThan(12);
  });

  it("gives a child who misses every time the same go again for as long as they like: nothing is lost, and nothing ends", () => {
    let state = begun();
    for (let go = 1; go <= 6; go++) {
      const again = missed(state);
      expect(of(again.events, "miss")).toEqual([{ type: "miss", misses: go }]);
      state = again.state;
      expect(state).toMatchObject({ phase: "go", frame: 1, go: 1, right: 0 });
      expect(standing(state)).toBe(SET);
    }
  });

  it("only ever helps a child who waits: left with a question for ten minutes, the one thing that happens is the right answer lighting up", () => {
    const waited = play(asked(1, 7, BARE).state, idle, 600, undefined, FPS, BARE);
    expect(waited.events).toEqual([{ type: "glow" }]);
    expect(waited.state.phase).toBe("ask");
  });

  it("is the same game for the same child from the same seed, and another from another", () => {
    const one = play(startSkittles(2, 11, 0, LANE), bowler, 120, finished);
    const two = play(startSkittles(2, 11, 0, LANE), bowler, 120, finished);
    expect(two.events).toEqual(one.events);
    expect(two.state).toEqual(one.state);
    const other = play(startSkittles(2, 12, 0, LANE), bowler, 120, finished);
    expect(of(other.events, "set")[0].pins).not.toEqual(of(one.events, "set")[0].pins);
  });
});

describe("a lane that points another way", () => {
  const flat: KartWorld = { support: () => 0, ground: () => 0, surface: () => "road", deepWater: -10, obstacles: [] };
  const lane = (yaw: number): SkittleCourse => ({ world: flat, start: { x: 3, z: -4, yaw }, run: 24, gap: 1.3, halfWidth: 6 });
  /** A spot as the lane sees it: so far down it from the start, and so far to the right of its middle. */
  const spot = (yaw: number, ahead: number, across: number) => ({ x: 3 + Math.sin(yaw) * ahead - Math.cos(yaw) * across, z: -4 + Math.cos(yaw) * ahead + Math.sin(yaw) * across });

  it("is played just the same: the skittles stand down the lane from the start, and a kart that is not steered knocks over the same ones, the same way", () => {
    const played = (yaw: number) => {
      const course = lane(yaw);
      const state = tickSkittles(startSkittles(3, 5, 0, course), 1 / FPS, IDLE, course).state;
      const game = play(state, flatOut, 12, saw("count"), FPS, course);
      return { state, falls: of(game.events, "fall"), count: of(game.events, "count") };
    };
    const east = played(EAST);
    expect(east.count).toHaveLength(1);
    expect(east.falls.length).toBeGreaterThan(1);
    expect(east.state.pins[0].x).toBeCloseTo(3 + 24 - SKITTLES.between, 6);
    for (const yaw of [0, Math.PI, WEST, 0.7]) {
      const turned = played(yaw);
      east.state.pins.forEach((pin, i) => {
        const there = spot(yaw, pin.x - 3, pin.z + 4);
        expect(turned.state.pins[i].x).toBeCloseTo(there.x, 6);
        expect(turned.state.pins[i].z).toBeCloseTo(there.z, 6);
      });
      expect(turned.falls.map((fall) => fall.pin)).toEqual(east.falls.map((fall) => fall.pin));
      turned.falls.forEach((fall, i) => expect(Math.cos(wrapYaw(fall.yaw - yaw) - wrapYaw(east.falls[i].yaw - EAST))).toBeCloseTo(1, 6));
      expect(turned.count).toEqual(east.count);
    }
  });

  it("knows its own run-up, sides and far end, whichever way they lie", () => {
    for (const yaw of [0, Math.PI, WEST, 0.7]) {
      const course = lane(yaw);
      const state = tickSkittles(startSkittles(1, 5, 0, course), 1 / FPS, IDLE, course).state;
      const stand = (ahead: number, across: number) => play({ ...state, kart: parkedKart({ ...spot(yaw, ahead, across), yaw }, flat), still: 0 }, idle, 3, saw("miss"), FPS, course);
      const far = 24 + (SKITTLES.rows - 1) * 1.3;
      // Away from the skittles on the other side of the lane.
      const clear = state.pins[0].x === spot(yaw, 24, 0).x && state.pins[0].z === spot(yaw, 24, 0).z ? 1 : Math.sign(-((state.pins[0].z + 4) * Math.sin(yaw) - (state.pins[0].x - 3) * Math.cos(yaw)));
      expect(of(stand(8, 5.8).events, "miss")).toEqual([]);
      expect(of(stand(8, -5.8).events, "miss")).toEqual([]);
      expect(of(stand(-5.8, 0).events, "miss")).toEqual([]);
      expect(of(stand(far - 0.2, clear * 5.8).events, "miss")).toEqual([]);
      expect(of(stand(8, 6.2).events, "miss")).toHaveLength(1);
      expect(of(stand(8, -6.2).events, "miss")).toHaveLength(1);
      expect(of(stand(-6.2, 0).events, "miss")).toHaveLength(1);
      expect(of(stand(far + 0.2, clear * 5.8).events, "miss")).toHaveLength(1);
    }
  });
});

describe("time in Kart Skittles", () => {
  it("plays the same game on a slow phone for a kart that is never steered: the same skittles fall, and the same sums are asked", () => {
    const outline = (fps: number) =>
      told(play(startSkittles(1, 7, 0, BARE), quick, 120, finished, fps, BARE).events).map((event) => (event.type === "fall" ? `fall ${event.pin}` : JSON.stringify(event)));
    const fast = outline(60);
    expect(fast.filter((line) => line.includes('"right"'))).toHaveLength(3);
    for (const fps of [30, 20, 10]) expect(outline(fps)).toEqual(fast);
  });

  it("lets a long pause go by: the game moves on a tenth of a second at the most", () => {
    const rolling = play(begun(), flatOut, 1).state;
    const after = tickSkittles(rolling, rolling.time + 30, GO, LANE).state;
    expect(after.played - rolling.played).toBeCloseTo(0.1, 9);
    expect(after.kart.x - rolling.kart.x).toBeGreaterThan(0.5);
    expect(after.kart.x - rolling.kart.x).toBeLessThan(KART.top * 0.1 + 0.01);
    expect(after.time).toBe(rolling.time + 30);
    // Nor does it cut a rest short, or bring help a minute early.
    const asking = asked().state;
    expect(tickSkittles(asking, asking.time + 300, IDLE, LANE).events).toEqual([]);
    const resting = chooseSkittles(asking, asking.sum!.answer).state;
    const long = tickSkittles(resting, resting.time + 30, IDLE, LANE);
    expect(long.events).toEqual([]);
    expect(long.state.phase).toBe("pause");
  });

  it("starts whenever it is started", () => {
    const early = tickSkittles(startSkittles(1, 7, 0, LANE), 1 / FPS, IDLE, LANE);
    const late = tickSkittles(startSkittles(1, 7, 5000, LANE), 5000 + 1 / FPS, IDLE, LANE);
    expect(late.events).toEqual(early.events);
    expect(late.state.pins).toEqual(early.state.pins);
    expect(late.state.played).toBeCloseTo(early.state.played, 9);
    expect(late.state.time).toBe(5000 + 1 / FPS);
    const on = play(late.state, flatOut, 10, saw("count"));
    expect(of(on.events, "count")).toEqual(of(play(early.state, flatOut, 10, saw("count")).events, "count"));
  });

  it("stands still for no time at all, and for time that runs backwards, whatever part of the game it is in", () => {
    const state = begun();
    const asking = asked().state;
    const parts: SkittlesState[] = [
      play(state, flatOut, 0.6).state,
      // Part-way through pulling up past the last row, and through the stop after it.
      play(put(state, { x: LAST_ROW + 1.5, z: MIDDLE + awayFrom(state.pins) * 5 }), idle, 0.3).state,
      asking,
      play(chooseSkittles(asking, asking.sum!.answer).state, idle, 0.5).state,
      play(startSkittles(1, 7, 0, LANE), quick, 120, saw("finish")).state,
    ];
    expect(parts.map((part) => part.phase)).toEqual(["go", "go", "ask", "pause", "finish"]);
    expect(parts[1].still).toBeGreaterThan(0.2);
    for (const part of parts) {
      const same = tickSkittles(part, part.time, GO, LANE);
      expect(same.state).toEqual(part);
      expect(same.events).toEqual([]);
      const back = tickSkittles(part, part.time - 5, GO, LANE);
      expect({ ...back.state, time: part.time }).toEqual(part);
      expect(back.events).toEqual([]);
    }
  });
});

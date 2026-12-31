import { describe, expect, it } from "vitest";
import { BAY_SIGNS } from "@/game/world/canyon/layout";
import { CAR_PARK } from "@/game/world/canyon/sites";
import { CANYON_PARK, CANYON_ROADS } from "./canyonDriving";
import { IDLE, KART, parkedKart, stepKart, wrapYaw, type KartInput } from "./kart";
import { PARKING, bayLook, parkResult, startPark, tickPark, type ParkCourse, type ParkEvent, type ParkState } from "./parkIt";

const FPS = 60;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
const BRAKE: KartInput = { steer: 0, throttle: 0, brake: 1 };
/** The way into the bays, and the way along the row from the first bay to the last. */
const NORTH = Math.PI;
const EAST = Math.PI / 2;

const { bays } = CANYON_PARK;
const LAST = bays.length - 1;
const HALF_WIDTH = bays[0].halfWidth;
const HALF_DEPTH = bays[0].halfDepth;
/** A spot on the apron well away from every bay. */
const APRON = { x: CAR_PARK.x - 6, z: CAR_PARK.front + 8 };
/** The same car park with nothing standing in it, for a kart put where the sign and the posts at the back of a bay would not let it be. */
const OPEN: ParkCourse = { ...CANYON_PARK, world: { ...CANYON_ROADS, obstacles: [] } };

/** Whoever is playing: what they do with the wheel and the pedals, given the game as it stands. */
type Child = (state: ParkState) => KartInput;

const idle: Child = () => IDLE;

interface Played {
  state: ParkState;
  events: ParkEvent[];
  seconds: number;
}

/** Plays a game on, a frame at a time, for so long or until something happens. */
function play(
  from: ParkState,
  child: Child,
  limit: number,
  until: (state: ParkState, events: ParkEvent[]) => boolean = () => false,
  fps = FPS,
  course: ParkCourse = CANYON_PARK,
): Played {
  let state = from;
  const events: ParkEvent[] = [];
  let frames = 0;
  const most = Math.round(limit * fps);
  while (frames < most) {
    const tick = tickPark(state, state.time + 1 / fps, child(state), course);
    state = tick.state;
    events.push(...tick.events);
    frames++;
    if (until(state, tick.events)) break;
  }
  return { state, events, seconds: frames / fps };
}

const saw =
  (...types: ParkEvent["type"][]) =>
  (_: ParkState, events: ParkEvent[]) =>
    events.some((event) => types.includes(event.type));
const of = <T extends ParkEvent["type"]>(events: ParkEvent[], type: T) => events.filter((event): event is Extract<ParkEvent, { type: T }> => event.type === type);
/** Everything that happened but the sounds of the kart. */
const told = (events: ParkEvent[]) => events.filter((event) => event.type !== "kart");
const finished = (state: ParkState) => state.phase === "done";

/** A game that has just begun: the first sum has been asked, and nothing has been touched. */
const begun = (round = 1, seed = 7): ParkState => tickPark(startPark(round, seed, 0, CANYON_PARK), 1 / FPS, IDLE, CANYON_PARK).state;

/** The bay with the answer on its sign, and another: so many bays along the row from it, round to the first again past the last. */
const answerBay = (state: ParkState) => state.shown.indexOf(state.sum.answer);
const otherBay = (state: ParkState, along = 1) => (answerBay(state) + along) % bays.length;

/** A game that has just begun with the answer in one of the bays wanted. */
function begunWith(wanted: (bay: number) => boolean, round = 1): ParkState {
  for (let seed = 1; seed < 200; seed++) {
    const state = begun(round, seed);
    if (wanted(answerBay(state))) return state;
  }
  throw new Error("no game begins with the answer in such a bay");
}

/** A spot in a bay: so far east of its middle line, and so far further in than its middle. */
function inBay(bay: number, { across = 0, ahead = 0 }: { across?: number; ahead?: number } = {}): { x: number; z: number } {
  return { x: bays[bay].x + across, z: bays[bay].z - ahead };
}

/** The same game with the kart somewhere else, as if it had just pulled up there (or were still rolling). */
function put(state: ParkState, spot: { x: number; z: number }, speed = 0, yaw = NORTH): ParkState {
  return { ...state, kart: { ...parkedKart({ ...spot, yaw }, CANYON_ROADS), speed }, still: 0 };
}

/** The kart stood in the middle of a bay, and left there until the game makes something of it. */
const parkIn = (state: ParkState, bay: number): Played => play(put(state, inBay(bay)), idle, 2, saw("parked", "slip"));

/** The kart taken out onto the apron, for long enough to be seen to have left its bay. */
const out = (state: ParkState): ParkState => play(put(state, APRON), idle, 0.1).state;

/** Every sum of a game, as it is written, for a child who parks at each in turn. */
function sumsOf(round: number, seed: number): string[] {
  let state = begun(round, seed);
  const asked = [state.sum.text];
  while (asked.length < PARKING.need) {
    state = parkIn(out(state), answerBay(state)).state;
    asked.push(state.sum.text);
  }
  return asked;
}

/**
 * A child who works the sum out and can park: backs straight out of the bay
 * the kart is in, drives to a spot in front of the bay with the answer, and
 * then straight in.
 */
function parker(): Child {
  let sum = "";
  let backing = false;
  let lined = false;
  return (state) => {
    const { kart } = state;
    const bay = bays[answerBay(state)];
    if (state.sum.text !== sum) {
      sum = state.sum.text;
      backing = kart.z < CAR_PARK.front + 1;
      lined = false;
    }
    if (backing) {
      if (kart.z < CAR_PARK.front + 10) return BRAKE;
      backing = false;
    }
    const before = { x: bay.x, z: CAR_PARK.front + 6 };
    if (!lined && (Math.hypot(kart.x - before.x, kart.z - before.z) < 1.5 || kart.z < before.z)) lined = true;
    const spot = lined ? { x: bay.x, z: bay.z } : before;
    const gap = Math.hypot(spot.x - kart.x, spot.z - kart.z);
    if (lined && gap <= 0.6) return { steer: 0, throttle: kart.speed < 0 ? 1 : 0, brake: kart.speed > 0 ? 1 : 0 };
    if (kart.speed < 0) return { steer: 0, throttle: 1, brake: 0 };
    const off = wrapYaw(Math.atan2(spot.x - kart.x, spot.z - kart.z) - kart.yaw);
    const tooFast = lined && (kart.speed * kart.speed) / (2 * KART.brake) > gap - 0.6;
    return { steer: Math.max(-1, Math.min(1, -2.5 * off)), throttle: tooFast ? 0 : Math.abs(off) > 0.6 ? 0.5 : 0.8, brake: tooFast ? 1 : 0 };
  };
}

describe("the car park of Turbo Canyon, as Park It! is played on it", () => {
  it("has its five bays in a row from west to east, each as wide and as deep as it is painted, open to the south, with its sign behind it", () => {
    expect(bays).toHaveLength(CAR_PARK.bays);
    bays.forEach((bay, i) => {
      expect(bay.x).toBeCloseTo(CAR_PARK.x + (i - 2) * CAR_PARK.bayWidth, 6);
      expect(bay.z).toBeCloseTo((CAR_PARK.back + CAR_PARK.front) / 2, 6);
      expect(bay.yaw).toBe(NORTH);
      expect(bay.halfWidth).toBeCloseTo(CAR_PARK.bayWidth / 2, 6);
      expect(bay.halfDepth).toBeCloseTo((CAR_PARK.front - CAR_PARK.back) / 2, 6);
      expect(BAY_SIGNS[i].x).toBeCloseTo(bay.x, 6);
      expect(BAY_SIGNS[i].z).toBeLessThan(CAR_PARK.back);
    });
    expect(CANYON_PARK.world).toBe(CANYON_ROADS);
  });

  it("is level and paved all over: the bays, and the apron in front of them", () => {
    const level = CANYON_ROADS.support(CAR_PARK.x, 0);
    for (let x = CAR_PARK.x - CAR_PARK.halfWidth + 0.5; x <= CAR_PARK.x + CAR_PARK.halfWidth - 0.5; x += 1.5) {
      for (let z = CAR_PARK.back + 0.5; z <= CAR_PARK.south - 0.5; z += 1.5) {
        expect(CANYON_ROADS.support(x, z), `${x}, ${z}`).toBeCloseTo(level, 6);
        expect(CANYON_ROADS.surface(x, z), `${x}, ${z}`).toBe("road");
      }
    }
  });

  it("starts the kart on the apron, facing the bays, in line with the middle one and a good run back from them, with room all round", () => {
    const { start } = CANYON_PARK;
    expect(start.x).toBeCloseTo(bays[2].x, 6);
    expect(start.yaw).toBe(NORTH);
    expect(start.z - CAR_PARK.front).toBeGreaterThan(8);
    expect(CAR_PARK.south - start.z).toBeGreaterThan(3);
    for (const thing of CANYON_ROADS.obstacles) expect(Math.hypot(thing.x - start.x, thing.z - start.z) - thing.reach - KART.radius, `${thing.x}, ${thing.z}`).toBeGreaterThan(3);
  });

  it("holds a kart at the back of whichever bay it drives into, wherever across the bay it comes in: there is no way out between the sign and the posts", () => {
    for (const [i, bay] of bays.entries()) {
      for (const across of [-1.3, -0.7, 0, 0.7, 1.3]) {
        const driven = play(put(begun(), { x: bay.x + across, z: CAR_PARK.front + 2 }, 3), () => GO, 5, saw("slip", "parked"));
        const { kart } = driven.state;
        expect(kart.z, `bay ${i}, ${across}`).toBeGreaterThan(CAR_PARK.back);
        expect(kart.z, `bay ${i}, ${across}`).toBeLessThan(bay.z);
        expect(Math.abs(kart.x - bay.x), `bay ${i}, ${across}`).toBeLessThan(HALF_WIDTH);
        expect(of(driven.events, "kart").some((event) => event.event.type === "bump"), `bay ${i}, ${across}`).toBe(true);
      }
    }
  });

  it("lets a kart that is held at the back of a bay back out again", () => {
    const held = play(put(begun(), { x: bays[1].x + 0.7, z: CAR_PARK.front + 2 }, 3), () => GO, 5, saw("slip", "parked")).state;
    const backed = play(held, () => BRAKE, 3).state;
    expect(backed.kart.z).toBeGreaterThan(CAR_PARK.front);
    expect(backed.kart.speed).toBe(-KART.reverseTop);
  });
});

describe("the start of Park It!", () => {
  it("stands the kart where the course says, with nothing parked yet", () => {
    const state = startPark(1, 7, 0, CANYON_PARK);
    expect(state.phase).toBe("drive");
    expect(state.kart).toEqual(parkedKart(CANYON_PARK.start, CANYON_ROADS));
    expect(parkResult(state)).toEqual({ right: 0, need: PARKING.need, passed: false });
    expect(PARKING.need).toBe(3);
  });

  it("asks a sum as the game begins, and only then, with the numbers that are on the signs", () => {
    const first = tickPark(startPark(1, 7, 0, CANYON_PARK), 1 / FPS, IDLE, CANYON_PARK);
    expect(told(first.events)).toEqual([{ type: "ask", sum: first.state.sum, shown: first.state.shown, first: true }]);
    expect(first.state.asked).toEqual([first.state.sum.text]);
    const second = tickPark(first.state, 2 / FPS, IDLE, CANYON_PARK);
    expect(told(second.events)).toEqual([]);
  });

  it("puts a different number on each of the five signs, the answer on one of them: on any, about as often as on another", () => {
    const count = [0, 0, 0, 0, 0];
    for (let seed = 1; seed <= 500; seed++) {
      const state = startPark(1 + (seed % 3), seed, 0, CANYON_PARK);
      expect(state.shown, `seed ${seed}`).toHaveLength(bays.length);
      expect(new Set(state.shown).size, `seed ${seed}`).toBe(bays.length);
      expect([...state.shown].sort((a, b) => a - b), `seed ${seed}`).toEqual([...state.sum.choices].sort((a, b) => a - b));
      expect(state.shown.filter((number) => number === state.sum.answer), `seed ${seed}`).toHaveLength(1);
      count[answerBay(state)]++;
    }
    for (const [bay, times] of count.entries()) expect(times, `bay ${bay}`).toBeGreaterThan(70);
  });

  it("puts the numbers on the signs in no order of size: a row begins with its smallest number about one time in five, and seldom runs from smallest to biggest", () => {
    let smallestFirst = 0;
    let inOrder = 0;
    const games = 300;
    for (let seed = 1; seed <= games; seed++) {
      const { shown } = startPark(1 + (seed % 3), seed, 0, CANYON_PARK);
      if (shown[0] === Math.min(...shown)) smallestFirst++;
      if (shown.every((number, i) => i === 0 || number > shown[i - 1])) inOrder++;
    }
    // One row in five begins with its smallest number, and one in a hundred and twenty runs from smallest to biggest.
    expect(smallestFirst).toBeLessThan(games * 0.35);
    expect(smallestFirst).toBeGreaterThan(games * 0.08);
    expect(inOrder).toBeLessThan(games * 0.06);
  });

  it("asks for tens and ones in the first round, ten or one more or less in the second, and doubles and halves in the third: every sum of the game", () => {
    const kinds = [/^\d tens and \d ones$/, /^10? (more|less) than \d\d$/, /^(double|half of) \d+$/];
    for (let seed = 1; seed <= 40; seed++) {
      for (const round of [1, 2, 3]) {
        expect(startPark(round, seed, 0, CANYON_PARK).sum.text, `round ${round}, seed ${seed}`).toMatch(kinds[round - 1]);
        const asked = sumsOf(round, seed);
        expect(asked, `round ${round}, seed ${seed}`).toHaveLength(PARKING.need);
        for (const text of asked) expect(text, `round ${round}, seed ${seed}`).toMatch(kinds[round - 1]);
      }
    }
  });

  it("plays a round there is none of like the nearest there is", () => {
    expect(startPark(0, 5, 0, CANYON_PARK).round).toBe(1);
    expect(startPark(-3, 5, 0, CANYON_PARK)).toEqual(startPark(1, 5, 0, CANYON_PARK));
    expect(startPark(9, 5, 0, CANYON_PARK).round).toBe(3);
    expect(startPark(9, 5, 0, CANYON_PARK)).toEqual(startPark(3, 5, 0, CANYON_PARK));
  });
});

describe("driving in the car park", () => {
  it("leaves the kart to the child, in a low gear: the go pedal gives a share of the kart's pace, and the wheel and the brake are as ever", () => {
    const hand: KartInput = { steer: 0.5, throttle: 1, brake: 0 };
    const game = play(begun(), () => hand, 1.2);
    let kart = begun().kart;
    for (let frame = 0; frame < 1.2 * FPS; frame++) kart = stepKart(kart, { ...hand, throttle: PARKING.gear }, 1 / FPS, CANYON_ROADS).kart;
    expect(game.state.kart.x).toBeCloseTo(kart.x, 6);
    expect(game.state.kart.z).toBeCloseTo(kart.z, 6);
    expect(game.state.kart.yaw).toBeCloseTo(kart.yaw, 6);
    expect(game.state.kart.speed).toBeCloseTo(KART.top * PARKING.gear, 6);
    expect(PARKING.gear).toBeGreaterThanOrEqual(0.4);
    expect(PARKING.gear).toBeLessThanOrEqual(0.6);
    // A foot pressed harder than hard gives no more.
    const stamped = play(begun(), () => ({ ...hand, throttle: 3 }), 1.2);
    expect(stamped.state.kart.speed).toBeCloseTo(KART.top * PARKING.gear, 6);
  });

  it("backs up at the kart's own pace: the gear is for going forwards", () => {
    const backed = play(put(begun(), inBay(2)), () => BRAKE, 2);
    expect(backed.state.kart.speed).toBe(-KART.reverseTop);
    expect(backed.state.kart.z).toBeGreaterThan(CAR_PARK.front);
  });

  it("passes on what happens to the kart, for the sound of it", () => {
    const game = play(begun(), () => GO, 4, saw("kart"));
    const bumps = of(game.events, "kart");
    expect(bumps).toHaveLength(1);
    expect(bumps[0].event.type).toBe("bump");
  });

  it("makes nothing of driving along the row through every bay without pulling up, though the kart stood a good while before it set off", () => {
    const waited = play(put(begun(), { x: bays[0].x - 3, z: bays[0].z }, 0, EAST), idle, 1.5);
    const along = play(waited.state, () => GO, 6, (state) => state.kart.x > bays[LAST].x + HALF_WIDTH);
    expect(along.state.kart.x).toBeGreaterThan(bays[LAST].x + HALF_WIDTH);
    expect(Math.abs(along.state.kart.z - bays[0].z)).toBeLessThan(0.01);
    expect(told([...waited.events, ...along.events])).toEqual([]);
  });

  it("makes nothing of pulling up on the apron, or beside the row, or behind it", () => {
    const state = begun();
    const spots = [APRON, { x: bays[0].x - HALF_WIDTH - 1.2, z: bays[0].z }, { x: bays[LAST].x + HALF_WIDTH + 1.2, z: bays[LAST].z }, { x: bays[2].x, z: CAR_PARK.back - 2.2 }];
    for (const spot of spots) {
      const waited = play(put(state, spot), idle, 3);
      expect(told(waited.events), `${spot.x}, ${spot.z}`).toEqual([]);
    }
  });
});

describe("parking", () => {
  it("is done by pulling up in the bay with the answer on its sign: it is said so and counted, and the next sum is asked", () => {
    const state = begun(1, 11);
    const bay = answerBay(state);
    const there = parkIn(state, bay);
    const next = there.state.sum;
    expect(told(there.events)).toEqual([
      { type: "parked", bay, answer: state.sum.answer, neat: true, right: 1, need: PARKING.need },
      { type: "ask", sum: next, shown: there.state.shown, first: false },
    ]);
    expect(next.text).not.toBe(state.sum.text);
    expect(there.state.asked).toEqual([state.sum.text, next.text]);
    expect(new Set(there.state.shown).size).toBe(bays.length);
    expect(there.state.shown).toContain(next.answer);
    expect(parkResult(there.state)).toEqual({ right: 1, need: PARKING.need, passed: false });
    expect(there.state.phase).toBe("drive");
  });

  it("waits until the kart has stood there a moment: not as it comes to rest, but soon after", () => {
    const state = begun();
    const here = put(state, inBay(answerBay(state)));
    const early = play(here, idle, PARKING.settle - 2 / FPS);
    expect(told(early.events)).toEqual([]);
    const soon = play(early.state, idle, 4 / FPS);
    expect(of(soon.events, "parked")).toHaveLength(1);
    expect(PARKING.settle).toBeGreaterThanOrEqual(0.5);
    expect(PARKING.settle).toBeLessThanOrEqual(1);
  });

  it("takes a kart as pulled up while it is only creeping, forwards or backwards, but not while it rolls", () => {
    const state = begun();
    const bay = answerBay(state);
    // A walking pace, and a little more than one.
    const creep = 0.8;
    const hand = (pace: number): Child => () => ({ steer: 0, throttle: pace / (KART.top * PARKING.gear), brake: 0 });
    const creeping = play(put(state, inBay(bay, { ahead: -1.5 }), creep), hand(creep), 1.5, saw("parked"));
    expect(of(creeping.events, "parked")).toHaveLength(1);
    expect(creeping.state.kart.speed).toBeCloseTo(creep, 6);
    const backing = play(put(state, inBay(bay, { ahead: 1.5 }), -creep), ({ kart }) => ({ steer: 0, throttle: 0, brake: kart.speed > -creep ? 1 : 0 }), 1.5, saw("parked"));
    expect(of(backing.events, "parked")).toHaveLength(1);
    expect(backing.state.kart.speed).toBeLessThan(0);
    const roll = 1.2;
    const rolling = play(put(state, inBay(bay, { ahead: -2.4 }), roll), hand(roll), 1.5);
    expect(rolling.state.kart.speed).toBeCloseTo(roll, 6);
    expect(Math.abs(rolling.state.kart.z - bays[bay].z)).toBeLessThan(HALF_DEPTH);
    expect(told(rolling.events)).toEqual([]);
  });

  it("takes a kart that the back of the bay is holding as pulled up, though the go pedal is still down", () => {
    const state = begun();
    const bay = answerBay(state);
    // Straight at the sign, and to one side of it, where the kart comes to rest between the sign and a post.
    for (const across of [0, 0.9]) {
      const driven = play(put(state, inBay(bay, { across, ahead: -1.5 }), 3), () => GO, 4, saw("parked", "slip"));
      expect(told(driven.events).map((event) => event.type), `${across}`).toEqual(["parked", "ask"]);
      expect(of(driven.events, "parked")[0].bay, `${across}`).toBe(bay);
      expect(driven.state.kart.touching, `${across}`).toBe(true);
      // The foot is still down: the kart is pushing on, and only the posts keep it where it is.
      expect(driven.state.kart.speed, `${across}`).toBeGreaterThan(PARKING.slow);
    }
  });

  it("counts a kart whose middle is over the bay: from the line across its open end to the line at its back, and from one side line to the other", () => {
    const state = begunWith((bay) => bay > 0 && bay < LAST);
    const bay = answerBay(state);
    const parkedAt = (spot: { across?: number; ahead?: number }) =>
      told(play(put(state, inBay(bay, spot)), idle, 2, undefined, FPS, OPEN).events).map((event) => (event.type === "parked" || event.type === "slip" ? `${event.type} ${event.bay}` : event.type));
    expect(parkedAt({ ahead: -HALF_DEPTH + 0.05 })).toEqual([`parked ${bay}`, "ask"]);
    expect(parkedAt({ ahead: -HALF_DEPTH - 0.05 })).toEqual([]);
    expect(parkedAt({ ahead: HALF_DEPTH - 0.05 })).toEqual([`parked ${bay}`, "ask"]);
    expect(parkedAt({ ahead: HALF_DEPTH + 0.05 })).toEqual([]);
    expect(parkedAt({ across: HALF_WIDTH - 0.05 })).toEqual([`parked ${bay}`, "ask"]);
    expect(parkedAt({ across: -HALF_WIDTH + 0.05 })).toEqual([`parked ${bay}`, "ask"]);
    // Over a side line is in the bay next door.
    expect(parkedAt({ across: HALF_WIDTH + 0.05 })).toEqual([`slip ${bay + 1}`]);
    expect(parkedAt({ across: -HALF_WIDTH - 0.05 })).toEqual([`slip ${bay - 1}`]);
  });

  it("counts a kart parked any way round: nose in, backed in, or right across the bay", () => {
    const state = begun();
    const bay = answerBay(state);
    for (const yaw of [NORTH, 0, EAST, -EAST, 2.2]) {
      const there = play(put(state, inBay(bay), 0, yaw), idle, 2);
      expect(of(there.events, "parked"), `${yaw}`).toHaveLength(1);
    }
  });

  it("calls it neatly parked when the kart is straight, in the middle and right inside: nose in or backed in", () => {
    const state = begun();
    const bay = answerBay(state);
    const neat = (spot: { across?: number; ahead?: number }, yaw: number) => of(play(put(state, inBay(bay, spot), 0, yaw), idle, 2).events, "parked")[0].neat;
    expect(neat({}, NORTH)).toBe(true);
    expect(neat({}, 0)).toBe(true);
    // Leaning a little is neat still, and more than a little is not: to either side, nose in or backed in.
    for (const way of [NORTH, 0]) {
      for (const side of [1, -1]) {
        expect(neat({}, way + side * (PARKING.neatLean - 0.02)), `${way} ${side}`).toBe(true);
        expect(neat({}, way + side * (PARKING.neatLean + 0.02)), `${way} ${side}`).toBe(false);
      }
    }
    expect(neat({}, EAST)).toBe(false);
    // Off the middle line a little, and more than a little.
    for (const side of [1, -1]) {
      expect(neat({ across: side * (PARKING.neatSide - 0.02) }, NORTH), `${side}`).toBe(true);
      expect(neat({ across: side * (PARKING.neatSide + 0.02) }, NORTH), `${side}`).toBe(false);
    }
    // Right inside, and with its tail still over the line.
    expect(neat({ ahead: -HALF_DEPTH + PARKING.neatIn + 0.02 }, NORTH)).toBe(true);
    expect(neat({ ahead: -HALF_DEPTH + PARKING.neatIn - 0.02 }, NORTH)).toBe(false);
    // Half a metre off the line is neat still, and so is a kart whose tail is only just inside.
    expect(neat({ across: 0.5 }, NORTH)).toBe(true);
    expect(neat({ ahead: -HALF_DEPTH + 1.2 }, NORTH)).toBe(true);
    expect(PARKING.neatLean).toBeGreaterThan(0.2);
    expect(PARKING.neatLean).toBeLessThan(0.5);
    expect(PARKING.neatSide).toBeLessThan(HALF_WIDTH - KART.radius + 0.2);
    expect(PARKING.neatIn).toBeGreaterThanOrEqual(KART.radius);
  });

  it("makes nothing of a kart that stops in a bay only to back out again", () => {
    const state = begun();
    const turning = play(put(state, inBay(otherBay(state), { ahead: -1.5 }), 5), () => BRAKE, 3, (now) => now.kart.speed <= -KART.reverseTop);
    expect(turning.state.kart.speed).toBe(-KART.reverseTop);
    expect(told(turning.events)).toEqual([]);
  });

  it("never puts the next answer on the sign of the bay the kart has just parked in, and puts it on any of the others", () => {
    const next = new Map<number, Set<number>>();
    for (let seed = 1; seed <= 120; seed++) {
      const state = begun(1 + (seed % 3), seed);
      const bay = answerBay(state);
      const there = parkIn(state, bay);
      expect(answerBay(there.state), `seed ${seed}`).not.toBe(bay);
      next.set(bay, (next.get(bay) ?? new Set()).add(answerBay(there.state)));
    }
    expect(next.size).toBe(bays.length);
    for (const [bay, others] of next) expect(others.size, `bay ${bay}`).toBe(bays.length - 1);
  });
});

describe("parking in another bay", () => {
  it("is met with the number on its sign, and nothing lost: the same sum is still to be parked at", () => {
    const state = begun(1, 11);
    const wrong = otherBay(state);
    const there = parkIn(state, wrong);
    expect(told(there.events)).toEqual([{ type: "slip", bay: wrong, chosen: state.shown[wrong], slips: 1 }]);
    expect(there.state.sum).toEqual(state.sum);
    expect(there.state.shown).toEqual(state.shown);
    expect(there.state.tried).toEqual([state.shown[wrong]]);
    expect(parkResult(there.state)).toEqual({ right: 0, need: PARKING.need, passed: false });
    // And from there the kart can be taken to the right bay like any other.
    const after = parkIn(out(there.state), answerBay(state));
    expect(of(after.events, "parked")).toHaveLength(1);
  });

  it("is said once for a stop: nothing more for staying there, or for moving on a little and stopping again", () => {
    const state = begun(1, 11);
    const wrong = otherBay(state);
    const here = play(put(state, inBay(wrong, { ahead: -1.5 })), idle, 2, saw("slip"));
    expect(of(here.events, "slip")).toHaveLength(1);
    const stayed = play(here.state, idle, 6);
    expect(told(stayed.events)).toEqual([]);
    const nudged = play(stayed.state, () => GO, 0.3);
    const again = play(nudged.state, ({ kart }) => (kart.speed > 0 ? BRAKE : IDLE), 3);
    expect(again.state.kart.z).toBeLessThan(here.state.kart.z - 0.3);
    expect(again.state.kart.z).toBeGreaterThan(CAR_PARK.back);
    expect(again.state.kart.speed).toBe(0);
    expect(told([...nudged.events, ...again.events])).toEqual([]);
    expect(again.state.slips).toBe(1);
  });

  it("is said again for coming back to it after driving out, and its number is marked once all the same", () => {
    const state = begun(1, 11);
    const wrong = otherBay(state);
    const there = parkIn(state, wrong);
    const back = parkIn(out(there.state), wrong);
    expect(told(back.events)).toEqual([{ type: "slip", bay: wrong, chosen: state.shown[wrong], slips: 2 }, { type: "glow" }]);
    expect(back.state.tried).toEqual([state.shown[wrong]]);
  });

  it("is not said of the bay a kart has just parked in rightly, while it is still standing there with the next sum asked", () => {
    const state = begun(1, 11);
    const there = parkIn(state, answerBay(state));
    const stayed = play(there.state, idle, 6);
    expect(told(stayed.events)).toEqual([]);
    expect(stayed.state.slips).toBe(0);
    expect(stayed.state.tried).toEqual([]);
  });
});

describe("help with a sum", () => {
  it("is none at first: every bay looks like every other", () => {
    const state = begun(1, 11);
    for (const bay of bays.keys()) expect(bayLook(state, bay), `bay ${bay}`).toBe("plain");
  });

  it("marks a bay whose number has been parked at, from the first", () => {
    const state = begun(1, 11);
    const wrong = otherBay(state);
    const there = parkIn(state, wrong);
    for (const bay of bays.keys()) expect(bayLook(there.state, bay), `bay ${bay}`).toBe(bay === wrong ? "tried" : "plain");
  });

  it("lights up the right bay after two slips", () => {
    const state = begun(1, 11);
    const one = parkIn(state, otherBay(state, 1));
    expect(of(one.events, "glow")).toEqual([]);
    const two = parkIn(out(one.state), otherBay(state, 3));
    expect(told(two.events)).toEqual([{ type: "slip", bay: otherBay(state, 3), chosen: state.shown[otherBay(state, 3)], slips: 2 }, { type: "glow" }]);
    expect(bayLook(two.state, answerBay(state))).toBe("glow");
    expect(bayLook(two.state, otherBay(state, 1))).toBe("tried");
    expect(bayLook(two.state, otherBay(state, 3))).toBe("tried");
    expect(bayLook(two.state, otherBay(state, 2))).toBe("plain");
    expect(PARKING.glowAfter).toBe(2);
    // A third slip brings nothing new.
    const three = parkIn(out(two.state), otherBay(state, 2));
    expect(told(three.events)).toEqual([{ type: "slip", bay: otherBay(state, 2), chosen: state.shown[otherBay(state, 2)], slips: 3 }]);
  });

  it("comes by itself to a child who has not parked anywhere for a long while", () => {
    const state = begun(1, 11);
    const early = play(state, idle, PARKING.glowTime - 1);
    expect(told(early.events)).toEqual([]);
    expect(bayLook(early.state, answerBay(state))).toBe("plain");
    const lit = play(early.state, idle, 2);
    expect(told(lit.events)).toEqual([{ type: "glow" }]);
    expect(bayLook(lit.state, answerBay(state))).toBe("glow");
    expect(PARKING.glowTime).toBe(25);
    // And is told of once, however the two ways to it fall together.
    const slips = parkIn(out(parkIn(lit.state, otherBay(state, 1)).state), otherBay(state, 3));
    expect(of(slips.events, "glow")).toEqual([]);
  });

  it("does not come to a kart that is on its way: the time counts only while it stands or drives away from the bay", () => {
    const state = begun(1, 11);
    const bay = bays[answerBay(state)];
    /** The kart so far in front of the bay, facing it or turned away, at full pace: put back there again and again. */
    const spell = (yaw: number) => {
      let s = state;
      const seen: string[] = [];
      for (let i = 0; i < (PARKING.glowTime + 5) * 10; i++) {
        const on = tickPark({ ...s, kart: { ...s.kart, x: bay.x, z: bay.z + 25, yaw, speed: 6 } }, s.time + 0.1, GO, OPEN);
        s = on.state;
        seen.push(...told(on.events).map((event) => event.type));
      }
      return seen;
    };
    expect(spell(NORTH)).toEqual([]);
    expect(spell(0)).toEqual(["glow"]);
  });

  it("is cleared away once the kart is parked rightly, and its long while begins again", () => {
    const state = begun(1, 11);
    const waited = play(state, idle, PARKING.glowTime + 1);
    const slipped = parkIn(waited.state, otherBay(state, 1));
    const there = parkIn(out(slipped.state), answerBay(state));
    expect(of(there.events, "parked")).toHaveLength(1);
    for (const bay of bays.keys()) expect(bayLook(there.state, bay), `bay ${bay}`).toBe("plain");
    expect(there.state.slips).toBe(0);
    expect(there.state.tried).toEqual([]);
    const on = play(there.state, idle, PARKING.glowTime - 1);
    expect(told(on.events)).toEqual([]);
    expect(told(play(on.state, idle, 2).events)).toEqual([{ type: "glow" }]);
  });
});

describe("a whole game of Park It!", () => {
  it("is three sums parked at: a child who works them out and can park is done in three, in every round", () => {
    for (const round of [1, 2, 3]) {
      const game = play(startPark(round, 21, 0, CANYON_PARK), parker(), 120, finished);
      expect(game.state.phase, `round ${round}`).toBe("done");
      const events = told(game.events);
      expect(events.map((event) => event.type), `round ${round}`).toEqual(["ask", "parked", "ask", "parked", "ask", "parked", "finish", "done"]);
      expect(of(events, "ask").map((event) => event.first)).toEqual([true, false, false]);
      expect(of(events, "parked").map((event) => event.right)).toEqual([1, 2, 3]);
      expect(of(events, "parked").map((event) => event.answer)).toEqual(of(events, "ask").map((event) => event.sum.answer));
      of(events, "parked").forEach((event, i) => expect(of(events, "ask")[i].shown[event.bay]).toBe(event.answer));
      expect(events[events.length - 1]).toEqual({ type: "done", passed: true });
      expect(parkResult(game.state)).toEqual({ right: PARKING.need, need: PARKING.need, passed: true });
    }
  });

  it("can be driven: from any bay to any other, backing out and driving in", () => {
    const moves = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const game = play(startPark(1 + (seed % 3), seed, 0, CANYON_PARK), parker(), 120, finished);
      expect(game.state.phase, `seed ${seed}`).toBe("done");
      expect(of(game.events, "slip"), `seed ${seed}`).toEqual([]);
      const parked = of(game.events, "parked").map((event) => event.bay);
      for (let i = 1; i < parked.length; i++) moves.add(`${parked[i - 1]} to ${parked[i]}`);
    }
    // Twenty ways from one bay to another, and sixty moves to find them in.
    expect(moves.size).toBeGreaterThanOrEqual(15);
  });

  it("never asks the same sum twice", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const asked = sumsOf(1 + (seed % 3), seed);
      expect(new Set(asked).size, `seed ${seed}`).toBe(PARKING.need);
    }
  });

  it("keeps every sum it has asked, in the order they were asked", () => {
    let state = begun(2, 5);
    const asked = [state.sum.text];
    for (let parked = 1; parked < PARKING.need; parked++) {
      state = parkIn(out(state), answerBay(state)).state;
      asked.push(state.sum.text);
      expect(state.asked).toEqual(asked);
    }
  });

  it("goes on to sums of its own in every game: the second sum is not the same from one game to the next", () => {
    for (const round of [1, 2, 3]) {
      const second = new Set<string>();
      for (let seed = 1; seed <= 30; seed++) second.add(sumsOf(round, seed)[1]);
      expect(second.size, `round ${round}`).toBeGreaterThan(15);
    }
  });

  it("is not passed until the last sum is parked at", () => {
    let state = begun(1, 11);
    for (let parked = 1; parked < PARKING.need; parked++) {
      state = parkIn(out(state), answerBay(state)).state;
      expect(parkResult(state)).toEqual({ right: parked, need: PARKING.need, passed: false });
      expect(state.phase).toBe("drive");
    }
    const bay = answerBay(state);
    const last = parkIn(out(state), bay);
    expect(told(last.events)).toEqual([{ type: "parked", bay, answer: state.sum.answer, neat: true, right: PARKING.need, need: PARKING.need }, { type: "finish" }]);
    expect(last.state.phase).toBe("finish");
    expect(parkResult(last.state).passed).toBe(true);
  });

  it("gives the finish a moment to be cheered, with the kart left where it is parked, and is then done for good", () => {
    let state = begun(1, 11);
    for (let parked = 0; parked < PARKING.need; parked++) state = parkIn(out(state), answerBay(state)).state;
    expect(state.phase).toBe("finish");
    for (const bay of bays.keys()) expect(bayLook(state, bay), `bay ${bay}`).toBe("plain");
    const spot = { x: state.kart.x, z: state.kart.z };
    const cheered = play(state, () => BRAKE, PARKING.cheer - 0.1);
    expect(told(cheered.events)).toEqual([]);
    expect(cheered.state.phase).toBe("finish");
    expect(Math.hypot(cheered.state.kart.x - spot.x, cheered.state.kart.z - spot.z)).toBeLessThan(0.05);
    expect(cheered.state.kart.speed).toBe(0);
    const over = play(cheered.state, () => BRAKE, 0.2);
    expect(told(over.events)).toEqual([{ type: "done", passed: true }]);
    expect(over.state.phase).toBe("done");
    const after = play(over.state, () => GO, 3);
    expect(after.events).toEqual([]);
    expect(after.state.kart).toEqual(over.state.kart);
    expect(after.state.phase).toBe("done");
    expect(PARKING.cheer).toBeGreaterThanOrEqual(2);
    expect(PARKING.cheer).toBeLessThanOrEqual(4);
  });

  it("lets a kart that was still creeping as it parked for the last time roll to a stop", () => {
    let state = begun(1, 11);
    for (let parked = 1; parked < PARKING.need; parked++) state = parkIn(out(state), answerBay(state)).state;
    const creep = 0.7;
    const hand: Child = () => ({ steer: 0, throttle: creep / (KART.top * PARKING.gear), brake: 0 });
    const last = play(put(out(state), inBay(answerBay(state), { ahead: -1.5 }), creep), hand, 2, saw("finish"));
    expect(last.state.phase).toBe("finish");
    expect(last.state.kart.speed).toBeGreaterThan(0.3);
    expect(play(last.state, hand, 0.5).state.kart.speed).toBe(0);
  });

  it("can be finished by a child who cannot do the sums: parking in one bay after another along the row gets there", () => {
    for (const round of [1, 2, 3]) {
      let state = begun(round, 33);
      const events: ParkEvent[] = [];
      for (let stop = 0; stop < 40 && state.phase === "drive"; stop++) {
        const there = parkIn(out(state), stop % bays.length);
        state = there.state;
        events.push(...there.events);
      }
      expect(state.phase, `round ${round}`).toBe("finish");
      expect(of(events, "parked"), `round ${round}`).toHaveLength(PARKING.need);
      expect(of(events, "slip").length, `round ${round}`).toBeGreaterThan(0);
    }
  });

  it("waits for as long as a child likes: nothing is lost by waiting, and nothing happens but the help", () => {
    const state = begun(1, 11);
    const waited = play(state, idle, 600);
    expect(told(waited.events)).toEqual([{ type: "glow" }]);
    expect(waited.state.phase).toBe("drive");
    expect(waited.state.sum).toEqual(state.sum);
    expect(waited.state.kart).toEqual(state.kart);
  });

  it("is the same game for the same seed, and another for another", () => {
    const game = (seed: number) => play(startPark(2, seed, 0, CANYON_PARK), parker(), 120, finished);
    expect(game(4).events).toEqual(game(4).events);
    expect(game(4).state).toEqual(game(4).state);
    const sums = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => of(game(seed).events, "ask").map((event) => `${event.sum.text}: ${event.shown.join(" ")}`).join("; ")));
    expect(sums.size).toBe(8);
  });
});

describe("time in Park It!", () => {
  it("is the same drive on a slow phone: where the kart gets to depends on how long it has been, not on how many frames", () => {
    const hand: KartInput = { steer: -0.4, throttle: 1, brake: 0 };
    const smooth = play(begun(), () => hand, 1.2, undefined, 60);
    for (const fps of [30, 20, 15]) {
      const slow = play(begun(), () => hand, 1.2, undefined, fps);
      expect(slow.state.time, `${fps}`).toBeCloseTo(smooth.state.time, 6);
      expect(slow.state.kart.x, `${fps}`).toBeCloseTo(smooth.state.kart.x, 3);
      expect(slow.state.kart.z, `${fps}`).toBeCloseTo(smooth.state.kart.z, 3);
      expect(slow.state.kart.yaw, `${fps}`).toBeCloseTo(smooth.state.kart.yaw, 4);
    }
  });

  it("is the same game on a slow phone: a child who can park parks at the same sums", () => {
    const smooth = play(startPark(2, 9, 0, CANYON_PARK), parker(), 120, finished, 60);
    const slow = play(startPark(2, 9, 0, CANYON_PARK), parker(), 120, finished, 20);
    expect(slow.state.phase).toBe("done");
    const plain = (events: ParkEvent[]) => told(events).map((event) => (event.type === "parked" ? { ...event, neat: true } : event));
    expect(plain(slow.events)).toEqual(plain(smooth.events));
    expect(Math.abs(slow.seconds - smooth.seconds)).toBeLessThan(1.5);
  });

  it("does not leap ahead after a long pause: the kart drives on from where it was, and the long while of a sum is not used up", () => {
    const rolling = play(begun(1, 11), () => GO, 0.6).state;
    const paused = tickPark(rolling, rolling.time + 300, GO, CANYON_PARK);
    const moved = Math.hypot(paused.state.kart.x - rolling.kart.x, paused.state.kart.z - rolling.kart.z);
    expect(moved).toBeLessThan(KART.top * PARKING.gear * 0.1 + 0.01);
    expect(moved).toBeGreaterThan(0.3);
    expect(paused.state.time).toBe(rolling.time + 300);
    expect(told(paused.events)).toEqual([]);
    expect(bayLook(paused.state, answerBay(rolling))).toBe("plain");
  });

  it("plays the same whenever it is begun: the first moment of a game started late in the day is as short as any other", () => {
    const late = tickPark(startPark(2, 9, 5000, CANYON_PARK), 5000 + 1 / FPS, GO, CANYON_PARK);
    expect(late.state.kart.speed).toBeCloseTo(KART.accel / FPS, 6);
    expect(late.state.time).toBe(5000 + 1 / FPS);
  });

  it("stands still for no time at all, and for time that runs backwards", () => {
    const rolling = play(begun(1, 11), () => GO, 0.6).state;
    const same = tickPark(rolling, rolling.time, GO, CANYON_PARK);
    expect(same.state).toEqual(rolling);
    expect(same.events).toEqual([]);
    const back = tickPark(rolling, rolling.time - 5, GO, CANYON_PARK);
    expect(back.state.kart).toEqual(rolling.kart);
    expect(back.events).toEqual([]);
  });

  it("does not forget how long a kart has stood in a bay for a moment of no time", () => {
    const state = begun();
    const waiting = play(put(state, inBay(answerBay(state))), idle, PARKING.settle / 2).state;
    expect(waiting.still).toBeGreaterThan(0.2);
    expect(tickPark(waiting, waiting.time, IDLE, CANYON_PARK).state).toEqual(waiting);
    expect(tickPark(waiting, waiting.time - 5, IDLE, CANYON_PARK).state.still).toBe(waiting.still);
    // And it goes on counting from there.
    const on = play(waiting, idle, PARKING.settle / 2 + 2 / FPS);
    expect(of(on.events, "parked")).toHaveLength(1);
  });
});

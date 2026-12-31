import { describe, expect, it } from "vitest";
import { COMPASS, MAIN_POINTS, turned, type CompassPoint } from "@/game/world/compass";
import { MAILBOXES, POST } from "@/game/world/canyon/layout";
import { MAILBOX_ROOM } from "@/game/world/canyon/sites";
import { CANYON_POST, CANYON_ROADS } from "./canyonDriving";
import { IDLE, KART, parkedKart, stepKart, wrapYaw, type KartInput, type KartWorld } from "./kart";
import { PARCELS, houseLook, postGuide, postResult, startPost, tickPost, type PostCourse, type PostEvent, type PostState } from "./parcelPost";

const FPS = 60;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
const BRAKE: KartInput = { steer: 0, throttle: 0, brake: 1 };

/** A flat yard with nothing in it but eight mailboxes, forty metres out from the middle at the eight points of the compass. */
const FLAT: KartWorld = { support: () => 0, ground: () => 0, surface: () => "road", deepWater: -1, obstacles: [] };
const OUT = 40;
const YARD: PostCourse = {
  world: FLAT,
  start: { x: 0, z: 0, yaw: 0 },
  houses: COMPASS.map((point, i) => ({ point, x: Math.sin((i * Math.PI) / 4) * OUT, z: -Math.cos((i * Math.PI) / 4) * OUT })),
};

/** The same yard with a fence of posts across it, too tight to drive through, between the middle and the north house. */
const FENCE = Array.from({ length: 26 }, (_, i) => ({ x: -15 + i * 1.2, z: -20, reach: 0.4 }));
const FENCED: PostCourse = { ...YARD, world: { ...FLAT, obstacles: FENCE } };

/** Whoever is playing: what they do with the wheel and the pedals, given the game as it stands. */
type Child = (state: PostState) => KartInput;

const idle: Child = () => IDLE;

interface Played {
  state: PostState;
  events: PostEvent[];
  seconds: number;
}

/** Plays a game on, a frame at a time, for so long or until something happens. */
function play(
  from: PostState,
  child: Child,
  limit: number,
  until: (state: PostState, events: PostEvent[]) => boolean = () => false,
  course: PostCourse = YARD,
  fps = FPS,
): Played {
  let state = from;
  const events: PostEvent[] = [];
  let frames = 0;
  const most = Math.round(limit * fps);
  while (frames < most) {
    const tick = tickPost(state, state.time + 1 / fps, child(state), course);
    state = tick.state;
    events.push(...tick.events);
    frames++;
    if (until(state, tick.events)) break;
  }
  return { state, events, seconds: frames / fps };
}

const saw =
  (...types: PostEvent["type"][]) =>
  (_: PostState, events: PostEvent[]) =>
    events.some((event) => types.includes(event.type));
const of = <T extends PostEvent["type"]>(events: PostEvent[], type: T) => events.filter((event): event is Extract<PostEvent, { type: T }> => event.type === type);
/** Everything that happened but the sounds of the kart. */
const told = (events: PostEvent[]) => events.filter((event) => event.type !== "kart");

/** A game that has just begun: the first parcel has been handed over, and nothing has been touched. */
const begun = (round = 1, seed = 7, course: PostCourse = YARD): PostState => tickPost(startPost(round, seed, 0, course), 1 / FPS, IDLE, course).state;

const boxOf = (point: CompassPoint, course: PostCourse = YARD) => course.houses.find((house) => house.point === point)!;
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** A child who drives straight for a spot, and pulls up a little short of it. */
function towards(spot: { x: number; z: number }, short = 3): Child {
  return ({ kart }) => {
    const gap = apart(spot, kart);
    if (gap <= short) return { steer: 0, throttle: 0, brake: kart.speed > 0 ? 1 : 0 };
    // Steering to the right turns the kart the way its heading falls.
    const off = wrapYaw(Math.atan2(spot.x - kart.x, spot.z - kart.z) - kart.yaw);
    const steer = Math.max(-1, Math.min(1, -2 * off));
    const tooFast = (kart.speed * kart.speed) / (2 * KART.brake) > gap - short;
    return { steer, throttle: tooFast ? 0 : Math.abs(off) > 1 ? 0.4 : 1, brake: tooFast ? 1 : 0 };
  };
}

/** A child who waits for the arrow and drives the way it points, slowing for the turns it makes, and pulls up by the mailbox. */
const following =
  (course: PostCourse = YARD): Child =>
  (state) => {
    const guide = postGuide(state, course);
    if (!guide) return IDLE;
    const { kart } = state;
    if (guide.distance <= 3) return { steer: 0, throttle: 0, brake: kart.speed > 0 ? 1 : 0 };
    const off = wrapYaw(guide.yaw - kart.yaw);
    const steer = Math.max(-1, Math.min(1, -2 * off));
    const careful = Math.abs(off) > 0.6 ? 3 : 9;
    const tooFast = (kart.speed * kart.speed) / (2 * KART.brake) > guide.distance - 3;
    return { steer, throttle: kart.speed < careful && !tooFast ? 1 : 0, brake: kart.speed > careful + 2 || tooFast ? 1 : 0 };
  };

/** A child who knows the compass: straight to the house the parcel is for. */
const knowing =
  (course: PostCourse = YARD): Child =>
  (state) =>
    towards(boxOf(state.clue.house, course))(state);

/** The kart driven to a house and pulled up at its mailbox, until the game makes something of it. */
function pullUpAt(state: PostState, point: CompassPoint, course: PostCourse = YARD): Played {
  return play(state, towards(boxOf(point, course)), 40, saw("delivered", "other"), course);
}

/** The same game with the kart somewhere else, as if it had just got there. */
function put(state: PostState, spot: { x: number; z: number }, speed = 0, yaw = 0, course: PostCourse = YARD): PostState {
  return { ...state, kart: { ...parkedKart({ ...spot, yaw }, course.world), speed }, still: 0, spent: null };
}

/** A spot so far short of a mailbox, on the side of the middle of the yard. */
function shortOf(point: CompassPoint, by: number): { x: number; z: number } {
  const box = boxOf(point);
  return { x: box.x * (1 - by / OUT), z: box.z * (1 - by / OUT) };
}

/** A house the parcel is not for: so many points round the compass from the one it is for. */
const another = (state: PostState, round = 4): CompassPoint => COMPASS[(COMPASS.indexOf(state.clue.house) + round) % COMPASS.length];

describe("the post round of Turbo Canyon, as Parcel Post is played on it", () => {
  it("has a mailbox to pull up at for every house, named by the point of the compass its house stands at", () => {
    expect(CANYON_POST.houses.map((house) => house.point)).toEqual([...COMPASS]);
    CANYON_POST.houses.forEach((house, i) => {
      expect({ x: house.x, z: house.z }).toEqual({ x: MAILBOXES[i].x, z: MAILBOXES[i].z });
      expect(MAILBOXES[i].point).toBe(house.point);
    });
    expect(CANYON_POST.world).toBe(CANYON_ROADS);
  });

  it("starts the kart in front of the post office door, pointing away from it, on level ground with room all round", () => {
    const { start } = CANYON_POST;
    // The door is in the south wall.
    expect(start.x).toBeCloseTo(POST.x, 6);
    expect(start.z - POST.z - POST.radius).toBeGreaterThan(2.5);
    expect(start.z - POST.z - POST.radius).toBeLessThan(8);
    expect(start.yaw).toBe(0);
    for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) {
      expect(CANYON_ROADS.support(start.x + dx, start.z + dz)).toBeCloseTo(CANYON_ROADS.support(start.x, start.z), 6);
    }
    for (const thing of CANYON_ROADS.obstacles) expect(apart(thing, start) - thing.reach - KART.radius, `${thing.x}, ${thing.z}`).toBeGreaterThan(1.2);
    // And out of reach of every mailbox: a kart that has not moved has not pulled up anywhere.
    for (const house of CANYON_POST.houses) expect(apart(house, start), house.point).toBeGreaterThan(PARCELS.reach + 10);
  });

  it("counts a kart as at a mailbox only on the ground kept clear for it, and never at two at once", () => {
    expect(PARCELS.reach).toBeLessThanOrEqual(MAILBOX_ROOM);
    for (const [i, a] of CANYON_POST.houses.entries()) {
      for (const b of CANYON_POST.houses.slice(i + 1)) expect(apart(a, b), `${a.point} and ${b.point}`).toBeGreaterThan(2 * PARCELS.reach + 10);
    }
  });

  it("has standing room for a kart beside every mailbox, well within its reach", () => {
    for (const house of CANYON_POST.houses) {
      let room = 0;
      for (let k = 0; k < 24; k++) {
        const spot = { x: house.x + Math.sin((k * Math.PI) / 12) * 3, z: house.z + Math.cos((k * Math.PI) / 12) * 3 };
        const level = Math.abs(CANYON_ROADS.support(spot.x, spot.z) - CANYON_ROADS.support(house.x, house.z)) < 0.05;
        if (level && CANYON_ROADS.obstacles.every((thing) => apart(thing, spot) > thing.reach + KART.radius + 0.3)) room++;
      }
      // A good third of the ring round it at the least: the house itself stands behind.
      expect(room, house.point).toBeGreaterThanOrEqual(9);
    }
  });
});

describe("the start of Parcel Post", () => {
  it("stands the kart where the course says, with nothing delivered yet", () => {
    const state = startPost(1, 7, 0, YARD);
    expect(state.phase).toBe("drive");
    expect(state.kart).toEqual(parkedKart(YARD.start, FLAT));
    expect(postResult(state)).toEqual({ right: 0, need: PARCELS.need, passed: false });
    expect(PARCELS.need).toBe(3);
    const real = startPost(1, 7, 0, CANYON_POST);
    expect(real.kart).toEqual(parkedKart(CANYON_POST.start, CANYON_ROADS));
  });

  it("hands over the first parcel as the game begins, and only then", () => {
    const first = tickPost(startPost(2, 7, 0, YARD), 1 / FPS, IDLE, YARD);
    expect(told(first.events)).toEqual([{ type: "ask", clue: first.state.clue, parcel: 1, first: true }]);
    expect(first.state.asked).toEqual([first.state.clue.house]);
    const second = tickPost(first.state, 2 / FPS, IDLE, YARD);
    expect(told(second.events)).toEqual([]);
  });

  it("asks only for north, east, south and west in the first round, each about as often as another, and names the house", () => {
    const count = new Map<CompassPoint, number>();
    for (let seed = 1; seed <= 400; seed++) {
      const { clue } = startPost(1, seed, 0, YARD);
      expect(clue.turn, `seed ${seed}`).toBeNull();
      count.set(clue.house, (count.get(clue.house) ?? 0) + 1);
    }
    expect([...count.keys()].sort()).toEqual([...MAIN_POINTS].sort());
    for (const point of MAIN_POINTS) expect(count.get(point), point).toBeGreaterThan(70);
  });

  it("asks for any of the eight houses in the second round, the ones in between as well, and names the house", () => {
    const count = new Map<CompassPoint, number>();
    for (let seed = 1; seed <= 800; seed++) {
      const { clue } = startPost(2, seed, 0, YARD);
      expect(clue.turn, `seed ${seed}`).toBeNull();
      count.set(clue.house, (count.get(clue.house) ?? 0) + 1);
    }
    for (const point of COMPASS) expect(count.get(point) ?? 0, point).toBeGreaterThan(70);
  });

  it("gives a turn to work out in the third round, which leads to the house: one, two or three quarters, clockwise or anticlockwise, from any point", () => {
    const houses = new Set<CompassPoint>();
    const from = new Set<CompassPoint>();
    const turns = new Map<string, number>();
    for (let seed = 1; seed <= 600; seed++) {
      const { clue } = startPost(3, seed, 0, YARD);
      const turn = clue.turn!;
      expect(turn, `seed ${seed}`).not.toBeNull();
      expect([1, 2, 3]).toContain(turn.quarters);
      expect(turned(turn.from, turn.quarters, turn.clockwise), `seed ${seed}`).toBe(clue.house);
      houses.add(clue.house);
      from.add(turn.from);
      const key = `${turn.quarters} ${turn.clockwise ? "clockwise" : "anticlockwise"}`;
      turns.set(key, (turns.get(key) ?? 0) + 1);
    }
    expect(houses.size).toBe(8);
    expect(from.size).toBe(8);
    expect(turns.size).toBe(6);
    for (const [key, times] of turns) expect(times, key).toBeGreaterThan(60);
  });

  it("plays a round there is none of like the nearest there is", () => {
    expect(startPost(0, 5, 0, YARD).round).toBe(1);
    expect(startPost(-3, 5, 0, YARD)).toEqual(startPost(1, 5, 0, YARD));
    expect(startPost(9, 5, 0, YARD).round).toBe(3);
    expect(startPost(9, 5, 0, YARD)).toEqual(startPost(3, 5, 0, YARD));
  });
});

describe("driving with a parcel", () => {
  it("leaves the kart to the child: it goes just as a kart goes by itself, as fast as it can", () => {
    const hand: KartInput = { steer: 0.6, throttle: 1, brake: 0 };
    const game = play(begun(), () => hand, 2);
    let kart = begun().kart;
    for (let frame = 0; frame < 2 * FPS; frame++) kart = stepKart(kart, hand, 1 / FPS, FLAT).kart;
    expect(game.state.kart.x).toBeCloseTo(kart.x, 6);
    expect(game.state.kart.z).toBeCloseTo(kart.z, 6);
    expect(game.state.kart.yaw).toBeCloseTo(kart.yaw, 6);
    expect(game.state.kart.speed).toBeCloseTo(kart.speed, 6);
    expect(Math.hypot(kart.x, kart.z)).toBeGreaterThan(10);
    const flatOut = play(begun(), () => GO, 4);
    expect(flatOut.state.kart.speed).toBe(KART.top);
  });

  it("passes on what happens to the kart, for the sound of it", () => {
    const wall: PostCourse = { ...YARD, world: { ...FLAT, obstacles: [{ x: 0, z: 12, reach: 1 }] } };
    const game = play(begun(1, 7, wall), () => GO, 3, saw("kart"), wall);
    const bumps = of(game.events, "kart");
    expect(bumps).toHaveLength(1);
    expect(bumps[0].event.type).toBe("bump");
  });

  it("makes nothing of driving past a mailbox without pulling up, however close", () => {
    const state = begun();
    for (const point of COMPASS) {
      const box = boxOf(point);
      // Straight through the reach of the mailbox, a metre to one side of it, at a steady roll.
      const through = play(put(state, { x: box.x + 1, z: box.z - 12 }, 4), () => ({ steer: 0, throttle: 4 / KART.top, brake: 0 }), 6);
      expect(through.state.kart.z - box.z, point).toBeGreaterThan(PARCELS.reach);
      expect(told(through.events), point).toEqual([]);
    }
  });

  it("makes nothing of driving straight past a mailbox after standing somewhere else for a while", () => {
    const waited = play(begun(), idle, 3).state;
    // Due south from the middle of the yard, right over the ground of the south mailbox, flat out.
    const past = play(waited, () => GO, 6);
    expect(past.state.kart.x).toBeCloseTo(0, 6);
    expect(past.state.kart.z).toBeGreaterThan(boxOf("south").z + PARCELS.reach);
    expect(told(past.events)).toEqual([]);
  });

  it("makes nothing of pulling up away from every mailbox", () => {
    const stopped = play(play(begun(), () => GO, 1.2).state, ({ kart }) => (kart.speed > 0 ? BRAKE : IDLE), 1);
    expect(stopped.state.kart.speed).toBe(0);
    for (const house of YARD.houses) expect(apart(house, stopped.state.kart)).toBeGreaterThan(PARCELS.reach);
    const waited = play(stopped.state, idle, 5);
    expect(told([...stopped.events, ...waited.events])).toEqual([]);
  });
});

describe("handing a parcel over", () => {
  it("is done by pulling up beside the mailbox of its house: it is said so and counted, and the next parcel is handed over", () => {
    const state = begun(2, 11);
    const first = state.clue.house;
    const there = pullUpAt(state, first);
    expect(apart(there.state.kart, boxOf(first))).toBeLessThanOrEqual(PARCELS.reach);
    expect(Math.abs(there.state.kart.speed)).toBeLessThan(PARCELS.slow);
    const next = there.state.clue;
    expect(told(there.events)).toEqual([
      { type: "delivered", house: first, right: 1, need: PARCELS.need },
      { type: "ask", clue: next, parcel: 2, first: false },
    ]);
    expect(next.house).not.toBe(first);
    expect(there.state.asked).toEqual([first, next.house]);
    expect(postResult(there.state)).toEqual({ right: 1, need: PARCELS.need, passed: false });
    expect(there.state.phase).toBe("drive");
  });

  it("waits until the kart has stood there a moment: not as it comes to rest, but soon after", () => {
    const state = begun();
    const here = put(state, shortOf(state.clue.house, 3));
    const early = play(here, idle, PARCELS.settle - 2 / FPS);
    expect(told(early.events)).toEqual([]);
    const soon = play(early.state, idle, 4 / FPS);
    expect(of(soon.events, "delivered")).toHaveLength(1);
    expect(PARCELS.settle).toBeGreaterThanOrEqual(0.5);
    expect(PARCELS.settle).toBeLessThanOrEqual(1);
  });

  it("takes a kart as pulled up while it is only creeping, forwards or backwards, but not while it rolls", () => {
    const state = begun();
    const box = boxOf(state.clue.house);
    // Side on to the mailbox, so that a metre or two either way is neither here nor there.
    const beside = { x: box.x + 2, z: box.z - 1 };
    const creep = PARCELS.slow - 0.2;
    const creeping = play(put(state, beside, creep), () => ({ steer: 0, throttle: creep / KART.top, brake: 0 }), 1.5, saw("delivered"));
    expect(of(creeping.events, "delivered")).toHaveLength(1);
    expect(creeping.state.kart.speed).toBeCloseTo(creep, 6);
    const backing = play(put(state, beside, -creep), ({ kart }) => ({ steer: 0, throttle: 0, brake: kart.speed > -creep ? 1 : 0 }), 1.5, saw("delivered"));
    expect(of(backing.events, "delivered")).toHaveLength(1);
    expect(backing.state.kart.speed).toBeLessThan(0);
    const roll = PARCELS.slow + 0.2;
    const rolling = play(put(state, beside, roll), () => ({ steer: 0, throttle: roll / KART.top, brake: 0 }), 1.5);
    expect(rolling.state.kart.speed).toBeCloseTo(roll, 6);
    expect(apart(rolling.state.kart, box)).toBeLessThan(PARCELS.reach);
    expect(told(rolling.events)).toEqual([]);
  });

  it("reaches as far round the mailbox as its reach, and no further", () => {
    const state = begun();
    const inside = play(put(state, shortOf(state.clue.house, PARCELS.reach - 0.05)), idle, 2);
    expect(of(inside.events, "delivered")).toHaveLength(1);
    const outside = play(put(state, shortOf(state.clue.house, PARCELS.reach + 0.05)), idle, 2);
    expect(told(outside.events)).toEqual([]);
    expect(PARCELS.reach).toBeGreaterThanOrEqual(5);
  });

  it("makes nothing of a kart that stops only to turn round: brake held until it backs away is no pulling up", () => {
    const state = begun();
    const box = boxOf(another(state));
    const turning = play(put(state, { x: box.x + 2, z: box.z - 3 }, 6), () => BRAKE, 3, (now) => now.kart.speed <= -KART.reverseTop);
    expect(turning.state.kart.speed).toBe(-KART.reverseTop);
    expect(told(turning.events)).toEqual([]);
    // Nor a stop and off again at once.
    let stopped = false;
    const off = play(
      put(state, { x: box.x + 2, z: box.z - 3 }, 6),
      ({ kart }) => {
        if (kart.speed === 0) stopped = true;
        return stopped ? GO : BRAKE;
      },
      1.2,
    );
    expect(stopped).toBe(true);
    expect(off.state.kart.speed).toBeGreaterThan(5);
    expect(told(off.events)).toEqual([]);
  });

  it("never sends two parcels of a game to the same house", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const round = 1 + (seed % 3);
      const game = play(startPost(round, seed, 0, YARD), knowing(), 120, (state) => state.phase === "done");
      const asked = of(game.events, "ask").map((event) => event.clue.house);
      expect(asked, `seed ${seed}`).toHaveLength(PARCELS.need);
      expect(new Set(asked).size, `seed ${seed}`).toBe(PARCELS.need);
      expect(game.state.asked, `seed ${seed}`).toEqual(asked);
      if (round === 1) for (const house of asked) expect(MAIN_POINTS, `seed ${seed}`).toContain(house);
    }
  });

  it("does not settle the second parcel by the first: games that begin at the same house go on to different ones", () => {
    const after = new Map<CompassPoint, Set<CompassPoint>>();
    for (let seed = 1; seed <= 160; seed++) {
      const state = begun(2, seed);
      const first = state.clue.house;
      const second = play(put(state, shortOf(first, 3)), idle, 2, saw("delivered")).state.clue.house;
      expect(second, `seed ${seed}`).not.toBe(first);
      after.set(first, (after.get(first) ?? new Set()).add(second));
    }
    expect(after.size).toBe(8);
    // Seven houses are left for the second parcel, and a score of games begin at each house.
    for (const [first, seconds] of after) expect(seconds.size, first).toBeGreaterThanOrEqual(5);
  });

  it("sends the parcels of a game to houses all round the island: not always to neighbours, nor always far apart", () => {
    let near = 0;
    let far = 0;
    const games = 60;
    for (let seed = 1; seed <= games; seed++) {
      const game = play(startPost(2, seed, 0, YARD), knowing(), 120, (state) => state.phase === "done");
      const asked = of(game.events, "ask").map((event) => COMPASS.indexOf(event.clue.house));
      for (let i = 1; i < asked.length; i++) {
        const gap = Math.min((asked[i] - asked[i - 1] + 8) % 8, (asked[i - 1] - asked[i] + 8) % 8);
        if (gap === 1) near++;
        if (gap >= 3) far++;
      }
    }
    // Of the seven other houses two are next door and three are three or four points round.
    expect(near).toBeGreaterThan(games * 2 * 0.15);
    expect(far).toBeGreaterThan(games * 2 * 0.25);
  });
});

describe("pulling up at another house", () => {
  it("is met with which house it is, and nothing lost: the parcel is still to be delivered", () => {
    const state = begun(2, 11);
    const wrong = another(state);
    const there = pullUpAt(state, wrong);
    expect(told(there.events)).toEqual([{ type: "other", house: wrong, stops: 1 }]);
    expect(there.state.clue).toEqual(state.clue);
    expect(there.state.tried).toEqual([wrong]);
    expect(postResult(there.state)).toEqual({ right: 0, need: PARCELS.need, passed: false });
    // And from there the parcel can be taken to its house like any other.
    const after = pullUpAt(there.state, state.clue.house);
    expect(of(after.events, "delivered")).toEqual([{ type: "delivered", house: state.clue.house, right: 1, need: PARCELS.need }]);
  });

  it("is said once for a stop: nothing more for staying there, or for moving on a little and stopping again", () => {
    const state = begun(2, 11);
    const wrong = another(state);
    const there = pullUpAt(state, wrong);
    const stayed = play(there.state, idle, 6);
    expect(told(stayed.events)).toEqual([]);
    // On a little way, still beside the mailbox, and stopped again.
    const nudged = play(stayed.state, () => GO, 0.5);
    const again = play(nudged.state, ({ kart }) => (kart.speed > 0 ? BRAKE : IDLE), 3);
    expect(apart(again.state.kart, there.state.kart)).toBeGreaterThan(0.5);
    expect(apart(again.state.kart, boxOf(wrong))).toBeLessThan(PARCELS.reach);
    expect(again.state.kart.speed).toBe(0);
    expect(told([...nudged.events, ...again.events])).toEqual([]);
    expect(again.state.stops).toBe(1);
  });

  it("is said again for coming back to it after driving away, and marked once all the same", () => {
    const state = begun(2, 11);
    const wrong = another(state);
    const there = pullUpAt(state, wrong);
    const away = play(there.state, towards({ x: 0, z: 0 }), 20, (now) => now.kart.speed === 0 && apart(now.kart, { x: 0, z: 0 }) < 4);
    expect(told(away.events)).toEqual([]);
    const back = pullUpAt(away.state, wrong);
    expect(told(back.events)).toEqual([{ type: "other", house: wrong, stops: 2 }, { type: "glow" }]);
    expect(back.state.tried).toEqual([wrong]);
  });

  it("is not said of the house a parcel has just been left at, while the kart is still standing there with the next", () => {
    const state = begun(2, 11);
    const first = state.clue.house;
    const there = pullUpAt(state, first);
    const stayed = play(there.state, idle, 6);
    expect(told(stayed.events)).toEqual([]);
    expect(stayed.state.stops).toBe(0);
    expect(stayed.state.tried).toEqual([]);
  });

  it("goes for a house that has had its parcel too, once the kart comes back to it with another", () => {
    const state = begun(2, 11);
    const first = state.clue.house;
    const there = pullUpAt(state, first);
    const away = play(there.state, towards({ x: 0, z: 0 }), 20, (now) => now.kart.speed === 0 && apart(now.kart, { x: 0, z: 0 }) < 4);
    const back = pullUpAt(away.state, first);
    expect(told(back.events)).toEqual([{ type: "other", house: first, stops: 1 }]);
  });
});

describe("help with a parcel", () => {
  it("is none at first: every house looks like every other, and nothing shows the way", () => {
    const state = begun(2, 11);
    for (const point of COMPASS) expect(houseLook(state, point), point).toBe("plain");
    expect(postGuide(state, YARD)).toBeNull();
  });

  it("marks a house the kart has pulled up at with this parcel, from the first", () => {
    const state = begun(2, 11);
    const wrong = another(state);
    const there = pullUpAt(state, wrong);
    for (const point of COMPASS) expect(houseLook(there.state, point), point).toBe(point === wrong ? "tried" : "plain");
    expect(postGuide(there.state, YARD)).toBeNull();
  });

  it("lights up the right house after two stops at others", () => {
    const state = begun(2, 11);
    const one = pullUpAt(state, another(state, 3));
    expect(of(one.events, "glow")).toEqual([]);
    const two = pullUpAt(one.state, another(state, 5));
    expect(told(two.events)).toEqual([{ type: "other", house: another(state, 5), stops: 2 }, { type: "glow" }]);
    expect(houseLook(two.state, state.clue.house)).toBe("glow");
    expect(houseLook(two.state, another(state, 3))).toBe("tried");
    expect(houseLook(two.state, another(state, 5))).toBe("tried");
    expect(houseLook(two.state, another(state, 1))).toBe("plain");
    expect(postGuide(two.state, YARD)).toBeNull();
    expect(PARCELS.glowAfter).toBe(2);
  });

  it("shows the way after three: an arrow from the kart to the mailbox, wherever the kart goes", () => {
    const state = begun(2, 11);
    let now = state;
    const events: PostEvent[] = [];
    for (const round of [3, 5, 2]) {
      const stop = pullUpAt(now, another(state, round));
      now = stop.state;
      events.push(...stop.events);
    }
    expect(of(events, "glow")).toHaveLength(1);
    expect(told(events).slice(-2)).toEqual([{ type: "other", house: another(state, 2), stops: 3 }, { type: "lead" }]);
    expect(PARCELS.leadAfter).toBe(3);
    const box = boxOf(state.clue.house);
    for (const at of [now, play(now, towards({ x: 0, z: 0 }), 3).state]) {
      const guide = postGuide(at, YARD)!;
      expect(guide).not.toBeNull();
      expect(at.kart.x + Math.sin(guide.yaw) * guide.distance).toBeCloseTo(box.x, 6);
      expect(at.kart.z + Math.cos(guide.yaw) * guide.distance).toBeCloseTo(box.z, 6);
      expect(guide.distance).toBeCloseTo(apart(at.kart, box), 6);
      expect(houseLook(at, state.clue.house)).toBe("glow");
    }
    // A fourth stop, and a fifth, bring nothing new.
    const four = pullUpAt(now, another(state, 6));
    expect(told(four.events)).toEqual([{ type: "other", house: another(state, 6), stops: 4 }]);
  });

  it("shows a way a kart can drive: round a fence between the kart and the house, not through it", () => {
    let seed = 1;
    while (startPost(2, seed, 0, FENCED).clue.house !== "north") seed++;
    const shown = { ...begun(2, seed, FENCED), stops: PARCELS.leadAfter };
    const guide = postGuide(shown, FENCED)!;
    const box = boxOf("north", FENCED);
    // Straight at the mailbox is through the fence; the arrow points out towards one end of it instead.
    expect(Math.abs(wrapYaw(guide.yaw - Math.atan2(box.x - shown.kart.x, box.z - shown.kart.z)))).toBeGreaterThan(0.3);
    expect(guide.distance).toBeCloseTo(apart(shown.kart, box), 6);
    const game = play(shown, following(FENCED), 90, saw("delivered"), FENCED);
    expect(of(game.events, "delivered")).toEqual([{ type: "delivered", house: "north", right: 1, need: PARCELS.need }]);
    expect(of(game.events, "kart").filter((event) => event.event.type === "bump")).toEqual([]);
  });

  it("works out the way round things as the game begins, so that the arrow, when it comes, shows without a pause", () => {
    let asked = 0;
    const counted = (): number => {
      asked++;
      return 0;
    };
    const course: PostCourse = { ...FENCED, world: { ...FENCED.world, support: counted, ground: counted } };
    const shown = { ...startPost(2, 11, 0, course), stops: PARCELS.leadAfter };
    asked = 0;
    expect(postGuide(shown, course)).not.toBeNull();
    // Nothing more is asked of the ground: what a kart can drive over was all worked out at the start.
    expect(asked).toBe(0);
  });

  it("comes by itself to a child who has stood about with a parcel for a while", () => {
    const state = begun(2, 11);
    const early = play(state, idle, PARCELS.glowTime - 1);
    expect(told(early.events)).toEqual([]);
    expect(houseLook(early.state, state.clue.house)).toBe("plain");
    const lit = play(early.state, idle, 2);
    expect(told(lit.events)).toEqual([{ type: "glow" }]);
    expect(houseLook(lit.state, state.clue.house)).toBe("glow");
    expect(postGuide(lit.state, YARD)).toBeNull();
    const later = play(lit.state, idle, PARCELS.leadTime - PARCELS.glowTime - 2);
    expect(told(later.events)).toEqual([]);
    const led = play(later.state, idle, 2);
    expect(told(led.events)).toEqual([{ type: "lead" }]);
    expect(postGuide(led.state, YARD)).not.toBeNull();
    expect(PARCELS.glowTime).toBe(25);
    expect(PARCELS.leadTime).toBe(40);
    // And says each thing once, however the two ways to it fall together.
    const stop = pullUpAt(led.state, another(state, 3));
    expect(told(stop.events)).toEqual([{ type: "other", house: another(state, 3), stops: 1 }]);
    const more = pullUpAt(pullUpAt(stop.state, another(state, 5)).state, another(state, 2));
    expect(of(more.events, "glow")).toEqual([]);
    expect(of(more.events, "lead")).toEqual([]);
  });

  it("does not come to a kart that is on its way: the time counts only while it stands or drives away from the house", () => {
    const state = begun(2, 11);
    const box = YARD.houses.find((house) => house.point === state.clue.house)!;
    /** The kart so far from the mailbox, facing it or turned away, at full pace: put back there again and again. */
    const spell = (yaw: number) => {
      let s = state;
      const seen: string[] = [];
      for (let i = 0; i < (PARCELS.leadTime + 5) * 10; i++) {
        const on = tickPost({ ...s, kart: { ...s.kart, x: box.x, z: box.z - 30, yaw, speed: 6 } }, s.time + 0.1, { steer: 0, throttle: 1, brake: 0 }, YARD);
        s = on.state;
        seen.push(...told(on.events).map((event) => event.type));
      }
      return seen;
    };
    expect(spell(0)).toEqual([]);
    expect(spell(Math.PI)).toEqual(["glow", "lead"]);
  });

  it("is cleared away once the parcel is delivered, and its long while begins again: the house keeps its parcel, and nothing else is marked", () => {
    const state = begun(2, 11);
    const first = state.clue.house;
    const waited = play(state, idle, PARCELS.glowTime + 1);
    const stop = pullUpAt(waited.state, another(state, 3));
    const there = pullUpAt(stop.state, first);
    expect(of(there.events, "delivered")).toHaveLength(1);
    const next = there.state.clue.house;
    for (const point of COMPASS) expect(houseLook(there.state, point), point).toBe(point === first ? "done" : "plain");
    expect(postGuide(there.state, YARD)).toBeNull();
    expect(there.state.stops).toBe(0);
    expect(there.state.tried).toEqual([]);
    // The long while is counted from when this parcel was handed over, not from the beginning of the game.
    const on = play(there.state, idle, PARCELS.glowTime - 1);
    expect(told(on.events)).toEqual([]);
    expect(houseLook(on.state, next)).toBe("plain");
    expect(told(play(on.state, idle, 2).events)).toEqual([{ type: "glow" }]);
  });

  it("keeps a house that has had its parcel marked as done, whatever else happens there", () => {
    const state = begun(2, 11);
    const first = state.clue.house;
    const there = pullUpAt(state, first);
    const away = play(there.state, towards({ x: 0, z: 0 }), 20, (now) => now.kart.speed === 0 && apart(now.kart, { x: 0, z: 0 }) < 4);
    const back = pullUpAt(away.state, first);
    expect(back.state.tried).toEqual([first]);
    expect(houseLook(back.state, first)).toBe("done");
  });
});

describe("a whole game of Parcel Post", () => {
  it("is three parcels delivered: a child who knows the compass pulls up three times, in every round", () => {
    for (const round of [1, 2, 3]) {
      const game = play(startPost(round, 21, 0, YARD), knowing(), 120, (state) => state.phase === "done");
      expect(game.state.phase, `round ${round}`).toBe("done");
      const events = told(game.events);
      expect(events.map((event) => event.type), `round ${round}`).toEqual(["ask", "delivered", "ask", "delivered", "ask", "delivered", "finish", "done"]);
      expect(of(events, "ask").map((event) => [event.parcel, event.first])).toEqual([[1, true], [2, false], [3, false]]);
      expect(of(events, "delivered").map((event) => event.right)).toEqual([1, 2, 3]);
      expect(of(events, "delivered").map((event) => event.house)).toEqual(of(events, "ask").map((event) => event.clue.house));
      for (const ask of of(events, "ask")) {
        if (round < 3) expect(ask.clue.turn).toBeNull();
        else expect(turned(ask.clue.turn!.from, ask.clue.turn!.quarters, ask.clue.turn!.clockwise)).toBe(ask.clue.house);
      }
      expect(events[events.length - 1]).toEqual({ type: "done", passed: true });
      expect(postResult(game.state)).toEqual({ right: PARCELS.need, need: PARCELS.need, passed: true });
    }
  });

  it("is not passed until the last parcel is delivered", () => {
    let state = begun(2, 11);
    for (let delivered = 1; delivered < PARCELS.need; delivered++) {
      state = pullUpAt(state, state.clue.house).state;
      expect(postResult(state)).toEqual({ right: delivered, need: PARCELS.need, passed: false });
      expect(state.phase).toBe("drive");
    }
    const last = pullUpAt(state, state.clue.house);
    expect(told(last.events)).toEqual([{ type: "delivered", house: state.clue.house, right: PARCELS.need, need: PARCELS.need }, { type: "finish" }]);
    expect(last.state.phase).toBe("finish");
    expect(postResult(last.state).passed).toBe(true);
  });

  it("gives the finish a moment to be cheered, with the kart held where it stands, and is then done for good", () => {
    let state = begun(2, 11);
    const houses: CompassPoint[] = [];
    for (let delivered = 0; delivered < PARCELS.need; delivered++) {
      houses.push(state.clue.house);
      state = pullUpAt(state, state.clue.house).state;
    }
    expect(state.phase).toBe("finish");
    for (const point of COMPASS) expect(houseLook(state, point), point).toBe(houses.includes(point) ? "done" : "plain");
    expect(postGuide(state, YARD)).toBeNull();
    const spot = { x: state.kart.x, z: state.kart.z };
    const cheered = play(state, () => GO, PARCELS.cheer - 0.1);
    expect(told(cheered.events)).toEqual([]);
    expect(cheered.state.phase).toBe("finish");
    expect(apart(cheered.state.kart, spot)).toBeLessThan(0.05);
    expect(cheered.state.kart.speed).toBe(0);
    const over = play(cheered.state, () => GO, 0.2);
    expect(told(over.events)).toEqual([{ type: "done", passed: true }]);
    expect(over.state.phase).toBe("done");
    const after = play(over.state, () => GO, 3);
    expect(after.events).toEqual([]);
    expect(after.state.kart).toEqual(over.state.kart);
    expect(after.state.phase).toBe("done");
    expect(PARCELS.cheer).toBeGreaterThanOrEqual(2);
  });

  it("stops a kart that was still creeping as the last parcel was handed over, either way", () => {
    for (const creep of [0.7, -0.7]) {
      let state = begun(2, 11);
      for (let delivered = 1; delivered < PARCELS.need; delivered++) state = pullUpAt(state, state.clue.house).state;
      const box = boxOf(state.clue.house);
      const hand: Child = ({ kart }) => (creep > 0 ? { steer: 0, throttle: creep / KART.top, brake: 0 } : { steer: 0, throttle: 0, brake: kart.speed > creep ? 1 : 0 });
      const last = play(put(state, { x: box.x + 2, z: box.z - 1 }, creep), hand, 2, saw("finish"));
      expect(last.state.phase).toBe("finish");
      expect(Math.abs(last.state.kart.speed)).toBeGreaterThan(0.3);
      const held = play(last.state, hand, 0.5);
      expect(held.state.kart.speed, `${creep}`).toBe(0);
    }
  });

  it("can be finished by a child who cannot tell north from south: driving from house to house round the island gets every parcel there", () => {
    for (const round of [1, 2, 3]) {
      let at = 0;
      const round_the_island: Child = (state) => towards(boxOf(COMPASS[at % 8]))(state);
      let state = startPost(round, 33, 0, YARD);
      const events: PostEvent[] = [];
      for (let stop = 0; stop < 40 && state.phase !== "done"; stop++) {
        const leg = play(state, round_the_island, 60, (now, seen) => now.phase === "done" || saw("delivered", "other")(now, seen));
        state = leg.state;
        events.push(...leg.events);
        at++;
      }
      expect(state.phase, `round ${round}`).toBe("done");
      expect(of(events, "delivered"), `round ${round}`).toHaveLength(PARCELS.need);
      expect(of(events, "other").length, `round ${round}`).toBeGreaterThan(0);
    }
  });

  it("can be finished by a child who waits for the arrow and follows it", () => {
    const follower: Child = (state) => {
      const guide = postGuide(state, YARD);
      if (!guide) return IDLE;
      return towards({ x: state.kart.x + Math.sin(guide.yaw) * guide.distance, z: state.kart.z + Math.cos(guide.yaw) * guide.distance })(state);
    };
    const game = play(startPost(3, 5, 0, YARD), follower, 3 * (PARCELS.leadTime + 30), (state) => state.phase === "done");
    expect(game.state.phase).toBe("done");
    expect(of(game.events, "lead")).toHaveLength(PARCELS.need);
    expect(of(game.events, "other")).toEqual([]);
  });

  it("waits for as long as a child likes: nothing is lost by waiting, and nothing happens but the help", () => {
    const state = begun(2, 11);
    const waited = play(state, idle, 600);
    expect(told(waited.events)).toEqual([{ type: "glow" }, { type: "lead" }]);
    expect(waited.state.phase).toBe("drive");
    expect(waited.state.clue).toEqual(state.clue);
    expect(waited.state.kart).toEqual(state.kart);
  });

  it("is the same game for the same seed, and another for another", () => {
    const game = (seed: number) => play(startPost(3, seed, 0, YARD), knowing(), 120, (state) => state.phase === "done");
    expect(game(4).events).toEqual(game(4).events);
    expect(game(4).state).toEqual(game(4).state);
    const clues = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => JSON.stringify(of(game(seed).events, "ask").map((event) => event.clue))));
    expect(clues.size).toBeGreaterThan(6);
  });

  it("sends a parcel to a house that has had one, sooner than to none, where there are fewer houses than parcels: but never two running to the same", () => {
    const hamlet: PostCourse = { ...YARD, houses: YARD.houses.filter((house) => house.point === "north" || house.point === "south") };
    const child: Child = (state) => towards(boxOf(state.clue.house))(state);
    for (let seed = 1; seed <= 24; seed++) {
      const game = play(startPost(1, seed, 0, hamlet), child, 120, (state) => state.phase === "done", hamlet);
      expect(game.state.phase, `seed ${seed}`).toBe("done");
      const asked = of(game.events, "ask").map((event) => event.clue.house);
      expect(asked, `seed ${seed}`).toHaveLength(PARCELS.need);
      expect(asked[1], `seed ${seed}`).not.toBe(asked[0]);
      expect(asked[2], `seed ${seed}`).toBe(asked[0]);
      expect(of(game.events, "other"), `seed ${seed}`).toEqual([]);
    }
  });
});

describe("time in Parcel Post", () => {
  it("is the same drive on a slow phone: where the kart gets to depends on how long it has been, not on how many frames", () => {
    const hand: KartInput = { steer: -0.4, throttle: 1, brake: 0 };
    const smooth = play(begun(), () => hand, 3, undefined, YARD, 60);
    for (const fps of [30, 20, 15]) {
      const first = tickPost(startPost(1, 7, 0, YARD), 1 / FPS, IDLE, YARD).state;
      const slow = play(first, () => hand, 3, undefined, YARD, fps);
      expect(slow.state.time, `${fps}`).toBeCloseTo(smooth.state.time, 6);
      expect(slow.state.kart.x, `${fps}`).toBeCloseTo(smooth.state.kart.x, 3);
      expect(slow.state.kart.z, `${fps}`).toBeCloseTo(smooth.state.kart.z, 3);
      expect(slow.state.kart.yaw, `${fps}`).toBeCloseTo(smooth.state.kart.yaw, 4);
    }
  });

  it("is the same game on a slow phone: a child who knows the compass delivers the same parcels", () => {
    const smooth = play(startPost(2, 9, 0, YARD), knowing(), 120, (state) => state.phase === "done", YARD, 60);
    const slow = play(startPost(2, 9, 0, YARD), knowing(), 120, (state) => state.phase === "done", YARD, 20);
    expect(slow.state.phase).toBe("done");
    expect(told(slow.events)).toEqual(told(smooth.events));
    expect(Math.abs(slow.seconds - smooth.seconds)).toBeLessThan(1.5);
  });

  it("does not leap ahead after a long pause: the kart drives on from where it was, and the long while of a parcel is not used up", () => {
    const rolling = play(begun(2, 11), () => GO, 1.5).state;
    const paused = tickPost(rolling, rolling.time + 300, GO, YARD);
    expect(apart(paused.state.kart, rolling.kart)).toBeLessThan(KART.top * 0.1 + 0.01);
    expect(apart(paused.state.kart, rolling.kart)).toBeGreaterThan(KART.top * 0.05);
    expect(paused.state.time).toBe(rolling.time + 300);
    expect(told(paused.events)).toEqual([]);
    expect(houseLook(paused.state, rolling.clue.house)).toBe("plain");
  });

  it("plays the same whenever it is begun: the first moment of a game started late in the day is as short as any other", () => {
    const late = tickPost(startPost(2, 9, 5000, YARD), 5000 + 1 / FPS, GO, YARD);
    expect(late.state.kart.speed).toBeCloseTo(KART.accel / FPS, 6);
    expect(late.state.time).toBe(5000 + 1 / FPS);
    const game = play(startPost(2, 9, 5000, YARD), knowing(), 120, (state) => state.phase === "done");
    const early = play(startPost(2, 9, 0, YARD), knowing(), 120, (state) => state.phase === "done");
    expect(told(game.events)).toEqual(told(early.events));
  });

  it("stands still for no time at all, and for time that runs backwards", () => {
    const rolling = play(begun(2, 11), () => GO, 1.5).state;
    const same = tickPost(rolling, rolling.time, GO, YARD);
    expect(same.state).toEqual(rolling);
    expect(same.events).toEqual([]);
    const back = tickPost(rolling, rolling.time - 5, GO, YARD);
    expect(back.state.kart).toEqual(rolling.kart);
    expect(back.events).toEqual([]);
  });
});

describe("Parcel Post on the island itself", () => {
  it("can be played: a parcel is driven from the post office to the south house, across the skittle lane and the start straight", () => {
    let seed = 1;
    while (startPost(1, seed, 0, CANYON_POST).clue.house !== "south") seed++;
    const game = play(startPost(1, seed, 0, CANYON_POST), knowing(CANYON_POST), 60, saw("delivered"), CANYON_POST);
    expect(of(game.events, "delivered")).toEqual([{ type: "delivered", house: "south", right: 1, need: PARCELS.need }]);
    expect(game.seconds).toBeLessThan(25);
  });

  it("shows a way that can be driven from the post office to every house: a child who follows the arrow gets there, bumping nothing on the way", () => {
    for (const house of CANYON_POST.houses) {
      const start = begun(2, 1, CANYON_POST);
      const shown = { ...start, clue: { house: house.point, turn: null }, asked: [house.point], stops: PARCELS.leadAfter };
      const game = play(shown, following(CANYON_POST), 150, saw("delivered"), CANYON_POST);
      expect(of(game.events, "delivered"), house.point).toEqual([{ type: "delivered", house: house.point, right: 1, need: PARCELS.need }]);
      expect(of(game.events, "kart").filter((event) => event.event.type === "bump"), house.point).toEqual([]);
    }
  });

  it("shows a way from every house to every other, that never runs into anything", () => {
    const start = begun(2, 1, CANYON_POST);
    for (const from of CANYON_POST.houses) {
      for (const to of CANYON_POST.houses) {
        if (to === from) continue;
        // Standing by the mailbox of one house, with the parcel for another and the way shown: a step at a time along the arrow.
        const shown = { ...start, clue: { house: to.point, turn: null }, asked: [to.point], stops: PARCELS.leadAfter };
        // The kart stands as near the mailbox as there is room for it.
        let at = clearOf(boxOf(from.point, CANYON_POST));
        let steps = 0;
        let touched = 0;
        while (apart(at, to) > PARCELS.reach - 1 && steps < 1500) {
          const guide = postGuide(put(shown, at, 0, 0, CANYON_POST), CANYON_POST)!;
          at = { x: at.x + Math.sin(guide.yaw) * 0.4, z: at.z + Math.cos(guide.yaw) * 0.4 };
          if (CANYON_ROADS.obstacles.some((thing) => apart(at, thing) < thing.reach + KART.radius)) touched++;
          steps++;
        }
        expect(apart(at, to), `${from.point} to ${to.point}`).toBeLessThanOrEqual(PARCELS.reach - 1);
        expect(touched, `${from.point} to ${to.point}`).toBe(0);
      }
    }
  });
});

/** A spot near another, clear of everything solid by a kart's bumpers and a little more: the nearest such spot on rings round it. */
function clearOf(spot: { x: number; z: number }): { x: number; z: number } {
  const free = (p: { x: number; z: number }) => CANYON_ROADS.obstacles.every((thing) => apart(p, thing) >= thing.reach + KART.radius + 0.5);
  for (let r = 0; r <= 6; r += 0.5) {
    for (let a = 0; a < 16; a++) {
      const p = { x: spot.x + Math.sin((a * Math.PI) / 8) * r, z: spot.z + Math.cos((a * Math.PI) / 8) * r };
      if (free(p)) return p;
    }
  }
  return spot;
}

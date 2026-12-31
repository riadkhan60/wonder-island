import { describe, expect, it } from "vitest";
import { DIGGING, digGlow, digGuide, digResult, scoopDig, scoopWould, startDig, tickDig, type DigCourse, type DigEvent, type DigState } from "./diggerDig";
import { IDLE, KART, parkedKart, type KartInput, type KartWorld } from "./kart";

const FPS = 60;
const STEP = 1 / FPS;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
const EAST = Math.PI / 2;

const FLAT: KartWorld = { support: () => 0, ground: () => 0, surface: () => "road", deepWater: -1, obstacles: [] };

/** A stub building site on flat open ground: the digger starts in the middle, the sand pile is off to the east and the truck to the south. */
const COURSE: DigCourse = {
  world: FLAT,
  start: { x: 0, z: 0, yaw: EAST },
  pile: { x: 20, z: 0, reach: 3.5 },
  truck: { x: 0, z: 20, yaw: 0, reach: 3.5 },
};

/** Somewhere well away from both the pile and the truck. */
const AWAY = { x: -12, z: -12 };

interface Played {
  state: DigState;
  events: DigEvent[];
}

/** Lets the game run on, a frame at a time, with the pedals and the wheel held as they are. */
function run(from: DigState, seconds: number, input: KartInput = IDLE): Played {
  let state = from;
  const events: DigEvent[] = [];
  for (let frame = 1; frame <= Math.round(seconds * FPS); frame++) {
    const tick = tickDig(state, from.time + frame * STEP, input, COURSE);
    state = tick.state;
    events.push(...tick.events);
  }
  return { state, events };
}

/** Everything that happened but the sounds of the digger. */
const told = (events: readonly DigEvent[]) => events.filter((event) => event.type !== "kart");
const asks = (events: readonly DigEvent[]) => events.filter((event): event is Extract<DigEvent, { type: "ask" }> => event.type === "ask");

/** A game that has just begun: the first truck has been asked for, and nothing has been touched. */
/** The second round, unless told otherwise: at the first scoop of the first, the way is lit from the start. */
const begun = (round = 2, seed = 7): DigState => tickDig(startDig(round, seed, 0, COURSE), STEP, IDLE, COURSE).state;

/** The digger standing still at a spot, as if the child had driven it there. */
const at = (state: DigState, spot: { x: number; z: number }): DigState => ({
  ...state,
  kart: parkedKart({ x: spot.x, z: spot.z, yaw: state.kart.yaw }, COURSE.world),
});

/** Scoop pressed. */
const press = (state: DigState): Played => scoopDig(state, COURSE);

/** The bucket filled at the pile and come up again, the digger left standing there. */
const filled = (state: DigState): DigState => run(press(at(state, COURSE.pile)).state, DIGGING.scoopTime + 0.05).state;

/** One scoop from the pile tipped into the truck, and the bucket back down. */
function oneScoop(state: DigState): Played {
  const scooped = press(at(state, COURSE.pile));
  const up = run(scooped.state, DIGGING.scoopTime + 0.05);
  const tipped = press(at(up.state, COURSE.truck));
  const down = run(tipped.state, DIGGING.tipTime + 0.05);
  return { state: down.state, events: [...scooped.events, ...up.events, ...tipped.events, ...down.events] };
}

/** The truck that is waiting filled, scoop by scoop. */
function fillTruck(state: DigState): Played {
  const events: DigEvent[] = [];
  let s = state;
  for (let scoops = 0; s.truck.load < s.truck.boxes; scoops++) {
    if (scoops > 12) throw new Error("the truck never fills");
    const one = oneScoop(s);
    s = one.state;
    events.push(...one.events);
  }
  return { state: s, events };
}

/** A whole round played through, every truck filled and the next one waited for, and then the cheer. */
function playRound(round: number, seed: number): Played {
  const events: DigEvent[] = [];
  let s = startDig(round, seed, 0, COURSE);
  const first = run(s, STEP);
  s = first.state;
  events.push(...first.events);
  for (let trucks = 0; s.phase === "dig"; trucks++) {
    if (trucks > 3) throw new Error("the round never ends");
    const one = fillTruck(s);
    const wait = run(one.state, DIGGING.leave + 0.1);
    s = wait.state;
    events.push(...one.events, ...wait.events);
  }
  const cheer = run(s, DIGGING.cheer + 0.1);
  events.push(...cheer.events);
  return { state: cheer.state, events };
}

describe("Digger Dig", () => {
  it("starts with the digger at the start, its bucket empty and the first truck waiting, and asks for that truck once", () => {
    const start = startDig(1, 7, 0, COURSE);
    expect(start.phase).toBe("dig");
    expect(start.kart.x).toBe(COURSE.start.x);
    expect(start.kart.z).toBe(COURSE.start.z);
    expect(start.kart.yaw).toBe(COURSE.start.yaw);
    expect(start.kart.speed).toBe(0);
    expect(start.bucket).toBe("empty");
    expect(start.truck.load).toBe(start.truck.already);
    expect(start.truck.leaving).toBeNull();
    expect(start.right).toBe(0);
    expect(start.need).toBe(3);
    expect(digResult(start)).toEqual({ right: 0, need: 3, passed: false });
    // The later rounds ask for more scoops, and so of fewer trucks.
    expect([2, 3].map((round) => startDig(round, 7, 0, COURSE).need)).toEqual([2, 2]);
    const first = tickDig(start, STEP, IDLE, COURSE);
    expect(first.events).toEqual([{ type: "ask", boxes: start.truck.boxes, already: start.truck.already, first: true }]);
    expect(tickDig(first.state, 2 * STEP, IDLE, COURSE).events).toEqual([]);
  });

  it("plays a round there is none of like the nearest round there is", () => {
    expect(startDig(0, 7, 0, COURSE).round).toBe(1);
    expect(startDig(9, 7, 0, COURSE).round).toBe(3);
  });

  it("asks for one to three scoops in the first round, four to six in the second, and fills a ten-box truck that already holds three to seven in the third", () => {
    const seen: Record<number, Set<number>> = { 1: new Set(), 2: new Set(), 3: new Set() };
    for (let seed = 1; seed <= 40; seed++) {
      for (const round of [1, 2, 3]) {
        const trucks = asks(playRound(round, seed).events);
        expect(trucks, `seed ${seed}, round ${round}`).toHaveLength(DIGGING.rounds[round - 1].trucks);
        trucks.forEach((ask, i) => {
          expect(ask.first).toBe(i === 0);
          if (round === 3) {
            expect(ask.boxes).toBe(10);
            expect(ask.already).toBeGreaterThanOrEqual(3);
            expect(ask.already).toBeLessThanOrEqual(7);
            seen[3].add(ask.already);
          } else {
            const [least, most] = round === 1 ? [1, 3] : [4, 6];
            expect(ask.already).toBe(0);
            expect(ask.boxes).toBeGreaterThanOrEqual(least);
            expect(ask.boxes).toBeLessThanOrEqual(most);
            seen[round].add(ask.boxes);
          }
        });
      }
    }
    // Every number in each round's range comes up.
    expect([...seen[1]].sort()).toEqual([1, 2, 3]);
    expect([...seen[2]].sort()).toEqual([4, 5, 6]);
    expect([...seen[3]].sort()).toEqual([3, 4, 5, 6, 7]);
  });

  it("never asks for the same number of scoops twice in a row", () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const round of [1, 2, 3]) {
        const scoops = asks(playRound(round, seed).events).map((ask) => ask.boxes - ask.already);
        for (let i = 1; i < scoops.length; i++) expect(scoops[i], `seed ${seed}, round ${round}`).not.toBe(scoops[i - 1]);
      }
    }
  });

  it("fills the bucket only at the sand pile, and only when it is empty", () => {
    const game = begun();
    // Short of the pile: nothing goes in the bucket.
    const short = press(at(game, { x: COURSE.pile.x - COURSE.pile.reach - 1, z: COURSE.pile.z }));
    expect(short.events).toEqual([{ type: "nudge", why: "far" }]);
    expect(short.state.bucket).toBe("empty");
    // At the pile, from any side: a scoop, and the bucket comes up full once the scoop is done.
    const scooped = press(at(game, { x: COURSE.pile.x, z: COURSE.pile.z + COURSE.pile.reach - 0.5 }));
    expect(scooped.events).toEqual([{ type: "scoop" }]);
    expect(scooped.state.bucket).toBe("scooping");
    const rising = run(scooped.state, DIGGING.scoopTime - 0.1);
    expect(rising.state.bucket).toBe("scooping");
    const up = run(rising.state, 0.15);
    expect(told([...rising.events, ...up.events])).toEqual([]);
    expect(up.state.bucket).toBe("full");
    // Full already: the pile gives no more, and says so kindly.
    const more = press(up.state);
    expect(more.events).toEqual([{ type: "nudge", why: "bucketFull" }]);
    expect(more.state.bucket).toBe("full");
  });

  it("tips one scoop into the truck and counts it on from what was there already", () => {
    const game = begun(3, 7);
    const { already } = game.truck;
    expect(already).toBeGreaterThanOrEqual(2);
    const tipped = press(at(filled(game), { x: COURSE.truck.x + COURSE.truck.reach - 0.5, z: COURSE.truck.z }));
    expect(tipped.events).toEqual([{ type: "tip", load: already + 1, boxes: 10 }]);
    expect(tipped.state.truck.load).toBe(already + 1);
    expect(tipped.state.bucket).toBe("tipping");
    const down = run(tipped.state, DIGGING.tipTime + 0.05);
    expect(told(down.events)).toEqual([]);
    expect(down.state.bucket).toBe("empty");
    expect(down.state.truck.load).toBe(already + 1);
  });

  it("sends a full truck away and brings the next, as many as the round has", () => {
    const game = begun(2, 7);
    const first = game.truck;
    const one = fillTruck(game);
    const scoops: DigEvent[] = [];
    for (let load = 1; load <= first.boxes; load++) scoops.push({ type: "scoop" }, { type: "tip", load, boxes: first.boxes });
    expect(told(one.events)).toEqual([...scoops, { type: "full", right: 1, need: one.state.need }]);
    expect(one.state.right).toBe(1);
    expect(one.state.truck.leaving).not.toBeNull();
    // It is a little while on its way, and then the next truck is there, empty.
    const going = run(one.state, DIGGING.leave - 0.1);
    expect(told(going.events)).toEqual([]);
    const next = run(going.state, 0.2);
    const truck = next.state.truck;
    expect(told(next.events)).toEqual([{ type: "ask", boxes: truck.boxes, already: 0, first: false }]);
    expect(truck).toEqual({ boxes: truck.boxes, already: 0, load: 0, leaving: null });
    // Three trucks in all in the first round.
    const round = told(playRound(1, 7).events);
    expect(asks(round)).toHaveLength(3);
    expect(round.filter((event) => event.type === "full")).toEqual([1, 2, 3].map((right) => ({ type: "full", right, need: 3 })));
  });

  it("never takes more than the truck needs: it leaves the moment it is full", () => {
    const full = fillTruck(begun(1, 7)).state;
    const boxes = full.truck.boxes;
    // One more scoop, brought while the truck is driving away: it stays in the bucket.
    const extra = filled(full);
    expect(extra.truck.leaving).not.toBeNull();
    const pressed = press(at(extra, COURSE.truck));
    expect(pressed.events).toEqual([]);
    expect(pressed.state.truck.load).toBe(boxes);
    expect(pressed.state.bucket).toBe("full");
    // It goes into the next truck once that one is there.
    const next = run(pressed.state, DIGGING.leave);
    expect(next.state.truck.leaving).toBeNull();
    expect(press(next.state).events).toEqual([{ type: "tip", load: 1, boxes: next.state.truck.boxes }]);
    // However often Scoop is pressed, no truck ever holds more than it has room for.
    let s = begun(2, 3);
    for (let frame = 0; frame < 60 * 60 && s.phase === "dig"; frame++) {
      const spot = s.bucket === "full" ? COURSE.truck : COURSE.pile;
      s = press(at(s, spot)).state;
      s = tickDig(s, s.time + STEP, IDLE, COURSE).state;
      expect(s.truck.load).toBeLessThanOrEqual(s.truck.boxes);
    }
    expect(s.phase).not.toBe("dig");
  });

  it("nudges, never scolds, when Scoop is pressed far from the pile and the truck, or with the bucket full at the pile, or empty at the truck", () => {
    const game = begun(3, 7);
    const far = press(at(game, AWAY));
    expect(far.events).toEqual([{ type: "nudge", why: "far" }]);
    const full = filled(game);
    expect(press(full).events).toEqual([{ type: "nudge", why: "bucketFull" }]);
    expect(press(at(full, AWAY)).events).toEqual([{ type: "nudge", why: "far" }]);
    const empty = press(at(game, COURSE.truck));
    expect(empty.events).toEqual([{ type: "nudge", why: "bucketEmpty" }]);
    // Nothing is taken away: the bucket, the truck and the trucks filled are as they were.
    for (const [before, after] of [
      [game, far.state],
      [full, press(full).state],
      [game, empty.state],
    ] as const) {
      expect(after.bucket).toBe(before.bucket);
      expect(after.truck).toEqual(before.truck);
      expect(after.right).toBe(before.right);
    }
  });

  it("ignores Scoop while the bucket is still moving", () => {
    const scooping = press(at(begun(), COURSE.pile)).state;
    expect(press(scooping)).toEqual({ state: scooping, events: [] });
    const halfway = run(scooping, DIGGING.scoopTime / 2).state;
    expect(halfway.bucket).toBe("scooping");
    expect(press(halfway)).toEqual({ state: halfway, events: [] });
    expect(press(at(halfway, AWAY)).events).toEqual([]);
    const tipping = press(at(run(scooping, DIGGING.scoopTime + 0.05).state, COURSE.truck)).state;
    expect(tipping.bucket).toBe("tipping");
    expect(press(tipping)).toEqual({ state: tipping, events: [] });
    expect(press(at(tipping, COURSE.pile)).events).toEqual([]);
  });

  it("stops the digger while the bucket moves, and gives it back to the child afterwards", () => {
    const rolling = run(at(begun(), { x: COURSE.pile.x - 3, z: COURSE.pile.z }), 0.3, GO).state;
    expect(rolling.kart.speed).toBeGreaterThan(1);
    const scooping = run(press(rolling).state, DIGGING.scoopTime - 0.05, GO).state;
    expect(scooping.bucket).toBe("scooping");
    expect(scooping.kart.speed).toBe(0);
    const after = run(scooping, 0.6, GO).state;
    expect(after.bucket).toBe("full");
    expect(after.kart.speed).toBeGreaterThan(1);
  });

  it("lights the way to the pile from the start of the game, and to the truck once the bucket is full, for the first bucketful and no other", () => {
    const start = startDig(1, 7, 0, COURSE);
    expect(digGlow(start)).toBeNull();
    const game = begun(1);
    expect(digGlow(game)).toBe("pile");
    // It is there without a word: Digby is just saying what he wants. His help comes when it always does.
    expect(told(run(game, DIGGING.glowTime - 0.2).events)).toEqual([]);
    expect(told(run(game, DIGGING.glowTime + 0.2).events)).toEqual([{ type: "glow" }]);
    const full = filled(game);
    expect(digGlow(full)).toBe("truck");
    const tipped = press(at(full, COURSE.truck)).state;
    expect(digGlow(run(tipped, DIGGING.tipTime + 0.05).state)).toBeNull();
    // Not for a second truck either, before its first scoop.
    expect(digGlow(run(fillTruck(game).state, DIGGING.leave + 0.1).state)).toBeNull();
    for (const round of [2, 3]) expect(digGlow(begun(round)), `round ${round}`).toBeNull();
  });

  it("lights the way to the pile or the truck after 25 seconds without a scoop, and again after two nudges", () => {
    const game = begun();
    const before = run(game, DIGGING.glowTime - 0.2);
    expect(told(before.events)).toEqual([]);
    expect(digGlow(before.state)).toBeNull();
    const after = run(before.state, 0.4);
    expect(told(after.events)).toEqual([{ type: "glow" }]);
    expect(digGlow(after.state)).toBe("pile");
    // A scoop puts the light out; with the bucket full, the way it lights next is to the truck.
    const scooped = filled(after.state);
    expect(digGlow(scooped)).toBeNull();
    const waited = run(scooped, DIGGING.glowTime);
    expect(told(waited.events)).toEqual([{ type: "glow" }]);
    expect(digGlow(waited.state)).toBe("truck");
    // Two nudges light it at once.
    const once = press(at(game, AWAY));
    expect(once.events).toEqual([{ type: "nudge", why: "far" }]);
    expect(digGlow(once.state)).toBeNull();
    const twice = press(once.state);
    expect(twice.events).toEqual([{ type: "nudge", why: "far" }, { type: "glow" }]);
    expect(digGlow(twice.state)).toBe("pile");
    // It goes out with the next scoop, and two more nudges light it again.
    const full = filled(twice.state);
    expect(digGlow(full)).toBeNull();
    const third = press(at(full, AWAY));
    expect(third.events).toEqual([{ type: "nudge", why: "far" }]);
    const fourth = press(third.state);
    expect(fourth.events).toEqual([{ type: "nudge", why: "far" }, { type: "glow" }]);
    expect(digGlow(fourth.state)).toBe("truck");
  });

  it("does not light the way for a digger that is on it: only the time it stands or goes away from there counts", () => {
    const start = begun();
    const driving = (yaw: number) => {
      let s = start;
      const events: DigEvent[] = [];
      for (let i = 0; i < 40; i++) {
        const on = run({ ...s, kart: { ...start.kart, yaw } }, 1.5, GO);
        s = on.state;
        events.push(...on.events);
      }
      return told(events);
    };
    expect(driving(EAST)).toEqual([]);
    expect(driving(-EAST)).toEqual([{ type: "glow" }]);
  });

  it("makes up no more than a tenth of a second for a long pause", () => {
    const game = begun();
    const later = tickDig(game, game.time + 100, IDLE, COURSE);
    expect(later.state.played - game.played).toBeCloseTo(0.1, 9);
    expect(told(later.events)).toEqual([]);
    expect(later.state.time).toBe(game.time + 100);
  });

  it("keeps the digger at its gear", () => {
    let s = begun();
    let fastest = 0;
    for (let frame = 1; frame <= 10 * FPS; frame++) {
      s = tickDig(s, s.time + STEP, GO, COURSE).state;
      fastest = Math.max(fastest, s.kart.speed);
    }
    expect(fastest).toBeLessThanOrEqual(DIGGING.gear * KART.top + 0.01);
    expect(fastest).toBeGreaterThan(0.9 * DIGGING.gear * KART.top);
  });

  it("finishes after the last truck, cheers, and is done, passed", () => {
    let s = begun(1, 7);
    for (let truck = 1; truck < s.need; truck++) s = run(fillTruck(s).state, DIGGING.leave + 0.1).state;
    const last = fillTruck(s);
    expect(told(last.events).slice(-2)).toEqual([{ type: "full", right: 3, need: 3 }, { type: "finish" }]);
    expect(last.state.phase).toBe("finish");
    expect(digResult(last.state)).toEqual({ right: 3, need: 3, passed: true });
    expect(digGlow(last.state)).toBeNull();
    // Scoop does nothing more, and no truck comes after the last.
    expect(press(at(last.state, COURSE.pile)).events).toEqual([]);
    const cheering = run(last.state, DIGGING.cheer - 0.1, GO);
    expect(told(cheering.events)).toEqual([]);
    expect(cheering.state.kart.speed).toBe(0);
    const done = run(cheering.state, 0.2);
    expect(told(done.events)).toEqual([{ type: "done", passed: true }]);
    expect(done.state.phase).toBe("done");
    expect(told(run(done.state, DIGGING.leave + 1).events)).toEqual([]);
  });

  it("deals the same trucks from the same seed", () => {
    expect(told(playRound(2, 11).events)).toEqual(told(playRound(2, 11).events));
    const dealt = (seed: number) => asks(playRound(2, seed).events).map((ask) => ask.boxes).join(",");
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(dealt)).size).toBeGreaterThan(1);
  });
});

describe("what Scoop would do where the digger stands", () => {
  it("fills the bucket at the sand pile while it is empty, and tips it into the truck while it is full", () => {
    const start = begun();
    expect(scoopWould(at(start, COURSE.pile), COURSE)).toBe("scoop");
    expect(scoopWould(at(filled(start), COURSE.truck), COURSE)).toBe("tip");
  });

  it("does nothing away from both, at the pile with the bucket full, or at the truck with it empty", () => {
    const start = begun();
    expect(scoopWould(at(start, AWAY), COURSE)).toBeNull();
    expect(scoopWould(at(start, COURSE.truck), COURSE)).toBeNull();
    const full = filled(start);
    expect(scoopWould(full, COURSE)).toBeNull();
    expect(scoopWould(at(full, AWAY), COURSE)).toBeNull();
  });

  it("does nothing while the bucket moves, while a full truck drives away, or once the round is over", () => {
    const start = begun();
    expect(scoopWould(press(at(start, COURSE.pile)).state, COURSE)).toBeNull();
    const full = at(filled(start), COURSE.truck);
    expect(scoopWould({ ...full, truck: { ...full.truck, leaving: full.played } }, COURSE)).toBeNull();
    expect(scoopWould({ ...at(start, COURSE.pile), phase: "finish" }, COURSE)).toBeNull();
  });

  it("says just what a press then does, wherever the digger stands and whatever its bucket holds", () => {
    const start = begun();
    const full = filled(start);
    const leaving = { ...full, truck: { ...full.truck, leaving: full.played } };
    let seen = 0;
    for (const state of [start, full, leaving, press(at(start, COURSE.pile)).state]) {
      for (const spot of [COURSE.pile, COURSE.truck, AWAY]) {
        const there = at(state, spot);
        const did = press(there).events.find((event) => event.type === "scoop" || event.type === "tip");
        expect(scoopWould(there, COURSE), `${state.bucket} bucket at ${spot.x}, ${spot.z}`).toBe(did ? did.type : null);
        seen += did ? 1 : 0;
      }
    }
    expect(seen).toBe(2);
  });
});

describe("the way to the place that is lit", () => {
  /** The way lit by two presses that could do nothing, the digger left standing where they were made. */
  const litAt = (state: DigState, spot: { x: number; z: number }): DigState => press(press(at(state, spot)).state).state;

  it("is no way at all until the light comes on, and none again once a scoop has put it out or the round is over", () => {
    const game = begun();
    expect(digGuide(game, COURSE)).toBeNull();
    expect(digGuide(press(at(game, AWAY)).state, COURSE)).toBeNull();
    const lit = litAt(game, AWAY);
    expect(digGlow(lit)).toBe("pile");
    expect(digGuide(lit, COURSE)).not.toBeNull();
    expect(digGuide(filled(lit), COURSE)).toBeNull();
    for (const phase of ["finish", "done"] as const) expect(digGuide({ ...lit, phase }, COURSE), phase).toBeNull();
  });

  it("heads straight for the sand pile while the bucket is empty, from wherever the digger stands, and tells how far it is", () => {
    const game = begun();
    for (const spot of [AWAY, { x: 0, z: 0 }, { x: 31, z: 9 }, { x: 2, z: 18 }]) {
      const guide = digGuide(litAt(game, spot), COURSE);
      const label = `from ${spot.x}, ${spot.z}`;
      expect(guide?.yaw, label).toBeCloseTo(Math.atan2(COURSE.pile.x - spot.x, COURSE.pile.z - spot.z), 9);
      expect(guide?.distance, label).toBeCloseTo(Math.hypot(COURSE.pile.x - spot.x, COURSE.pile.z - spot.z), 9);
    }
    // The stub pile is due east of the middle, twenty metres off.
    expect(digGuide(litAt(game, { x: 0, z: 0 }), COURSE)).toEqual({ yaw: EAST, distance: 20 });
  });

  it("heads for the truck instead once the bucket is full", () => {
    const full = filled(begun());
    for (const spot of [AWAY, { x: 0, z: 0 }, { x: 18, z: 3 }]) {
      const lit = litAt(full, spot);
      expect(digGlow(lit)).toBe("truck");
      const guide = digGuide(lit, COURSE);
      const label = `from ${spot.x}, ${spot.z}`;
      expect(guide?.yaw, label).toBeCloseTo(Math.atan2(COURSE.truck.x - spot.x, COURSE.truck.z - spot.z), 9);
      expect(guide?.distance, label).toBeCloseTo(Math.hypot(COURSE.truck.x - spot.x, COURSE.truck.z - spot.z), 9);
    }
    // The stub truck is twenty metres along heading nought from the middle, a quarter turn from the pile.
    expect(digGuide(litAt(full, { x: 0, z: 0 }), COURSE)).toEqual({ yaw: 0, distance: 20 });
  });

  it("keeps to the lit place as the digger drives, whichever way the digger itself is turned", () => {
    const lit = litAt(begun(), AWAY);
    const before = digGuide(lit, COURSE);
    for (const yaw of [0, 1.3, -2.6, Math.PI]) {
      const turned = { ...lit, kart: { ...lit.kart, yaw } };
      expect(digGuide(turned, COURSE), `turned ${yaw}`).toEqual(before);
    }
    const driven = run(lit, 1.5, GO).state;
    expect(digGlow(driven)).toBe("pile");
    expect(Math.hypot(driven.kart.x - lit.kart.x, driven.kart.z - lit.kart.z)).toBeGreaterThan(1);
    expect(digGuide(driven, COURSE)?.yaw).toBeCloseTo(Math.atan2(COURSE.pile.x - driven.kart.x, COURSE.pile.z - driven.kart.z), 9);
  });
});

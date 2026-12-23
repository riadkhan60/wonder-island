import { describe, expect, it } from "vitest";
import { createRng, pick, randInt } from "@/game/core/rng";
import { BENCH } from "./workbench";
import { GEAR_TOOTH, gearGap, gearRadius } from "./gears";
import {
  GEARS,
  GEAR_TEETH,
  arrowsNow,
  dealGears,
  gearsHint,
  gearsNow,
  pickPeg,
  pressGears,
  putGear,
  sayWay,
  startGears,
  tickGears,
  type GearBoard,
  type GearEvent,
  type GearState,
} from "./gearTrain";

const SEEDS = Array.from({ length: 80 }, (_, i) => i * 31 + 1);
const ROUNDS = [1, 2, 3] as const;
const TURNS = [0, 1, 2] as const;
const each = (look: (board: GearBoard, round: 1 | 2 | 3, turn: number, label: string, seed: number) => void, seeds = SEEDS) => {
  for (const round of ROUNDS) for (const turn of TURNS) for (const seed of seeds) look(dealGears(round, seed, turn), round, turn, `round ${round}, turn ${turn}, seed ${seed}`, seed);
};
const of = <T extends GearEvent["type"]>(events: readonly GearEvent[], type: T) => events.filter((e): e is Extract<GearEvent, { type: T }> => e.type === type);

const play = (s: GearState, seconds: number, dt = 1 / 60, talking: (t: number) => boolean = () => false) => {
  let state = s;
  const events: GearEvent[] = [];
  const times: { t: number; event: GearEvent }[] = [];
  const steps = Math.round(seconds / dt);
  for (let i = 1; i <= steps; i++) {
    const step = tickGears(state, s.time + i * dt, talking(i * dt));
    state = step.state;
    for (const event of step.events) {
      events.push(event);
      times.push({ t: i * dt, event });
    }
  }
  return { state, events, times };
};
const fresh = (round: number, seed: number) => play(startGears(round, seed, 0), 0.1).state;
/** Does what the hint says, to the letter. */
const obey = (s: GearState): GearState => {
  const hint = gearsHint(s);
  if (hint.kind === "go") return pressGears(s, "go").state;
  if (hint.kind === "way") return sayWay(s, hint.way).state;
  return putGear(pickPeg(s, hint.peg).state, hint.teeth).state;
};
/** Everything as it should be, and the handle not turned yet. */
const ready = (s: GearState): GearState => {
  let now = s;
  while (gearsHint(now).kind !== "go") now = obey(now);
  return now;
};
/** A round with its first turns done, and a later one in front of the child. */
const later = (round: number, seed: number, turn: number) => {
  let s = fresh(round, seed);
  for (let i = 0; i < turn; i++) s = play(pressGears(ready(s), "go").state, 12).state;
  expect(s).toMatchObject({ phase: "play", turn, right: turn });
  return s;
};
const share = (x: number) => x - Math.floor(x);

describe("the boards of the Gear Train", () => {
  it("keep every gear on the board, clear of the ones beyond its neighbours, whichever the child chooses", () => {
    each((board, round, _turn, label) => {
      const sizes = round === 2 ? [0] : GEAR_TEETH[round];
      for (const teeth of sizes) {
        // Every place for the child has the same gear on it: the biggest is the worst.
        const gears = board.teeth.map((n, i) => (board.open.includes(i) ? teeth : n));
        const now = gearsNow({ ...fresh(round, 1), board, gears });
        now.forEach((gear, i) => {
          const r = gearRadius(gear.teeth, GEARS.per);
          expect(Math.abs(gear.x) + r, `${label}: gear ${i} of ${teeth}`).toBeLessThan(GEARS.board.width / 2);
          expect(gear.y - r, `${label}: gear ${i} of ${teeth}`).toBeGreaterThan(0.1);
          expect(gear.y + r, `${label}: gear ${i} of ${teeth}`).toBeLessThan(GEARS.board.height - 0.1);
        });
      }
      // Whatever is chosen on one peg, it touches none but its neighbours.
      for (const peg of board.open) {
        for (const teeth of sizes) {
          const gears = board.right.map((n, i) => (i === peg ? teeth : n));
          const now = gearsNow({ ...fresh(round, 1), board, gears });
          now.forEach((gear, i) => {
            if (i !== peg && Math.abs(i - peg) > 1) expect(gearGap(gear, now[peg], GEARS.per), `${label}: ${teeth} on ${peg}, and ${i}`).toBeGreaterThan(0.08);
          });
        }
      }
    });
  });

  it("never run off the board, not even the longest trains of the biggest gears, which are seldom dealt", () => {
    let widest = 0;
    for (let seed = 1; seed <= 24_000; seed++) {
      const board = dealGears(seed % 6 === 0 ? 1 : 2, seed, 2);
      board.pegs.forEach((peg, i) => {
        const r = gearRadius(board.right[i], GEARS.per);
        widest = Math.max(widest, Math.abs(peg.x) + r);
        if (peg.y - r < 0.1 || peg.y + r > GEARS.board.height - 0.1) throw new Error(`seed ${seed}: gear ${i} is off the board`);
      });
    }
    expect(widest).toBeLessThan(GEARS.board.width / 2);
    // The rule is not idle: some come right up to the edge.
    expect(widest).toBeGreaterThan(GEARS.board.width / 2 - 0.3);
  });

  it("leave room between gears that are not neighbours, teeth and all, so that none looks as if it turned another", () => {
    const close: string[] = [];
    for (const round of [1, 2] as const) for (const turn of [0, 1, 2]) for (let seed = 1; seed <= 1500; seed++) {
      const { pegs, right, open } = dealGears(round, seed, turn);
      // One peg at a time has the biggest gear there is on it, which is the worst that a child can do.
      for (let i = 0; i < pegs.length; i++) for (let j = i + 2; j < pegs.length; j++) {
        for (const big of [i, j]) {
          const [a, b] = [i, j].map((at) => ({ ...pegs[at], teeth: at === big && open.includes(at) ? 16 : right[at] }));
          const room = gearGap(a, b, GEARS.per) - 2 * GEAR_TOOTH.tip * GEARS.per;
          if (room < 0.08) close.push(`round ${round}, turn ${turn}, seed ${seed}: gears ${i} and ${j} have ${room.toFixed(3)} m`);
        }
      }
    }
    expect(close.length, close.slice(0, 3).join("; ")).toBe(0);
  }, 30_000);

  it("never want the same gear on every peg, where there are several", () => {
    for (let seed = 1; seed <= 200; seed++) for (const turn of [1, 2]) expect(new Set(dealGears(1, seed, turn).right.slice(1, -1)).size, `turn ${turn}, seed ${seed}`).toBeGreaterThan(1);
  });

  it("have no room for a gear that is too big for the one after it either, though the peg before is empty", () => {
    let looked = 0;
    each((board, round, turn, label) => {
      if (round !== 1 || turn === 0) return;
      const last = board.open[board.open.length - 1];
      for (const teeth of GEAR_TEETH[1]) {
        const gears = board.teeth.map((n, i) => (i === last ? teeth : n));
        expect(gearsNow({ ...fresh(1, 1), board, gears })[last].sits, `${label}: ${teeth}`).toBe(teeth <= board.right[last]);
        if (teeth > board.right[last]) looked++;
      }
    });
    expect(looked).toBeGreaterThan(50);
  });

  it("can each be done: with the right gears every one touches the next, and with any other on any peg the train is broken", () => {
    each((board, round, _turn, label) => {
      const state = { ...fresh(round, 1), board, gears: board.right };
      const now = gearsNow(state);
      for (let i = 1; i < now.length; i++) expect(Math.abs(gearGap(now[i - 1], now[i], GEARS.per)), `${label}: ${i}`).toBeLessThan(1e-6);
      expect(now.every((gear) => gear.sits && gear.turns), label).toBe(true);
      if (round !== 1) return;
      for (const peg of board.open) {
        for (const teeth of [0, ...GEAR_TEETH[1]]) {
          if (teeth === board.right[peg]) continue;
          const wrong = gearsNow({ ...state, gears: board.right.map((n, i) => (i === peg ? teeth : n)) });
          // Everything up to the wrong one turns, and nothing from there on.
          expect(wrong.map((gear) => gear.turns), `${label}: ${teeth} on ${peg}`).toEqual(wrong.map((_, i) => i < peg));
          // Too big, and it does not go on its peg.
          expect(wrong[peg].sits, `${label}: ${teeth} on ${peg}`).toBe(teeth <= board.right[peg]);
        }
      }
    });
  });

  it("have one peg to fill, then two, then three; trains of two or three gears, then four or five, then five or six; and a bell", () => {
    each((board, round, turn, label) => {
      if (round === 1) expect(board.open, label).toEqual(Array.from({ length: turn + 1 }, (_, i) => i + 1));
      if (round === 1) expect(board.teeth, label).toHaveLength(turn + 3);
      if (round === 2) expect(board.open, label).toEqual([]);
      if (round === 2) expect([[2, 3], [4, 5], [5, 6]][turn], label).toContain(board.teeth.length);
      if (round === 3) expect(board.open, label).toEqual([board.teeth.length - 1]);
      if (round === 3) expect(board.teeth.length, label).toBe(turn === 2 ? 3 : 2);
      expect(board.wish !== null, label).toBe(round === 3);
      for (const i of board.open) expect(board.teeth[i], label).toBe(0);
    });
  });

  it("have every size right as often as every other, on every peg", () => {
    for (const round of [1, 3] as const) {
      for (const turn of TURNS) {
        const boards = Array.from({ length: 240 }, (_, i) => dealGears(round, i + 1, turn));
        for (const peg of boards[0].open) {
          for (const teeth of GEAR_TEETH[round]) {
            const often = boards.filter((board) => board.right[peg] === teeth).length / boards.length;
            expect(often, `round ${round}, turn ${turn}, peg ${peg}, ${teeth} teeth`).toBeGreaterThan(0.22);
            expect(often, `round ${round}, turn ${turn}, peg ${peg}, ${teeth} teeth`).toBeLessThan(0.45);
          }
        }
      }
    }
  });

  it("have the last gear turn the one way as often as the other, for a handle turned either way and trains of every length", () => {
    const count = new Map<string, number>();
    for (let seed = 1; seed <= 400; seed++) {
      for (const turn of TURNS) {
        const board = dealGears(2, seed, turn);
        const answer = gearsHint({ ...fresh(2, 1), board, gears: board.right, guess: 0 });
        if (answer.kind !== "way") throw new Error("round 2 asks for a way");
        for (const key of [`turn ${turn}: ${answer.way}`, `handle ${board.way}: ${answer.way}`]) count.set(key, (count.get(key) ?? 0) + 1);
        // The two ends turn the same way when there is an odd number of gears.
        expect(answer.way === board.way).toBe(board.teeth.length % 2 === 1);
      }
    }
    for (const key of ["turn 0", "turn 1", "turn 2", "handle 1", "handle -1"]) {
      const [a, b] = [count.get(`${key}: 1`)!, count.get(`${key}: -1`)!];
      expect(a / (a + b), key).toBeGreaterThan(0.4);
      expect(a / (a + b), key).toBeLessThan(0.6);
    }
  });

  it("wish in the third round for a bell that rings a whole number of times in so many turns, by what the gears are: twice the teeth, half the turns", () => {
    const wishes = new Set<string>();
    each((board, round, _turn, label) => {
      if (round !== 3) return;
      const { rings, turns } = board.wish!;
      wishes.add(`${rings} in ${turns}`);
      expect(rings * board.right[board.right.length - 1], label).toBe(turns * board.teeth[0]);
      // Said as simply as it can be.
      expect(Math.min(rings, turns), label).toBe(1);
    });
    expect([...wishes].sort()).toEqual(["1 in 1", "1 in 2", "1 in 4", "2 in 1", "4 in 1"]);
    // Each size of gear is the right one once in a round.
    for (const seed of SEEDS) expect(TURNS.map((turn) => dealGears(3, seed, turn).right).map((r) => r[r.length - 1]).sort((a, b) => a - b)).toEqual([...GEAR_TEETH[3]]);
  });

  it("are the same for the same seed, and others for the next", () => {
    expect(dealGears(1, 5, 2)).toEqual(dealGears(1, 5, 2));
    const all = [new Set<string>(), new Set<string>(), new Set<string>()];
    each((board, round) => all[round - 1].add(JSON.stringify(board)));
    for (const round of [1, 2]) expect(all[round - 1].size).toBeGreaterThan(SEEDS.length * 3 * 0.95);
    // Three sizes, for each size of handle, with or without a gear between: few, but enough for many days.
    expect(all[2].size).toBeGreaterThan(20);
  });
});

describe("a round of the Gear Train", () => {
  it("is won by three trains that run, and is kept before the cheer", () => {
    for (const round of ROUNDS) {
      let s = fresh(round, 21);
      const events: GearEvent[] = [];
      for (const turn of TURNS) {
        expect(s.board).toEqual(dealGears(round, 21, turn));
        const sent = pressGears(ready(s), "go");
        expect(sent.events.map((e) => e.type)).toEqual(["turn"]);
        const ran = play(sent.state, 12);
        events.push(...ran.events);
        s = ran.state;
      }
      expect(s).toMatchObject({ phase: "done", right: 3 });
      expect(of(events, "right").map((e) => e.right)).toEqual([1, 2, 3]);
      expect(events.slice(-3).map((e) => e.type)).toEqual(["right", "finish", "done"]);
    }
  });

  it("asks for each turn as it is: the pegs to fill, how long the train is, or how the bell is to ring", () => {
    for (const round of ROUNDS) {
      const s = startGears(round, 4, 0);
      const [ask] = of(play(s, 0.1).events, "ask");
      expect(ask).toEqual({ type: "ask", round, turn: 0, first: true, pegs: s.board.open.length, length: s.board.teeth.length, prize: s.board.prize, wish: s.board.wish });
    }
    // In the first round there is something to be set going, another each turn.
    for (const seed of SEEDS) expect(new Set(TURNS.map((turn) => dealGears(1, seed, turn).prize)).size).toBe(3);
    each((board, round, _turn, label) => expect(board.prize !== null, label).toBe(round === 1));
  });

  it("takes a train that does not reach as a try: it says which peg and why, and the gears are still there", () => {
    const why = new Set<string>();
    const rng = createRng(8);
    for (const seed of SEEDS) {
      const s = later(1, seed, seed % 3);
      const gears = s.board.teeth.map((n, i) => (s.board.open.includes(i) ? pick(rng, [0, ...GEAR_TEETH[1]]) : n));
      if (gears.join() === s.board.right.join()) continue;
      const { state, events } = play(pressGears({ ...s, gears }, "go").state, 7);
      expect(of(events, "right")).toEqual([]);
      const [other] = of(events, "other");
      const first = s.board.open.find((i) => gears[i] !== s.board.right[i])!;
      expect(other).toMatchObject({ peg: first, why: gears[first] === 0 ? "empty" : gears[first] < s.board.right[first] ? "small" : "big" });
      why.add(other.why);
      // "Try a bigger gear!" is said of the peg with the ring round it, which is the one that the buttons change.
      expect(state).toMatchObject({ phase: "play", gears, tries: 1, board: s.board, pick: first });
    }
    expect([...why].sort()).toEqual(["big", "empty", "small"]);
  });

  it("answers a wrong way with the true one, and brings another train of the same length", () => {
    let same = 0;
    for (const seed of SEEDS) {
      const s = later(2, seed, seed % 3);
      const hint = gearsHint(s);
      if (hint.kind !== "way") throw new Error("round 2 asks for a way");
      const said = sayWay(s, hint.way === 1 ? -1 : 1).state;
      const { state, events } = play(pressGears(said, "go").state, 9);
      expect(of(events, "other")).toEqual([{ type: "other", why: "way", way: hint.way, length: s.board.teeth.length }]);
      // The new one is asked about too.
      expect(of(events, "ask")).toHaveLength(1);
      expect(state).toMatchObject({ phase: "play", tries: 1, guess: 0, right: s.right, turn: s.turn });
      expect(state.board).not.toEqual(s.board);
      expect(state.board.teeth).toHaveLength(s.board.teeth.length);
      const next = gearsHint(state);
      if (next.kind === "way" && next.way === hint.way) same++;
    }
    // What was right before says nothing of the next one.
    expect(same / SEEDS.length).toBeGreaterThan(0.3);
    expect(same / SEEDS.length).toBeLessThan(0.7);
  });

  it("rings the bell as the gears are, no more and no less, and counts it out", () => {
    for (const seed of SEEDS) {
      const s = later(3, seed, seed % 3);
      const { turns, rings } = s.board.wish!;
      const last = s.board.teeth.length - 1;
      for (const teeth of GEAR_TEETH[3]) {
        const { events, times } = play(pressGears(putGear(s, teeth).state, "go").state, 9);
        const rang = of(events, "ring").map((e) => e.rings);
        const due = Math.floor((turns * s.board.teeth[0]) / teeth);
        expect(rang).toEqual(Array.from({ length: due }, (_, i) => i + 1));
        expect(of(events, "round").map((e) => e.turns)).toEqual(Array.from({ length: turns }, (_, i) => i + 1));
        if (teeth === s.board.right[last]) {
          expect(rang).toHaveLength(rings);
          expect(of(events, "right")).toHaveLength(1);
        } else {
          expect(of(events, "other")).toEqual([{ type: "other", why: "bell", rings: due, turns, wish: s.board.wish }]);
        }
        // Slowly enough to be counted.
        const at = times.filter((h) => h.event.type === "ring").map((h) => h.t);
        for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(0.9);
      }
    }
  });

  it("lets the child look at it all for a moment before it says how it went", () => {
    for (const round of ROUNDS) {
      let now = pressGears(ready(fresh(round, 4)), "go").state;
      let still = 0;
      while (now.phase === "run") {
        const next = tickGears(now, now.time + 1 / 60).state;
        still = next.gone === now.gone ? still + 1 / 60 : 0;
        now = next;
      }
      expect(still, `round ${round}`).toBeGreaterThan(0.8);
      expect(still, `round ${round}`).toBeLessThan(1.4);
    }
  });

  it("sets the bell back after a try, and waits for quiet each time before it is counted", () => {
    const s = fresh(3, 5);
    const wrong = GEAR_TEETH[3].find((teeth) => teeth !== s.board.right[1])!;
    const after = play(pressGears(putGear(s, wrong).state, "go").state, 9).state;
    expect(after).toMatchObject({ phase: "play", tries: 1, gone: 0 });
    expect(gearsNow(after)[0].angle).toBeCloseTo(0, 9);
    const again = play(pressGears(ready(after), "go").state, 12, 1 / 60, (t) => t < 2).times;
    const rings = again.filter((h) => h.event.type === "ring");
    expect(rings[0].event).toEqual({ type: "ring", rings: 1 });
    expect(again.filter((h) => h.event.type === "ring" || h.event.type === "round")[0].t).toBeGreaterThan(2);
  });

  it("says nothing of the count without a gear on the last peg, or a way that has not been said: that is no try", () => {
    const bell = fresh(3, 5);
    expect(pressGears(bell, "go")).toMatchObject({ state: { phase: "play", tries: 0 }, events: [{ type: "nudge", why: "gear" }] });
    const way = fresh(2, 5);
    expect(pressGears(way, "go")).toMatchObject({ state: { phase: "play", tries: 0 }, events: [{ type: "nudge", why: "way" }] });
  });

  it("does not let the bell ring while somebody is talking, but not even the longest talker keeps a child waiting for ever", () => {
    const s = pressGears(ready(fresh(3, 5)), "go").state;
    const heard = play(s, 12, 1 / 60, (t) => t < 3).times.filter((h) => h.event.type === "round" || h.event.type === "ring");
    const usual = play(s, 12).times.filter((h) => h.event.type === "round" || h.event.type === "ring");
    expect(heard).toHaveLength(usual.length);
    expect(heard[0].t - usual[0].t).toBeGreaterThan(3);
    expect(heard[0].t - usual[0].t).toBeLessThan(3.6);
    const chatter = play(s, 22, 1 / 60, () => true).times.filter((h) => h.event.type === "ring");
    expect(chatter.length).toBeGreaterThan(0);
    expect(chatter[0].t).toBeLessThan(BENCH.longestHush + 7);
    // In the first two rounds there is nothing to be counted, and nobody waits.
    const first = pressGears(ready(fresh(1, 5)), "go").state;
    expect(play(first, 3, 1 / 60, () => true).state.gone).toBeGreaterThan(5);
  });
});

describe("the buttons of the Gear Train", () => {
  it("pick out a peg, and put a bigger or a smaller gear on it, or none", () => {
    const s = later(1, 7, 2);
    expect(s.pick).toBe(1);
    const bigger = pressGears(s, "up");
    expect(bigger.state.gears[1]).toBe(8);
    expect(bigger.events).toMatchObject([{ type: "put", peg: 1, teeth: 8 }]);
    const biggest = pressGears(pressGears(bigger.state, "up").state, "up").state;
    expect(biggest.gears[1]).toBe(16);
    expect(pressGears(biggest, "up")).toMatchObject({ state: { gears: biggest.gears }, events: [{ type: "nudge", why: "biggest" }] });
    const next = pressGears(biggest, "right");
    expect(next).toMatchObject({ state: { pick: 2 }, events: [{ type: "pick", peg: 2 }] });
    expect(pressGears(next.state, "down")).toMatchObject({ events: [{ type: "nudge", why: "empty" }] });
    const back = pressGears(pressGears(next.state, "left").state, "down").state;
    expect(back).toMatchObject({ pick: 1 });
    expect(back.gears[1]).toBe(12);
    // Down past the smallest, and the peg is empty again.
    expect(pressGears(pressGears(back, "down").state, "down").state.gears[1]).toBe(0);
    // It stops at the first peg and the last.
    expect(pressGears(s, "left")).toMatchObject({ state: { pick: s.pick }, events: [{ type: "end" }] });
    expect(pressGears(pickPeg(s, 3).state, "right")).toMatchObject({ state: { pick: 3 }, events: [{ type: "end" }] });
  });

  it("take a size, a peg or a way straight from a tap, and nothing that there is not", () => {
    const s = later(1, 7, 2);
    expect(pickPeg(s, 3).state.pick).toBe(3);
    expect(putGear(pickPeg(s, 3).state, 16).state.gears).toEqual(s.gears.map((n, i) => (i === 3 ? 16 : n)));
    expect(pickPeg(s, 0)).toEqual({ state: s, events: [] });
    expect(pickPeg(s, 4)).toEqual({ state: s, events: [] });
    expect(putGear(s, 9)).toEqual({ state: s, events: [] });
    expect(sayWay(s, 1)).toEqual({ state: s, events: [] });
    const way = fresh(2, 7);
    expect(sayWay(way, -1)).toMatchObject({ state: { guess: -1 }, events: [{ type: "say", way: -1 }] });
    expect(putGear(way, 8)).toEqual({ state: way, events: [] });
  });

  it("say which way the last will turn with left and right: right for the way a clock goes", () => {
    const s = fresh(2, 7);
    expect(pressGears(s, "right").state.guess).toBe(1);
    expect(pressGears(pressGears(s, "right").state, "left").state.guess).toBe(-1);
    for (const press of ["up", "down"] as const) expect(pressGears(s, press)).toMatchObject({ state: { guess: s.guess }, events: [{ type: "end" }] });
  });

  it("tell of each gear that is put on how it sits: touching, loose, or too big for its place", () => {
    const sits = new Set<string>();
    for (const seed of SEEDS) {
      const s = later(1, seed, seed % 3);
      for (const teeth of GEAR_TEETH[1]) {
        const [put] = of(putGear(s, teeth).events, "put");
        sits.add(put.sits);
        expect(put.sits, `seed ${seed}, ${teeth}`).toBe(teeth === s.board.right[1] ? "touching" : teeth < s.board.right[1] ? "loose" : "big");
      }
    }
    expect([...sits].sort()).toEqual(["big", "loose", "touching"]);
  });

  it("do nothing while the gears turn: no paw goes near them", () => {
    for (const round of ROUNDS) {
      const sent = play(pressGears(ready(fresh(round, 3)), "go").state, 0.5).state;
      for (const press of ["left", "right", "up", "down", "go"] as const) expect(pressGears(sent, press)).toEqual({ state: sent, events: [] });
      expect(putGear(sent, 8)).toEqual({ state: sent, events: [] });
      expect(pickPeg(sent, 1)).toEqual({ state: sent, events: [] });
      expect(sayWay(sent, 1)).toEqual({ state: sent, events: [] });
    }
  });
});

describe("the help in the Gear Train", () => {
  it("is true from every state there can be, and leads to a train that runs in as few steps as there are things to change", () => {
    const rng = createRng(4);
    for (const seed of SEEDS) {
      for (const round of ROUNDS) {
        const s = later(round, seed, seed % 3);
        const gears = s.board.teeth.map((n, i) => (s.board.open.includes(i) ? pick(rng, [0, ...(round === 2 ? [] : GEAR_TEETH[round])]) : n));
        let now: GearState = { ...s, gears, guess: round === 2 ? pick(rng, [-1, 0, 1] as const) : 0, pick: s.board.open.length ? pick(rng, s.board.open) : 0 };
        const changes = round === 2 ? 1 : gears.filter((n, i) => n !== s.board.right[i]).length;
        let steps = 0;
        while (gearsHint(now).kind !== "go") {
          now = obey(now);
          expect(++steps).toBeLessThanOrEqual(changes);
        }
        expect(of(play(pressGears(now, "go").state, 9).events, "right"), `round ${round}, seed ${seed}`).toHaveLength(1);
      }
    }
  });

  it("is lit after a quiet spell, which it says, and again after each next one; or after two tries", () => {
    for (const round of ROUNDS) {
      const s = fresh(round, 6);
      const { events, state } = play(s, 45);
      const told = of(events, "remind");
      expect(told.length).toBeGreaterThanOrEqual(4);
      expect(told.map((e) => e.plain)).toEqual([true, ...told.slice(1).map(() => false)]);
      expect(told[1].hint).toEqual(gearsHint(state));
      expect(state.lit).toBe(true);
    }
    let s = fresh(1, 6);
    for (let i = 0; i < 2; i++) s = play(pressGears(s, "go").state, 7).state;
    expect(s).toMatchObject({ tries: 2, lit: true });
  });

  it("shows in the second round which way each gear turns but the last, once it is lit; and all of them, one by one, once the handle is turned", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const s = later(2, seed, seed % 3);
      const n = s.board.teeth.length;
      expect(arrowsNow(s)).toBe(1);
      expect(arrowsNow({ ...s, lit: true })).toBe(n - 1);
      let now = pressGears(ready(s), "go").state;
      let last = 1;
      let all = 0;
      while (now.phase === "run") {
        now = tickGears(now, now.time + 1 / 60).state;
        const lit = arrowsNow(now);
        expect(lit - last).toBeGreaterThanOrEqual(0);
        expect(lit - last).toBeLessThanOrEqual(1);
        last = lit;
        if (lit === n) all += 1 / 60;
      }
      // They are all there to be looked at for a while before it says how it went.
      expect(all).toBeGreaterThan(0.8);
    }
  });
});

describe("the gears as they are to be seen", () => {
  it("turn each other the opposite way, a small one quicker, and always with a tooth in a gap", () => {
    for (const round of ROUNDS) {
      for (const seed of SEEDS.slice(0, 12)) {
        const s = later(round, seed, seed % 3);
        let now = pressGears(ready(s), "go").state;
        let was = gearsNow(now);
        let turned = 0;
        while (now.phase === "run") {
          now = tickGears(now, now.time + 1 / 60).state;
          const is = gearsNow(now);
          const by = is.map((gear, i) => gear.angle - was[i].angle);
          is.forEach((gear, i) => {
            // The handle's own way: an angle grows against the clock.
            expect(Math.sign(by[0]) * -s.board.way).toBeGreaterThanOrEqual(0);
            // No gear turns more than twice a second, and none jumps.
            expect(Math.abs(by[i])).toBeLessThan((Math.PI * 4) / 60);
            if (i === 0) return;
            expect(by[i] * gear.teeth).toBeCloseTo(-by[i - 1] * is[i - 1].teeth, 6);
            const towards = Math.atan2(gear.y - is[i - 1].y, gear.x - is[i - 1].x);
            const tooth = (g: typeof gear, to: number) => ((to - g.angle) / (Math.PI * 2)) * g.teeth;
            expect(Math.abs(share(tooth(is[i - 1], towards) + tooth(gear, towards + Math.PI)) - 0.5)).toBeLessThan(1e-6);
          });
          turned += Math.abs(by[0]);
          was = is;
        }
        expect(turned).toBeGreaterThan(Math.PI);
      }
    }
  });

  it("starts and stops gently", () => {
    let now = pressGears(ready(fresh(1, 9)), "go").state;
    const pace: number[] = [];
    while (now.phase === "run") {
      const next = tickGears(now, now.time + 1 / 60).state;
      pace.push((next.gone - now.gone) * 60);
      now = next;
    }
    const top = Math.max(...pace);
    expect(pace[2]).toBeLessThan(top * 0.35);
    for (let i = 1; i < pace.length; i++) expect(Math.abs(pace[i] - pace[i - 1])).toBeLessThan(top * 0.2);
  });

  it("goes the same at 30, 60, 90, 120 and 144 frames a second", () => {
    const rng = createRng(2);
    for (let n = 0; n < 6; n++) {
      const s = pressGears(ready(later(3, randInt(rng, 1, 999), n % 3)), "go").state;
      const told = (rate: number) => play(s, 9, 1 / rate).times.map((h) => [h.event.type, h.t] as const);
      const usual = told(60);
      for (const rate of [30, 90, 120, 144]) {
        const now = told(rate);
        expect(now.map((h) => h[0])).toEqual(usual.map((h) => h[0]));
        now.forEach((h, i) => expect(Math.abs(h[1] - usual[i][1]), `${rate}: ${h[0]}`).toBeLessThan(0.09));
      }
    }
  });
});

import { describe, expect, it } from "vitest";
import { createRng, pick, randInt } from "@/game/core/rng";
import { BENCH } from "./workbench";
import {
  ORDERS,
  YARD,
  cellAt,
  dealOrders,
  layOrder,
  liftOrder,
  nextIsMade,
  ordersHint,
  ordersSolved,
  pressOrders,
  robotsNow,
  runOrders,
  startOrders,
  tickOrders,
  turnOf,
  type OrderCard,
  type OrdersBoard,
  type OrdersEvent,
  type OrdersState,
} from "./robotOrders";

const SEEDS = Array.from({ length: 60 }, (_, i) => i * 37 + 1);
const ROUNDS = [1, 2, 3] as const;
const TURNS = [0, 1, 2] as const;
const each = (look: (board: OrdersBoard, round: 1 | 2 | 3, turn: number, seed: number) => void, seeds = SEEDS) => {
  for (const round of ROUNDS) for (const turn of TURNS) for (const seed of seeds) look(dealOrders(round, seed, turn), round, turn, seed);
};

/** Every row of cards there is, up to a length. */
function rows(cards: readonly OrderCard[], most: number): OrderCard[][] {
  let last: OrderCard[][] = [[]];
  const all: OrderCard[][] = [];
  for (let n = 0; n < most; n++) {
    last = last.flatMap((row) => cards.map((card) => [...row, card]));
    all.push(...last);
  }
  return all;
}

/** A yard to try things out in: one robot in the middle of the south wall, facing north, and nothing else in it. */
const plain = (more: Partial<OrdersBoard> = {}): OrdersBoard => ({
  crates: [],
  robots: [{ id: "tock", start: { col: 3, row: 5, way: 0 }, home: cellAt(3, 2) }],
  trail: [],
  cards: ["forward", "left", "right", "until"],
  slots: 6,
  times: 1,
  ...more,
});
const last = (board: OrdersBoard, row: readonly OrderCard[]) => {
  const steps = runOrders(board, row);
  return steps[steps.length - 1].poses;
};

const play = (s: OrdersState, seconds: number, dt = 1 / 60, talking = false) => {
  let state = s;
  const events: OrdersEvent[] = [];
  const steps = Math.round(seconds / dt);
  for (let i = 1; i <= steps; i++) {
    const step = tickOrders(state, s.time + i * dt, talking);
    state = step.state;
    events.push(...step.events);
  }
  return { state, events };
};
const lay = (s: OrdersState, row: readonly OrderCard[]) => row.reduce((state, card) => layOrder(state, state.board.cards.indexOf(card)).state, s);
const of = <T extends OrdersEvent["type"]>(events: readonly OrdersEvent[], type: T) => events.filter((e): e is Extract<OrdersEvent, { type: T }> => e.type === type);
/** A round with its first turns done, and a later one in front of the child. */
const later = (round: number, seed: number, turn: number) => {
  let s = play(startOrders(round, seed, 0), 0.1).state;
  for (let i = 0; i < turn; i++) s = play(pressOrders(lay(s, s.answers[0]), "go").state, 14).state;
  expect(s).toMatchObject({ phase: "play", turn, right: turn });
  return s;
};
/** A shortest row that brings everybody home. */
const answer = (board: OrdersBoard) => rows(board.cards, board.slots).find((row) => ordersSolved(board, row))!;

describe("the robot", () => {
  it("does exactly what the cards say, one after another", () => {
    expect(last(plain(), ["forward"])[0]).toEqual({ col: 3, row: 4, way: 0 });
    expect(last(plain(), ["left"])[0]).toEqual({ col: 3, row: 5, way: 3 });
    expect(last(plain(), ["right"])[0]).toEqual({ col: 3, row: 5, way: 1 });
    expect(last(plain(), ["forward", "right", "forward", "forward"])[0]).toEqual({ col: 5, row: 4, way: 1 });
    expect(last(plain(), ["left", "forward", "left", "left"])[0]).toEqual({ col: 2, row: 5, way: 1 });
    expect(runOrders(plain(), ["forward", "right"]).map((s) => [s.card, s.moves[0]])).toEqual([
      [0, "go"],
      [1, "turn"],
    ]);
  });

  it("stops softly at a wall or a crate, stays where it is, and goes on with the next card", () => {
    const board = plain({ crates: [cellAt(3, 3)] });
    const steps = runOrders(board, ["forward", "forward", "right", "forward"]);
    expect(steps.map((s) => s.moves[0])).toEqual(["go", "bump", "turn", "go"]);
    expect(steps[3].poses[0]).toEqual({ col: 4, row: 4, way: 1 });
    expect(last(plain(), ["right", "forward", "forward", "forward", "forward", "forward"])[0]).toEqual({ col: 6, row: 5, way: 1 });
  });

  it("goes on until the wall however far that is, and until a crate just the same", () => {
    expect(last(plain(), ["until"])[0]).toEqual({ col: 3, row: 0, way: 0 });
    expect(last(plain({ crates: [cellAt(3, 1)] }), ["until", "left", "until"])[0]).toEqual({ col: 0, row: 2, way: 3 });
    // At the wall already, it bumps it once and goes on.
    expect(runOrders(plain(), ["until", "until", "right"]).map((s) => [s.card, s.moves[0]])).toEqual([...Array.from({ length: 5 }, () => [0, "go"]), [1, "bump"], [2, "turn"]]);
  });

  it("does the whole row three times over where it is told to", () => {
    const steps = runOrders(plain({ times: 3 }), ["forward", "right", "forward", "left"]);
    expect(steps).toHaveLength(12);
    expect(steps.map((s) => s.pass)).toEqual([0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2]);
    expect(steps[11].poses[0]).toEqual({ col: 6, row: 2, way: 0 });
  });

  it("comes with a friend who does the same cards at the same time; the one who is there first waits, and neither ever stands on the other", () => {
    const two = plain({ robots: [{ id: "tock", start: { col: 1, row: 5, way: 0 }, home: cellAt(1, 0) }, { id: "tick", start: { col: 4, row: 2, way: 0 }, home: cellAt(4, 0) }] });
    const steps = runOrders(two, ["until"]);
    expect(steps.map((s) => s.moves)).toEqual([["go", "go"], ["go", "go"], ["go", "wait"], ["go", "wait"], ["go", "wait"]]);
    expect(ordersSolved(two, ["until"])).toBe(true);
  });

  it("never lets one robot on to the other's tile, nor the two through each other", () => {
    const pair = (a: [number, number, 0 | 1 | 2 | 3], b: [number, number, 0 | 1 | 2 | 3]) =>
      plain({ robots: [{ id: "tock", start: { col: a[0], row: a[1], way: a[2] }, home: 0 }, { id: "tick", start: { col: b[0], row: b[1], way: b[2] }, home: 1 }] });
    // Sent at each other with an even gap and an odd one, across each other's way, and one behind the other.
    const pairs = [pair([1, 3, 1], [4, 3, 3]), pair([1, 3, 1], [5, 3, 3]), pair([1, 3, 1], [2, 4, 0]), pair([2, 4, 0], [1, 3, 1]), pair([2, 1, 0], [2, 2, 0]), pair([2, 2, 0], [2, 1, 0])];
    for (const board of pairs) {
      for (const row of rows(["forward", "left", "until"], 4)) {
        let was = board.robots.map((r) => cellAt(r.start.col, r.start.row));
        for (const step of runOrders(board, row)) {
          const is = step.poses.map((p) => cellAt(p.col, p.row));
          expect(is[0]).not.toBe(is[1]);
          expect(is[0] === was[1] && is[1] === was[0]).toBe(false);
          // Each has moved just when it is said to have.
          expect(step.moves.map((m) => m === "go")).toEqual(is.map((cell, i) => cell !== was[i]));
          was = is;
        }
      }
    }
    // Tick stops for Tock, and has then done with its card, though the way is free a moment later.
    expect(last(pairs[2], ["until"])).toMatchObject([{ col: 6, row: 3 }, { col: 2, row: 4 }]);
    // One right behind the other, they go along together.
    expect(runOrders(pair([2, 3, 0], [2, 4, 0]), ["forward"])[0].moves).toEqual(["go", "go"]);
  });
});

describe("the yards of Robot Orders", () => {
  it("can each be done, in just as many cards as the turn is meant to take, and have room for a card or more too many", () => {
    each((board, round, turn, seed) => {
      const shortest = answer(board);
      expect(shortest, `round ${round}, turn ${turn}, seed ${seed}`).toBeDefined();
      const [least, most] = ORDERS.lengths[round - 1][turn];
      expect(shortest.length, `round ${round}, turn ${turn}, seed ${seed}`).toBeGreaterThanOrEqual(least);
      expect(shortest.length, `round ${round}, turn ${turn}, seed ${seed}`).toBeLessThanOrEqual(most);
      expect(board.slots).toBeGreaterThan(shortest.length);
      expect(board.slots).toBeLessThanOrEqual(6);
    }, SEEDS.slice(0, 25));
  }, 60_000);

  it("are in the yard, with nobody and nothing on top of anybody, and nobody home before they start", () => {
    each((board) => {
      const taken = [...board.crates, ...board.robots.map((r) => cellAt(r.start.col, r.start.row)), ...board.robots.map((r) => r.home)];
      expect(new Set(taken).size).toBe(taken.length);
      for (const cell of [...taken, ...board.trail]) {
        expect(cell).toBeGreaterThanOrEqual(0);
        expect(cell).toBeLessThan(YARD.cols * YARD.rows);
      }
    });
  });

  it("start easily: facing away from the child, so that the robot's left is their own left", () => {
    for (const seed of SEEDS) for (const round of ROUNDS) expect(dealOrders(round, seed, 0).robots.every((r) => r.start.way === 0), `round ${round}`).toBe(true);
    // After that they may face any way, both the same.
    for (const round of ROUNDS) {
      const ways = new Set(SEEDS.map((seed) => dealOrders(round, seed, 1).robots.map((r) => r.start.way).join()));
      expect([...ways].sort()).toEqual(round === 3 ? ["0,0", "1,1", "2,2", "3,3"] : ["0", "1", "2", "3"]);
    }
  });

  it("have in the second round a painted way of three equal parts, which the shortest row follows to the mat", () => {
    each((board, round) => {
      if (round !== 2) expect(board.trail).toEqual([]);
    });
    each((board, round, turn, seed) => {
      if (round !== 2) return;
      expect(board.times).toBe(3);
      expect(board.robots).toHaveLength(1);
      const [robot] = board.robots;
      const label = `turn ${turn}, seed ${seed}`;
      expect(board.trail[0], label).toBe(cellAt(robot.start.col, robot.start.row));
      expect(board.trail[board.trail.length - 1], label).toBe(robot.home);
      expect(new Set(board.trail).size, label).toBe(board.trail.length);
      expect((board.trail.length - 1) % 3, label).toBe(0);
      // Some row that follows it exactly is as short as any.
      const least = answer(board).length;
      const follows = rows(board.cards, least).filter((row) => {
        const cells = [board.trail[0], ...runOrders(board, row).filter((s) => s.moves[0] === "go").map((s) => cellAt(s.poses[0].col, s.poses[0].row))];
        return cells.join() === board.trail.join();
      });
      expect(follows.length, label).toBeGreaterThan(0);
      // The way turns, or there would be no pattern to find; and it is a way worth going.
      expect(follows[0].some((card) => card !== "forward"), label).toBe(true);
      expect(board.trail.length, label).toBeGreaterThan(6);
      // It never turns round on the spot, which paint on a tile cannot show.
      follows.forEach((row) => row.forEach((card, i) => expect(card !== "forward" && card === row[(i + 1) % row.length], label).toBe(false)));
    }, Array.from({ length: 150 }, (_, i) => i + 1));
  }, 60_000);

  it("need \"until\" in the third round: two robots, not equally far from their walls, and no row without it brings both home", () => {
    each((board, round, turn, seed) => {
      expect(board.cards.includes("until")).toBe(round === 3);
      if (round !== 3) return;
      const label = `turn ${turn}, seed ${seed}`;
      expect(board.robots.map((r) => r.id)).toEqual(["tock", "tick"]);
      for (const row of rows(["forward", "left", "right"], board.slots)) expect(ordersSolved(board, row), `${label}: ${row}`).toBe(false);
      const went = [0, 1].map((i) => runOrders(board, answer(board)).filter((s) => s.moves[i] === "go").length);
      expect(went[0], label).not.toBe(went[1]);
      expect(Math.min(...went), label).toBeGreaterThan(0);
    }, SEEDS.slice(0, 25));
  }, 60_000);

  it("have crates that matter in the last yard: in the way of a row that would do as well without them, and in the end one that a robot runs up to", () => {
    each((board, round, turn, seed) => {
      if (turn !== 2 || round === 2) return;
      const label = `round ${round}, turn ${turn}, seed ${seed}`;
      const least = answer(board).length;
      if (round === 1) {
        const empty = { ...board, crates: [] };
        const blocked = rows(board.cards, least).filter((row) => ordersSolved(empty, row) && !ordersSolved(board, row));
        expect(blocked.length, label).toBeGreaterThan(0);
        return;
      }
      // Some shortest row has a robot stop on its way at a crate, and not at the wall.
      const stops = rows(board.cards, least).filter((row) => row.length === least && ordersSolved(board, row)).some((row) => {
        const empty = { ...board, crates: [] };
        return !ordersSolved(empty, row);
      });
      expect(stops, label).toBe(true);
    }, SEEDS.slice(0, 40));
  }, 60_000);

  it("begin with a turn as well as with a step", () => {
    for (const round of ROUNDS) {
      const first = new Map<string, number>();
      for (let seed = 1; seed <= 120; seed++) {
        const card = answer(dealOrders(round, seed, seed % 3))[0];
        first.set(card, (first.get(card) ?? 0) + 1);
      }
      const turned = (first.get("left") ?? 0) + (first.get("right") ?? 0);
      expect(turned, `round ${round}`).toBeGreaterThan(20);
      expect(turned, `round ${round}`).toBeLessThan(100);
    }
  }, 60_000);

  it("ask for left as often as for right, and have their mats all over the yard", () => {
    for (const round of ROUNDS) {
      const count = { left: 0, right: 0 };
      const mats = [0, 0, 0, 0];
      for (let seed = 1; seed <= 150; seed++) {
        const board = dealOrders(round, seed, 1 + (seed % 2));
        // Where there are several shortest rows, each counts for its share.
        const least = answer(board).length;
        const shortest = rows(board.cards, least).filter((row) => row.length === least && ordersSolved(board, row));
        for (const row of shortest) for (const card of row) if (card === "left" || card === "right") count[card] += 1 / shortest.length;
        for (const robot of board.robots) mats[(robot.home % YARD.cols < 3.5 ? 0 : 1) + (Math.floor(robot.home / YARD.cols) < YARD.rows / 2 ? 0 : 2)]++;
      }
      expect(count.left / (count.left + count.right), `round ${round}`).toBeGreaterThan(0.38);
      expect(count.left / (count.left + count.right), `round ${round}`).toBeLessThan(0.62);
      const all = mats.reduce((sum, n) => sum + n, 0);
      for (const n of mats) expect(n / all, `round ${round}: ${mats}`).toBeGreaterThan(0.08);
    }
  }, 60_000);

  it("are the same for the same seed, and others for the next turn and the next seed", () => {
    expect(dealOrders(3, 5, 2)).toEqual(dealOrders(3, 5, 2));
    const all = new Set<string>();
    each((board) => all.add(JSON.stringify(board)));
    expect(all.size).toBeGreaterThan(SEEDS.length * 9 * 0.85);
  });
});

describe("the making of a yard", () => {
  /** What to press for a row that comes out. */
  const helped = (s: OrdersState) => {
    const hint = ordersHint(s);
    if (hint.kind !== "lay") return hint.kind === "take" ? "down" : "go";
    const to = s.board.cards.indexOf(hint.card);
    return to === s.pick ? "up" : to > s.pick ? "right" : "left";
  };

  it("goes in small steps, for made in one it would stop a slow phone for as long as several pictures", () => {
    for (const round of ROUNDS) {
      for (const seed of SEEDS.slice(0, 12)) {
        const making = turnOf(round, seed, 2);
        let steps = 1;
        let step = making.next();
        while (!step.done) {
          steps++;
          step = making.next();
        }
        expect(step.value!.board).toEqual(dealOrders(round, seed, 2));
        // The rows that are looked through for the ones that come out, at the most fifty to a step.
        const { cards, slots } = step.value!.board;
        const all = Array.from({ length: slots }, (_, n) => cards.length ** (n + 1)).reduce((a, b) => a + b);
        expect(steps, `round ${round}, seed ${seed}`).toBeGreaterThan(all / 50);
      }
    }
  });

  it("is over before the turn before it is, for a child as quick as any on a phone that shows only ten pictures a second", () => {
    let turns = 0;
    let late = 0;
    for (const round of ROUNDS) {
      for (const seed of SEEDS.slice(0, 20)) {
        let s = startOrders(round, seed, 0);
        // Nothing of the yard after this one is there as this one begins.
        expect(nextIsMade(s)).toBe(false);
        for (let i = 1; i < 2000 && s.turn < 2; i++) {
          const { turn } = s;
          const ready = nextIsMade(s);
          if (s.phase === "play" && i % 5 === 0) s = pressOrders(s, helped(s)).state;
          s = tickOrders(s, i / 10).state;
          if (s.turn === turn) continue;
          turns++;
          if (!ready) late++;
          expect(s.board).toEqual(dealOrders(round, seed, s.turn));
        }
        expect(s.turn).toBe(2);
        // After the last there is none to be made.
        expect(nextIsMade(tickOrders(s, s.time + 0.1).state)).toBe(true);
      }
    }
    expect(turns).toBe(120);
    expect(late).toBeLessThanOrEqual(3);
  });

  it("does not mind two rounds at once, or one that is begun anew", () => {
    let one = startOrders(1, 5, 0);
    let two = startOrders(3, 8, 0);
    for (let i = 1; i < 1500 && (one.turn < 1 || two.turn < 1); i++) {
      if (one.phase === "play" && i % 5 === 0) one = pressOrders(one, helped(one)).state;
      if (two.phase === "play" && i % 5 === 0) two = pressOrders(two, helped(two)).state;
      one = tickOrders(one, i / 10).state;
      two = tickOrders(two, i / 10).state;
    }
    expect(one.board).toEqual(dealOrders(1, 5, one.turn));
    expect(two.board).toEqual(dealOrders(3, 8, two.turn));
    expect([one.turn, two.turn].every((turn) => turn >= 1)).toBe(true);
  });

  it("gives the same yard as often as it is asked for, though it was not ready yet", () => {
    const resting: OrdersState = { ...startOrders(3, 4242, 0), phase: "rest", good: true, right: 1, asked: true, since: -BENCH.rest };
    expect(nextIsMade(resting)).toBe(false);
    for (let i = 0; i < 3; i++) {
      const { state } = tickOrders(resting, 0.1);
      expect(state.turn).toBe(1);
      expect(state.board).toEqual(dealOrders(3, 4242, 1));
      expect(state.answers.length).toBeGreaterThan(0);
    }
  });
});

describe("a round of Robot Orders", () => {
  it("is won by laying the right cards and pressing Go, three times over, and is kept before the cheer", () => {
    for (const round of ROUNDS) {
      let s = play(startOrders(round, 11, 50), 0.1).state;
      const events: OrdersEvent[] = [];
      for (let turn = 0; turn < 3; turn++) {
        expect(s.phase).toBe("play");
        expect(s.row).toEqual([]);
        expect(s.board).toEqual(dealOrders(round, 11, turn));
        const laid = lay(s, answer(s.board));
        const sent = pressOrders(laid, "go");
        expect(sent.events.map((e) => e.type)).toEqual(["send"]);
        const ran = play(sent.state, 14);
        events.push(...ran.events);
        s = ran.state;
      }
      expect(of(events, "right").map((e) => e.right)).toEqual([1, 2, 3]);
      expect(s.right).toBe(3);
      expect(s.phase).toBe("done");
      const types = events.map((e) => e.type);
      expect(types.filter((t) => t === "ask")).toHaveLength(2);
      expect(types.slice(-3)).toEqual(["right", "finish", "done"]);
    }
  });

  it("gives the child a moment to see where everybody has got to, before it says how it went", () => {
    const board = plain();
    let now: OrdersState = pressOrders({ ...play(startOrders(1, 5, 0), 0.1).state, board, row: ["forward"] }, "go").state;
    let still = 0;
    while (now.phase === "run") {
      now = tickOrders(now, now.time + 1 / 60).state;
      if (robotsNow(now)[0].part === 1) still += 1 / 60;
    }
    expect(still).toBeGreaterThan(0.5);
    expect(still).toBeLessThan(1);
  });

  it("lights each card as the robot comes to it, and is drawn just where the rules say it is", () => {
    const s = lay(play(startOrders(2, 4, 0), 0.1).state, ["forward", "left"]);
    let now = pressOrders(s, "go").state;
    const seen: number[] = [];
    while (now.phase === "run") {
      const step = tickOrders(now, now.time + 1 / 60, false);
      for (const event of of(step.events, "step")) {
        expect(step.state.steps[step.state.at]).toMatchObject({ card: event.card, pass: event.pass });
        seen.push(event.card);
      }
      now = step.state;
    }
    expect(seen).toEqual([0, 1, 0, 1, 0, 1]);
  });

  it("takes a row that did not come out as a prototype: it says what happened, and the cards are still there to be changed", () => {
    const reasons = new Set<string>();
    const rng = createRng(3);
    for (const round of ROUNDS) {
      for (let seed = 1; seed <= 40; seed++) {
        const s = play(startOrders(round, seed, 0), 0.1).state;
        const homeOf = (row: readonly OrderCard[]) => last(s.board, row).filter((pose, i) => cellAt(pose.col, pose.row) === s.board.robots[i].home).length;
        // Any row at all; and now and then one that brings only one of the two home, which luck seldom does.
        const half = round === 3 && seed % 4 === 0 ? rows(s.board.cards, 3).find((r) => homeOf(r) === 1) : undefined;
        const row = half ?? Array.from({ length: randInt(rng, 1, s.board.slots) }, () => pick(rng, s.board.cards));
        if (ordersSolved(s.board, row)) continue;
        const { state, events } = play(pressOrders(lay(s, row), "go").state, 16);
        expect(of(events, "right")).toEqual([]);
        const [other] = of(events, "other");
        reasons.add(other.why);
        expect(state).toMatchObject({ phase: "play", row, tries: 1, right: 0, turn: 0 });
        // What it says is so.
        const steps = runOrders(s.board, row);
        const ends = steps[steps.length - 1].poses.map((p) => cellAt(p.col, p.row));
        const home = s.board.robots.map((r, i) => r.home === ends[i]);
        if (other.why === "one") expect(home.filter(Boolean)).toHaveLength(1);
        else expect(home.some(Boolean)).toBe(false);
        const past = steps.some((step) => step.poses.some((p, i) => cellAt(p.col, p.row) === s.board.robots[i].home));
        const told = `round ${round}, seed ${seed}: ${row.join(", ")}`;
        if (other.why === "beyond" || other.why === "past") {
          expect(past, told).toBe(true);
          // "Try fewer steps!" is said only where taking cards away brings everybody home.
          const fewer = Array.from({ length: 2 ** row.length - 1 }, (_, some) => row.filter((_, i) => some & (1 << i))).filter((less) => less.length > 0);
          expect(fewer.some((less) => ordersSolved(s.board, less)), told).toBe(other.why === "beyond");
        }
        if (other.why === "bump") expect(steps.some((step) => step.moves.includes("bump")), told).toBe(true);
        // "Try a card that goes on!" is no help to one who had such a card, and a wall before it.
        if (other.why === "still") expect(steps.every((step) => step.moves.every((m) => m === "turn")), told).toBe(true);
      }
    }
    expect([...reasons].sort()).toEqual(["beyond", "bump", "elsewhere", "one", "past", "still"]);
  }, 30_000);

  it("says of a robot that went on into a wall that something was in the way, though it has not moved", () => {
    const s = later(1, 5, 0);
    const wall = plain({ robots: [{ id: "tock", start: { col: 3, row: 0, way: 0 }, home: cellAt(3, 3) }] });
    const missed = (row: readonly OrderCard[]) => of(play(pressOrders(lay({ ...s, board: wall, answers: [] }, row), "go").state, 8).events, "other").map((e) => e.why);
    expect(missed(["forward"])).toEqual(["bump"]);
    expect(missed(["left", "right", "forward"])).toEqual(["bump"]);
    expect(missed(["left", "right"])).toEqual(["still"]);
  });
});

describe("the cards", () => {
  const fresh = () => play(startOrders(1, 5, 0), 0.1).state;

  it("are picked out with left and right, laid with up and taken back with down", () => {
    let s = fresh();
    expect(s.board.cards[s.pick]).toBe("forward");
    s = pressOrders(s, "up").state;
    s = pressOrders(s, "right").state;
    const laid = pressOrders(s, "up");
    expect(laid.events).toEqual([{ type: "lay", card: s.board.cards[1], at: 1 }]);
    expect(laid.state.row).toEqual(["forward", s.board.cards[1]]);
    const back = pressOrders(laid.state, "down");
    expect(back.events).toEqual([{ type: "take", card: s.board.cards[1], at: 1 }]);
    expect(back.state.row).toEqual(["forward"]);
    // It stops at either end of the cards.
    let far = fresh();
    for (let i = 0; i < 9; i++) far = pressOrders(far, "right").state;
    expect(far.pick).toBe(far.board.cards.length - 1);
    expect(pressOrders(far, "right").events).toEqual([{ type: "end" }]);
    expect(pressOrders(fresh(), "left").events).toEqual([{ type: "end" }]);
  });

  it("are laid by a tap, and any of them is lifted out by a tap, the rest closing up", () => {
    const s = lay(fresh(), ["forward", "left", "forward"]);
    const lifted = liftOrder(s, 1);
    expect(lifted.state.row).toEqual(["forward", "forward"]);
    expect(lifted.events).toEqual([{ type: "take", card: "left", at: 1 }]);
    // The card that was tapped is the one picked out from then on.
    expect(layOrder(s, 2).state.pick).toBe(2);
    expect(layOrder(layOrder(s, 2).state, 0).state.pick).toBe(0);
    expect(liftOrder(s, 7)).toEqual({ state: s, events: [] });
    expect(layOrder(s, 9)).toEqual({ state: s, events: [] });
  });

  it("answer a press that can do nothing: no room for another, none to take back, none to send", () => {
    const s = fresh();
    const full = lay(s, Array.from({ length: s.board.slots }, () => "forward" as const));
    expect(pressOrders(full, "up").events).toEqual([{ type: "nudge", why: "full" }]);
    expect(layOrder(full, 0).events).toEqual([{ type: "nudge", why: "full" }]);
    expect(pressOrders(full, "up").state.row).toHaveLength(s.board.slots);
    expect(pressOrders(s, "down").events).toEqual([{ type: "nudge", why: "empty" }]);
    expect(pressOrders(s, "go").events).toEqual([{ type: "nudge", why: "empty" }]);
  });

  it("stay as they are while the robot is on its way", () => {
    const sent = pressOrders(lay(fresh(), ["forward"]), "go").state;
    for (const press of ["left", "right", "up", "down", "go"] as const) expect(pressOrders(sent, press)).toEqual({ state: sent, events: [] });
    expect(layOrder(sent, 0)).toEqual({ state: sent, events: [] });
    expect(liftOrder(sent, 0)).toEqual({ state: sent, events: [] });
  });
});

describe("the help in Robot Orders", () => {
  /** Does what the hint says, to the letter. */
  const obey = (s: OrdersState) => {
    const hint = ordersHint(s);
    if (hint.kind === "go") return pressOrders(s, "go").state;
    return hint.kind === "take" ? liftOrder(s, hint.at).state : layOrder(s, s.board.cards.indexOf(hint.card)).state;
  };

  it("is true from every row there can be: done to the letter it brings everybody home, and never asks for more than it need", () => {
    const rng = createRng(9);
    for (const round of ROUNDS) {
      for (let seed = 1; seed <= 60; seed++) {
        const s = { ...play(startOrders(round, seed, 0), 0.1).state };
        const board = dealOrders(round, seed, seed % 3);
        const row = Array.from({ length: randInt(rng, 0, board.slots) }, () => pick(rng, board.cards));
        let now: OrdersState = { ...s, board, row, answers: startOrders(round, seed, 0).answers };
        now = { ...now, answers: rows(board.cards, board.slots).filter((r) => ordersSolved(board, r)) };
        let steps = 0;
        while (ordersHint(now).kind !== "go") {
          now = obey(now);
          expect(++steps, `round ${round}, seed ${seed}, from ${row}`).toBeLessThanOrEqual(board.slots * 2);
        }
        expect(ordersSolved(board, now.row), `round ${round}, seed ${seed}, from ${row}`).toBe(true);
      }
    }
  }, 60_000);

  it("goes by the row that is the fewest changes away: a card short is that card, a card too many is that one out", () => {
    for (const round of ROUNDS) {
      for (let seed = 1; seed <= 12; seed++) {
        const s = play(startOrders(round, seed, 0), 0.1).state;
        const good = new Set(s.answers.map(String));
        for (const answer of s.answers) {
          // Done to the letter, one hint is enough for each of these.
          for (const row of [answer.slice(0, -1), ...(answer.length < s.board.slots ? [[...answer.slice(0, 1), "left" as const, ...answer.slice(1)]] : [])]) {
            const now = { ...s, row };
            expect(good.has(String(row)) ? ordersHint(now).kind : String(obey(now).row), `round ${round}, seed ${seed}, ${row}`).toSatisfy((got: string) => got === "go" || good.has(got));
          }
        }
      }
    }
  });

  it("begins with the first card from the left that is in the way", () => {
    const s = { ...play(startOrders(1, 5, 0), 0.1).state, board: plain(), answers: [["forward", "forward"]] as OrderCard[][] };
    expect(ordersHint({ ...s, row: ["left", "forward", "right", "forward"] })).toEqual({ kind: "take", at: 0 });
    expect(ordersHint({ ...s, row: ["forward", "left", "right"] })).toEqual({ kind: "take", at: 1 });
    expect(ordersHint({ ...s, row: ["forward"] })).toEqual({ kind: "lay", card: "forward" });
    expect(ordersHint({ ...s, row: ["forward", "forward"] })).toEqual({ kind: "go" });
  });

  it("shows the painted way in the second round, and no other that would do as well", () => {
    for (let seed = 1; seed <= 90; seed++) {
      let s = later(2, seed, seed % 3);
      const { board } = s;
      while (ordersHint(s).kind !== "go") s = obey(s);
      const went = [board.trail[0], ...runOrders(board, s.row).filter((step) => step.moves[0] === "go").map((step) => cellAt(step.poses[0].col, step.poses[0].row))];
      expect(went, `seed ${seed}: ${s.row}`).toEqual(board.trail);
    }
  });

  it("is known for every turn dealt: the rows the game goes by are all those that come out", () => {
    for (const round of ROUNDS) {
      for (const seed of [1, 2, 3, 4]) {
        const { board, answers } = startOrders(round, seed, 0);
        const all = rows(board.cards, board.slots).filter((row) => ordersSolved(board, row));
        expect(answers.map(String).sort()).toEqual(all.map(String).sort());
      }
    }
  }, 30_000);

  it("comes after a quiet spell and again after each next one, or after two tries, and lights the very next step", () => {
    const s = play(startOrders(1, 5, 0), 0.1).state;
    const { events, state } = play(s, 45);
    const reminders = of(events, "remind");
    expect(reminders.length).toBeGreaterThanOrEqual(4);
    expect(reminders.map((e) => e.plain)).toEqual([true, ...reminders.slice(1).map(() => false)]);
    expect(reminders[1].hint).toEqual(ordersHint(state));
    expect(state.lit).toBe(true);
    // Nobody is talked over.
    expect(of(play(s, BENCH.quiet + 5, 1 / 60, true).events, "remind")).toEqual([]);
    let tried = lay(s, ["left"]);
    for (let i = 0; i < 2; i++) tried = play(pressOrders(tried, "go").state, 5).state;
    expect(tried).toMatchObject({ tries: 2, lit: true, phase: "play" });
  });

  it("tells of the yard as it is: which round, which turn, and how many cards there is room for", () => {
    const { events } = play(startOrders(3, 8, 0), 0.1);
    expect(events).toEqual([{ type: "ask", round: 3, turn: 0, first: true }]);
  });
});

describe("where the robots are to be seen", () => {
  /** A run in a yard of its own, looked at sixty times a second. */
  const watch = (board: OrdersBoard, row: readonly OrderCard[], look: (state: OrdersState, seen: ReturnType<typeof robotsNow>) => void) => {
    let now = pressOrders({ ...play(startOrders(1, 5, 0), 0.1).state, board, row }, "go").state;
    look(now, robotsNow(now));
    while (now.phase === "run") {
      now = tickOrders(now, now.time + 1 / 60).state;
      look(now, robotsNow(now));
    }
    return now;
  };

  it("is where the cards have brought them, with no jump on the way and never inside a wall or a crate", () => {
    const board = plain({ crates: [cellAt(3, 2)], robots: [{ id: "tock", start: { col: 3, row: 5, way: 0 }, home: 0 }, { id: "tick", start: { col: 5, row: 4, way: 1 }, home: 1 }] });
    let last: ReturnType<typeof robotsNow> | null = null;
    const end = watch(board, ["until", "forward", "right", "forward", "left"], (state, seen) => {
      seen.forEach((robot, i) => {
        if (last) expect(Math.hypot(robot.x - last[i].x, robot.z - last[i].z)).toBeLessThan(0.06);
        if (last) expect(Math.abs(robot.yaw - last[i].yaw)).toBeLessThan(0.12);
        // Half a tile from the outer walls is the wall itself; it only leans that way.
        expect(robot.x).toBeGreaterThan(-0.2);
        expect(robot.x).toBeLessThan(YARD.cols - 0.8);
        expect(robot.z).toBeGreaterThan(-0.2);
        expect(Math.hypot(robot.x - 3, robot.z - 2)).toBeGreaterThan(0.8);
      });
      last = seen;
      if (state.at >= 0 && state.phase === "rest") {
        const poses = state.steps[state.steps.length - 1].poses;
        seen.forEach((robot, i) => {
          expect(robot).toMatchObject({ x: poses[i].col, z: poses[i].row });
          expect(Math.cos(robot.yaw - (Math.PI - (poses[i].way * Math.PI) / 2))).toBeCloseTo(1, 6);
        });
      }
    });
    expect(end.phase).toBe("rest");
    // After the try they are back at the start.
    expect(robotsNow(play(end, 3).state)).toMatchObject([{ x: 3, z: 5, yaw: Math.PI }, { x: 5, z: 4, yaw: Math.PI / 2 }]);
  });

  it("turns to its own left and right, leans a little at a wall, and says what each is doing", () => {
    const yaws: number[] = [];
    watch(plain(), ["left"], (_, [tock]) => yaws.push(tock.yaw));
    // Turning left makes the yaw more, from north by west.
    expect(Math.max(...yaws) - yaws[0]).toBeCloseTo(Math.PI / 2, 3);
    const moves = new Set<string>();
    let lean = 0;
    watch(plain({ crates: [cellAt(3, 4)] }), ["forward", "right", "until"], (_, [tock]) => {
      if (tock.move) moves.add(tock.move);
      if (tock.move === "bump") lean = Math.max(lean, 5 - tock.z);
      expect(tock.part).toBeGreaterThanOrEqual(0);
      expect(tock.part).toBeLessThanOrEqual(1);
    });
    expect([...moves].sort()).toEqual(["bump", "go", "turn"]);
    expect(lean).toBeGreaterThan(0.05);
    expect(lean).toBeLessThan(0.2);
  });
});

describe("a row that is done three times over", () => {
  it("goes a little quicker each time, so that nobody has long to wait, and never too quick to follow", () => {
    const s = lay(play(startOrders(2, 6, 0), 0.1).state, ["forward", "left", "forward"]);
    const sent = pressOrders(s, "go").state;
    const lasts = [0, 1, 2].map((pass) => sent.starts[pass * 3 + 2] - sent.starts[pass * 3]);
    expect(lasts[1]).toBeLessThan(lasts[0]);
    expect(lasts[2]).toBeLessThan(lasts[1]);
    expect(lasts[2]).toBeGreaterThan(lasts[0] / 2);
    for (let i = 1; i < sent.starts.length; i++) expect(sent.starts[i] - sent.starts[i - 1]).toBeGreaterThan(0.28);
  });

  it("is over within a dozen seconds, however it is laid", () => {
    for (const round of ROUNDS) {
      for (let seed = 1; seed <= 30; seed++) {
        const s = play(startOrders(round, seed, 0), 0.1).state;
        for (const card of s.board.cards) {
          const sent = pressOrders(lay(s, Array.from({ length: s.board.slots }, (_, i) => (i % 2 ? card : "forward"))), "go").state;
          expect(sent.starts[sent.starts.length - 1], `round ${round}, seed ${seed}, ${card}`).toBeLessThan(12);
        }
      }
    }
  });
});

describe("the clock of Robot Orders", () => {
  it("runs the robot the same at 30, 60, 90, 120 and 144 frames a second", () => {
    const s = lay(play(startOrders(2, 6, 0), 0.1).state, ["forward", "left", "forward"]);
    const at = (rate: number) => {
      const times: number[] = [];
      let now = pressOrders(s, "go").state;
      for (let i = 1; now.phase === "run"; i++) {
        const step = tickOrders(now, s.time + i / rate, false);
        for (const event of step.events) if (event.type === "step") times.push(i / rate);
        now = step.state;
      }
      return times;
    };
    const usual = at(60);
    expect(usual).toHaveLength(9);
    for (const rate of [30, 90, 120, 144]) at(rate).forEach((t, i) => expect(Math.abs(t - usual[i]), `${rate}, step ${i}`).toBeLessThan(0.05));
  });
});

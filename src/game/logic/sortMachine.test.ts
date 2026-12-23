import { describe, expect, it } from "vitest";
import { createRng, pick, randInt } from "@/game/core/rng";
import { BENCH } from "./workbench";
import {
  SORTING,
  SORT_FEATURES,
  chooseCard,
  dealSorting,
  fits,
  pressSorting,
  sendTo,
  sortHint,
  startSorting,
  thingsNow,
  tickSorting,
  type SortBoard,
  type SortEvent,
  type SortFeature,
  type SortRule,
  type SortState,
  type SortThing,
} from "./sortMachine";

const SEEDS = Array.from({ length: 120 }, (_, i) => i * 29 + 1);
const ROUNDS = [1, 2, 3] as const;
const TURNS = [0, 1, 2] as const;
const each = (look: (board: SortBoard, round: 1 | 2 | 3, turn: number, label: string) => void, seeds = SEEDS) => {
  for (const round of ROUNDS) for (const turn of TURNS) for (const seed of seeds) look(dealSorting(round, seed, turn), round, turn, `round ${round}, turn ${turn}, seed ${seed}`);
};
const of = <T extends SortEvent["type"]>(events: readonly SortEvent[], type: T) => events.filter((e): e is Extract<SortEvent, { type: T }> => e.type === type);

/** Whether a thing has a feature, worked out on its own here. */
const has = (thing: SortThing, feature: SortFeature): boolean =>
  feature === "bow" ? thing.bow : feature === "big" || feature === "small" ? thing.size === feature : feature === "striped" || feature === "spotted" ? thing.coat === feature : thing.shape === feature;
const obeys = (thing: SortThing, rule: SortRule) => rule.every(({ is, not }) => has(thing, is) !== not);
const sorted = (things: readonly SortThing[], rule: SortRule) => things.map((thing) => (obeys(thing, rule) ? "y" : "n")).join("");
/** What kind of a thing a feature is about. */
const kind = (feature: SortFeature) => (feature === "bow" ? "bow" : feature === "big" || feature === "small" ? "size" : feature === "striped" || feature === "spotted" ? "coat" : "shape");
const differ = (a: string, b: string) => a.split("").filter((c, i) => c !== b[i]).length;

const play = (s: SortState, seconds: number, dt = 1 / 60, talking = false) => {
  let state = s;
  const events: SortEvent[] = [];
  const times: { t: number; event: SortEvent }[] = [];
  const steps = Math.round(seconds / dt);
  for (let i = 1; i <= steps; i++) {
    const step = tickSorting(state, s.time + i * dt, talking);
    state = step.state;
    for (const event of step.events) {
      events.push(event);
      times.push({ t: i * dt, event });
    }
  }
  return { state, events, times };
};
const fresh = (round: number, seed: number) => play(startSorting(round, seed, 0), 0.1).state;
/** Does what the hint says, to the letter. */
const obey = (s: SortState) => {
  const hint = sortHint(s);
  return hint.kind === "box" ? sendTo(s, hint.yes) : hint.kind === "card" ? chooseCard(s, hint.card) : pressSorting(s, "go");
};
/** Until the turn in front of the child is done. */
const through = (s: SortState) => {
  let now = s;
  const events: SortEvent[] = [];
  const { turn } = s;
  for (let i = 0; i < 40 && now.turn === turn && now.phase !== "done"; i++) {
    const did = now.phase === "play" ? obey(now) : { state: now, events: [] };
    const ran = play(did.state, 0.5);
    events.push(...did.events, ...ran.events);
    now = ran.state;
  }
  return { state: now, events };
};
const later = (round: number, seed: number, turn: number) => {
  let s = fresh(round, seed);
  for (let i = 0; i < turn; i++) s = through(s).state;
  expect(s).toMatchObject({ phase: "play", turn, right: turn });
  return s;
};

describe("the things on the belt", () => {
  it("are as many as a turn takes, no two of them the same, and about half of them for each box", () => {
    each((board, round, turn, label) => {
      expect(board.things, label).toHaveLength(SORTING.things[round - 1][turn]);
      expect(new Set(board.things.map(({ shape, coat, size, bow }) => `${shape} ${coat} ${size} ${bow}`)).size, label).toBe(board.things.length);
      const boxes = sorted(board.things, board.rule);
      const yes = boxes.split("y").length - 1;
      expect(yes, label).toBeGreaterThanOrEqual(2);
      expect(yes, label).toBeLessThanOrEqual(SORTING.tray);
      expect(board.things.length - yes, label).toBeGreaterThanOrEqual(2);
      expect(board.things.length - yes, label).toBeLessThanOrEqual(SORTING.tray);
      // Never the same answer all the way along.
      expect(boxes, label).not.toMatch(/yyyy|nnnn/);
      for (const thing of board.things) expect(fits(board.rule, thing)).toBe(obeys(thing, board.rule));
    });
  });

  it("begin with one for either box as often, and have either in any place", () => {
    for (const round of ROUNDS) {
      const boxes = SEEDS.flatMap((seed) => TURNS.map((turn) => dealSorting(round, seed, turn))).map((board) => sorted(board.things, board.rule));
      for (let place = 0; place < 6; place++) {
        const yes = boxes.filter((b) => b[place] === "y").length / boxes.length;
        expect(yes, `round ${round}, place ${place}`).toBeGreaterThan(0.33);
        expect(yes, `round ${round}, place ${place}`).toBeLessThan(0.63);
      }
    }
  });

  it("in the first round go by one thing, another in each turn, and nothing else about them would do as well", () => {
    for (const seed of SEEDS) {
      const boards = TURNS.map((turn) => dealSorting(1, seed, turn));
      expect(new Set(boards.map((board) => kind(board.rule[0].is))).size, `seed ${seed}`).toBe(3);
      for (const board of boards) {
        expect(board.rule).toHaveLength(1);
        expect(board.rule[0].not).toBe(false);
        expect(board.cards).toEqual([]);
        const right = sorted(board.things, board.rule);
        for (const is of SORT_FEATURES) {
          if (is === board.rule[0].is || (kind(is) === "size" && kind(board.rule[0].is) === "size")) continue;
          // Of the other shapes, or the other coat, there is one of each at least.
          const least = kind(is) === kind(board.rule[0].is) ? 1 : 2;
          for (const not of [false, true]) expect(differ(right, sorted(board.things, [{ is, not }])), `seed ${seed}: ${board.rule[0].is} or ${is}`).toBeGreaterThanOrEqual(least);
        }
      }
    }
  });

  it("in the second round go by two things at once, with near misses of both kinds; and in its last turn by one but not the other", () => {
    for (const seed of SEEDS) {
      for (const turn of TURNS) {
        const { rule, things, cards } = dealSorting(2, seed, turn);
        const label = `turn ${turn}, seed ${seed}`;
        expect(cards).toEqual([]);
        expect(rule, label).toHaveLength(2);
        expect(kind(rule[0].is), label).not.toBe(kind(rule[1].is));
        expect(rule.map((part) => part.not), label).toEqual([false, turn === 2]);
        // "Not big" would only be another word for small.
        if (turn === 2) expect(kind(rule[1].is), label).not.toBe("size");
        // Whoever looks at only one of the two goes by a wrong rule, and finds out twice.
        for (const part of rule) expect(differ(sorted(things, rule), sorted(things, [part])), label).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("go by every feature there is now and then", () => {
    for (const round of ROUNDS) {
      const seen = new Map<SortFeature, number>();
      const boards = SEEDS.flatMap((seed) => TURNS.map((turn) => dealSorting(round, seed, turn)));
      for (const board of boards) for (const { is } of board.rule) seen.set(is, (seen.get(is) ?? 0) + 1);
      expect([...seen.keys()].sort(), `round ${round}`).toEqual([...SORT_FEATURES].sort());
      for (const n of seen.values()) expect(n / boards.length).toBeGreaterThan(0.03);
    }
    // Colours are there to be left alone.
    const colours = new Set(SEEDS.flatMap((seed) => dealSorting(1, seed, 0).things.map((thing) => thing.colour)));
    expect(colours.size).toBe(SORTING.colours);
    expect(dealSorting(3, 44, 2)).toEqual(dealSorting(3, 44, 2));
    expect(new Set(SEEDS.map((seed) => JSON.stringify(dealSorting(2, seed, 1)))).size).toBe(SEEDS.length);
    for (const round of ROUNDS) for (const seed of SEEDS) expect(new Set(TURNS.map((turn) => JSON.stringify(dealSorting(round, seed, turn).things.slice(0, 4)))).size, `round ${round}, seed ${seed}`).toBe(3);
  });

  it("in the third round go with just one of the three cards, which nobody can tell from the first few things", () => {
    const places = [0, 0, 0];
    each((board, round, turn, label) => {
      if (round !== 3) return;
      expect(board.cards, label).toHaveLength(3);
      expect(board.cards[board.right], label).toEqual(board.rule);
      places[board.right]++;
      const truth = sorted(board.things, board.rule);
      board.cards.forEach((card, i) => {
        if (i !== board.right) expect(differ(truth, sorted(board.things, card)), label).toBeGreaterThanOrEqual(2);
      });
      const first = board.things.slice(0, SORTING.watch);
      expect(board.cards.filter((card) => sorted(first, card) === sorted(first, board.rule)).length, label).toBeGreaterThanOrEqual(2);
      // The last turn tells one thing from another, and from both at once.
      expect(board.cards.map((card) => card.length).sort(), label).toEqual(turn === 2 ? [1, 1, 2] : [1, 1, 1]);
      if (turn === 2) {
        const both = board.cards.find((card) => card.length === 2)!;
        for (const card of board.cards) if (card.length === 1) expect(both, label).toContainEqual(card[0]);
      } else expect(new Set(board.cards.map((card) => kind(card[0].is))).size, label).toBe(3);
    });
    for (const n of places) expect(n / (SEEDS.length * 3)).toBeGreaterThan(0.26);
    // The card with two pictures is the right one no more often than either of the others: it is not to be picked for its looks.
    const many = Array.from({ length: 600 }, (_, i) => i * 13 + 5);
    const both = many.filter((seed) => dealSorting(3, seed, 2).rule.length === 2).length / many.length;
    expect(both).toBeGreaterThan(0.28);
    expect(both).toBeLessThan(0.39);
  });
});

describe("a round of the Sorting Machine", () => {
  it("is won by three belts of things in their boxes, or three rules found, and is kept before the cheer", () => {
    for (const round of ROUNDS) {
      let s = fresh(round, 12);
      const events: SortEvent[] = [];
      for (const turn of TURNS) {
        expect(s.board).toEqual(dealSorting(round, 12, turn));
        const ran = through(s);
        events.push(...ran.events);
        s = ran.state;
      }
      expect(s).toMatchObject({ phase: "done", right: 3 });
      expect(of(events, "right").map((e) => e.right)).toEqual([1, 2, 3]);
      expect(events.slice(-3).map((e) => e.type)).toEqual(["right", "finish", "done"]);
      expect(of(events, "other")).toEqual([]);
      if (round < 3) expect(of(events, "in").map((e) => e.left)).toEqual(TURNS.flatMap((turn) => SORTING.things[round - 1].slice(turn, turn + 1)).flatMap((n) => Array.from({ length: n }, (_, i) => n - 1 - i)));
    }
  });

  it("lets a thing wait at the gate for as long as the child likes", () => {
    const s = later(1, 7, 1);
    const { state, events } = play(s, 40);
    expect(state.at).toBe(0);
    expect(events.every((e) => e.type === "remind")).toBe(true);
    expect(thingsNow(state)).toEqual(thingsNow(s));
  });

  it("sends a thing that does not belong in a box back to the gate, and says truly what it is about it", () => {
    const whys = new Set<string>();
    for (const round of [1, 2] as const) {
      for (const seed of SEEDS.slice(0, 40)) {
        let s = later(round, seed, seed % 3);
        for (let i = 0; i < 3; i++) s = play(obey(s).state, 1.5).state;
        const thing = s.board.things[3];
        const yes = obeys(thing, s.board.rule);
        const { state, events } = play(sendTo(s, !yes).state, 3);
        const [other] = of(events, "other");
        expect(other).toEqual({ type: "other", why: "box", thing, yes, misses: s.board.rule.filter((part) => !obeys(thing, [part])) });
        expect(other.why === "box" && other.misses.length > 0).toBe(!yes);
        whys.add(`${yes} ${other.why === "box" ? other.misses.length : ""}`);
        expect(state).toMatchObject({ phase: "play", at: 3, tries: 1, right: s.right });
        expect(thingsNow(state)).toEqual(thingsNow(s));
      }
    }
    // Every one that does not belong there is a near miss: it lacks just one thing, which can be told.
    expect([...whys].sort()).toEqual(["false 1", "true 0"]);
  });

  it("asks for each turn as it is", () => {
    for (const round of ROUNDS) {
      const { board } = startSorting(round, 9, 0);
      expect(of(play(startSorting(round, 9, 0), 0.1).events, "ask")).toEqual([
        { type: "ask", round, turn: 0, first: true, rule: round === 3 ? null : board.rule, cards: board.cards, things: board.things.length },
      ]);
    }
  });
});

describe("the rule of the machine, in the third round", () => {
  it("is to be seen: at each pull of the lever the machine sorts one thing more, by its own rule", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      let s = later(3, seed, seed % 3);
      const truth = sorted(s.board.things, s.board.rule);
      for (let i = 0; i < s.board.things.length; i++) {
        const pulled = pressSorting(s, "go");
        expect(pulled.events).toEqual([{ type: "send", thing: s.board.things[i], yes: truth[i] === "y" }]);
        const ran = play(pulled.state, 1.5);
        expect(of(ran.events, "in")).toEqual([{ type: "in", thing: s.board.things[i], yes: truth[i] === "y", left: s.board.things.length - 1 - i }]);
        s = ran.state;
        expect(s).toMatchObject({ phase: "play", at: i + 1 });
      }
      expect(pressSorting(s, "go").events).toEqual([{ type: "nudge", why: "all" }]);
      expect(of(play(chooseCard(s, s.board.right).state, 3).events, "right")).toHaveLength(1);
    }
  });

  it("can only be told once a few things have gone through: before that it would be no more than a guess", () => {
    const s = later(3, 7, 0);
    expect(chooseCard(s, s.board.right)).toMatchObject({ state: { phase: "play", tries: 0 }, events: [{ type: "nudge", why: "watch" }] });
    let now = s;
    for (let i = 0; i < SORTING.watch; i++) now = play(pressSorting(now, "go").state, 1.5).state;
    expect(chooseCard(now, now.board.right).events).toEqual([{ type: "choose", card: now.board.right }]);
    // Found early is found.
    expect(of(play(chooseCard(now, now.board.right).state, 3).events, "right")).toHaveLength(1);
  });

  it("is answered for a card that is not it with a thing that really shows it, after more things if it has to be", () => {
    const more = new Set<number>();
    for (const seed of SEEDS) {
      let s = later(3, seed, seed % 3);
      for (let i = 0; i < SORTING.watch + (seed % 3); i++) s = play(pressSorting(s, "go").state, 1.5).state;
      const wrong = [0, 1, 2].filter((card) => card !== s.board.right)[seed % 2];
      const { state, events } = play(chooseCard(s, wrong).state, 12);
      const [other] = of(events, "other");
      expect(of(events, "other")).toHaveLength(1);
      if (other.why !== "card") throw new Error("not about the card");
      const { thing } = other;
      expect(other.card).toBe(wrong);
      expect(other.yes).toBe(obeys(thing, s.board.rule));
      expect(obeys(thing, s.board.cards[wrong]), `seed ${seed}`).toBe(!other.yes);
      expect(s.board.things.indexOf(thing)).toBeLessThan(state.at);
      more.add(state.at - s.at);
      // No more things than it takes.
      expect(of(events, "in")).toHaveLength(state.at - s.at);
      const clash = s.board.things.findIndex((one) => obeys(one, s.board.cards[wrong]) !== obeys(one, s.board.rule));
      expect(state.at).toBe(Math.max(s.at, clash + 1));
      expect(state).toMatchObject({ phase: "play", tries: 1, right: s.right });
      expect(state.out).toEqual([0, 1, 2].map((card) => card === wrong));
      expect(chooseCard(state, wrong).events).toEqual([{ type: "nudge", why: "out" }]);
    }
    expect(more.has(0)).toBe(true);
    expect(more.size).toBeGreaterThanOrEqual(3);
  });
});

describe("the lever after a card that was not it", () => {
  it("lets one thing more through as before, and the card is not looked at again", () => {
    let pulled = 0;
    for (const seed of SEEDS.slice(0, 40)) {
      let s = later(3, seed, 0);
      for (let i = 0; i < SORTING.watch; i++) s = play(pressSorting(s, "go").state, 1.5).state;
      s = play(chooseCard(s, (s.board.right + 1) % 3).state, 12).state;
      if (s.at === s.board.things.length) continue;
      const { state, events } = play(pressSorting(s, "go").state, 6);
      expect(events.map((e) => e.type)).toEqual(["in"]);
      expect(state).toMatchObject({ phase: "play", at: s.at + 1, tries: 1, out: s.out });
      pulled++;
    }
    expect(pulled).toBeGreaterThan(20);
  });
});

describe("the buttons of the Sorting Machine", () => {
  it("send a thing left into the box with the rule on it, or right into the other", () => {
    for (const round of [1, 2] as const) {
      const s = later(round, 7, 0);
      const thing = s.board.things[0];
      expect(pressSorting(s, "left").events).toEqual([{ type: "send", thing, yes: true }]);
      expect(pressSorting(s, "right").events).toEqual([{ type: "send", thing, yes: false }]);
      expect(pressSorting(s, "left")).toEqual(sendTo(s, true));
      for (const press of ["up", "down", "go"] as const) expect(pressSorting(s, press).events).toEqual([{ type: "nudge", why: "which" }]);
      expect(chooseCard(s, 0)).toEqual({ state: s, events: [] });
    }
  });

  it("in the third round pick out a card, and say that it is the one", () => {
    const s = later(3, 7, 0);
    expect(s.pick).toBe(0);
    const next = pressSorting(s, "right");
    expect(next).toMatchObject({ state: { pick: 1 }, events: [{ type: "pick", card: 1 }] });
    expect(pressSorting(s, "left").events).toEqual([{ type: "end" }]);
    expect(pressSorting({ ...s, pick: 2 }, "right").events).toEqual([{ type: "end" }]);
    let now = next.state;
    for (let i = 0; i < SORTING.watch; i++) now = play(pressSorting(now, "go").state, 1.5).state;
    for (const press of ["up", "down"] as const) expect(pressSorting(now, press).events).toEqual([{ type: "choose", card: 1 }]);
    expect(chooseCard(now, 2).state.pick).toBe(2);
    expect(sendTo(now, true)).toEqual({ state: now, events: [] });
    expect(chooseCard(now, 3)).toEqual({ state: now, events: [] });
  });

  it("do nothing while a thing is on its way or a card is looked at", () => {
    for (const round of ROUNDS) {
      const sent = play(obey(fresh(round, 3)).state, 0.2).state;
      expect(sent.phase).toBe("run");
      for (const press of ["left", "right", "up", "down", "go"] as const) expect(pressSorting(sent, press)).toEqual({ state: sent, events: [] });
      expect(sendTo(sent, true)).toEqual({ state: sent, events: [] });
      expect(chooseCard(sent, 0)).toEqual({ state: sent, events: [] });
    }
  });

  it("are not kept waiting: the next thing is at the gate in less than a second", () => {
    const { times } = play(sendTo(later(1, 7, 0), obeys(later(1, 7, 0).board.things[0], later(1, 7, 0).board.rule)).state, 2);
    expect(times[0].event.type).toBe("in");
    expect(times[0].t).toBeLessThan(0.8);
  });
});

describe("the help in the Sorting Machine", () => {
  it("is true from every state there can be: whoever does what it says is told of nothing that does not belong", () => {
    const rng = createRng(4);
    for (const seed of SEEDS.slice(0, 50)) {
      for (const round of ROUNDS) {
        let s = later(round, seed, seed % 3);
        // Whatever was done before.
        for (let i = randInt(rng, 0, 9); i > 0 && s.turn === seed % 3 && s.phase === "play"; i--) s = play(pressSorting(s, pick(rng, ["left", "right", "up", "down", "go"] as const)).state, 9).state;
        if (s.phase !== "play") continue;
        const { events } = through(s);
        expect(of(events, "other"), `round ${round}, seed ${seed}`).toEqual([]);
        expect(of(events, "nudge"), `round ${round}, seed ${seed}`).toEqual([]);
        expect(of(events, "right"), `round ${round}, seed ${seed}`).toHaveLength(1);
      }
    }
  }, 30_000);

  it("in the third round names the card only once the things that have gone through show it", () => {
    for (const seed of SEEDS) {
      let s = later(3, seed, seed % 3);
      for (;;) {
        const seen = s.board.things.slice(0, s.at);
        const can = s.board.cards.filter((card) => sorted(seen, card) === sorted(seen, s.board.rule)).length;
        const hint = sortHint(s);
        if (hint.kind === "card") {
          expect(can).toBe(1);
          expect(hint.card).toBe(s.board.right);
          break;
        }
        expect(hint).toEqual({ kind: "lever" });
        expect(can > 1 || s.at < SORTING.watch).toBe(true);
        s = play(pressSorting(s, "go").state, 1.5).state;
      }
    }
  });

  it("is lit after a quiet spell, which it says, and again after each next one; and goes out for the next thing", () => {
    for (const round of ROUNDS) {
      const s = fresh(round, 6);
      const { events, state } = play(s, 45);
      const told = of(events, "remind");
      expect(told.length).toBeGreaterThanOrEqual(4);
      expect(told.map((e) => e.plain)).toEqual([true, ...told.slice(1).map(() => false)]);
      expect(told[1].hint).toEqual(sortHint(state));
      expect(state.lit).toBe(true);
      expect(play(obey(state).state, 1.5).state.lit).toBe(false);
      expect(of(play(s, BENCH.quiet + 4, 1 / 60, true).events, "remind")).toEqual([]);
    }
  });

  it("is lit after two tries at the same thing, and the tries of one do not count for the next", () => {
    let s = later(2, 6, 0);
    const wrong = () => !obeys(s.board.things[s.at], s.board.rule);
    s = play(sendTo(s, wrong()).state, 3).state;
    expect(s).toMatchObject({ tries: 1, lit: false });
    s = play(sendTo(s, !wrong()).state, 3).state;
    expect(s).toMatchObject({ at: 1, tries: 0, lit: false });
    for (let i = 0; i < 2; i++) s = play(sendTo(s, wrong()).state, 3).state;
    expect(s).toMatchObject({ at: 1, tries: 2, lit: true });
  });
});

describe("the things as they are to be seen", () => {
  it("come along the belt to the gate, go into the box they are sent to, and stay to be seen there", () => {
    for (const round of ROUNDS) {
      for (const seed of SEEDS.slice(0, 12)) {
        let now = later(round, seed, seed % 3);
        while (now.phase === "play" && now.turn === seed % 3) {
          const things = thingsNow(now);
          expect(things).toHaveLength(now.board.things.length);
          things.forEach((thing, i) => {
            if (i >= now.at) expect(thing).toEqual({ on: "belt", at: i - now.at, yes: false });
            else {
              const yes = obeys(now.board.things[i], now.board.rule);
              expect(thing).toEqual({ on: "tray", at: now.board.things.slice(0, i).filter((one) => obeys(one, now.board.rule) === yes).length, yes });
            }
          });
          now = play(obey(now).state, 1.6).state;
        }
      }
    }
  });

  it("never jump, whatever the child does", () => {
    const rng = createRng(9);
    for (const round of ROUNDS) {
      for (const seed of SEEDS.slice(0, 12)) {
        let now = later(round, seed, seed % 3);
        let was = thingsNow(now);
        const { turn } = now;
        for (let i = 0; i < 1500 && now.turn === turn; i++) {
          if (i % 40 === 0) now = pressSorting(now, pick(rng, ["left", "right", "go", "up"] as const)).state;
          now = tickSorting(now, now.time + 1 / 60).state;
          if (now.turn !== turn) break;
          const is = thingsNow(now);
          is.forEach((thing, k) => {
            const before = was[k];
            // From the gate it sets off, and in the tray it has arrived.
            if (thing.on === before.on) expect(Math.abs(thing.at - before.at), `${thing.on}`).toBeLessThan(0.09);
            else if (before.on === "belt") {
              expect(before.at).toBeLessThan(0.09);
              expect(thing).toMatchObject({ on: "way" });
              expect(thing.at).toBeLessThan(0.09);
            } else if (thing.on === "belt") expect(before.at).toBeLessThan(0.09);
            else {
              expect(thing.on).toBe("tray");
              expect(before.at).toBeGreaterThan(0.9);
              expect(before.yes).toBe(thing.yes);
            }
          });
          was = is;
        }
      }
    }
  });

  it("goes the same at 30, 60, 90, 120 and 144 frames a second", () => {
    for (const round of ROUNDS) {
      let s = later(round, 8, 1);
      if (round === 3) for (let i = 0; i < SORTING.watch; i++) s = play(pressSorting(s, "go").state, 1.5).state;
      const sent = round === 3 ? chooseCard(s, (s.board.right + 1) % 3).state : sendTo(s, !obeys(s.board.things[0], s.board.rule)).state;
      const told = (rate: number) => play(sent, 9, 1 / rate).times.map((h) => [h.event.type, h.t] as const);
      const usual = told(60);
      expect(usual.length).toBeGreaterThan(0);
      for (const rate of [30, 90, 120, 144]) {
        const now = told(rate);
        expect(now.map((h) => h[0])).toEqual(usual.map((h) => h[0]));
        now.forEach((h, i) => expect(Math.abs(h[1] - usual[i][1]), `${rate}: ${h[0]}`).toBeLessThan(0.2));
      }
    }
  });
});

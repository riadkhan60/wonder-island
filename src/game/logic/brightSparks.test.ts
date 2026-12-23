import { describe, expect, it } from "vitest";
import { createRng, pick, randInt } from "@/game/core/rng";
import { BENCH } from "./workbench";
import {
  METAL,
  SPARKS,
  SPARK_THINGS,
  WIRE_EDGES,
  WIRE_NODES,
  chooseThing,
  dealSparks,
  lampsNow,
  pressSparks,
  sparksHint,
  sparksNow,
  startSparks,
  tickSparks,
  touchPlace,
  type SparkBoard,
  type SparkEvent,
  type SparkState,
} from "./brightSparks";

const SEEDS = Array.from({ length: 80 }, (_, i) => i * 29 + 1);
const ROUNDS = [1, 2, 3] as const;
const TURNS = [0, 1, 2] as const;
const each = (look: (board: SparkBoard, round: 1 | 2 | 3, turn: number, label: string, seed: number) => void, seeds = SEEDS) => {
  for (const round of ROUNDS) for (const turn of TURNS) for (const seed of seeds) look(dealSparks(round, seed, turn), round, turn, `round ${round}, turn ${turn}, seed ${seed}`, seed);
};
const of = <T extends SparkEvent["type"]>(events: readonly SparkEvent[], type: T) => events.filter((e): e is Extract<SparkEvent, { type: T }> => e.type === type);
const subsets = (n: number) => Array.from({ length: 1 << n }, (_, bits) => Array.from({ length: n }, (_, i) => ((bits >> i) & 1) === 1));

/**
 * What really flows, worked out as an engineer would: every stretch of wire
 * lets a little through for the push there is along it, and the battery
 * pushes. Which lamps have anything going through them, and whether anything
 * goes home by a way without a lamp.
 */
function flowing(board: SparkBoard, closed: readonly boolean[], without: readonly number[] = []): Map<number, number> {
  const n = WIRE_NODES.length;
  const there = [...board.wires, board.battery, ...board.lamps.map((l) => l.edge), ...board.places.filter((_, i) => closed[i])].filter((e) => !without.includes(e));
  const rows = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === j ? 1e-9 : 0)));
  for (const e of there) {
    const [a, b] = WIRE_EDGES[e];
    rows[a][a]++;
    rows[b][b]++;
    rows[a][b]--;
    rows[b][a]--;
    if (e === board.battery) {
      const [minus, plus] = board.plus === a ? [b, a] : [a, b];
      rows[plus][n]++;
      rows[minus][n]--;
    }
  }
  for (let i = 0; i < n; i++) {
    let best = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(rows[j][i]) > Math.abs(rows[best][i])) best = j;
    [rows[i], rows[best]] = [rows[best], rows[i]];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const by = rows[j][i] / rows[i][i];
      if (by !== 0) for (let k = i; k <= n; k++) rows[j][k] -= by * rows[i][k];
    }
  }
  const push = rows.map((row, i) => row[n] / row[i]);
  return new Map(
    there.map((e) => {
      const [a, b] = WIRE_EDGES[e];
      const drop = push[a] - push[b];
      return [e, Math.abs(e === board.battery ? 1 - Math.abs(drop) : drop)] as const;
    }),
  );
}
const lights = (board: SparkBoard, closed: readonly boolean[]) => {
  const flows = flowing(board, closed);
  return board.lamps.map((lamp) => flows.get(lamp.edge)! > 1e-4);
};

const play = (s: SparkState, seconds: number, dt = 1 / 60, talking = false) => {
  let state = s;
  const events: SparkEvent[] = [];
  const times: { t: number; event: SparkEvent }[] = [];
  const steps = Math.round(seconds / dt);
  for (let i = 1; i <= steps; i++) {
    const step = tickSparks(state, s.time + i * dt, talking);
    state = step.state;
    for (const event of step.events) {
      events.push(event);
      times.push({ t: i * dt, event });
    }
  }
  return { state, events, times };
};
const fresh = (round: number, seed: number) => play(startSparks(round, seed, 0), 0.1).state;
/** Does what the hint says, to the letter. */
const obey = (s: SparkState): SparkState => {
  const hint = sparksHint(s);
  if (hint.kind === "go") return pressSparks(s, "go").state;
  if (hint.kind === "thing") return chooseThing(s, hint.thing).state;
  return touchPlace(s, hint.place).state;
};
const ready = (s: SparkState): SparkState => {
  let now = s;
  while (sparksHint(now).kind !== "go") now = obey(now);
  return now;
};
/** A round with its first turns done, and a later one in front of the child. */
const later = (round: number, seed: number, turn: number) => {
  let s = fresh(round, seed);
  for (let i = 0; i < turn; i++) s = play(pressSparks(ready(s), "go").state, 13).state;
  expect(s).toMatchObject({ phase: "play", turn, right: turn });
  return s;
};

describe("the boards of Bright Sparks", () => {
  it("in the first round have more gaps than links, and just one way to use the links that lights the lamp", () => {
    each((board, round, turn, label) => {
      if (round !== 1) return;
      expect(board.links, label).toBe(turn + 2);
      expect(board.places.length - board.links, label).toBeGreaterThanOrEqual(2);
      const good = subsets(board.places.length).filter((closed) => closed.filter(Boolean).length <= board.links && lights(board, closed)[0]);
      expect(good, label).toHaveLength(1);
      expect(good[0].filter(Boolean), label).toHaveLength(board.links);
    });
  }, 30_000);

  it("never let a spark go home by a way without a lamp, whatever the child does", () => {
    each((board, _round, _turn, label) => {
      const flows = flowing(board, board.places.map(() => true), board.lamps.map((lamp) => lamp.edge));
      expect(flows.get(board.battery)!, label).toBeLessThan(1e-4);
    });
  });

  it("are all of a piece: every wire hangs together with the battery, and nothing lies on anything else", () => {
    each((board, _round, _turn, label) => {
      const all = [board.battery, ...board.lamps.map((l) => l.edge), ...board.wires, ...board.places];
      expect(new Set(all).size, label).toBe(all.length);
      const reached = new Set([WIRE_EDGES[board.battery][0]]);
      for (let grew = true; grew; ) {
        grew = false;
        for (const e of all) {
          const [a, b] = WIRE_EDGES[e];
          if (reached.has(a) === reached.has(b)) continue;
          reached.add(a).add(b);
          grew = true;
        }
      }
      for (const e of all) expect(reached.has(WIRE_EDGES[e][0]), label).toBe(true);
    });
  });

  it("in the first round have a gap on the way to the lamp and one on the way home, for the lamp is not the end of it", () => {
    each((board, round, _turn, label) => {
      if (round !== 1) return;
      const s = { ...fresh(1, 1), board, closed: board.places.map(() => false) };
      const need = subsets(board.places.length).find((closed) => closed.filter(Boolean).length === board.links && lights(board, closed)[0])!;
      const legs = need.map((on, i) => {
        if (!on) return null;
        // All there but this one: where does the spark stop?
        const { events } = play(pressSparks({ ...s, closed: need.map((there, j) => there && j !== i) }, "go").state, 9);
        return of(events, "stop")[0].leg;
      });
      expect(legs.includes("there"), label).toBe(true);
      expect(legs.includes("back"), label).toBe(true);
    }, SEEDS.slice(0, 25));
  });

  it("in the second round have things of which only the metal ones let a spark through: one gap, two gaps, and then the lamp that is to stay dark", () => {
    expect(SPARK_THINGS.filter((thing) => METAL.has(thing))).toHaveLength(5);
    expect(SPARK_THINGS).toHaveLength(10);
    each((board, round, turn, label) => {
      expect(board.things.length > 0, label).toBe(round === 2);
      if (round !== 2) return;
      expect(new Set(board.things).size).toBe(board.things.length);
      expect(board.places, label).toHaveLength(turn === 1 ? 2 : 1);
      expect(board.things.length, label).toBe([3, 5, 4][turn]);
      expect(board.things.filter((thing) => METAL.has(thing)).length, label).toBe([1, 2, 3][turn]);
      expect(board.dark, label).toBe(turn === 2);
    });
  });

  it("have the thing to be found as often in every place of the box, and every thing in it now and then", () => {
    for (const turn of TURNS) {
      const boards = Array.from({ length: 300 }, (_, i) => dealSparks(2, i + 1, turn));
      const size = boards[0].things.length;
      const wanted = (board: SparkBoard) => board.things.map((thing) => METAL.has(thing) !== board.dark);
      const each = boards.map(wanted);
      const share = each[0].filter(Boolean).length / size;
      for (let place = 0; place < size; place++) {
        const often = each.filter((w) => w[place]).length / boards.length;
        expect(Math.abs(often - share), `turn ${turn}, place ${place}: ${often}`).toBeLessThan(0.1);
      }
      expect(new Set(boards.flatMap((board) => board.things)).size).toBe(SPARK_THINGS.length);
    }
  });

  it("in the third round light just the lamps that the rules say, by whichever switches are closed", () => {
    each((board, round, _turn, label) => {
      if (round !== 3) return;
      for (const closed of subsets(board.places.length)) {
        const { state } = play(pressSparks({ ...fresh(3, 1), board, closed }, "go").state, 9);
        expect(lampsNow({ ...state, phase: "rest" }).length).toBe(2);
        const ran = play(pressSparks({ ...fresh(3, 1), board, closed }, "go").state, 5.4).events;
        expect(board.lamps.map((lamp) => of(ran, "lamp").some((e) => e.lamp === lamp.id)), `${label}: ${closed}`).toEqual(lights(board, closed));
      }
    }, SEEDS.slice(0, 12));
  }, 30_000);

  it("in the third round have the star as often above the moon as below it", () => {
    const above = SEEDS.filter((seed) => dealSparks(3, seed, seed % 3).lamps[0].edge > dealSparks(3, seed, seed % 3).lamps[1].edge).length;
    expect(above / SEEDS.length).toBeGreaterThan(0.35);
    expect(above / SEEDS.length).toBeLessThan(0.65);
  });

  it("in the third round wish for something that can be had, and that is not so already", () => {
    const wishes = new Map<string, number>();
    const closedOften = [0, 0];
    each((board, round, turn, label) => {
      expect(board.wish !== null, label).toBe(round === 3);
      if (round !== 3) return;
      expect(board.places, label).toHaveLength(turn === 2 ? 3 : 2);
      const wish = board.lamps.map((lamp) => board.wish!.includes(lamp.id));
      const good = subsets(board.places.length).filter((closed) => lights(board, closed).join() === wish.join());
      expect(good.length, label).toBeGreaterThan(0);
      // What it takes is not all there is: some setting does not do.
      expect(good.length, label).toBeLessThan(1 << board.places.length);
      expect(good.map(String), label).not.toContain(String(board.start));
      wishes.set(board.wish!.join(), (wishes.get(board.wish!.join()) ?? 0) + 1);
      for (const on of good[0]) closedOften[on ? 1 : 0]++;
    });
    expect([...wishes.keys()].sort()).toEqual(["moon", "star", "star,moon"]);
    for (const n of wishes.values()) expect(n).toBeGreaterThan(30);
    expect(closedOften[1] / (closedOften[0] + closedOften[1])).toBeGreaterThan(0.4);
    expect(closedOften[1] / (closedOften[0] + closedOften[1])).toBeLessThan(0.75);
  });

  it("have the gaps that count all over the board, and are others each time", () => {
    const counts = new Map<number, number>();
    const all = new Set<string>();
    for (const turn of TURNS) {
      for (const seed of SEEDS) {
        const board = dealSparks(1, seed, turn);
        all.add(JSON.stringify(board));
        const s = ready({ ...fresh(1, 1), board, closed: board.places.map(() => false) });
        board.places.forEach((edge, i) => s.closed[i] && counts.set(edge, (counts.get(edge) ?? 0) + 1));
      }
    }
    expect(all.size).toBe(SEEDS.length * 3);
    // Every stretch of wire is one of those that count now and then, and none nearly always.
    expect(counts.size).toBeGreaterThanOrEqual(12);
    for (const [edge, n] of counts) expect(n / (SEEDS.length * 3), `edge ${edge}`).toBeLessThan(0.45);
    expect(dealSparks(1, 5, 2)).toEqual(dealSparks(1, 5, 2));
  });
});

describe("a round of Bright Sparks", () => {
  it("is won by three lamps as they are wished for, and is kept before the cheer", () => {
    for (const round of ROUNDS) {
      let s = fresh(round, 12);
      const events: SparkEvent[] = [];
      for (const turn of TURNS) {
        expect(s.board).toEqual(dealSparks(round, 12, turn));
        const sent = pressSparks(ready(s), "go");
        expect(sent.events.map((e) => e.type)).toEqual(["throw"]);
        const ran = play(sent.state, 13);
        events.push(...ran.events);
        s = ran.state;
      }
      expect(s).toMatchObject({ phase: "done", right: 3 });
      expect(of(events, "right").map((e) => e.right)).toEqual([1, 2, 3]);
      expect(events.slice(-3).map((e) => e.type)).toEqual(["right", "finish", "done"]);
    }
  });

  it("lights the lamp only once the spark has come all the way home", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      let now = pressSparks(ready(later(1, seed, seed % 3)), "go").state;
      let past = false;
      const lamp = now.board.lamps[0].edge;
      const [a, b] = WIRE_EDGES[lamp].map((n) => WIRE_NODES[n]);
      while (now.phase === "run") {
        const step = tickSparks(now, now.time + 1 / 60);
        now = step.state;
        const [spark] = sparksNow(now);
        if (spark && Math.hypot(spark.x - (a.x + b.x) / 2, spark.y - (a.y + b.y) / 2) < 0.1) past = true;
        if (spark && !spark.home) expect(lampsNow(now)[0].lit).toBe(false);
        if (of(step.events, "lamp").length > 0) expect(past && spark.home).toBe(true);
      }
      expect(lampsNow(now)[0].lit).toBe(true);
    }
  });

  it("stops at the first gap on the way that is nearest to being whole, says whether that was on the way there or home, and leaves the links where they are", () => {
    const legs = new Set<string>();
    const rng = createRng(6);
    for (const seed of SEEDS) {
      const s = later(1, seed, seed % 3);
      const closed = s.board.places.map(() => false);
      for (let i = randInt(rng, 0, s.board.links); i > 0; i--) closed[randInt(rng, 0, closed.length - 1)] = true;
      if (lights(s.board, closed)[0]) continue;
      const { state, events } = play(pressSparks({ ...s, closed }, "go").state, 9);
      expect(of(events, "lamp")).toEqual([]);
      const [stop] = of(events, "stop");
      expect(closed[stop.place]).toBe(false);
      expect(of(events, "other")).toEqual([{ type: "other", why: "gap", place: stop.place, leg: stop.leg }]);
      legs.add(stop.leg);
      expect(state).toMatchObject({ phase: "play", closed, tries: 1, right: s.right });
    }
    expect([...legs].sort()).toEqual(["back", "there"]);
  });

  it("tells after a try which thing did not let the spark through, puts it back in the box, and remembers what has been found out", () => {
    for (const seed of SEEDS) {
      const s = later(2, seed, 0);
      const cork = s.board.things.findIndex((thing) => !METAL.has(thing));
      const { state, events } = play(pressSparks(chooseThing(s, cork).state, "go").state, 9);
      expect(of(events, "other")).toEqual([{ type: "other", why: "thing", thing: s.board.things[cork], leg: of(events, "stop")[0].leg }]);
      expect(state).toMatchObject({ phase: "play", slots: [null], tries: 1 });
      expect(state.known).toEqual(s.board.things.map((_, i) => (i === cork ? false : null)));
    }
  });

  it("finds which of two things it was: the one that let the spark through stays in its gap", () => {
    for (const seed of SEEDS.slice(0, 30)) {
      const s = later(2, seed, 1);
      const [spoon, cork] = [s.board.things.findIndex((t) => METAL.has(t)), s.board.things.findIndex((t) => !METAL.has(t))];
      const { state } = play(pressSparks(chooseThing(chooseThing(s, spoon).state, cork).state, "go").state, 9);
      expect(state.slots.filter((t) => t !== null)).toEqual([spoon]);
      expect(state.known[cork]).toBe(false);
      // Only what the spark has come to is known.
      const { events, state: other } = play(pressSparks(chooseThing(chooseThing(s, cork).state, spoon).state, "go").state, 9);
      expect(other.known[cork]).toBe(false);
      const first = of(events, "stop")[0].leg;
      expect(other.known[spoon]).toBe(other.slots.length === 2 && first === "back" ? true : null);
    }
  });

  it("in the last turn of the second round is done by a lamp that stays dark, and a lamp that lights is the try", () => {
    for (const seed of SEEDS.slice(0, 30)) {
      const s = later(2, seed, 2);
      const spoon = s.board.things.findIndex((t) => METAL.has(t));
      const lit = play(pressSparks(chooseThing(s, spoon).state, "go").state, 9);
      expect(of(lit.events, "other")).toEqual([{ type: "other", why: "lit", thing: s.board.things[spoon] }]);
      expect(lit.state.known[spoon]).toBe(true);
      expect(lit.state.slots).toEqual([null]);
      const cork = s.board.things.findIndex((t) => !METAL.has(t));
      expect(of(play(pressSparks(chooseThing(s, cork).state, "go").state, 9).events, "right")).toHaveLength(1);
    }
  });

  it("tells in the third round which lamps were lit, when they are not the ones wished for", () => {
    for (const seed of SEEDS) {
      const s = later(3, seed, seed % 3);
      const { events, state } = play(pressSparks(s, "go").state, 9);
      const lit = s.board.lamps.filter((_, i) => lights(s.board, s.board.start)[i]).map((lamp) => lamp.id);
      expect(of(events, "other")).toEqual([{ type: "other", why: "lamps", lit, wish: s.board.wish }]);
      expect(state).toMatchObject({ phase: "play", closed: s.closed, tries: 1 });
    }
  });

  it("leaves no spark and no lit lamp on the board after a try", () => {
    let lit = 0;
    for (const seed of SEEDS.slice(0, 30)) {
      const s = later(3, seed, seed % 3);
      let now = pressSparks(s, "go").state;
      while (now.phase !== "play") {
        now = tickSparks(now, now.time + 1 / 60).state;
        if (now.phase === "run" && lampsNow(now).some((lamp) => lamp.lit)) lit++;
      }
      expect(sparksNow(now)).toEqual([]);
      expect(lampsNow(now).some((lamp) => lamp.lit)).toBe(false);
    }
    expect(lit).toBeGreaterThan(0);
  });

  it("tells once of a switch that both sparks come through side by side, and twice of one that they come to one after the other", () => {
    const often = new Set<number>();
    for (const seed of SEEDS) {
      const s = later(3, seed, 1);
      const { times } = play(pressSparks({ ...s, closed: [true, true] }, "go").state, 5.4);
      const told = times.map((h) => `${h.t} ${JSON.stringify(h.event)}`);
      expect(new Set(told).size, `seed ${seed}`).toBe(told.length);
      const passes = times.filter((h) => h.event.type === "pass").length;
      expect(times.filter((h) => h.event.type === "lamp")).toHaveLength(2);
      often.add(passes);
    }
    expect([...often].sort()).toEqual([2, 3]);
  });

  it("asks for each turn as it is", () => {
    for (const round of ROUNDS) {
      const { board } = startSparks(round, 9, 0);
      expect(of(play(startSparks(round, 9, 0), 0.1).events, "ask")).toEqual([
        { type: "ask", round, turn: 0, first: true, links: board.links, slots: round === 2 ? board.places.length : 0, dark: board.dark, wish: board.wish },
      ]);
    }
  });
});

describe("the buttons of Bright Sparks", () => {
  it("go from gap to gap with left and right, put a link with up and take it back with down", () => {
    const s = later(1, 7, 1);
    expect(s.pick).toBe(0);
    const put = pressSparks(s, "up");
    expect(put).toMatchObject({ events: [{ type: "put", place: 0, left: s.board.links - 1 }] });
    expect(put.state.closed[0]).toBe(true);
    expect(pressSparks(put.state, "up").events).toEqual([{ type: "nudge", why: "there" }]);
    const next = pressSparks(put.state, "right");
    expect(next).toMatchObject({ state: { pick: 1 }, events: [{ type: "pick", at: 1 }] });
    expect(pressSparks(next.state, "down").events).toEqual([{ type: "nudge", why: "nothing" }]);
    const back = pressSparks(pressSparks(next.state, "left").state, "down");
    expect(back).toMatchObject({ events: [{ type: "take", place: 0, left: s.board.links }] });
    expect(back.state.closed[0]).toBe(false);
    expect(pressSparks(s, "left").events).toEqual([{ type: "end" }]);
    // Left to right on the board as well.
    for (const seed of SEEDS) {
      for (const round of [1, 3] as const) {
        const { places } = dealSparks(round, seed, 2);
        const xs = places.map((e) => (WIRE_NODES[WIRE_EDGES[e][0]].x + WIRE_NODES[WIRE_EDGES[e][1]].x) / 2);
        for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThanOrEqual(xs[i - 1]);
      }
    }
  });

  it("have only so many links: with all of them used, one has to come back first", () => {
    let s = later(1, 7, 1);
    for (let i = 0; i < s.board.links; i++) s = touchPlace(s, i).state;
    expect(touchPlace(s, s.board.links)).toMatchObject({ state: { closed: s.closed, pick: s.board.links }, events: [{ type: "nudge", why: "none-left" }] });
    const back = touchPlace(s, 0);
    expect(back.state.closed[0]).toBe(false);
    expect(touchPlace(back.state, s.board.links).state.closed[s.board.links]).toBe(true);
  });

  it("put a thing from the box in the gap, change it for another, and take it out", () => {
    const s = later(2, 7, 0);
    const one = pressSparks(s, "up");
    expect(one).toMatchObject({ state: { slots: [0] }, events: [{ type: "lay", thing: s.board.things[0], place: 0 }] });
    const other = chooseThing(one.state, 2);
    expect(other).toMatchObject({ state: { slots: [2], pick: 2 }, events: [{ type: "lay", thing: s.board.things[2], place: 0 }] });
    expect(chooseThing(other.state, 2).events).toEqual([{ type: "nudge", why: "there" }]);
    expect(pressSparks(other.state, "down")).toMatchObject({ state: { slots: [null] }, events: [{ type: "lift", thing: s.board.things[2], place: 0 }] });
    expect(pressSparks(s, "down").events).toEqual([{ type: "nudge", why: "nothing" }]);
    expect(chooseThing(s, 5)).toEqual({ state: s, events: [] });
    const two = later(2, 7, 1);
    const both = chooseThing(chooseThing(two, 3).state, 1).state;
    expect(both.slots).toEqual([3, 1]);
    // The button takes out the last thing that was put in, and then the one before it.
    const down = pressSparks(both, "down");
    expect(down).toMatchObject({ state: { slots: [3, null] }, events: [{ type: "lift", thing: two.board.things[1], place: 1 }] });
    expect(pressSparks(down.state, "down").state.slots).toEqual([null, null]);
    // A tap on a gap takes out what is in it, and the next thing goes there.
    expect(touchPlace(both, 0)).toMatchObject({ state: { slots: [null, 1] }, events: [{ type: "lift", place: 0 }] });
    expect(chooseThing(touchPlace(both, 0).state, 4).state.slots).toEqual([4, 1]);
    // A box that has nothing left in the gaps to change: the last one is changed.
    expect(chooseThing(both, 0).state.slots).toEqual([3, 0]);
  });

  it("say that something is missing when the switch is thrown on a gap with nothing in it: that is no try", () => {
    const s = later(2, 7, 1);
    for (const state of [s, chooseThing(s, 0).state]) expect(pressSparks(state, "go")).toMatchObject({ state: { phase: "play", tries: 0 }, events: [{ type: "nudge", why: "empty" }] });
    expect(touchPlace(s, 0).events).toEqual([{ type: "nudge", why: "nothing" }]);
  });

  it("close a switch with up and open it with down, or turn it over with a tap", () => {
    const s = { ...later(3, 7, 2), closed: [false, false, false] };
    const on = pressSparks(s, "up");
    expect(on).toMatchObject({ state: { closed: [true, false, false] }, events: [{ type: "flick", place: 0, on: true }] });
    expect(pressSparks(on.state, "up").events).toEqual([{ type: "nudge", why: "there" }]);
    expect(pressSparks(on.state, "down")).toMatchObject({ state: { closed: [false, false, false] }, events: [{ type: "flick", place: 0, on: false }] });
    expect(touchPlace(s, 2)).toMatchObject({ state: { closed: [false, false, true], pick: 2 }, events: [{ type: "flick", place: 2, on: true }] });
    expect(chooseThing(s, 0)).toEqual({ state: s, events: [] });
    expect(touchPlace(s, 3)).toEqual({ state: s, events: [] });
  });

  it("do nothing while the spark is on its way", () => {
    for (const round of ROUNDS) {
      const sent = play(pressSparks(ready(fresh(round, 3)), "go").state, 0.4).state;
      for (const press of ["left", "right", "up", "down", "go"] as const) expect(pressSparks(sent, press)).toEqual({ state: sent, events: [] });
      expect(touchPlace(sent, 0)).toEqual({ state: sent, events: [] });
      expect(chooseThing(sent, 0)).toEqual({ state: sent, events: [] });
    }
  });
});

describe("the help in Bright Sparks", () => {
  it("is true from every state there can be: done to the letter it leads to the lamps that are wished for", () => {
    const rng = createRng(14);
    for (const seed of SEEDS) {
      for (const round of ROUNDS) {
        let now = later(round, seed, seed % 3);
        // Whatever buttons were pressed before.
        for (let i = randInt(rng, 0, 14); i > 0; i--) now = pressSparks(now, pick(rng, ["left", "right", "up", "down"] as const)).state;
        let steps = 0;
        while (sparksHint(now).kind !== "go") {
          const next = obey(now);
          expect(next, `round ${round}, seed ${seed}`).not.toEqual(now);
          now = next;
          expect(++steps, `round ${round}, seed ${seed}`).toBeLessThanOrEqual(round === 1 ? 2 * now.board.links : 4);
        }
        expect(of(play(pressSparks(now, "go").state, 9).events, "right"), `round ${round}, seed ${seed}`).toHaveLength(1);
      }
    }
  }, 30_000);

  it("goes straight for the right thing where one button is enough: out of the box it goes in the last gap, instead of what is there", () => {
    for (const seed of SEEDS) {
      for (const turn of [0, 1, 2]) {
        const s = later(2, seed, turn);
        const { things, dark } = s.board;
        const wrong = things.findIndex((thing) => METAL.has(thing) === dark);
        const right = things.findIndex((thing) => METAL.has(thing) !== dark);
        const last = s.slots.length - 1;
        // All that is before it is right, or there is nothing before it.
        const slots = s.slots.map((_, i) => (i === last ? wrong : right));
        const hint = sparksHint({ ...s, slots });
        expect(hint.kind, `seed ${seed}, turn ${turn}`).toBe("thing");
        if (hint.kind !== "thing") continue;
        expect(chooseThing({ ...s, slots }, hint.thing).state.slots[last]).toBe(hint.thing);
        // A wrong one in front of the last has to come out by itself.
        if (last > 0) expect(sparksHint({ ...s, slots: [wrong, right] })).toEqual({ kind: "place", place: 0, on: false });
      }
    }
  });

  it("changes no more switches than it must", () => {
    for (const seed of SEEDS) {
      const s = later(3, seed, 2);
      for (const closed of subsets(3)) {
        const wish = s.board.lamps.map((lamp) => s.board.wish!.includes(lamp.id)).join();
        const good = subsets(3).filter((c) => lights(s.board, c).join() === wish);
        const nearest = Math.min(...good.map((c) => c.filter((on, i) => on !== closed[i]).length));
        let now: SparkState = { ...s, closed };
        let steps = 0;
        for (; sparksHint(now).kind !== "go"; steps++) now = obey(now);
        expect(steps, `seed ${seed}: ${closed}`).toBe(nearest);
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
      expect(told[1].hint).toEqual(sparksHint(state));
      expect(state.lit).toBe(true);
      expect(of(play(s, BENCH.quiet + 4, 1 / 60, true).events, "remind")).toEqual([]);
    }
    let s = fresh(1, 6);
    for (let i = 0; i < 2; i++) s = play(pressSparks(s, "go").state, 9).state;
    expect(s).toMatchObject({ tries: 2, lit: true });
  });
});

describe("the spark as it is to be seen", () => {
  it("runs along the wires without a jump, never over a gap, and never too quick to follow", () => {
    const rng = createRng(3);
    for (const round of ROUNDS) {
      for (const seed of SEEDS.slice(0, 25)) {
        let now = later(round, seed, seed % 3);
        if (round === 2) for (let i = 0; i < now.slots.length; i++) now = chooseThing(now, randInt(rng, 0, now.board.things.length - 1)).state;
        else for (let i = 0; i < 3; i++) now = touchPlace(now, randInt(rng, 0, now.board.places.length - 1)).state;
        now = pressSparks(now, "go").state;
        if (now.phase !== "run") continue;
        let was = sparksNow(now);
        while (now.phase === "run") {
          now = tickSparks(now, now.time + 1 / 60).state;
          const is = sparksNow(now);
          expect(is).toHaveLength(was.length);
          is.forEach((spark, i) => {
            expect(Math.hypot(spark.x - was[i].x, spark.y - was[i].y)).toBeLessThan((SPARKS.pace * 1.05) / 60);
            // On one of the wires there are, or in at a gap no further than its edge.
            const near = [...now.board.wires, now.board.battery, ...now.board.lamps.map((l) => l.edge), ...now.board.places].map((e) => {
              const [a, b] = WIRE_EDGES[e].map((n) => WIRE_NODES[n]);
              const along = Math.max(0, Math.min(1, ((spark.x - a.x) * (b.x - a.x) + (spark.y - a.y) * (b.y - a.y)) / Math.hypot(b.x - a.x, b.y - a.y) ** 2));
              return { e, along, off: Math.hypot(a.x + (b.x - a.x) * along - spark.x, a.y + (b.y - a.y) * along - spark.y) };
            });
            const on = near.filter((n) => n.off < 1e-6);
            expect(on.length).toBeGreaterThan(0);
            const place = on.length === 1 ? now.board.places.indexOf(on[0].e) : -1;
            const passes = place < 0 || (round === 2 ? METAL.has(now.board.things[now.slots[place]!]) : now.closed[place]);
            if (!passes) expect(Math.abs(on[0].along - 0.5)).toBeGreaterThan(0.15);
          });
          was = is;
        }
      }
    }
  });

  it("goes the same at 30, 60, 90, 120 and 144 frames a second", () => {
    for (const round of ROUNDS) {
      const s = pressSparks(ready(later(round, 8, 1)), "go").state;
      const told = (rate: number) => play(s, 9, 1 / rate).times.map((h) => [h.event.type, h.t] as const);
      const usual = told(60);
      expect(usual.length).toBeGreaterThan(2);
      for (const rate of [30, 90, 120, 144]) {
        const now = told(rate);
        expect(now.map((h) => h[0])).toEqual(usual.map((h) => h[0]));
        now.forEach((h, i) => expect(Math.abs(h[1] - usual[i][1]), `${rate}: ${h[0]}`).toBeLessThan(0.09));
      }
    }
  });
});

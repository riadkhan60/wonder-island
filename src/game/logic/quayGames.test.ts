/** The four games of Puffin Harbour's quay: the shop, the shares, the berths and the tally. */
import { describe, expect, it } from "vitest";
import { createRng, pick, randInt } from "@/game/core/rng";
import { SHARING, answerShares, loadBoat, pressShares, sayFair, sharesHelp, startShares, tickShares, unloadBoat, type ShareEvent, type ShareState } from "./fairShares";
import { COINS, SHOPPING, fewestCoins, handOver, onCounter, pressShop, putCoin, shopHelp, startShop, takeCoin, tickShop, type ShopEvent, type ShopState } from "./harbourShop";
import { answerBerth, berthHelp, layUnit, lengthNow, liftUnit, pressBerth, sayMeasured, startBerth, tickBerth, type BerthEvent, type BerthState } from "./measureBerth";
import { QUAY, numberChoices, type QuayState } from "./quayGame";
import { CATCH, onTable, pressTally, startTally, steerTally, tallyAnswer, tallyHelp, tickTally, type TallyEvent, type TallyState } from "./tallyCatch";

const STEP = 0.1;
type Tick<S, E> = (state: S, now: number) => { state: S; events: E[] };

/** Lets a game run on by itself. */
function wait<S extends QuayState, E>(tick: Tick<S, E>, state: S, seconds: number): { state: S; events: E[] } {
  let s = state;
  const events: E[] = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    const step = tick(s, s.time + STEP);
    s = step.state;
    events.push(...step.events);
  }
  return { state: s, events };
}

/** Plays to the end with the moves help would light, whether it is lit or not. */
function finish<S extends QuayState, E>(tick: Tick<S, E>, state: S, move: (lit: S) => { state: S; events: E[] }): { state: S; events: E[]; moves: number } {
  let s = state;
  const events: E[] = [];
  let moves = 0;
  for (let i = 0; i < 4000 && s.phase !== "done"; i++) {
    const step = tick(s, s.time + STEP);
    s = step.state;
    events.push(...step.events);
    if (s.phase === "play" && i % 6 === 5) {
      const lit = s.lit;
      const moved = move({ ...s, lit: true });
      s = { ...moved.state, lit: moved.state.lit && lit };
      events.push(...moved.events);
      moves++;
    }
  }
  return { state: s, events, moves };
}

const shopMove = (s: ShopState) => {
  const next = shopHelp(s);
  return next === "pay" ? handOver(s) : next === "back" ? takeCoin(s) : putCoin(s, next as number);
};
const shareMove = (s: ShareState) => {
  const next = sharesHelp(s)!;
  return next.do === "fair" ? sayFair(s) : next.do === "answer" ? answerShares(s, next.answer) : next.do === "load" ? loadBoat(s, next.boat) : unloadBoat(s, next.boat);
};
const berthMove = (s: BerthState) => {
  const next = berthHelp(s)!;
  return next.do === "answer" ? answerBerth(s, next.answer) : next.do === "lay" ? layUnit(s) : next.do === "lift" ? liftUnit(s) : sayMeasured(s);
};
const tallyMove = (s: TallyState) => pressTally(s, tallyHelp(s)!);

describe.each([1, 2, 3])("round %i of every quay game", (round) => {
  const seeds = Array.from({ length: 40 }, (_, i) => 1000 * i + 17);

  it("starts by saying what to do, once, and ends done and passed by following the help", () => {
    for (const seed of seeds) {
      const all = [
        finish(tickShop, startShop(round, seed, 0), shopMove),
        finish(tickShares, startShares(round, seed, 0), shareMove),
        finish(tickBerth, startBerth(round, seed, 0), berthMove),
        finish(tickTally, startTally(round, seed, 0), tallyMove),
      ];
      for (const { state, events } of all) {
        const types = (events as { type: string }[]).map((e) => e.type);
        expect(state.phase).toBe("done");
        expect(state.right).toBe(state.need);
        expect(types[0]).toBe("ask");
        expect((events as { type: string; first?: boolean }[]).filter((e) => e.type === "ask" && e.first)).toHaveLength(1);
        expect(types.filter((t) => t === "right")).toHaveLength(state.need);
        expect(types.slice(-2)).toEqual(["finish", "done"]);
        // Nothing the help says is ever answered with "try again".
        for (const word of ["off", "many", "uneven", "again", "other", "wrong", "short", "long", "nudge"]) expect(types, word).not.toContain(word);
      }
    }
  });

  it("is the same from the same seed, and not from every other", () => {
    for (const start of [startShop, startShares, startBerth, startTally]) {
      expect(start(round, 5, 0)).toEqual(start(round, 5, 0));
      expect(new Set(seeds.map((seed) => JSON.stringify({ ...start(round, seed, 0), seed: 0 }))).size).toBeGreaterThanOrEqual(3);
    }
  });

  it("can be finished after any muddle of presses", () => {
    for (const seed of seeds.slice(0, 12)) {
      const rng = createRng(seed);
      let shop = startShop(round, seed, 0);
      let shares = startShares(round, seed, 0);
      let berth = startBerth(round, seed, 0);
      let tally = startTally(round, seed, 0);
      for (let i = 0; i < 700; i++) {
        shop = tickShop(pick(rng, [(s: ShopState) => putCoin(s, pick(rng, COINS)), takeCoin, handOver, (s: ShopState) => putCoin(s, 3)])(shop).state, shop.time + STEP).state;
        shares = tickShares(
          pick(rng, [
            (s: ShareState) => loadBoat(s, randInt(rng, -1, 5)),
            (s: ShareState) => unloadBoat(s, randInt(rng, 0, 3)),
            (s: ShareState) => pressShares(s, pick(rng, ["left", "right", "up", "down"] as const)),
            sayFair,
            (s: ShareState) => answerShares(s, randInt(rng, 0, 9)),
          ])(shares).state,
          shares.time + STEP,
        ).state;
        berth = tickBerth(pick(rng, [layUnit, liftUnit, sayMeasured, (s: BerthState) => answerBerth(s, randInt(rng, 0, 9))])(berth).state, berth.time + STEP).state;
        tally = tickTally(pressTally(tally, randInt(rng, 0, 7)).state, tally.time + STEP).state;
        expect(shop.counter.length).toBeLessThanOrEqual(SHOPPING.most);
        expect(shares.left + shares.boats.reduce((a, b) => a + b, 0)).toBe(shares.crates);
        expect(Math.min(...shares.boats, shares.left, berth.laid)).toBeGreaterThanOrEqual(0);
      }
      expect(finish(tickShop, shop, shopMove).state.phase).toBe("done");
      expect(finish(tickShares, shares, shareMove).state.phase).toBe("done");
      expect(finish(tickBerth, berth, berthMove).state.phase).toBe("done");
      expect(finish(tickTally, tally, tallyMove).state.phase).toBe("done");
    }
  });

  it("lights the next step after a quiet while, and waits for ever", () => {
    const quiet = [
      [wait(tickShop, startShop(round, 3, 0), QUAY.litTime - 1), wait(tickShop, startShop(round, 3, 0), 90)],
      [wait(tickShares, startShares(round, 3, 0), QUAY.litTime - 1), wait(tickShares, startShares(round, 3, 0), 90)],
      [wait(tickBerth, startBerth(round, 3, 0), QUAY.litTime - 1), wait(tickBerth, startBerth(round, 3, 0), 90)],
      [wait(tickTally, startTally(round, 3, 0), QUAY.litTime - 1), wait(tickTally, startTally(round, 3, 0), 90)],
    ];
    for (const [soon, later] of quiet) {
      expect(soon.state.lit).toBe(false);
      expect(later.state.lit).toBe(true);
      expect((later.events as { type: string }[]).filter((e) => e.type === "glow")).toHaveLength(1);
      expect(later.state.phase).toBe("play");
      expect(later.state.right).toBe(0);
    }
  });
});

describe("numbers to choose from", () => {
  it("are three different ones, in order, with the right one among them and none too small", () => {
    for (let n = 0; n < 12; n++) {
      for (let seed = 0; seed < 10; seed++) {
        const least = n === 0 ? 0 : 1;
        const choices = numberChoices(createRng(seed), n, least);
        expect(new Set(choices).size).toBe(3);
        expect(choices).toContain(n);
        expect(choices[0]).toBeGreaterThanOrEqual(least);
        expect([...choices].sort((a, b) => a - b)).toEqual(choices);
      }
    }
  });

  it("have the right one as often the smallest or the biggest as the one between, so that its place gives nothing away", () => {
    for (let n = 3; n < 12; n++) {
      const places = [0, 0, 0];
      for (let seed = 0; seed < 600; seed++) places[numberChoices(createRng(seed * 7919 + n), n, 1).indexOf(n)]++;
      for (const [place, times] of places.entries()) expect(times, `${n} in place ${place}`).toBeGreaterThan(150);
    }
    // Where there is no smaller number to offer, it can only be the smallest.
    for (let seed = 0; seed < 20; seed++) expect(numberChoices(createRng(seed), 0)).toEqual([0, 1, 2]);
    expect(new Set(Array.from({ length: 40 }, (_, seed) => numberChoices(createRng(seed), 2, 1).indexOf(2)))).toEqual(new Set([0, 1]));
  });
});

describe("Harbour Shop", () => {
  const events = (list: ShopEvent[], type: ShopEvent["type"]) => list.filter((e) => e.type === type);

  it("knows the fewest coins for every amount up to 40", () => {
    const best = [0];
    for (let n = 1; n <= 40; n++) {
      best[n] = 1 + Math.min(...COINS.filter((c) => c <= n).map((c) => best[n - c]));
      expect(fewestCoins(n), `${n}`).toHaveLength(best[n]);
      expect(fewestCoins(n).reduce((a: number, b) => a + b, 0)).toBe(n);
    }
  });

  it("asks for up to 10 in the first round, up to 30 with the fewest coins in the second, and for change in the last", () => {
    for (let seed = 0; seed < 200; seed++) {
      const [a, b, c] = [1, 2, 3].map((round) => startShop(round, seed, 0));
      expect(a.task).toBe("pay");
      expect(a.price).toBeGreaterThanOrEqual(3);
      expect(a.price).toBeLessThanOrEqual(10);
      expect(b.task).toBe("fewest");
      expect(b.price).toBeGreaterThan(10);
      expect(b.price).toBeLessThanOrEqual(30);
      expect(c.task).toBe("change");
      expect(c.due).toBe(c.paid! - c.price);
      expect(c.due).toBeGreaterThan(0);
    }
  });

  it("never asks for the same amount or the same thing twice in a round", () => {
    for (let seed = 0; seed < 60; seed++) {
      for (const round of [1, 2, 3]) {
        const { state } = finish(tickShop, startShop(round, seed, 0), shopMove);
        expect(new Set(state.dealt.map((d) => d.due)).size).toBe(3);
        expect(new Set(state.dealt.map((d) => d.ware)).size).toBe(3);
      }
    }
  });

  it("says what the coins come to when it is not the price, and leaves them there", () => {
    let s: ShopState = { ...startShop(1, 4, 0), due: 7, price: 7 };
    s = putCoin(s, 5).state;
    const short = handOver(s);
    expect(short.events[0]).toEqual({ type: "off", given: 5, due: 7, task: "pay" });
    expect(onCounter(short.state)).toBe(5);
    s = putCoin(putCoin(short.state, 2).state, 1).state;
    const over = handOver(s);
    expect(over.events).toEqual([{ type: "off", given: 8, due: 7, task: "pay" }, { type: "glow" }]);
    expect(shopHelp(over.state)).toBe("back");
    const right = handOver(takeCoin(over.state).state);
    expect(events(right.events, "right")).toHaveLength(1);
  });

  it("asks for fewer coins only where the fewest are wanted", () => {
    const ones = (s: ShopState) => [5, 5, 5].reduce((state, coin) => putCoin(state, coin).state, s);
    const many = handOver(ones({ ...startShop(2, 4, 0), due: 15, price: 15 }));
    expect(many.events[0]).toEqual({ type: "many", given: 15, coins: 3, best: 2 });
    expect(many.state.phase).toBe("play");
    const fine = handOver(ones({ ...startShop(1, 4, 0), due: 15, price: 15 }));
    expect(fine.state.phase).toBe("rest");
  });

  it("only nudges at an empty counter or a full one", () => {
    let s = startShop(1, 4, 0);
    expect(handOver(s).events).toEqual([{ type: "nudge", why: "empty" }]);
    expect(takeCoin(s).events).toEqual([{ type: "nudge", why: "empty" }]);
    for (let i = 0; i < SHOPPING.most; i++) s = putCoin(s, 1).state;
    expect(putCoin(s, 1).events).toEqual([{ type: "nudge", why: "full" }]);
    expect(putCoin(s, 20).events).toEqual([]);
  });
});

describe("Fair Shares", () => {
  it("has two boats, then three, then three or four with some left over", () => {
    const fours = new Set<number>();
    for (let seed = 0; seed < 100; seed++) {
      const [a, b, c] = [1, 2, 3].map((round) => startShares(round, seed, 0));
      expect(a.boats).toHaveLength(2);
      expect(a.crates % 2).toBe(0);
      expect(b.boats).toHaveLength(3);
      expect(b.crates % 3).toBe(0);
      expect(c.crates % c.boats.length).toBeGreaterThan(0);
      fours.add(c.boats.length);
      for (const s of [a, b, c]) expect(Math.floor(s.crates / s.boats.length)).toBeLessThanOrEqual(SHARING.most);
    }
    expect([...fours].sort()).toEqual([3, 4]);
  });

  it("says which boat has most and which least, and which can still have one more", () => {
    let s = startShares(1, 2, 0);
    s = loadBoat(s, 0).state;
    const uneven = sayFair(s).events[0] as Extract<ShareEvent, { type: "uneven" }>;
    expect(uneven).toEqual({ type: "uneven", most: 1, least: 0, boatMost: 0, boatLeast: 1 });
    s = loadBoat(s, 1).state;
    expect(sayFair(s).events[0]).toEqual({ type: "again", left: s.crates - 2 });
    // One short of done: there is just enough on the wharf for one more each.
    while (s.left > 2) s = loadBoat(loadBoat(s, 0).state, 1).state;
    expect(sayFair(s).events[0]).toEqual({ type: "again", left: 2 });
  });

  it("asks how many each, and in the last round how many are left over", () => {
    const what = (round: number) =>
      finish(tickShares, startShares(round, 8, 0), shareMove)
        .events.filter((e): e is Extract<ShareEvent, { type: "question" }> => e.type === "question")
        .map((e) => e.what);
    expect(what(1)).toEqual(["each", "each", "each"]);
    expect(what(3)).toEqual(["each", "over", "each", "over", "each", "over"]);
  });

  it("can be played with the arrows and the big button alone, as every quay game can", () => {
    // The press that brings what help would light nearer: along to it, and then the button for it.
    const along = (at: number, to: number) => (at < to ? "right" : at > to ? "left" : null);
    for (const round of [1, 2, 3]) {
      const shop = finish(tickShop, startShop(round, 7, 0), (s) => {
        const next = shopHelp(s)!;
        return pressShop(s, next === "pay" ? "go" : next === "back" ? "down" : (along(s.pick, s.purse.indexOf(next)) ?? "up"));
      });
      expect(shop.state.phase).toBe("done");
      const shares = finish(tickShares, startShares(round, 7, 0), (s) => {
        const next = sharesHelp(s)!;
        if (next.do === "fair") return pressShares(s, "go");
        if (next.do === "answer") return pressShares(s, along(s.pick, s.choices.indexOf(next.answer)) ?? "go");
        return pressShares(s, along(s.at, next.boat) ?? (next.do === "load" ? "up" : "down"));
      });
      expect(shares.state.phase).toBe("done");
      const berth = finish(tickBerth, startBerth(round, 7, 0), (s) => {
        const next = berthHelp(s)!;
        if (next.do === "answer") return pressBerth(s, along(s.pick, s.choices.indexOf(next.answer)) ?? "go");
        return pressBerth(s, next.do === "lay" ? "right" : next.do === "lift" ? "left" : "go");
      });
      expect(berth.state.phase).toBe("done");
      const tally = finish(tickTally, startTally(round, 7, 0), (s) => {
        const to = s.asking === null ? tallyHelp(s)! : s.choices.indexOf(tallyHelp(s)!);
        return steerTally(s, along(s.pick, to) ?? "go");
      });
      expect(tally.state.phase).toBe("done");
      for (const { events } of [shop, shares, berth, tally]) expect((events as { type: string }[]).some((e) => ["off", "other", "wrong", "uneven", "short", "long", "nudge"].includes(e.type))).toBe(false);
    }
  });

  it("goes along the boats with the arrows and loads the one it is at", () => {
    let s = startShares(2, 2, 0);
    s = pressShares(s, "left").state;
    expect(s.at).toBe(0);
    s = pressShares(pressShares(s, "right").state, "up").state;
    expect(s.boats).toEqual([0, 1, 0]);
    s = pressShares(s, "down").state;
    expect(s.boats).toEqual([0, 0, 0]);
    expect(pressShares(s, "down").events).toEqual([{ type: "nudge", why: "empty" }]);
  });
});

describe("Measure the Berth", () => {
  it("measures one boat, then two and how much longer, then one in boxes half as long", () => {
    const told = (round: number) => finish(tickBerth, startBerth(round, 9, 0), berthMove);
    const measured = (list: BerthEvent[]) => list.filter((e): e is Extract<BerthEvent, { type: "measured" }> => e.type === "measured");
    const one = told(1);
    expect(measured(one.events)).toHaveLength(2);
    const two = told(2);
    expect(measured(two.events)).toHaveLength(4);
    const [a, b] = measured(two.events);
    const more = two.events.find((e) => e.type === "right");
    expect(more).toMatchObject({ what: "more", answer: Math.abs(a.length - b.length) });
    const three = startBerth(3, 9, 0);
    expect(three.unit).toBe("box");
    expect(lengthNow(three)).toBe(three.boats[0] * 2);
    expect(measured(told(3).events)[0]).toMatchObject({ length: three.boats[0] * 2, unit: "box" });
  });

  it("says when the row is short of the boat and when it is past it", () => {
    let s = startBerth(1, 9, 0);
    expect(sayMeasured(s).events).toEqual([{ type: "nudge", why: "empty" }]);
    s = layUnit(s).state;
    expect(sayMeasured(s).events[0]).toEqual({ type: "short", laid: 1 });
    while (s.laid < lengthNow(s) + 1) s = layUnit(s).state;
    expect(sayMeasured(s).events[0]).toEqual({ type: "long", laid: lengthNow(s) + 1 });
    s = layUnit(s).state;
    expect(layUnit(s).events).toEqual([{ type: "nudge", why: "full" }]);
  });

  it("offers three berths and says whether the boat needs a longer or a shorter one", () => {
    let s = startBerth(1, 9, 0);
    while (s.laid < lengthNow(s)) s = layUnit(s).state;
    s = sayMeasured(s).state;
    expect(s.choices).toContain(s.boats[0]);
    for (const answer of s.choices) {
      const { events } = answerBerth(s, answer);
      if (answer === s.boats[0]) expect(events[0]).toMatchObject({ type: "right", what: "berth" });
      else expect(events[0]).toMatchObject({ type: "other", right: answer < s.boats[0] ? "more" : "less" });
    }
  });
});

describe("Tally the Catch", () => {
  it("brings eight things or fewer ashore at first, and no more than thirteen at last, never the same number of two kinds", () => {
    for (let seed = 0; seed < 80; seed++) {
      for (const round of [1, 2, 3]) {
        const s = startTally(round, seed, 0);
        const counts = CATCH.map((kind) => s.catch.filter((c) => c === kind).length);
        expect(new Set(counts).size).toBe(3);
        expect(Math.min(...counts)).toBeGreaterThan(0);
        expect(s.catch.length).toBeLessThanOrEqual(round === 1 ? 8 : 13);
        // From the second round on, at least one kind crosses its fifth mark.
        if (round > 1) expect(Math.max(...counts)).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it("makes a mark only beside the thing on the table, and says what it is otherwise", () => {
    let s = wait(tickTally, startTally(1, 6, 0), 0.2).state;
    const right = CATCH.indexOf(onTable(s)!);
    const other = pressTally(s, (right + 1) % 3);
    expect(other.events[0]).toEqual({ type: "other", item: CATCH[right], pressed: CATCH[(right + 1) % 3] });
    expect(other.state.marks).toEqual([0, 0, 0]);
    s = pressTally(other.state, right).state;
    expect(s.marks[right]).toBe(1);
    // The next thing is still on its way: a quick second press is not counted against anyone.
    expect(pressTally(s, 0).events).toEqual([]);
  });

  it("turns the tallies into the chart and asks which is most, which is fewest, how many, and how many more", () => {
    const asked = (round: number) =>
      finish(tickTally, startTally(round, 12, 0), tallyMove)
        .events.filter((e): e is Extract<TallyEvent, { type: "question" }> => e.type === "question")
        .map((e) => e.question.what);
    expect(asked(1)).toEqual(["most", "many"]);
    expect(asked(2)).toEqual(["fewest", "many"]);
    expect(asked(3)).toEqual(["more", "more"]);
    expect(tallyAnswer({ what: "most" }, [2, 6, 4])).toBe(1);
    expect(tallyAnswer({ what: "fewest" }, [2, 6, 4])).toBe(0);
    expect(tallyAnswer({ what: "many", of: 2 }, [2, 6, 4])).toBe(4);
    expect(tallyAnswer({ what: "more", of: 1, than: 2 }, [2, 6, 4])).toBe(2);
  });
});

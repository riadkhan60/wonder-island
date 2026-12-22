import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import { SUM_KINDS, bondSum, makeSum, type Sum, type SumKind } from "./sums";

/** How many answers each kind is offered with in the games: three gates across the road, five bays in the car park. */
const OFFERED: Record<SumKind, number> = { add: 3, takeAway: 3, times: 3, tensOnes: 5, moreLess: 5, doubleHalf: 5 };

/** A few hundred sums of a kind, each from dice of its own. */
const many = (kind: SumKind, choices = OFFERED[kind]): Sum[] => Array.from({ length: 300 }, (_, seed) => makeSum(kind, createRng(seed * 7919 + 13), choices));

const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);

describe("a sum to work out", () => {
  it("comes with the right answer among the ones offered, once, and as many as asked for", () => {
    for (const kind of SUM_KINDS) {
      for (const choices of [3, 5]) {
        for (const sum of many(kind, choices)) {
          expect(sum.choices, `${kind}: ${sum.text}`).toHaveLength(choices);
          expect(new Set(sum.choices).size, `${kind}: ${sum.text}`).toBe(choices);
          expect(sum.choices.filter((choice) => choice === sum.answer), `${kind}: ${sum.text}`).toHaveLength(1);
        }
      }
    }
  });

  it("offers only whole numbers, none below nothing, and none too long to read on a gate or a sign", () => {
    for (const kind of SUM_KINDS) {
      for (const sum of many(kind, 5)) {
        for (const choice of sum.choices) {
          expect(Number.isInteger(choice), `${kind}: ${sum.text} offers ${choice}`).toBe(true);
          expect(choice, `${kind}: ${sum.text}`).toBeGreaterThanOrEqual(0);
          expect(choice, `${kind}: ${sum.text}`).toBeLessThanOrEqual(kind === "add" || kind === "takeAway" ? 30 : 110);
        }
      }
    }
  });

  it("offers wrong answers that are near misses: mostly, at least one is within two of the right one", () => {
    // Ten more and one less has slips of its own to tell apart, a ten away as often as a one.
    for (const kind of SUM_KINDS.filter((each) => each !== "moreLess")) {
      let near = 0;
      const sums = many(kind);
      for (const sum of sums) if (sum.choices.some((choice) => choice !== sum.answer && Math.abs(choice - sum.answer) <= 2)) near++;
      expect(near / sums.length, kind).toBeGreaterThan(0.6);
    }
  });

  it("does not give the answer away by where it stands among them: the right one is as often the biggest as the smallest", () => {
    for (const kind of SUM_KINDS) {
      const sums = many(kind);
      const places = Array.from({ length: OFFERED[kind] }, () => 0);
      const sizes = Array.from({ length: OFFERED[kind] }, () => 0);
      for (const sum of sums) {
        places[sum.choices.indexOf(sum.answer)]++;
        sizes[[...sum.choices].sort((a, b) => a - b).indexOf(sum.answer)]++;
      }
      const fair = sums.length / OFFERED[kind];
      for (const count of places) expect(count, `${kind} places: ${places.join(" ")}`).toBeGreaterThan(fair * 0.6);
      // Ten more and one less is told from the number itself, which is always the middle one of the five and never right.
      if (kind === "moreLess") expect(sizes.splice(2, 1)).toEqual([0]);
      for (const count of sizes) expect(count, `${kind} sizes: ${sizes.join(" ")}`).toBeGreaterThan(fair * 0.45);
    }
  });

  it("offers no wrong answer but a slip a child might really make", () => {
    const slips: Record<SumKind, (answer: number, figures: number[], text: string) => number[]> = {
      // One or two out, or the other kind of sum.
      add: (answer, [a, b]) => [answer + 1, answer - 1, answer + 2, answer - 2, Math.abs(a - b)],
      takeAway: (answer, [a, b]) => [answer + 1, answer - 1, answer + 2, answer - 2, a + b],
      // One lot out, one or two out, or the two added.
      times: (answer, [n, table]) => [answer + table, answer - table, answer + 1, answer - 1, answer + 2, answer - 2, n + table],
      // The figures the other way round, a one or a ten out, the figures added.
      tensOnes: (answer, [tens, ones]) => [ones * 10 + tens, answer + 1, answer - 1, answer + 2, answer - 2, answer + 10, answer - 10, tens + ones],
      moreLess: (_, [, from]) => [from, from + 1, from - 1, from + 10, from - 10],
      doubleHalf: (answer, [n], text) =>
        text.startsWith("double") ? [answer + 1, answer - 1, answer + 2, answer - 2, answer + 10, answer - 10, n + 2, n / 2] : [answer + 1, answer - 1, answer + 2, answer - 2, answer + 5, answer - 5, n - 2, n * 2],
    };
    for (const kind of SUM_KINDS) {
      for (const sum of many(kind, 3)) {
        const fair = slips[kind](sum.answer, numbers(sum.text), sum.text);
        for (const choice of sum.choices) if (choice !== sum.answer) expect(fair, `${kind}: ${sum.text} offers ${choice}`).toContain(choice);
      }
    }
  });

  it("offers, now and then and not every time, what the wrong kind of sum would give: taking away for adding, adding for times", () => {
    /** Of the sums `asked` whose slip is a number of its own, not one or two from the right answer, the share that offer it. */
    const share = (kind: SumKind, asked: (sum: Sum) => boolean, slip: (figures: number[]) => number) => {
      const sums = many(kind).filter((sum) => asked(sum) && Math.abs(slip(numbers(sum.text)) - sum.answer) > 2);
      expect(sums.length, kind).toBeGreaterThan(50);
      return sums.filter((sum) => sum.choices.includes(slip(numbers(sum.text)))).length / sums.length;
    };
    const any = () => true;
    const double = (sum: Sum) => sum.text.startsWith("double");
    const half = (sum: Sum) => sum.text.startsWith("half");
    const shares = {
      takingAway: share("add", any, ([a, b]) => Math.abs(a - b)),
      adding: share("takeAway", (sum) => numbers(sum.text)[0] + numbers(sum.text)[1] <= 30, ([a, b]) => a + b),
      addingForTimes: share("times", any, ([n, table]) => n + table),
      twoMore: share("doubleHalf", double, ([n]) => n + 2),
      halving: share("doubleHalf", (sum) => double(sum) && sum.answer % 4 === 0, ([n]) => n / 2),
      twoLess: share("doubleHalf", half, ([n]) => n - 2),
      doubling: share("doubleHalf", half, ([n]) => n * 2),
    };
    for (const [slip, often] of Object.entries(shares)) {
      expect(often, slip).toBeGreaterThan(0.12);
      expect(often, slip).toBeLessThan(0.6);
    }
  });

  it("makes up the count, where the slips are too few, with the numbers nearest the right answer", () => {
    for (let seed = 0; seed < 60; seed++) {
      const bond = bondSum(20, 10, createRng(seed), 5);
      expect(bond.choices).toHaveLength(5);
      for (const choice of bond.choices) expect(Math.abs(choice - 10), bond.choices.join(" ")).toBeLessThanOrEqual(4);
      const sum = makeSum("add", createRng(seed), 5);
      const [a, b] = numbers(sum.text);
      for (const choice of sum.choices) if (choice !== Math.abs(a - b)) expect(Math.abs(choice - sum.answer), `${sum.text}: ${sum.choices.join(" ")}`).toBeLessThanOrEqual(4);
    }
  });

  it("is the same sum for the same dice, and a different one most other times", () => {
    for (const kind of SUM_KINDS) {
      expect(makeSum(kind, createRng(5), 3)).toEqual(makeSum(kind, createRng(5), 3));
      expect(new Set(many(kind).map((sum) => sum.text)).size, kind).toBeGreaterThan(15);
    }
  });

  it("is not one of the sums just asked, when it is told which those were", () => {
    for (const kind of SUM_KINDS) {
      for (let seed = 0; seed < 60; seed++) {
        const first = makeSum(kind, createRng(seed), 3);
        const second = makeSum(kind, createRng(seed), 3, [first.text]);
        expect(second.text, kind).not.toBe(first.text);
        const third = makeSum(kind, createRng(seed), 3, [first.text, second.text]);
        expect([first.text, second.text], kind).not.toContain(third.text);
      }
    }
  });

  it("is written in figures and said in words a child can hear", () => {
    for (const kind of SUM_KINDS) {
      for (const sum of many(kind).slice(0, 40)) {
        expect(sum.text.length, sum.text).toBeLessThanOrEqual(22);
        expect(sum.say, sum.text).toMatch(/^[A-Za-z0-9 ,?]+$/);
        expect(numbers(sum.say), sum.text).toEqual(numbers(sum.text));
      }
    }
  });
});

describe("adding", () => {
  it("is two numbers that make twenty at the most", () => {
    const seen = new Set<number>();
    for (const sum of many("add")) {
      expect(sum.text).toMatch(/^\d+ \+ \d+$/);
      const [a, b] = numbers(sum.text);
      expect(a).toBeGreaterThanOrEqual(2);
      expect(b).toBeGreaterThanOrEqual(2);
      expect(a + b).toBeLessThanOrEqual(20);
      expect(sum.answer).toBe(a + b);
      expect(sum.say).toBe(`${a} plus ${b}`);
      seen.add(sum.answer);
    }
    // Small ones and ones that cross ten.
    expect(Math.min(...seen)).toBeLessThanOrEqual(6);
    expect(Math.max(...seen)).toBe(20);
  });

  it("is any two such numbers as readily as any others, so no sum keeps coming back", () => {
    const asked = new Map<string, number>();
    for (const sum of many("add")) asked.set(sum.text, (asked.get(sum.text) ?? 0) + 1);
    expect(Math.max(...asked.values())).toBeLessThanOrEqual(8);
    expect(asked.size).toBeGreaterThan(100);
    // Sums that come to exactly twenty are a few among many.
    const twenties = many("add").filter((sum) => sum.answer === 20).length;
    expect(twenties).toBeGreaterThan(5);
    expect(twenties).toBeLessThan(36);
  });

  it("has every number from two to eighteen as its first, and as its second", () => {
    const firsts = new Set<number>();
    const seconds = new Set<number>();
    for (let seed = 0; seed < 4000; seed++) {
      const [a, b] = numbers(makeSum("add", createRng(seed * 31 + 7), 3).text);
      firsts.add(a);
      seconds.add(b);
    }
    const all = Array.from({ length: 17 }, (_, i) => i + 2);
    expect([...firsts].sort((a, b) => a - b)).toEqual(all);
    expect([...seconds].sort((a, b) => a - b)).toEqual(all);
  });

  it("never offers nothing at all as the answer", () => {
    for (const sum of many("add")) expect(sum.choices, sum.text).not.toContain(0);
  });
});

describe("taking away", () => {
  it("is from twenty at the most, and never leaves less than nothing", () => {
    const seen = new Set<number>();
    for (const sum of many("takeAway")) {
      expect(sum.text).toMatch(/^\d+ − \d+$/);
      const [a, b] = numbers(sum.text);
      expect(a).toBeLessThanOrEqual(20);
      expect(b).toBeGreaterThanOrEqual(1);
      expect(b).toBeLessThanOrEqual(a);
      expect(sum.answer).toBe(a - b);
      expect(sum.say).toBe(`${a} take away ${b}`);
      seen.add(a);
    }
    expect(Math.max(...seen)).toBe(20);
    expect(Math.min(...seen)).toBeLessThanOrEqual(6);
  });

  it("always leaves something, and is more often from a big number than from a small one", () => {
    const sums = many("takeAway");
    for (const sum of sums) expect(sum.answer, sum.text).toBeGreaterThanOrEqual(1);
    const big = sums.filter((sum) => numbers(sum.text)[0] > 10).length;
    expect(big).toBeGreaterThan(2 * (sums.length - big));
    expect(new Set(sums.map((sum) => sum.text)).size).toBeGreaterThan(100);
  });
});

describe("times tables", () => {
  it("are the two, five and ten times tables, up to ten times", () => {
    const tables = new Set<number>();
    const lots = new Set<number>();
    for (const sum of many("times")) {
      expect(sum.text).toMatch(/^\d+ × \d+$/);
      const [n, table] = numbers(sum.text);
      expect([2, 5, 10]).toContain(table);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(10);
      expect(sum.answer).toBe(n * table);
      expect(sum.say).toBe(`${n} times ${table}`);
      tables.add(table);
      lots.add(n);
    }
    expect(tables.size).toBe(3);
    expect(lots.size).toBe(10);
  });
});

describe("tens and ones", () => {
  it("name a number of two figures by its tens and its ones", () => {
    for (const sum of many("tensOnes", 5)) {
      expect(sum.text).toMatch(/^\d tens and \d ones$/);
      const [tens, ones] = numbers(sum.text);
      expect(tens).toBeGreaterThanOrEqual(2);
      expect(ones).toBeGreaterThanOrEqual(2);
      expect(sum.answer).toBe(tens * 10 + ones);
      expect(sum.say).toBe(sum.text);
    }
  });

  it("offer the same two figures the other way round, the classic slip, whenever that is another number", () => {
    for (const choices of [3, 5]) {
      for (const sum of many("tensOnes", choices)) {
        const [tens, ones] = numbers(sum.text);
        if (tens !== ones) expect(sum.choices, sum.text).toContain(ones * 10 + tens);
      }
    }
  });

  it("offer no number of three figures, which would stand out", () => {
    for (const sum of many("tensOnes", 5)) for (const choice of sum.choices) expect(choice, sum.text).toBeLessThanOrEqual(99);
  });
});

describe("ten more and one less", () => {
  it("ask for ten or one more or less than a number, and all four turn up", () => {
    const asked = new Set<string>();
    for (const sum of many("moreLess", 5)) {
      const found = /^(10|1) (more|less) than (\d+)$/.exec(sum.text);
      expect(found, sum.text).not.toBeNull();
      const step = Number(found![1]) * (found![2] === "more" ? 1 : -1);
      const from = Number(found![3]);
      expect(from).toBeGreaterThanOrEqual(11);
      expect(from).toBeLessThanOrEqual(89);
      expect(sum.answer).toBe(from + step);
      asked.add(`${found![1]} ${found![2]}`);
      // The number itself and the other three ways are the ones to tell it from.
      expect([...sum.choices].sort((a, b) => a - b), sum.text).toEqual([from - 10, from - 1, from, from + 1, from + 10]);
    }
    expect(asked.size).toBe(4);
  });

  it("offer some of those same five when there is room for fewer", () => {
    const wrong = new Set<number>();
    for (const sum of many("moreLess", 3)) {
      const from = numbers(sum.text)[1];
      for (const choice of sum.choices) {
        expect([from - 10, from - 1, from, from + 1, from + 10], sum.text).toContain(choice);
        if (choice !== sum.answer) wrong.add(choice - from);
      }
    }
    expect([...wrong].sort((a, b) => a - b)).toEqual([-10, -1, 0, 1, 10]);
  });
});

describe("doubles and halves", () => {
  it("ask for double a number or half of an even one", () => {
    let doubles = 0;
    let halves = 0;
    for (const sum of many("doubleHalf", 5)) {
      const double = /^double (\d+)$/.exec(sum.text);
      const half = /^half of (\d+)$/.exec(sum.text);
      expect(double ?? half, sum.text).not.toBeNull();
      if (double) {
        doubles++;
        expect(Number(double[1])).toBeGreaterThanOrEqual(3);
        expect(Number(double[1])).toBeLessThanOrEqual(25);
        expect(sum.answer).toBe(Number(double[1]) * 2);
      } else {
        halves++;
        expect(Number(half![1]) % 2).toBe(0);
        expect(Number(half![1])).toBeLessThanOrEqual(50);
        expect(sum.answer).toBe(Number(half![1]) / 2);
      }
    }
    expect(doubles).toBeGreaterThan(90);
    expect(halves).toBeGreaterThan(90);
  });
});

describe("a number bond", () => {
  it("asks how many more make the whole", () => {
    const sum = bondSum(10, 6, createRng(3), 3);
    expect(sum.text).toBe("6 + ? = 10");
    expect(sum.say).toBe("6 and how many more make 10?");
    expect(sum.answer).toBe(4);
    expect(sum.choices).toHaveLength(3);
    expect(sum.choices).toContain(4);
  });

  it("offers what there is when there are not as many numbers as asked for", () => {
    const sum = bondSum(2, 1, createRng(1), 5);
    expect([...sum.choices].sort((a, b) => a - b)).toEqual([0, 1, 2]);
  });

  it("offers near misses that are never more than the whole, nor less than nothing", () => {
    for (const whole of [10, 20]) {
      for (let part = 0; part <= whole; part++) {
        for (let seed = 0; seed < 20; seed++) {
          const sum = bondSum(whole, part, createRng(seed), 3);
          expect(sum.answer).toBe(whole - part);
          expect(new Set(sum.choices).size).toBe(3);
          for (const choice of sum.choices) {
            expect(choice).toBeGreaterThanOrEqual(0);
            expect(choice).toBeLessThanOrEqual(whole);
            expect(Math.abs(choice - sum.answer)).toBeLessThanOrEqual(3);
          }
        }
      }
    }
  });
});

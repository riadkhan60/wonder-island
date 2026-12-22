/**
 * Sums for the driving games of Turbo Canyon: something to work out, and a
 * few answers to choose between, one of them right.
 *
 * The wrong answers are near misses, the ones a small slip would give: one
 * or two out, a ten out, the two figures the other way round, or the answer
 * to the wrong kind of sum (taking away when it said add). So a child has to
 * work the sum out rather than pick the only number that looks likely, and
 * neither the place of the right answer among the others nor its size gives
 * anything away.
 */
import { randInt, shuffle, type Rng } from "@/game/core/rng";

export interface Sum {
  /** As it is written on the screen: "7 + 5", "double 16". */
  text: string;
  /** As it is said out loud. */
  say: string;
  answer: number;
  /** The answers offered, the right one among them, in the order they are shown. */
  choices: readonly number[];
}

export const SUM_KINDS = ["add", "takeAway", "times", "tensOnes", "moreLess", "doubleHalf"] as const;
export type SumKind = (typeof SUM_KINDS)[number];

/** The times tables asked. */
const TABLES = [2, 5, 10] as const;

/** A sum before its answers are chosen. */
interface Draft {
  text: string;
  say: string;
  answer: number;
  /** The slips to offer whenever there is room for them. */
  always: readonly number[];
  /** The slips to pick among. */
  slips: readonly number[];
  /** No answer offered is more than this. */
  most: number;
}

/**
 * Two numbers, neither less than `least`, that come to twenty at the most:
 * any such two as readily as any other. Two that come to more are each taken
 * from twenty instead, which makes them two that come to less.
 */
function twoWithinTwenty(rng: Rng, least: number): [number, number] {
  const a = randInt(rng, least, 20 - least);
  const b = randInt(rng, least, 20 - least);
  return a + b > 20 ? [20 - a, 20 - b] : [a, b];
}

/** One and two out either way. */
const nearby = (answer: number) => [answer + 1, answer - 1, answer + 2, answer - 2];

const DRAFTS: Record<SumKind, (rng: Rng) => Draft> = {
  add(rng) {
    const [a, b] = twoWithinTwenty(rng, 2);
    const answer = a + b;
    // The last slip is taking away instead: left out for two numbers the same, which would leave nothing.
    return { text: `${a} + ${b}`, say: `${a} plus ${b}`, answer, always: [], slips: [...nearby(answer), ...(a === b ? [] : [Math.abs(a - b)])], most: 30 };
  },
  takeAway(rng) {
    // A sum of two numbers, asked the other way about, so that something is always left.
    const [b, answer] = twoWithinTwenty(rng, 1);
    const a = b + answer;
    // The last slip is adding instead.
    return { text: `${a} − ${b}`, say: `${a} take away ${b}`, answer, always: [], slips: [...nearby(answer), a + b], most: 30 };
  },
  times(rng) {
    const table = TABLES[randInt(rng, 0, TABLES.length - 1)];
    const n = randInt(rng, 1, 10);
    const answer = n * table;
    // One lot too many or too few, a count that went one or two astray, and adding instead of multiplying.
    return { text: `${n} × ${table}`, say: `${n} times ${table}`, answer, always: [], slips: [answer + table, answer - table, ...nearby(answer), n + table], most: 110 };
  },
  tensOnes(rng) {
    const tens = randInt(rng, 2, 9);
    const ones = randInt(rng, 2, 9);
    const answer = tens * 10 + ones;
    const text = `${tens} tens and ${ones} ones`;
    // Always the two figures the other way round; then a one or a ten out, and the two figures added.
    return { text, say: text, answer, always: [ones * 10 + tens], slips: [answer + 1, answer - 1, answer + 10, answer - 10, tens + ones], most: 99 };
  },
  moreLess(rng) {
    const from = randInt(rng, 11, 89);
    const step = [10, -10, 1, -1][randInt(rng, 0, 3)];
    const text = `${Math.abs(step)} ${step > 0 ? "more" : "less"} than ${from}`;
    // The number itself, and the other three ways of going ten or one from it: those and no others.
    return { text, say: text, answer: from + step, always: shuffle(rng, [from, from + 10, from - 10, from + 1, from - 1]), slips: [], most: 99 };
  },
  doubleHalf(rng) {
    if (rng() < 0.5) {
      const n = randInt(rng, 3, 25);
      const answer = n * 2;
      const text = `double ${n}`;
      // A ten out as well; and the last two slips are two more instead of twice, and half instead of double.
      return { text, say: text, answer, always: [], slips: [...nearby(answer), answer + 10, answer - 10, n + 2, n / 2], most: 110 };
    }
    const answer = randInt(rng, 3, 25);
    const whole = answer * 2;
    const text = `half of ${whole}`;
    // The last two slips are two less instead of half, and double instead of half.
    return { text, say: text, answer, always: [], slips: [...nearby(answer), answer + 5, answer - 5, whole - 2, whole * 2], most: 110 };
  },
};

/** How often other dice are tried for a sum that was asked a moment ago. */
const TRIES = 12;

/**
 * Chooses the answers to offer. How many of the wrong ones are smaller than
 * the right one is decided first, by the dice, so that the right answer is as
 * often the smallest or the biggest as one in the middle; then that many
 * slips are taken from below it and the rest from above. The slips always
 * worth offering are in whenever there is room. None is below nothing or
 * above `most`, and numbers a little further off make up the count where the
 * slips are too few. Only if there are not `count` numbers to offer at all
 * are there fewer.
 */
function offered(rng: Rng, answer: number, always: readonly number[], slips: readonly number[], count: number, most: number): number[] {
  const wrong = count - 1;
  const fits = (value: number) => Number.isInteger(value) && value >= 0 && value <= most && value !== answer;
  const sure = [...new Set(always.filter(fits))].slice(0, wrong);
  /** The wrong answers on one side of the right one, best first, and how many of them must be in. */
  const side = (below: boolean) => {
    const list = sure.filter((value) => value < answer === below);
    const must = list.length;
    const take = (value: number) => {
      if (fits(value) && value < answer === below && !list.includes(value)) list.push(value);
    };
    for (const value of shuffle(rng, slips)) take(value);
    for (let off = 1; off <= count; off++) take(below ? answer - off : answer + off);
    return { list, must };
  };
  const below = side(true);
  const above = side(false);
  const fewest = Math.max(below.must, wrong - above.list.length);
  const greatest = Math.min(below.list.length, wrong - above.must);
  const under = greatest > fewest ? randInt(rng, fewest, greatest) : greatest;
  return shuffle(rng, [answer, ...below.list.slice(0, under), ...above.list.slice(0, wrong - under)]);
}

/**
 * A sum of a kind with `choices` answers to choose between. `not` lists the
 * sums asked a moment ago, as they were written: it will be none of those.
 */
export function makeSum(kind: SumKind, rng: Rng, choices: number, not: readonly string[] = []): Sum {
  let draft = DRAFTS[kind](rng);
  for (let again = 0; again < TRIES && not.includes(draft.text); again++) draft = DRAFTS[kind](rng);
  return { text: draft.text, say: draft.say, answer: draft.answer, choices: offered(rng, draft.answer, draft.always, draft.slips, choices, draft.most) };
}

/**
 * A number bond: `part` of a `whole` is here, how many more make it up? The
 * answers offered are never more than the whole.
 */
export function bondSum(whole: number, part: number, rng: Rng, choices: number): Sum {
  const answer = whole - part;
  return { text: `${part} + ? = ${whole}`, say: `${part} and how many more make ${whole}?`, answer, choices: offered(rng, answer, [], [answer + 1, answer - 1, answer + 2, answer - 2], choices, whole) };
}

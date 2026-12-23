/**
 * The Sorting Machine, at Pascal's Sorting House in Cogwheel City. Odds and
 * ends from the workshops come along the belt and wait at the gate: round,
 * square and pointed ones, plain, striped and spotted, big and small, some
 * with a bow. Their colours are of no account.
 *
 * In the first round the child sends each into the box with the rule on it or
 * into the other one, by one thing about it. In the second the rule is two
 * things at once, and there are near misses. In the third the machine sorts,
 * by a rule of its own: the child pulls the lever, watches where things go,
 * and then says which of three cards the rule is on.
 *
 * Nothing on the belt hurries: a thing waits at the gate for as long as the
 * child likes. One that is sent to a box where it does not belong rolls back,
 * and is told of as it is. A card that is not the rule is answered with a
 * thing that shows it, for all to see.
 */
import { createRng, pick, randInt, shuffle, type Rng } from "@/game/core/rng";
import { BENCH, BENCH_SPREAD, newBench, stirred, tickBench, tried, wellDone, type Bench, type BenchEvent, type BenchState } from "./workbench";

export const SORTING = {
  turns: 3,
  /** The things on the belt, in each turn of each round, and the most there ever are in one box. */
  things: [
    [6, 6, 6],
    [7, 7, 7],
    [6, 6, 7],
  ],
  tray: 4,
  colours: 5,
  /** The things that must have gone through the machine before a card can be told. */
  watch: 3,
  /** Seconds: a thing on its way into its box, by the child's hand and by the machine's. */
  send: 0.6,
  machine: 0.9,
  /** A thing that does not belong there goes so far on its way, as a part of it, for so long, and rolls back in this time. */
  reach: 0.55,
  bounce: 0.45,
  back: 0.7,
  /** The machine looks at a card. */
  look: 0.8,
} as const;

export type SortShape = "round" | "square" | "pointed";
export type SortCoat = "plain" | "striped" | "spotted";
export type SortSize = "big" | "small";

export interface SortThing {
  shape: SortShape;
  coat: SortCoat;
  size: SortSize;
  bow: boolean;
  /** One of `SORTING.colours`: nothing ever goes by it. */
  colour: number;
}

/** What a rule can go by. */
export type SortFeature = "round" | "square" | "pointed" | "striped" | "spotted" | "big" | "small" | "bow";
/** The features by what they are about: a thing has at most one out of each line. */
const KINDS: readonly (readonly SortFeature[])[] = [["round", "square", "pointed"], ["striped", "spotted"], ["big", "small"], ["bow"]];
export const SORT_FEATURES: readonly SortFeature[] = KINDS.flatMap((kind) => kind);

/** A thing goes by a rule if it has every feature of it, and none that the rule says it should not have. */
export type SortRule = readonly { is: SortFeature; not: boolean }[];

export interface SortBoard {
  /** The things, in the order they come to the gate. */
  things: readonly SortThing[];
  rule: SortRule;
  /** In the third round the three cards, and which of them has the machine's rule on it. */
  cards: readonly SortRule[];
  right: number;
}

/** The very next thing to do. */
export type SortHint = { kind: "box"; yes: boolean } | { kind: "lever" } | { kind: "card"; card: number };

export interface SortState extends BenchState {
  turn: number;
  board: SortBoard;
  /** How many things are in the boxes: the next one is at the gate. */
  at: number;
  /** Where the thing at the gate is on its way to, and whether it belongs there. */
  sent: { yes: boolean; well: boolean } | null;
  /** When what is going on now is over, in seconds played. */
  until: number;
  /** The card that is picked out, the one the machine is looking at, and those that were not it. */
  pick: number;
  card: number | null;
  out: readonly boolean[];
}

export type SortPress = "left" | "right" | "up" | "down" | "go";

export type SortEvent =
  /** The rule is told of in the first two rounds only. */
  | { type: "ask"; round: 1 | 2 | 3; turn: number; first: boolean; rule: SortRule | null; cards: readonly SortRule[]; things: number }
  /** A child who has been quiet: `plain` the first time, which tells what the game is about. */
  | { type: "remind"; plain: boolean; hint: SortHint }
  /** A thing sets off for the box with the rule on it, or for the other; and is in its box, with so many left on the belt. */
  | { type: "send"; thing: SortThing; yes: boolean }
  | { type: "in"; thing: SortThing; yes: boolean; left: number }
  | { type: "pick"; card: number }
  | { type: "choose"; card: number }
  /** Left or right? First watch a few things. All of them are through. That card was not it. */
  | { type: "nudge"; why: "which" | "watch" | "all" | "out" }
  /** An arrow pressed at the last card, where it goes no further. */
  | { type: "end" }
  | { type: "right"; right: number; need: number }
  /** It belongs in the box with the rule on it, or not; and then `misses` is what it lacks for that. */
  | { type: "other"; why: "box"; thing: SortThing; yes: boolean; misses: SortRule }
  /** The rule is not the one on this card: here is a thing that went the other way than the card would have it. */
  | { type: "other"; why: "card"; card: number; thing: SortThing; yes: boolean }
  | BenchEvent;

type Played = { state: SortState; events: SortEvent[] };

// ---------------------------------------------------------------------------
// Things and rules
// ---------------------------------------------------------------------------

const has = (thing: SortThing, feature: SortFeature): boolean => (feature === "bow" ? thing.bow : thing.shape === feature || thing.coat === feature || thing.size === feature);

/** Whether a thing goes by a rule. */
export const fits = (rule: SortRule, thing: SortThing): boolean => rule.every(({ is, not }) => has(thing, is) !== not);

/** How many of these things two rules would put in different boxes. */
const apart = (things: readonly SortThing[], a: SortRule, b: SortRule): number => things.filter((thing) => fits(a, thing) !== fits(b, thing)).length;

/** Every thing there can be, but for its colour. */
const EVERY: readonly Omit<SortThing, "colour">[] = (["round", "square", "pointed"] as const).flatMap((shape) =>
  (["plain", "striped", "spotted"] as const).flatMap((coat) => (["big", "small"] as const).flatMap((size) => [true, false].map((bow) => ({ shape, coat, size, bow })))),
);

const is = (feature: SortFeature, not = false) => ({ is: feature, not });

/**
 * The rule of a turn, and the cards of the third round. What the turns of a
 * round go by is drawn for all of them at once, so that each is about
 * something else.
 */
function drawnRule(rng: Rng, round: number, seed: number, turn: number): Pick<SortBoard, "rule" | "cards" | "right"> {
  const whole = createRng(seed + round * 509);
  if (round === 1) return { rule: [is(pick(rng, shuffle(whole, KINDS)[turn]))], cards: [], right: 0 };
  if (round === 2) {
    const pairs = KINDS.flatMap((a, i) => KINDS.slice(i + 1).map((b) => [a, b]));
    let [a, b] = shuffle(rng, shuffle(whole, pairs)[turn]);
    // "Not big" is only another word for small, so what is not to be is never the size.
    if (turn === 2 && b.includes("big")) [a, b] = [b, a];
    return { rule: [is(pick(rng, a)), is(pick(rng, b), turn === 2)], cards: [], right: 0 };
  }
  const [a, b, c] = shuffle(rng, KINDS).map((kind) => is(pick(rng, kind)));
  const cards = shuffle<SortRule>(rng, turn === 2 ? [[a], [b], [a, b]] : [[a], [b], [c]]);
  // Any of the three as often as any other, the one with two pictures too: no card is to be guessed by its looks.
  const right = randInt(rng, 0, 2);
  return { rule: cards[right], cards, right };
}

/** Whether these things make a turn: near misses enough, and nothing that gives the answer away. */
function good(things: readonly SortThing[], { rule, cards }: Pick<SortBoard, "rule" | "cards">): boolean {
  const boxes = things.map((thing) => fits(rule, thing));
  if (boxes.some((yes, i) => i >= 3 && yes === boxes[i - 1] && yes === boxes[i - 2] && yes === boxes[i - 3])) return false;
  // Every card but the right one is wrong about two things at least, and the first few things do not tell yet.
  const wrong = cards.filter((card) => card !== rule);
  if (wrong.some((card) => apart(things, card, rule) < 2)) return false;
  if (wrong.length > 0 && !wrong.some((card) => apart(things.slice(0, SORTING.watch), card, rule) === 0)) return false;
  if (rule.length > 1) return rule.every((part) => apart(things, [part], rule) >= 2);
  // Nothing else about them would do as well as what the rule goes by.
  const kind = KINDS.find((features) => features.includes(rule[0].is))!;
  return SORT_FEATURES.every((other) => {
    // Of the other shapes there is one of each, and of the coats too; and what is not big is small.
    if (kind.includes(other)) return kind.includes("big") || other === rule[0].is || apart(things, [is(other, true)], rule) >= 1;
    return apart(things, [is(other)], rule) >= 2 && apart(things, [is(other, true)], rule) >= 2;
  });
}

/** The belt of a turn of a round: the same one for the same seed. */
export function dealSorting(round: number, seed: number, turn: number): SortBoard {
  const rng = createRng(seed + turn * BENCH_SPREAD + round * 509);
  const { rule, cards, right } = drawnRule(rng, round, seed, turn);
  const many = SORTING.things[round - 1][turn];
  for (;;) {
    const all = shuffle(rng, EVERY).map((thing) => ({ ...thing, colour: randInt(rng, 0, SORTING.colours - 1) }));
    const yes = all.filter((thing) => fits(rule, thing));
    // Beside a rule of two things all the others go by one half of it: they are what the turn is about. Drawing from them at once is quick.
    const no = all.filter((thing) => !fits(rule, thing) && (rule.length < 2 || rule.some((part) => fits([part], thing))));
    const first = rule.length > 1 ? 3 : randInt(rng, many - 4, 4);
    const things = shuffle(rng, [...yes.slice(0, first), ...no.slice(0, many - first)]);
    if (good(things, { rule, cards })) return { things, rule, cards, right };
  }
}

function dealt(round: number, seed: number, turn: number) {
  return { turn, board: dealSorting(round, seed, turn), at: 0, sent: null, until: 0, pick: 0, card: null, out: [false, false, false] };
}

// ---------------------------------------------------------------------------
// A round
// ---------------------------------------------------------------------------

/** A round of the Sorting Machine, ready to play. */
export function startSorting(round: number, seed: number, now: number): SortState {
  const bench = newBench(round, seed, now, SORTING.turns);
  return { ...bench, ...dealt(bench.round, seed, 0) };
}

/** The very next thing to do. In the third round a card is named only once the things that went through leave no other. */
export function sortHint({ round, board, at }: SortState): SortHint {
  const { things, rule, cards } = board;
  if (round < 3) return { kind: "box", yes: fits(rule, things[at]) };
  const seen = things.slice(0, at);
  const can = cards.filter((card) => apart(seen, card, rule) === 0);
  return can.length === 1 ? { kind: "card", card: cards.indexOf(can[0]) } : { kind: "lever" };
}

/** The thing at the gate sent on its way. */
function setOff(state: SortState, yes: boolean): Played {
  const thing = state.board.things[state.at];
  const well = yes === fits(state.board.rule, thing);
  const lasts = !well ? SORTING.bounce : state.round === 3 ? SORTING.machine : SORTING.send;
  return { state: { ...stirred(state), phase: "run", sent: { yes, well }, until: state.played + lasts }, events: [{ type: "send", thing, yes }] };
}

const BENCH_OF: Bench<SortState, SortEvent> = {
  ask: ({ round, turn, board }, first) => ({ type: "ask", round, turn, first, rule: round === 3 ? null : board.rule, cards: board.cards, things: board.things.length }),
  remind: (s) => ({ type: "remind", plain: !s.lit, hint: sortHint(s) }),
  next: (s) => ({ ...s, ...dealt(s.round, s.seed, s.turn + 1) }),
  again: (s) => s,
  run: (s) => {
    const { board, at, sent, card } = s;
    const { things, rule, cards } = board;
    if (s.played < s.until) return { state: s, events: [] };
    const well = (state: SortState, events: SortEvent[]) => ({ state: wellDone(state), events: [...events, { type: "right" as const, right: s.right + 1, need: s.need }] });
    if (sent) {
      const thing = things[at];
      if (!sent.well) {
        const yes = !sent.yes;
        return { state: { ...tried(s), until: s.played + SORTING.back }, events: [{ type: "other", why: "box", thing, yes, misses: rule.filter((part) => !fits([part], thing)) }] };
      }
      const now = { ...s, at: at + 1, sent: null };
      const events: SortEvent[] = [{ type: "in", thing, yes: sent.yes, left: things.length - at - 1 }];
      if (card !== null) return { state: now, events };
      if (s.round < 3 && now.at === things.length) return well(now, events);
      // The next thing is a new question. Cards that were not it still count.
      const tries = s.round === 3 ? s.tries : 0;
      return { state: { ...stirred(now), phase: "play", tries, lit: tries >= BENCH.litAfter }, events };
    }
    // The machine has looked at the card.
    if (card === board.right) return well(s, []);
    const shows = things.slice(0, at).filter((thing) => fits(cards[card!], thing) !== fits(rule, thing));
    // Nothing that went through so far shows that it is not this one: then one thing more.
    if (shows.length === 0) return setOff(s, fits(rule, things[at]));
    const thing = shows[shows.length - 1];
    return {
      state: { ...tried(s), card: null, out: s.out.map((was, i) => was || i === card) },
      events: [{ type: "other", why: "card", card: card!, thing, yes: fits(rule, thing) }],
    };
  },
};

/** Moves the game on to `now`. */
export function tickSorting(state: SortState, now: number, talking = false): Played {
  return tickBench(state, now, BENCH_OF, talking);
}

const nudged = (state: SortState, why: "which" | "watch" | "all" | "out"): Played => ({ state: stirred(state), events: [{ type: "nudge", why }] });

/** The thing at the gate sent into the box with the rule on it, or into the other. In the third round that is up to the machine. */
export function sendTo(state: SortState, yes: boolean): Played {
  return state.phase === "play" && state.round < 3 ? setOff(state, yes) : { state, events: [] };
}

/** The child says that the machine's rule is the one on this card. */
export function chooseCard(state: SortState, card: number): Played {
  if (state.phase !== "play" || !(card in state.board.cards)) return { state, events: [] };
  const s = { ...stirred(state), pick: card };
  if (state.out[card]) return nudged(s, "out");
  if (state.at < SORTING.watch) return nudged(s, "watch");
  return { state: { ...s, phase: "run", card, until: s.played + SORTING.look }, events: [{ type: "choose", card }] };
}

/**
 * A button pressed. Left and right send the thing at the gate. In the third
 * round they pick out a card, up and down say that this is the one, and go
 * pulls the lever, which lets one thing more through the machine. While a
 * thing is on its way, no button does anything.
 */
export function pressSorting(state: SortState, press: SortPress): Played {
  if (state.phase !== "play") return { state, events: [] };
  const sideways = press === "left" || press === "right";
  if (state.round < 3) return sideways ? sendTo(state, press === "left") : nudged(state, "which");
  if (sideways) {
    const card = Math.max(0, Math.min(state.board.cards.length - 1, state.pick + (press === "right" ? 1 : -1)));
    return { state: { ...stirred(state), pick: card }, events: [card === state.pick ? { type: "end" } : { type: "pick", card }] };
  }
  if (press !== "go") return chooseCard(state, state.pick);
  const { things, rule } = state.board;
  return state.at < things.length ? setOff(state, fits(rule, things[state.at])) : nudged(state, "all");
}

// ---------------------------------------------------------------------------
// What is to be seen
// ---------------------------------------------------------------------------

/**
 * Where a thing is: on the belt, so many places from the gate; on its way to
 * a box, from 0 at the gate to 1; or in a box, at this place in it. `yes` is
 * the box with the rule on it.
 */
export interface SortSeen {
  on: "belt" | "way" | "tray";
  at: number;
  yes: boolean;
}

const smooth = (part: number): number => {
  const p = Math.max(0, Math.min(1, part));
  return p * p * (3 - 2 * p);
};

/** Where every thing of the turn is at this moment. */
export function thingsNow({ board, round, phase, at, sent, until, played }: SortState): SortSeen[] {
  const left = until - played;
  let gone = 0;
  if (sent) {
    if (sent.well) gone = smooth(1 - left / (round === 3 ? SORTING.machine : SORTING.send));
    else gone = SORTING.reach * (phase === "run" ? smooth(1 - left / SORTING.bounce) : smooth(left / SORTING.back));
  }
  const boxes = board.things.map((thing) => fits(board.rule, thing));
  return boxes.map((yes, i) => {
    if (i < at) return { on: "tray", at: boxes.slice(0, i).filter((other) => other === yes).length, yes };
    if (i === at && sent && gone > 0) return { on: "way", at: gone, yes: sent.yes };
    return { on: "belt", at: i - at - (sent?.well ? gone : 0), yes: false };
  });
}

/**
 * Harbour Shop of Puffin Harbour, at Lottie's counter.
 *
 * Something from the shop has a price on it, and Milo pays for it with the
 * island's play coins, which come as 1, 2, 5, 10 and 20. In the first round
 * any coins that make the price will do; in the second they should be as few
 * as can be; and in the third Milo keeps the shop, and gives the change from
 * the coin he is handed. Three customers or three buys make a round.
 *
 * Nobody ever runs out of coins and nothing is too dear. When the coins on
 * the counter come to something else, Lottie says what they come to and
 * whether to put some more or take some back.
 */
import { createRng, pick, randInt } from "@/game/core/rng";
import { TURN_SPREAD, movedPick, newQuay, stirred, tickQuay, tried, turnDone, type QuayEvent, type QuayPress, type QuayState } from "./quayGame";

/** The island's play coins. */
export const COINS = [1, 2, 5, 10, 20] as const;
export type Coin = (typeof COINS)[number];

/** What there is to buy. */
export const WARES = ["bread", "apple", "hat", "bucket", "lantern", "rope"] as const;
export type Ware = (typeof WARES)[number];

export const SHOPPING = {
  turns: 3,
  /** The most coins there is room for on the counter. */
  most: 12,
} as const;

/** What the child is asked: to pay the price, to pay it with the fewest coins, or to give the change. */
export type ShopTask = "pay" | "fewest" | "change";

export interface ShopState extends QuayState {
  task: ShopTask;
  ware: Ware;
  price: number;
  /** In the last round, the coin the customer has handed over. */
  paid: Coin | null;
  /** What the coins on the counter should come to: the price, or the change. */
  due: number;
  /** The coins there are to use. */
  purse: readonly Coin[];
  /** The coins on the counter, in the order they were put there. */
  counter: readonly Coin[];
  /** The prices and wares so far this round. */
  dealt: readonly { ware: Ware; due: number }[];
}

export type ShopEvent =
  | { type: "ask"; task: ShopTask; ware: Ware; price: number; paid: Coin | null; due: number; first: boolean }
  | { type: "coin"; coin: Coin; total: number }
  | { type: "back"; coin: Coin; total: number }
  /** The counter is full, there is nothing on it to take back, or there is nothing on it to pay with. */
  | { type: "nudge"; why: "full" | "empty" }
  /** The coins come to something else: `given`, when `due` was wanted. */
  | { type: "off"; given: number; due: number; task: ShopTask }
  /** They come to the right amount, but fewer coins can make it. */
  | { type: "many"; given: number; coins: number; best: number }
  | { type: "right"; task: ShopTask; due: number; coins: number; right: number; need: number }
  | QuayEvent;

type Played = { state: ShopState; events: ShopEvent[] };

const sum = (coins: readonly number[]) => coins.reduce((a, b) => a + b, 0);

/** The fewest coins that come to an amount, biggest first. With these coins, always taking the biggest that fits is best. */
export function fewestCoins(amount: number): Coin[] {
  const out: Coin[] = [];
  let left = amount;
  for (const coin of [...COINS].reverse()) {
    while (left >= coin) {
      out.push(coin);
      left -= coin;
    }
  }
  return out;
}

const PURSES: Record<ShopTask, readonly Coin[]> = { pay: [1, 2, 5], fewest: COINS, change: [1, 2, 5, 10] };
const TASKS: readonly ShopTask[] = ["pay", "fewest", "change"];

function deal(state: ShopState): ShopState {
  const rng = createRng(state.seed + state.right * TURN_SPREAD);
  const task = TASKS[state.round - 1];
  const before = state.dealt.map((d) => d.due);
  let price = 0;
  let paid: Coin | null = null;
  let due = 0;
  // Never the same amount twice in a round, and in the first two rounds never one single coin.
  do {
    if (task === "pay") price = randInt(rng, 3, 10);
    else if (task === "fewest") price = randInt(rng, 11, 30);
    else {
      paid = state.right === 0 ? 10 : pick(rng, [10, 20] as const);
      price = paid === 10 ? randInt(rng, 2, 8) : randInt(rng, 11, 17);
    }
    due = paid === null ? price : paid - price;
  } while (before.includes(due) || (task !== "change" && fewestCoins(due).length < 2));
  const ware = pick(rng, WARES.filter((w) => !state.dealt.some((d) => d.ware === w)));
  return { ...state, task, ware, price, paid, due, purse: PURSES[task], counter: [], dealt: [...state.dealt, { ware, due }] };
}

export function startShop(round: number, seed: number, now: number): ShopState {
  const quay = newQuay(round, seed, now, SHOPPING.turns);
  return deal({ ...quay, task: "pay", ware: "bread", price: 0, paid: null, due: 0, purse: [], counter: [], dealt: [] });
}

export function tickShop(state: ShopState, now: number): Played {
  return tickQuay<ShopState, ShopEvent>(state, now, (s, first) => ({ type: "ask", task: s.task, ware: s.ware, price: s.price, paid: s.paid, due: s.due, first }), deal);
}

/** What the coins on the counter come to. */
export const onCounter = (state: Pick<ShopState, "counter">): number => sum(state.counter);

/** A coin put on the counter. */
export function putCoin(state: ShopState, value: number): Played {
  const coin = state.purse.find((c) => c === value);
  if (state.phase !== "play" || coin === undefined) return { state, events: [] };
  if (state.counter.length >= SHOPPING.most) return { state: stirred(state), events: [{ type: "nudge", why: "full" }] };
  const counter = [...state.counter, coin];
  return { state: { ...stirred(state), counter }, events: [{ type: "coin", coin, total: sum(counter) }] };
}

/** The last coin taken back. */
export function takeCoin(state: ShopState): Played {
  if (state.phase !== "play") return { state, events: [] };
  const coin = state.counter[state.counter.length - 1];
  if (coin === undefined) return { state: stirred(state), events: [{ type: "nudge", why: "empty" }] };
  const counter = state.counter.slice(0, -1);
  return { state: { ...stirred(state), counter }, events: [{ type: "back", coin, total: sum(counter) }] };
}

/** The coins handed over. */
export function handOver(state: ShopState): Played {
  if (state.phase !== "play") return { state, events: [] };
  const given = onCounter(state);
  if (given === 0) return { state: stirred(state), events: [{ type: "nudge", why: "empty" }] };
  const best = fewestCoins(state.due).length;
  if (given !== state.due || (state.task === "fewest" && state.counter.length > best)) {
    const { state: on, events } = tried(state);
    const what: ShopEvent = given !== state.due ? { type: "off", given, due: state.due, task: state.task } : { type: "many", given, coins: state.counter.length, best };
    return { state: on, events: [what, ...events] };
  }
  const done = turnDone(state);
  return { state: done, events: [{ type: "right", task: state.task, due: state.due, coins: state.counter.length, right: done.right, need: done.need }] };
}

/** What to press next, once help is lit: a coin to put, or null for taking one back; and "pay" when the coins are right. */
export function shopHelp(state: ShopState): Coin | "back" | "pay" | null {
  if (!state.lit || state.phase !== "play") return null;
  const left = state.due - onCounter(state);
  if (left === 0 && (state.task !== "fewest" || state.counter.length === fewestCoins(state.due).length)) return "pay";
  if (left <= 0) return "back";
  // A coin on the counter that the fewest would not use comes off first.
  if (state.task === "fewest") {
    const want = fewestCoins(state.due);
    for (const coin of COINS) if (state.counter.filter((c) => c === coin).length > want.filter((c) => c === coin).length) return "back";
    for (const coin of [...COINS].reverse()) if (state.counter.filter((c) => c === coin).length < want.filter((c) => c === coin).length) return coin;
  }
  return [...state.purse].reverse().find((coin) => coin <= left) ?? "back";
}

/** The buttons: along the coins, the one picked out put down, the last one taken back, and paying. */
export function pressShop(state: ShopState, press: QuayPress): Played {
  if (state.phase !== "play") return { state, events: [] };
  switch (press) {
    case "left":
    case "right":
      return { state: movedPick(state, press, state.purse.length), events: [] };
    case "up":
      return putCoin(state, state.purse[state.pick]);
    case "down":
      return takeCoin(state);
    case "go":
      return handOver(state);
  }
}

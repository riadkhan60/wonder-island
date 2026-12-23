/**
 * The Big Wheel at Lantern Fair, with Wallace.
 *
 * Four friends sit on the wheel, a quarter of it apart. In the first round
 * Wallace turns it one way only, and Milo says how much: a quarter, a half,
 * three quarters or a whole turn, so that a friend comes to the platform or
 * goes right round. In the second the way counts as well: of three cards one
 * brings the friend down. In the last the turn is given, and Milo says who will
 * be at the platform or at the top before the wheel moves.
 *
 * The wheel always shows what comes of an answer. One that was not right costs
 * nothing: the wheel goes back to where it was, or in the last round something
 * new is asked from there. After two of those, or a quiet while, the right
 * answer lights up.
 */
import { glideAt, glideTime } from "@/game/core/glide";
import { createRng, pick, shuffle, type Rng } from "@/game/core/rng";
import { newFair, tickFair, type FairEvent, type FairState } from "./fairGame";
import { TURN_SPREAD, movedPick, stirred, tried, turnDone, type QuayPress } from "./quayGame";

/** Who may ride: Wallace stands at the lever. */
export const RIDERS = ["vera", "paco", "posy", "kiri", "tulip", "nina"] as const;
export type RiderId = (typeof RIDERS)[number];

/** The four places a friend can be at, in the order the hands of a clock pass them, as seen from the lake. */
export const SPOTS = ["platform", "left", "top", "right"] as const;
export type WheelSpot = (typeof SPOTS)[number];

/** So many quarters, the way a clock goes (1) or the other way (-1). */
export interface Turn {
  quarters: 1 | 2 | 3 | 4;
  way: 1 | -1;
}

export const WHEELING = {
  turns: [3, 4, 4],
  /** How long the wheel takes to get going and to slow down, together, and how many quarters it goes in a second between. */
  ease: 0.8,
  speed: 0.6,
  /** It goes back a little quicker. */
  back: 1.4,
  /** How long it stands still to be looked at where an answer that was not right has taken it. */
  look: 1.3,
} as const;

/** How long the wheel takes for so many quarters. */
export const turnTime = (quarters: number): number => glideTime(quarters, WHEELING.speed, WHEELING.ease);

/** How many of `quarters` it has gone so long after it began: softly off, evenly on, softly to rest. */
const turned = (quarters: number, after: number): number => glideAt(after, quarters, WHEELING.speed, WHEELING.ease);

export type WheelAsk =
  /** Bring this friend to the platform; or, when they are there already, right round and back. */
  | { kind: "bring" | "round"; who: RiderId }
  /** Say who will be there after this turn. */
  | { kind: "tell"; turn: Turn; spot: "platform" | "top" };

export interface WheelState extends FairState {
  /** Who sits where: the cabins follow one another the way a clock goes, the first at the platform when the wheel has not turned. */
  cabins: readonly RiderId[];
  /** The same four, in the order their faces are laid out to choose from. */
  riders: readonly RiderId[];
  /** How far the wheel has turned the way a clock goes, in quarters. */
  quarters: number;
  /** The one way it turns in the first round. */
  way: 1 | -1;
  ask: WheelAsk;
  /** The turns to choose from, in the first two rounds. */
  cards: readonly Turn[];
  /** The wheel on its way: off with an answer, standing to be looked at, or going back. */
  turning: { since: number; turn: Turn; stage: "go" | "look" | "back" } | null;
  /** Whether the friend named in the last round is the one who comes. */
  named: boolean;
  dealt: readonly string[];
}

export type WheelEvent =
  | ({ type: "ask"; round: number; first: boolean } & WheelAsk)
  | { type: "turn"; quarters: 1 | 2 | 3 | 4; way: 1 | -1 }
  /** After an answer that was not right: this friend is here now. */
  | { type: "other"; who: RiderId; spot: WheelSpot }
  /** The wheel goes back to where it was. */
  | { type: "back" }
  | { type: "right"; who: RiderId; right: number; need: number }
  | FairEvent;

type Played = { state: WheelState; events: WheelEvent[] };

const round4 = (n: number): number => ((n % 4) + 4) % 4;

/** Where a friend is while the wheel stands. */
export const spotOf = (state: Pick<WheelState, "cabins" | "quarters">, who: RiderId): WheelSpot => SPOTS[round4(state.cabins.indexOf(who) + state.quarters)];
/** Who is at a place while the wheel stands. */
export const riderAt = (state: Pick<WheelState, "cabins" | "quarters">, spot: WheelSpot): RiderId => state.cabins[round4(SPOTS.indexOf(spot) - state.quarters)];

const onBy = (turn: Turn): number => turn.quarters * turn.way;
/** The shortest way back to where the wheel stood before a turn: after three quarters it is a quarter further on. */
const backBy = (turn: Turn): number => (turn.quarters <= 2 ? -onBy(turn) : turn.quarters === 3 ? turn.way : 0);
/** Two turns that come to the same. */
const alike = (a: Turn, b: Turn): boolean => round4(onBy(a)) === round4(onBy(b));

/** How far the wheel has turned at this moment, the way a clock goes, in quarters. */
export function wheelTurn(state: Pick<WheelState, "quarters" | "turning" | "played">): number {
  const { quarters, turning, played } = state;
  if (!turning) return quarters;
  const { turn, stage, since } = turning;
  if (stage === "go") return quarters + turn.way * turned(turn.quarters, played - since);
  const there = quarters + onBy(turn);
  if (stage === "look") return there;
  const back = backBy(turn);
  return there + Math.sign(back) * turned(Math.abs(back), (played - since) * WHEELING.back);
}

const WAYS = [1, -1] as const;
const SIZES = [1, 2, 3, 4] as const;
const turnKey = (turn: Turn): string => `${turn.quarters} ${turn.way}`;

/** The three cards of the second round: the right one, the same the other way where that makes a difference, and others that take the friend elsewhere. */
function cardsFor(rng: Rng, right: Turn): Turn[] {
  const others = shuffle(rng, WAYS.flatMap((way) => ([1, 2, 3] as const).map((quarters): Turn => ({ quarters, way })))).filter((turn) => !alike(turn, right));
  const mirror = others.findIndex((turn) => turn.quarters === right.quarters);
  if (mirror > 0) others.unshift(...others.splice(mirror, 1));
  return shuffle(rng, [right, others[0], others[1]]);
}

/** Every question there is in a round: a turn, and in the last one the place that is looked at. In the second a whole turn would be right both ways round, and so is not asked for. */
function questions({ round, way }: WheelState): { turn: Turn; spot: "platform" | "top"; key: string }[] {
  const sizes = SIZES.filter((quarters) => round !== 2 || quarters !== 4);
  const turns = (round === 1 ? [way] : WAYS).flatMap((one) => sizes.map((quarters): Turn => ({ quarters, way: one })));
  if (round < 3) return turns.map((turn) => ({ turn, spot: "platform", key: turnKey(turn) }));
  return turns.flatMap((turn) => (["platform", "top"] as const).map((spot) => ({ turn, spot, key: `${turnKey(turn)} ${spot}` })));
}

/** The next question. None comes again before all the others have been asked; from then on it is always the one asked longest ago, for a child may answer as often as they like. */
function deal(state: WheelState): WheelState {
  const rng = createRng(state.seed + state.dealt.length * TURN_SPREAD);
  const base = { ...state, turning: null, named: false };
  const all = questions(state);
  const lately = state.dealt.slice(-(all.length - 1));
  const { turn, spot, key } = pick(rng, all.filter((question) => !lately.includes(question.key)));
  const dealt = [...state.dealt, key];
  if (state.round === 3) return { ...base, dealt, cards: [], ask: { kind: "tell", turn, spot } };
  // The friend whom this turn brings to the platform.
  const who = riderAt({ ...state, quarters: state.quarters + onBy(turn) }, "platform");
  const cards = state.round === 1 ? SIZES.map((quarters): Turn => ({ quarters, way: state.way })) : cardsFor(rng, turn);
  return { ...base, dealt, cards, ask: { kind: turn.quarters === 4 ? "round" : "bring", who } };
}

export function startWheel(round: number, seed: number, now: number): WheelState {
  const fair = newFair(round, seed, now, 0);
  const rng = createRng(seed + 101);
  const cabins = shuffle(rng, RIDERS).slice(0, 4);
  return deal({
    ...fair,
    need: WHEELING.turns[fair.round - 1],
    cabins,
    riders: shuffle(rng, cabins),
    quarters: 0,
    way: pick(rng, WAYS),
    ask: { kind: "bring", who: cabins[0] },
    cards: [],
    turning: null,
    named: false,
    dealt: [],
  });
}

/** Whether the game is waiting for the child. */
export const wheelFree = (state: WheelState): boolean => state.phase === "play" && !state.turning;

/** Which of the cards or faces is the right one, counting from 0. */
export function wheelAnswer(state: WheelState): number {
  const { ask } = state;
  if (ask.kind === "tell") return state.riders.indexOf(riderAt({ ...state, quarters: state.quarters + onBy(ask.turn) }, ask.spot));
  if (ask.kind === "round") return state.cards.findIndex((card) => card.quarters === 4);
  return state.cards.findIndex((card) => spotOf({ ...state, quarters: state.quarters + onBy(card) }, ask.who) === "platform");
}

const asked = (s: WheelState, first: boolean): WheelEvent => ({ type: "ask", round: s.round, first, ...s.ask });

export function tickWheel(state: WheelState, now: number): Played {
  const step = tickFair<WheelState, WheelEvent>(state, now, state.turning !== null, asked, deal);
  const events: WheelEvent[] = step.events;
  let s = step.state;
  if (!s.turning) return { state: s, events };
  const { turn, stage, since } = s.turning;
  const after = s.played - since;
  const there = { ...s, quarters: s.quarters + onBy(turn) };
  const { ask } = s;
  if (stage === "go" && after >= turnTime(turn.quarters)) {
    const who = ask.kind === "tell" ? riderAt(there, ask.spot) : ask.who;
    const spot = spotOf(there, who);
    if (ask.kind === "tell" ? s.named : ask.kind === "round" ? turn.quarters === 4 : spot === "platform") {
      s = turnDone({ ...there, turning: null });
      events.push({ type: "right", who, right: s.right, need: s.need });
      return { state: s, events };
    }
    events.push({ type: "other", who, spot });
    return { state: { ...s, turning: { since: s.played, turn, stage: "look" } }, events };
  }
  if (stage === "look" && after >= WHEELING.look) {
    if (ask.kind === "tell") {
      // Something new from here: what this turn does has been seen.
      const again = tried(deal(there));
      return { state: again.state, events: [...events, asked(again.state, false), ...again.events] };
    }
    if (backBy(turn) !== 0) events.push({ type: "back" });
    return { state: { ...s, turning: { since: s.played, turn, stage: "back" } }, events };
  }
  if (stage === "back" && after * WHEELING.back >= turnTime(Math.abs(backBy(turn)))) {
    const again = tried({ ...s, turning: null });
    return { state: again.state, events: [...events, ...again.events] };
  }
  return { state: s, events };
}

/** A card or a face chosen: the wheel turns, and shows what comes of it. */
export function answerWheel(state: WheelState, choice: number): Played {
  const { ask, cards, riders } = state;
  if (!wheelFree(state) || !(choice in (ask.kind === "tell" ? riders : cards))) return { state, events: [] };
  const turn = ask.kind === "tell" ? ask.turn : cards[choice];
  return {
    state: { ...stirred(state), pick: choice, named: ask.kind === "tell" && choice === wheelAnswer(state), turning: { since: state.played, turn, stage: "go" } },
    events: [{ type: "turn", ...turn }],
  };
}

/** The buttons: along the cards or the faces, and the one picked out. */
export function pressWheel(state: WheelState, press: QuayPress): Played {
  if (!wheelFree(state)) return { state, events: [] };
  if (press === "go") return answerWheel(state, state.pick);
  const count = state.ask.kind === "tell" ? state.riders.length : state.cards.length;
  return { state: movedPick(state, press === "right" || press === "down" ? "right" : "left", count), events: [] };
}

/** A touch on a card or a face. */
export const tapWheel = answerWheel;

/** The right choice, once help is lit. */
export const wheelHelp = (state: WheelState): number | null => (state.lit && wheelFree(state) ? wheelAnswer(state) : null);

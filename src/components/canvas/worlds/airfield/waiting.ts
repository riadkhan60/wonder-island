/**
 * High and Low as it is seen. The rules say which planes wait, which are shown
 * and which have landed; here each flies there from where it was. They wait in
 * a row of clouds, with nothing to be seen but their numbers. Whoever is called
 * comes out and flies as high as its number, so that the card under the plane
 * hangs level with the same number on the mast, and comes down to land when it
 * is its turn. And what a finger that lands on the sky is meant for. Nothing
 * here knows about React.
 */
import { clamp, lerp, smoothstep } from "@/game/core/math";
import { createRng, shuffle } from "@/game/core/rng";
import { highLowHelp, planeUp, type HighLowState } from "@/game/logic/highLow";
import { AIRFIELD_FRIENDS, MAST, supportHeight } from "@/game/world/airfield/layout";
import { WAITING_SKY } from "@/game/world/airfield/sites";
import type { NpcId } from "@/game/world/types";
import type { Place } from "../peaks/rides";

// ---------------------------------------------------------------------------
// The row
// ---------------------------------------------------------------------------

/** A plane's number: half the width and the height of its card, how far the plane flies over it, and how tall and how heavy the digits are; a thousand has one more of them. */
export const CARD = { halfWide: 2.15, halfHigh: 1.3, gap: 0.3, digits: 1.6, weight: 0.17, four: 1.5 } as const;
/** How far over the middle of its card a plane has its wheels. */
const OVER = CARD.halfHigh + CARD.gap;

/** Where the cards hang while the planes wait in the clouds, and how far over them the middle of a cloud is. */
export const CLOUD = { card: MAST.y + planeUp(450), up: OVER + 1 } as const;

const { from, to, z: ROW } = WAITING_SKY;
/** The columns the planes wait in: five from one end of the row to the other; or four, with room beside the mast for the two numbers that one belongs between. */
const FIVE = [0, 1, 2, 3, 4].map((i) => from + (i * (to - from)) / 4);
const FOUR = [0, 1, 2, 3].map((i) => from + 4.2 + i * 5.1);

/** Where the columns of a round are, from the left. */
export const columnsOf = (round: number): readonly number[] => (round === 3 ? FOUR : FIVE);

/** How high the wheels of a plane with that number are, and of one that waits in its cloud. */
const highOf = (n: number): number => MAST.y + planeUp(n) + OVER;
const HIDDEN = CLOUD.card + OVER;

// ---------------------------------------------------------------------------
// Who flies
// ---------------------------------------------------------------------------

/** Everybody but Yasmin, who calls them from the tower. */
const FLYERS: readonly NpcId[] = AIRFIELD_FRIENDS.filter((id) => id !== "yasmin");

/** Which question of the last round the planes in the air belong to: the last one that was answered, till the next is asked. In the other rounds the same planes go on. */
export const turnOf = ({ questions, right, phase }: Pick<HighLowState, "questions" | "right" | "phase">): number => (questions.length === 0 ? 0 : clamp(phase === "play" ? right : right - 1, 0, questions.length - 1));

/** Who flies the planes, from the left. With every four new ones it is somebody else in every place. */
export function crewOf(state: Pick<HighLowState, "questions" | "right" | "phase" | "seed" | "round" | "planes">): NpcId[] {
  const all = shuffle(createRng(state.seed * 53 + state.round), FLYERS);
  const first = turnOf(state) * state.planes.length;
  return state.planes.map((_, i) => all[(first + i) % all.length]);
}

// ---------------------------------------------------------------------------
// The planes on their way
// ---------------------------------------------------------------------------

/** How long a plane is on its way: at least so long, and longer the further it is. It shows how high it flies for a moment before it lands. */
const FLIGHT = { least: 0.55, metre: 0.032, holds: 0.2, down: 0.9, downMetre: 0.045 } as const;
/** How long a card takes to unroll, and a cloud to gather or to blow away; and how long after the one before it the next of several sets off. */
const SOFT = { card: 0.25, cloud: 0.45, after: 0.12 } as const;
/** How far a plane swings to the sides as it comes down, how it leans into that, and how far it dips its nose or lifts it. */
const SWING = { wide: 0.5, leans: 0.11, dips: 0.36, climbs: 0.26 } as const;
/** How far, and how quickly, all that hangs in the air bobs up and down. */
const BOB = { up: 0.09, pace: 1.5, rocks: 0.03 } as const;

type Kind = "hide" | "show" | "land";

/** A plane as it is drawn. */
export interface ShownPlane {
  pilot: NpcId;
  n: number;
  /** Whether it is to be seen; otherwise it waits in its cloud. */
  out: boolean;
  /** Whether it stands on the ground again, and its propeller stops. */
  down: boolean;
  /** How far its card is unrolled, and how much of a cloud there is round its waiting place: from 0 for nothing to 1 for all of it. */
  card: number;
  cloud: number;
}

/** What only the flying needs to know of one: its column, where it set off from, what for and how long ago, and who comes out of the clouds with which number once nobody can see it. */
interface Flight {
  x: number;
  y: number;
  start: number;
  kind: Kind;
  time: number;
  next: { pilot: NpcId; n: number } | null;
}

const kindOf = ({ shown, landed }: HighLowState["planes"][number]): Kind => (landed ? "land" : shown ? "show" : "hide");
const wayTo = (a: number, b: number): number => FLIGHT.least + Math.abs(a - b) * FLIGHT.metre;
/** Goes on evenly from `value` to 0 or 1, all of it in `long` seconds. */
const evenly = (value: number, on: boolean, long: number, dt: number): number => clamp(value + (on ? dt : -dt) / long, 0, 1);

/** The planes of High and Low as they are seen, moved on frame by frame after the rules. */
export class SkyShown {
  readonly planes: ShownPlane[] = [];
  private flights: Flight[] = [];
  private round = "";
  private turn = 0;
  private clock = 0;
  private calm = false;

  /** Moves everything on by a frame to where the rules have it. The planes start on the ground, when a round begins. */
  show(state: HighLowState, dt: number, calm: boolean): void {
    this.clock += dt;
    this.calm = calm;
    const crew = crewOf(state);
    const round = `${state.seed} ${state.round}`;
    const turn = turnOf(state);
    const fresh = round !== this.round || this.planes.length !== state.planes.length;
    if (fresh) {
      const columns = columnsOf(state.round);
      this.planes.length = 0;
      this.flights = state.planes.map(({ n }, i) => {
        this.planes.push({ pilot: crew[i], n, out: true, down: false, card: 0, cloud: 0 });
        const y = supportHeight(columns[i], ROW);
        return { x: columns[i], y, start: y, kind: "land", time: 0, next: null };
      });
    }
    const others = !fresh && turn !== this.turn;
    this.round = round;
    this.turn = turn;
    let sets = 0;
    state.planes.forEach((plane, i) => {
      const flight = this.flights[i];
      const kind = kindOf(plane);
      if (others) flight.next = { pilot: crew[i], n: plane.n };
      if (!fresh && !others && kind === flight.kind) return;
      flight.kind = kind;
      flight.start = flight.y;
      // Several of them set off one after another.
      flight.time = -SOFT.after * sets++;
    });
    this.flights.forEach((flight, i) => this.fly(flight, this.planes[i], dt));
  }

  private fly(flight: Flight, plane: ShownPlane, dt: number): void {
    flight.time += dt;
    const { kind, start, time, x } = flight;
    const ground = supportHeight(x, ROW);
    plane.down = false;
    if (kind === "hide") {
      const long = wayTo(start, HIDDEN);
      flight.y = lerp(start, HIDDEN, smoothstep(0, long, time));
      plane.cloud = evenly(plane.cloud, time > 0 || !plane.out, SOFT.cloud, dt);
      if (time >= long) {
        // By now its cloud has long closed, and the old card is rolled up.
        plane.out = false;
        if (flight.next) Object.assign(plane, flight.next);
        flight.next = null;
      }
      // The old card rolls up first; the new one unrolls under the closed cloud.
      plane.card = evenly(plane.card, !plane.out && !flight.next, SOFT.card, dt);
      return;
    }
    const high = highOf(plane.n);
    plane.out ||= time > 0;
    plane.cloud = evenly(plane.cloud, time <= 0 && !plane.out, SOFT.cloud, dt);
    if (kind === "show") {
      flight.y = lerp(start, high, smoothstep(0, wayTo(start, high), time));
      // The card unrolls once there is room for it under the plane.
      plane.card = evenly(plane.card, plane.card > 0 || flight.y - ground > OVER + CARD.halfHigh, SOFT.card, dt);
      return;
    }
    const { shows, falls } = this.landing(flight, high, ground);
    flight.y = falls > 0 ? lerp(high, ground, smoothstep(0, 1, falls)) : lerp(start, high, shows);
    plane.card = evenly(plane.card, falls === 0, SOFT.card, dt);
    plane.down = falls === 1;
  }

  /** How far a plane that lands has come: on its way up or down to where its number is, and then to the ground. */
  private landing({ start, time }: Flight, high: number, ground: number): { shows: number; falls: number } {
    const there = Math.abs(start - high) < 0.2;
    const long = there ? 0 : wayTo(start, high);
    const from = there ? 0 : long + FLIGHT.holds;
    return { shows: there ? 1 : smoothstep(0, long, time), falls: clamp((time - from) / (FLIGHT.down + (high - ground) * FLIGHT.downMetre), 0, 1) };
  }

  /** How far everything in a column has bobbed up; nothing does near the ground. */
  private bob(i: number, over = Infinity): number {
    return this.calm ? 0 : BOB.up * Math.sin(this.clock * BOB.pace + i * 1.9) * clamp(over / 1.5, 0, 1);
  }

  /** The middle of a plane's card. */
  cardAt(i: number): { x: number; y: number } {
    const { x, y } = this.flights[i];
    return { x, y: y + this.bob(i, y - supportHeight(x, ROW)) - OVER };
  }

  /** The middle of the cloud in a column. */
  cloudAt(i: number): { x: number; y: number } {
    return { x: this.flights[i].x, y: CLOUD.card + CLOUD.up + this.bob(i) };
  }

  /** Where a plane is, with its nose to the south, where Milo is and the camera. */
  placeOf(i: number, out: Place): Place {
    const flight = this.flights[i];
    const { x, y, kind, start, time } = flight;
    const ground = supportHeight(x, ROW);
    const high = highOf(this.planes[i].n);
    const falls = kind === "land" ? this.landing(flight, high, ground).falls : 0;
    const swing = this.calm ? 0 : SWING.wide;
    const [turn, half] = [falls * Math.PI * 2, falls * Math.PI];
    out.x = x + swing * Math.sin(turn) * Math.sin(half);
    out.y = y + this.bob(i, y - ground);
    out.z = ROW;
    out.yaw = 0;
    // Its right side is towards -x.
    out.roll = -swing * SWING.leans * 2 * (2 * Math.PI * Math.cos(turn) * Math.sin(half) + Math.PI * Math.sin(turn) * Math.cos(half)) * 0.5 + (this.calm ? 0 : BOB.rocks * Math.sin(this.clock * BOB.pace * 0.8 + i * 2.3) * clamp((y - ground) / 1.5, 0, 1));
    if (falls > 0) out.pitch = SWING.dips * Math.sin(half) * Math.cos(half / 2);
    else {
      const goal = kind === "hide" ? HIDDEN : high;
      const far = goal - start;
      out.pitch = -SWING.climbs * Math.sin(Math.PI * clamp(time / wayTo(start, goal), 0, 1)) * clamp(far / 6, -1, 1);
    }
    return out;
  }
}

// ---------------------------------------------------------------------------
// The frames round the cards, and a finger on the sky
// ---------------------------------------------------------------------------

/** The columns whose cards have a frame: the one the arrow keys have picked out, for whoever plays with those, and the one that is lit up to help. */
export const cardMarks = (state: HighLowState, keys: boolean): { pick: number | null; lit: number | null } => ({
  pick: keys && state.phase === "play" ? state.pick : null,
  lit: highLowHelp(state)?.plane ?? null,
});

/** How far to the sides of a card's middle, under it and over it a finger still means that plane: its cloud and the plane over the card belong to it. */
const REACH = { side: 2.5, under: 1.7, over: 4.4 } as const;

/** Which plane a finger is meant for that lands at a point of the sky, or -1. */
export function planeAt({ round, planes }: Pick<HighLowState, "round" | "planes">, { x, y }: { x: number; y: number; z: number }): number {
  const columns = columnsOf(round);
  return planes.findIndex(({ n, shown, landed }, i) => {
    const over = y - (shown ? MAST.y + planeUp(n) : CLOUD.card);
    return !landed && Math.abs(x - columns[i]) <= REACH.side && over >= -REACH.under && over <= REACH.over;
  });
}

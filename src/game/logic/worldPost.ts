/**
 * World Post over the World Garden, with Stefan the stork.
 *
 * Seven lawns lie in the lagoon, cut like the seven continents. Milo flies
 * over them with parcels, and lets each down by parachute on the lawn it is
 * for. First its name is told and its shape shown; then the parcel is for one
 * of the animals clipped out of the hedges, and Milo sees where that one
 * lives; and at last two parcels go in one flight, each with nothing but a
 * name.
 *
 * A round mark on the ground shows where a parcel would come down just now.
 * Let go of a little too early or too late, over the water beside the right
 * lawn, it is carried there by the wind. On another lawn Stefan says whose it
 * is and brings the parcel back; in the water it floats, and is tried again.
 */
import { createRng, shuffle } from "@/game/core/rng";
import { clamp, smoothstep } from "@/game/core/math";
import { CONTINENT_IDS, ashore, continent, continentAt, type ContinentId, type HedgeAnimal } from "@/game/world/airfield/continents";
import { GARDEN_MAP, LAGOON } from "@/game/world/airfield/sites";
import type { Point2, Point3 } from "@/game/world/types";
import { newFair, type FairEvent } from "./fairGame";
import { aroundField, ledOn, letGo, lowPlane, markOf, tickLow, type LowField, type LowGameState } from "./lowFlight";
import type { PlaneInput } from "./plane";
import { stepDone, stirred, tried, turnDone } from "./quayGame";

/** What the card shows of the lawn a parcel is for: its name and its shape, the animal that lives there, or its name alone. */
export type PostClue = "shape" | "animal" | "name";

/** Each round's clue, its flights, and how many parcels go in each. */
const ROUNDS: readonly { clue: PostClue; flights: number; parcels: number }[] = [
  { clue: "shape", flights: 3, parcels: 1 },
  { clue: "animal", flights: 4, parcels: 1 },
  { clue: "name", flights: 3, parcels: 2 },
];

/** The sky over the garden. */
export const POST_FIELD: LowField = { x: GARDEN_MAP.x, z: GARDEN_MAP.z, halfX: LAGOON.halfLength + 8, halfZ: LAGOON.halfWidth + 8, pace: 9, height: 8, mark: 2 };

export const POST = {
  /** How long a parcel takes to come down. */
  fall: 2,
  /** Over the water no further than this from the right lawn the wind carries it there; and so much further for every parcel that has got wet. */
  drift: 2.2,
  driftMore: 1.6,
  driftMost: 8,
  /** Seconds after which the right lawn lights up by itself. */
  litTime: 18,
  /** By herself she lets go of a parcel this near to the middle of its lawn. */
  near: 3,
  /** And goes straight on for this long after it, so that a child can take over. */
  breath: 2.2,
  /** So far from the middle of the garden she flies round when all is brought. */
  around: 27,
} as const;

/** A parcel on its way down: from where to where, whose lawn that is, and since when. */
export interface Falling {
  from: Point2;
  to: Point2;
  lands: ContinentId | null;
  since: number;
}

export interface WorldPostState extends LowGameState {
  clue: PostClue;
  /** The lawns each flight's parcels are for. */
  flights: readonly (readonly ContinentId[])[];
  /** Those of this flight that have not been brought yet. */
  wanted: readonly ContinentId[];
  falling: Falling | null;
  /** How many parcels of this flight have got wet. */
  wet: number;
  /** The parcels that lie where they belong. */
  landed: readonly (Point2 & { at: ContinentId })[];
}

export type WorldPostEvent =
  | { type: "ask"; clue: PostClue; wanted: readonly ContinentId[]; first: boolean }
  | { type: "drop" }
  /** A parcel has come to its lawn, where that animal lives; so many are left in this flight. */
  | { type: "post"; at: ContinentId; animal: HedgeAnimal; left: number }
  /** It has come down on a lawn it is not for. */
  | { type: "other"; at: ContinentId; wanted: readonly ContinentId[] }
  /** It has come down in the water. */
  | { type: "splash"; wanted: readonly ContinentId[] }
  | FairEvent;

type Played = { state: WorldPostState; events: WorldPostEvent[] };

export function startWorldPost(at: number, seed: number, now: number): WorldPostState {
  const fair = newFair(at, seed, now, 1);
  const { clue, flights: count, parcels } = ROUNDS[fair.round - 1];
  const all = shuffle(createRng(seed * 31 + fair.round), CONTINENT_IDS);
  const flights = Array.from({ length: count }, (_, i) => all.slice(i * parcels, (i + 1) * parcels));
  // She comes in from the runway in the south, with the whole garden in front of her.
  const plane = lowPlane(POST_FIELD, { x: POST_FIELD.x, z: POST_FIELD.z + POST_FIELD.halfZ - 6, yaw: Math.PI });
  return { ...fair, need: count, clue, flights, wanted: flights[0], falling: null, wet: 0, landed: [], pressed: false, plane };
}

/** The mark: where a parcel let go of now would come down, and on whose lawn, or null for the water. */
export function postMark(s: WorldPostState): Point2 & { lands: ContinentId | null } {
  const { x, z } = markOf(s.plane, POST_FIELD);
  const lands = continentAt(x, z);
  if (lands) return { x, z, lands };
  const drift = Math.min(POST.driftMost, POST.drift + s.wet * POST.driftMore);
  let best: (Point2 & { lands: ContinentId | null }) | null = null;
  let least = drift;
  for (const id of s.wanted) {
    const coast = ashore(id, x, z);
    if (coast.distance > least) continue;
    least = coast.distance;
    best = { x: coast.x, z: coast.z, lands: id };
  }
  return best ?? { x, z, lands: null };
}

/** Where the parcel is that is on its way down, or null: from under Buttercup forward to the mark, quickly till its parachute is open. */
export function parcelAt(s: WorldPostState): Point3 | null {
  if (!s.falling) return null;
  const { from, to, since } = s.falling;
  const t = clamp((s.played - since) / POST.fall, 0, 1);
  const on = smoothstep(0, 0.7, t);
  const down = 1 - (0.8 * t + 0.2 * smoothstep(0, 0.35, t));
  return { x: from.x + (to.x - from.x) * on, y: 0.4 + (POST_FIELD.height - 1.2) * down, z: from.z + (to.z - from.z) * on };
}

/** The middle of the lawn she is nearest to of those that are asked for; when all is brought, on round the garden. */
export function postTo(s: WorldPostState): Point2 {
  const middles = s.wanted.map((id) => continent(id).middle).sort((a, b) => Math.hypot(a.x - s.plane.x, a.z - s.plane.z) - Math.hypot(b.x - s.plane.x, b.z - s.plane.z));
  return middles[0] ?? aroundField(s.plane, POST_FIELD, POST.around);
}

/** Moves the game on to `now`. `hands` is null while the child's hands are busy with something else. */
export function tickWorldPost(state: WorldPostState, now: number, hands: PlaneInput | null): Played {
  if (state.phase === "done" || (state.said && now <= state.time)) return { state, events: [] };
  const brought = state.right >= state.need;
  const step = tickLow<WorldPostState, WorldPostEvent>(state, now, brought ? null : hands, {
    field: POST_FIELD,
    // While a parcel is in the air she flies straight on, and the child looks where it goes.
    to: state.falling || (state.wanted.length === 0 && !brought) ? null : postTo(state),
    litTime: POST.litTime,
    ask: (s, first) => ({ type: "ask", clue: s.clue, wanted: s.wanted, first }),
    next: (s) => ({ ...s, wanted: s.flights[s.right], wet: 0 }),
  });
  const events: WorldPostEvent[] = step.events;
  const s = step.state;
  if (s.phase !== "play") return { state: s, events };
  if (s.falling) return s.played - s.falling.since < POST.fall ? { state: s, events } : arrived(s, s.falling, events);
  const mark = postMark(s);
  const byHerself = s.plane.led && mark.lands !== null && s.wanted.includes(mark.lands) && Math.hypot(mark.x - continent(mark.lands).middle.x, mark.z - continent(mark.lands).middle.z) < POST.near;
  if (!step.press && !byHerself) return { state: s, events };
  events.push({ type: "drop" });
  return { state: { ...stirred(s), falling: { from: { x: s.plane.x, z: s.plane.z }, to: { x: mark.x, z: mark.z }, lands: mark.lands, since: s.played } }, events };
}

/** A parcel has come down. */
function arrived(state: WorldPostState, { to, lands }: Falling, events: WorldPostEvent[]): Played {
  const s = { ...state, falling: null, plane: letGo(state.plane, POST.breath) };
  if (lands === null) {
    events.push({ type: "splash", wanted: s.wanted });
    return { state: { ...stirred(s), wet: s.wet + 1 }, events };
  }
  if (!s.wanted.includes(lands)) {
    events.push({ type: "other", at: lands, wanted: s.wanted });
    const more = tried(s);
    return { state: more.state, events: [...events, ...more.events] };
  }
  const wanted = s.wanted.filter((id) => id !== lands);
  events.push({ type: "post", at: lands, animal: continent(lands).animal, left: wanted.length });
  const now = { ...s, wanted, landed: [...s.landed, { at: lands, ...to }] };
  if (wanted.length > 0) return { state: stepDone(now), events };
  const done = turnDone(now);
  return { state: done.right >= done.need ? { ...done, plane: ledOn(done.plane) } : done, events };
}

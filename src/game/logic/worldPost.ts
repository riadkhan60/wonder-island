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
 * The parcel hangs on a long rope, just over the ground, and under it is a
 * round mark: that is where it would come down. Let go of a little too early
 * or too late, over the water beside the right lawn, it is carried there by
 * the wind, and over the animal of a lawn it comes down beside it. On another
 * lawn Stefan says whose it is and brings the parcel back; in the water it
 * floats, and is tried again.
 */
import { createRng, shuffle } from "@/game/core/rng";
import { clamp, smoothstep } from "@/game/core/math";
import { CONTINENT_IDS, ashore, continent, continentAt, type ContinentId, type HedgeAnimal } from "@/game/world/airfield/continents";
import { HEDGE_LYING } from "@/game/world/airfield/layout";
import { GARDEN_MAP, LAGOON } from "@/game/world/airfield/sites";
import { onLagoon } from "@/game/world/airfield/terrain";
import type { Point2, Point3 } from "@/game/world/types";
import { newFair, type FairEvent } from "./fairGame";
import { aroundField, found, ledOn, letGo, lowPlane, tickLow, type LowField, type LowGameState } from "./lowFlight";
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
export const POST_FIELD: LowField = { x: GARDEN_MAP.x, z: GARDEN_MAP.z, halfX: LAGOON.halfLength + 8, halfZ: LAGOON.halfWidth + 8, pace: 9, height: 10 };

export const POST = {
  /** So high over the ground a parcel hangs on its rope, right under her. */
  hangs: 4.3,
  /** How long it takes to come down. */
  fall: 2,
  /** Over the water no further than this from the right lawn the wind carries it there; and so much further for every parcel that has got wet. */
  drift: 2.2,
  driftMore: 1.6,
  driftMost: 8,
  /** From over the bank of the lagoon it takes a parcel so far out on the water. */
  afloat: 2,
  /** So far beside an animal of the hedges, or so far before or behind it, there is room for a parcel; and so far from one that lies on its plate, counted from where that ends. */
  beside: { x: 2.4, z: 2.2 },
  besideLying: { x: 1.25, z: 1.05 },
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
  return { ...fair, need: count, clue, flights, wanted: flights[0], falling: null, wet: 0, landed: [], pressed: false, sought: 0, late: false, plane };
}

/** The place itself, or if the animal of that lawn is there, the nearest one right beside it, before it or behind it that is still on the lawn. In the round that asks for the animals they lie on their plates, and take up more of it. */
function besideAnimal(clue: PostClue, id: ContinentId, { x, z }: Point2): Point2 {
  const { middle, animal } = continent(id);
  const { besideLying: room } = POST;
  const beside = clue === "animal" ? { x: HEDGE_LYING.half[animal] + room.x, z: HEDGE_LYING.long + room.z } : POST.beside;
  if (Math.abs(x - middle.x) >= beside.x || Math.abs(z - middle.z) >= beside.z) return { x, z };
  const sides = [-1, 1].flatMap((side): Point2[] => [{ x: middle.x + side * beside.x, z }, { x, z: middle.z + side * beside.z }]);
  // Where the coast is too near for that, there is lawn at least on both sides of its middle.
  const middles = [-1, 1].map((side): Point2 => ({ x: middle.x + side * beside.x, z: middle.z }));
  const away = (at: Point2) => Math.hypot(at.x - x, at.z - z);
  const nearest = (all: Point2[]) => all.filter((at) => continentAt(at.x, at.z) === id).sort((a, b) => away(a) - away(b))[0];
  return nearest(sides) ?? nearest(middles) ?? { x, z };
}

/** Where a parcel let go of now would come down, and on whose lawn, or null for the water. */
export function postMark(s: WorldPostState): Point2 & { lands: ContinentId | null } {
  const { x, z } = s.plane;
  const lands = continentAt(x, z);
  if (lands) return { ...besideAnimal(s.clue, lands, { x, z }), lands };
  const drift = Math.min(POST.driftMost, POST.drift + s.wet * POST.driftMore);
  let best: (Point2 & { lands: ContinentId | null }) | null = null;
  let least = drift;
  for (const id of s.wanted) {
    const coast = ashore(id, x, z);
    if (coast.distance > least) continue;
    least = coast.distance;
    best = { ...besideAnimal(s.clue, id, coast), lands: id };
  }
  return best ?? { ...onLagoon(x, z, POST.afloat), lands: null };
}

/** It sinks a little slower till its parachute is open, for so much of its way down; and the wind takes it to one side in so much of that time for every metre, but in no less and no more than these. */
const SINK = { slow: 0.4, side: 0.0875, least: 0.3, most: 0.7 } as const;

/** Where the parcel is that is on its way down, and how high over the ground, or null. The wind takes it to one side first, clear of whatever stands there. */
export function parcelAt(s: WorldPostState): Point3 | null {
  if (!s.falling) return null;
  const { from, to, since } = s.falling;
  const t = clamp((s.played - since) / POST.fall, 0, 1);
  const { slow, side, least, most } = SINK;
  const on = smoothstep(0, clamp(Math.hypot(to.x - from.x, to.z - from.z) * side, least, most), t);
  const sunk = (t < slow ? (t * t) / (2 * slow) : t - slow / 2) / (1 - slow / 2);
  return { x: from.x + (to.x - from.x) * on, y: POST.hangs * (1 - sunk), z: from.z + (to.z - from.z) * on };
}

/** The middle of the lawn she is nearest to of those that are asked for; when all is brought, on round the garden. */
export function postTo(s: WorldPostState): Point2 {
  const middles = s.wanted.map((id) => continent(id).middle).sort((a, b) => Math.hypot(a.x - s.plane.x, a.z - s.plane.z) - Math.hypot(b.x - s.plane.x, b.z - s.plane.z));
  return middles[0] ?? aroundField(s.plane, POST_FIELD, POST.around);
}

/** Moves the game on to `now`. `hands` is null while the child's hands are busy with something else. */
export function tickWorldPost(state: WorldPostState, now: number, hands: PlaneInput | null): Played {
  if (state.said && now <= state.time) return { state, events: [] };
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
  const byHerself = s.plane.led && mark.lands !== null && s.wanted.includes(mark.lands) && Math.hypot(s.plane.x - continent(mark.lands).middle.x, s.plane.z - continent(mark.lands).middle.z) < POST.near;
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
  const now = found({ ...s, wanted, landed: [...s.landed, { at: lands, ...to }] }, POST.litTime);
  if (wanted.length > 0) return { state: stepDone(now), events };
  const done = turnDone(now);
  return { state: done.right >= done.need ? { ...done, plane: ledOn(done.plane) } : done, events };
}

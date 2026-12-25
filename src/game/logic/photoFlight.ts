/**
 * Photo Flight over the whole island, with Quinn the quokka.
 *
 * Quinn has taken photos from straight above. Milo looks at one, finds the
 * thing it shows, flies over it and takes the same picture. At first they are
 * things with an outline of their own; then three tents that look alike from
 * the ground, and only from above is one round, one square and one
 * three-cornered; and at last three patchworks of the same four fields, with
 * the photo turned round, so that the child has to turn it in the mind.
 *
 * A frame on the ground round Buttercup's shadow shows what would be in the
 * picture just now: whoever flies round and round a thing has it in there
 * again and again. The shutter stays open for a moment after the click, so a
 * little too soon is soon enough. A picture of another thing is a picture of
 * another thing, and Quinn says of what; a picture of nothing but grass costs
 * nothing at all.
 */
import { createRng, randInt, shuffle } from "@/game/core/rng";
import { clamp } from "@/game/core/math";
import { CARGO_SITE, HEART_BED, LIGHTHOUSE_SITE, PATCHWORK, PATCHWORKS, PIER, SPIRAL, STAR_BED, TENTS, TENT_RADIUS } from "@/game/world/airfield/sites";
import { wayOf, type CompassPoint } from "@/game/world/compass";
import type { Point2 } from "@/game/world/types";
import { newFair, type FairEvent } from "./fairGame";
import { aroundField, found, ledOn, letGo, lowPlane, tickLow, type LowField, type LowGameState } from "./lowFlight";
import type { PlaneInput } from "./plane";
import { stirred, tried, turnDone } from "./quayGame";

export type PhotoKind = "outline" | "tent" | "patchwork";
export type PhotoThingId = "heart" | "star" | "spiral" | "cargo" | "pier" | "lighthouse" | `tent-${string}` | `patch-${string}`;

/** Something to take a picture of: where it is, and half the side of the photo it fits in. */
export interface PhotoThing extends Point2 {
  id: PhotoThingId;
  kind: PhotoKind;
  half: number;
}

const thing = (id: PhotoThingId, kind: PhotoKind, { x, z }: Point2, half: number): PhotoThing => ({ id, kind, x, z, half });

export const PHOTO_THINGS: readonly PhotoThing[] = [
  thing("heart", "outline", HEART_BED, 7),
  thing("star", "outline", STAR_BED, 7),
  thing("spiral", "outline", SPIRAL, 9),
  thing("cargo", "outline", CARGO_SITE, 10),
  thing("pier", "outline", { x: PIER.x, z: (PIER.from + PIER.to) / 2 }, 14),
  thing("lighthouse", "outline", LIGHTHOUSE_SITE, 11),
  ...TENTS.map((tent) => thing(`tent-${tent.id}`, "tent", tent, TENT_RADIUS + 2)),
  ...PATCHWORKS.map((patch) => thing(`patch-${patch.id}`, "patchwork", patch, PATCHWORK.half + 1.6)),
];

export const photoThing = (id: PhotoThingId): PhotoThing => PHOTO_THINGS.find((t) => t.id === id)!;

/** Each round's things, how many photos there are, where it is flown and where she comes in. */
const ROUNDS: readonly { kind: PhotoKind; photos: number; field: Omit<LowField, "pace" | "height">; from: Point2 & { yaw: number } }[] = [
  { kind: "outline", photos: 4, field: { x: 4, z: 28, halfX: 94, halfZ: 78 }, from: { x: 0, z: 44, yaw: Math.PI } },
  { kind: "tent", photos: 3, field: { x: 62, z: -34, halfX: 34, halfZ: 38 }, from: { x: 42, z: -36, yaw: Math.PI / 2 } },
  { kind: "patchwork", photos: 3, field: { x: -62, z: -29, halfX: 34, halfZ: 38 }, from: { x: -42, z: -28, yaw: -Math.PI / 2 } },
];

/** The piece of sky a round is flown in. */
export const photoField = (round: number): LowField => ({ ...ROUNDS[round - 1].field, pace: 10, height: 26 });

export const PHOTO = {
  /** How long the shutter stays open: whatever comes into the frame till then is in the picture. */
  open: 0.5,
  /** A thing is in the picture if the middle of the frame is this near to its own, for each metre of half the photo's side, but no nearer and no further than this. */
  counts: 0.72,
  countsLeast: 5,
  countsMost: 8,
  /** For every picture of nothing so much further off will do, and so much when the thing is lit, up to so much. */
  more: 1.2,
  moreLit: 2,
  moreMost: 4,
  /** Seconds after which an arrow shows the way and the thing is lit. */
  litTime: 20,
  /** For so long a picture that came out as another thing is there to be looked at beside the photo. */
  looks: 5,
  /** By herself she takes the picture when the frame is this near to the middle of it. */
  near: 2,
  /** And goes straight on for this long after it, so that a child can take over. */
  breath: 2.2,
  /** So far from the middle of the field she flies round when all pictures are taken. */
  around: 22,
} as const;

/** A photo to find: what it shows, and how many quarter turns it is turned round. */
export interface PhotoAsk {
  thing: PhotoThingId;
  turned: 0 | 1 | 2 | 3;
}

export interface PhotoFlightState extends LowGameState {
  photos: readonly PhotoAsk[];
  /** When the button was pressed, while the shutter is open, and what has been in the frame since. */
  shutter: number | null;
  seen: PhotoThingId | null;
  /** What the last picture shows, if that is another thing than the photo's. */
  other: PhotoThingId | null;
  /** How many pictures of this photo's thing have come out as nothing but grass or water. */
  missed: number;
  /** The pictures Milo has taken. */
  album: readonly PhotoThingId[];
}

export type PhotoFlightEvent =
  | { type: "ask"; thing: PhotoThingId; turned: number; first: boolean }
  | { type: "click" }
  | { type: "snap"; thing: PhotoThingId; left: number }
  /** The picture shows another thing. */
  | { type: "other"; thing: PhotoThingId; wanted: PhotoThingId }
  /** There is nothing in it. */
  | { type: "nothing" }
  /** After a quiet while: where to look, as seen from where she is. */
  | { type: "hint"; way: CompassPoint }
  | Exclude<FairEvent, { type: "remind" }>;

type Played = { state: PhotoFlightState; events: PhotoFlightEvent[] };

export function startPhotoFlight(at: number, seed: number, now: number): PhotoFlightState {
  const fair = newFair(at, seed, now, 1);
  const { kind, photos: count, from } = ROUNDS[fair.round - 1];
  const rng = createRng(seed * 31 + fair.round);
  const pool = PHOTO_THINGS.filter((t) => t.kind === kind).map((t) => t.id);
  const order = shuffle(rng, pool);
  const photos: PhotoAsk[] = [];
  for (let i = 0; i < count; i++) {
    // Of six things each comes once; of three any may come again, but not twice running.
    const before = photos[i - 1]?.thing;
    const from3 = pool.filter((id) => id !== before);
    const id = kind === "outline" || i === 0 ? order[i] : from3[randInt(rng, 0, from3.length - 1)];
    photos.push({ thing: id, turned: kind === "patchwork" ? (randInt(rng, 1, 3) as 1 | 2 | 3) : 0 });
  }
  return { ...fair, need: count, photos, shutter: null, seen: null, other: null, missed: 0, album: [], pressed: false, sought: 0, late: false, plane: lowPlane(photoField(fair.round), from) };
}

/** The photo to find just now, or null when all are. */
export const askedFor = (s: PhotoFlightState): PhotoAsk | null => s.photos[s.right] ?? null;

/** The thing in the frame just now, or null; they stand so far apart that there is never more than one. The one asked for counts from further off, the more the child has tried. */
export function inFrame(s: PhotoFlightState): PhotoThing | null {
  const { x, z } = s.plane;
  const wanted = askedFor(s)?.thing;
  const more = Math.min(PHOTO.moreMost, s.missed * PHOTO.more + (s.lit ? PHOTO.moreLit : 0));
  const near = (t: PhotoThing) => clamp(t.half * PHOTO.counts, PHOTO.countsLeast, PHOTO.countsMost) + (t.id === wanted ? more : 0);
  return PHOTO_THINGS.find((t) => Math.hypot(t.x - x, t.z - z) < near(t)) ?? null;
}

/** Where the thing in the photo is; when all are taken, on round the field. */
export function photoTo(s: PhotoFlightState): Point2 {
  const ask = askedFor(s);
  if (!ask) return aroundField(s.plane, photoField(s.round), PHOTO.around);
  const { x, z } = photoThing(ask.thing);
  return { x, z };
}

const ask = (s: PhotoFlightState, first: boolean): PhotoFlightEvent => ({ type: "ask", ...s.photos[s.right], first });

/** Moves the game on to `now`. `hands` is null while the child's hands are busy with something else. */
export function tickPhotoFlight(state: PhotoFlightState, now: number, hands: PlaneInput | null): Played {
  if (state.said && now <= state.time) return { state, events: [] };
  const all = state.right >= state.need;
  const step = tickLow<PhotoFlightState, PhotoFlightEvent>(state, now, all ? null : hands, {
    field: photoField(state.round),
    to: state.phase === "rest" && !all ? null : photoTo(state),
    litTime: PHOTO.litTime,
    ask,
    next: (s) => ({ ...s, missed: 0 }),
  });
  const { state: s } = step;
  const events = step.events.map((e): PhotoFlightEvent => {
    if (e.type !== "remind") return e;
    const { x, z } = photoTo(s);
    return { type: "hint", way: wayOf(x - s.plane.x, z - s.plane.z) };
  });
  if (s.phase !== "play") return { state: s, events };
  if (s.shutter !== null) return developed(s, s.shutter, events);
  const to = photoTo(s);
  const byHerself = s.plane.led && Math.hypot(s.plane.x - to.x, s.plane.z - to.z) < PHOTO.near;
  if (!step.press && !byHerself) return { state: s, events };
  events.push({ type: "click" });
  return { state: { ...stirred(s), shutter: s.played, seen: inFrame(s)?.id ?? null, other: null }, events };
}

/** The shutter is open, or has just closed: then the picture is there to be looked at. */
function developed(state: PhotoFlightState, since: number, events: PhotoFlightEvent[]): Played {
  const wanted = askedFor(state)!.thing;
  const seen = state.seen === wanted ? wanted : (inFrame(state)?.id ?? state.seen);
  if (state.played - since < PHOTO.open) return { state: { ...state, seen }, events };
  const s = { ...stirred(state), shutter: null, seen: null, plane: letGo(state.plane, PHOTO.breath) };
  if (seen === null) {
    events.push({ type: "nothing" });
    return { state: { ...s, missed: s.missed + 1 }, events };
  }
  if (seen !== wanted) {
    events.push({ type: "other", thing: seen, wanted });
    const more = tried({ ...s, other: seen });
    return { state: more.state, events: [...events, ...(more.events as PhotoFlightEvent[])] };
  }
  const done = turnDone(found({ ...s, album: [...s.album, seen] }, PHOTO.litTime));
  events.push({ type: "snap", thing: seen, left: done.need - done.right });
  return { state: done.right >= done.need ? { ...done, plane: ledOn(done.plane) } : done, events };
}

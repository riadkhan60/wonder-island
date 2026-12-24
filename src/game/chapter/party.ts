/**
 * The party at Skylark Airfield: the families' clouds come down one after
 * another and everybody hops off; whoever Milo comes near says who they are;
 * where he hops, the hop runs out through the crowd. And Quinn takes the big
 * photograph, as soon as he asks for it, or by herself if nobody touches
 * anything for a while: everybody leaps to their place on the great cloud, it
 * clicks, and then they see that somebody is missing. It is Milo. He runs to
 * the golden star in the middle, or is fetched, and it clicks again.
 *
 * Nothing here can go wrong, and there is no hurry: nothing is counted that
 * a child could see run out, and what cannot be steered is over in seconds.
 */
import { clamp, lerp } from "@/game/core/math";
import type { ShotRuntime } from "@/game/state/runtime";
import type { Point2, Point3 } from "@/game/world/types";
import { GUEST_WORLDS, type GuestWorld } from "./cast";
import { GUESTS, PARTY_START, QUINNS_CAMERA, type Guest } from "./partyPlaces";
import { STAR, photoShot } from "./photo";

export const PARTY = {
  /** The first family's cloud sets out, and then one every so many seconds. */
  first: 0.5,
  every: 0.3,
  /** From when it sets out: until the first one hops off, how far apart they do, and how long a hop down takes. */
  over: 2.2,
  apart: 0.1,
  hop: 1.1,
  /** So near somebody says their name; so much nearer another one has to be to take over; and so long a name is left to be heard. */
  near: 3.2,
  sooner: 0.4,
  named: 1.2,
  /** Quinn calls for the first time, and then every so often. */
  calls: 8,
  again: 40,
  /** So long after the last touch the photograph is taken all the same. */
  itself: 45,
  /** Everybody has leapt to their place; whoever comes later has so long for it; and so long is waited at the most for families who are not there yet. */
  gathers: 6,
  late: 3.5,
  waits: 20,
  /** The first picture is looked at. */
  looked: 4.6,
  /** He is told again where the star is; and fetched, if nobody touches anything or he does not come. */
  reminds: 9,
  fetches: 12,
  searches: 36,
  /** How near the star is near enough. */
  star: 1.5,
  /** Everybody smiles; everybody cheers; everybody leaps back. */
  smiles: 2.2,
  cheers: 4,
  back: 5,
  /** How long a leap over so many metres takes. */
  leaps: (far: number): number => 0.9 + 0.28 * Math.sqrt(far),
} as const;

/** How a hop runs out through the crowd: when the first ones hop, how fast it runs, how far it goes, how high they hop and for how long. */
const RIPPLE = { after: 0.15, speed: 9, reach: 32, high: 0.62, time: 0.5 } as const;
/** So many of his hops are remembered, for so long. */
const HOPS = { most: 4, last: RIPPLE.after + RIPPLE.reach / RIPPLE.speed + RIPPLE.time } as const;

/** The party goes on; everybody leaps to their place; the first picture is looked at; Milo is missing; he is fetched; everybody smiles; the second picture, and everybody cheers; "The End"; everybody leaps back. */
export type PartyStage = "party" | "gathering" | "first" | "missing" | "fetched" | "smile" | "second" | "end" | "back";

export interface Hop extends Point2 {
  at: number;
}

export interface PartyState {
  now: number;
  /** When each family's cloud has set out to come down, or null as long as it hangs in the sky. */
  came: Readonly<Record<GuestWorld, number | null>>;
  /** From when on the next one may. */
  next: number;
  stage: PartyStage;
  since: number;
  /** Quinn has been asked for the photograph. */
  asked: boolean;
  /** Who is nearest to Milo and has said who they are, and when the last one did. */
  near: string | null;
  named: number;
  /** For how long nobody has touched anything. */
  idle: number;
  /** When something is said again: Quinn calls, or he is told where the star is. */
  says: number;
  hops: readonly Hop[];
  /** From where he is fetched. */
  from: Point3 | null;
  /** When everybody was last called together for the photograph, and when they last went back to the party. */
  gathered: number;
  left: number;
  /** How many photographs have been taken. */
  taken: number;
}

export type PartyEvent =
  | { type: "comes"; world: GuestWorld }
  | { type: "all-here" }
  | { type: "hello"; who: string }
  | { type: "calls" }
  | { type: "gather" }
  | { type: "click"; n: 1 | 2 }
  | { type: "missing" }
  | { type: "reminds" }
  | { type: "fetched" }
  | { type: "smile" }
  | { type: "end" }
  /** Milo is stood somewhere. */
  | { type: "place"; x: number; y: number; z: number; yaw: number };

export interface PartyInput {
  milo: Point3;
  /** Somebody is steering him, or has just pressed something. */
  hands: boolean;
  /** He has just hopped. */
  hopped: boolean;
  /** Whether a family's shapes are ready to be drawn. */
  ready: (world: GuestWorld) => boolean;
}

/** While these last no family sets out any more. */
const LAST_MOMENT: readonly PartyStage[] = ["fetched", "smile", "second", "end"];

/** In this order the families come, so that they come from all sides. */
export const COMING: readonly GuestWorld[] = [0, 9, 3, 12, 6, 15, 1, 10, 4, 13, 7, 16, 2, 11, 5, 14, 8, 17].map((i) => GUEST_WORLDS[i]);

/** The how-many-eth of their family somebody is to hop off. */
const TURN: ReadonlyMap<string, number> = new Map(GUEST_WORLDS.flatMap((world) => GUESTS.filter((guest) => guest.who.world === world).map((guest, i) => [guest.who.id, i] as const)));

/** Beside Quinn's camera, on the side of the way: from here he looks on when the first picture is taken. */
const BESIDE = { x: QUINNS_CAMERA.x - 1.5, y: PARTY_START.y, z: QUINNS_CAMERA.z + 0.8, yaw: Math.PI } as const;
/** On the star, with his face to the camera. */
const MIDDLE = { x: STAR.x, y: PARTY_START.y, z: STAR.z, yaw: 0 } as const;

const flat = (a: Point2, b: Point2): number => Math.hypot(a.x - b.x, a.z - b.z);

/** The party begins; `taken` if the photograph was taken on another day. */
export function newParty(now: number, taken: boolean): PartyState {
  return {
    now,
    came: Object.fromEntries(GUEST_WORLDS.map((world) => [world, null])) as PartyState["came"],
    next: now + PARTY.first,
    stage: "party",
    since: now,
    asked: false,
    near: null,
    named: -Infinity,
    idle: 0,
    says: now + PARTY.calls,
    hops: [],
    from: null,
    gathered: -Infinity,
    left: -Infinity,
    taken: taken ? 1 : 0,
  };
}

/** Whether Milo goes where the child wants. */
export function isFree({ stage }: Pick<PartyState, "stage">): boolean {
  return stage === "party" || stage === "missing" || stage === "back";
}

/** Quinn is asked to take the photograph. */
export function askForPhoto(party: PartyState): PartyState {
  return party.stage === "party" ? { ...party, asked: true } : party;
}

/** The card with the picture is closed: everybody goes back to the party. */
export function closeAlbum(party: PartyState): PartyState {
  return party.stage === "end" ? { ...party, stage: "back", since: party.now, left: party.now, idle: 0 } : party;
}

/** From where to look: at the whole picture while it is taken, or null for wherever Milo is. */
export function partyShot(party: PartyState, aspect: number): Readonly<ShotRuntime> | null {
  return isFree(party) ? null : photoShot(aspect);
}

/** When somebody has hopped off their family's cloud and stands on the ground, or null before the cloud has set out. */
export function landsAt({ came }: Pick<PartyState, "came">, { who }: Guest): number | null {
  if (who.world === "airfield") return -Infinity;
  const set = came[who.world];
  return set === null ? null : set + PARTY.over + PARTY.apart * (TURN.get(who.id) ?? 0) + PARTY.hop;
}

/** Whose name is to be read when Milo is here: whoever is nearest, but the one before keeps it until another is clearly nearer. */
export function nextName(party: Pick<PartyState, "came" | "now" | "near">, milo: Point2): string | null {
  let nearest: string | null = null;
  let least: number = PARTY.near;
  let kept = Infinity;
  for (const guest of GUESTS) {
    const far = flat(guest, milo);
    if (far > PARTY.near + PARTY.sooner) continue;
    const lands = landsAt(party, guest);
    if (lands === null || lands > party.now) continue;
    if (guest.who.id === party.near) kept = far;
    if (far < least) [nearest, least] = [guest.who.id, far];
  }
  return kept <= least + PARTY.sooner ? party.near : nearest;
}

/** How high somebody at a place is off the ground just now, for the hops of Milo's that run past them. */
export function rippleAt({ hops }: Pick<PartyState, "hops">, place: Point2, now: number): number {
  let high = 0;
  for (const hop of hops) {
    const far = flat(hop, place);
    const t = (now - hop.at - RIPPLE.after - far / RIPPLE.speed) / RIPPLE.time;
    if (t > 0 && t < 1) high = Math.max(high, RIPPLE.high * Math.max(0, 1 - far / RIPPLE.reach) * 4 * t * (1 - t));
  }
  return high;
}

/** Where somebody is on a leap from one place to another, `t` from 0 to 1: over the ground at an even speed, up and down in a high soft curve. */
export function leapAt<P extends Point3>(from: Point3, to: Point3, t: number, out: P): P {
  // Over the higher of the two on the way up; the way down is long enough by itself.
  const high = 2.2 + 0.05 * flat(from, to) + Math.max((to.y - from.y) / 2, (from.y - to.y) / 10);
  out.x = lerp(from.x, to.x, t);
  out.y = lerp(from.y, to.y, t) + high * 4 * t * (1 - t);
  out.z = lerp(from.z, to.z, t);
  return out;
}

/** Where Milo is on his leap to the star, or null when nobody is fetching him. */
export function fetchedTo<P extends Point3>({ stage, since, now, from }: PartyState, out: P): P | null {
  if (stage !== "fetched" || !from) return null;
  return leapAt(from, MIDDLE, clamp((now - since) / PARTY.leaps(flat(from, MIDDLE)), 0, 1), out);
}

const isOnTheStar = (milo: Point3): boolean => flat(milo, STAR) <= PARTY.star && Math.abs(milo.y - MIDDLE.y) < 1.2;

/** Whether nobody is in the air any more who has set out. */
const areInPlace = ({ came, now }: PartyState): boolean => GUEST_WORLDS.every((world) => now - (came[world] ?? -Infinity) >= PARTY.late);

/** Whether every family has come, and everybody of it has hopped off. */
export const isAllHere = (party: PartyState): boolean => GUEST_WORLDS.every((world) => party.came[world] !== null) && areInPlace(party);

/** Whether all have leapt to their place, or been waited for long enough. */
function isGathered(party: PartyState): boolean {
  const waited = party.now - party.since;
  if (waited < PARTY.gathers || !areInPlace(party)) return false;
  return waited >= PARTY.waits || GUEST_WORLDS.every((world) => party.came[world] !== null);
}

/** Moves the party on to this moment. */
export function tickParty(before: PartyState, now: number, { milo, hands, hopped, ready }: PartyInput): { state: PartyState; events: PartyEvent[] } {
  const events: PartyEvent[] = [];
  const party: PartyState = { ...before, now };
  const passed = clamp(now - before.now, 0, 0.1);
  party.idle = hands ? 0 : before.idle + passed;
  if (hopped) party.hops = [...party.hops.slice(1 - HOPS.most), { x: milo.x, z: milo.z, at: now }];
  if (party.hops.length > 0 && now - party.hops[0].at > HOPS.last) party.hops = party.hops.slice(1);

  // The next family, if there is one whose turn it is. Whoever comes while the picture is being taken comes straight into it, unless it is about to click for the last time: then right afterwards.
  if (now >= party.next && !LAST_MOMENT.includes(party.stage)) {
    const world = COMING.find((one) => party.came[one] === null && ready(one));
    if (world) {
      party.came = { ...party.came, [world]: now };
      // In step with the clock, not with the pictures.
      party.next = Math.max(party.next + PARTY.every, now);
      events.push({ type: "comes", world });
      if (GUEST_WORLDS.every((one) => party.came[one] !== null)) events.push({ type: "all-here" });
    }
  }

  const enter = (stage: PartyStage, ...told: PartyEvent[]) => {
    Object.assign(party, { stage, since: now, idle: 0 });
    events.push(...told);
  };
  const spent = now - party.since;
  switch (party.stage) {
    case "party": {
      if (party.asked || (party.taken === 0 && party.idle >= PARTY.itself)) {
        Object.assign(party, { asked: false, near: null, gathered: now });
        enter("gathering", { type: "gather" }, { type: "place", ...BESIDE });
        break;
      }
      const near = nextName(party, milo);
      if (near === null) party.near = null;
      else if (near !== party.near && now - party.named >= PARTY.named) {
        Object.assign(party, { near, named: now });
        events.push({ type: "hello", who: near });
      }
      if (party.taken === 0 && now >= party.says) {
        party.says = now + PARTY.again;
        events.push({ type: "calls" });
      }
      break;
    }
    case "gathering":
      if (isGathered(party)) enter("first", { type: "click", n: 1 });
      break;
    case "first":
      if (spent >= PARTY.looked) {
        party.says = now + PARTY.reminds;
        enter("missing", { type: "missing" });
      }
      break;
    case "missing":
      if (isOnTheStar(milo)) enter("smile", { type: "place", ...MIDDLE }, { type: "smile" });
      else if (party.idle >= PARTY.fetches || spent >= PARTY.searches) {
        party.from = { x: milo.x, y: milo.y, z: milo.z };
        enter("fetched", { type: "fetched" });
      } else if (now >= party.says) {
        party.says = now + PARTY.reminds;
        events.push({ type: "reminds" });
      }
      break;
    case "fetched":
      if (!party.from || spent >= PARTY.leaps(flat(party.from, MIDDLE))) {
        party.from = null;
        enter("smile", { type: "place", ...MIDDLE }, { type: "smile" });
      }
      break;
    case "smile":
      if (spent >= PARTY.smiles && areInPlace(party)) {
        party.taken++;
        enter("second", { type: "click", n: 2 });
      }
      break;
    case "second":
      if (spent >= PARTY.cheers) enter("end", { type: "end" });
      break;
    case "end":
      break;
    case "back":
      if (spent >= PARTY.back) enter("party");
      break;
  }
  return { state: party, events };
}

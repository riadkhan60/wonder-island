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
import { clamp, lerp, smoothstep } from "@/game/core/math";
import { CAMERA, viewAngle } from "@/game/config/player";
import { orbit } from "@/game/logic/cameraGlide";
import type { ShotRuntime } from "@/game/state/runtime";
import type { Point2, Point3 } from "@/game/world/types";
import { GUEST_WORLDS, passengersOf, type GuestWorld } from "./cast";
import { GUESTS, NAMED, PARTY_START, PARTY_WORLD, QUINNS_CAMERA, type Guest } from "./partyPlaces";
import { STAR, photoShot } from "./photo";
import { begunBetween } from "./softLights";

export const PARTY = {
  /** The tune they dance to (scripts/generate-sounds.mjs): so long from one beat to the next. */
  beat: 0.525,
  /** For so long he sees all of the party as he comes: at least, whatever is touched, and at the most. */
  arrives: { least: 2.4, most: 7 },
  /** The first family's cloud sets out, and then one every so many seconds. */
  first: 0.5,
  every: 0.3,
  /** And sooner after one another while everybody waits for them at the photograph. */
  hurry: 0.15,
  /** From when it sets out: until the first one hops off, how far apart they do, and how long a hop down takes. */
  over: 2.8,
  apart: 0.1,
  hop: 1.1,
  /** So near somebody says their name; so much nearer another one has to be to take over; and so long a name is left to be heard. */
  near: 3.2,
  sooner: 0.4,
  named: 1.2,
  /** Quinn calls for the first time so long after he may go off, but not before so many have come; and then every so often. */
  enough: 150,
  calls: 8,
  again: 40,
  /** For so long after each call he is shown the way to her. */
  shows: 10,
  /** So long after a friend has talked with him she calls at the soonest. */
  after: 1.5,
  /** So long after the last touch the photograph is taken all the same, but not so soon after he was told that everybody is here. */
  itself: 45,
  toSee: 20,
  /** Everybody has leapt to their place; whoever comes later has so long for it; and so long is waited at the most for families who are not there yet. */
  gathers: 6,
  late: 3.5,
  waits: 20,
  /** So long after everybody was called together it is said that the last ones are coming, if they still are. */
  lasts: 5,
  /** The first picture is looked at. */
  looked: 4.6,
  /** He is told again where the star is; and fetched, if nobody touches anything or he does not come. */
  reminds: 9,
  fetches: 12,
  searches: 36,
  /** How near the star is near enough. */
  star: 1.5,
  /** Everybody smiles; everybody cheers; everybody is back in their place, so long after him. */
  smiles: 2.2,
  cheers: 4,
  back: 3,
  /** How long a leap over so many metres takes. */
  leaps: (far: number): number => 0.9 + 0.28 * Math.sqrt(far),
} as const;

/** How a hop runs out through the crowd: when the first ones hop, how fast it runs, how far it goes, how high they hop and for how long. */
const RIPPLE = { after: 0.15, speed: 9, reach: 32, high: 0.62, time: 0.5 } as const;
/** So many of his hops are remembered, for so long. */
const HOPS = { most: 4, last: RIPPLE.after + RIPPLE.reach / RIPPLE.speed + RIPPLE.time } as const;

/**
 * Milo comes, and sees all of it; the party goes on; everybody leaps to their
 * place; the first picture is looked at; Milo is missing; he is fetched;
 * everybody smiles; the second picture, and everybody cheers; the end, until
 * the card with it is closed; everybody leaps back, and he with them; he may
 * go again, while the last of them land.
 */
export type PartyStage = "arrival" | "party" | "gathering" | "first" | "missing" | "fetched" | "smile" | "second" | "end" | "leaps" | "back";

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
  /** When the second picture was last taken: from then on they cheer. */
  cheered: number;
  /** How many photographs have been taken. */
  taken: number;
}

export type PartyEvent =
  | { type: "comes"; world: GuestWorld }
  | { type: "all-here" }
  | { type: "hello"; who: string }
  | { type: "calls" }
  | { type: "gather" }
  /** Everybody waits for those who are still to come. */
  | { type: "last" }
  | { type: "click"; n: 1 | 2 }
  | { type: "missing" }
  | { type: "reminds" }
  | { type: "fetched" }
  | { type: "smile" }
  | { type: "end" }
  /** A soft light opens in the sky (see softLights): which one. */
  | { type: "light"; n: number }
  /** Milo is stood somewhere. */
  | { type: "place"; x: number; y: number; z: number; yaw: number };

export interface PartyInput {
  milo: Point3;
  /** Somebody is steering him, or has just pressed something. */
  hands: boolean;
  /** He has just hopped. */
  hopped: boolean;
  /** He listens to a friend, or reads a card. */
  busy?: boolean;
  /** Whether a family's shapes are ready to be drawn. */
  ready: (world: GuestWorld) => boolean;
}

/** While these last no family sets out any more. */
const LAST_MOMENT: readonly PartyStage[] = ["fetched", "smile", "second", "end"];

/** In this order the families come: one on either side by turns, and those first whom he sees coming down as he comes to the party himself. */
export const COMING: readonly GuestWorld[] = [
  ["meadow", "town"],
  ["forest", "funfair"],
  ["jungle", "peaks"],
  ["snow", "railway"],
  ["reef", "canyon"],
  ["moon", "city"],
  ["beach", "garden"],
  ["savanna", "harbour"],
  ["valley", "castle"],
].flat() as GuestWorld[];

/** The how-many-eth of their family somebody is to hop off. */
const TURN: ReadonlyMap<string, number> = new Map(GUEST_WORLDS.flatMap((world) => GUESTS.filter((guest) => guest.who.world === world).map((guest, i) => [guest.who.id, i] as const)));

/** Beside Quinn's camera, on the side of the way: from here he looks on when the first picture is taken. */
const BESIDE = { x: QUINNS_CAMERA.x - 1.5, y: PARTY_START.y, z: QUINNS_CAMERA.z + 0.8, yaw: Math.PI } as const;
/** On the star, with his face to the camera. */
const MIDDLE = { x: STAR.x, y: PARTY_START.y, z: STAR.z, yaw: 0 } as const;
/** Where he leaps to when he does not go himself: to the star, if he has to be fetched; and with everybody else back to the party, to the flower from which he saw all of it when he came. */
const LEAPS_TO: { readonly [stage in PartyStage]?: Point3 & { yaw: number } } = { fetched: MIDDLE, leaps: PARTY_START };

const flat = (a: Point2, b: Point2): number => Math.hypot(a.x - b.x, a.z - b.z);

/** The party begins; `taken` if the photograph was taken on another day. */
export function newParty(now: number, taken: boolean): PartyState {
  return {
    now,
    came: Object.fromEntries(GUEST_WORLDS.map((world) => [world, null])) as PartyState["came"],
    next: now + PARTY.first,
    stage: "arrival",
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
    cheered: -Infinity,
    taken: taken ? 1 : 0,
  };
}

/** How many of the two hundred have come, all of an island at once as its cloud sets out over the party. */
export const howManyHere = ({ came }: Pick<PartyState, "came">): number => GUEST_WORLDS.reduce((sum, world) => sum + (came[world] === null ? 0 : passengersOf(world).length), 0);

/** Whether Milo goes where the child wants. */
export function isFree({ stage }: Pick<PartyState, "stage">): boolean {
  return stage === "party" || stage === "missing" || stage === "back";
}

/** Whether the photograph is being taken or looked at: from the moment everybody goes to their places until the last card is closed. */
export function isTaking({ stage }: Pick<PartyState, "stage">): boolean {
  return !["arrival", "party", "leaps", "back"].includes(stage);
}

/** Whether Quinn has called him a moment ago, and he may want to know where she is. */
export function isCalling({ stage, taken, now, says }: Pick<PartyState, "stage" | "taken" | "now" | "says">): boolean {
  // She calls again so long after each time; and the first time sooner than that.
  const called = says - PARTY.again;
  return stage === "party" && taken === 0 && now - called < PARTY.shows;
}

/** Quinn is asked to take the photograph. */
export function askForPhoto(party: PartyState): PartyState {
  return party.stage === "party" ? { ...party, asked: true } : party;
}

/** The card with the picture is closed: everybody goes back to the party. */
export function closeAlbum(party: PartyState): PartyState {
  return party.stage === "end" ? { ...party, stage: "leaps", since: party.now, left: party.now, from: MIDDLE, idle: 0 } : party;
}

/** Once the second picture is taken the camera draws back a little and looks up, for the sky over the great cloud: from when, for how long, and how far. */
const DRAWS_BACK = { after: 0.9, time: 2.6, back: 7, up: 1, higher: 2.5 } as const;

/**
 * How all of the party is seen as he comes: from the south, from so far away
 * that so much of it to either side of the apron is in the picture on a screen
 * of any shape, and the higher the further away. Meanwhile the camera goes so
 * much of the way to him, or to so near behind him.
 */
const ARRIVAL = { side: 20.5, apron: 3, nearest: 42, up: 3, rises: 0.15, lookY: 5.2, lookZ: -5, comes: 0.35, near: 9.5 } as const;

function arrivalShot(aspect: number, spent: number): Readonly<ShotRuntime> {
  const { side, apron, nearest, up, rises, lookY, lookZ, comes, near } = ARRIVAL;
  const wide = Math.tan((viewAngle(aspect) * Math.PI) / 360) * aspect;
  const far = Math.max(nearest, apron + side / wide);
  const z = lerp(far, PARTY_START.z + near, comes * smoothstep(0, PARTY.arrives.most, spent));
  return { x: 0, y: PARTY_START.y + up + rises * z, z, lookX: 0, lookY, lookZ };
}

/** While everybody leaps back the camera goes ahead of Milo, in so many seconds, to where it will be behind him. */
const GOES_BACK = 2.1;
const landing: ShotRuntime = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 };

/** From where to look: at all of the party as he comes, at the whole picture while it is taken, on his leap back at where he lands, or null for wherever Milo is. With less motion (`calm`) the camera does not travel. */
export function partyShot(party: PartyState, aspect: number, calm = false): Readonly<ShotRuntime> | null {
  if (isFree(party)) return null;
  const { stage } = party;
  const spent = party.now - party.since;
  if (stage === "arrival") return arrivalShot(aspect, calm ? 0 : spent);
  const shot = photoShot(aspect);
  const { after, time, back, up, higher } = DRAWS_BACK;
  const t = stage === "end" || stage === "leaps" ? 1 : stage === "second" ? smoothstep(after, after + time, spent) : 0;
  if (t === 0) return shot;
  const drawn = { ...shot, y: shot.y + up * t, z: shot.z + back * t, lookY: shot.lookY + higher * t };
  if (stage !== "leaps") return drawn;
  const far = aspect < 1 ? CAMERA.portraitDistance : CAMERA.distance;
  orbit({ ...PARTY_START, y: PARTY_START.y + CAMERA.targetHeight }, PARTY_START.yaw, PARTY_WORLD.cameraPitch ?? CAMERA.pitch, far, landing);
  const gone = calm ? 1 : smoothstep(0, GOES_BACK, spent);
  for (const key of ["x", "y", "z", "lookX", "lookY", "lookZ"] as const) drawn[key] = lerp(drawn[key], landing[key], gone);
  return drawn;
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
  for (const guest of NAMED) {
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

/** How much of a leap of Milo's is over, from 0 to 1, or null when he is on none. */
export function leapOf({ stage, since, now, from }: Pick<PartyState, "stage" | "since" | "now" | "from">): number | null {
  const to = LEAPS_TO[stage];
  return to && from ? clamp((now - since) / PARTY.leaps(flat(from, to)), 0, 1) : null;
}

/** Where Milo is on a leap to the star or back from it, or null when he is on none. */
export function leaptTo<P extends Point3>(party: Pick<PartyState, "stage" | "since" | "now" | "from">, out: P): P | null {
  const t = leapOf(party);
  return t === null ? null : leapAt(party.from!, LEAPS_TO[party.stage]!, t, out);
}

const isOnTheStar = (milo: Point3): boolean => flat(milo, STAR) <= PARTY.star && Math.abs(milo.y - MIDDLE.y) < 1.2;

/** Whether nobody is in the air any more who has set out. */
const areInPlace = ({ came, now }: PartyState): boolean => GUEST_WORLDS.every((world) => now - (came[world] ?? -Infinity) >= PARTY.late);

/** Whether the cloud of every family has set out to come down. */
const haveAllCome = ({ came }: Pick<PartyState, "came">): boolean => GUEST_WORLDS.every((world) => came[world] !== null);

/** Whether every family has come, and everybody of it has hopped off. */
export const isAllHere = (party: PartyState): boolean => haveAllCome(party) && areInPlace(party);

/** Whether everybody stands on the great cloud and waits for families who are still to come. */
export const isWaiting = (party: PartyState): boolean => party.stage === "gathering" && !haveAllCome(party);

/** Whether all have leapt to their place, or been waited for long enough. */
function isGathered(party: PartyState): boolean {
  const waited = party.now - party.since;
  if (waited < PARTY.gathers || !areInPlace(party)) return false;
  return waited >= PARTY.waits || haveAllCome(party);
}

/** Moves the party on to this moment. */
export function tickParty(before: PartyState, now: number, { milo, hands, hopped, busy = false, ready }: PartyInput): { state: PartyState; events: PartyEvent[] } {
  const events: PartyEvent[] = [];
  const party: PartyState = { ...before, now };
  const passed = clamp(now - before.now, 0, 0.1);
  // Whoever is busy is not away from the pads, nor is one who hops with a tap so short that nobody has seen the button down.
  party.idle = hands || hopped || busy ? 0 : before.idle + passed;
  if (hopped && !busy) party.hops = [...party.hops.slice(1 - HOPS.most), { x: milo.x, z: milo.z, at: now }];
  if (party.hops.length > 0 && now - party.hops[0].at > HOPS.last) party.hops = party.hops.slice(1);

  // The next family, if there is one whose turn it is. Whoever comes while the picture is being taken comes straight into it, unless it is about to click for the last time: then right afterwards.
  // Nor does any set out so late that everybody else would have to be kept waiting for it to be there.
  const tooLate = LAST_MOMENT.includes(party.stage) || (party.stage === "gathering" && now - party.since > PARTY.waits - PARTY.late);
  if (now >= party.next && !tooLate) {
    const world = COMING.find((one) => party.came[one] === null && ready(one));
    if (world) {
      party.came = { ...party.came, [world]: now };
      // In step with the clock, not with the pictures.
      party.next = Math.max(party.next + (party.stage === "gathering" ? PARTY.hurry : PARTY.every), now);
      events.push({ type: "comes", world });
      // He is told to go and see them all, so it is said only if he may.
      if (!isTaking(party) && haveAllCome(party)) {
        events.push({ type: "all-here" });
        party.idle = Math.min(party.idle, PARTY.itself - PARTY.toSee);
      }
    }
  }

  const enter = (stage: PartyStage, ...told: PartyEvent[]) => {
    Object.assign(party, { stage, since: now, idle: 0 });
    events.push(...told);
  };
  const spent = now - party.since;
  switch (party.stage) {
    case "arrival":
      if (spent >= (hands ? PARTY.arrives.least : PARTY.arrives.most)) {
        party.says = now + PARTY.calls;
        enter("party");
      }
      break;
    case "party": {
      if (party.asked || (party.taken === 0 && party.idle >= PARTY.itself)) {
        Object.assign(party, { asked: false, near: null, gathered: now });
        enter("gathering", { type: "gather" }, { type: "place", ...BESIDE });
        break;
      }
      if (busy) {
        // One at a time: nobody else says anything until he is done, and Quinn waits a moment longer.
        party.says = Math.max(party.says, now + PARTY.after);
        break;
      }
      const near = nextName(party, milo);
      if (near === null) party.near = null;
      else if (near !== party.near && now - party.named >= PARTY.named) {
        Object.assign(party, { near, named: now });
        events.push({ type: "hello", who: near });
      }
      if (party.taken === 0 && now >= party.says && howManyHere(party) >= PARTY.enough) {
        party.says = now + PARTY.again;
        events.push({ type: "calls" });
      }
      break;
    }
    case "gathering":
      if (isGathered(party)) enter("first", { type: "click", n: 1 });
      else if (spent >= PARTY.lasts && before.now - party.since < PARTY.lasts && !haveAllCome(party)) events.push({ type: "last" });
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
      if ((leapOf(party) ?? 1) >= 1) {
        party.from = null;
        enter("smile", { type: "place", ...MIDDLE }, { type: "smile" });
      }
      break;
    case "smile":
      if (spent >= PARTY.smiles && areInPlace(party)) {
        party.taken++;
        party.cheered = now;
        enter("second", { type: "click", n: 2 });
      }
      break;
    case "second":
      if (spent >= PARTY.cheers) enter("end", { type: "end" });
      break;
    case "end":
      break;
    case "leaps":
      if ((leapOf(party) ?? 1) >= 1) {
        party.from = null;
        enter("back", { type: "place", ...PARTY_START });
      }
      break;
    case "back":
      if (spent >= PARTY.back) enter("party");
      break;
  }
  for (const n of begunBetween(party, before.now, now)) events.push({ type: "light", n });
  return { state: party, events };
}

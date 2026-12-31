/**
 * How everybody moves at the party. The families' clouds wait in the sky round
 * about; each comes low over its family's place, or near it, they hop off one after
 * another, and it goes back up with its lanterns. For the photograph everybody
 * leaps to their place on the great cloud, from wherever they are, and back
 * again afterwards.
 *
 * All of it follows from the state of the party alone: where somebody is at a
 * moment does not depend on how often they were drawn before.
 */
import { angleDelta, lerp, smoothstep } from "@/game/core/math";
import type { NpcId, Point2, Point3 } from "@/game/world/types";
import { GUEST_WORLDS, type GuestWorld } from "./cast";
import type { CloudPlace } from "./parade";
import { PARTY, landsAt, leapAt, type PartyState } from "./party";
import { FAMILY_PLACES, GUESTS, PARTY_START, PARTY_WORLD, type Guest } from "./partyPlaces";
import { PHOTO_PLACES, type PhotoPlace } from "./photo";
import { onCloud, seatsOn, type Seat } from "./seats";

/** The room that a cloud takes up with all who sit on it: to every side, below its deck, and from its underside to the tallest head. */
export const CLOUD_ROOM = { wide: 8, under: 2.6, tall: 8 } as const;

/** Where they wait: on an open ring round the party, from the south-west by the north to the south-east, every other one higher up. The tower and the mast stand in its opening. */
const RING = { radius: 45, opens: 2.27, low: 14.4, high: 24 } as const;
/** How high its deck is over the ground while they hop off, over the lanterns and their poles, how long it waits after the last one, how long it goes back up, and how high they hop. */
const OVER = { deck: 7.9, waits: 0.4, back: 2.8, hop: 2.5 } as const;
/**
 * These two families stand on either side of the place where Milo comes in, and their clouds
 * would come down right before the camera behind him: a wall with half a face. So they stop
 * further on, where they are seen whole, and everybody hops off towards him.
 */
const STOPS: { readonly [world in GuestWorld]?: Point2 } = { forest: { x: -8.7, z: 11 }, funfair: { x: 9.8, z: 11 } };
/** Where a family's cloud stops: over the place where they stand, or where it is said. */
export const stopOf = (world: GuestWorld): Point2 => STOPS[world] ?? FAMILY_PLACES[world];
/** From about here, behind Milo as he comes in, a child sees them come down. */
const SEEN_FROM = PARTY_START.z + 11;
/** How a cloud sways up in the sky. */
const SWAY = { up: 0.4, aside: 0.35 } as const;

/** Row by row they leap to the photograph, the last row first; and back again, the front row first. */
const LEAPS = { row: 0.2, back: 0.12, late: 0.1 } as const;
const LAST_ROW = Math.max(...PHOTO_PLACES.map((place) => place.row));

export interface Standing extends Point3 {
  yaw: number;
}

/** Where somebody is, and whether they are still on their cloud, in the air, or have their feet on something. */
export interface Whereabouts extends Standing {
  on: "cloud" | "leap" | "ground";
}

/** Everything about somebody that does not change. */
interface Body {
  home: Standing;
  photo: PhotoPlace;
  /** Whoever has come by cloud, and their seat on it; the airfield's own friends live here. */
  guest: Guest | null;
  seat: Seat | null;
}

const BODIES: ReadonlyMap<string, Body> = new Map(
  PHOTO_PLACES.map((photo) => {
    const { who } = photo;
    const guest = GUESTS.find((one) => one.who.id === who.id) ?? null;
    const seat = who.world === "airfield" ? null : (seatsOn(who.world).find((one) => one.who.id === who.id) ?? null);
    return [who.id, { home: guest ?? PARTY_WORLD.npc(who.id as NpcId), photo, guest, seat }];
  }),
);

/** Until when a family's cloud stays, counted from when it has set out: until everybody is off. */
const STAYS = Object.fromEntries(GUEST_WORLDS.map((world) => [world, PARTY.over + PARTY.apart * (seatsOn(world).length - 1) + OVER.waits])) as Record<GuestWorld, number>;

const flat = (a: Point2, b: Point2): number => Math.hypot(a.x - b.x, a.z - b.z);

function standing(out: Whereabouts, { x, y, z, yaw }: Standing): Whereabouts {
  out.x = x;
  out.y = y;
  out.z = z;
  out.yaw = yaw;
  out.on = "ground";
  return out;
}

/** Whether everybody has been called to the photograph and not yet gone back. */
const isCalled = ({ gathered, left }: PartyState): boolean => gathered > left;

/** Whether a family's cloud comes down to let them off. If they are called to the photograph before it has set out, they leap from where it is. */
function comesDown({ came, gathered, left }: PartyState, world: GuestWorld): boolean {
  const set = came[world];
  if (set === null) return false;
  return set < gathered || (left >= gathered && set >= left);
}

function cloudWhen(party: PartyState, world: GuestWorld, now: number, out: CloudPlace): CloudPlace {
  const i = GUEST_WORLDS.indexOf(world);
  const angle = (i / (GUEST_WORLDS.length - 1) - 0.5) * 2 * RING.opens;
  const [x, z] = [Math.sin(angle) * RING.radius, -Math.cos(angle) * RING.radius];
  const since = comesDown(party, world) ? now - (party.came[world] ?? now) : 0;
  // 0 up in the sky, 1 where they hop off.
  const down = smoothstep(0, PARTY.over, since) - smoothstep(0, OVER.back, since - STAYS[world]);
  const place = stopOf(world);
  const sway = 1 - down;
  const looks = Math.atan2(-x, -z);
  out.x = lerp(x, place.x, down) + Math.sin(now * 0.37 + i * 2.1) * SWAY.aside * sway;
  out.y = lerp(i % 2 === 0 ? RING.low : RING.high, PARTY_START.y + OVER.deck, down) + Math.sin(now * 0.62 + i * 1.3) * SWAY.up * sway;
  out.z = lerp(z, place.z, down) + Math.cos(now * 0.31 + i * 1.7) * SWAY.aside * sway;
  // Its face is to the child as it stops, and so are theirs: from the side it is only something big and smooth.
  out.yaw = looks + angleDelta(looks, Math.atan2(PARTY_START.x - place.x, SEEN_FROM - place.z)) * down;
  out.boat = 1;
  return out;
}

/** Where a family's cloud is. */
export function cloudAt(party: PartyState, world: GuestWorld, out: CloudPlace): CloudPlace {
  return cloudWhen(party, world, party.now, out);
}

const under: CloudPlace = { x: 0, y: 0, z: 0, yaw: 0, boat: 1 };
const from: Whereabouts = { x: 0, y: 0, z: 0, yaw: 0, on: "ground" };

/** Where somebody is or was at a moment, if there were no photograph: on their cloud, on the way down, or at home at the party. */
function waiting(party: PartyState, { home, guest, seat }: Body, now: number, out: Whereabouts): Whereabouts {
  const world = guest?.who.world;
  if (!guest || !seat || !world || world === "airfield") return standing(out, home);
  const lands = comesDown(party, world) ? (landsAt(party, guest) ?? Infinity) : Infinity;
  if (now >= lands) return standing(out, home);
  const hops = lands - PARTY.hop;
  cloudWhen(party, world, Math.min(now, hops), under);
  onCloud(under, seat, out);
  out.on = now <= hops ? "cloud" : "leap";
  if (now <= hops) return out;
  // Up a little, and down through the soft cloud.
  const t = (now - hops) / PARTY.hop;
  out.x = lerp(out.x, home.x, t);
  out.y = lerp(out.y, home.y, t) + OVER.hop * 4 * t * (1 - t);
  out.z = lerp(out.z, home.z, t);
  out.yaw += angleDelta(out.yaw, home.yaw) * t;
  return out;
}

/** When somebody leaps off to the photograph, or null if they are not called there. */
export function leapsAt(party: PartyState, id: string): number | null {
  const body = BODIES.get(id);
  if (!body || !isCalled(party)) return null;
  const world = body.guest?.who.world ?? "airfield";
  const set = world === "airfield" ? -Infinity : party.came[world];
  if (set === null) return null;
  return Math.max(party.gathered + (body.photo.row < 0 ? 0 : (LAST_ROW - body.photo.row) * LEAPS.row), set + LEAPS.late);
}

/** On the leap from one place to the other: they look where they leap, and turn as they land. */
function leaping(start: Standing, to: Standing, t: number, out: Whereabouts): Whereabouts {
  const [turned, faces] = [start.yaw, to.yaw];
  const ahead = Math.atan2(to.x - start.x, to.z - start.z);
  leapAt(start, to, t, out);
  out.on = "leap";
  const off = turned + angleDelta(turned, ahead) * smoothstep(0, 0.25, t);
  out.yaw = off + angleDelta(off, faces) * smoothstep(0.65, 1, t);
  return out;
}

/** Where somebody is, one of the 218 in the picture. */
export function guestAt(party: PartyState, id: string, out: Whereabouts): Whereabouts {
  const body = BODIES.get(id);
  if (!body) throw new Error(`Nobody at the party is called ${id}`);
  const { now, left } = party;
  const { photo, home } = body;
  if (isCalled(party)) {
    const start = leapsAt(party, id);
    if (start === null || now <= start) return waiting(party, body, now, out);
    waiting(party, body, start, from);
    const t = (now - start) / PARTY.leaps(flat(from, photo));
    return t >= 1 ? standing(out, photo) : leaping(from, photo, t, out);
  }
  const world = body.guest?.who.world ?? "airfield";
  const set = world === "airfield" ? -Infinity : party.came[world];
  if (left > -Infinity && set !== null && set < left) {
    const start = left + Math.max(0, photo.row) * LEAPS.back;
    if (now <= start) return standing(out, photo);
    const t = (now - start) / PARTY.leaps(flat(photo, home));
    return t >= 1 ? standing(out, home) : leaping(photo, home, t, out);
  }
  return waiting(party, body, now, out);
}

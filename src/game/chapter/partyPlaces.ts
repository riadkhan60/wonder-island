/**
 * The party at Skylark Airfield: where everybody stands. The great cloud lies
 * across the middle of the runway, and the families stand close round the
 * apron before it, so that Milo is in the middle of them all: each together as
 * on its cloud, in the order in which he has met them, from the first one, on
 * his left as he comes in from the south, up the west side to the great cloud,
 * and from there down the east side.
 * The airfield's own friends are about the apron, and Quinn has put up her
 * camera beside the way to the golden star.
 */
import { AIRFIELD } from "@/game/world/airfield";
import { NPCS, laidGround, type AirfieldFriendId } from "@/game/world/airfield/layout";
import { terrainHeight } from "@/game/world/airfield/terrain";
import { createWorld } from "@/game/world/createWorld";
import type { Point2, Point3, World } from "@/game/world/types";
import { GUEST_WORLDS, HOSTS, type GuestWorld, type Passenger } from "./cast";
import { onTheSteps } from "./photo";
import { seatsOn } from "./seats";
import { sizeOf } from "./sizes";

const { PI } = Math;

/** Where Milo comes in: south of it all, with the great cloud straight ahead. */
export const PARTY_START: Point3 & { yaw: number } = { x: 0, y: terrainHeight(0, 23.5), z: 23.5, yaw: PI };

/** Quinn's camera on its three legs. */
export const QUINNS_CAMERA: Point2 = { x: 1.4, z: 16.6 };
/** Buttercup, home from the sea, with her nose to whoever comes in; and the big carrot cake. */
export const BUTTERCUP_PLACE = { x: -11.4, z: 4, yaw: 0.55 } as const;
export const CAKE = { x: 11.6, z: 3.4, radius: 1.8 } as const;

/** The poles that the lanterns are strung between, from one to the next down each side of the way: they are none of them in the photograph. */
export const LANTERN_POLES: readonly (readonly Point2[])[] = [-1, 1].map((side) => [
  { x: side * 14.4, z: 24 },
  { x: side * 14.4, z: 16 },
  { x: side * 14.4, z: 8 },
  { x: side * 15, z: -0.6 },
]);
/** How high such a pole is, and how thick at its foot. */
export const POLE = { high: 5, radius: 0.2 } as const;
/** Little lamps on the ground on both sides of the way: they lead from where he comes in to the golden star. */
export const WAY_LAMPS: readonly Point2[] = [-1, 1].flatMap((side) => [22, 18, 14, 10, 6, 2].map((z) => ({ x: side * 5.2, z })));

/** The airfield's own friends, on both sides of the way: Suki by the plane, Rufus by the cake, Quinn by her camera. */
const FRIENDS: Readonly<Record<AirfieldFriendId, Point2>> = {
  suki: { x: -7, z: 7.6 },
  amelia: { x: 8.2, z: 20.4 },
  marco: { x: -8.4, z: 19.6 },
  stefan: { x: -9.8, z: 13.8 },
  quinn: { x: 2.6, z: 14.8 },
  yasmin: { x: 9.8, z: 14 },
  rufus: { x: 8, z: 7.6 },
};

export interface FamilyPlace extends Point2 {
  /** Where they look: to the middle of the party. */
  yaw: number;
}

/** In two loose half rings round the painted compass, nine families on either side of the way: the first of them close by it, the others right behind, and some behind Milo where he comes in. */
export const FAMILY_PLACES: Readonly<Record<GuestWorld, FamilyPlace>> = {
  forest: { x: -8.7, z: 23.2, yaw: 2.31 },
  snow: { x: -14, z: 12, yaw: 1.57 },
  beach: { x: -14.8, z: 20, yaw: 1.54 },
  meadow: { x: -11, z: 17.1, yaw: 1.79 },
  valley: { x: -19.8, z: 17.7, yaw: 2.9 },
  savanna: { x: -22.6, z: 11.7, yaw: 1.98 },
  jungle: { x: -16.5, z: 5.9, yaw: 1.36 },
  moon: { x: -19.7, z: 1.1, yaw: 1.24 },
  reef: { x: -20.9, z: -6.8, yaw: 0.22 },
  peaks: { x: 21.5, z: -5, yaw: -1.54 },
  canyon: { x: 23.7, z: 2.5, yaw: -1.53 },
  town: { x: 16.8, z: 3.3, yaw: -1.49 },
  railway: { x: 14.7, z: 12.1, yaw: -1.3 },
  harbour: { x: 24.3, z: 17.3, yaw: -1.67 },
  garden: { x: 21.7, z: 10.5, yaw: -1.02 },
  city: { x: 16.4, z: 19.1, yaw: -2.27 },
  castle: { x: 20.5, z: 25.9, yaw: -2.95 },
  funfair: { x: 9.8, z: 24.9, yaw: -1.86 },
};

/** Somebody at the party, and where they are when nothing calls them away. */
export interface Guest {
  who: Passenger;
  /** The feet or, for a dragonfly, the middle of her. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  flies: boolean;
}

/** The dragonflies are over the heads of their family, one higher than the other. */
const OVER = { x: 2.3, z: 1.9, y: 2.9, step: 0.35 } as const;

/** So much room is left between two of a family, who stand together closer than they sat. */
const CLOSE = 0.06;
/** How far somebody reaches to every side, on the ground. */
const reach = (who: Passenger): number => Math.max(sizeOf(who).wide, sizeOf(who).long * 0.75);

/** How close a family can stand together: as a share of how far apart they sat on their cloud. */
function closeness(world: GuestWorld): number {
  const seats = seatsOn(world).filter((seat) => !seat.flies);
  let share = 0;
  seats.forEach((a, i) => seats.slice(i + 1).forEach((b) => (share = Math.max(share, (reach(a.who) + reach(b.who) + CLOSE) / Math.hypot(a.x - b.x, a.z - b.z)))));
  return Math.min(1, share);
}

function family(world: GuestWorld): Guest[] {
  const { x, z, yaw } = FAMILY_PLACES[world];
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  let flying = 0;
  const close = closeness(world);
  // As they sat on their cloud, but closer together, and all of them on the ground.
  return seatsOn(world).map(({ who, flies, ...seat }): Guest => {
    const [side, ahead] = flies ? [Math.sign(seat.x) * OVER.x, Math.sign(seat.z) * OVER.z] : [seat.x * close, seat.z * close];
    const at = { x: x + side * cos + ahead * sin, z: z - side * sin + ahead * cos };
    return { who, ...at, y: terrainHeight(at.x, at.z) + (flies ? OVER.y + OVER.step * flying++ : 0), yaw: yaw + seat.yaw, flies };
  });
}

/** Suki's gliders are in a row before her, on the side away from the way. */
const GLIDERS = { x: -9.6, z: 10.4, apart: 0.95 } as const;

const gliders: readonly Guest[] = HOSTS.filter((one) => one.kind === "little").map((who, i) => {
  const [x, z] = [GLIDERS.x + (i - 2) * GLIDERS.apart * 0.8, GLIDERS.z - (i - 2) * GLIDERS.apart * 0.6];
  return { who, x, y: terrainHeight(x, z), z, yaw: 0.6, flies: false };
});

/** All who have come, family by family, and Suki's gliders. The airfield's seven friends are drawn where they are, as in every world. */
export const GUESTS: readonly Guest[] = [...GUEST_WORLDS.flatMap(family), ...gliders];

/** How far down the camera looks as he sets out: less than on other days, for the great cloud's face, the lanterns and the clouds with all the families are up there. */
const LOOKS_UP = 0.22;

/** The airfield on the evening of the party: the same island, with its friends about the apron, the great cloud's steps to stand on, and nothing to be found or done that would call Milo away. */
export const PARTY_WORLD: World = createWorld({
  ...AIRFIELD,
  spawn: PARTY_START,
  cameraPitch: LOOKS_UP,
  npcs: NPCS.map((npc) => {
    const at = FRIENDS[npc.id as AirfieldFriendId];
    return { ...npc, ...at, y: terrainHeight(at.x, at.z), yaw: Math.atan2(PARTY_START.x - at.x, PARTY_START.z - at.z) };
  }),
  stars: [],
  hunt: undefined,
  job: { ...AIRFIELD.job, spots: [] },
  mission: { ...AIRFIELD.mission, littleOnes: [], beds: undefined },
  laidGround: (x, z) => Math.max(laidGround(x, z), onTheSteps(x, z)),
});

/** Everybody who says their name when Milo comes up to them: all those, and the airfield's seven friends. */
export const NAMED: readonly Guest[] = [
  ...GUESTS,
  ...HOSTS.filter((one) => one.kind === "friend").map((who): Guest => {
    const { x, y, z, yaw } = PARTY_WORLD.npc(who.id as AirfieldFriendId);
    return { who, x, y, z, yaw, flies: false };
  }),
];

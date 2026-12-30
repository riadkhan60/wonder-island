/**
 * What is seen of a flight with the balloon. Milo hops into the basket, turns
 * round to the child and is carried up, until the veil closes over the two of
 * them. On the next island the balloon comes down with him beside the place
 * where every visit begins; he hops out onto it, and the balloon sails over
 * the trees to its own place, where he will find it when he wants to go on.
 *
 * Pure numbers. Times are in seconds from the ride's beginning, heights in metres.
 */
import { angleDelta, lerp, smoothstep } from "@/game/core/math";
import type { Point3, World } from "@/game/world/types";

/** The balloon's basket as it is drawn: how wide it is at its rim, how high that is, and how high in it he stands. */
export const BASKET = { radius: 0.98, rim: 1.22, stands: 0.5 } as const;

export const RIDE = {
  /** Into the basket and out of it he hops in so many seconds, so high over the straight way there. */
  hop: 0.55,
  over: 1.6,
  /** Beside the balloon he may stand so much higher or lower than it does. */
  reach: 2.4,
  /** Then it begins to rise, faster and faster by so much; and at the last number the veil begins to close. */
  lifts: 0.65,
  pulls: 4.8,
  up: 1.75,
  /** It comes down from so high to hang so close over the ground, so far to the side of where he is set down. */
  from: 7,
  hovers: 0.12,
  aside: 2.1,
  /** Then it is down and he hops out; then he stands on the island; and then the balloon is in its place, having sailed so high over everything on its way. */
  lands: 1.75,
  down: 2.3,
  home: 6.9,
  sails: 5.6,
} as const;

/** The balloon goes up again as soon as he is clear of the rim, then across, and comes straight down on its place: from when to when it does each. */
const AWAY = { up: [RIDE.lands + 0.3, RIDE.lands + 2], across: [RIDE.lands + 0.7, RIDE.home - 1.3], down: [RIDE.home - 2, RIDE.home] } as const;

/** A child who presses to be there has what is left of a ride go by so many times as fast. */
export const HURRY = 3;

export interface BalloonRide {
  way: "up" | "down";
  /** Where on the ground he hops in from; on the way down, where he is set down. */
  place: Point3 & { yaw: number };
  /** Whether it is to be seen, or the veil is before it. On the way down it waits up there until then. */
  seen: boolean;
  hurried: boolean;
}

/** What a ride has to know of the place it is seen at. */
export type BalloonGround = Pick<World, "balloon" | "spawn" | "groundHeight">;

export interface RiderNow extends Point3 {
  yaw: number;
  /** How far up his arms are for joy, from 0 to 1. */
  cheer: number;
  /** How fast he goes up while he hops; nothing while he stands in the basket. */
  hops?: number;
}

export interface RideNow {
  /** The balloon, by the middle of its foot. */
  balloon: Point3;
  /** Milo, by his feet. */
  milo: RiderNow;
  /** What the camera stays by, down there, and how much of the most it looks up after him from there, from 0 to 1. */
  eye: Point3 & { higher: number };
}

/** Whether he can hop in from where he is: from beside it, but not from high over it in the water. */
export const canHopIn = (from: Point3, balloon: Point3): boolean => Math.abs(from.y - balloon.y) <= RIDE.reach;

/** Turns from one way to another. Right about he always turns the same way round, however little the one or the other changes. */
function turned(from: number, to: number, share: number): number {
  const turn = angleDelta(from, to);
  return from + (turn < -2.8 ? turn + Math.PI * 2 : turn) * share;
}

/** One hop: he is high up before he has gone far, and comes down steeply, so that he clears the rim close to it. */
function hopping(from: Point3, to: Point3, share: number): Omit<RiderNow, "yaw"> {
  const along = smoothstep(0, 1, share);
  return {
    x: lerp(from.x, to.x, along),
    y: lerp(from.y, to.y, share) + 4 * RIDE.over * share * (1 - share),
    z: lerp(from.z, to.z, along),
    cheer: 0,
    hops: (to.y - from.y + 4 * RIDE.over * (1 - 2 * share)) / RIDE.hop,
  };
}

const inBasket = ({ x, y, z }: Point3): Point3 => ({ x, y: y + BASKET.stands, z });
/** He waves with both arms as he rides. */
const waving = (t: number): number => 0.85 + 0.15 * Math.sin(t * 9);

/** Where the balloon sets him down from: beside the place where every visit begins, on the side of its own place. */
function besideSpawn({ spawn, balloon, groundHeight }: BalloonGround): Point3 {
  const side = angleDelta(spawn.yaw, Math.atan2(balloon.x - spawn.x, balloon.z - spawn.z)) < 0 ? -1 : 1;
  const across = spawn.yaw + (side * Math.PI) / 2;
  const [x, z] = [spawn.x + Math.sin(across) * RIDE.aside, spawn.z + Math.cos(across) * RIDE.aside];
  return { x, y: groundHeight(x, z) + RIDE.hovers, z };
}

/** He is seen to go up out of the picture of where the balloon stood. */
function rising({ place }: BalloonRide, { balloon: { x, y, z } }: BalloonGround, t: number, facing: number): RideNow {
  const pulled = Math.max(0, t - RIDE.lifts);
  const balloon = { x, y: y + (RIDE.pulls * pulled * pulled) / 2, z };
  const towards = Math.atan2(x - place.x, z - place.z);
  const eye = { x, y, z, higher: smoothstep(0, RIDE.up, t) };
  if (t < RIDE.hop) {
    const share = t / RIDE.hop;
    return { balloon, milo: { ...hopping(place, inBasket(balloon), share), yaw: turned(place.yaw, towards, smoothstep(0, 0.6, share)) }, eye };
  }
  const yaw = turned(towards, facing, smoothstep(RIDE.hop, RIDE.hop + 0.65, t));
  return { balloon, milo: { ...inBasket(balloon), yaw, cheer: smoothstep(RIDE.lifts, RIDE.lifts + 0.4, t) * waving(t) }, eye };
}

/** He comes down into the first picture of the island, which stands still. */
function comingDown({ place }: BalloonRide, ground: BalloonGround, t: number, facing: number): RideNow {
  const { balloon: home } = ground;
  const beside = besideSpawn(ground);
  const eye = { x: place.x, y: place.y, z: place.z, higher: 1 - smoothstep(0.4, RIDE.down, t) };
  if (t <= RIDE.lands) {
    const left = 1 - t / RIDE.lands;
    const balloon = { ...beside, y: beside.y + (RIDE.from - RIDE.hovers) * left * left };
    return { balloon, milo: { ...inBasket(balloon), yaw: facing, cheer: (1 - smoothstep(RIDE.lands - 0.5, RIDE.lands - 0.1, t)) * waving(t) }, eye };
  }
  const way = smoothstep(...AWAY.across, t);
  const high = RIDE.sails * smoothstep(...AWAY.up, t) * (1 - smoothstep(...AWAY.down, t));
  const balloon = { x: lerp(beside.x, home.x, way), y: lerp(beside.y, home.y, way) + high, z: lerp(beside.z, home.z, way) };
  const share = Math.min(1, (t - RIDE.lands) / RIDE.hop);
  return { balloon, milo: { ...hopping(inBasket(beside), place, share), yaw: turned(facing, place.yaw, smoothstep(0, 1, share)) }, eye };
}

/** The ride as it is so many seconds after it began. `facing` is the way he looks when he looks at the child. */
export const rideAt = (ride: BalloonRide, ground: BalloonGround, t: number, facing: number): RideNow => (ride.way === "up" ? rising : comingDown)(ride, ground, t, facing);

/** What there is to be told of a ride: that he hops, and lands; that the balloon lifts off with him; and that it is over, so the veil may close, or he may run off. */
export type RideMoment = "hops" | "lands" | "lifts" | "over";

const MOMENTS: Record<BalloonRide["way"], readonly (readonly [at: number, RideMoment])[]> = {
  up: [
    [0, "hops"],
    [RIDE.hop, "lands"],
    [RIDE.lifts, "lifts"],
    [RIDE.up, "over"],
  ],
  down: [
    [RIDE.lands, "hops"],
    [RIDE.down, "lands"],
    [RIDE.down, "over"],
  ],
};

/** A ride as it goes on from frame to frame, and after it the balloon on its way to its place. */
export interface RideRun {
  ride: BalloonRide | null;
  /** So many seconds of it are over. */
  t: number;
  /** So many of its moments have been told. */
  told: number;
}

export const newRun = (): RideRun => ({ ride: null, t: 0, told: 0 });

/** How fast time goes by on a ride. Once he is on his feet the balloon takes its time. */
function pace(aloft: BalloonRide | null): number {
  if (!aloft) return 1;
  if (aloft.way === "down" && !aloft.seen) return 0;
  return aloft.hurried ? HURRY : 1;
}

/**
 * Takes a ride on by `dt` seconds and says what is to be seen of it now, and
 * what has just happened. `aloft` is the ride he is on, or null once he is on
 * his feet. Null while the balloon stands in its place.
 */
export function runRide(run: RideRun, aloft: BalloonRide | null, ground: BalloonGround, dt: number, facing: number): (RideNow & { moments: RideMoment[] }) | null {
  if (aloft && aloft.place !== run.ride?.place) Object.assign(run, newRun());
  if (aloft) run.ride = aloft;
  const { ride } = run;
  run.t += pace(aloft) * dt;
  // Off its place it is only while he is with it, and on its way there after it has brought him.
  if (!ride || (!aloft && (ride.way === "up" || run.t >= RIDE.home))) {
    run.ride = null;
    return null;
  }
  const moments: RideMoment[] = [];
  const list = MOMENTS[ride.way];
  while (run.told < list.length && run.t >= list[run.told][0]) moments.push(list[run.told++][1]);
  return { ...rideAt(ride, ground, run.t, facing), moments };
}

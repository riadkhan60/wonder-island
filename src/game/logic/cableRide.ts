/**
 * The cable car on Breezy Peaks: two cabins on one cable, one waiting at each
 * station. Milo gets into the one where he stands, and it carries him to the
 * other station while the other cabin passes him going the other way. A ride
 * leaves gently, glides along at an even pace and comes gently to a stop.
 * There is nothing to do on the way but look, and nothing to miss.
 */

export type CableStop = "bottom" | "top";

export interface CableRide {
  /** The station Milo got in at. */
  from: CableStop;
  /** The station the cabin is taking him to. */
  to: CableStop;
  /** The game clock when the cabin left. */
  start: number;
}

interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** How fast a cabin glides along the cable once it is on its way, in metres a second. */
export const CABIN_TOP_SPEED = 5;
/** How long a cabin takes to get up to speed as it leaves, and to slow down as it comes in, in seconds. */
const CABIN_EASE = 2;
/** How quickly a cabin speeds up and slows down. */
const CABIN_ACCEL = CABIN_TOP_SPEED / CABIN_EASE;
/** How close to a station's stop Milo has to stand to get in, along the ground. */
export const CABLE_REACH = 2.2;

export function startCableRide(from: CableStop, now: number): CableRide {
  return { from, to: from === "bottom" ? "top" : "bottom", start: now };
}

function pathLength(path: readonly Point3[]): number {
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    length += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }
  return length;
}

/**
 * How a ride of `length` metres goes: `ease` seconds to speed up to `peak`,
 * then on at that speed, then `ease` seconds to slow down, `time` in all. On a
 * cable too short to reach full speed, the cabin starts slowing down halfway.
 */
function profile(length: number): { ease: number; peak: number; time: number } {
  if (length >= CABIN_TOP_SPEED * CABIN_EASE) {
    return { ease: CABIN_EASE, peak: CABIN_TOP_SPEED, time: length / CABIN_TOP_SPEED + CABIN_EASE };
  }
  const ease = Math.sqrt(length / CABIN_ACCEL);
  return { ease, peak: CABIN_ACCEL * ease, time: 2 * ease };
}

/** How far along the cable the cabin is `t` seconds after it left. */
function distanceAt(t: number, length: number): number {
  const { ease, peak, time } = profile(length);
  if (t <= 0) return 0;
  if (t >= time) return length;
  if (t < ease) return 0.5 * CABIN_ACCEL * t * t;
  if (t > time - ease) {
    const left = time - t;
    return length - 0.5 * CABIN_ACCEL * left * left;
  }
  return 0.5 * peak * ease + peak * (t - ease);
}

/** The point `distance` metres along a path of straight pieces. */
function pointAlong(path: readonly Point3[], distance: number): Point3 {
  let left = distance;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const piece = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (left <= piece || i === path.length - 1) {
      const t = piece > 0 ? Math.min(1, Math.max(0, left / piece)) : 1;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
    }
    left -= piece;
  }
  return { ...path[0] };
}

/** How long a ride along `path` (the cabin's floor, from the bottom station to the top one) takes, in seconds. */
export function rideDuration(path: readonly Point3[]): number {
  return profile(pathLength(path)).time;
}

/**
 * Where the cabin's floor is at `now`, which way it faces (the way it is
 * going, so Milo looks ahead), and how far along the ride it is, from 0 to 1.
 * Before it leaves and once it has arrived, it waits at its station.
 */
export function cabinAt(ride: CableRide, path: readonly Point3[], now: number): Point3 & { yaw: number; along: number } {
  const length = pathLength(path);
  const time = profile(length).time;
  const first = path[0];
  const last = path[path.length - 1];
  const uphill = Math.atan2(last.x - first.x, last.z - first.z);
  const yaw = ride.from === "bottom" ? uphill : Math.atan2(-Math.sin(uphill), -Math.cos(uphill));
  const along = now <= ride.start ? 0 : now >= ride.start + time ? 1 : length > 0 ? distanceAt(now - ride.start, length) / length : 1;
  const p = pointAlong(path, (ride.from === "bottom" ? along : 1 - along) * length);
  return { ...p, yaw, along };
}

/** Whether the cabin has stopped at the other station, so Milo can step out. */
export function rideOver(ride: CableRide, path: readonly Point3[], now: number): boolean {
  return now >= ride.start + rideDuration(path);
}

/** The station whose stop Milo is standing at, close enough to get in, or null. */
export function cableStopNear(
  player: { x: number; z: number },
  car: { bottom: { x: number; z: number }; top: { x: number; z: number } },
): CableStop | null {
  const bottom = Math.hypot(player.x - car.bottom.x, player.z - car.bottom.z);
  const top = Math.hypot(player.x - car.top.x, player.z - car.top.z);
  if (bottom <= CABLE_REACH && bottom <= top) return "bottom";
  if (top <= CABLE_REACH) return "top";
  return null;
}

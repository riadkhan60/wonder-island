/**
 * A ride through the letter tube of Cogwheel City. Milo gets in where the
 * letters do, sits in a little round pod, and is puffed through the glass over
 * the rooftops to the balcony of the tower; or back again. It leaves gently
 * and comes in gently, with a whoosh between, and there is nothing to do on
 * the way but look. Boarding and the rest go as with the cable car.
 */
import { supportHeight } from "@/game/world/city/layout";
import { TUBE_LINE, TUBE_STOPS } from "@/game/world/city/tube";
import type { Point3 } from "@/game/world/types";
import { cableStopNear, type CableRide, type CableStop } from "./cableRide";

/** How long a ride takes, and how much of that goes to getting up to speed, and as much to slowing down. */
export const TUBE_TIME = 12;
const EASE = 2.2;

const pieces = TUBE_LINE.length - 1;
const LENGTH = TUBE_LINE.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - TUBE_LINE[i].x, p.y - TUBE_LINE[i].y, p.z - TUBE_LINE[i].z), 0);
const TOP_SPEED = LENGTH / (TUBE_TIME - EASE);

/** How far a turn is from one yaw to another, by the short way. */
const turn = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * The way Milo looks at each point on the way up: along the tube, seen from
 * above. Where it goes straight up he turns from the way he came to the way
 * he will go; and every bend is taken a little early and a little late.
 */
const YAWS: readonly number[] = (() => {
  const flat = TUBE_LINE.map((_, i) => {
    const [a, b] = [TUBE_LINE[Math.max(0, i - 1)], TUBE_LINE[Math.min(pieces, i + 1)]];
    const [x, y, z] = [b.x - a.x, b.y - a.y, b.z - a.z];
    return Math.hypot(x, z) > 0.4 * Math.hypot(x, y, z) ? Math.atan2(x, z) : null;
  });
  const yaws: number[] = [];
  flat.forEach((yaw, i) => {
    const was = yaws[i - 1];
    if (yaw !== null) return yaws.push(was === undefined ? yaw : was + turn(was, yaw));
    // Straight up: a share of the turn that is to come.
    let next = i;
    while (flat[next] === null) next++;
    return yaws.push(was + turn(was, flat[next]!) / (next - i + 1));
  });
  const wide = 5;
  return yaws.map((_, i) => {
    const near = Math.min(wide, i, pieces - i);
    const some = yaws.slice(i - near, i + near + 1);
    return some.reduce((sum, yaw) => sum + yaw, 0) / some.length;
  });
})();

/** How far along the tube he is, `t` seconds after setting off. */
function farAt(t: number): number {
  if (t <= 0) return 0;
  if (t >= TUBE_TIME) return LENGTH;
  if (t < EASE) return (TOP_SPEED * t * t) / (2 * EASE);
  if (t > TUBE_TIME - EASE) return LENGTH - (TOP_SPEED * (TUBE_TIME - t) ** 2) / (2 * EASE);
  return TOP_SPEED * (t - EASE / 2);
}

/** Where Milo is in the glass at `now`, which way he looks, and how much of the way he has come, from 0 to 1. */
export function tubeAt(ride: CableRide, now: number): { x: number; y: number; z: number; yaw: number; along: number } {
  const along = farAt(now - ride.start) / LENGTH;
  const back = ride.from === "top";
  const at = (back ? 1 - along : along) * pieces;
  const i = Math.min(pieces - 1, Math.floor(at));
  const part = at - i;
  const [a, b] = [TUBE_LINE[i], TUBE_LINE[i + 1]];
  const yaw = YAWS[i] + (YAWS[i + 1] - YAWS[i]) * part + (back ? Math.PI : 0);
  return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, z: a.z + (b.z - a.z) * part, yaw, along };
}

/**
 * The end of the tube Milo is standing at, if any. The one on the tower counts
 * only on its balcony: whoever walks by down below is right under it.
 */
export function tubeStopNear(player: Point3): CableStop | null {
  const near = cableStopNear(player, TUBE_STOPS);
  return near && Math.abs(player.y - supportHeight(TUBE_STOPS[near].x, TUBE_STOPS[near].z)) < 1 ? near : null;
}

/** Whether he has come to the other end. */
export const tubeOver = (ride: CableRide, now: number): boolean => now >= ride.start + TUBE_TIME;

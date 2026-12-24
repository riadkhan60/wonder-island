/**
 * How the camera shows one of the fair's standing games. It always looks due
 * north and a little down, from as near as it can be for everything the game is
 * played with to lie in one part of the screen: beside the cards and buttons
 * where the screen is wide, and between them where it is tall.
 */
import { viewAngle } from "@/game/config/player";
import type { ShotRuntime } from "@/game/state/runtime";
import type { Point3 } from "@/game/world/types";

/** A part of the screen, to the right and up from the middle of it at 0 to its edges at 1. */
export interface Room {
  left: number;
  right: number;
  bottom: number;
  top: number;
}

/** The shapes of screen that a game is laid out for: a wide one, a phone on its side, and one that is higher than it is wide. */
export type Screen = "wide" | "short" | "tall";

/** A screen this low or lower, in pixels, is a phone on its side. */
const SHORT = 496;
export const screenOf = (width: number, height: number): Screen => (width < height ? "tall" : height > SHORT ? "wide" : "short");

/**
 * The part of the screen a game is shown in: beside the column of cards and
 * buttons where the screen is wide, between them where it is tall; or, for what
 * is long, right across under the card, and on a phone held sideways as far as
 * the big button in the corner.
 */
const ROOMS: Record<"beside" | "across", Record<Screen, Room>> = {
  beside: { wide: { left: -0.26, right: 0.86, bottom: -0.95, top: 0.95 }, short: { left: -0.28, right: 0.76, bottom: -0.95, top: 0.95 }, tall: { left: -0.96, right: 0.96, bottom: -0.5, top: 0.3 } },
  across: { wide: { left: -0.96, right: 0.96, bottom: -0.62, top: 0.27 }, short: { left: -0.97, right: 0.8, bottom: -0.52, top: 0.5 }, tall: { left: -0.97, right: 0.97, bottom: -0.5, top: 0.3 } },
};

/** What lies over and under a game on a phone held upright, in pixels: Leave, the plate, the friend's card and two lines of what is said; and the buttons, in one row or in two. */
const LAID_OVER = 236;
const BUTTONS = { 1: 88, 2: 144 } as const;
/** How far down a game may reach there where its buttons are a single row. */
const LOWEST = -0.72;

/** The room for a game on a screen of that shape, which is so many pixels high, with its buttons in so many rows. */
export function roomOn(kind: keyof typeof ROOMS, screen: Screen, height: number, rows: 1 | 2): Room {
  const room = ROOMS[kind][screen];
  if (screen !== "tall") return room;
  // A low phone gives the game what the cards and the buttons leave: they are no smaller there.
  return { ...room, top: Math.min(room.top, 1 - (2 * LAID_OVER) / height), bottom: Math.max(rows === 1 ? LOWEST : room.bottom, (2 * BUTTONS[rows]) / height - 1) };
}

/** How a game is looked at: so far down, in this part of the screen, and from no nearer than this to whatever is nearest. */
export interface Look {
  pitch: number;
  room: Room;
  nearest: number;
}

/** The same shot, but looking another way than north: `way` is the way it looks. */
export function shotTowards(way: number, points: readonly Point3[], look: Look, aspect: number, out: ShotRuntime): ShotRuntime {
  // Everything is turned until that way is north, looked at, and turned back with the camera.
  const [c, s] = [Math.cos(Math.PI - way), Math.sin(Math.PI - way)];
  shotInto(points.map(({ x, y, z }) => ({ x: x * c + z * s, y, z: z * c - x * s })), look, aspect, out);
  const { x, z, lookX, lookZ } = out;
  out.x = x * c - z * s;
  out.z = z * c + x * s;
  out.lookX = lookX * c - lookZ * s;
  out.lookZ = lookZ * c + lookX * s;
  return out;
}

/** The corners of a box: the least a shot has to show for all of it to be seen. */
export function boxOf({ west, east, low, high, north, south }: { west: number; east: number; low: number; high: number; north: number; south: number }): Point3[] {
  return [west, east].flatMap((x) => [low, high].flatMap((y) => [north, south].map((z) => ({ x, y, z }))));
}

/**
 * The shot that shows every one of `points` in its part of the screen, from as
 * near as that can be done.
 *
 * With the way it looks settled, three numbers say where the camera is: how
 * far east, how far up its own screen and how far along its line of sight. A
 * point is in its room when it is no further to a side than the room reaches
 * there for every metre it is ahead of the camera. So every two points say how
 * far forward the camera may come before one leaves by one edge or the other by
 * the edge across from it, and the tightest pair decides. In what room is left
 * the other way the camera takes the middle.
 */
export function shotInto(points: readonly Point3[], { pitch, room, nearest }: Look, aspect: number, out: ShotRuntime): ShotRuntime {
  const level = Math.cos(pitch);
  const down = Math.sin(pitch);
  const tall = Math.tan((viewAngle(aspect) * Math.PI) / 360);
  const wide = tall * aspect;
  const rise = (p: Point3) => p.y * level - p.z * down;
  const ahead = (p: Point3) => -p.y * down - p.z * level;

  let forward = Infinity;
  for (const a of points) {
    forward = Math.min(forward, ahead(a) - nearest);
    for (const b of points) {
      // `a` may not leave to the right, or by the top, nor `b` to the left, or by the bottom.
      forward = Math.min(forward, (b.x - a.x + (room.right * ahead(a) - room.left * ahead(b)) * wide) / ((room.right - room.left) * wide));
      forward = Math.min(forward, (rise(b) - rise(a) + (room.top * ahead(a) - room.bottom * ahead(b)) * tall) / ((room.top - room.bottom) * tall));
    }
  }
  let [west, east, low, high] = [-Infinity, Infinity, -Infinity, Infinity];
  let [near, far] = [Infinity, -Infinity];
  for (const p of points) {
    const before = ahead(p) - forward;
    west = Math.max(west, p.x - room.right * wide * before);
    east = Math.min(east, p.x - room.left * wide * before);
    low = Math.max(low, rise(p) - room.top * tall * before);
    high = Math.min(high, rise(p) - room.bottom * tall * before);
    near = Math.min(near, before);
    far = Math.max(far, before);
  }
  const up = (low + high) / 2;
  out.x = (west + east) / 2;
  out.y = up * level - forward * down;
  out.z = -up * down - forward * level;
  // It looks straight on, as far ahead as the middle of it all is.
  const reach = (near + far) / 2;
  out.lookX = out.x;
  out.lookY = out.y - down * reach;
  out.lookZ = out.z - level * reach;
  return out;
}

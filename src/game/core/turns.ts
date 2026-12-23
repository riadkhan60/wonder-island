/**
 * The way from one place and heading to another for something that cannot turn
 * on the spot: round one bend, straight on, and round another, neither of them
 * tighter than it can turn. Of all such ways it is the shortest.
 *
 * As everywhere in the game a heading of 0 points along z, and turning right
 * makes it less.
 */
import { TAU, wrapAngle } from "./math";

export interface Heading {
  x: number;
  z: number;
  yaw: number;
}

/** To the right, or to the left. */
type Side = 1 | -1;

/** Round a bend, straight on, and round another: each bend with its side and how far round it goes, in radians. */
export interface Turns {
  from: Heading;
  radius: number;
  first: { side: Side; round: number };
  straight: number;
  last: { side: Side; round: number };
  length: number;
}

/** The middle of the bend that somebody goes round to one side. */
function middle(at: Heading, side: Side, radius: number): { x: number; z: number } {
  // The right of a heading is (-cos, sin).
  return { x: at.x - Math.cos(at.yaw) * side * radius, z: at.z + Math.sin(at.yaw) * side * radius };
}

/** How far round it is from one heading to another, going to one side: nothing, or up to a whole circle. */
function round(from: number, to: number, side: Side): number {
  const angle = (side * (from - to)) % TAU;
  const whole = angle < 0 ? angle + TAU : angle;
  // A hair's breadth short of a circle is no turn at all.
  return TAU - whole < 1e-9 ? 0 : whole;
}

/** The way with these two bends, if there is one. */
function wayRound(from: Heading, to: Heading, radius: number, first: Side, last: Side): Turns | null {
  const a = middle(from, first, radius);
  const b = middle(to, last, radius);
  const apart = Math.hypot(b.x - a.x, b.z - a.z);
  let yaw = apart > 1e-9 ? Math.atan2(b.x - a.x, b.z - a.z) : from.yaw;
  let straight = apart;
  if (first !== last) {
    // From one side of the line between the two bends to the other.
    if (apart < 2 * radius) return null;
    straight = Math.sqrt(apart * apart - 4 * radius * radius);
    yaw -= first * Math.asin((2 * radius) / apart);
  }
  const turns = { side: first, round: round(from.yaw, yaw, first) };
  const ends = { side: last, round: round(yaw, to.yaw, last) };
  return { from, radius, first: turns, straight, last: ends, length: (turns.round + ends.round) * radius + straight };
}

const SIDES: readonly (readonly [Side, Side])[] = [
  [1, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
];

/** The shortest way from one heading to another, with so many whole circles more at its beginning. */
export function turnsTo(from: Heading, to: Heading, radius: number, circles = 0): Turns {
  let best: Turns | null = null;
  for (const [first, last] of SIDES) {
    const way = wayRound(from, to, radius, first, last);
    if (way && (!best || way.length < best.length)) best = way;
  }
  // The two ways that turn to the same side both times are always there.
  const way = best!;
  const more = circles * TAU;
  return more === 0 ? way : { ...way, first: { ...way.first, round: way.first.round + more }, length: way.length + more * radius };
}

/** Somebody who has gone so far round a bend. */
function onBend(at: Heading, side: Side, radius: number, far: number): Heading {
  const yaw = at.yaw - (side * far) / radius;
  const { x, z } = middle(at, side, radius);
  return { x: x + Math.cos(yaw) * side * radius, z: z - Math.sin(yaw) * side * radius, yaw };
}

const straightOn = (at: Heading, far: number): Heading => ({ ...at, x: at.x + Math.sin(at.yaw) * far, z: at.z + Math.cos(at.yaw) * far });

/** Where somebody is who has gone so far along the way. Before its beginning and past its end it goes straight on. */
export function alongTurns(turns: Turns, far: number): Heading {
  const { from, radius, first, straight, last } = turns;
  if (far <= 0) return straightOn(from, far);
  const bend = first.round * radius;
  let at = onBend(from, first.side, radius, Math.min(far, bend));
  if (far > bend) {
    at = straightOn(at, Math.min(far - bend, straight));
    const rest = far - bend - straight;
    const end = last.round * radius;
    if (rest > 0) at = straightOn(onBend(at, last.side, radius, Math.min(rest, end)), Math.max(0, rest - end));
  }
  return { ...at, yaw: wrapAngle(at.yaw) };
}

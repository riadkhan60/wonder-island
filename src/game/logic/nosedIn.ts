/**
 * What helps a small child whose vehicle stands nose-in against something.
 *
 * Children of four and five keep Go pressed all the time. Against a stack of
 * tyres, a beach or the edge of deep water the kart, the boat, the digger, the
 * pony and the hover racer would then stand for as long as it is held, for
 * their wheels turn them only while they move. So with Go down, nothing on the
 * brake, and hardly any real movement for a moment, the nose comes gently
 * round to the nearest way that is free, and on it goes.
 *
 * It is never a hand that takes the wheel away: a wheel that is held over says
 * which way the nose comes round, and as soon as the vehicle moves again, or
 * another pedal is pressed, it is left alone. A game in which something is to
 * be touched (a parking bay, the edge of a ditch) asks for it only elsewhere.
 */

export const NOSED = {
  /** Slower than this over the ground, however fast its wheels would like to go, is standing: a little more than the crawl a kart keeps while it is pushed against something, at which it scrapes along a coast. */
  slow: 1.8,
  /** Its pace is taken over about this long: along a coast it goes in little jerks, a step on and three on the spot. */
  over: 0.25,
  /** How long it stands before its nose begins to turn, and how long the turn takes to come up to its full pace. */
  after: 0.35,
  easeIn: 0.3,
  /** How fast the nose turns then, in radians a second. */
  turn: 1.6,
  /** With the way ahead free already the nose turns only at this share of that: enough to work loose from whatever still holds it. */
  freeTurn: 0.2,
  /** The headings that are looked along: so many to a half turn. */
  looks: 12,
  /** Further over than this the wheel says which side to look to first. */
  wheel: 0.15,
} as const;

/** What a vehicle remembers and shows of itself here. */
interface Nosed {
  x: number;
  z: number;
  yaw: number;
  touching: boolean;
  /** How long it has stood against something with only Go held, and its pace meanwhile; not there while it does not. */
  nosed?: Standing;
}

/** To the left, or to the right. */
export type Side = 1 | -1;

/** A vehicle standing nose-in: for how long, how fast it has really been moving just lately, and to which side its nose has begun to come round. */
export interface Standing {
  time: number;
  pace: number;
  side: Side | 0;
}

/** The places near a vehicle, as it could stand on them. */
export interface Room {
  /** The height it would stand at there; NaN where something stands in the way, or the water is too deep. */
  at(x: number, z: number): number;
  /** The height it stands at now, and the tallest step it goes up. */
  y: number;
  climb: number;
}

/** How a vehicle stands nose-in after another moment, in which it `met` something or not: from the first touch, for as long as only Go is held and it hardly moves. */
export function nosedFor(before: Nosed, after: Nosed, met: boolean, pedals: { throttle: number; brake: number }, dt: number): Standing | undefined {
  if (dt <= 0 || pedals.throttle <= 0 || pedals.brake > 0) return undefined;
  const pace = Math.hypot(after.x - before.x, after.z - before.z) / dt;
  const was = before.nosed;
  if (!was) return met && pace < NOSED.slow ? { time: dt, pace, side: 0 } : undefined;
  const lately = was.pace + (pace - was.pace) * Math.min(1, dt / NOSED.over);
  return lately < NOSED.slow ? { time: was.time + dt, pace: lately, side: was.side } : undefined;
}

/** How far on a heading is looked along: closely at first, or a narrow brook or a kerb would slip through between. */
const LOOKS_AT = [0.25, 0.5, 1, 1.5, 2] as const;

/** Whether a heading is free for two metres: room all along it, and no step on it too tall to go up. A bank is no step, though it rises further than one. */
function free(from: Nosed, yaw: number, room: Room): boolean {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  let far = 0;
  let y = room.y;
  for (let i = 0; i < LOOKS_AT.length; i++) {
    const on = LOOKS_AT[i];
    const next = room.at(from.x + sin * on, from.z + cos * on);
    if (!(next - y <= Math.max(room.climb, on - far))) return false;
    y = next;
    far = on;
  }
  return true;
}

/**
 * How far the nearest free heading is from the way it points, more than
 * nothing to the left (which takes the heading up). With a `side`, 1 for the
 * left and -1 for the right, it is the nearest that way round, however far
 * round that is: a nose that changed its mind would never get anywhere.
 */
export function wayRound(at: Nosed, side: Side | 0, room: Room): number {
  const step = Math.PI / NOSED.looks;
  const first = side === 0 ? 1 : side;
  const most = side === 0 ? NOSED.looks : 2 * NOSED.looks - 1;
  for (let k = 1; k <= most; k++) {
    if (free(at, at.yaw + first * k * step, room)) return first * k * step;
    if (side === 0 && free(at, at.yaw - first * k * step, room)) return -first * k * step;
  }
  // Nowhere has room for two metres: it goes on looking about, and slips out where it can.
  return first * step;
}

/** The nose of a standing vehicle turned a moment further round, if it has stood long enough: how far, and what it remembers. The wheel says to which side; without it, it keeps to the side it began with. */
export function noseTurn(at: Nosed, stood: Standing, wheel: number, dt: number, room: Room): { turn: number; stood: Standing } {
  if (stood.time <= NOSED.after) return { turn: 0, stood };
  const most = NOSED.turn * Math.min(1, (stood.time - NOSED.after) / NOSED.easeIn) * (free(at, at.yaw, room) ? NOSED.freeTurn : 1) * dt;
  // The wheel to the left is less than nothing.
  const way = wayRound(at, Math.abs(wheel) > NOSED.wheel ? (wheel < 0 ? 1 : -1) : stood.side, room);
  return { turn: Math.max(-most, Math.min(most, way)), stood: { ...stood, side: way > 0 ? 1 : -1 } };
}

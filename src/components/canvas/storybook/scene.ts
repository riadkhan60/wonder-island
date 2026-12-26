/**
 * How a picture of the storybook is laid out and how it stands up out of the
 * page, in plain numbers: where everything goes round the animal, how far off
 * one looks on from, and how things rise and hop.
 */
import { clamp } from "@/game/core/math";

/** How big something is, and how far up in the air it hangs. */
export interface Measure {
  wide: number;
  high: number;
  deep: number;
  up: number;
}

export interface Spot {
  x: number;
  y: number;
  z: number;
  /** Which way it looks, turned from straight out of the page. */
  yaw: number;
}

// ---------------------------------------------------------------------------
// The hill
// ---------------------------------------------------------------------------

/** The hill everybody stands on: the top of a ball that has been pulled a little wide. */
export const HILL = { radius: 16, wide: 1.25 } as const;

export function groundAt(x: number, z: number): number {
  const { radius, wide } = HILL;
  return radius * (Math.sqrt(Math.max(0, 1 - (x / (radius * wide)) ** 2 - (z / radius) ** 2)) - 1);
}

// ---------------------------------------------------------------------------
// Where everything goes
// ---------------------------------------------------------------------------

/** Where the animal stands, a step in front of the top of the hill, how far it is turned, and how far somebody long is. */
export const ANIMAL = { z: 1.2, yaw: 0.22, aside: 0.75 } as const;
/** A picture is seen at least so wide, where the animal stands. */
export const MOST_WIDE = 8.2;

const BEHIND = { x: 2.95, z: -0.9, yaw: 0.34, wide: 4.2 } as const;
const BESIDE = { z: 0.7, gap: 0.28, least: 1.75, most: 3.1, yaw: 0.42 } as const;
const AT_ITS_FEET = { z: 2.75, x: 1.05, yaw: 0.2 } as const;
const IN_THE_SKY = { z: -1.6, x: 2.5, beside: 1.9 } as const;

/** 0 and 1 are behind the animal, 2 and 3 beside it, on the left and on the right, and 4 is at its feet. */
export type Slot = 0 | 1 | 2 | 3 | 4;

/**
 * Where something goes. `alone`: nothing else stands behind the animal, and
 * something wide has all the room there. `flip` turns the picture round.
 */
export function spotFor(slot: Slot, size: Measure, animal: Measure, { alone, flip }: { alone: boolean; flip: boolean }): Spot {
  const side = slot === 0 || slot === 2 ? -1 : 1;
  const [x, z, yaw] = placed(slot, size, animal, alone);
  const turn = flip ? -side : side;
  return { x: x * turn, y: size.up > 0 ? 0 : groundAt(x, z), z, yaw: yaw * -turn };
}

function placed(slot: Slot, size: Measure, animal: Measure, alone: boolean): readonly [x: number, z: number, yaw: number] {
  if (size.up > 0) return [slot < 2 ? IN_THE_SKY.x : IN_THE_SKY.beside, IN_THE_SKY.z, 0.12];
  if (slot === 4) return [Math.max(AT_ITS_FEET.x, animal.wide * 0.3 + size.wide / 2), AT_ITS_FEET.z, AT_ITS_FEET.yaw];
  if (slot > 1) return [clamp((animal.wide + size.wide) / 2 + BESIDE.gap, BESIDE.least, BESIDE.most), BESIDE.z - size.deep / 2 + 0.4, BESIDE.yaw];
  // Whatever is deep stands further back, so that its front is where the others' are.
  const z = BEHIND.z - size.deep / 2;
  const further = MOST_WIDE / 2 - z * 0.25;
  if (size.wide > BEHIND.wide) return [alone ? clamp(further - size.wide / 2, 0, 1.1) : clamp(further - size.wide * 0.34, 1.6, BEHIND.x), z, alone ? 0.12 : BEHIND.yaw];
  return [BEHIND.x, z, BEHIND.yaw];
}

// ---------------------------------------------------------------------------
// Who looks on
// ---------------------------------------------------------------------------

/** How much the lens takes in from top to bottom, in radians. */
export const CAMERA_ANGLE = (24 * Math.PI) / 180;
const NEAREST = 12.2;
/** What has to be in the picture from left to right, however narrow it is. */
const SEEN = 7.2;

/** Where one looks on from, for a picture so many times as wide as it is high: a narrow one is seen from further off. */
export function cameraFor(aspect: number): { y: number; z: number; lookAt: number } {
  const shape = aspect > 0.4 ? aspect : 0.4;
  const away = Math.max(NEAREST, SEEN / (2 * Math.tan(CAMERA_ANGLE / 2) * shape));
  // The further off, the more there is over everybody's heads and under their feet; the ground can have the smaller share.
  const lookAt = 1.45 + (away - NEAREST) * 0.05;
  return { y: lookAt + away * 0.11, z: away, lookAt };
}

// ---------------------------------------------------------------------------
// How it stands up
// ---------------------------------------------------------------------------

/** How long something takes to stand up, how long after the last one the next begins, and how flat it lies at first. All in seconds and radians. */
export const RISE = { lasts: 0.5, apart: 0.13, flat: 1.45, small: 0.25 } as const;

/** Up out of the page as a paper figure in a pop-up book: from lying flat on its back to a little too far, and straight. */
export function risen(t: number): { turn: number; size: number } {
  if (t >= RISE.lasts) return { turn: 0, size: 1 };
  const p = clamp(t / RISE.lasts, 0, 1);
  const back = 1.6;
  const eased = 1 + (back + 1) * (p - 1) ** 3 + back * (p - 1) ** 2;
  return { turn: -RISE.flat * (1 - eased), size: RISE.small + (1 - RISE.small) * Math.min(1, 1 - (1 - p) ** 3) };
}

/** A hop on the spot: how long it lasts, how high it goes and how far the arms go up. */
export const HOP = { lasts: 0.75, high: 0.62, lift: 2.1, squash: 0.1 } as const;

/** `tall` is how much longer or shorter somebody is than they are when they stand. */
export function hopped(t: number): { y: number; tall: number; lift: number } {
  if (t <= 0 || t >= HOP.lasts) return { y: 0, tall: 1, lift: 0 };
  const p = t / HOP.lasts;
  // Down a little to push off, up and down again, and a soft landing.
  const off = 0.14;
  const on = 0.86;
  const lift = Math.sin(Math.PI * p) ** 0.7 * HOP.lift;
  if (p < off) return { y: 0, tall: 1 - HOP.squash * Math.sin((Math.PI * p) / off), lift };
  if (p > on) return { y: 0, tall: 1 - HOP.squash * Math.sin((Math.PI * (p - on)) / (1 - on)), lift };
  const air = (p - off) / (on - off);
  return { y: HOP.high * 4 * air * (1 - air), tall: 1 + 0.06 * Math.sin(Math.PI * air), lift };
}

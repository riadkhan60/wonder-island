/**
 * The sea life of Sparkle Reef: shoals of little fish, rays gliding round the
 * edge of the reef, a whale far out in the blue and shafts of sunlight on the
 * sand. None of it is in Milo's way and none of it does anything: it is there
 * to make the reef feel alive. Where everything swims is worked out here, so
 * the drawing code only has to put it there.
 */
import type { Point2 } from "../types";
import { terrainHeight } from "./terrain";

/**
 * A swimmer's loop: an oval round a middle, at a height that rises and falls
 * gently twice on every lap.
 */
export interface Loop extends Point2 {
  /** Half the width of the oval along x... */
  radiusX: number;
  /** ...and along z. */
  radiusZ: number;
  /** The middle height of the loop, in world units. */
  height: number;
  /** How far the loop rises above and falls below that height. */
  rise: number;
  /** How fast it goes round, in radians a second: the sign says which way. */
  speed: number;
  /** Where on the loop it is when the reef opens, in radians. */
  start: number;
}

/** Where a swimmer is, and which way it is heading. */
export interface Swimmer {
  x: number;
  y: number;
  z: number;
  /** The turn about y that points a model's +z along the way it is going. */
  heading: number;
  /** How steeply it is climbing (positive) or diving, in radians. */
  pitch: number;
}

/** Where a swimmer on a loop is at a given time, in seconds. */
export function swimAt(loop: Loop, time: number): Swimmer {
  const a = loop.start + time * loop.speed;
  const x = loop.x + loop.radiusX * Math.cos(a);
  const z = loop.z + loop.radiusZ * Math.sin(a);
  const y = loop.height + loop.rise * Math.sin(2 * a);
  // How it is moving, for each radian it goes round.
  const vx = -loop.radiusX * Math.sin(a) * loop.speed;
  const vz = loop.radiusZ * Math.cos(a) * loop.speed;
  const vy = 2 * loop.rise * Math.cos(2 * a) * loop.speed;
  return { x, y, z, heading: Math.atan2(vx, vz), pitch: Math.atan2(vy, Math.hypot(vx, vz)) };
}

/** A shoal of little fish swimming together round a loop. */
export interface ShoalSpec extends Loop {
  id: string;
  /** How many fish swim in it. */
  fish: number;
  /** How far a fish strays from the middle of the shoal. */
  spread: number;
  /** Which of the fish colours the shoal is: see FISH_TINTS. */
  tint: number;
}

/** How many colours the little fish come in. */
export const FISH_TINTS = 4;

/** How long a little fish is, from its nose to the tip of its tail. */
export const FISH_LENGTH = 0.5;

/** A shoal over the sand at (x, z), swimming round at about `above` over the ground under its middle. */
function shoal(id: string, x: number, z: number, radiusX: number, radiusZ: number, above: number, speed: number, start: number, tint: number): ShoalSpec {
  return { id, x, z, radiusX, radiusZ, height: terrainHeight(x, z) + above, rise: 0.5, speed, start, fish: FORMATION.length, spread: 1.3, tint };
}

/**
 * Where each fish swims in its shoal, as [to its right, up, ahead] shares of
 * the room the shoal gives it: a loose ball of fish with one leading.
 */
const FORMATION: readonly (readonly [number, number, number])[] = [
  [0, 0, 0.55],
  [-0.7, 0.2, 0.1],
  [0.7, -0.15, 0.15],
  [-0.25, -0.6, -0.45],
  [0.3, 0.6, -0.35],
  [-0.5, 0.4, -0.7],
  [0.55, -0.45, -0.65],
];

/** How far a fish drifts about its place in the shoal, along each of the three ways. */
const DRIFT = 0.08;

/** Where a fish of a shoal is at a given time, and which way it is heading. */
export function fishAt(shoal: ShoalSpec, index: number, time: number): Swimmer {
  const middle = swimAt(shoal, time);
  const [right, up, ahead] = FORMATION[index % FORMATION.length];
  // Room for the fish's place, its drifting about and half of its length.
  const room = shoal.spread - FISH_LENGTH / 2 - DRIFT * Math.sqrt(3);
  const side = right * room + Math.sin(time * 1.3 + index * 2.1) * DRIFT;
  const lift = up * room + Math.sin(time * 1.1 + index * 1.7) * DRIFT;
  const along = ahead * room + Math.sin(time * 0.9 + index * 2.9) * DRIFT;
  // The fish's own right and ahead, for a model whose nose is along +z.
  const sin = Math.sin(middle.heading);
  const cos = Math.cos(middle.heading);
  return {
    x: middle.x + cos * side + sin * along,
    y: middle.y + lift,
    z: middle.z - sin * side + cos * along,
    // Each beat of its tail swings its body a little.
    heading: middle.heading + 0.14 * Math.sin(time * 7.5 + index * 1.9),
    pitch: middle.pitch,
  };
}

/** The bubbles that stream up out of a vent: how far they rise, and how fast. */
export const VENT_STREAM = { rise: 8.4, speed: 1.8 } as const;

/** A bubble: where its middle is, and its radius. */
export interface Bubble {
  x: number;
  y: number;
  z: number;
  size: number;
}

/**
 * Where the `index`th of `count` bubbles rising from a vent is at a given
 * time: they leave its mouth one after another, swing a little more from
 * side to side the higher they get, grow as they rise and burst near the top.
 */
export function ventBubble(vent: { x: number; y: number; z: number; capHeight: number }, index: number, count: number, time: number): Bubble {
  // A little unevenness, the same every time, so the stream does not look like a ladder.
  const jitter = ((Math.sin(index * 12.9898 + vent.x) * 43758.5453) % 1) * (0.25 / count);
  const lifted = (((time * VENT_STREAM.speed) / VENT_STREAM.rise + (index + 0.5) / count + jitter) % 1 + 1) % 1;
  const swing = 0.15 + 0.35 * lifted;
  const size = (0.08 + 0.17 * lifted) * Math.min(1, lifted / 0.04, (1 - lifted) / 0.06);
  return {
    x: vent.x + Math.sin(time * 2.3 + index * 1.9) * swing,
    y: vent.y + vent.capHeight + 0.15 + lifted * VENT_STREAM.rise,
    z: vent.z + Math.cos(time * 1.9 + index * 2.7) * swing,
    size,
  };
}

/** How a jellyfish bobs: how far it is lifted above its place, and how its bell swells and shrinks as it swims. */
export function jellyBob(index: number, time: number): { lift: number; pulse: number } {
  return { lift: 0.25 * Math.sin(time * 0.8 + index * 1.7), pulse: 1 + 0.07 * Math.sin(time * 2.2 + index * 0.9) };
}

/**
 * The shoals, each in a part of the reef of its own, out of the way of the
 * friends' games and the stars. The first is the biggest, circling the
 * sunken ship from bow to stern.
 */
export const SHOALS: readonly ShoalSpec[] = [
  shoal("shoal-ship", 2, -12.5, 15, 9.6, 6.2, 0.11, 0.4, 0),
  shoal("shoal-middle", 14, 14, 6, 4.5, 5.6, -0.26, 2.1, 1),
  shoal("shoal-west", -30, 0, 5.5, 6.5, 5.6, 0.24, 4.3, 2),
  shoal("shoal-north", 14, -38, 5.5, 4.5, 5.6, -0.27, 1.2, 3),
  shoal("shoal-mound", 34, 46, 5.5, 4.5, 6.6, 0.27, 5.6, 1),
  shoal("shoal-shells", -42, 52, 5, 4, 5.8, -0.28, 3.3, 0),
];

/** A ray gliding round the reef, out over the deep beyond its edge. */
export interface RaySpec extends Loop {
  id: string;
  /** From wing tip to wing tip. */
  span: number;
}

export const RAYS: readonly RaySpec[] = [
  { id: "ray-near", x: 0, z: 0, radiusX: 100, radiusZ: 100, height: 8, rise: 1.2, speed: 0.026, start: 1.1, span: 4.4 },
  { id: "ray-far", x: 0, z: 0, radiusX: 108, radiusZ: 108, height: 10, rise: 1.5, speed: -0.022, start: 4.2, span: 5.2 },
];

/** The whale: a great slow shape far out in the blue, gone round the reef in about five minutes. */
export const WHALE: Loop & { length: number } = { x: 0, z: 0, radiusX: 130, radiusZ: 130, height: 20, rise: 3, speed: -0.021, start: 2.4, length: 20 };

/** Where a shaft of sunlight falls on the sand, and how wide it is there. */
export interface LightShaftSpec extends Point2 {
  width: number;
}

/**
 * Shafts of sunlight slanting down through the water onto open sand, away
 * from the stars (whose beams of light are how a child spots them from far
 * off) and from the friends.
 */
export const LIGHT_SHAFTS: readonly LightShaftSpec[] = [
  { x: -9, z: 22, width: 3.4 },
  { x: 26, z: 16, width: 3 },
  { x: -26, z: 6, width: 3.2 },
  { x: 18, z: -26, width: 3 },
  { x: 44, z: -8, width: 3.2 },
  { x: 12, z: 44, width: 3 },
];

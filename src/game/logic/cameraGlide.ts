/**
 * The camera's way from one shot to the next. It goes round Milo, the short way,
 * while its height and its distance change evenly. In a straight line from the
 * one place to the other it would come close to him, or go right past him, and
 * the picture would whip round in a moment. Where he is not what it looks at,
 * it goes round the place in the middle of the picture that is nearest to him.
 * Over a hill that is in its way it rises gently, from the first moment to the
 * last.
 *
 * Pure numbers, so it can be checked without a renderer.
 */
import { CAMERA } from "@/game/config/player";
import { clamp, lerp, smoothstep, wrapAngle } from "@/game/core/math";
import type { CameraRange, Point3, World } from "@/game/world/types";

/** Where a camera is, and the point it looks at. */
export interface Shot {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

export const GLIDE = {
  /** The picture never turns faster than this, in radians a second: half a turn takes not quite two seconds. */
  most: 2.6,
  /** A glide is at its quickest halfway, and then so many times as quick as on the whole. */
  peak: 1.5,
  /** And where it rises over a hill, it is at its quickest upwards a little earlier, and down again a little later. */
  rising: 3.1,
} as const;

/** One way from shot to shot, as far as it has got. */
export interface Glide {
  /** Where it sets out, and which way the camera looks there, unless that is straight down. */
  readonly from: Readonly<Shot>;
  yaw: number | null;
  /** How long it takes if there is little to turn. */
  readonly seconds: number;
  /** How far round it goes in all: the way that was shorter as it set out, and on round that side when what it goes to moves on. */
  turn: number | null;
  /** How much of its time is gone, from 0 to 1. */
  gone: number;
}

/** Places a camera so far off from a point, looking at it that way and so far down. */
export function orbit(centre: Readonly<Point3>, yaw: number, down: number, far: number, out: Shot): Shot {
  const flat = Math.cos(down) * far;
  out.x = centre.x - Math.sin(yaw) * flat;
  out.y = centre.y + Math.sin(down) * far;
  out.z = centre.z - Math.cos(yaw) * flat;
  out.lookX = centre.x;
  out.lookY = centre.y;
  out.lookZ = centre.z;
  return out;
}

/** How far behind Milo the camera follows him: as a child has zoomed it, or `back` of the way from there to as far off as it goes, from 0 to 1; and farther on a screen that stands upright. */
export function followDistance({ distance, range }: { distance: number; range: Readonly<CameraRange> }, back: number, aspect: number): number {
  return lerp(distance, range.most, back) * (aspect < 1 ? CAMERA.portraitDistance / CAMERA.distance : 1);
}

/** How a camera is turned to what it looks at. From straight above there is no telling which way it looks. */
function bearing({ x, y, z, lookX, lookY, lookZ }: Shot): { yaw: number | null; down: number; far: number } {
  const flat = Math.hypot(lookX - x, lookZ - z);
  const far = Math.hypot(flat, y - lookY);
  return { yaw: flat > far * 0.001 ? Math.atan2(lookX - x, lookZ - z) : null, down: Math.atan2(y - lookY, flat), far };
}

/** No nearer than this share of the way to what a camera looks at does it turn about anything: right before it, it would only turn on the spot. */
const NEAREST = 0.35;

/** The place in the middle of a camera's picture that is nearest to Milo, and how far off it is. */
function about({ x, y, z, lookX, lookY, lookZ }: Shot, milo: Readonly<Point3>, far: number): Point3 & { far: number } {
  const [dx, dy, dz] = [lookX - x, lookY - y, lookZ - z];
  const share = clamp(((milo.x - x) * dx + (milo.y - y) * dy + (milo.z - z) * dz) / (far * far), NEAREST, 1);
  return { x: x + dx * share, y: y + dy * share, z: z + dz * share, far: far * share };
}

/** Sets out from a shot. Whoever asks for less motion gets a cut to the next one. */
export function beginGlide(from: Shot, seconds: number, calm: boolean): Glide {
  return { from: { ...from }, yaw: bearing(from).yaw, seconds, turn: null, gone: calm ? 1 : 0 };
}

type Land = Pick<World, "config" | "groundHeight">;
/** What is under a camera: the ground or the water, whichever is higher. */
const floorOf = ({ config, groundHeight }: Land, x: number, z: number): number => Math.max(groundHeight(x, z), config.seaLevel);

/** How far over the ground a camera keeps, and how far over it the line to what it looks at, at these shares of the way there. */
const OVER = { itself: 0.9, sight: 0.35, at: [0.3, 0.55, 0.8] } as const;
/** At so many places along its way a camera looks out for hills. */
const LOOKOUTS = 64;
/** How much of its rise over a hill a camera has made, so far on its way: all of it halfway, and nothing at either end. */
const risen = (eased: number) => 4 * eased * (1 - eased);

/** Moves the camera on by `dt` seconds towards the shot it goes to, wherever that and Milo are by now. True once it is there. */
export function glideOn(glide: Glide, to: Shot, dt: number, out: Shot, milo: Readonly<Point3>, land: Land): boolean {
  const [start, end] = [bearing(glide.from), bearing(to)];
  const yaw = (glide.yaw ??= end.yaw ?? 0);
  const before = glide.turn ?? 0;
  const turn = (glide.turn = before + (end.yaw === null ? 0 : wrapAngle(end.yaw - yaw - before)));
  const [a, b] = [about(glide.from, milo, start.far), about(to, milo, end.far)];
  const placeAt = (eased: number) => {
    const centre = { x: lerp(a.x, b.x, eased), y: lerp(a.y, b.y, eased), z: lerp(a.z, b.z, eased) };
    return orbit(centre, yaw + turn * eased, lerp(start.down, end.down, eased), lerp(a.far, b.far, eased), out);
  };
  let rise = 0;
  for (let i = 1; i < LOOKOUTS; i++) {
    const { x, y, z } = placeAt(i / LOOKOUTS);
    rise = Math.max(rise, (floorOf(land, x, z) + OVER.itself - y) / risen(i / LOOKOUTS));
  }
  // Worked out anew each time: Milo may only be set down where he is to be seen a moment after it began.
  const { most, peak, rising } = GLIDE;
  const lasts = Math.max(glide.seconds, Math.hypot(peak * turn, peak * (end.down - start.down), (rising * rise) / Math.min(a.far, b.far)) / most);
  glide.gone = Math.min(1, glide.gone + dt / lasts);
  if (glide.gone >= 1) {
    Object.assign(out, to);
    return true;
  }
  const eased = smoothstep(0, 1, glide.gone);
  placeAt(eased).y += rise * risen(eased);
  // It looks as far past the place it goes round as it does in the two shots.
  const past = lerp(start.far, end.far, eased) / bearing(out).far;
  out.lookX = lerp(out.x, out.lookX, past);
  out.lookY = lerp(out.y, out.lookY, past);
  out.lookZ = lerp(out.z, out.lookZ, past);
  return false;
}

/** Lifts a camera so that it never dips into a hill, and can always see what it looks at. */
export function aboveGround(land: Land, shot: Shot): Shot {
  shot.y = Math.max(shot.y, floorOf(land, shot.x, shot.z) + OVER.itself);
  for (const t of OVER.at) {
    const needed = floorOf(land, lerp(shot.x, shot.lookX, t), lerp(shot.z, shot.lookZ, t)) + OVER.sight - lerp(shot.y, shot.lookY, t);
    if (needed > 0) shot.y += needed / (1 - t);
  }
  return shot;
}

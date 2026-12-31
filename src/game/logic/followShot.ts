/**
 * What the camera does of its own accord while it follows Milo: how it takes
 * his hops, how it shows a child who calls him home the way he comes, and
 * where it looks on a screen that stands upright. Pure numbers.
 */
import { clamp, angleDelta, expDamp } from "@/game/core/math";

export const FOLLOW = {
  /** In the air Milo leaves the height the camera keeps by so much, up or down, before it comes after him. */
  leaves: 2.2,
  /** Coming towards the child, so much further ahead of him is looked, and so far does the camera step back. */
  ahead: 3,
  back: 2,
  /** How quickly it looks ahead, and back again as he stops: most of it in 0.6 s. */
  eases: 4,
  /** On an upright screen it looks so much higher, in radians: the near ground is one empty colour. */
  higher: 0.1,
  /** From the first look at an island to the usual view: it begins once Milo is so far from where he landed, and is soft enough not to be noticed. */
  leavesFirstLook: 4,
  settles: 0.8,
  /** And after the balloon that takes Milo along so much higher still. */
  aloft: 0.26,
} as const;

/**
 * The height the camera follows, given the one it followed before. On the
 * ground it is Milo's own. In the air it stays, so that he is seen to rise and
 * the island does not nod with every hop; only where he flies high or falls
 * far does it come along, a hop's height behind.
 */
export function heightToFollow(before: number, feet: number, inTheAir: boolean): number {
  return inTheAir ? clamp(before, feet - FOLLOW.leaves, feet + FOLLOW.leaves) : feet;
}

/** How much Milo comes towards the camera, from 0 to 1: by the way he goes, and by his pace. `yaw` is the way the camera looks. */
export function comesHome(yaw: number, goes: number, pace: number): number {
  return clamp(-Math.cos(angleDelta(yaw, goes)), 0, 1) * clamp(pace, 0, 1);
}

/** How far over Milo the camera looks besides, `far` from him, on a screen `aspect` times as wide as it is tall: nothing on one that lies on its side. */
export function looksOver(aspect: number, far: number): number {
  return Math.tan(FOLLOW.higher) * far * clamp((1 - aspect) / 0.4, 0, 1);
}

/** How far down it looks a moment later, on its way from the first look at an island to the usual view. There it is once they are the same. */
export function settlesTo(pitch: number, usual: number, dt: number): number {
  const next = expDamp(pitch, usual, FOLLOW.settles, dt);
  return Math.abs(next - usual) < 0.002 ? usual : next;
}

/** How far over Milo the camera looks to see him up in the balloon, `far` from him: `share` of the most it does, from 0 to 1. */
export const looksUp = (share: number, far: number): number => Math.tan(FOLLOW.aloft) * far * share;

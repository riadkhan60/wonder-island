/**
 * The plain shapes that stop Milo among a world's landmarks: upright drums
 * and blocks, each standing on the ground where its landmark stands and
 * reaching a little way down into it, so that nothing has a gap under it on a
 * slope. A world works out its own list of them, away from the drawing, so
 * that tests can walk round every one (see SolidBodies for the colliders).
 */
import type { Point3 } from "@/game/world/types";

/** How far everything solid reaches down into the ground, so nothing has a gap under it on a slope. */
export const FOOT = 0.3;

interface Body {
  /** The landmark it belongs to. */
  of: string;
  x: number;
  /** The height of its middle. */
  y: number;
  z: number;
  /** Half its height. */
  half: number;
}

/** An upright drum. */
export interface Drum extends Body {
  shape: "drum";
  radius: number;
}

/** A block, turned about its upright middle line the way its landmark looks. */
export interface Block extends Body {
  shape: "block";
  /** Half its size across the way it looks, and half its size along it. */
  halfWide: number;
  halfDeep: number;
  yaw: number;
}

export type Solid = Drum | Block;

/** Somewhere a landmark stands, and the way it looks. */
export type Place = Point3 & { yaw: number };

/** A drum that stands at a place: from `foot` under it up to `height` over it. */
export function drum(of: string, at: Point3, radius: number, height: number, foot = FOOT): Drum {
  return { shape: "drum", of, x: at.x, y: at.y + (height - foot) / 2, z: at.z, radius, half: (height + foot) / 2 };
}

/** A point given in a landmark's own frame (across it, and out the way it looks), on the map. */
export function beside(place: Place, across: number, out: number): Point3 {
  const sin = Math.sin(place.yaw);
  const cos = Math.cos(place.yaw);
  return { x: place.x + across * cos + out * sin, y: place.y, z: place.z - across * sin + out * cos };
}

/** A block that stands on a landmark and is turned with it: its middle in the landmark's own frame, half its width and depth, and how high it stands. */
export function block(of: string, place: Place, across: number, out: number, halfWide: number, halfDeep: number, height: number): Block {
  const middle = beside(place, across, out);
  return { shape: "block", of, x: middle.x, y: place.y + (height - FOOT) / 2, z: middle.z, halfWide, halfDeep, half: (height + FOOT) / 2, yaw: place.yaw };
}

/** The corners of a block's patch of ground and the middles of its sides, as shares of half its width and half its depth. */
const EDGE: readonly (readonly [across: number, out: number])[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
];

/** A block lying on sloping ground, turned the way its place looks: its foot goes down past the lowest ground under its corners and the middles of its sides, and its top stands `height` over its place. */
export function bedded(of: string, place: Place, halfWide: number, halfDeep: number, height: number, heightAt: (x: number, z: number) => number): Block {
  let lowest = place.y;
  for (const [across, out] of EDGE) {
    const p = beside(place, across * halfWide, out * halfDeep);
    lowest = Math.min(lowest, heightAt(p.x, p.z));
  }
  const foot = place.y - lowest + FOOT;
  return { shape: "block", of, x: place.x, y: place.y + (height - foot) / 2, z: place.z, halfWide, halfDeep, half: (height + foot) / 2, yaw: place.yaw };
}

/** How many points round its edge a post looks for the lowest ground under it. */
const ROUND = 24;

/** A post on sloping ground: its foot goes down past the lowest ground anywhere round its edge. */
export function rooted(of: string, at: Point3, radius: number, height: number, heightAt: (x: number, z: number) => number): Drum {
  let lowest = at.y;
  for (let k = 0; k < ROUND; k++) {
    const angle = (k / ROUND) * Math.PI * 2;
    lowest = Math.min(lowest, heightAt(at.x + Math.cos(angle) * radius, at.z + Math.sin(angle) * radius));
  }
  return drum(of, at, radius, height, at.y - lowest + FOOT);
}

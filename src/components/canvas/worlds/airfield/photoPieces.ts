/** What Photo Flight is played with: the frame on the ground, a corner for each of its four, the light in it as the shutter opens, and how they are drawn so that nothing on the island hides them. */
import * as THREE from "three";
import { BASE_HEIGHT } from "@/game/world/airfield/terrain";
import type { Point2, Point3 } from "@/game/world/types";
import { disc, merge, paint } from "../../lib/geometry";
import { PAINT } from "./palette";

type Geo = THREE.BufferGeometry;

/** A corner of the frame: how long its two arms are and half as wide as they are, with a dark rim round them. */
export const CORNER = { arm: 3, half: 0.3, rim: 0.2 } as const;
/** The white lies so much over the dark. */
const OVER = 0.05;

/** The corner in the north-west: its arms go east and south from there. */
export function buildCorner(): Geo {
  const { arm, half, rim } = CORNER;
  const layer = (wide: number, y: number, colour: string) => {
    const strip = (east: number, south: number) => new THREE.PlaneGeometry(east, south).rotateX(-Math.PI / 2).deleteAttribute("uv");
    return paint(
      merge([
        paint(strip(arm, wide * 2).translate(arm / 2, y, 0), colour),
        paint(strip(wide * 2, arm).translate(0, y, arm / 2), colour),
        ...[[0, 0], [arm, 0], [0, arm]].map(([x, z]) => paint(disc(wide, 12).translate(x, y, z), colour)),
      ]),
      colour,
    );
  };
  return merge([layer(half + rim, 0, PAINT.navy), layer(half, OVER, PAINT.white)]);
}

/** How the corner is turned to be each of the four, and where in the square that one is: -1 in the west and in the north, 1 in the east and in the south. */
const TURNS = [
  { yaw: 0, east: -1, south: -1 },
  { yaw: -Math.PI / 2, east: 1, south: -1 },
  { yaw: Math.PI, east: 1, south: 1 },
  { yaw: Math.PI / 2, east: -1, south: 1 },
] as const;
export const cornerTurn = (i: number): { yaw: number; east: number; south: number } => TURNS[i];

/** What lights up in the frame: a white square from -1 to 1. */
export const buildSheet = (): Geo => paint(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2).deleteAttribute("uv"), "#ffffff");

/** So high the frame is drawn: over the tower and the masts, and under Buttercup. While the eye is still low, on its way up from behind Milo, it is drawn no more than this share of the way up to it. */
export const LIFTED = 24.8;
const MOST = 0.6;

/** Where to draw something flat that is to lie on the ground at a place: so high up on the way from there to the eye that nothing hides it, and as much smaller, so that it is seen just where it would be down there. */
export function lifted(eye: Point3, at: Point2, out: Point3 & { size: number }): Point3 & { size: number } {
  const up = Math.min(LIFTED - BASE_HEIGHT, (eye.y - BASE_HEIGHT) * MOST);
  const share = 1 - up / (eye.y - BASE_HEIGHT);
  out.x = eye.x + (at.x - eye.x) * share;
  out.y = BASE_HEIGHT + up;
  out.z = eye.z + (at.z - eye.z) * share;
  out.size = share;
  return out;
}

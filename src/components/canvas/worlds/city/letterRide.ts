/**
 * Milo's way through the letter tube: the little round pod he sits in, how he
 * hops into it and out of it again, where the camera flies beside him, and
 * the letters that go through the glass when nobody rides. Where the pod is at
 * any moment comes from the rules of the ride (`logic/letterTube.ts`).
 */
import * as THREE from "three";
import { clamp, lerp, smoothstep } from "@/game/core/math";
import type { CableRide } from "@/game/logic/cableRide";
import { TUBE_TIME, tubeAt } from "@/game/logic/letterTube";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { supportHeight } from "@/game/world/city/layout";
import { TUBE_LINE, TUBE_STOPS } from "@/game/world/city/tube";
import type { Point3 } from "@/game/world/types";
import { at, box, cylinder, disc, merge, paint, paintFaces, part, rod, torus, turned, twoSided, type Triangle } from "../../lib/geometry";
import type { Geo } from "./kit";
import { BRASS, ENAMEL } from "./palette";

/**
 * The pod, its middle in the middle of the tube: how far it reaches, how far
 * under the middle he sits and how far behind it, how high its rim is, and
 * where his paw is on the bar (across, up and out from his seat).
 */
export const POD = { reach: 0.97, seat: -0.84, back: -0.1, rim: -0.24, bar: [0.3, 0.42, 0.44] } as const;

/** How long his hop into the pod takes, and the one out of it again. */
export const HOP = 0.42;

/** A round red bowl with a yellow band, a soft pale lining and a round red rim, a cushion in it, a bar to hold, and a letter on its nose. It looks towards +z. */
export function buildPod(): Geo {
  const { reach, seat, back, rim, bar } = POD;
  const round = (y: number, r: number) => Math.sqrt(Math.max(0, r * r - y * y));
  const outside = [-reach, -0.86, -0.62, -0.42, rim].map((y) => [Math.max(0.01, round(y, reach)), y] as const);
  const inside = [rim, -0.5, -0.76, seat - 0.02].map((y) => [round(y, reach - 0.06), y] as const);
  const [bx, by, bz] = [bar[0] + 0.12, seat + bar[1], back + bar[2]];
  const wall = round(by, reach - 0.05);
  const front = Math.sqrt(reach * reach - 0.3 * 0.3);
  return merge([
    paintFaces(turned(outside, 14), (p) => (p.y > -0.62 && p.y < -0.42 ? ENAMEL.yellow : ENAMEL.red)),
    paint(turned(inside, 14), "#fbe3b4"),
    part(torus(round(rim, reach - 0.04), 0.045, 14, 4), ENAMEL.red, { p: [0, rim, 0], r: [Math.PI / 2, 0, 0] }),
    part(cylinder(round(seat, reach - 0.06), round(seat, reach - 0.06), 0.03, 14), ENAMEL.teal, { p: [0, seat - 0.015, 0] }),
    paint(rod([-Math.min(wall, bx + 0.3), by, bz], [Math.min(wall, bx + 0.3), by, bz], 0.03, 5), BRASS.light),
    // The letter: cream, with a flap and a red seal, on the red of its nose.
    ...[at(box(0.36, 0.24, 0.03), { p: [0, 0, 0] })].map((g) => at(paint(g, ENAMEL.cream), { r: [0.32, 0, 0], p: [0, -0.31, front - 0.03] })),
    at(part(disc(0.045, 7).rotateX(Math.PI / 2), ENAMEL.red, { p: [0, 0, 0.018] }), { r: [0.32, 0, 0], p: [0, -0.31, front - 0.03] }),
  ]);
}

const FIRST = TUBE_LINE[0];
const LAST = TUBE_LINE[TUBE_LINE.length - 1];

/** Where the empty pod waits: in the mouth of the tube at the end nearer to `player`, ready to set off. */
export function podHome(player: { x: number; z: number }): { x: number; y: number; z: number; yaw: number } {
  const away = (end: Point3) => Math.hypot(end.x - player.x, end.z - player.z);
  const from = away(FIRST) <= away(LAST) ? "bottom" : "top";
  return tubeAt({ from, to: from === "bottom" ? "top" : "bottom", start: 0 }, 0);
}

const turnBetween = (from: number, to: number, share: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;

/** Milo on his ride: a hop from where he stood into the pod, a seat in it all the way, and a hop out to where he is set down. */
export function carryInPod(ride: CableRide, now: number, stood: Point3 & { yaw: number }, out: CarryRuntime): CarryRuntime {
  const t = now - ride.start;
  const pod = tubeAt(ride, now);
  const down = TUBE_STOPS[ride.to];
  const [inside, outside] = [clamp(t / HOP, 0, 1), clamp((t - TUBE_TIME + HOP) / HOP, 0, 1)];
  const [into, off] = [smoothstep(0, 1, inside), smoothstep(0, 1, outside)];
  const place = (from: number, seat: number, to: number) => lerp(lerp(from, seat, into), to, off);
  out.x = place(stood.x, pod.x + Math.sin(pod.yaw) * POD.back, down.x);
  out.z = place(stood.z, pod.z + Math.cos(pod.yaw) * POD.back, down.z);
  out.y = place(stood.y, pod.y + POD.seat, supportHeight(down.x, down.z)) + 0.1 * (Math.sin(inside * Math.PI) + Math.sin(outside * Math.PI));
  out.yaw = turnBetween(turnBetween(stood.yaw, pod.yaw, into), down.yaw, off);
  out.pitch = out.roll = out.steer = 0;
  out.pose = t < HOP * 0.6 || t > TUBE_TIME - HOP * 0.6 ? "stand" : "sit";
  out.speed = 12 * clamp(Math.min(t, TUBE_TIME - t) / 2.2, 0, 1);
  for (const [i, side] of [[0, -1], [1, 1]] as const) {
    out.grips[i][0] = side * POD.bar[0];
    out.grips[i][1] = POD.bar[1];
    out.grips[i][2] = POD.bar[2];
  }
  return out;
}

// ---------------------------------------------------------------------------
// The camera
// ---------------------------------------------------------------------------

/** How far behind the pod the camera flies, how far above and to the side of it, and how far ahead of it and below it the camera looks. */
const VIEW = { back: 7.4, up: 3, aside: 2.6, ahead: 2.4, under: 0.3 } as const;

/**
 * The way the camera looks at each piece of the tube: to where the tube will
 * be a good way further on, seen from above, and smoothed over a long stretch,
 * so that it swings round slowly however the glass bends. Straight up out of
 * the Letter House it already looks the way the pod will go.
 */
function views(line: readonly Point3[]): number[] {
  const far = 13;
  const ways: number[] = [];
  line.forEach((p, i) => {
    let to = i;
    while (to < line.length - 1 && Math.hypot(line[to].x - p.x, line[to].z - p.z) < far) to++;
    const reached = Math.hypot(line[to].x - p.x, line[to].z - p.z) >= far;
    const way = reached ? Math.atan2(line[to].x - p.x, line[to].z - p.z) : ways[i - 1];
    ways.push(i === 0 ? way : turnBetween(ways[i - 1], way, 1));
  });
  const wide = 16;
  return ways.map((_, i) => {
    const some = ways.slice(Math.max(0, i - wide), i + wide + 1);
    return some.reduce((sum, way) => sum + way, 0) / some.length;
  });
}
const UP = views(TUBE_LINE);
const DOWN = views([...TUBE_LINE].reverse());

/** Where the camera is on the ride at `now`, and what it looks at. On a screen that stands upright it flies further off. */
export function tubeShot(ride: CableRide, now: number, aspect: number, out: ShotRuntime): ShotRuntime {
  const pod = tubeAt(ride, now);
  const ways = ride.from === "bottom" ? UP : DOWN;
  const piece = pod.along * (ways.length - 1);
  const i = Math.min(ways.length - 2, Math.floor(piece));
  const way = lerp(ways[i], ways[i + 1], piece - i);
  const [sin, cos] = [Math.sin(way), Math.cos(way)];
  const far = aspect < 1 ? 1.25 : 1;
  out.x = pod.x - sin * VIEW.back * far - cos * VIEW.aside * far;
  out.y = pod.y + VIEW.up * far;
  out.z = pod.z - cos * VIEW.back * far + sin * VIEW.aside * far;
  out.lookX = pod.x + sin * VIEW.ahead;
  out.lookY = pod.y - VIEW.under;
  out.lookZ = pod.z + cos * VIEW.ahead;
  return out;
}

// ---------------------------------------------------------------------------
// The letters
// ---------------------------------------------------------------------------

/** How many letters are on their way through the tube at once, and how fast they fly. */
export const LETTERS = 5;
const LETTER_SPEED = 6;

const pieces = TUBE_LINE.length - 1;
const LENGTH = TUBE_LINE.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - TUBE_LINE[i].x, p.y - TUBE_LINE[i].y, p.z - TUBE_LINE[i].z), 0);

/** A letter, lying along z: a cream envelope with its flap and a seal, on both sides. */
export function buildLetter(): Geo {
  const [w, h, d] = [1.0, 0.68, 0.08];
  return merge([
    paint(box(w, h, d), ENAMEL.cream),
    ...[1, -1].flatMap((side) => {
      const z = side * (d / 2 + 0.006);
      return [
        paint(twoSided([[[-w / 2, h / 2, z], [w / 2, h / 2, z], [0, -h * 0.08, z]]] as Triangle[], "each"), "#e2cda2"),
        part(disc(0.1, 7).rotateX((side * Math.PI) / 2), ENAMEL.red, { p: [0, -h * 0.06, z * 1.2] }),
      ];
    }),
  ]);
}

/** Puts one of the letters where it is at a moment, on its way up to the tower. It comes out of nothing at one end and goes into nothing at the other. */
export function letterAt(index: number, seconds: number, object: THREE.Object3D): void {
  const along = ((seconds * LETTER_SPEED) / LENGTH + index / LETTERS) % 1;
  const at = along * pieces;
  const i = Math.min(pieces - 1, Math.floor(at));
  const [a, b] = [TUBE_LINE[i], TUBE_LINE[i + 1]];
  const part = at - i;
  object.position.set(a.x + (b.x - a.x) * part, a.y + (b.y - a.y) * part, a.z + (b.z - a.z) * part);
  object.rotation.set(0, seconds * 0.7 + index * 2, Math.sin(seconds * 0.9 + index) * 0.4);
  object.scale.setScalar(clamp((Math.min(along, 1 - along) * LENGTH) / 1.6, 0.001, 1));
}

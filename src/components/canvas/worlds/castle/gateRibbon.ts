/**
 * The ribbon that is tied across the way into the hedge maze for as long as
 * one of the games on Domino's back is on, with little flags along it and a
 * bow at either end. The course goes by just outside, and neither game has
 * anything to do in there; between the games the way in is open.
 */
import * as THREE from "three";
import { activityPony, type ActivityGame } from "@/game/logic/activities";
import { MAZE_GATE, MAZE_HEDGE, supportHeight } from "@/game/world/castle/layout";
import { at, madeOf, merge, paint, sheet, twoSided, type Vec3 } from "../../lib/geometry";
import { CLOTH } from "./palette";

/** In metres: how high it is tied and how far it dips in the middle, how wide the ribbon is, and the flags on it. */
const RIBBON = { tied: 0.88, dips: 0.12, wide: 0.13, flags: 9, flagWide: 0.23, flagLong: 0.27, pieces: 14 } as const;
const FLAGS = [CLOTH.gold, CLOTH.cream, CLOTH.rose] as const;

/** Whether the maze is closed: while Milo plays a game on Domino's back. */
export const isMazeClosed = (game: ActivityGame | null | undefined): boolean => !!game && activityPony(game) !== null;

/** Where it hangs: the middle of the way in, on the ground, and turned to lie along it. */
export function gateRibbonPlace(): { x: number; y: number; z: number; yaw: number } {
  const { ax, az, bx, bz } = MAZE_GATE;
  const [x, z] = [(ax + bx) / 2, (az + bz) / 2];
  return { x, y: supportHeight(x, z), z, yaw: Math.atan2(-(bz - az), bx - ax) };
}

/** The ribbon along x, from one hedge into the other, about the middle of the way in and with the ground at nought. */
export function buildGateRibbon(): THREE.BufferGeometry {
  const half = Math.hypot(MAZE_GATE.bx - MAZE_GATE.ax, MAZE_GATE.bz - MAZE_GATE.az) / 2 - MAZE_HEDGE.thick / 4;
  const heightAt = (x: number) => RIBBON.tied - RIBBON.dips * (1 - (x / half) ** 2);
  const along = Array.from({ length: RIBBON.pieces + 1 }, (_, i) => half * ((2 * i) / RIBBON.pieces - 1));
  const edge = (up: number) => along.map((x): Vec3 => [x, heightAt(x) + up, 0]);
  const parts = [paint(sheet([edge(RIBBON.wide / 2), edge(-RIBBON.wide / 2)], "each"), CLOTH.plum)];
  // The flags hang from its lower edge, over the open part of the way.
  const open = half - MAZE_HEDGE.thick / 2;
  for (let i = 0; i < RIBBON.flags; i++) {
    const x = open * ((2 * (i + 0.5)) / RIBBON.flags - 1);
    const y = heightAt(x) - RIBBON.wide / 2;
    const flag: [Vec3, Vec3, Vec3] = [[x - RIBBON.flagWide / 2, y, 0], [x, y - RIBBON.flagLong, 0], [x + RIBBON.flagWide / 2, y, 0]];
    parts.push(paint(twoSided([flag], "each"), FLAGS[i % FLAGS.length]));
  }
  // The bows, one on either side of each hedge's end.
  for (const x of [-open, open]) for (const z of [-0.05, 0.05]) parts.push(at(bow(), { p: [x, heightAt(x), z] }));
  return madeOf(merge(parts), "cloth");
}

/** A bow in gold: two loops and two tails, from a knot at the origin. */
function bow(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const loop: Vec3[] = [[0, 0, 0], [side * 0.11, 0.1, 0], [side * 0.2, 0.06, 0], [side * 0.19, -0.04, 0], [side * 0.1, -0.05, 0]];
    parts.push(paint(twoSided([[loop[0], loop[1], loop[2]], [loop[0], loop[2], loop[3]], [loop[0], loop[3], loop[4]]], "each"), CLOTH.gold));
    parts.push(paint(twoSided([[[0, 0, 0], [side * 0.05, -0.24, 0], [side * 0.14, -0.2, 0]]], "each"), CLOTH.gold));
  }
  return merge(parts);
}

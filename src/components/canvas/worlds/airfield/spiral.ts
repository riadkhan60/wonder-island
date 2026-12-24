/**
 * The hedge that is clipped in a spiral, in the west: a little walk with a
 * middle to find for whoever goes on foot, and a pattern to look down on from
 * a plane. No React in here: only its shape, and what stops Milo at it.
 */
import { SPIRAL_HEDGE } from "@/game/world/airfield/layout";
import type { Point2, Point3 } from "@/game/world/types";
import { ball, faceted, merge, paint, skin, type Vec3 } from "../../lib/geometry";
import { block, drum, type Solid } from "../../lib/solids";
import { dapple, roughen } from "./hedges";
import type { Geo } from "./kit";
import { HEDGE } from "./palette";

/** Every second post of the hedge is a bend of it: more would not make it any rounder to look at. */
const BENDS = SPIRAL_HEDGE.filter((_, i) => i % 2 === 0);
const { radius: HALF, height: HIGH } = SPIRAL_HEDGE[0];
/** The two sides and the round top of the hedge, across it: how far to the side, and how high. */
const SECTION = [[HALF, -0.15], [HALF, HIGH - 0.17], [HALF * 0.55, HIGH], [-HALF * 0.55, HIGH], [-HALF, HIGH - 0.17], [-HALF, -0.15]] as const;
/** The ball that is clipped at either end. */
const BALL = { radius: 0.44, up: HIGH + 0.28 } as const;

/** Which way the hedge goes at one of its bends. */
function wayAt(i: number): Point2 {
  const [a, b] = [BENDS[Math.max(0, i - 1)], BENDS[Math.min(BENDS.length - 1, i + 1)]];
  const long = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: (b.x - a.x) / long, z: (b.z - a.z) / long };
}

/** The hedge where it stands, in one piece. */
export function buildSpiral(): Geo {
  const ends = [BENDS[0], BENDS[BENDS.length - 1]];
  const rows = BENDS.map((post, i): Vec3[] => {
    const way = wayAt(i);
    return SECTION.map(([aside, up]) => [post.x - way.z * aside, post.y + up, post.z + way.x * aside]);
  });
  const sides = SECTION.slice(1).map((_, k) => skin(rows.map((row): [Vec3, Vec3] => [row[k], row[k + 1]]), false));
  // The two ends, flat across.
  const caps = [rows[0], [...rows[rows.length - 1]].reverse()].flatMap((row) => [skin([[row[0], row[5]], [row[1], row[4]], [row[2], row[3]]], false)]);
  const green = [...sides, ...caps].map((shape) => paint(shape, HEDGE.leaf));
  const balls = ends.map((post) => paint(ball(BALL.radius, 1).translate(post.x, post.y + BALL.up, post.z), HEDGE.deep));
  return dapple(faceted(roughen(merge([...green, ...balls]))), 77);
}

/** What stops Milo at it: a block for every straight piece, and a drum under either ball. */
export function spiralSolids(): Solid[] {
  const pieces = BENDS.slice(1).map((b, i) => {
    const a = BENDS[i];
    const middle: Point3 = { x: (a.x + b.x) / 2, y: a.y, z: (a.z + b.z) / 2 };
    // Each reaches a hand's breadth into the next, so that there is no gap at a bend.
    return block("spiral", { ...middle, yaw: Math.atan2(a.z - b.z, b.x - a.x) }, 0, 0, Math.hypot(b.x - a.x, b.z - a.z) / 2 + 0.06, HALF, HIGH);
  });
  return [...pieces, ...[BENDS[0], BENDS[BENDS.length - 1]].map((post) => drum("spiral", post, BALL.radius, BALL.up + BALL.radius))];
}

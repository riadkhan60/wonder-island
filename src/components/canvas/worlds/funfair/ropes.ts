/**
 * The ropes of the race. While Marble Run Laps is played, posts with a lamp
 * on each stand along both sides of the run, and ropes with little flags hang
 * from one to the next, just where a ball is turned back into the run. In the
 * first round they go straight on past the short way, which shuts it. After
 * that they go round the bank between the two ways too, and on its tip stands
 * a sign: the smooth run to the left, and the grass straight on.
 */
import * as THREE from "three";
import { clamp } from "@/game/core/math";
import { once } from "@/game/core/once";
import { FORK, fromStart, ROPE_OUT } from "@/game/logic/fairSite";
import { nearestOnRun, nearestOnWay, RUN_TRACK, runHalf, trackOf, type RunWay } from "@/game/world/funfair/run";
import { poseAt } from "@/game/world/track";
import type { Point2, Point3 } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { at, cylinder, disc, extrude, madeOf, merge, paint, part, turned, twoSided } from "../../lib/geometry";
import { sceneryMaterial } from "../../lib/materials";
import { glowMaterial } from "./glow";
import { lantern, paperLight, stripedPole } from "./kit";
import { CREAM, EDGES, GOLD, LINING, PAINT, ROPE, SHORT_WAY, WOOD } from "./palette";

// ---------------------------------------------------------------------------
// Where they hang
// ---------------------------------------------------------------------------

/** How close together the spots are that a rope's way is worked out by, how far a rope reaches from post to post, how far it may stray from its way in a bend, and how much higher than at its posts the ground may be under it. */
const STEP = 0.5;
const REACH = 7;
const STRAY = 0.2;
const RISE = 0.15;
/** How high over the ground a rope is tied to its post. */
export const HOOK = 1.02;
/** The lap is drawn in so many stretches, so that those out of sight are left out. */
const STRETCHES = 8;

export interface Rope {
  /** The foot of the post it hangs from, and of the next. */
  from: Point3;
  to: Point3;
  /** Which stretch of the lap it belongs to, and the colour of its flags. */
  stretch: number;
  colour: string;
}

/** Where the rope hangs beside a way: `hand` is 1 for the right of it, going the way the race goes, and -1 for the left. */
function beside(way: RunWay, hand: 1 | -1, along: number): Point2 {
  const p = poseAt(trackOf(way), along);
  const out = (runHalf(way, along) + ROPE_OUT) * hand;
  return { x: p.x - p.dirZ * out, z: p.z + p.dirX * out };
}

/** The stretches of one side of a way that a rope hangs along, spot after spot: all of it, but not where it opens into the other way. */
function sideOf(way: RunWay, hand: 1 | -1, shut: boolean): Point2[][] {
  const { length, closed } = trackOf(way);
  const n = Math.round(length / STEP);
  const other: RunWay = way === "run" ? "short" : "run";
  const spots = Array.from({ length: closed ? n : n + 1 }, (_, i) => {
    const spot = beside(way, hand, (i / n) * length);
    const near = shut ? null : nearestOnWay(other, spot.x, spot.z);
    // Where the two ways part, their sides run along the same line for a while: that rope is the run's.
    return { ...spot, free: !near || near.distance - runHalf(other, near.along) > ROPE_OUT + (other === "run" ? 0.05 : 0) };
  });
  const gap = spots.findIndex((spot) => !spot.free);
  if (gap < 0) return [spots];
  const found: Point2[][] = [];
  let open = true;
  // Round from a gap, so that no stretch is cut in two at the starting line.
  for (let k = 0; k < spots.length; k++) {
    const spot = spots[closed ? (gap + k) % spots.length : k];
    if (spot.free && open) found.push([]);
    if (spot.free) found[found.length - 1].push(spot);
    open = !spot.free;
  }
  return found;
}

const apart = (a: Point2, b: Point2) => Math.hypot(a.x - b.x, a.z - b.z);

/** Puts the stretches in the order in which they go on from one another, end to nearest end, until all of them go round. */
function loopsOf(stretches: Point2[][]): Point2[][][] {
  const left = [...stretches];
  const loops: Point2[][][] = [];
  while (left.length > 0) {
    const loop = [left.shift()!];
    for (;;) {
      const last = loop[loop.length - 1];
      const end = last[last.length - 1];
      let [best, next, back] = [apart(end, loop[0][0]), -1, false];
      left.forEach((stretch, i) => {
        for (const turned of [false, true]) {
          const far = apart(end, stretch[turned ? stretch.length - 1 : 0]);
          if (far < best) [best, next, back] = [far, i, turned];
        }
      });
      if (next < 0) break;
      const [stretch] = left.splice(next, 1);
      loop.push(back ? [...stretch].reverse() : stretch);
    }
    loops.push(loop);
  }
  return loops;
}

/** Whether a rope straight from one spot of a stretch to another hangs near enough to all those between them, and clear of the ground. */
function reaches(stretch: readonly Point3[], from: number, to: number): boolean {
  const [a, b] = [stretch[from], stretch[to]];
  const long = apart(a, b);
  if (long > REACH) return false;
  for (let i = from + 1; i < to; i++) {
    const { x, y, z } = stretch[i];
    if (Math.abs((x - a.x) * (b.z - a.z) - (z - a.z) * (b.x - a.x)) > STRAY * long) return false;
    if (y > a.y + (b.y - a.y) * (apart(a, stretch[i]) / long) + RISE) return false;
  }
  return true;
}

/** The spots of a stretch where posts stand, from its first to its last: as far apart as a rope reaches, and closer together in a bend or over a hump. */
function postsOf(stretch: readonly Point3[]): Point3[] {
  const last = stretch.length - 1;
  const posts = [0];
  while (posts[posts.length - 1] < last) {
    const from = posts[posts.length - 1];
    let to = from + 1;
    while (to < last && reaches(stretch, from, to + 1)) to++;
    posts.push(to);
  }
  // The last but one would often stand close to the last: it stands half-way from the one before it, or as near to that as both ropes reach.
  if (posts.length > 2) {
    const before = posts[posts.length - 3];
    let half = Math.round((before + last) / 2);
    while (half < posts[posts.length - 2] && !(reaches(stretch, before, half) && reaches(stretch, half, last))) half++;
    posts[posts.length - 2] = half;
  }
  return posts.map((i) => stretch[i]);
}

function hang(shut: boolean): Rope[] {
  const { groundHeight } = getWorld("funfair");
  const sides = [...sideOf("run", -1, shut), ...sideOf("run", 1, shut), ...(shut ? [] : [...sideOf("short", 1, shut), ...sideOf("short", -1, shut)])];
  return loopsOf(sides).flatMap((loop) => {
    const posts = loop.flatMap((stretch, i) => {
      // Every stretch goes on to where the next begins, and the post there is the next one's.
      const [next] = loop[(i + 1) % loop.length];
      const spots = apart(stretch[stretch.length - 1], next) < STEP ? stretch.slice(0, -1) : stretch;
      return postsOf([...spots, next].map(({ x, z }): Point3 => ({ x, y: groundHeight(x, z), z }))).slice(0, -1);
    });
    return posts.map((from, i): Rope => {
      const to = posts[(i + 1) % posts.length];
      const near = (shut ? nearestOnWay("run", from.x, from.z) : nearestOnRun(from.x, from.z))!;
      const round = clamp(fromStart(near) / RUN_TRACK.length, 0, 0.9999);
      // The flags have the colours of the run's painted edge, and those along the grass are green.
      return { from, to, stretch: Math.floor(round * STRETCHES), colour: near.way === "short" ? PAINT.leaf : EDGES[Math.floor(round * EDGES.length)] };
    });
  });
}

const hung = new Map<boolean, readonly Rope[]>();

/** All the ropes of a race: `shut` in the first round, when one goes straight on past the short way. */
export function ropesOf(shut: boolean): readonly Rope[] {
  let ropes = hung.get(shut);
  if (!ropes) hung.set(shut, (ropes = hang(shut)));
  return ropes;
}

/** Lays the rope that `buildRope` makes between two posts: from hook to hook, with everything on it hanging straight down. */
export function ropeMatrix(from: Point3, to: Point3, matrix = new THREE.Matrix4()): THREE.Matrix4 {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const long = Math.hypot(dx, dz);
  const deep = clamp(long / REACH, 0.6, 1);
  return matrix.set(dx, 0, -dz / long, from.x, dy, deep, 0, from.y + HOOK, dz, 0, dx / long, from.z, 0, 0, 0, 1);
}

// ---------------------------------------------------------------------------
// What they are made of
// ---------------------------------------------------------------------------

/** What is painted white takes the colour that a copy is tinted with. */
const TINTED = "#ffffff";

/** A post: a striped pole with a small paper lamp on top. */
export function buildPost(): { solid: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const row = (HOOK + 0.2) / 3;
  const pole = Array.from({ length: 3 }, (_, i) => part(cylinder(0.065, 0.065, row, 6, true), i === 1 ? TINTED : CREAM, { p: [0, -0.2 + row * (i + 0.5), 0] }, i === 1 ? 1 : 0));
  return {
    solid: merge([...pole, part(cylinder(0.12, 0.07, 0.07, 6, true), WOOD.dark, { p: [0, HOOK + 0.035, 0] }), part(cylinder(0, 0.13, 0.1, 6, true), WOOD.dark, { p: [0, HOOK + 0.41, 0] })]),
    glow: paperLight(turned([[0.1, HOOK + 0.06], [0.16, HOOK + 0.15], [0.16, HOOK + 0.28], [0.1, HOOK + 0.37]], 6), "gold", (p) => Math.abs(p.y - HOOK - 0.21) / 0.17),
  };
}

const FLAGS = { count: 6, size: 0.36, sag: 0.2 } as const;

/** A rope a metre long, from one hook to the other along +x, with little flags on it. */
export function buildRope(): THREE.BufferGeometry {
  const on = (t: number): [number, number, number] => [t, -4 * FLAGS.sag * t * (1 - t), 0];
  const flags = Array.from({ length: FLAGS.count }, (_, i) => {
    const [a, b, middle] = [on((i + 0.1) / FLAGS.count), on((i + 0.9) / FLAGS.count), on((i + 0.5) / FLAGS.count)];
    const flag = twoSided([[a, [middle[0], middle[1] - FLAGS.size, 0], b]], "each");
    return i % 2 === 0 ? madeOf(paint(flag, TINTED, 1), "cloth") : paint(flag, CREAM);
  });
  // A strip that stands on its edge: a cord of so many faces would cost as much as the posts.
  const steps = 4;
  const line = Array.from({ length: steps }, (_, k) => {
    const [a, b] = [on(k / steps), on((k + 1) / steps)];
    return paint(twoSided([[a, b, [b[0], b[1] + 0.05, 0]], [a, [b[0], b[1] + 0.05, 0], [a[0], a[1] + 0.05, 0]]], "each"), ROPE);
  });
  return merge([...flags, ...line]);
}

// ---------------------------------------------------------------------------
// The sign at the fork
// ---------------------------------------------------------------------------

/** On the tip of the bank between the two ways, looking at whoever comes. */
export const forkSign = once((): Point3 & { yaw: number } => {
  const [run, short] = [beside("run", 1, FORK.in + 22), beside("short", -1, 22)];
  const [x, z] = [(run.x + short.x) / 2, (run.z + short.z) / 2];
  const coming = poseAt(RUN_TRACK, FORK.in - 12);
  return { x, y: getWorld("funfair").groundHeight(x, z), z, yaw: Math.atan2(coming.x - x, coming.z - z) };
});

/** A flat board with corners in the order they come round it, a little bigger behind in cream. */
function board(points: readonly [number, number][], colour: string): THREE.BufferGeometry[] {
  const shape = (scale: number) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x * scale, y * scale)));
  return [part(extrude(shape(1), 0.08, 0), colour, { p: [0, 0, 0.05] }), part(extrude(shape(1.14), 0.08, 0), CREAM)];
}

/**
 * The sign: a long board that points to the left, in the colour of the run,
 * with a smooth wave on it; and one that points straight on, green as the
 * grass, with a daisy in it. Its foot is on the origin and it looks along +z.
 */
export function buildForkSign(): { solid: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const wave = new THREE.Shape(
    [1, -1].flatMap((edge) => {
      const row = Array.from({ length: 13 }, (_, i) => new THREE.Vector2(-0.62 + (i / 12) * 1.24, 0.15 * Math.sin((i / 12) * Math.PI * 3) + 0.075 * edge));
      return edge > 0 ? row : row.reverse();
    }),
  );
  const smooth = [...board([[0.78, -0.42], [0.78, 0.42], [-0.6, 0.42], [-1.05, 0], [-0.6, -0.42]], LINING.side[0]), part(extrude(wave, 0.03, 0), LINING.cream, { p: [-0.02, 0, 0.1] })];
  const petals = Array.from({ length: 7 }, (_, i) => part(disc(0.13, 7), SHORT_WAY.dab, { p: [Math.sin((i / 7) * Math.PI * 2) * 0.2, 0.12 + Math.cos((i / 7) * Math.PI * 2) * 0.2, 0.1], r: [Math.PI / 2, 0, 0] }));
  const blades = [-0.32, -0.2, -0.05, 0.1, 0.24, 0.35].map((x, i) => paint(twoSided([[[x - 0.07, -0.62, 0.1], [x + (i % 2 ? 0.05 : -0.05), -0.62 + 0.3 + 0.08 * (i % 3), 0.1], [x + 0.07, -0.62, 0.1]]], "each"), "#3f9b58"));
  const grass = [...board([[-0.5, -0.72], [0.5, -0.72], [0.5, 0.36], [0, 0.86], [-0.5, 0.36]], SHORT_WAY.mownDeep), ...petals, part(disc(0.12, 8), GOLD, { p: [0, 0.12, 0.11], r: [Math.PI / 2, 0, 0] }), ...blades];
  // Big enough to be read from where the way must be chosen.
  const size = 1.6;
  const [paper, ...trim] = lantern("round", "gold", 0.7);
  return {
    solid: merge([
      at(stripedPole(0.12, 3.9, [PAINT.violet, CREAM]), { p: [0, -0.3, -0.14] }),
      at(merge(smooth), { p: [-1.36, 2.35, 0], s: size }),
      at(merge(grass), { p: [1.04, 2.4, 0], s: size }),
      ...trim.map((geometry) => at(geometry, { p: [0, 4.15, -0.14] })),
    ]),
    glow: at(paper, { p: [0, 4.15, -0.14] }),
  };
}

// ---------------------------------------------------------------------------
// Drawing them
// ---------------------------------------------------------------------------

/** All the ropes of a race with their posts, each stretch of the lap for itself. */
export class RopesDrawn {
  readonly group = new THREE.Group();
  private readonly shapes: readonly THREE.BufferGeometry[];

  constructor(shut: boolean) {
    const [post, rope] = [buildPost(), buildRope()];
    this.shapes = [post.solid, post.glow, rope];
    const [matrix, colour] = [new THREE.Matrix4(), new THREE.Color()];
    for (let k = 0; k < STRETCHES; k++) {
      const here = ropesOf(shut).filter((one) => one.stretch === k);
      if (here.length === 0) continue;
      const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material, place: (one: Rope) => void, tinted: boolean) => {
        const mesh = new THREE.InstancedMesh(geometry, material, here.length);
        mesh.name = `${name}, stretch ${k + 1}`;
        here.forEach((one, i) => {
          place(one);
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, colour.set(tinted ? one.colour : TINTED));
        });
        mesh.computeBoundingSphere();
        this.group.add(mesh);
      };
      const stood = ({ from }: Rope) => void matrix.makeTranslation(from.x, from.y, from.z);
      add("posts", post.solid, sceneryMaterial, stood, true);
      add("lamps", post.glow, glowMaterial, stood, false);
      add("ropes", rope, sceneryMaterial, ({ from, to }) => void ropeMatrix(from, to, matrix), true);
    }
  }

  dispose(): void {
    for (const mesh of this.group.children) (mesh as THREE.InstancedMesh).dispose();
    for (const shape of this.shapes) shape.dispose();
    this.group.removeFromParent();
  }
}

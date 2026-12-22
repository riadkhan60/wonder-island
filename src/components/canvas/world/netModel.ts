/**
 * The torn fishing nets of Puffin Harbour: a net hung up to dry on a wooden
 * rack. Before Milo helps there is a ragged hole in the middle of it, its
 * loose ends hanging down; after, the hole is mended with new rope in the
 * colour of its place. The rack stands along z, so the net shows to either
 * side of it (see `jobModels`, which the helping jobs of every world are in).
 */
import * as THREE from "three";
import { at, ball, box, cylinder, merge, paint, part, rod, type Vec3 } from "../lib/geometry";

export const NET = {
  /** From the middle of the rack to each post, and how tall the posts are. */
  half: 0.8,
  height: 1.18,
  /** The net: how far it reaches either way, its foot and its top. */
  reach: 0.72,
  low: 0.16,
  high: 1.06,
  /** How far apart its ropes are, up its side. */
  mesh: 0.22,
  /** The hole: how high its middle is, and how far it reaches. */
  hole: { y: 0.62, radius: 0.3 },
  wood: "#9c6b3f",
  woodDark: "#7d5230",
  rope: "#d8c49a",
  edge: "#b99b66",
  cork: "#d98a4e",
  /** New rope, white where it takes the colour of its place. */
  mend: "#ffffff",
} as const;

/** How far the middle of a hanging net bellies out from the line of its rack. */
const belly = (z: number, y: number) => 0.05 * Math.cos((z / NET.reach) * 1.4) * Math.sin(((y - NET.low) / (NET.high - NET.low)) * Math.PI);

const point = (z: number, y: number): Vec3 => [belly(z, y), y, z];

/** One slanting rope of the net, as the run of points where it crosses the others, from the bottom or a side up to the top or the other side. */
function slants(): [number, number][][] {
  const { reach, low, high, mesh } = NET;
  const ropes: [number, number][][] = [];
  for (const lean of [-1, 1]) {
    for (let from = -reach - (high - low); from <= reach + 1e-6; from += mesh) {
      const rope: [number, number][] = [];
      for (let y = low; y <= high + 1e-6; y += mesh / 2) {
        const z = lean * (from + (y - low));
        if (Math.abs(z) <= reach + 1e-6) rope.push([z, y]);
      }
      if (rope.length > 1) ropes.push(rope);
    }
  }
  return ropes;
}

const inHole = ([z, y]: [number, number]) => Math.hypot(z, y - NET.hole.y) < NET.hole.radius;

/** The net itself: all of it but the hole. */
function wholeRopes(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (const rope of slants()) {
    // One straight piece for each unbroken stretch, outside the hole.
    let start = -1;
    for (let i = 0; i <= rope.length; i++) {
      const held = i < rope.length && !inHole(rope[i]);
      if (held && start < 0) start = i;
      if (!held && start >= 0) {
        if (i - 1 > start) parts.push(paint(rod(point(...rope[start]), point(...rope[i - 1]), 0.0095, 3), NET.rope));
        start = -1;
      }
    }
  }
  return parts;
}

export function buildNetRack(): { base: THREE.BufferGeometry; before: THREE.BufferGeometry; after: THREE.BufferGeometry; focus: number } {
  const { half, height, reach, low, high, hole } = NET;
  const base = merge([
    ...[-1, 1].flatMap((side) => [
      part(cylinder(0.045, 0.055, height + 0.1, 8), NET.wood, { p: [0, height / 2 - 0.05, side * half] }),
      // Feet across, so that it cannot tip.
      part(box(0.5, 0.07, 0.09), NET.woodDark, { p: [0, 0.035, side * half] }),
      ...[-1, 1].map((lean) => paint(rod([lean * 0.2, 0.05, side * half], [0, 0.42, side * half], 0.024, 5), NET.woodDark)),
    ]),
    paint(rod([0, high + 0.05, -half - 0.08], [0, high + 0.05, half + 0.08], 0.036, 8), NET.wood),
    // Cork floats along the top of the net.
    ...[-2, -1, 0, 1, 2].map((i) => part(ball(0.06, 0), NET.cork, { p: [0.03, high - 0.01, i * 0.3], s: [0.8, 0.8, 1.25] })),
    paint(rod(point(-reach, low), point(reach, low), 0.018, 5), NET.edge),
    ...[-1, 1].map((side) => paint(rod(point(side * reach, low), point(side * reach, high), 0.015, 4), NET.edge)),
  ]);
  // Ragged ends hang down all round the hole.
  const loose = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 9) * Math.PI * 2 + 0.2;
    const z = Math.cos(angle) * (hole.radius + 0.01);
    const y = hole.y + Math.sin(angle) * (hole.radius + 0.01);
    // No end reaches far into the hole, so that it shows plainly.
    const down = y > hole.y ? 0.04 : 0.07 + (i % 3) * 0.03;
    return paint(rod(point(z, y), [belly(z, y) + 0.03, y - down, z * 0.94], 0.0095, 3), NET.edge);
  });
  const before = merge([...wholeRopes(), ...loose]);
  // New rope through the middle, thicker than the old, knotted where it crosses.
  const mended: THREE.BufferGeometry[] = [];
  const knots = new Map<string, Vec3>();
  for (const rope of slants()) {
    const inside = rope.map((p, i) => ({ p, i })).filter(({ p }) => inHole(p));
    if (!inside.length) continue;
    const first = rope[Math.max(0, inside[0].i - 1)];
    const last = rope[Math.min(rope.length - 1, inside[inside.length - 1].i + 1)];
    mended.push(paint(rod(point(...first), point(...last), 0.019, 4), NET.mend, 1));
    for (const { p } of inside) knots.set(`${p[0].toFixed(3)} ${p[1].toFixed(3)}`, point(...p));
  }
  for (const knot of knots.values()) mended.push(paint(at(ball(0.03, 0), { p: knot }), NET.mend, 1));
  return { base, before, after: merge([...wholeRopes(), ...mended]), focus: hole.y };
}

/**
 * The little ones' way home. While their grown-up says hello to them they stand
 * round it where the talk's picture shows them, and then they go to their beds.
 * On their way they go round Milo and their grown-up, not through them.
 *
 * Pure numbers, so it can be checked without a renderer.
 */
import { clamp } from "@/game/core/math";
import type { Point2, Point3 } from "@/game/world/types";
import type { Shot } from "./cameraGlide";

/** The picture of a talk: where it is seen from, the lens (top to bottom, in radians), the screen's width by its height, and the share of the height that the card with the words covers. */
export interface TalkView extends Readonly<Shot> {
  readonly fov: number;
  readonly aspect: number;
  readonly card: number;
}

/** Somebody who may stand before a little one, and round whom it has to go. */
export interface Stander extends Readonly<Point3> {
  /** Half as wide as it is. */
  readonly wide: number;
}

export const WELCOME = {
  /** They stand no nearer to their grown-up than this besides its own width, and no further off. */
  near: 0.35,
  far: 4.6,
  /** How much is kept free round Milo. */
  milo: 0.45,
  /** Half as wide as a little one is, and the height of its face. */
  wide: 0.3,
  face: 0.42,
  /** No spot is that much higher or lower than where their grown-up stands. */
  step: 0.35,
} as const;

/** The spots that are tried: rings round the grown-up. */
const RINGS = 11;
const ROUND = 48;
/** How far apart they stand, and are to be seen side by side: the best there is room for. */
const APART = [
  { ground: 0.75, seen: 0.6 },
  { ground: 0.65, seen: 0.42 },
  { ground: 0.6, seen: 0.28 },
  { ground: 0.55, seen: 0.14 },
  { ground: 0.5, seen: 0 },
] as const;

/** A point as the picture shows it: how far before the lens, and how far to the side and up, each as a share of half the picture. */
export function inPicture(view: TalkView, { x, y, z }: Readonly<Point3>): { depth: number; across: number; up: number } {
  const [fx, fy, fz] = [view.lookX - view.x, view.lookY - view.y, view.lookZ - view.z];
  const far = Math.hypot(fx, fy, fz) || 1;
  const flat = Math.hypot(fx, fz) || 1e-6;
  const [dx, dy, dz] = [x - view.x, y - view.y, z - view.z];
  const depth = (dx * fx + dy * fy + dz * fz) / far;
  const right = (-dx * fz + dz * fx) / flat;
  // Up as the camera has it: across its way of looking, and tipped as it is.
  const forward = (dx * fx + dz * fz) / flat;
  const up = (dy * flat - forward * fy) / far;
  const tan = Math.tan(view.fov / 2) * Math.max(depth, 1e-3);
  return { depth, across: right / (tan * view.aspect), up: up / tan };
}

/** Whether a little one at a spot is in the picture, over the card, and has nobody before its face. */
export function isShown(view: TalkView, spot: Readonly<Point3>, before: readonly Stander[]): boolean {
  const face = inPicture(view, { x: spot.x, y: spot.y + WELCOME.face, z: spot.z });
  if (face.depth < 1.5) return false;
  const tan = Math.tan(view.fov / 2);
  const half = WELCOME.wide / (tan * view.aspect * face.depth);
  if (Math.abs(face.across) > 1 - half || face.up > 0.95) return false;
  // More than its face: down to its tummy.
  if (inPicture(view, { x: spot.x, y: spot.y + WELCOME.face / 3, z: spot.z }).up < -1 + 2 * view.card) return false;
  return before.every((who) => {
    const seen = inPicture(view, { x: who.x, y: spot.y + WELCOME.face, z: who.z });
    return seen.depth >= face.depth || Math.abs(seen.across - face.across) > who.wide / (tan * view.aspect * seen.depth) + half * 0.25;
  });
}

/**
 * Where so many little ones stand while their grown-up says hello to them:
 * as near to it as the picture shows them. `floorAt` says how high they stand
 * (or float) at a point, or null where they cannot. Where the picture has no
 * room for all of them, the last ones are not in the list.
 */
export function welcomeSpots(view: TalkView, grownUp: Stander, milo: Stander, count: number, floorAt: (x: number, z: number) => number | null): Point3[] {
  const good: { spot: Point3; across: number; off: number }[] = [];
  const nearest = grownUp.wide + WELCOME.wide + WELCOME.near;
  for (let ring = 0; ring < RINGS; ring++) {
    const off = nearest + ((WELCOME.far - nearest) * ring) / (RINGS - 1);
    for (let i = 0; i < ROUND; i++) {
      const round = ((i + (ring % 2) / 2) / ROUND) * Math.PI * 2;
      const [x, z] = [grownUp.x + Math.sin(round) * off, grownUp.z + Math.cos(round) * off];
      if (Math.hypot(x - milo.x, z - milo.z) < milo.wide + WELCOME.wide + WELCOME.milo) continue;
      const y = floorAt(x, z);
      if (y === null || Math.abs(y - grownUp.y) > WELCOME.step) continue;
      const spot = { x, y, z };
      if (!isShown(view, spot, [grownUp, milo])) continue;
      const { depth, across } = inPicture(view, spot);
      good.push({ spot, across: across * Math.tan(view.fov / 2) * view.aspect * depth, off });
    }
  }
  let best: Point3[] = [];
  for (const { ground, seen } of APART) {
    const taken: typeof good = [];
    for (const one of good) {
      if (taken.length === count) break;
      if (taken.every((other) => Math.hypot(other.spot.x - one.spot.x, other.spot.z - one.spot.z) >= ground && Math.abs(other.across - one.across) >= seen)) taken.push(one);
    }
    if (taken.length > best.length) best = taken.map(({ spot }) => spot);
    if (best.length === count) break;
  }
  return best;
}

/** Which little one goes to which spot: each to the nearest that is still free, the one with the shortest way first. `out[i]` is the spot of the i-th. */
export function shareOut(ones: readonly Readonly<Point2>[], spots: readonly Point3[]): (Point3 | null)[] {
  const out: (Point3 | null)[] = ones.map(() => null);
  const ways = ones.flatMap((one, i) => spots.map((spot) => ({ i, spot, far: Math.hypot(spot.x - one.x, spot.z - one.z) }))).sort((a, b) => a.far - b.far);
  const taken = new Set<Point3>();
  for (const { i, spot } of ways) {
    if (out[i] || taken.has(spot)) continue;
    out[i] = spot;
    taken.add(spot);
  }
  return out;
}

/** The next point to make for on the way to another, round whoever stands between: `clear` is how far from somebody's middle one has to keep. Fills in `out`. */
export function wayRound(from: Readonly<Point2>, to: Readonly<Point2>, who: Readonly<Point2>, clear: number, out: Point2): Point2 {
  out.x = to.x;
  out.z = to.z;
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const far = Math.hypot(dx, dz);
  // Whoever wants to be right beside somebody may go there.
  if (far < 1e-4 || Math.hypot(to.x - who.x, to.z - who.z) < clear) return out;
  const [cx, cz] = [who.x - from.x, who.z - from.z];
  const along = clamp((cx * dx + cz * dz) / (far * far), 0, 1);
  // Behind it by now.
  if (along === 0) return out;
  const [px, pz] = [from.x + dx * along - who.x, from.z + dz * along - who.z];
  if (Math.hypot(px, pz) >= clear) return out;
  // Past it on the side the straight way passes: to where a straight line just touches the ring round it, and along that ring from there.
  const side = (cx * dz - cz * dx) / far >= 0 ? 1 : -1;
  const away = Math.max(1e-4, Math.hypot(cx, cz));
  const wide = clear * 1.05;
  const round = Math.max(Math.acos(Math.min(1, wide / away)), 0.35) * side;
  const [ux, uz] = [-cx / away, -cz / away];
  out.x = who.x + (ux * Math.cos(round) + uz * Math.sin(round)) * wide;
  out.z = who.z + (uz * Math.cos(round) - ux * Math.sin(round)) * wide;
  return out;
}

/**
 * The road round the bay and the lanes off it: setts of grey stone laid in
 * rows across, on a darker bed, following the ground. Flat paint, all in one
 * piece; what stops Milo or holds him up is the ground itself.
 *
 * No sett lies over another. At a bend the rows of both ways run up to the
 * line half way between them and are cut there; a lane stops at the near edge
 * of the road it comes into; and an end that leads to no other road is
 * finished with a half round of setts.
 */
import * as THREE from "three";
import { PATHS, ROAD_HALF } from "@/game/world/harbour/sites";
import { terrainHeight } from "@/game/world/harbour/terrain";
import type { Point2 } from "@/game/world/types";
import { merge, paint, type Vec3 } from "../../lib/geometry";
import { ROAD } from "./palette";

/** How far over the ground the setts lie. */
export const ROAD_LIFT = 0.05;
/** Along the road from one row of setts to the next, how many lie across, and how wide the joints are. */
const ROW = 0.95;
const ACROSS = 4;
const JOINT = 0.07;
/** No road is laid where a deck takes over: the ground there is lower than this. */
const LOWEST = 1.35;
/** A piece cut from a sett that is smaller than this, in square metres, is left out: it would look like a crumb. */
const CRUMB = 0.012;

/** A straight cut: what lies on the side of it that (x, z) points to is kept, from half a joint beyond the line through `at`. */
interface Cut {
  at: Point2;
  x: number;
  z: number;
}

/** A way as it is laid: the line down its middle, what cuts it off at either end where it comes into another road, and which ends are rounded off. */
interface Way {
  line: readonly Point2[];
  cuts: readonly Cut[];
  round: readonly ("start" | "end")[];
}

const [LANE, QUAY, WEST, EAST, HILL_LANE] = PATHS;
const WAYS: readonly Way[] = [
  // From one end of the drawbridge right round the bay to the other: the west shore, the quay and the east shore are one road.
  { line: [...[...WEST].reverse(), ...QUAY.slice(1), ...EAST.slice(1)], cuts: [], round: [] },
  // The harbour lane, from where Milo starts up to the quay.
  { line: LANE, cuts: [{ at: { x: QUAY[0].x, z: QUAY[0].z + ROAD_HALF }, x: 0, z: 1 }], round: ["start"] },
  // And the lane off it, up Cottage Hill.
  { line: HILL_LANE, cuts: [{ at: { x: LANE[0].x - ROAD_HALF, z: LANE[0].z }, x: -1, z: 0 }], round: ["end"] },
];

/** What is left of a shape with straight sides, and no dent in it, on the side of a cut that is kept. */
function trim(shape: readonly Point2[], { at, x, z }: Cut): Point2[] {
  const over = (p: Point2) => (p.x - at.x) * x + (p.z - at.z) * z - JOINT / 2;
  return shape.flatMap((p, i) => {
    const q = shape[(i + 1) % shape.length];
    const [here, next] = [over(p), over(q)];
    const kept = here >= 0 ? [p] : [];
    if (here >= 0 === next >= 0) return kept;
    const t = here / (here - next);
    return [...kept, { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }];
  });
}

/** The size of a shape, in square metres: more than nothing when its corners go round the way that shows it from above. */
const areaOf = (shape: readonly Point2[]) =>
  shape.reduce((sum, p, i) => {
    const q = shape[(i + 1) % shape.length];
    return sum + (p.z * q.x - p.x * q.z) / 2;
  }, 0);

/** The rows of setts of one way, each sett as its corners going round it. */
function rowsOf({ line, cuts }: Way): Point2[][] {
  const setts: Point2[][] = [];
  const headings = line.slice(1).map((b, i) => {
    const long = Math.hypot(b.x - line[i].x, b.z - line[i].z);
    return { x: (b.x - line[i].x) / long, z: (b.z - line[i].z) / long, long };
  });
  headings.forEach((way, i) => {
    const from = line[i];
    // The line half way between two ways, at each end that has another beyond it, and how far the outside of the bend reaches past the end.
    const bend = (at: Point2, other: { x: number; z: number } | undefined, sign: 1 | -1) => {
      if (!other) return { cut: null, past: 0 };
      const [x, z] = [way.x + other.x, way.z + other.z];
      const size = Math.hypot(x, z);
      return { cut: { at, x: (sign * x) / size, z: (sign * z) / size }, past: ROAD_HALF * Math.sqrt(Math.max(0, 4 / (size * size) - 1)) };
    };
    const start = bend(from, headings[i - 1], 1);
    const end = bend(line[i + 1], headings[i + 1], -1);
    const count = Math.max(1, Math.round(way.long / ROW));
    const step = way.long / count;
    const wide = (ROAD_HALF * 2) / ACROSS;
    for (let r = -Math.ceil(start.past / step); r < count + Math.ceil(end.past / step); r++) {
      // Every other row starts half a sett across, the way setts are laid.
      const odd = r % 2 !== 0;
      for (let k = odd ? -1 : 0; k < ACROSS; k++) {
        const left = Math.max(-ROAD_HALF, -ROAD_HALF + (k + (odd ? 0.5 : 0)) * wide) + JOINT / 2;
        const right = Math.min(ROAD_HALF, -ROAD_HALF + (k + (odd ? 1.5 : 1)) * wide) - JOINT / 2;
        const corner = (along: number, across: number): Point2 => ({ x: from.x + way.x * along - way.z * across, z: from.z + way.z * along + way.x * across });
        const [near, far] = [r * step + JOINT / 2, (r + 1) * step - JOINT / 2];
        let sett = [corner(near, left), corner(near, right), corner(far, right), corner(far, left)];
        for (const cut of [start.cut, end.cut, ...cuts]) if (cut) sett = trim(sett, cut);
        setts.push(sett);
      }
    }
  });
  return setts;
}

/** The half round of setts that finishes a way: a ring of small ones round two bigger ones. `heading` is the way out of the road there. */
function roundOff(at: Point2, heading: { x: number; z: number }): Point2[][] {
  const spot = (radius: number, angle: number): Point2 => {
    const [along, across] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    return { x: at.x + heading.x * along - heading.z * across, z: at.z + heading.z * along + heading.x * across };
  };
  const setts: Point2[][] = [];
  const middle = ROAD_HALF * 0.46;
  for (const [inner, outer, count] of [[0.12, middle - JOINT / 2, 2], [middle + JOINT / 2, ROAD_HALF - JOINT / 2, 6]]) {
    for (let k = 0; k < count; k++) {
      // The joints between them are as wide at the rim as further in, so the angle they take is not the same at both.
      const edge = (radius: number, side: 0 | 1) => -Math.PI / 2 + ((k + side) * Math.PI) / count + ((side ? -1 : 1) * JOINT) / 2 / radius;
      const steps = 12 / count;
      const rim = Array.from({ length: steps + 1 }, (_, s) => s / steps);
      const arc = (radius: number, s: number) => spot(radius, edge(radius, 0) + (edge(radius, 1) - edge(radius, 0)) * s);
      for (let s = 0; s < steps; s++) setts.push([arc(inner, rim[s]), arc(outer, rim[s]), arc(outer, rim[s + 1]), arc(inner, rim[s + 1])]);
    }
  }
  return setts;
}

export function buildRoads(): THREE.BufferGeometry {
  // The setts of each shade, gathered so that every shade is one skin of separate stones.
  const shades: Point2[][][] = ROAD.setts.map(() => []);
  let count = 0;
  for (const way of WAYS) {
    for (const sett of rowsOf(way)) {
      count++;
      if (sett.length < 3 || Math.abs(areaOf(sett)) < CRUMB) continue;
      if (sett.some((p) => terrainHeight(p.x, p.z) + ROAD_LIFT < LOWEST)) continue;
      shades[(count * 7 + (count >> 2) * 3) % shades.length].push(sett);
    }
    for (const which of way.round) {
      const [end, before] = which === "start" ? [way.line[0], way.line[1]] : [way.line[way.line.length - 1], way.line[way.line.length - 2]];
      const long = Math.hypot(end.x - before.x, end.z - before.z);
      const stones = roundOff(end, { x: (end.x - before.x) / long, z: (end.z - before.z) / long });
      stones.forEach((stone, i) => shades[i < 12 ? (i < 6 ? 0 : 1) : (i >> 1) % shades.length].push(stone));
    }
  }
  return merge(shades.map((setts, i) => paint(flat(setts), ROAD.setts[i])));
}

/** Separate shapes lying on the ground, all in one geometry lit from above. */
function flat(shapes: readonly (readonly Point2[])[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const shape of shapes) {
    const first = positions.length / 3;
    const round = areaOf(shape) > 0 ? shape : [...shape].reverse();
    for (const { x, z } of round) positions.push(...([x, terrainHeight(x, z) + ROAD_LIFT, z] satisfies Vec3));
    for (let i = 1; i + 1 < round.length; i++) indices.push(first, first + i, first + i + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setIndex(indices);
  return geometry;
}

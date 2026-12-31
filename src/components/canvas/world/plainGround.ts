/**
 * A ground of fewer triangles that looks the same. The ground of a world is a
 * sheet of small squares, all of one size, though most of them lie flat among
 * others of their own colour, or so deep under the sea that nobody can see
 * their shape. Here such squares are drawn together, two by two, four by four
 * or eight by eight, and every place where the ground bends or changes colour,
 * or where the edge of a path runs through it, is drawn as finely as before.
 * Milo walks on the sheet itself, not on this.
 */
import * as THREE from "three";
import { EDGE_REACH } from "./groundMaterial";

/** The biggest square drawn in one piece, in squares of the sheet. A power of two, for it is halved until its parts are plain. */
const LARGEST = 8;
/** How far the ground in a square may lie from the flat piece drawn for it (metres) ... */
const FLAT = 0.003;
/** ... and how far its colour from the even blend there, as the eye sees it, black being 0 and white 1. */
const SAME = 0.01;
/** How far the share of grass in it may be from the even blend there ... */
const GRASSY = 0.05;
/** ... and how far the edge of a worn place may lie from where it is (metres). */
const EDGE = 0.05;
/** How deep under the sea the shape of the ground can no longer be made out (metres): the water is at its darkest there. */
const UNSEEN = 2.4;

/** Which corners to draw the ground with, three for each triangle, for a sheet of `segments` squares each way whose corners are painted in two layers. */
export function plainGround(sheet: THREE.BufferGeometry, segments: number, seaLevel: number): THREE.BufferAttribute {
  const { position, color, under, trail } = sheet.attributes;
  const n = segments + 1;
  const corner = (x: number, z: number) => z * n + x;
  const part = (paint: typeof color, k: number) => {
    const { array, itemSize } = paint;
    const values = new Float32Array(n * n);
    for (let i = 0; i < values.length; i++) values[i] = array[i * itemSize + k];
    return values;
  };
  const heights = part(position, 1);
  const [tops, grass] = [[0, 1, 2].map((k) => part(color, k)), part(color, 3)];
  const [lows, inside] = [[0, 1, 2].map((k) => part(under, k)), part(under, 3)];
  const paths = trail ? part(trail, 2) : null;
  const level = (drawn: number, real: number) => Math.abs(drawn - real) <= FLAT;
  // The eye tells dark shades apart better than bright ones, which a square root allows for closely enough.
  const alike = (drawn: number, real: number) => Math.abs(Math.sqrt(Math.max(0, drawn)) - Math.sqrt(real)) <= SAME;
  const asGrassy = (drawn: number, real: number) => Math.abs(drawn - real) <= GRASSY;
  const asFarInside = (drawn: number, real: number) => Math.abs(drawn - real) <= EDGE;

  /** Whether everything in a square is as good as on the flat sheet through three of its corners. */
  const even = (values: Float32Array, x: number, z: number, wide: number, close: (drawn: number, real: number) => boolean) => {
    const start = values[corner(x, z)];
    const [east, south] = [(values[corner(x + wide, z)] - start) / wide, (values[corner(x, z + wide)] - start) / wide];
    for (let dz = 0; dz <= wide; dz++) {
      for (let dx = 0; dx <= wide; dx++) {
        if (!close(start + dx * east + dz * south, values[corner(x + dx, z + dz)])) return false;
      }
    }
    return true;
  };
  /** The least and the most of anything in a square. */
  const span = (values: Float32Array, x: number, z: number, wide: number) => {
    let [least, most] = [Infinity, -Infinity];
    for (let dz = 0; dz <= wide; dz++) {
      for (let dx = 0; dx <= wide; dx++) {
        const value = values[corner(x + dx, z + dz)];
        least = Math.min(least, value);
        most = Math.max(most, value);
      }
    }
    return [least, most] as const;
  };
  const plain = (x: number, z: number, wide: number) => {
    if (span(heights, x, z, wide)[1] <= seaLevel - UNSEEN) return true;
    if (!even(heights, x, z, wide, level)) return false;
    const [least, most] = span(inside, x, z, wide);
    // Only the layers that show matter: far from any edge there is but one, and by an edge the edge itself matters too.
    const [topShows, lowShows] = [least < EDGE_REACH, most > -EDGE_REACH];
    if (topShows && lowShows && !even(inside, x, z, wide, asFarInside)) return false;
    if (topShows && lowShows && paths && span(paths, x, z, wide)[1] > -EDGE_REACH && !even(paths, x, z, wide, asFarInside)) return false;
    if (topShows && !(even(grass, x, z, wide, asGrassy) && tops.every((paint) => even(paint, x, z, wide, alike)))) return false;
    return !lowShows || lows.every((paint) => even(paint, x, z, wide, alike));
  };

  const squares: [x: number, z: number, wide: number][] = [];
  const cut = (x: number, z: number, wide: number): void => {
    if (x >= segments || z >= segments) return;
    if (wide === 1 || (x + wide <= segments && z + wide <= segments && plain(x, z, wide))) {
      squares.push([x, z, wide]);
      return;
    }
    const half = wide / 2;
    cut(x, z, half);
    cut(x + half, z, half);
    cut(x, z + half, half);
    cut(x + half, z + half, half);
  };
  for (let z = 0; z < segments; z += LARGEST) for (let x = 0; x < segments; x += LARGEST) cut(x, z, LARGEST);

  // Where a small square's corner lies on the edge of a big one, the big one must have a corner there too, or a seam would open between them.
  const used = new Uint8Array(n * n);
  for (const [x, z, wide] of squares) for (const [dx, dz] of [[0, 0], [wide, 0], [0, wide], [wide, wide]]) used[corner(x + dx, z + dz)] = 1;

  const drawn: number[] = [];
  /** Twice the size of a triangle, seen from above; nothing for three corners in a line. */
  const size = (a: number, b: number, c: number) => ((b / n) | 0) * (c % n) - (b % n) * ((c / n) | 0) + ((c / n) | 0) * (a % n) - (c % n) * ((a / n) | 0) + ((a / n) | 0) * (b % n) - (a % n) * ((b / n) | 0);
  for (const [x, z, wide] of squares) {
    // Most squares are small ones, with nothing along their edges.
    if (wide === 1) {
      const [north, south] = [corner(x, z), corner(x, z + 1)];
      drawn.push(north, south, south + 1, north, south + 1, north + 1);
      continue;
    }
    // Round the square by the south, starting in its north-west, so that every triangle looks up.
    const rim: number[] = [];
    for (let i = 0; i < wide; i++) rim.push(corner(x, z + i));
    for (let i = 0; i < wide; i++) rim.push(corner(x + i, z + wide));
    for (let i = wide; i > 0; i--) rim.push(corner(x + wide, z + i));
    for (let i = wide; i > 0; i--) rim.push(corner(x + i, z));
    const kept = rim.filter((spot) => used[spot] === 1);
    /** The triangles from one corner to all the others: nothing if some of them would lie in a line with it. */
    const fan = (from: number) => {
      const pieces: number[] = [];
      for (let i = 1; i < kept.length - 1; i++) {
        const [a, b, c] = [kept[from], kept[(from + i) % kept.length], kept[(from + i + 1) % kept.length]];
        if (size(a, b, c) <= 0) return null;
        pieces.push(a, b, c);
      }
      return pieces;
    };
    let pieces: number[] | null = null;
    for (let from = 0; from < kept.length && !pieces; from++) pieces = fan(from);
    // With several corners along more than one of its edges, a big square is drawn from its middle out.
    if (!pieces) pieces = kept.flatMap((spot, i) => [corner(x + wide / 2, z + wide / 2), spot, kept[(i + 1) % kept.length]]);
    drawn.push(...pieces);
  }
  return new THREE.BufferAttribute(new Uint32Array(drawn), 1);
}

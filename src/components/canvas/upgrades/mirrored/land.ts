/**
 * The land once more, for the picture in the water alone: a sheet of far fewer
 * triangles, fine along the shore, where it meets the land it is the picture
 * of, and coarser the further inland, of which only the heights are seen. It
 * is cut into tiles, so that no more of it is drawn than the picture shows.
 */
import * as THREE from "three";
import { clamp } from "@/game/core/math";
import { lowestSeen, type Shore } from "./shore";

/** A tile is so many squares of the sheet wide, and so is the biggest square drawn in one piece. A power of two, for it is halved until its parts are plain. */
const TILE = 16;
/** So far the ground may lie from the flat piece drawn for it, in metres: at the shore, and more for every metre behind it. */
const OFF = { shore: 0.12, inland: 0.06 } as const;
/** So far, as the eye sees it (black is 0 and white 1), its colour may be from the even blend there: near the shore and behind it. */
const SHADE = { shore: 0.12, inland: 0.35, from: 3, to: 20 } as const;
/** Squares no wider than this are not cut up for their colour: the ripples would blur anything finer. */
const BLURRED = 2;
/** So many rows of corners are looked at in one step. */
const ROWS = 6;

/** Cuts the ground of an island, a square sheet with the paint of both its layers, down to the tiles of its picture. A step for a few rows of its corners, and one for each tile. */
export function* lightLand(sheet: THREE.BufferGeometry, seaLevel: number, shore: Shore): Generator<void, THREE.BufferGeometry[]> {
  const { position, normal, color, under } = sheet.attributes;
  const n = Math.round(Math.sqrt(position.count));
  const segments = n - 1;
  const corner = (x: number, z: number) => z * n + x;
  const height = (i: number) => position.getY(i) - seaLevel;
  const away = new Float32Array(n * n);
  /** The colour that is seen, as the eye tells shades apart: of the ground's two layers the one that lies open there. */
  const shown = new Float32Array(n * n * 3);
  for (let i = 0; i < away.length; i++) {
    away[i] = shore.away(position.getX(i), position.getZ(i));
    const layer = under && under.getW(i) > 0 ? under : color;
    for (let k = 0; k < 3; k++) shown[i * 3 + k] = Math.sqrt(Math.max(0, layer.getComponent(i, k)));
    if (i % (n * ROWS) === n * ROWS - 1) yield;
  }

  /** Whether nothing of a square can be in the picture: it lies under the water, or far too low for where it is. */
  const unseen = (x: number, z: number, wide: number) => {
    let [top, nearest] = [-Infinity, Infinity];
    for (let dz = 0; dz <= wide; dz++) {
      for (let dx = 0; dx <= wide; dx++) {
        const i = corner(Math.min(segments, x + dx), Math.min(segments, z + dz));
        top = Math.max(top, height(i));
        nearest = Math.min(nearest, away[i]);
      }
    }
    return top <= 0 || top < lowestSeen(nearest) * 0.5;
  };
  /** Whether a square is as good as the two triangles through its four corners. */
  const plain = (x: number, z: number, wide: number) => {
    const [a, b, c, d] = [corner(x, z), corner(x, z + wide), corner(x + wide, z + wide), corner(x + wide, z)];
    for (let dz = 0; dz <= wide; dz++) {
      for (let dx = 0; dx <= wide; dx++) {
        const i = corner(x + dx, z + dz);
        const [u, v] = [dx / wide, dz / wide];
        // Cut along the same diagonal as every square of the sheet.
        const blend = v >= u ? [1 - v, v - u, u, 0] : [1 - u, 0, v, u - v];
        const even = (value: (at: number) => number) => blend[0] * value(a) + blend[1] * value(b) + blend[2] * value(c) + blend[3] * value(d);
        if (Math.abs(even(height) - height(i)) > OFF.shore + OFF.inland * away[i]) return false;
        const far = clamp((away[i] - SHADE.from) / (SHADE.to - SHADE.from), 0, 1);
        const shade = SHADE.shore + (SHADE.inland - SHADE.shore) * far;
        if (wide > BLURRED) for (let k = 0; k < 3; k++) if (Math.abs(even((at) => shown[at * 3 + k]) - shown[i * 3 + k]) > shade) return false;
      }
    }
    return true;
  };

  const tiles: [x: number, z: number, wide: number][][] = [];
  const cut = (tile: [number, number, number][], x: number, z: number, wide: number): void => {
    if (x >= segments || z >= segments || unseen(x, z, wide)) return;
    if (wide === 1 || (x + wide <= segments && z + wide <= segments && plain(x, z, wide))) {
      tile.push([x, z, wide]);
      return;
    }
    const half = wide / 2;
    cut(tile, x, z, half);
    cut(tile, x + half, z, half);
    cut(tile, x, z + half, half);
    cut(tile, x + half, z + half, half);
  };
  for (let z = 0; z < segments; z += TILE) {
    for (let x = 0; x < segments; x += TILE) {
      const tile: [number, number, number][] = [];
      cut(tile, x, z, TILE);
      if (tile.length > 0) tiles.push(tile);
      yield;
    }
  }

  // Where a small square's corner lies on the edge of a big one, the big one gets a corner there too, or a gap would open between them.
  const used = new Uint8Array(n * n);
  for (const tile of tiles) for (const [x, z, wide] of tile) for (const [dx, dz] of [[0, 0], [wide, 0], [0, wide], [wide, wide]]) used[corner(x + dx, z + dz)] = 1;

  const made: THREE.BufferGeometry[] = [];
  for (const tile of tiles) {
    const numbers = new Map<number, number>();
    const drawn: number[] = [];
    const point = (at: number) => {
      const known = numbers.get(at);
      if (known !== undefined) return known;
      numbers.set(at, numbers.size);
      return numbers.size - 1;
    };
    for (const [x, z, wide] of tile) {
      const [a, b, c, d] = [corner(x, z), corner(x, z + wide), corner(x + wide, z + wide), corner(x + wide, z)];
      const rim: number[] = [];
      for (let i = 0; i < wide; i++) rim.push(a + i * n);
      for (let i = 0; i < wide; i++) rim.push(b + i);
      for (let i = wide; i > 0; i--) rim.push(d + i * n);
      for (let i = wide; i > 0; i--) rim.push(a + i);
      const kept = rim.filter((at) => used[at] === 1);
      if (kept.length === 4) drawn.push(...[a, b, c, a, c, d].map(point));
      else {
        const middle = point(corner(x + wide / 2, z + wide / 2));
        kept.forEach((at, i) => drawn.push(middle, point(at), point(kept[(i + 1) % kept.length])));
      }
    }
    const [places, facing, paint] = [new Float32Array(numbers.size * 3), new Float32Array(numbers.size * 3), new Float32Array(numbers.size * 4)];
    numbers.forEach((to, at) => {
      places.set([position.getX(at), position.getY(at), position.getZ(at)], to * 3);
      facing.set([normal.getX(at), normal.getY(at), normal.getZ(at)], to * 3);
      paint.set([shown[at * 3] ** 2, shown[at * 3 + 1] ** 2, shown[at * 3 + 2] ** 2, 1], to * 4);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(places, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(facing, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(paint, 4));
    geometry.setIndex(drawn);
    made.push(geometry);
    yield;
  }
  return made;
}

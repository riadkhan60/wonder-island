/**
 * Flat paint laid on uneven ground. The ground is a net of small triangles,
 * and paint that is laid on it has to bend exactly where they do, or the
 * grass shows through. So each patch is cut along the net's own lines, and
 * every piece of it lies in the face of the ground that is under it, lifted
 * by a hair. As far as the ground is level there is nothing to bend over, and
 * paint is laid in pieces as big as they come. No React in here: only shapes.
 */
import * as THREE from "three";
import { clamp } from "@/game/core/math";
import type { HeightGrid } from "@/game/world/heights";
import type { Point2 } from "@/game/world/types";

export type Corner = readonly [x: number, z: number];
/** A colour, or how to mix one for each corner of a patch from where that corner is. */
export type Wash = THREE.Color | ((out: THREE.Color, x: number, z: number) => void);

/** Whatever paint is laid on: it is told the corners of each patch, its colour, and how high the coat lies. */
export interface Canvas {
  lay(patch: readonly Corner[], colour: THREE.Color, lift: number): void;
}

/** Pieces smaller than this, in square metres, are too small to be seen, and are left out. */
const SLIVER = 1e-6;
/** Corners nearer together than this, in metres, are one corner. */
const NEAR = 1 / 1024;

/** What is left of a patch on the inner side of a line: where `inside` is not less than nothing. */
export function cut(corners: readonly Corner[], inside: (corner: Corner) => number): Corner[] {
  const left: Corner[] = [];
  for (let i = 0; i < corners.length; i++) {
    const here = corners[i];
    const next = corners[(i + 1) % corners.length];
    const a = inside(here);
    const b = inside(next);
    if (a >= 0) left.push(here);
    if (a >= 0 !== b >= 0) {
      const t = a / (a - b);
      left.push([here[0] + (next[0] - here[0]) * t, here[1] + (next[1] - here[1]) * t]);
    }
  }
  return left;
}

export class Drape {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly indices: number[] = [];
  private readonly made = new Map<string, number>();
  private readonly colour = new THREE.Color();
  private readonly cell: number;
  private readonly half: number;
  private coats = 0;

  constructor(private readonly grid: HeightGrid) {
    this.cell = grid.size / grid.segments;
    this.half = grid.size / 2;
  }

  private heightAt(ix: number, iz: number): number {
    const { heights, segments } = this.grid;
    const clampTo = (v: number) => Math.min(segments, Math.max(0, v));
    return heights[clampTo(iz) * (segments + 1) + clampTo(ix)];
  }

  /**
   * Lays one patch of paint: its corners in order round it, no dent in it,
   * `lift` metres above the ground.
   */
  lay(patch: readonly Corner[], wash: Wash, lift: number): void {
    const { cell, half } = this;
    const { segments } = this.grid;
    const coat = this.coats++;
    const xs = patch.map(([x]) => (x + half) / cell);
    const zs = patch.map(([, z]) => (z + half) / cell);
    const from = [Math.max(0, Math.floor(Math.min(...xs))), Math.max(0, Math.floor(Math.min(...zs)))];
    const to = [Math.min(segments - 1, Math.floor(Math.max(...xs))), Math.min(segments - 1, Math.floor(Math.max(...zs)))];
    const wide = to[0] - from[0] + 1;
    if (wide < 1 || to[1] < from[1]) return;
    const local = xs.map((x, i): Corner => [x, zs[i]]);
    /** What of the patch lies in each square of the net, row by row. */
    const squares: Corner[][] = [];
    for (let iz = from[1]; iz <= to[1]; iz++) {
      const row = cut(cut(local, ([, z]) => z - iz), ([, z]) => iz + 1 - z);
      for (let ix = from[0]; ix <= to[0]; ix++) squares.push(row.length < 3 ? [] : cut(cut(row, ([x]) => x - ix), ([x]) => ix + 1 - x));
    }
    const at = (ix: number, iz: number) => (iz - from[1]) * wide + ix - from[0];
    /** The squares that a bigger piece has covered already. */
    const covered = new Set<number>();
    const oneColour = wash instanceof THREE.Color;
    for (let iz = from[1]; iz <= to[1]; iz++) {
      for (let ix = from[0]; ix <= to[0]; ix++) {
        const square = squares[at(ix, iz)];
        if (square.length < 3 || covered.has(at(ix, iz))) continue;
        const height = this.heightAt(ix, iz);
        if (oneColour && this.levelAt(ix, iz, height)) {
          // As far west and east as it stays level, or there is nothing to lay, and then as far south as all of that does.
          const joins = (x: number, z: number) => squares[at(x, z)].length < 3 || (!covered.has(at(x, z)) && this.levelAt(x, z, height));
          let [west, east, south] = [ix, ix, iz];
          while (west > from[0] && joins(west - 1, iz)) west--;
          while (east < to[0] && joins(east + 1, iz)) east++;
          const rowJoins = (z: number) => {
            for (let x = west; x <= east; x++) if (!joins(x, z)) return false;
            return true;
          };
          while (south < to[1] && rowJoins(south + 1)) south++;
          for (let z = iz; z <= south; z++) for (let x = west; x <= east; x++) covered.add(at(x, z));
          const whole = cut(cut(cut(cut(local, ([x]) => x - west), ([x]) => east + 1 - x), ([, z]) => z - iz), ([, z]) => south + 1 - z);
          this.piece(whole, () => height, wash, lift, coat);
          continue;
        }
        // Each square of the net is two triangles, one either side of the line from its north-west corner to its south-east one.
        this.face(cut(square, ([x, z]) => z - iz - (x - ix)), ix, iz, true, wash, lift, coat);
        this.face(cut(square, ([x, z]) => x - ix - (z - iz)), ix, iz, false, wash, lift, coat);
      }
    }
  }

  /** Whether all four corners of a square of the net are at a height. */
  private levelAt(ix: number, iz: number, height: number): boolean {
    return this.heightAt(ix, iz) === height && this.heightAt(ix + 1, iz) === height && this.heightAt(ix, iz + 1) === height && this.heightAt(ix + 1, iz + 1) === height;
  }

  /** One piece of paint, all of it on one triangle of the ground. */
  private face(piece: readonly Corner[], ix: number, iz: number, south: boolean, wash: Wash, lift: number, coat: number): void {
    const nw = this.heightAt(ix, iz);
    const se = this.heightAt(ix + 1, iz + 1);
    const third = south ? this.heightAt(ix, iz + 1) : this.heightAt(ix + 1, iz);
    const [east, down] = south ? [se - third, third - nw] : [third - nw, se - third];
    this.piece(piece, (x, z) => nw + (x - ix) * east + (z - iz) * down, wash, lift, coat);
  }

  /** One flat piece of paint, unless it is too small to be seen. */
  private piece(piece: readonly Corner[], heightAt: (x: number, z: number) => number, wash: Wash, lift: number, coat: number): void {
    let area = 0;
    for (let i = 1; i + 1 < piece.length; i++) area += Math.abs((piece[i][0] - piece[0][0]) * (piece[i + 1][1] - piece[0][1]) - (piece[i + 1][0] - piece[0][0]) * (piece[i][1] - piece[0][1])) / 2;
    if (area * this.cell * this.cell < SLIVER) return;
    this.fan(piece.map(([x, z]) => this.corner(x, z, heightAt(x, z), wash, lift, coat)));
  }

  /** The triangles of a piece with these corners, each turned to face the sky. */
  private fan(corners: readonly number[]): void {
    for (let i = 1; i + 1 < corners.length; i++) {
      const [a, b, c] = [corners[0], corners[i], corners[i + 1]];
      if (a === b || b === c || a === c) continue;
      const p = this.positions;
      const up = (p[b * 3 + 2] - p[a * 3 + 2]) * (p[c * 3] - p[a * 3]) - (p[b * 3] - p[a * 3]) * (p[c * 3 + 2] - p[a * 3 + 2]);
      if (up === 0) continue;
      if (up > 0) this.indices.push(a, b, c);
      else this.indices.push(a, c, b);
    }
  }

  /** One corner, given in squares of the net: a new one, or the one already there in the same coat of paint. */
  private corner(gx: number, gz: number, y: number, wash: Wash, lift: number, coat: number): number {
    const x = gx * this.cell - this.half;
    const z = gz * this.cell - this.half;
    const key = `${coat}:${Math.round(x / NEAR)}:${Math.round(z / NEAR)}`;
    const known = this.made.get(key);
    if (known !== undefined) return known;
    const index = this.positions.length / 3;
    this.made.set(key, index);
    this.positions.push(x, y + lift, z);
    // Lit as the ground is there: by its slope over the squares round it, mixed from the corners of its square.
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const [fx, fz] = [gx - ix, gz - iz];
    const slope = (dx: number, dz: number) => {
      const at = (i: number, j: number) => (this.heightAt(i + dx, j + dz) - this.heightAt(i - dx, j - dz)) / (2 * this.cell);
      return (at(ix, iz) * (1 - fx) + at(ix + 1, iz) * fx) * (1 - fz) + (at(ix, iz + 1) * (1 - fx) + at(ix + 1, iz + 1) * fx) * fz;
    };
    const [sx, sz] = [slope(1, 0), slope(0, 1)];
    const long = Math.hypot(sx, 1, sz);
    this.normals.push(-sx / long, 1 / long, -sz / long);
    if (wash instanceof THREE.Color) this.colour.copy(wash);
    else wash(this.colour, x, z);
    this.colours.push(this.colour.r, this.colour.g, this.colour.b);
    return index;
  }

  /** All that was laid, in one piece. */
  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.setIndex(this.indices);
    if (this.positions.length > 0) {
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
    return geometry;
  }
}

/** How many corners a round patch takes so that nobody sees them: nowhere do they cut off more than a centimetre and a half of it. */
export const roundness = (radius: number) => Math.max(8, Math.ceil(Math.PI * Math.sqrt(radius / 0.03)));

/** A line whose corners are rounded off, each as softly as it can be without straying further than `slack` metres from the line, or taking more than half of a stretch. */
export function softened(points: readonly Point2[], slack: number): Point2[] {
  const out: Point2[] = [points[0]];
  for (let i = 1; i + 1 < points.length; i++) {
    const [before, here, after] = [points[i - 1], points[i], points[i + 1]];
    const [come, go] = [Math.hypot(here.x - before.x, here.z - before.z), Math.hypot(after.x - here.x, after.z - here.z)];
    const [ux, uz, vx, vz] = [(here.x - before.x) / come, (here.z - before.z) / come, (after.x - here.x) / go, (after.z - here.z) / go];
    const turn = Math.acos(clamp(ux * vx + uz * vz, -1, 1));
    if (turn < 0.02) {
      out.push(here);
      continue;
    }
    const reach = Math.min((2 * slack) / Math.sin(turn / 2), come / 2, go / 2);
    // It turns fastest halfway round. As many steps before that as after it, so that one of its points is there, where it cuts off the most.
    const steps = 2 * Math.ceil(Math.tan(turn / 2) / 0.24);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const [a, b] = [reach * (1 - t) ** 2, reach * t ** 2];
      const p = { x: here.x - ux * a + vx * b, z: here.z - uz * a + vz * b };
      const last = out[out.length - 1];
      if (Math.hypot(p.x - last.x, p.z - last.z) > 1e-6) out.push(p);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/**
 * A way as patches to lay, `half` metres to either side of its middle line: one
 * for each stretch of it or, where `pieces` says so, that many, one after
 * another. Its corners are filled and its ends are round; one that comes back
 * to where it began has no ends.
 */
export function wayPatches(points: readonly Point2[], half: number, pieces: (from: Point2, to: Point2, long: number) => number = () => 1): Corner[][] {
  const closed = Math.hypot(points[0].x - points[points.length - 1].x, points[0].z - points[points.length - 1].z) < 0.01;
  const n = points.length - 1;
  const way = (i: number): Corner => {
    const [a, b] = [points[i], points[i + 1]];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    return [(b.x - a.x) / long, (b.z - a.z) / long];
  };
  /** The two edges of the way at one of its points: straight across at an end, and shared by both stretches at a corner. */
  const across = (i: number): [Corner, Corner] => {
    const before = i > 0 ? way(i - 1) : closed ? way(n - 1) : way(0);
    const after = i < n ? way(i) : closed ? way(0) : way(n - 1);
    const [x, z] = [before[0] + after[0], before[1] + after[1]];
    const long = Math.hypot(x, z);
    const [ax, az] = [x / long, z / long];
    const reach = half / (ax * after[0] + az * after[1]);
    const p = points[i];
    return [
      [p.x + az * reach, p.z - ax * reach],
      [p.x - az * reach, p.z + ax * reach],
    ];
  };
  const on = (from: Corner, to: Corner, t: number): Corner => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  const patches: Corner[][] = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [across(i), across(i + 1)];
    const count = pieces(points[i], points[i + 1], Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z));
    for (let k = 0; k < count; k++) patches.push([on(a[0], b[0], k / count), on(a[0], b[0], (k + 1) / count), on(a[1], b[1], (k + 1) / count), on(a[1], b[1], k / count)]);
  }
  const sides = roundness(half);
  if (!closed) for (const end of [points[0], points[n]]) patches.push(Array.from({ length: sides }, (_, k): Corner => [end.x + Math.cos((k / sides) * Math.PI * 2) * half, end.z + Math.sin((k / sides) * Math.PI * 2) * half]));
  return patches;
}

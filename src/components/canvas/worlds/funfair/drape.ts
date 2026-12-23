/**
 * Flat paint laid on uneven ground. The ground is a net of small triangles,
 * and paint that is laid on it has to bend exactly where they do, or the
 * grass shows through. So each patch is cut along the net's own lines, and
 * every piece of it lies in the face of the ground that is under it, lifted
 * by a hair. No React in here: only shapes.
 */
import * as THREE from "three";
import type { HeightGrid } from "@/game/world/heights";

export type Corner = readonly [x: number, z: number];
/** A colour, or how to mix one for each corner of a patch from where that corner is. */
export type Wash = THREE.Color | ((out: THREE.Color, x: number, z: number) => void);

/** Pieces smaller than this, in square metres, are too small to be seen, and are left out. */
const SLIVER = 1e-6;
/** Corners nearer together than this, in metres, are one corner. */
const NEAR = 1 / 1024;

/** What is left of a patch on the inner side of a line: where `inside` is not less than nothing. */
function cut(corners: readonly Corner[], inside: (corner: Corner) => number): Corner[] {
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
    const local = xs.map((x, i): Corner => [x, zs[i]]);
    for (let iz = from[1]; iz <= to[1]; iz++) {
      const row = cut(cut(local, ([, z]) => z - iz), ([, z]) => iz + 1 - z);
      if (row.length < 3) continue;
      for (let ix = from[0]; ix <= to[0]; ix++) {
        const square = cut(cut(row, ([x]) => x - ix), ([x]) => ix + 1 - x);
        if (square.length < 3) continue;
        // Each square of the net is two triangles, one either side of the line from its north-west corner to its south-east one.
        this.face(cut(square, ([x, z]) => z - iz - (x - ix)), ix, iz, true, wash, lift, coat);
        this.face(cut(square, ([x, z]) => x - ix - (z - iz)), ix, iz, false, wash, lift, coat);
      }
    }
  }

  /** One piece of paint, all of it on one triangle of the ground. */
  private face(piece: readonly Corner[], ix: number, iz: number, south: boolean, wash: Wash, lift: number, coat: number): void {
    let area = 0;
    for (let i = 1; i + 1 < piece.length; i++) area += Math.abs((piece[i][0] - piece[0][0]) * (piece[i + 1][1] - piece[0][1]) - (piece[i + 1][0] - piece[0][0]) * (piece[i][1] - piece[0][1])) / 2;
    if (piece.length < 3 || area * this.cell * this.cell < SLIVER) return;
    const nw = this.heightAt(ix, iz);
    const se = this.heightAt(ix + 1, iz + 1);
    const third = south ? this.heightAt(ix, iz + 1) : this.heightAt(ix + 1, iz);
    const [east, down] = south ? [se - third, third - nw] : [third - nw, se - third];
    const corners = piece.map(([x, z]) => this.corner(x, z, nw + (x - ix) * east + (z - iz) * down, wash, lift, coat));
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

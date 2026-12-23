/**
 * Flat paint: any number of shapes lying on the ground of Cogwheel City, each
 * of one colour, gathered into one piece that faces the sky.
 */
import * as THREE from "three";
import { terrainHeight } from "@/game/world/city/terrain";
import type { Point2 } from "@/game/world/types";

/** Anything smaller than this, in square metres, is left out: it would look like a crumb. */
const CRUMB = 0.02;

/** The size of a shape, in square metres: more than nothing when its corners go round the way that shows it from above. */
export const areaOf = (shape: readonly Point2[]) =>
  shape.reduce((sum, p, i) => {
    const q = shape[(i + 1) % shape.length];
    return sum + (p.z * q.x - p.x * q.z) / 2;
  }, 0);

/** What is left of a shape with straight sides, and no dent in it, on the side of a line that is kept: through `at`, the side that (x, z) points to. */
export function trimmed(shape: readonly Point2[], at: Point2, x: number, z: number): Point2[] {
  const over = (p: Point2) => (p.x - at.x) * x + (p.z - at.z) * z;
  return shape.flatMap((p, i) => {
    const q = shape[(i + 1) % shape.length];
    const [here, next] = [over(p), over(q)];
    const kept = here >= 0 ? [p] : [];
    if (here >= 0 === next >= 0) return kept;
    const t = here / (here - next);
    return [...kept, { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }];
  });
}

export class FlatPaint {
  private readonly positions: number[] = [];
  private readonly colours: number[] = [];
  private readonly indices: number[] = [];
  private readonly colour = new THREE.Color();

  /** Lays a shape with straight sides, and no dent in it, so high above the ground. Its corners go round it either way. */
  lay(shape: readonly Point2[], colour: string, lift: number): void {
    const area = shape.length < 3 ? 0 : areaOf(shape);
    if (Math.abs(area) < CRUMB) return;
    const first = this.positions.length / 3;
    this.colour.set(colour);
    for (const { x, z } of area > 0 ? shape : [...shape].reverse()) {
      this.positions.push(x, terrainHeight(x, z) + lift, z);
      this.colours.push(this.colour.r, this.colour.g, this.colour.b);
    }
    for (let i = 1; i + 1 < shape.length; i++) this.indices.push(first, first + i, first + i + 1);
  }

  /** Lays a patch with its sides along the compass. */
  box(west: number, east: number, north: number, south: number, colour: string, lift: number): void {
    this.lay([{ x: west, z: north }, { x: east, z: north }, { x: east, z: south }, { x: west, z: south }], colour, lift);
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

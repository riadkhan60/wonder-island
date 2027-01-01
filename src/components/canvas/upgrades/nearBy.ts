import * as THREE from "three";

/** One number for each cell of space. Two cells may have the same one, which only means that a few points more are asked. */
const cell = (x: number, y: number, z: number): number => Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);

/**
 * Points sorted by where they lie, for whoever asks how near the nearest of
 * them is to a place, and never cares for one farther away than `reach`: so
 * only those in the cells round about that place have to be looked at.
 */
export class PointsNearBy {
  private readonly cells = new Map<number, THREE.Vector3[]>();

  constructor(private readonly reach: number) {}

  add(point: THREE.Vector3): void {
    const key = cell(Math.floor(point.x / this.reach), Math.floor(point.y / this.reach), Math.floor(point.z / this.reach));
    const own = this.cells.get(key);
    if (own) own.push(point);
    else this.cells.set(key, [point]);
  }

  /** The square of the way to the nearest point, or that of the whole reach where none is nearer. */
  nearest(place: THREE.Vector3): number {
    const { cells, reach } = this;
    let near = reach ** 2;
    const [x, y, z] = [Math.floor(place.x / reach), Math.floor(place.y / reach), Math.floor(place.z / reach)];
    for (let i = x - 1; i <= x + 1; i++) {
      for (let j = y - 1; j <= y + 1; j++) {
        for (let k = z - 1; k <= z + 1; k++) {
          const own = cells.get(cell(i, j, k));
          if (own) for (const point of own) near = Math.min(near, place.distanceToSquared(point));
        }
      }
    }
    return near;
  }
}

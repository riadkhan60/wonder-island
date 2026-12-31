/**
 * A mason for flat-sided things: four-sided faces and plain blocks laid one
 * by one into a single painted geometry, each face lit flat the way it looks.
 * The tracks, the platform and the viaduct are built with it: many thousands
 * of faces that would cost far more as models merged together one by one.
 */
import * as THREE from "three";
import { madeBy, madeOf, type Vec3 } from "../../lib/geometry";

export class Mason {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  /** The colour every triangle was laid in, or that it is turf. */
  private readonly laid: string[] = [];
  private readonly colour = new THREE.Color();
  private readonly u = new THREE.Vector3();
  private readonly v = new THREE.Vector3();

  /** A four-sided face, its corners going round anticlockwise as seen from the side it is looked at from. */
  face(a: Vec3, b: Vec3, c: Vec3, d: Vec3, colour: string): void {
    // The two lines from corner to corner give the way it looks, even where two corners meet in a point.
    this.u.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    this.v.set(d[0] - b[0], d[1] - b[1], d[2] - b[2]);
    this.u.cross(this.v).normalize();
    this.colour.set(colour);
    this.laid.push(colour, colour);
    for (const p of [a, b, c, a, c, d]) {
      this.positions.push(p[0], p[1], p[2]);
      this.normals.push(this.u.x, this.u.y, this.u.z);
      this.colours.push(this.colour.r, this.colour.g, this.colour.b);
    }
  }

  /** A four-sided piece of ground, laid like a face, but with a colour and a way it looks for each corner: so it runs on into its neighbours without an edge. */
  turf(corners: readonly [Vec3, Vec3, Vec3, Vec3], look: (p: Vec3, normal: THREE.Vector3, colour: THREE.Color) => void): void {
    const [a, b, c, d] = corners;
    this.laid.push("turf", "turf");
    for (const p of [a, b, c, a, c, d]) {
      look(p, this.u, this.colour);
      this.positions.push(p[0], p[1], p[2]);
      this.normals.push(this.u.x, this.u.y, this.u.z);
      this.colours.push(this.colour.r, this.colour.g, this.colour.b);
    }
  }

  /**
   * A block on the ground without the face underneath it: its middle, half
   * its size across and along, its foot and its top, turned by `yaw`; its top
   * may have a colour of its own.
   */
  block(x: number, z: number, halfWide: number, halfLong: number, foot: number, top: number, yaw: number, side: string, over = side): void {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const at = (across: number, y: number, along: number): Vec3 => [x + across * halfWide * cos + along * halfLong * sin, y, z - across * halfWide * sin + along * halfLong * cos];
    this.face(at(-1, top, 1), at(1, top, 1), at(1, top, -1), at(-1, top, -1), over);
    for (const [ax, az, bx, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const) {
      this.face(at(ax, foot, az), at(bx, foot, bz), at(bx, top, bz), at(ax, top, az), side);
    }
  }

  /** How many triangles have been laid so far. */
  get triangles(): number {
    return this.positions.length / 9;
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const count = this.positions.length / 3;
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colours, 3));
    // No tint and no sway, as every painted part says (see `paint`), so it can be merged with them.
    geometry.setAttribute("traits", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const of = (corner: number) => this.laid[Math.floor(corner / 3)];
    madeBy(geometry, of);
    return this.laid.includes("turf") ? madeOf(geometry, "moss", (corner) => of(corner) === "turf") : geometry;
  }
}

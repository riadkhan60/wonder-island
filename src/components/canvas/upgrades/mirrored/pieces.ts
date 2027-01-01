/**
 * All that is in the picture in the water as one mesh: light copies in their
 * places, drawn with one call. What is new comes softly and what is gone goes
 * softly, for nothing may blink in the water; and what one cannot see just
 * now is not drawn.
 */
import * as THREE from "three";
import { upsideDown } from "./upsideDown";

/** One light copy in its place. */
export interface Piece {
  /** Its number in the mesh. */
  readonly id: number;
  readonly triangles: number;
  readonly tint: THREE.Color;
  readonly shape: THREE.BufferGeometry;
  /** The ball round its shape, and where that is in the water. */
  readonly round: THREE.Sphere;
  readonly image: THREE.Sphere;
  /** Whether it is to be seen, and how much of it is there: 0 is nothing and 1 all. */
  wanted: boolean;
  readonly there: number;
  /** What weighs most is the last to be left out when there is not enough room. */
  weight: number;
}

/** What comes or goes takes so long. */
export const FADE_SECONDS = 0.5;

/** Room for so much at first; it doubles whenever it is full. */
const FIRST = { copies: 256, corners: 4096, indices: 12288 } as const;

const paint = new THREE.Vector4();

export class Pieces {
  readonly mesh: THREE.BatchedMesh;
  private readonly all: Piece[] = [];
  /** The shapes the mesh has, each with its number there and how many copies have it. */
  private readonly shapes = new Map<THREE.BufferGeometry, { readonly id: number; copies: number }>();
  private corners = FIRST.corners as number;
  private indices = FIRST.indices as number;

  constructor(
    material: THREE.Material,
    private readonly seaLevel: number,
  ) {
    const mesh = new THREE.BatchedMesh(FIRST.copies, FIRST.corners, FIRST.indices, material);
    mesh.name = "island in the water";
    // Told below which of its copies are seen.
    mesh.frustumCulled = mesh.perObjectFrustumCulled = mesh.sortObjects = false;
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(upsideDown(seaLevel));
    this.mesh = mesh;
  }

  /** Puts a copy of a shape in its place. Nothing of it is there at first. */
  add(shape: THREE.BufferGeometry, place: THREE.Matrix4, tint: THREE.Color): Piece {
    const { mesh } = this;
    let known = this.shapes.get(shape);
    if (!known) {
      const [corners, indices] = [shape.attributes.position.count, shape.index!.count];
      const lacksRoom = () => mesh.unusedVertexCount < corners || mesh.unusedIndexCount < indices;
      // What has been let go has left room between the others.
      if (lacksRoom()) mesh.optimize();
      if (lacksRoom()) {
        this.corners = Math.max(this.corners * 2, this.corners + corners);
        this.indices = Math.max(this.indices * 2, this.indices + indices);
        mesh.setGeometrySize(this.corners, this.indices);
      }
      known = { id: mesh.addGeometry(shape), copies: 0 };
      this.shapes.set(shape, known);
      if (!shape.boundingSphere) shape.computeBoundingSphere();
    }
    if (mesh.instanceCount >= mesh.maxInstanceCount) mesh.setInstanceCount(mesh.maxInstanceCount * 2);
    known.copies++;
    const piece: Piece = { id: mesh.addInstance(known.id), triangles: shape.index!.count / 3, tint: tint.clone(), shape, round: shape.boundingSphere!, image: new THREE.Sphere(), wanted: false, there: 0, weight: 0 };
    mesh.setVisibleAt(piece.id, false);
    this.set(piece, 0);
    this.stand(piece, place);
    this.all.push(piece);
    return piece;
  }

  /** Puts a piece somewhere else. */
  stand(piece: Piece, place: THREE.Matrix4): void {
    this.mesh.setMatrixAt(piece.id, place);
    const { center } = piece.image.copy(piece.round).applyMatrix4(place);
    center.y = 2 * this.seaLevel - center.y;
  }

  /** Has so much of a piece there at once. */
  set(piece: Piece, there: number): void {
    (piece as { there: number }).there = there;
    this.mesh.setColorAt(piece.id, paint.set(piece.tint.r, piece.tint.g, piece.tint.b, there));
  }

  remove(piece: Piece): void {
    this.mesh.deleteInstance(piece.id);
    this.shapes.get(piece.shape)!.copies--;
    this.all.splice(this.all.indexOf(piece), 1);
  }

  /** Lets go of a shape, unless a copy still has it. Gives whether it is gone. */
  letGo(shape: THREE.BufferGeometry): boolean {
    const known = this.shapes.get(shape);
    if (known && known.copies > 0) return false;
    if (known) this.mesh.deleteGeometry(known.id);
    this.shapes.delete(shape);
    return true;
  }

  /** Puts what weighs most first. */
  sort(): void {
    this.all.sort((a, b) => b.weight - a.weight);
  }

  /** Lets what is wanted come and the rest go, as far as they do in so many seconds. */
  fade(seconds: number): void {
    const step = seconds / FADE_SECONDS;
    for (let i = 0; i < this.all.length; i++) {
      const piece = this.all[i];
      const there = piece.wanted ? Math.min(1, piece.there + step) : Math.max(0, piece.there - step);
      if (there !== piece.there) this.set(piece, there);
    }
  }

  /** Has only what lies in the view drawn, and no more triangles of it than there is room for. Gives how many there are. */
  show(sees: THREE.Frustum, room: number): number {
    let sum = 0;
    for (let i = 0; i < this.all.length; i++) {
      const piece = this.all[i];
      const seen = piece.there > 0 && sum + piece.triangles <= room && sees.intersectsSphere(piece.image);
      if (seen) sum += piece.triangles;
      this.mesh.setVisibleAt(piece.id, seen);
    }
    return sum;
  }

  dispose(): void {
    this.mesh.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

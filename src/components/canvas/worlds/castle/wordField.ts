/**
 * Everything in the castle that is read, drawn in one batch: what the word
 * games are played with, and the leaves of the sleepy windows. Each frame the
 * batch is told what is to be seen and where (`castleKit.ts`, `windows.ts`).
 * It lets each thing grow when it comes, glide to where it has to go, and
 * shrink away when it is no longer asked for. Shapes are built when they are
 * first wanted, a few in a frame, and forgotten when their room is needed.
 */
import * as THREE from "three";
import { dampAngle, expDamp } from "@/game/core/math";
import { withoutMarks } from "../../lib/geometry";
import { popScale } from "../canyon/playKit";
import type { Thing } from "./castleKit";
import { buildLook, type Look } from "./wordModels";

/** How quickly a thing goes to its place (see `expDamp`), unless it has a pace of its own. */
const PACE = 11;
/** Seconds a thing takes to grow when it comes, and to shrink when it goes. */
const GROW = 0.32;
const SHRINK = 0.16;
/** The most shapes that are built in one frame: a turn never begins with a stop. */
const BUILT_A_FRAME = 2;
/** How the arrow nods over what it points at: so far, so quickly. */
const NOD = { far: 0.22, quick: 4.2 } as const;

/** What the batch has to know of the moment. */
export interface WordView {
  dt: number;
  /** A clock for the arrow to nod by. */
  time: number;
  /** How the camera is turned: the arrow looks into it. */
  facing: THREE.Quaternion;
  /** Whether nothing should move that need not: the child's device asks for less motion. */
  still: boolean;
}

interface Piece {
  /** What it looks like in the batch, and its place there; none until its shape has been built. */
  look: Look | null;
  instance: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  tip: number;
  lean: number;
  size: number;
  /** Seconds since it came; and since it was last asked for. */
  age: number;
  gone: number;
  asked: boolean;
}

const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const scale = new THREE.Vector3();
const turn = new THREE.Quaternion();
const angles = new THREE.Euler(0, 0, 0, "YXZ");

export class WordField {
  readonly mesh: THREE.BatchedMesh;
  private readonly pieces = new Map<string, Piece>();
  /** The shapes that are in the batch. */
  private readonly shapes = new Map<Look, number>();
  /** Places in the batch that nothing is in just now. */
  private readonly free: number[] = [];
  /** How many places there are, taken or free. */
  places = 0;
  /** How much the batch can hold. */
  readonly room: { corners: number; index: number };

  constructor(material: THREE.Material, room = { corners: 26_000, index: 44_000 }) {
    this.room = { ...room };
    this.mesh = new THREE.BatchedMesh(32, room.corners, room.index, material);
    this.mesh.name = "what is read in the castle";
    // Each thing in it is looked for in the picture on its own.
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** How many shapes the batch holds. */
  get size(): number {
    return this.shapes.size;
  }

  /** Draws these things and nothing else, `dt` seconds after the last time. */
  draw(things: readonly Thing[], view: WordView): void {
    for (const piece of this.pieces.values()) piece.asked = false;
    let builds = BUILT_A_FRAME;
    for (const thing of things) {
      const piece = this.pieceFor(thing);
      if (piece.look !== thing.look) {
        // A shape that is not there yet is waited for: until then the thing is as it was, or not to be seen.
        if (this.shapes.has(thing.look) || builds-- > 0) this.wear(piece, thing.look);
      }
      move(piece, thing, view);
    }
    let any = false;
    for (const [key, piece] of this.pieces) {
      if (!piece.asked) {
        piece.gone += view.dt;
        if (piece.gone >= SHRINK || piece.look === null) {
          this.letGo(key, piece);
          continue;
        }
      }
      if (piece.look === null) continue;
      any = true;
      const size = piece.size * popScale(piece.age, GROW) * (1 - piece.gone / SHRINK);
      this.mesh.setVisibleAt(piece.instance, size > 0.001);
      if (size > 0.001) this.mesh.setMatrixAt(piece.instance, this.matrixOf(piece, size, view));
    }
    this.mesh.visible = any;
  }

  dispose(): void {
    this.mesh.dispose();
  }

  private pieceFor(thing: Thing): Piece {
    let piece = this.pieces.get(thing.key);
    if (!piece) {
      const { x, y, z } = thing.from ?? thing;
      piece = { look: null, instance: -1, x, y, z, yaw: thing.yaw ?? 0, tip: thing.tip ?? 0, lean: 0, size: thing.size ?? 1, age: 0, gone: 0, asked: true };
      this.pieces.set(thing.key, piece);
    }
    piece.asked = true;
    piece.gone = 0;
    return piece;
  }

  private matrixOf(piece: Piece, size: number, { facing, still, time }: WordView): THREE.Matrix4 {
    const arrow = piece.look === "pointer";
    const nod = arrow && !still ? NOD.far * (0.5 + 0.5 * Math.sin(time * NOD.quick)) : 0;
    if (arrow) turn.copy(facing);
    else turn.setFromEuler(angles.set(piece.tip, piece.yaw, piece.lean, "YXZ"));
    return matrix.compose(place.set(piece.x, piece.y + nod, piece.z), turn, scale.setScalar(size));
  }

  /** Gives a thing its shape, which is built first if it is not there. */
  private wear(piece: Piece, look: Look): void {
    let shape = this.shapes.get(look);
    if (shape === undefined) {
      shape = this.add(look);
      this.shapes.set(look, shape);
    }
    if (piece.look === null) piece.instance = this.takePlace(shape);
    else this.mesh.setGeometryIdAt(piece.instance, shape);
    piece.look = look;
  }

  private takePlace(shape: number): number {
    const again = this.free.pop();
    if (again !== undefined) {
      this.mesh.setGeometryIdAt(again, shape);
      return again;
    }
    if (this.places >= this.mesh.maxInstanceCount) this.mesh.setInstanceCount(this.places * 2);
    this.places++;
    return this.mesh.addInstance(shape);
  }

  private letGo(key: string, piece: Piece): void {
    this.pieces.delete(key);
    if (piece.look === null) return;
    this.mesh.setVisibleAt(piece.instance, false);
    this.free.push(piece.instance);
  }

  /** Puts a shape into the batch: first into the room there is, then into that of shapes nobody needs, and then into more. */
  private add(look: Look): number {
    const shape = buildLook(look);
    const [corners, index] = [shape.attributes.position.count, shape.index!.count];
    if (!this.fits(corners, index)) this.forget();
    if (!this.fits(corners, index)) {
      this.room.corners = Math.ceil(Math.max(this.room.corners * 1.5, this.room.corners + corners));
      this.room.index = Math.ceil(Math.max(this.room.index * 1.5, this.room.index + index));
      this.mesh.setGeometrySize(this.room.corners, this.room.index);
    }
    const id = this.mesh.addGeometry(withoutMarks(shape));
    shape.dispose();
    return id;
  }

  private fits(corners: number, index: number): boolean {
    return this.mesh.unusedVertexCount >= corners && this.mesh.unusedIndexCount >= index;
  }

  /** Forgets every shape that nothing wears now, and closes the gaps they leave. */
  private forget(): void {
    const worn = new Set<Look>();
    for (const { look } of this.pieces.values()) if (look) worn.add(look);
    // A place that is free has to have some shape: it goes with the shape it had, and is made anew when it is needed.
    for (const [look, shape] of this.shapes) {
      if (worn.has(look)) continue;
      const lost = this.free.filter((instance) => this.mesh.getGeometryIdAt(instance) === shape);
      this.mesh.deleteGeometry(shape);
      this.shapes.delete(look);
      this.places -= lost.length;
      this.free.splice(0, this.free.length, ...this.free.filter((instance) => !lost.includes(instance)));
    }
    this.mesh.optimize();
  }
}

/** Takes a thing a frame nearer to where it is to be. What sways or shakes does so at once, so that nothing of it is lost. */
function move(piece: Piece, thing: Thing, { dt }: WordView): void {
  // It grows from when it can be seen.
  if (piece.look !== null) piece.age += dt;
  const pace = thing.pace ?? PACE;
  piece.x = expDamp(piece.x, thing.x, pace, dt);
  piece.y = expDamp(piece.y, thing.y, pace, dt);
  piece.z = expDamp(piece.z, thing.z, pace, dt);
  piece.yaw = dampAngle(piece.yaw, thing.yaw ?? 0, pace, dt);
  piece.tip = dampAngle(piece.tip, thing.tip ?? 0, pace, dt);
  piece.lean = thing.lean ?? 0;
  piece.size = expDamp(piece.size, thing.size ?? 1, pace, dt);
}

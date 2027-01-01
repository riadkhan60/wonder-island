/**
 * The island as its water shows it, kept in step with the running scene. It
 * finds for itself what stands there, makes light copies of what is near the
 * water while the game goes on, and draws them upside down before each
 * picture in which there is water. What stands still is chosen once, for
 * every place and every way one may look from there; what goes about has a
 * share of the room to itself, Milo first.
 */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import type { HeightGrid } from "@/game/world/heights";
import { workFor } from "../../lib/background";
import { asPut } from "../../lib/nearShade";
import { simplifierReady } from "../../lib/simplify";
import type { WorldLook } from "../../worlds/types";
import { afterArrival } from "../afterArrival";
import { chosenOf } from "./choice";
import { lightLand } from "./land";
import { Picture } from "./picture";
import { Pieces, type Piece } from "./pieces";
import { lightShapes } from "./shapes";
import { shoreOf } from "./shore";
import { canBeSeen, type Filler, fillerOf, isLand } from "./things";
import { islandUniforms } from "./uniforms";
import { upsideDownMaterial } from "./upsideDown";
import { watersOf, waterShows } from "./view";

/** The scene is looked round for what is new or gone every so many seconds. */
const LOOKS = 0.5;
/** So many milliseconds the copies may take between two pictures. */
const TURN = 3;
/** The island comes up in the water over so many seconds. */
const COMES = 1;
/** What goes about gets so large a share of the room. */
const GOES_ABOUT = 0.25;
/** What is in the picture already counts for so much more than what would like to be. */
const STUBBORN = 1.5;
/** So near to where Milo is, in metres, everything is a part of him or carries him, and counts for so much more than anything else that goes about. */
const MILO = { near: 1.6, counts: 100 } as const;
/** What goes about so far from him, in metres, counts for half of what it would beside him, and further away for less and less. */
const NEAR = 15;
/** An arm or an ear is judged as if it reached so many metres further to all sides, as the body does that it belongs to. */
const BODY = 0.5;
/** What is less than this, in metres, from where it was found still stands there. */
const STILL = 0.05;
/** Of a crowd of more copies than this that goes about nothing is shown. */
const CROWD = 200;

/** One light copy of a part of something, and how it is judged. */
interface Part {
  readonly piece: Piece;
  /** Which of the copies of its mesh it is. */
  readonly copy: number;
  readonly box: THREE.Box3;
  /** Where the middle of its image was when it was made. */
  readonly stood: THREE.Vector3;
  chosen: boolean;
}

/** What a mesh becomes in the water: a shape for each of its parts. */
interface Light {
  readonly name: string;
  readonly shapes: readonly THREE.BufferGeometry[];
}
const NOTHING: Light = { name: "", shapes: [] };

/** A mesh of the scene, as far as the picture in the water knows it. */
interface Source {
  readonly mesh: THREE.Mesh;
  /** What its light copies were made of, and of how many copies of it. */
  shape: THREE.BufferGeometry;
  copies: number;
  /** The light copies it has in the picture, and the shapes these can have, with the name they are kept under. */
  parts: Part[];
  light: Light;
  /** Whether its light copies are still to be made. */
  waiting: boolean;
  /** Whether nothing is left of it in a light copy, as of a garland of crumbs: then there is nothing to make of it, however often it comes by. */
  nothing: boolean;
  /** Where it stood when it was last looked at. */
  readonly stood: THREE.Matrix4;
  version: number;
  moves: boolean;
  shown: boolean;
  /** Which look round the scene found it last. */
  found: number;
}

const copiesOf = (mesh: THREE.Mesh): number => ((mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1);
const versionOf = (mesh: THREE.Mesh): number => ((mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).instanceMatrix.version : 0);

/** Where one of the copies of a mesh stands in the world. Which of a crowd it is does not change when they are drawn in another order. */
function standOf(mesh: THREE.Mesh, copy: number, stand: THREE.Matrix4): THREE.Matrix4 {
  if (!(mesh as THREE.InstancedMesh).isInstancedMesh) return stand.copy(mesh.matrixWorld);
  stand.fromArray(asPut(mesh)?.places ?? (mesh as THREE.InstancedMesh).instanceMatrix.array, copy * 16);
  return stand.premultiply(mesh.matrixWorld);
}

/** The colour of its own that one of the copies of a mesh has, or white. */
function tintOf(mesh: THREE.Mesh, copy: number, tint: THREE.Color): THREE.Color {
  const colours = asPut(mesh)?.colours ?? (mesh as THREE.InstancedMesh).instanceColor?.array;
  return colours ? tint.setRGB(colours[copy * 3], colours[copy * 3 + 1], colours[copy * 3 + 2]) : tint.set(0xffffff);
}

/** Whether a mesh is drawn, as far as its own switch and those of all it hangs on say so. */
function isShown(mesh: THREE.Object3D): boolean {
  for (let object: THREE.Object3D | null = mesh; object; object = object.parent) if (!object.visible) return false;
  return true;
}
function isIn(scene: THREE.Object3D, mesh: THREE.Object3D): boolean {
  for (let object: THREE.Object3D | null = mesh; object; object = object.parent) if (object === scene) return true;
  return false;
}

const [stand, view] = [new THREE.Matrix4(), new THREE.Matrix4()];
const box = new THREE.Box3();
const tint = new THREE.Color();
const sees = new THREE.Frustum();

export class IslandInWater {
  readonly picture = new Picture();
  /** Where Milo is, if anybody says so. */
  milo: { readonly x: number; readonly z: number } | null = null;

  private readonly pieces: Pieces;
  private readonly under = new THREE.Scene();
  private readonly waters: THREE.Box3[];
  private readonly sources = new Map<THREE.Mesh, Source>();
  /** The light copies made so far, by the shape and the colour they are of. */
  private readonly shapes = new Map<string, Light>();
  private readonly land: { piece: Piece; fills: number }[] = [];
  private ground: THREE.Mesh | null = null;
  private fills: Filler = () => 0;
  /** Everything that goes about, heaviest first. */
  private readonly goers: { source: Source; part: Part }[] = [];
  private stirred = false;
  private last = 0;
  private looked = -Infinity;
  private looks = 0;
  private shows = 0;
  private ready = false;
  /** Whether light copies are being made, and how to stop that. */
  private busy = false;
  private stop: () => void = () => undefined;
  private gone = false;

  constructor(
    private readonly grid: HeightGrid,
    private readonly seaLevel: number,
    light: WorldLook["light"],
    /** So many triangles may be drawn at the most. */
    private readonly room: number,
    private readonly background: typeof afterArrival = afterArrival,
    private readonly able: typeof simplifierReady = simplifierReady,
  ) {
    this.pieces = new Pieces(upsideDownMaterial(light, seaLevel), seaLevel);
    this.waters = watersOf(grid, seaLevel);
    this.under.add(this.pieces.mesh);
    this.under.updateMatrixWorld(true);
    islandUniforms.uIsland.value = this.picture.target.texture;
    islandUniforms.uIslandDepth.value = this.picture.target.depthTexture;
    islandUniforms.uIslandLens.value.copy(this.picture.lens);
    islandUniforms.uIslandShows.value = 0;
  }

  /** Draws the island as the water of the coming picture shows it, or nothing if there is no water in that. */
  readonly draw = (gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void => {
    const now = performance.now() / 1000;
    const seconds = Math.min(0.1, now - this.last);
    this.last = now;
    islandUniforms.uIslandShows.value = 0;
    // Everything has been moved for this picture already, but only the picture itself would say where that puts it in the world.
    scene.updateMatrixWorld();
    if (now - this.looked >= LOOKS) {
      this.looked = now;
      this.lookRound(scene);
    }
    if (!this.ready) return;
    this.follow();
    this.pieces.fade(seconds);

    this.picture.aim(gl, camera);
    const { eye } = this.picture;
    sees.setFromProjectionMatrix(view.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    if (!waterShows(this.waters, sees) || this.pieces.show(sees, this.room) === 0 || !this.picture.isMade(gl, this.under)) return;
    this.picture.draw(gl, this.under);
    this.shows = Math.min(1, this.shows + seconds / COMES);
    islandUniforms.uIslandShows.value = smoothstep(0, 1, this.shows);
  };

  dispose(): void {
    this.gone = true;
    this.stop();
    this.pieces.dispose();
    this.picture.dispose();
    islandUniforms.uIsland.value = islandUniforms.uIslandDepth.value = null;
    islandUniforms.uIslandShows.value = 0;
  }

  /** Finds what is new in the scene or has changed its shape, and lets go of what is no longer in it. */
  private lookRound(scene: THREE.Scene): void {
    this.looks++;
    scene.traverseVisible(this.find);
    this.sources.forEach((source, mesh) => {
      if (source.found === this.looks || isIn(scene, mesh)) return;
      this.sources.delete(mesh);
      this.takeOut(source.parts, source.light);
      this.stirred = true;
    });
    if (this.stirred || this.goers.length > 0) this.weigh();
    if (this.busy) return;
    let waits = false;
    this.sources.forEach((source) => (waits ||= source.waiting));
    if (waits && this.ground) this.start();
  }

  private readonly find = (object: THREE.Object3D): void => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    let source = this.sources.get(mesh);
    if (!source) {
      if (isLand(mesh)) this.ground = mesh;
      if (!canBeSeen(mesh)) return;
      source = { mesh, shape: mesh.geometry, copies: 0, parts: [], light: NOTHING, waiting: true, nothing: false, stood: mesh.matrixWorld.clone(), version: versionOf(mesh), moves: false, shown: true, found: 0 };
      this.sources.set(mesh, source);
    }
    source.found = this.looks;
    if (source.shape !== mesh.geometry || copiesOf(mesh) > source.copies) source.waiting = true;
    // What was too far from the water when it was found may have come to it since.
    if (source.parts.length === 0 && !source.nothing && this.hasMoved(source)) {
      source.moves = true;
      if (this.fillsAnything(source)) source.waiting = true;
    }
  };

  /** Whether something has been moved since it was last looked at, or its copies have. */
  private hasMoved(source: Source): boolean {
    const { mesh, stood } = source;
    const [is, was] = [mesh.matrixWorld.elements, stood.elements];
    const moved = versionOf(mesh) !== source.version || Math.abs(is[12] - was[12]) + Math.abs(is[13] - was[13]) + Math.abs(is[14] - was[14]) > STILL;
    if (moved) {
      stood.copy(mesh.matrixWorld);
      source.version = versionOf(mesh);
    }
    return moved || source.moves;
  }

  /** How much of the water one copy of a mesh fills, or a part of it that reaches as far as `local` says. */
  private fillsOf({ mesh, moves }: Source, copy: number, local: THREE.Box3): number {
    const material = mesh.material as THREE.MeshBasicMaterial;
    // What shines and goes about is a mark: an arrow, a note, the sign over somebody's head.
    if (moves && material.isMeshBasicMaterial) return 0;
    box.copy(local).applyMatrix4(standOf(mesh, copy, stand));
    if (material.name === "solid") box.expandByScalar(BODY);
    return this.fills(box, moves);
  }

  private fillsAnything(source: Source): boolean {
    const { mesh } = source;
    const copies = copiesOf(mesh);
    if (copies > CROWD) return false;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    for (let copy = 0; copy < copies; copy++) if (this.fillsOf(source, copy, mesh.geometry.boundingBox!) > 0) return true;
    return false;
  }

  /** Starts to make the light copies that are still missing. Where the browser cannot make any, it is left at the sky. */
  private start(): void {
    this.busy = true;
    void this.able().then((able) => {
      if (this.gone || !able) return;
      const work = this.make();
      this.stop = this.background(
        () => workFor(work, TURN),
        () => {
          this.busy = false;
          this.ready = true;
        },
        { upkeep: this.ready },
      );
    });
  }

  private *make(): Generator<void, void> {
    const first = !this.ready;
    if (this.land.length === 0) {
      const shore = shoreOf(this.grid, this.seaLevel);
      this.fills = fillerOf(this.grid, this.seaLevel, shore);
      yield;
      const ground = this.ground!;
      for (const tile of yield* lightLand(ground.geometry, this.seaLevel, shore)) {
        this.land.push({ piece: this.pieces.add(tile, ground.matrixWorld, tint.set(0xffffff)), fills: Infinity });
        yield;
      }
    }
    for (const source of [...this.sources.values()]) if (source.waiting && this.isHere(source)) yield* this.copy(source);
    yield* this.choose(first);
  }

  /** Makes the light copies of one mesh, wherever it stands near the water. */
  private *copy(source: Source): Generator<void, void> {
    const { mesh } = source;
    const [shape, copies] = [mesh.geometry, copiesOf(mesh)];
    Object.assign(source, { waiting: false, shape, copies });
    if (!shape.boundingBox) shape.computeBoundingBox();
    const near: number[] = [];
    if (!source.moves || copies <= CROWD) {
      for (let copy = 0; copy < copies; copy++) {
        if (source.moves || this.fillsOf(source, copy, shape.boundingBox!) > 0) near.push(copy);
        if (copy % 100 === 99) yield;
      }
    }
    if (source.moves && !this.fillsAnything(source)) near.length = 0;
    const light = near.length > 0 ? yield* this.lightOf(mesh) : NOTHING;
    source.nothing = near.length > 0 && light.shapes.length === 0;

    // The new ones take the place of the old ones, and are there as far as those were.
    const { parts: old, light: before } = source;
    const parts: Part[] = [];
    for (const copy of near) {
      tintOf(mesh, copy, tint);
      const was = old.find((part) => part.copy === copy);
      standOf(mesh, copy, stand);
      const stands = stand.clone();
      for (const shape of light.shapes) {
        if (!shape.boundingBox) shape.computeBoundingBox();
        if (!source.moves && this.fillsOf(source, copy, shape.boundingBox!) === 0) continue;
        const piece = this.pieces.add(shape, stands, tint);
        this.pieces.set(piece, was?.piece.there ?? 0);
        parts.push({ piece, copy, box: shape.boundingBox!, stood: piece.image.center.clone(), chosen: was?.chosen ?? false });
      }
      if (parts.length % 40 === 39) yield;
    }
    source.parts = parts;
    source.light = light;
    this.takeOut(old, before);
    // It may have gone while they were being made.
    if (!this.isHere(source)) this.takeOut(parts, light);
    this.stirred = true;
    yield;
  }

  /** Whether a mesh is still one of those in the scene. */
  private isHere(source: Source): boolean {
    return this.sources.get(source.mesh) === source;
  }

  /** Takes light copies out of the picture, and lets go of their shapes where nothing else has them: every game has things of its own, and a child may stay on an island for an hour. */
  private takeOut(parts: readonly Part[], { name, shapes }: Light): void {
    for (const { piece } of parts) this.pieces.remove(piece);
    let free = true;
    for (const shape of shapes) if (!this.pieces.letGo(shape)) free = false;
    if (free) this.shapes.delete(name);
  }

  private *lightOf(mesh: THREE.Mesh): Generator<void, Light> {
    const material = mesh.material as THREE.MeshBasicMaterial;
    const paint = { color: material.color, shines: material.isMeshBasicMaterial === true };
    const name = `${mesh.geometry.uuid} ${paint.color.getHexString()} ${paint.shines}`;
    const known = this.shapes.get(name);
    if (known) return known;
    const made: Light = { name, shapes: yield* lightShapes(mesh.geometry, paint) };
    this.shapes.set(name, made);
    return made;
  }

  /** Chooses among all that stands still. The very first time it is there at once: the whole picture comes up softly then. */
  private *choose(first: boolean): Generator<void, void> {
    const still: { piece: Piece; part: Part | null; fills: number }[] = this.land.map(({ piece, fills }) => ({ piece, part: null, fills }));
    this.sources.forEach((source) => {
      if (source.moves) return;
      for (const part of source.parts) still.push({ piece: part.piece, part, fills: this.fillsOf(source, part.copy, part.box) * (part.chosen ? STUBBORN : 1) });
    });
    const standing = still.map(({ piece: { image, triangles }, fills }) => ({ x: image.center.x, z: image.center.z, reach: image.radius, triangles, fills }));
    const chosen = yield* chosenOf(standing, this.room * (1 - GOES_ABOUT), this.grid.size);
    still.forEach(({ piece, part, fills }, i) => {
      piece.weight = fills;
      piece.wanted = chosen[i] === 1;
      if (part) part.chosen = piece.wanted;
      if (first && piece.wanted) this.pieces.set(piece, 1);
    });
    this.stirred = true;
  }

  /** Puts everything where it is in this very picture, and sees what is shown of it. */
  private follow(): void {
    this.sources.forEach(this.followOne);
    if (this.stirred) this.weigh();
  }

  private readonly followOne = (source: Source): void => {
    const { mesh, parts, stood } = source;
    if (parts.length === 0) return;
    const shown = isShown(mesh);
    if (shown !== source.shown) {
      source.shown = shown;
      this.stirred = true;
    }
    const moved = !stood.equals(mesh.matrixWorld) || versionOf(mesh) !== source.version;
    if (moved) {
      stood.copy(mesh.matrixWorld);
      source.version = versionOf(mesh);
    }
    const copies = copiesOf(mesh);
    for (let i = 0; i < parts.length; i++) {
      const { piece, copy, stood: was, chosen } = parts[i];
      piece.wanted = chosen && shown && copy < copies;
      if (!moved || copy >= copies) continue;
      this.pieces.stand(piece, standOf(mesh, copy, stand));
      if (!source.moves && was.distanceTo(piece.image.center) > STILL) {
        source.moves = true;
        this.stirred = true;
      }
    }
  };

  /** Shares out the room for what goes about: to Milo first, then to what fills most of the water near him, and rather to what is in it already. */
  private weigh(): void {
    this.stirred = false;
    const { goers } = this;
    goers.length = 0;
    this.sources.forEach((source) => {
      if (!source.moves) return;
      for (const part of source.parts) {
        const { piece } = part;
        piece.weight = source.shown && part.copy < copiesOf(source.mesh) ? this.fillsOf(source, part.copy, part.box) : 0;
        if (this.milo) {
          const away = Math.hypot(piece.image.center.x - this.milo.x, piece.image.center.z - this.milo.z);
          piece.weight *= away < MILO.near ? MILO.counts : 1 / (1 + (away / NEAR) ** 2);
        }
        if (part.chosen) piece.weight *= STUBBORN;
        goers.push({ source, part });
      }
    });
    goers.sort((a, b) => b.part.piece.weight - a.part.piece.weight);
    let left = this.room * GOES_ABOUT;
    for (const { source, part } of goers) {
      part.chosen = part.piece.weight > 0 && part.piece.triangles <= left;
      part.piece.wanted = part.chosen && source.shown;
      if (part.chosen) left -= part.piece.triangles;
    }
    this.pieces.sort();
  }
}

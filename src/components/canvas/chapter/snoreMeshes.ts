/** Draws the bubbles of the snores, and the note in each of them, in two draws. No React in here. */
import * as THREE from "three";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import type { SeaState } from "@/game/chapter/rescue";
import { isletOf } from "@/game/chapter/sea";
import { snoreAt, snoresOf } from "@/game/chapter/snores";
import { ball } from "../lib/geometry";
import { bubbleMaterial } from "../lib/materials";
import { buildNote } from "../world/musicBoxModel";
import { SNORES } from "./palette";
import { SNORE, snoreLook, type SnoreLook } from "./snoring";

/** From further off than this nobody could tell what they are. */
const SEEN_FROM = 210;
/** How much of a bubble's own tint is to be seen, so that it shows before a white cloud as well as before the sea. */
const SOLID = 0.3;
/** Drawn with the other see-through things: after the water. */
const ORDER = 3;

const MOST = GUEST_WORLDS.reduce((sum, world) => sum + snoresOf(world), 0);

const frustum = new THREE.Frustum();
const lens = new THREE.Matrix4();
const ballSeen = new THREE.Sphere();
const eye = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const [at, size, turn] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];
const look: SnoreLook = { bubble: 1, note: 1, up: 0 };

export class SnoreMeshes {
  readonly group = new THREE.Group();
  private readonly bubbles: THREE.InstancedMesh;
  private readonly notes: THREE.InstancedMesh;
  /** How high the note is that was built. */
  private readonly high: number;

  constructor() {
    const note = buildNote();
    note.computeBoundingBox();
    this.high = note.boundingBox!.max.y - note.boundingBox!.min.y;
    const glass = bubbleMaterial(SNORES, SOLID);
    glass.name = "snore";
    this.bubbles = new THREE.InstancedMesh(ball(1, 2), glass, MOST);
    this.bubbles.name = "bubbles";
    this.bubbles.renderOrder = ORDER;
    this.notes = new THREE.InstancedMesh(note, new THREE.MeshBasicMaterial({ color: SNORES.note, side: THREE.DoubleSide }), MOST);
    this.notes.name = "notes";
    for (const mesh of [this.bubbles, this.notes]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(mesh);
    }
  }

  draw(sea: SeaState, camera: THREE.Camera): void {
    const { bubbles, notes, high } = this;
    frustum.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    eye.setFromMatrixPosition(camera.matrixWorld);
    // Notes stand up straight and look at the camera, wherever it is.
    turn.setFromRotationMatrix(camera.matrixWorld);
    bubbles.count = notes.count = 0;
    for (const world of GUEST_WORLDS) {
      const { popped } = sea.islands[world];
      const { x, z } = isletOf(world);
      if (Math.hypot(x - eye.x, z - eye.z) > SEEN_FROM) continue;
      popped.forEach((pop, i) => {
        snoreLook(pop, sea.now, i, look);
        if (look.bubble <= 0 && look.note <= 0) return;
        const place = snoreAt(world, i, pop ?? sea.now);
        ballSeen.center.set(place.x, place.y + look.up, place.z);
        ballSeen.radius = SNORE.radius + look.up + 1;
        if (!frustum.intersectsSphere(ballSeen)) return;
        at.set(place.x, place.y, place.z);
        if (look.bubble > 0) bubbles.setMatrixAt(bubbles.count++, matrix.compose(at, turn, size.setScalar(SNORE.radius * look.bubble)));
        at.y += look.up;
        if (look.note > 0) notes.setMatrixAt(notes.count++, matrix.compose(at, turn, size.setScalar((SNORE.note / high) * look.note)));
      });
    }
    for (const mesh of [bubbles, notes]) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of [this.bubbles, this.notes]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    }
  }
}

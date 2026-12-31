/**
 * The leaves of all trees of an island: one mesh, and one more for their
 * shadows. It is made once for an island, a little at a time; from then on
 * each picture only has its list written, of the trees that are in it.
 */
import * as THREE from "three";
import { sceneryMaterial } from "../lib/materials";
import { groveOf, listed, REACH, roomy, SHADE, thinner, type Grove, type Reach, type Stand } from "./grove";
import { cardGeometry, cardsTexture, leafMaterial, leafShadeMaterial, leafUniforms, shadeUniforms, treesTexture } from "./leafCards";
import { coatUniforms } from "./leafCoat";
import { leavesOf, RUN, type Leaves } from "./leafPoints";

/** The leaves of a model stay the same for as long as the model is there. */
const known = new WeakMap<THREE.BufferGeometry, Leaves | null>();

/** Where the copies of a mesh stand in the world, and in what colours. */
export function standOf(mesh: THREE.Mesh, leaves: Leaves): Stand {
  mesh.updateWorldMatrix(true, false);
  const copies = mesh as THREE.InstancedMesh;
  if (!copies.isInstancedMesh) return { leaves, count: 1, matrices: mesh.matrixWorld.toArray(), sways: false };
  const matrices = new Float32Array(copies.count * 16);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < copies.count; i++) {
    copies.getMatrixAt(i, matrix);
    matrix.premultiply(mesh.matrixWorld).toArray(matrices, i * 16);
  }
  // Only plants sway and part for Milo; whatever else is drawn in many copies stands still.
  return { leaves, count: copies.count, matrices, colors: copies.instanceColor?.array.slice(0, copies.count * 3), sways: mesh.material === sceneryMaterial };
}

export interface Wood {
  /** What is to be put into the scene. */
  meshes: THREE.Mesh[];
  /** Writes the list for the picture this camera is about to take. */
  look(camera: THREE.Camera): void;
  dispose(): void;
}

const seen = new THREE.Matrix4();

/** One mesh of leaves, which draws what its list says. */
class Drawn {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material>;
  private readonly runs: Float32Array;
  /** How many cards are on the list. */
  cards = 0;

  constructor(
    private readonly grove: Grove,
    private readonly reach: Reach,
    room: number,
  ) {
    this.runs = new Float32Array(Math.max(1, Math.floor(room / RUN)) * 2);
    this.mesh = new THREE.Mesh(cardGeometry(this.runs), leafMaterial);
    // What is out of the picture is not on the list, which nobody but the shader can tell.
    this.mesh.frustumCulled = false;
  }

  list(eye: THREE.Vector3, sight: THREE.Frustum): void {
    const { count, changed } = listed(this.runs, this.grove, eye, sight, this.reach);
    this.cards = count * RUN;
    if (!changed) return;
    const run = this.mesh.geometry.attributes.run as THREE.InstancedBufferAttribute;
    run.clearUpdateRanges();
    run.addUpdateRange(0, count * 2);
    run.needsUpdate = true;
  }
}

/** The most of the room of an island that goes to the shadows of its leaves. */
const DARK = 0.3;

/**
 * Lets leaves grow on whatever has a crown among these meshes, all of which
 * stay where they are, and so many that no picture has more than `room`
 * triangles of them. Nothing where nothing has a crown. Work for
 * `lib/background.ts`.
 */
export function* grownWood(meshes: readonly THREE.Mesh[], strength: 1 | 2, room: number): Generator<void, Wood | null> {
  const stands: Stand[] = [];
  for (const mesh of meshes) {
    if (!known.has(mesh.geometry)) known.set(mesh.geometry, yield* leavesOf(mesh.geometry));
    const leaves = known.get(mesh.geometry);
    if (leaves) stands.push(standOf(mesh, leaves));
  }
  if (stands.length === 0) return null;
  const grove = groveOf(stands);
  yield;
  const share = yield* roomy(grove, REACH[strength], strength === 2 ? SHADE : null, room);
  const [near, dark] = [thinner(REACH[strength], share), thinner(SHADE, share)];
  leafUniforms.uReach.value.set(near.full, near.last, near.thin);
  shadeUniforms.uReach.value.set(dark.full, dark.last, dark.thin);
  const [cards, trees] = [cardsTexture(grove), treesTexture(grove)];
  leafUniforms.uCards.value = cards;
  leafUniforms.uTrees.value = trees;

  const leaves = new Drawn(grove, near, room);
  const eye = leafUniforms.uEye.value;
  const sight = new THREE.Frustum();
  /** What the sun had in its last picture: it moves with Milo, and far slower than what stands at its edge comes into sight. */
  const lit = new THREE.Frustum();
  const shade = strength === 2 ? new Drawn(grove, dark, room * DARK) : null;
  if (shade) {
    const { mesh } = shade;
    mesh.castShadow = true;
    mesh.customDepthMaterial = leafShadeMaterial;
    // Only the sun sees this one.
    mesh.onBeforeShadow = (_renderer, _object, _camera, sun) => {
      lit.setFromProjectionMatrix(seen.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse));
      mesh.geometry.instanceCount = shade.cards;
    };
    mesh.onAfterShadow = () => {
      mesh.geometry.instanceCount = 0;
    };
  }
  const drawn = shade ? [leaves, shade] : [leaves];
  leaves.mesh.receiveShadow = true;
  return {
    meshes: drawn.map(({ mesh }) => mesh),
    look: (camera) => {
      eye.setFromMatrixPosition(camera.matrixWorld);
      coatUniforms.uLeafReach.value.set(near.full, near.last, near.thin * leafUniforms.uGrown.value);
      sight.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      leaves.list(eye, sight);
      leaves.mesh.geometry.instanceCount = leaves.cards;
      shade?.list(eye, lit);
    },
    dispose: () => {
      coatUniforms.uLeafReach.value.z = 0;
      for (const { mesh } of drawn) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
      cards.dispose();
      trees.dispose();
    },
  };
}

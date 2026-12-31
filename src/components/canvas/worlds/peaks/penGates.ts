/**
 * The gates of the lambs' pens. Each has two leaves in the pen's colour, on
 * a post either side of its mouth. The two are copies of one model and are
 * drawn in one go, though each turns by itself about its own post.
 */
import * as THREE from "three";
import { HERD_FIELD } from "@/game/logic/activities";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { propMaterial } from "../../lib/materials";
import { gateTurn } from "./herdView";
import { buildPenGate, PEN_GATE, penGateLength } from "./models";
import { PENS } from "./palette";

const SIDES = [-1, 1] as const;
/** How much further than the lines it is drawn along a leaf reaches with its rails and stiles, in metres. */
const THICK = 0.08;
const matrix = new THREE.Matrix4();

export class PenGates {
  /** One for each pen, in their order. */
  readonly meshes: readonly THREE.InstancedMesh[];
  /** Where the leaves of each hang, and how far shut they are drawn. */
  private readonly hung: { posts: readonly { x: number; y: number; z: number }[]; shut: number }[];

  constructor() {
    this.hung = HERD_FIELD.pens.map((pen) => {
      const z = pen.z + pen.halfDepth;
      return {
        posts: SIDES.map((side) => {
          const x = pen.x + side * (pen.halfWidth - PEN_GATE.inset);
          return { x, y: terrainHeight(x, z), z };
        }),
        shut: NaN,
      };
    });
    this.meshes = HERD_FIELD.pens.map((pen, p) => {
      const length = penGateLength(pen);
      const mesh = new THREE.InstancedMesh(buildPenGate(length, PENS[pen.bell]), propMaterial, SIDES.length);
      mesh.name = `${pen.id} gate`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // They swing through the pen, from its sides to its mouth: whoever sees any of that may see a leaf.
      const [west, east] = this.hung[p].posts;
      const [low, high] = [Math.min(west.y, east.y), Math.max(west.y, east.y) + PEN_GATE.top];
      const radius = Math.hypot((east.x - west.x) / 2, (high - low) / 2, length / 2) + THICK;
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(pen.x, (low + high) / 2, west.z - length / 2), radius);
      return mesh;
    });
    this.meshes.forEach((_, p) => this.swing(p, 0));
  }

  /** Has the gate of a pen stand as far shut as this, from 0 to 1. */
  swing(p: number, shut: number): void {
    const { posts } = this.hung[p];
    if (this.hung[p].shut === shut) return;
    this.hung[p].shut = shut;
    const mesh = this.meshes[p];
    posts.forEach(({ x, y, z }, k) => mesh.setMatrixAt(k, matrix.makeRotationY(gateTurn(SIDES[k], shut)).setPosition(x, y, z)));
    mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      mesh.dispose();
      mesh.geometry.dispose();
    }
  }
}

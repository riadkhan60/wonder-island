/** Draws the great cloud as it lies on the runway at the party: its steps for everybody, and its face over them, which blinks now and then. No React in here. */
import * as THREE from "three";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { CHEAP_SHADOW, withSimpleShadow } from "../lib/shadows";
import { cloudMaterial } from "./cloudMeshes";
import { buildGreatFace, buildGreatShade, buildGreatSteps } from "./greatSteps";
import { awakeLook, newLook } from "./snoring";

/** It blinks by itself, not along with any of the families' clouds. */
const OWN = GUEST_WORLDS.length;

export class GreatMesh {
  readonly group = new THREE.Group();
  private readonly look = newLook();
  private readonly faces: readonly THREE.Mesh[];

  constructor() {
    const steps = Object.assign(new THREE.Mesh(withSimpleShadow(buildGreatSteps(), buildGreatShade()), cloudMaterial), CHEAP_SHADOW);
    steps.name = "the great cloud";
    steps.castShadow = steps.receiveShadow = true;
    this.faces = (["awake", "blinking"] as const).map((face) => {
      const mesh = new THREE.Mesh(buildGreatFace(face), cloudMaterial);
      mesh.name = face;
      return mesh;
    });
    this.group.add(steps, ...this.faces);
  }

  draw(now: number): void {
    // Only its face is taken from there: everybody stands on it, and it holds its breath.
    const { face } = awakeLook(now, OWN, this.look);
    for (const mesh of this.faces) mesh.visible = mesh.name === face;
  }

  dispose(): void {
    for (const mesh of this.group.children as THREE.Mesh[]) mesh.geometry.dispose();
  }
}

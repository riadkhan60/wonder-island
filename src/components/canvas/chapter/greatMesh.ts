/** Draws the great cloud as it lies on the runway at the party: its steps for everybody, simpler for the eye that is far off, and its face over them, which blinks now and then. No React in here. */
import * as THREE from "three";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { GREAT_CLOUD, GREAT_STEPS } from "@/game/chapter/photo";
import type { Point3 } from "@/game/world/types";
import { CHEAP_SHADOW, withSimpleShadow } from "../lib/shadows";
import { cloudMaterial } from "./cloudMeshes";
import { buildGreatFace, buildGreatShade, buildGreatSteps } from "./greatSteps";
import { awakeLook, newLook } from "./snoring";

/** It blinks by itself, not along with any of the families' clouds. */
const OWN = GUEST_WORLDS.length;
/** From so many metres before it, beside it or behind it the simpler steps look the same, for they are out by less than a tenth of a metre; and so much nearer the full ones are back. */
const SIMPLE_FROM = 20;
const LEEWAY = 2;

/** How far off it is over the ground. */
const farFrom = ({ x, z }: Point3): number => Math.hypot(Math.max(0, Math.abs(x) - GREAT_CLOUD.half), Math.max(0, z - GREAT_STEPS[0].front, GREAT_CLOUD.back - z));

export class GreatMesh {
  readonly group = new THREE.Group();
  private readonly look = newLook();
  /** As it is made, and simpler. */
  private readonly steps: readonly [THREE.Mesh, THREE.Mesh];
  private readonly faces: readonly THREE.Mesh[];

  constructor() {
    const stepsOf = (simple: boolean) => {
      const steps = Object.assign(new THREE.Mesh(withSimpleShadow(buildGreatSteps(simple), buildGreatShade()), cloudMaterial), CHEAP_SHADOW);
      steps.name = "the great cloud";
      steps.castShadow = steps.receiveShadow = true;
      return steps;
    };
    this.steps = [stepsOf(false), stepsOf(true)];
    this.faces = (["awake", "blinking"] as const).map((face) => {
      const mesh = new THREE.Mesh(buildGreatFace(face), cloudMaterial);
      mesh.name = face;
      return mesh;
    });
    this.group.add(...this.steps, ...this.faces);
  }

  /** As it is now, for whoever looks from there. */
  draw(now: number, from: Point3): void {
    const simple = farFrom(from) > SIMPLE_FROM - (this.steps[1].visible ? LEEWAY : 0);
    this.steps.forEach((steps, i) => (steps.visible = simple === (i === 1)));
    // Only its face is taken from there: everybody stands on it, and it holds its breath.
    const { face } = awakeLook(now, OWN, this.look);
    for (const mesh of this.faces) mesh.visible = mesh.name === face;
  }

  dispose(): void {
    for (const mesh of this.group.children as THREE.Mesh[]) mesh.geometry.dispose();
  }
}

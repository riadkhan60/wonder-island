/**
 * The ring of light on the grass that Milo has round him in Friendship Field.
 * He is small and white, among white flowers and two hundred others: by this
 * a child finds him again at a glance. One flat square, in one draw. No React
 * in here.
 */
import * as THREE from "three";
import { fieldHeight } from "@/game/chapter/fieldGround";
import { FIELD_WORLD, MILOS_LIGHT } from "@/game/chapter/fieldPlaces";
import { smoothstep } from "@/game/core/math";
import type { Point2 } from "@/game/world/types";
import { softMaterial } from "../lib/materials";
import { SLOPE, layShadow, shadowMesh, showShadows, slopeAt } from "./crowdShadows";

/** It lies over the little flowers, and under everybody's shadow. */
const LIES = 0.07;
/** It breathes a little: so much, as a share of its size, and so often. */
const BREATHES = { much: 0.035, often: 2.2 } as const;
/** It comes up softly within so many seconds. */
const COMES = 1.2;

/** How bright it is so far out from the middle, as a share of its size: a clear ring, and a little light within. */
export const ringOfLight = (out: number): number => Math.max(smoothstep(0.66, 0.78, out) * smoothstep(1, 0.9, out), 0.3 * smoothstep(0.8, 0.5, out));

export class MilosLight {
  readonly group = new THREE.Group();
  readonly mesh: THREE.InstancedMesh;
  private readonly material: THREE.MeshBasicMaterial;
  private from: number | null = null;

  constructor(material = softMaterial("Milo's light", (u, v) => ringOfLight(Math.hypot(u, v)), { color: "#ffbf1f", opacity: 0.9 })) {
    this.material = material;
    this.mesh = shadowMesh("Milo's ring of light", material, 1);
    this.mesh.renderOrder = 1.5;
    this.group.add(this.mesh);
  }

  /** `calm`: with less motion wanted it does not breathe. */
  draw({ x, z }: Point2, now: number, calm: boolean): void {
    this.from ??= now;
    const ground = fieldHeight(x, z);
    // In the sea he is on his own.
    const dry = ground > FIELD_WORLD.config.seaLevel;
    const size = MILOS_LIGHT * smoothstep(0, COMES, now - this.from) * (calm ? 1 : 1 - BREATHES.much * (0.5 + 0.5 * Math.sin(now * BREATHES.often)));
    if (dry) layShadow(this.mesh, 0, x, ground + LIES + SLOPE.lift / 2, z, 0, size, size, slopeAt(x, z));
    showShadows(this.mesh, dry && size > 0 ? 1 : 0);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    this.material.map?.dispose();
    this.material.dispose();
  }
}

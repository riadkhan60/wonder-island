/**
 * Draws the little islands of the sea: a mesh for each, with a simpler shape
 * from afar. While an island sleeps it is in the bluish light under its cloud,
 * and it comes out in its own colours as the cloud goes up. No React in here.
 */
import * as THREE from "three";
import { isletOf } from "@/game/chapter/sea";
import { lerp, smoothstep } from "@/game/core/math";
import type { Point3, WorldId } from "@/game/world/types";
import { detailFor, type Sight } from "../lib/detail";
import { dress } from "../lib/look";
import { solidMaterial } from "../lib/materials";
import { ISLET_DETAIL } from "./islets";
import { CLOUDS } from "./palette";

/** The light on an island that sleeps. */
const ASLEEP = new THREE.Color(CLOUDS.shade);
const AWAKE = new THREE.Color("#ffffff");
/** One that is ready late rises out of the water in so many seconds. */
const RISES = 0.8;

interface Drawn {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  levels: readonly THREE.BufferGeometry[];
  level: number;
  since: number;
}

export interface IsletsShown {
  /** How far an island is awake, from 0 to 1. */
  awake: (world: WorldId) => number;
  now: number;
  eye: Readonly<Point3>;
  sight: Sight;
  /** From so far off the mist hides everything. */
  far: number;
}

export class IsletMeshes {
  readonly group = new THREE.Group();
  private readonly drawn = new Map<WorldId, Drawn>();

  constructor() {
    this.group.name = "the little islands";
  }

  has(world: WorldId): boolean {
    return this.drawn.has(world);
  }

  /** Takes in an island that is ready to be drawn, with its shapes from the finest to the simplest. They are its own from then on. */
  add(world: WorldId, levels: readonly THREE.BufferGeometry[], now: number): void {
    const { x, z } = isletOf(world);
    // Every island has its own light: a material of its own, with the same shader for all.
    const mesh = new THREE.Mesh(levels[0], dress(solidMaterial.clone(), "prop"));
    mesh.material.name = "solid";
    mesh.name = `the island ${world}`;
    mesh.position.set(x, 0, z);
    this.group.add(mesh);
    this.drawn.set(world, { mesh, levels, level: 0, since: now });
  }

  draw({ awake, now, eye, sight, far }: IsletsShown): void {
    for (const [world, drawn] of this.drawn) {
      const { mesh, levels, since } = drawn;
      const { x, z } = mesh.position;
      const away = Math.hypot(x - eye.x, z - eye.z, eye.y);
      mesh.visible = away - isletOf(world).radius < far;
      if (!mesh.visible) continue;
      drawn.level = Math.min(detailFor(ISLET_DETAIL, away, sight, drawn.level), levels.length - 1);
      mesh.geometry = levels[drawn.level];
      mesh.material.color.lerpColors(ASLEEP, AWAKE, awake(world));
      mesh.scale.y = lerp(0.05, 1, smoothstep(0, RISES, now - since));
    }
  }

  dispose(): void {
    for (const { mesh, levels } of this.drawn.values()) {
      for (const level of levels) level.dispose();
      mesh.material.dispose();
    }
    this.drawn.clear();
    this.group.clear();
  }
}

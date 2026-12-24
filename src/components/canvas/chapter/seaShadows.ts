/**
 * Soft shadows on the sea, straight under whatever is in the air: Buttercup's
 * tells where she is over the water or an island, and those of the clouds that
 * they float. In two draws, and never from the sun: nothing of all this would
 * be worth a shadow map. No React in here.
 */
import * as THREE from "three";
import { SEA_WORLD, seaHeight } from "@/game/chapter/sea";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { lerp } from "@/game/core/math";
import { shadowSquare, SHADOW } from "../worlds/airfield/planeRide";
import type { Place } from "../worlds/peaks/rides";
import type { DrawnCloud, DrawnGreat } from "./cloudMeshes";

/** So far over the water, or the ground, that nothing flickers between the two. */
const OVER = { plane: 0.05, cloud: 0.03 } as const;
/** How far the shadow of a cloud reaches: asleep on its island, awake, and the great one's. */
const REACHES = { asleep: 25, awake: 11, great: 40 } as const;

const matrix = new THREE.Matrix4();
const [spot, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
const upright = new THREE.Vector3(0, 1, 0);

/** The water, or the ground where that is higher. */
const floorAt = (x: number, z: number): number => Math.max(SEA_WORLD.config.seaLevel, seaHeight(x, z));

export class SeaShadows {
  readonly group = new THREE.Group();
  private readonly plane: THREE.InstancedMesh;
  private readonly clouds: THREE.InstancedMesh;

  constructor(materials: { plane: THREE.Material; cloud: THREE.Material }) {
    const square = shadowSquare();
    this.plane = new THREE.InstancedMesh(square, materials.plane, 1);
    this.clouds = new THREE.InstancedMesh(square, materials.cloud, GUEST_WORLDS.length + 1);
    this.plane.name = "Buttercup's shadow";
    this.clouds.name = "shadows of clouds";
    for (const mesh of [this.plane, this.clouds]) {
      mesh.frustumCulled = false;
      // After the water, and before all that is in the air.
      mesh.renderOrder = 2;
      this.group.add(mesh);
    }
  }

  draw(place: Place, clouds: readonly DrawnCloud[], great: DrawnGreat | null): void {
    const { across, along, behind } = SHADOW;
    const [x, z] = [place.x + Math.sin(place.yaw) * behind, place.z + Math.cos(place.yaw) * behind];
    this.lay(this.plane, 0, x, floorAt(place.x, place.z) + OVER.plane, z, place.yaw, across, along);
    let n = 0;
    const under = (cloud: { x: number; z: number }, reach: number) => this.lay(this.clouds, n++, cloud.x, SEA_WORLD.config.seaLevel + OVER.cloud, cloud.z, 0, reach, reach);
    for (const cloud of clouds) under(cloud, lerp(REACHES.asleep, REACHES.awake, cloud.boat));
    if (great) under(great, REACHES.great);
    this.clouds.count = n;
    this.clouds.visible = n > 0;
    for (const mesh of [this.plane, this.clouds]) mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.plane.geometry.dispose();
    this.plane.dispose();
    this.clouds.dispose();
  }

  private lay(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, yaw: number, across: number, along: number): void {
    mesh.setMatrixAt(i, matrix.compose(spot.set(x, y, z), turn.setFromAxisAngle(upright, yaw), size.set(across, 1, along)));
  }
}

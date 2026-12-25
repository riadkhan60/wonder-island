/**
 * Soft shadows at the party: a small one under everybody, on the ground or on
 * the great cloud's steps, for two hundred animals are too many to be drawn a
 * second time for the sun; and a big one under each family's cloud as it comes
 * down to let them off. In two draws. No React in here.
 */
import * as THREE from "three";
import { GUEST_WORLDS, passenger } from "@/game/chapter/cast";
import { PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { PHOTO_PLACES } from "@/game/chapter/photo";
import { sizeOf } from "@/game/chapter/sizes";
import { smoothstep } from "@/game/core/math";
import type { WorldId } from "@/game/world/types";
import { getBlobGeometry } from "../effects/BlobShadow";
import { BLOB_SHADOW_LIFT, blobSize } from "../lib/materials";
import type { DrawnCloud } from "./cloudMeshes";
import type { Person } from "./crowdMeshes";
import { PARTY_LOOK } from "./looks";

/** How much wider than somebody their shadow is: its edge is soft. */
const WIDER = 1.35;
/** How far the shadow of a cloud reaches, and between which heights over the ground it grows to that. */
const CLOUD = { reach: 11, from: 11, full: 6.4 } as const;
/** It lies a little over the small ones, so that nothing flickers between them. */
const OVER = BLOB_SHADOW_LIFT + 0.03;

const matrix = new THREE.Matrix4();
const [spot, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
const upright = new THREE.Vector3(0, 1, 0);

/** Where somebody was last, and how high the floor is there. */
interface Floor {
  x: number;
  z: number;
  y: number;
}

/** The soft shadow under everybody, in the violet of the evening: a copy, for the one that all characters share keeps the color of whatever island they are on. */
export function eveningShade(shared: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
  const shade = shared.clone();
  shade.name = "evening-shadow";
  shade.color.set(PARTY_LOOK.blobShadow);
  return shade;
}

export class PartyShadows {
  readonly group = new THREE.Group();
  private readonly people: THREE.InstancedMesh;
  private readonly clouds: THREE.InstancedMesh;
  /** Most of them stand still most of the time, and the floor does not have to be asked for again. */
  private readonly floors = new Map<string, Floor>();

  constructor(materials: { blob: THREE.Material; cloud: THREE.Material }) {
    // Its own square, to be let go of with it.
    const make = (name: string, material: THREE.Material, most: number) => {
      const mesh = new THREE.InstancedMesh(getBlobGeometry().clone(), material, most);
      mesh.name = name;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      this.group.add(mesh);
      return mesh;
    };
    this.people = make("soft shadows of everybody", materials.blob, PHOTO_PLACES.length);
    this.clouds = make("soft shadows of the clouds", materials.cloud, GUEST_WORLDS.length);
  }

  /** `isDrawn` says of which families there is something to be seen already. */
  draw(people: readonly Person[], clouds: readonly DrawnCloud[], isDrawn: (world: WorldId) => boolean): void {
    let n = 0;
    for (const { who, world, x, y, z, yaw, hop, hidden } of people) {
      if (hidden || !isDrawn(world)) continue;
      const { wide, long } = sizeOf(passenger(who));
      const floor = this.floorUnder(who, x, z);
      const big = WIDER * blobSize(y + hop - floor);
      this.lay(this.people, n++, x, floor + BLOB_SHADOW_LIFT, z, yaw, wide * big, long * big);
    }
    finish(this.people, n);
    n = 0;
    for (const { world, x, y, z, yaw } of clouds) {
      const floor = this.floorUnder(world, x, z);
      const reach = CLOUD.reach * smoothstep(CLOUD.from, CLOUD.full, y - floor);
      if (reach > 0) this.lay(this.clouds, n++, x, floor + OVER, z, yaw, reach, reach);
    }
    finish(this.clouds, n);
  }

  dispose(): void {
    for (const mesh of [this.people, this.clouds]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
  }

  private floorUnder(who: string, x: number, z: number): number {
    let floor = this.floors.get(who);
    if (!floor) this.floors.set(who, (floor = { x: NaN, z: NaN, y: 0 }));
    if (floor.x !== x || floor.z !== z) {
      floor.x = x;
      floor.z = z;
      floor.y = PARTY_WORLD.supportHeight(x, z);
    }
    return floor.y;
  }

  private lay(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, yaw: number, wide: number, long: number): void {
    mesh.setMatrixAt(i, matrix.compose(spot.set(x, y, z), turn.setFromAxisAngle(upright, yaw), size.set(wide, 1, long)));
  }
}

function finish(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.visible = count > 0;
  mesh.instanceMatrix.needsUpdate = true;
}

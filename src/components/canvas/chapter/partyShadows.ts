/**
 * Soft shadows at the party: a small one under everybody, on the ground or on
 * the great cloud's steps (see crowdShadows.ts), and a big one under each
 * family's cloud as it comes down to let them off. In two draws. No React in
 * here.
 */
import * as THREE from "three";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { PHOTO_PLACES } from "@/game/chapter/photo";
import { smoothstep } from "@/game/core/math";
import type { WorldId } from "@/game/world/types";
import { BLOB_SHADOW_LIFT } from "../lib/materials";
import type { DrawnCloud } from "./cloudMeshes";
import type { Person } from "./crowdMeshes";
import { CrowdShadows, layShadow, shadowMesh, showShadows } from "./crowdShadows";
import { PARTY_LOOK } from "./looks";

/** How far the shadow of a cloud reaches, and between which heights over the ground it grows to that. */
const CLOUD = { reach: 11, from: 11, full: 6.4 } as const;
/** It lies a little over the small ones, so that nothing flickers between them. */
const OVER = BLOB_SHADOW_LIFT + 0.03;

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
  private readonly people: CrowdShadows;
  private readonly clouds: THREE.InstancedMesh;
  /** Most of them stand still most of the time, and the floor does not have to be asked for again. */
  private readonly floors = new Map<string, Floor>();

  constructor(materials: { blob: THREE.Material; cloud: THREE.Material }) {
    this.people = new CrowdShadows(materials.blob, PHOTO_PLACES.length);
    this.clouds = shadowMesh("soft shadows of the clouds", materials.cloud, GUEST_WORLDS.length);
    this.group.add(this.people.mesh, this.clouds);
  }

  /** `isDrawn` says of which families there is something to be seen already. */
  draw(people: readonly Person[], clouds: readonly DrawnCloud[], isDrawn: (world: WorldId) => boolean): void {
    this.people.draw(people, isDrawn, ({ who, x, z }) => this.floorUnder(who, x, z));
    let n = 0;
    for (const { world, x, y, z, yaw } of clouds) {
      const floor = this.floorUnder(world, x, z);
      const reach = CLOUD.reach * smoothstep(CLOUD.from, CLOUD.full, y - floor);
      if (reach > 0) layShadow(this.clouds, n++, x, floor + OVER, z, yaw, reach, reach);
    }
    showShadows(this.clouds, n);
  }

  dispose(): void {
    this.people.dispose();
    this.clouds.geometry.dispose();
    this.clouds.dispose();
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
}

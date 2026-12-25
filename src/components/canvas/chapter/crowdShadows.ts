/**
 * Soft shadows under a whole crowd, on whatever is under their feet: two
 * hundred animals are too many to be drawn a second time for the sun. In one
 * draw. No React in here.
 */
import * as THREE from "three";
import { passenger } from "@/game/chapter/cast";
import { fieldHeight } from "@/game/chapter/fieldGround";
import { FLIERS } from "@/game/chapter/formations";
import { sizeOf } from "@/game/chapter/sizes";
import type { WorldId } from "@/game/world/types";
import { getBlobGeometry } from "../effects/BlobShadow";
import { BLOB_SHADOW_LIFT, blobSize } from "../lib/materials";
import type { Person } from "./crowdMeshes";

/** How much wider than somebody their shadow is: its edge is soft. */
const WIDER = 1.35;

const matrix = new THREE.Matrix4();
const [spot, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
const upright = new THREE.Vector3(0, 1, 0);

/** Many soft shadows of one kind, none of them there yet. Its square is its own, to be let go of with it. */
export function shadowMesh(name: string, material: THREE.Material, most: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(getBlobGeometry().clone(), material, most);
  mesh.name = name;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

/** Lays one of them down flat. */
export function layShadow(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, yaw: number, wide: number, long: number): void {
  mesh.setMatrixAt(i, matrix.compose(spot.set(x, y, z), turn.setFromAxisAngle(upright, yaw), size.set(wide, 1, long)));
}

/** Shows the first so many of them. */
export function showShadows(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.visible = count > 0;
  mesh.instanceMatrix.needsUpdate = true;
}

const FLYING: ReadonlySet<string> = new Set(FLIERS.map(({ who }) => who.id));
/** How high the ground is under somebody in Friendship Field: at their feet, but for the dragonflies, who are up in the air. */
export const floorInTheField = ({ who, x, y, z }: Person): number => (FLYING.has(who) ? fieldHeight(x, z) : y);

export class CrowdShadows {
  readonly mesh: THREE.InstancedMesh;
  readonly group = new THREE.Group();

  constructor(material: THREE.Material, most: number) {
    this.mesh = shadowMesh("soft shadows of everybody", material, most);
    this.group.add(this.mesh);
  }

  /** `isDrawn` says of which families there is something to be seen already, and `floorUnder` how high it is under somebody. */
  draw(people: readonly Person[], isDrawn: (world: WorldId) => boolean, floorUnder: (person: Person) => number): void {
    let n = 0;
    for (const person of people) {
      if (person.hidden || !isDrawn(person.world)) continue;
      const { who, x, y, z, yaw, hop } = person;
      const { wide, long } = sizeOf(passenger(who));
      const floor = floorUnder(person);
      const big = WIDER * blobSize(y + hop - floor);
      layShadow(this.mesh, n++, x, floor + BLOB_SHADOW_LIFT, z, yaw, wide * big, long * big);
    }
    showShadows(this.mesh, n);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

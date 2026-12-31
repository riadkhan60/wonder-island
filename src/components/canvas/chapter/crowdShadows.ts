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

/** By how much the ground rises in a metre along x, and along z. */
export type Slope = Readonly<{ x: number; z: number }>;

/** Lays one of them down flat, or along a slope. */
export function layShadow(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, yaw: number, wide: number, long: number, slope: Slope | null = null): void {
  matrix.compose(spot.set(x, y, z), turn.setFromAxisAngle(upright, yaw), size.set(wide, 1, long));
  if (slope) {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    // The heights of its two sides: a metre along each of them rises as the ground does there.
    matrix.elements[1] = wide * (slope.x * cos - slope.z * sin);
    matrix.elements[9] = long * (slope.x * sin + slope.z * cos);
  }
  mesh.setMatrixAt(i, matrix);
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

/** The slope is measured over so many metres to each side; and the beach is hollow at its foot, so a shadow that lies along it is laid so much higher. */
export const SLOPE = { reach: 0.8, lift: 0.1 } as const;
const slope = { x: 0, z: 0 };
/** How the ground slopes under a dragonfly, who flies along over the beach as well. Everybody else stays on the grass, which is as good as level. */
export const slopeInTheField = ({ who, x, z }: Person): Slope | null => (FLYING.has(who) ? slopeAt(x, z) : null);
/** How the field slopes there: good until it is asked for again. */
export function slopeAt(x: number, z: number): Slope {
  const { reach } = SLOPE;
  slope.x = (fieldHeight(x + reach, z) - fieldHeight(x - reach, z)) / (2 * reach);
  slope.z = (fieldHeight(x, z + reach) - fieldHeight(x, z - reach)) / (2 * reach);
  return slope;
}

export class CrowdShadows {
  readonly mesh: THREE.InstancedMesh;
  readonly group = new THREE.Group();

  constructor(material: THREE.Material, most: number) {
    this.mesh = shadowMesh("soft shadows of everybody", material, most);
    this.group.add(this.mesh);
  }

  /** `isDrawn` says of which families there is something to be seen already, `floorUnder` how high it is under somebody, and `slopeUnder` how it slopes there, if it does. */
  draw(people: readonly Person[], isDrawn: (world: WorldId) => boolean, floorUnder: (person: Person) => number, slopeUnder: (person: Person) => Slope | null = () => null): void {
    let n = 0;
    for (const person of people) {
      if (person.hidden || !isDrawn(person.world)) continue;
      const { who, x, y, z, yaw, hop } = person;
      const { wide, long } = sizeOf(passenger(who));
      const floor = floorUnder(person);
      const big = WIDER * blobSize(y + hop - floor);
      const slopes = slopeUnder(person);
      layShadow(this.mesh, n++, x, floor + BLOB_SHADOW_LIFT + (slopes ? SLOPE.lift : 0), z, yaw, wide * big, long * big, slopes);
    }
    showShadows(this.mesh, n);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

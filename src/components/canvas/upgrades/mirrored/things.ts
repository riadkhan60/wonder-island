/** What of an island is seen in its water at all, told from the meshes of the running scene, and how much of the water each thing would fill. */
import type * as THREE from "three";
import { type HeightGrid, sampleHeightGrid } from "@/game/world/heights";
import { lowestSeen, type Shore } from "./shore";

/** Less than so many metres of a thing's height are not worth a triangle, nor is a thing that is smaller than this altogether. */
const LEAST = { height: 0.3, size: 0.5 } as const;
/** What stands in the water, or comes down to within so many metres of it, meets its picture there. That is missed at once where it is not, so it counts for so many times as much. */
const MEETS = { within: 0.2, counts: 4 } as const;
/** What moves about this high over the ground is in the air: a gull, a kite. In the water it would be a pale spot that comes from nowhere. */
const FLIES = 4;

/** What lies flat on the ground like paint, by the name of its material: the land under it is in the water already. */
const FLAT: readonly string[] = ["road", "rug", "coats"];

/** For the `userData` of whatever is to be left out though it looks like a thing: an arrow that shows a child the way would point another way in the water. */
export const NOT_IN_WATER = { mirrored: false } as const;

/** The land itself, which has a copy of its own for the water. */
export const isLand = ({ geometry }: THREE.Mesh): boolean => geometry.hasAttribute("trail") && geometry.hasAttribute("under");

/**
 * Whether a mesh is something that is seen in the water: a painted, solid
 * thing. Whatever is to be left out though it is one says so itself (see
 * `NOT_IN_WATER`).
 */
export function canBeSeen(mesh: THREE.Mesh): boolean {
  const { geometry, userData } = mesh;
  if ((mesh as THREE.Object3D as THREE.BatchedMesh).isBatchedMesh || Array.isArray(mesh.material) || !geometry.hasAttribute("position") || userData.mirrored === false || isLand(mesh)) return false;
  const material = mesh.material as THREE.MeshLambertMaterial;
  const plain = material.isMeshLambertMaterial || (material as THREE.Material as THREE.MeshBasicMaterial).isMeshBasicMaterial || (material as THREE.Material as THREE.MeshStandardMaterial).isMeshStandardMaterial;
  return Boolean(plain) && material.visible && !material.transparent && material.alphaTest === 0 && !material.alphaToCoverage && !FLAT.includes(material.name);
}

/**
 * How much of the water of an island a thing would fill, in square metres of
 * it as it stands: as wide as it is, and as high as it looks over the land
 * between it and the water; more where it stands in the water itself. `box`
 * is what it fills in the world, and `moves` whether it goes about.
 */
export type Filler = (box: THREE.Box3, moves: boolean) => number;

export function fillerOf(grid: HeightGrid, seaLevel: number, shore: Shore): Filler {
  return ({ min, max }, moves) => {
    const wide = Math.max(max.x - min.x, max.z - min.z);
    if (Math.max(wide, max.y - min.y) < LEAST.size) return 0;
    const [x, z] = [(min.x + max.x) / 2, (min.z + max.z) / 2];
    if (moves && min.y - Math.max(seaLevel, sampleHeightGrid(grid, x, z)) > FLIES) return 0;
    const shows = Math.min(max.y - min.y, max.y - seaLevel - lowestSeen(Math.max(0, shore.away(x, z) - wide / 2)));
    if (shows <= LEAST.height) return 0;
    return wide * shows * (min.y < seaLevel + MEETS.within ? MEETS.counts : 1);
  };
}

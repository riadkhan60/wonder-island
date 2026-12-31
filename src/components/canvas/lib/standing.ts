/**
 * Whatever stands still in an island and was built where it stands: the
 * copies of `<Instanced>` and the pieces of `<Model>`. Upgrades that let
 * something grow on them find them here.
 */
import type * as THREE from "three";

const standing = new Set<THREE.Mesh>();
let news = 0;

/** Tells of a mesh that is in its place and stays there. Gives the way to tell that it has gone. */
export function standsHere(mesh: THREE.Mesh): () => void {
  standing.add(mesh);
  news++;
  return () => {
    standing.delete(mesh);
    news++;
  };
}

/** All that stands here now. */
export const allStanding = (): readonly THREE.Mesh[] => [...standing];

/** Another number whenever anything has come or gone. */
export const newsOfStanding = (): number => news;

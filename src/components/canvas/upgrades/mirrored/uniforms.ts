/** What the water reads of the picture of the island in it. They live for as long as the page, so that every water has the same ones. */
import * as THREE from "three";

export const islandUniforms = {
  uIsland: { value: null as THREE.Texture | null },
  uIslandDepth: { value: null as THREE.Texture | null },
  /** The nearest and the furthest the picture sees. */
  uIslandLens: { value: new THREE.Vector2(1, 2) },
  /** How much of it is shown: nothing while it is not ready, or not drawn. */
  uIslandShows: { value: 0 },
};

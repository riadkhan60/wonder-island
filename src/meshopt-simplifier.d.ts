/**
 * The mesh simplifier three.js carries in its add-ons (meshoptimizer, built
 * as WebAssembly), as much of it as the game uses. three's own type
 * declarations leave it out.
 */
declare module "three/addons/libs/meshopt_simplifier.module.js" {
  type SimplifyFlag = "LockBorder" | "Sparse" | "ErrorAbsolute" | "Prune" | "Regularize" | "Permissive" | "RegularizeLight";

  export const MeshoptSimplifier: {
    /** Resolves once the WebAssembly is running. */
    readonly ready: Promise<void>;
    readonly supported: boolean;
    /**
     * Takes triangles away from an indexed mesh until it has `targetIndexCount`
     * indices left, or until taking another would cost more than `targetError`
     * (in the mesh's own units with "ErrorAbsolute"): how far its surface moves,
     * together with how far each of its corners' `attributes` change, each
     * weighed by its `attributeWeights`. Gives back the indices left, of the
     * same corners, and what taking them away cost.
     */
    simplifyWithAttributes(
      indices: Uint32Array,
      positions: Float32Array,
      stride: number,
      attributes: Float32Array,
      attributeStride: number,
      attributeWeights: readonly number[],
      lock: Uint8Array | null,
      targetIndexCount: number,
      targetError: number,
      flags?: readonly SimplifyFlag[],
    ): [Uint32Array, number];
  };
}

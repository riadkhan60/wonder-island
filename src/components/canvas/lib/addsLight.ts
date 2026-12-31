import * as THREE from "three";

/**
 * How everything is laid over the picture that only adds its light to what is
 * behind it: a halo, a spark, a beam. The colours come out as with three's own
 * `AdditiveBlending`, but the alpha of the picture stays what it was, as that
 * says how much the thing behind shines by itself (see
 * `upgrades/glowShader.ts`). On the screen, which has no alpha, there is no
 * difference.
 */
export const ADDS_LIGHT = {
  blending: THREE.CustomBlending,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
} as const;

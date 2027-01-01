import * as THREE from "three";

/**
 * The picture the sun's shadows are read from with the new soft edges, in
 * place of the one that three makes. Three's is 24 bits deep. An iPhone keeps
 * that as 32, and most of them cannot mix the dots of such a picture: there
 * every answer is yes or no, and the edge of a shade a stair of a few flat
 * tones. Of 16 bits all of them can, and it takes half the room.
 */
export function sunPicture(dots: number): THREE.WebGLRenderTarget {
  const depth = new THREE.DepthTexture(dots, dots, THREE.UnsignedShortType);
  depth.name = "the sun's picture";
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = THREE.LinearFilter;
  depth.magFilter = THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(dots, dots, { depthTexture: depth });
}

/**
 * How clouds are lit: by their sky. The shared light of an island comes back
 * from its ground as well, which is right for a tree and turned the underside
 * of every cloud over grass a muddy green.
 */
import * as THREE from "three";
import { addSeeThrough } from "../lib/materials";

/** How much of the sky's colour the underside of a cloud takes on. */
const SKY_BELOW = 0.55;

/** The colour of a cloud's underside, from the cloud's own and that of the sky half way up. */
export const underOf = (cloud: string, sky: string): THREE.Color => new THREE.Color(cloud).lerp(new THREE.Color(sky), SKY_BELOW);

/** How much of a place on it is in the light, by how far it faces up: from -1 for straight down to 1 for straight up. */
export const CLOUD_LIT = "smoothstep( -0.85, 0.75, up )";

/** What the clouds of an island are drawn with: `cloud` on top, and softly over into the colour of the sky below. */
export function newClouds(cloud: string, sky: string): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: cloud, toneMapped: false });
  material.name = "clouds";
  const under = { value: underOf(cloud, sky) };
  material.onBeforeCompile = (shader) => {
    addSeeThrough(shader);
    shader.uniforms.uUnder = under;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        varying float vUp;`,
      )
      .replace(
        "#include <defaultnormal_vertex>",
        /* glsl */ `#include <defaultnormal_vertex>
        vUp = inverseTransformDirection( transformedNormal, viewMatrix ).y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform vec3 uUnder;
        varying float vUp;`,
      )
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `{
          float up = vUp;
          outgoingLight = mix( uUnder, diffuseColor.rgb, ${CLOUD_LIT} );
        }
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => "clouds-see-through";
  return material;
}

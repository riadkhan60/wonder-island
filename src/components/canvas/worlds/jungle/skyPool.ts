/** The pool on the plateau is painted by itself, and not a piece of the sheet of water below. The same small waves run over it all the same. */
import * as THREE from "three";
import { sharedUniforms } from "../../lib/sharedUniforms";
import { RIPPLE_SUMS, ripplesOn } from "../../upgrades/ripples";
import { rippleUniforms } from "../../upgrades/rippleTexture";
import type { WaterLook } from "../../world/waterShader";
import { WATER } from "./palette";

/** What the words of the ripples stand on (see `ripplesOn`). How deep it is they read from the paint, which is why the sun shines on them only afterwards. */
const waves = (strength: 1 | 2) => /* glsl */ `
  #include <color_fragment>
  {
    vec3 color = diffuseColor.rgb;
    float deep = 1.0 - smoothstep( uDeep.r, uShallow.r, vColor.r );
    float depth = 0.4 + 1.2 * deep;
    float time = uTime * uSway;
    float far = distance( vWorld, cameraPosition );
    vec2 bent = vWorld.xz;
    float patches = 0.5;
${ripplesOn(strength)}
    diffuseColor.rgb = color;
  }
`;

/** Lets the waves run over the water of the pool, as strong as they are on the big water. Without any it stays what it is. */
export function rippled(material: THREE.MeshLambertMaterial, { ripples }: WaterLook): THREE.MeshLambertMaterial {
  if (!ripples) return material;
  const colour = (name: keyof typeof WATER) => ({ value: new THREE.Color(WATER[name]) });
  const uniforms = { ...rippleUniforms, uTime: sharedUniforms.uTime, uSway: sharedUniforms.uSway, uShallow: colour("shallow"), uDeep: colour("deep"), uFoam: colour("foam") };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n  varying vec3 vWorld;")
      .replace("#include <project_vertex>", "#include <project_vertex>\n  vWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n  varying vec3 vWorld;\n  uniform float uTime;\n  uniform float uSway;\n  uniform vec3 uShallow;\n  uniform vec3 uDeep;\n  uniform vec3 uFoam;\n${RIPPLE_SUMS}`)
      .replace("#include <color_fragment>", waves(ripples));
  };
  material.customProgramCacheKey = () => `sky-pool-ripples-${ripples}`;
  return material;
}

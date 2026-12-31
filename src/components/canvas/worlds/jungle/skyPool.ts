/** The pool on the plateau is painted by itself, and not a piece of the sheet of water below. The same small waves run over it all the same, and it mirrors the same sky. */
import * as THREE from "three";
import { sharedUniforms } from "../../lib/sharedUniforms";
import { MIRROR_SUMS, mirroredOn, STIRRED } from "../../upgrades/mirror";
import { RIPPLE_SUMS, ripplesOn, SUN_PATH } from "../../upgrades/ripples";
import { rippleUniforms } from "../../upgrades/rippleTexture";
import { skyUniforms } from "../../world/waterMaterial";
import type { WaterLook } from "../../world/waterShader";
import type { WorldLook } from "../types";
import { WATER } from "./palette";

/** What the words of the big water stand on. How deep it is they read from the paint, on which the sun shines only afterwards; the mirrored sky has its light already and waits for its turn. */
const water = ({ ripples, mirror }: WaterLook) => /* glsl */ `
  #include <color_fragment>
  vec3 seen = vec3( 0.0 );
  float mirrors = 0.0;
  {
    vec3 color = diffuseColor.rgb;
    float deep = 1.0 - smoothstep( uDeep.r, uShallow.r, vColor.r );
    float depth = 0.4 + 1.2 * deep;
    float time = uTime * uSway;
    float far = distance( vWorld, cameraPosition );
    vec2 bent = vWorld.xz;
    float patches = 0.5;
${ripples ? ripplesOn(ripples) + SUN_PATH : STIRRED}${mirror ? mirroredOn() : ""}
    diffuseColor.rgb = color;
  }
`;

const DECLARED = "varying vec3 vWorld;\n  uniform float uTime;\n  uniform float uSway;\n  uniform vec3 uShallow;\n  uniform vec3 uDeep;\n  uniform vec3 uFoam;";

/** Gives the pool what the upgrades of the big water are just now. Without any it stays what it is. */
export function asWater(material: THREE.MeshLambertMaterial, shown: WaterLook, look: WorldLook): THREE.MeshLambertMaterial {
  const { ripples, mirror } = shown;
  if (!ripples && !mirror) return material;
  const colour = (name: keyof typeof WATER) => ({ value: new THREE.Color(WATER[name]) });
  const uniforms = {
    uTime: sharedUniforms.uTime,
    uSway: sharedUniforms.uSway,
    uShallow: colour("shallow"),
    uDeep: colour("deep"),
    uFoam: colour("foam"),
    ...(ripples ? rippleUniforms : {}),
    ...(mirror ? skyUniforms(look) : {}),
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n  varying vec3 vWorld;")
      .replace("#include <project_vertex>", "#include <project_vertex>\n  vWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n  ${DECLARED}\n${ripples ? RIPPLE_SUMS : ""}${mirror ? MIRROR_SUMS : ""}`)
      .replace("#include <color_fragment>", water(shown))
      .replace("#include <opaque_fragment>", "outgoingLight = mix( outgoingLight, seen, mirrors );\n  #include <opaque_fragment>");
  };
  material.customProgramCacheKey = () => `sky-pool-ripples-${ripples}-mirror-${mirror ? 1 : 0}`;
  return material;
}

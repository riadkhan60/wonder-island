/**
 * What glows at Lantern Fair is drawn with: paper lanterns, bulbs, lit
 * windows, and the soft light round them. It is always bright, like the signs
 * of every world, and lights nothing else. Like trees and tents it melts away
 * where it would come between the camera and Milo, or close before the lens:
 * lanterns hang just where a camera looks through (see lib/materials, whose
 * window round Milo this shares).
 */
import * as THREE from "three";
import { ADDS_LIGHT } from "../../lib/addsLight";
import { dress, type Shader } from "../../lib/look";
import { getGlowTexture, nearLens, seeThroughWindow, sharedUniforms, signMaterial } from "../../lib/materials";

/**
 * Works out how much of each point may be seen (`visible`, from 0 to 1), and
 * has `then` done with it, in the middle of the program's fragment half.
 */
export function meltAway(shader: Shader, then: string): void {
  shader.uniforms.uFocus = sharedUniforms.uFocus;
  shader.uniforms.uFocusRadius = sharedUniforms.uFocusRadius;
  shader.uniforms.uFocusFloor = sharedUniforms.uFocusFloor;
  shader.uniforms.uLens = sharedUniforms.uLens;
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      varying float vSeeDepth;
      varying float vSeeHeight;`,
    )
    .replace(
      "#include <project_vertex>",
      /* glsl */ `#include <project_vertex>
      {
        vec4 seeWorld = vec4( transformed, 1.0 );
        #ifdef USE_BATCHING
          seeWorld = batchingMatrix * seeWorld;
        #endif
        #ifdef USE_INSTANCING
          seeWorld = instanceMatrix * seeWorld;
        #endif
        vSeeHeight = ( modelMatrix * seeWorld ).y;
        vSeeDepth = - mvPosition.z;
      }`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      uniform vec3 uFocus;
      uniform float uFocusRadius;
      uniform float uFocusFloor;
      uniform vec2 uLens;
      varying float vSeeDepth;
      varying float vSeeHeight;`,
    )
    .replace(
      "#include <clipping_planes_fragment>",
      /* glsl */ `#include <clipping_planes_fragment>
      {
        float visible = ${nearLens("vSeeDepth")};
        float between = 1.0 - smoothstep( uFocus.z - 2.8, uFocus.z - 1.3, vSeeDepth );
        if ( uFocusRadius > 0.0 ) {
          float window = ${seeThroughWindow("vSeeDepth")};
          float above = smoothstep( uFocusFloor + 0.2, uFocusFloor + 0.7, vSeeHeight );
          visible = min( visible, 1.0 - between * window * above * 0.94 );
        }
        ${then}
      }`,
    );
}

/** Something solid melts by more and more of its dots being left out. */
const GRAIN = /* glsl */ `float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
        if ( visible <= grain ) discard;`;

/** Something solid that glows. If more is done to its shader, that goes by a name of its own. */
export function newGlow(name: string, program = "fair-glow-see-through", more?: (shader: Shader) => void): THREE.MeshBasicMaterial {
  const material = dress(signMaterial.clone(), "light", program, (shader) => {
    meltAway(shader, GRAIN);
    more?.(shader);
  });
  material.name = name;
  return material;
}

/** The board of a sign: as bright as what glows, and it melts away like it, but no light comes from it. That would lie over the face before it and bleach it. */
export function newBoard(name: string): THREE.MeshBasicMaterial {
  const material = dress(signMaterial.clone(), "prize", "fair-board-see-through", (shader) => meltAway(shader, GRAIN));
  material.name = name;
  return material;
}

/** What everything that glows and does not change is drawn with. */
export const glowMaterial = newGlow("glow");

/** What the riders are drawn with: lit by the sun as everything is, and melting away in front of Milo as what glows does, dot by dot. */
export function newMelting(name: string): THREE.MeshLambertMaterial {
  const material = dress(new THREE.MeshLambertMaterial({ vertexColors: true }), "body", "fair-lit-see-through", (shader) => meltAway(shader, GRAIN));
  material.name = name;
  return material;
}

/** A cloud of soft round lights, each always facing whoever looks: so wide in metres, and so strong. Where they melt they grow faint. */
export function newLights(size: number, opacity: number, map: THREE.Texture = getGlowTexture()): THREE.PointsMaterial {
  const material = new THREE.PointsMaterial({
    map,
    size,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity,
    depthWrite: false,
    ...ADDS_LIGHT,
    fog: false,
  });
  material.name = "lantern-halo";
  material.onBeforeCompile = (shader) => meltAway(shader, "diffuseColor.a *= visible;");
  material.customProgramCacheKey = () => "fair-halo-see-through";
  return material;
}

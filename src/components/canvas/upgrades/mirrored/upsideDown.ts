/**
 * What is seen of an island in its water: the island once more, light and
 * upside down, hanging under the water. Looked at from where one looks at the
 * water, every part of it lies on the screen exactly where the water mirrors
 * it. All of it is one mesh, so it is drawn with one call, and with a small
 * shader of its own that lights it as the sun and the sky light the island.
 */
import * as THREE from "three";
import { SUN } from "@/game/world/light";
import type { WorldLook } from "../../worlds/types";

/** Between these distances from the eye, in metres, what stands in the water fades into the sky that is mirrored there. */
export const FADES = { from: 60, to: 115 } as const;

/** So much of the sun's light falls on the sides that are turned away from it as well: one looks at crowns and roofs from below here, and they would be nearly black. */
const SHADE = 0.3;

const vertexShader = /* glsl */ `
  uniform vec3 uSkyLight;
  uniform vec3 uGroundLight;
  uniform vec3 uSunLight;
  uniform vec3 uToSun;
  uniform float uSea;
  varying vec4 vPaint;
  varying float vAbove;
  varying float vFar;
  #include <common>
  #include <batching_pars_vertex>

  void main() {
    float which = getIndirectIndex( gl_DrawID );
    mat4 stands = getBatchingMatrix( which );
    vec4 real = stands * vec4( position, 1.0 );
    vec3 facing = normalize( mat3( stands ) * normal );
    // The light of the island, on the thing as it really stands. The fourth part of its colour is 0 for what shines by itself.
    vec3 light = ( mix( uGroundLight, uSkyLight, 0.5 * facing.y + 0.5 ) + uSunLight * mix( ${SHADE.toFixed(2)}, 1.0, max( dot( facing, uToSun ), 0.0 ) ) ) * RECIPROCAL_PI;
    vPaint = vec4( color.rgb * mix( vec3( 1.0 ), light, color.a ), 1.0 ) * getBatchingColor( which );
    vAbove = real.y - uSea;
    // The whole mesh is turned upside down about the water.
    vec4 seen = viewMatrix * modelMatrix * real;
    vFar = length( seen.xyz );
    gl_Position = projectionMatrix * seen;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec4 vPaint;
  varying float vAbove;
  varying float vFar;

  void main() {
    // What is under the water is not mirrored in it: posts and shores meet their picture where they come out of it.
    if ( vAbove < 0.0 ) discard;
    // What comes or goes is there in more and more of the dots, or fewer and fewer: like this it never hides what is behind it.
    if ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) >= vPaint.a ) discard;
    float whole = 1.0 - smoothstep( ${FADES.from.toFixed(1)}, ${FADES.to.toFixed(1)}, vFar );
    gl_FragColor = vec4( vPaint.rgb * whole, whole );
  }
`;

/** The one material of everything in the picture, in the light of an island. */
export function upsideDownMaterial(light: WorldLook["light"], seaLevel: number): THREE.ShaderMaterial {
  const lit = (color: string, strength: number) => ({ value: new THREE.Color(color).multiplyScalar(strength) });
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uSkyLight: lit(light.skyBounce, light.bounceStrength),
      uGroundLight: lit(light.groundBounce, light.bounceStrength),
      uSunLight: lit(light.sun, light.sunStrength),
      uToSun: { value: new THREE.Vector3(SUN.x, SUN.y, SUN.z).normalize() },
      uSea: { value: seaLevel },
    },
    vertexShader,
    fragmentShader,
    vertexColors: true,
    // Some copies are the mirror image of others, so that either side of a triangle may be the outer one.
    side: THREE.DoubleSide,
    // Kept as it is worked out: the water mixes it into its own light before that is fitted to the screen.
    toneMapped: false,
    fog: false,
  });
  material.name = "island in the water";
  return material;
}

/** Turns the world upside down about the height of the water. */
export const upsideDown = (seaLevel: number): THREE.Matrix4 => new THREE.Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * seaLevel, 0);

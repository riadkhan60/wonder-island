/**
 * What stands over the water is seen in it: the words of the shader for any
 * water that mirrors, and the measures they are made of. The sky needs no
 * second picture, for its colour is one sum of a direction.
 */
import * as THREE from "three";
import { SKY_SUM } from "../world/skySum";
import { OVER } from "./ripples";

/** So much of the picture in the water is seen looking straight down on it and looking along it, and how much sooner than evenly it gets less on the way. */
const MIRRORS = { down: 0.1, along: 0.52, sooner: 2.2 } as const;
/** How much is seen in the water, by how steeply one looks down on it: 1 is straight down, 0 along it. */
export const mirrorsAt = (down: number): number => MIRRORS.down + (MIRRORS.along - MIRRORS.down) * (1 - down) ** MIRRORS.sooner;

/** The sky is looked for a little higher than it would be mirrored, so that it brings its blue into the water and not the pale band at its foot. */
const HIGHER = { by: 0.22, of: 0.65 } as const;
/** How far what is mirrored takes on the colour of the water. A pale sky on blue water would make it grey, like metal. */
const TINTED = 0.9;

/** What water of a colour leaves of the light it mirrors: its own hue, and the brightest of the three colours whole. */
export function tintOf(shallow: string): THREE.Color {
  const { r, g, b } = new THREE.Color(shallow);
  const most = Math.max(r, g, b);
  return new THREE.Color(1, 1, 1).lerp(new THREE.Color(r / most, g / most, b / most), TINTED);
}

const real = (value: number) => value.toFixed(4);

/** What has to stand before the sums of any water that mirrors the sky. */
export const MIRROR_SUMS = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMiddle;
  uniform vec3 uHorizon;
  uniform vec3 uSun;
  uniform vec3 uSunDirection;
  uniform vec3 uTint;

  // Without the round sun itself, which would be one hard white spot.
  vec3 skyAt( vec3 direction ) {${SKY_SUM}
    return color + uSun * pow( towardsSun, 10.0 ) * 0.2;
  }

  float mirrorsAt( float down ) {
    return ${real(MIRRORS.down)} + ${real(MIRRORS.along - MIRRORS.down)} * pow( 1.0 - down, ${real(MIRRORS.sooner)} );
  }
`;

/** Water without ripples leans a little all the same, slowly to and fro: quite still it would be glass. */
export const STIRRED = /* glsl */ `
    vec3 back = ( vWorld - cameraPosition ) / far;
    vec2 lean = vec2( sin( vWorld.x * 1.3 + vWorld.z * 0.7 + time * 0.8 ) + sin( vWorld.z * 2.1 - time * 0.6 ), sin( vWorld.z * 1.1 - vWorld.x * 0.9 + time * 0.7 ) + sin( vWorld.x * 1.9 + time * 0.5 ) ) * 0.02;
${OVER}`;

/** What is `seen` in the water, and how much of it (`mirrors`). It stands where `back` and `over` are known, and the two it finds out are there. */
export const mirroredOn = (): string => /* glsl */ `
    seen = skyAt( normalize( vec3( over.x, abs( over.y ) * ${real(HIGHER.of)} + ${real(HIGHER.by)}, over.z ) ) ) * uTint;
    mirrors = mirrorsAt( -back.y );
`;

/**
 * The mirrored picture in the sums of the big water. They stand where `color`
 * is the water itself and `back`, `over`, `deep` and `end` are known, and
 * leave in `whole` how much is still seen through the two together.
 */
export const mirrorOn = (): string => /* glsl */ `
    // What stands over the water lies on it like a film, the more of it the flatter one looks along it.
    vec3 seen;
    float mirrors;${mirroredOn()}
    float body = mix( mix( 0.6, 0.93, deep ), 1.0, end * deep );
    float whole = mix( body, 1.0, mirrors );
    color = ( color * body * ( 1.0 - mirrors ) + seen * mirrors ) / whole;
`;

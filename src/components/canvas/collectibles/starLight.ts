/**
 * The column of light over a star, which shows from far away where one is. It
 * is brightest along its middle and nothing at its edges, and it fades away as
 * the camera comes close: light close before the lens would only hide the view.
 */
import * as THREE from "three";
import { ADDS_LIGHT } from "../lib/addsLight";
import { STAR } from "../lib/palette";

/** In metres: how high it is, how far either way it reaches at its foot and at its top, where it begins to show and where it is all there. And how strong it is. */
export const STAR_LIGHT = { high: 7, foot: 0.32, top: 0.5, from: 2.5, whole: 9, strong: 0.42 } as const;

/** From so far away it grows no thinner on the screen, in metres. */
const WIDER = 45;

/** How far it reaches either way, in metres, so far up (0 to 1) and `far` metres away. */
export const LIGHT_WIDE = `mix( ${STAR_LIGHT.foot.toFixed(2)}, ${STAR_LIGHT.top.toFixed(2)}, up ) * max( 1.0, far / ${WIDER.toFixed(1)} )`;

/** How strong it is so far across (-1 to 1), so far up (0 to 1) and so many metres away. */
export const LIGHT_AT = `${STAR_LIGHT.strong} * ( 1.0 - across * across ) * ( 1.0 - across * across ) * ( 1.0 - up ) * ( 1.0 - up ) * smoothstep( ${STAR_LIGHT.from.toFixed(1)}, ${STAR_LIGHT.whole.toFixed(1)}, away )`;

/** A flat strip: from -1 to 1 across and from 0 to 1 up. The shader gives it its size, and turns it to whoever looks. */
export function buildStarLight(): THREE.BufferGeometry {
  const strip = new THREE.PlaneGeometry(2, 1);
  strip.translate(0, 0.5, 0);
  strip.deleteAttribute("uv");
  strip.deleteAttribute("normal");
  return strip;
}

const vertexShader = /* glsl */ `
  varying vec2 vPlace;
  varying float vAway;

  void main() {
    vPlace = position.xy;
    mat4 star = modelMatrix * instanceMatrix;
    vec3 foot = star[ 3 ].xyz;
    float size = length( star[ 1 ].xyz );
    vec2 toEye = cameraPosition.xz - foot.xz;
    float far = max( length( toEye ), 0.001 );
    vec3 side = vec3( toEye.y, 0.0, - toEye.x ) / far;
    float up = position.y;
    float wide = ${LIGHT_WIDE};
    vec4 seen = viewMatrix * vec4( foot + side * position.x * wide * size + vec3( 0.0, position.y * ${STAR_LIGHT.high.toFixed(1)} * size, 0.0 ), 1.0 );
    vAway = - seen.z;
    gl_Position = projectionMatrix * seen;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColour;
  varying vec2 vPlace;
  varying float vAway;

  void main() {
    float across = vPlace.x;
    float up = vPlace.y;
    float away = vAway;
    gl_FragColor = vec4( uColour, ${LIGHT_AT} );
    #include <colorspace_fragment>
  }
`;

/** Added to whatever is behind it, and never in front of anything that is drawn later. */
export function newStarLight(): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    uniforms: { uColour: { value: new THREE.Color(STAR.glow) } },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    ...ADDS_LIGHT,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  material.name = "star-light";
  return material;
}

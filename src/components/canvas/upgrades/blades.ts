/**
 * What the grass is drawn with: one tuft of a few blades, drawn over and over
 * in a single call. Everything about each of them, where it stands and what
 * the ground is like there, is read from the picture the meadow writes (see
 * `meadow.ts`).
 */
import * as THREE from "three";
import { dress } from "../lib/look";
import { sharedUniforms } from "../lib/sharedUniforms";
import { SURFACES } from "../lib/surfaces";
import { BEHIND, BUNCH, FINE, GROWS, LOWEST, SQUARE, TALLEST, TUFTS, type Meadow } from "./meadow";

const real = (value: number) => value.toFixed(5);

/** How many blades a tuft has, each of one triangle. */
export const BLADES = 5;
/** Triangles in one bunch of tufts. */
export const TRIANGLES = BLADES * BUNCH;

/** For each blade of a tuft, all as shares of its height: which way it leans (in turns), how far from the middle it begins, how far on its tip is, how high that is, how wide it is to each side, and how light its tip. */
const SHAPE: readonly (readonly [turn: number, out: number, lean: number, high: number, side: number, light: number])[] = [
  [0.03, 0.06, 0.3, 1, 0.115, 1.32],
  [0.24, 0.34, 0.36, 0.78, 0.105, 1.22],
  [0.43, 0.2, 0.27, 0.92, 0.12, 1.38],
  [0.62, 0.4, 0.3, 0.7, 0.1, 1.2],
  [0.84, 0.3, 0.32, 0.86, 0.11, 1.28],
];
/** Tips are not only lighter but warmer, as if the sun shone through them. */
const WARM = [1.06, 1, 0.8] as const;

/** One tuft, for a height of 1. Every corner knows its blade's middle, how far to the side of that it lies, and how much lighter than the ground it is. */
export function tuftGeometry(): THREE.InstancedBufferGeometry {
  const [positions, across, colors, made]: number[][] = [[], [], [], []];
  for (const [turn, out, lean, high, side, light] of SHAPE) {
    const [x, z] = [Math.cos(turn * Math.PI * 2), Math.sin(turn * Math.PI * 2)];
    for (const way of [-1, 1]) {
      positions.push(x * out, 0, z * out);
      across.push(-z * side * way, x * side * way);
      colors.push(1, 1, 1);
    }
    positions.push(x * (out + lean), high, z * (out + lean));
    across.push(0, 0);
    colors.push(...WARM.map((part) => part * light));
  }
  for (let i = 0; i < positions.length / 3; i++) made.push(SURFACES.indexOf("blade"), 0, 0, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  // Each tuft is lit as the ground it stands in, which the shader sees to; but without any of this three would light every triangle by itself.
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute("across", new THREE.Float32BufferAttribute(across, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("made", new THREE.Int16BufferAttribute(made, 4));
  geometry.instanceCount = 0;
  return geometry;
}

/** While a game is played the grass is only so high, that nothing gets lost in it. */
export const LIES_LOW = 0.4;
/** Blades part so near to Milo's feet, in metres: all the way, and not at all from there on. */
const PARTS = { full: 0.14, reach: 0.55 } as const;
/** The last blades before the lens are gone, in metres. */
const LENS = { gone: 0.7, whole: 1.7 } as const;

export const bladeUniforms = {
  uMeadow: { value: null as THREE.Texture | null },
  uEye: { value: new THREE.Vector3() },
  /** How far from Milo all of the grass stands, where the last of it does, and the share of it there is room for. */
  uGrassReach: { value: new THREE.Vector3(6, 21, 1) },
  /** How much of its height it has: all of it, or less while a game is played. */
  uStands: { value: 1 },
  uMilo: sharedUniforms.uMilo,
  uTime: sharedUniforms.uTime,
  uSway: sharedUniforms.uSway,
};

const DECLARED = /* glsl */ `
attribute vec4 sown;
attribute vec2 across;
uniform highp usampler2D uMeadow;
uniform vec3 uEye;
uniform vec3 uGrassReach;
uniform float uStands;
uniform vec4 uMilo;
uniform float uTime;
uniform float uSway;
vec4 bytes( uint four ) { return vec4( four & 255u, ( four >> 8 ) & 255u, ( four >> 16 ) & 255u, four >> 24 ) / 255.0; }
// The share of the tufts that stand so far away.
float thicknessAt( float away ) {
  float near = clamp( ( uGrassReach.y - away ) / ( uGrassReach.y - uGrassReach.x ), 0.0, 1.0 );
  return near * near * sqrt( near );
}`;

/** Finds out all about a tuft, and where this corner of it is: `corner`. */
const PLACED = /* glsl */ `
int tuftNumber = int( sown.z ) + gl_InstanceID % ${BUNCH};
uvec4 tuft = texelFetch( uMeadow, ivec2( tuftNumber % ${TUFTS}, tuftNumber / ${TUFTS} ), 0 );
vec4 tuftPaint = bytes( tuft.x );
vec4 tuftLies = bytes( tuft.y );
vec4 tuftWays = bytes( tuft.z );
vec4 tuftOwn = bytes( tuft.w );
vec3 root = vec3( sown.x + tuftLies.x * ${real(SQUARE)}, float( tuft.y >> 16 ) * ${FINE.toFixed(7)} + ${real(LOWEST)}, sown.y + tuftLies.y * ${real(SQUARE)} );
vec3 tuftColor = tuftPaint.rgb * tuftPaint.rgb;
vec2 tuftFaces = tuftWays.xy * 2.0 - 1.0;
float tuftTall = tuftPaint.w * ${real(TALLEST)};
float toEye = distance( root, uEye );
float share = thicknessAt( max( distance( root, uMilo.xyz ), toEye - ${real(BEHIND)} ) ) * uGrassReach.z;
// Its turn among the tufts of its square.
float rank = ( float( tuftNumber % ${TUFTS} ) + 0.5 ) * ${real(1 / TUFTS)};
float comesUp = clamp( ( share * ${real(1 + GROWS)} - rank ) / ${real(GROWS)}, 0.0, 1.0 );
float tall = tuftTall * comesUp * sown.w * smoothstep( ${real(LENS.gone)}, ${real(LENS.whole)}, toEye );
float top = position.y;
vec2 aside = root.xz - uMilo.xz;
float apart = length( aside );
float parts = ( 1.0 - smoothstep( ${real(PARTS.full)}, ${real(PARTS.reach)}, apart ) ) * ( 1.0 - smoothstep( 0.3, 0.8, abs( root.y - uMilo.y ) ) );
float high = tall * uStands * ( 1.0 - 0.6 * parts );
float turned = tuftWays.z * ${real(Math.PI * 2)};
mat2 turns = mat2( cos( turned ), sin( turned ), - sin( turned ), cos( turned ) );
// Each blade turns its flat side to the eye, more or less, and where there are fewer tufts each has wider ones.
vec2 right = vec2( viewMatrix[ 0 ][ 0 ], viewMatrix[ 2 ][ 0 ] );
vec2 side = turns * across;
side += right * ( dot( side, right ) < 0.0 ? - 1.0 : 1.0 ) * length( side ) * 0.8;
side *= 0.62 * ( 1.0 + 0.9 * ( 1.0 - share ) );
// Pressed down, it lies the more to the side.
float leans = 1.0 + ( 1.0 - uStands ) * 0.5;
vec3 corner = root + vec3( 0.0, position.y * high - 0.01, 0.0 );
corner.xz += ( turns * position.xz * leans + side ) * tall;
// All the plants of a place sway in the same wind.
float breeze = uTime * 1.7 + root.x * 0.37 + root.z * 0.29;
float flutter = sin( uTime * 2.9 + tuftOwn.y * 6.28 ) * 0.05;
float windX = ( sin( breeze ) * 0.17 + flutter ) * top * uSway;
float windZ = ( cos( breeze * 0.83 ) * 0.12 + flutter ) * top * uSway;
corner.xz += vec2( windX, windZ ) * tall;
corner.xz += aside / max( apart, 0.05 ) * parts * top * tall * 0.9;
// No two tufts are of quite the same green, but every one has that of the ground at its foot, and where they are few it has it all over.
vec3 tint = mix( vec3( 1.0 ), color * ( 0.93 + 0.16 * tuftWays.w ) * vec3( 0.97 + 0.08 * tuftOwn.x, 1.0, 1.04 - 0.1 * tuftOwn.x ), top * ( 0.35 + 0.65 * min( 1.0, share * 1.6 ) ) );`;

export const grassMaterial = dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), "scenery", "grass-1", (shader) => {
  Object.assign(shader.uniforms, bladeUniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", () => `#include <common>${DECLARED}`)
    .replace("#include <color_vertex>", () => `${PLACED}\nvColor = vec4( tuftColor * tint, 1.0 );`)
    // It is lit as the ground it stands in, and its tips a little the way they lean.
    .replace("#include <beginnormal_vertex>", "vec3 objectNormal = normalize( vec3( tuftFaces.x, sqrt( max( 0.0, 1.0 - dot( tuftFaces, tuftFaces ) ) ), tuftFaces.y ) + vec3( turns * position.xz, 0.0 ).xzy * top * 0.5 );")
    .replace("#include <begin_vertex>", "vec3 transformed = corner;");
  // A blade has no back: both sides of it are lit alike.
  shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", () =>
    THREE.ShaderChunk.normal_fragment_begin.replace("float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;", "float faceDirection = 1.0;"),
  );
});
grassMaterial.name = "grass";

/** The mesh that draws a meadow. How many copies it draws has to be told before each picture. */
export function newGrass(meadow: Meadow): THREE.Mesh<THREE.InstancedBufferGeometry> {
  const geometry = tuftGeometry();
  geometry.setAttribute("sown", meadow.sown);
  const mesh = new THREE.Mesh(geometry, grassMaterial);
  mesh.name = "grass";
  // What is out of sight is left out square by square.
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

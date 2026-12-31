/**
 * How the cards of leaves are drawn. A card is one triangle that faces the
 * eye and leans with the crown it stands on; it knows its place from the list
 * (see `grove.ts`), sways exactly as its tree does, and is lit as a part of
 * one soft round crown.
 */
import * as THREE from "three";
import { dress, type Shader } from "../lib/look";
import { addSeeThrough, swaying } from "../lib/materials";
import { sharedUniforms } from "../lib/sharedUniforms";
import { SURFACES } from "../lib/surfaces";
import { FALL, GROWS, LAST, REACH, SHADE, TREE_TEXELS, type Grove, type Reach } from "./grove";
import { LEAF_LIGHT, LEAF_LIGHT_PARTS, SOFTENED } from "./leafCoat";
import { CARD, CARD_IN_CELL, CLUSTERS, CUT, inCell, NEEDLES, TONE, type Level } from "./leafPicture";
import { CARD_NUMBERS, RUN } from "./leafPoints";

/** The cards and the trees are read from pictures so many dots wide, four numbers to a dot. */
const CARDS_WIDE = 512 * (CARD_NUMBERS / 4);
const TREES_WIDE = 204 * TREE_TEXELS;

const real = (value: number) => value.toFixed(4);

/** Fewer leaves are larger, but never more than this many times. */
const LARGEST = 1.5;
/** Where the crown turns away from the eye its cards are smaller and smaller, from one that it still shows a good deal of (1 is straight on) to one just behind its edge: so they make its outline rough, but no wider than a leaf. */
export const TURNED = { gone: -0.3, whole: 0.45 } as const;
/** How far cards are pushed away from the sun in its picture, in metres, so that they throw no shadow on the leaves beside them. */
const PUSHED = 0.6;
/** Cards melt away before the camera as if they stood so many metres nearer to it: at the edge of a crown they would else stay when it is all but gone. */
const SOONER = 0.9;

const DECLARED = /* glsl */ `
attribute vec2 run;
uniform highp sampler2D uCards;
uniform highp sampler2D uTrees;
uniform vec3 uEye;
uniform vec3 uReach;
uniform float uGrown;
uniform vec4 uMilo;
uniform float uTime;
uniform float uSway;
varying vec2 vLeaf;
vec4 cardTexel( int card, int i ) {
  int at = card * ${CARD_NUMBERS / 4} + i;
  return texelFetch( uCards, ivec2( at % ${CARDS_WIDE}, at / ${CARDS_WIDE} ), 0 );
}
vec4 treeTexel( int tree, int i ) {
  int at = tree * ${TREE_TEXELS} + i;
  return texelFetch( uTrees, ivec2( at % ${TREES_WIDE}, at / ${TREES_WIDE} ), 0 );
}
vec3 unfolded( vec2 flat2 ) {
  vec3 way = vec3( flat2, 1.0 - abs( flat2.x ) - abs( flat2.y ) );
  if ( way.z < 0.0 ) way.xy = ( 1.0 - abs( way.yx ) ) * vec2( way.x >= 0.0 ? 1.0 : -1.0, way.y >= 0.0 ? 1.0 : -1.0 );
  return normalize( way );
}
// How many of its leaves a tree so far away would have, but that the last of them end.
float shareOf( float away ) { return uReach.z * min( 1.0, pow( uReach.x / max( away, 0.1 ), ${real(FALL)} ) ); }
float ends( float away ) { return 1.0 - smoothstep( uReach.y - ${real(LAST)}, uReach.y, away ); }
// How far a card has grown that comes so far on in the list of its tree.
float grownAt( float share, float rank ) { return clamp( ( share * ${real(1 + GROWS)} - rank ) / ${real(GROWS)}, 0.0, 1.0 ); }
float largerAt( float share ) { return min( ${real(LARGEST)}, pow( max( share, 0.01 ), -0.3 ) ); }`;

/** Finds out all about a card and where this corner of it is: `leafAt` its middle, `leafCorner` the corner, `leafSoft` the way it is lit. */
const PLACED = /* glsl */ `
int card = int( run.y ) + gl_InstanceID % ${RUN};
int treeNumber = int( run.x );
vec4 cardPlace = cardTexel( card, 0 );
vec4 cardWays = cardTexel( card, 1 );
vec4 cardPaint = cardTexel( card, 2 );
vec4 cardOwn = cardTexel( card, 3 );
vec4 rowX = treeTexel( treeNumber, 0 );
vec4 rowY = treeTexel( treeNumber, 1 );
vec4 rowZ = treeTexel( treeNumber, 2 );
vec4 treePaint = treeTexel( treeNumber, 3 );
mat4 stands = mat4( rowX.x, rowY.x, rowZ.x, 0.0, rowX.y, rowY.y, rowZ.y, 0.0, rowX.z, rowY.z, rowZ.z, 0.0, rowX.w, rowY.w, rowZ.w, 1.0 );
vec3 leafAt = cardPlace.xyz;
float leafSway = cardOwn.y * treePaint.w;
{
  ${swaying("leafAt", "leafSway", "stands")}
}
leafAt = ( stands * vec4( leafAt, 1.0 ) ).xyz;
vec3 leafSoft = normalize( mat3( stands ) * unfolded( cardWays.zw ) );
// The way the crown faces here, as the eye sees it.
vec3 leafWay = normalize( mat3( viewMatrix ) * mat3( stands ) * unfolded( cardWays.xy ) );
#ifdef SUN_SEES
  float facing = leafWay.z;
#else
  float facing = dot( leafWay, - normalize( ( viewMatrix * vec4( leafAt, 1.0 ) ).xyz ) );
#endif
float cluster = floor( cardOwn.w );
float away = distance( uEye, treeTexel( treeNumber, 4 ).xyz );
float share = shareOf( away );
float leafSize = cardPlace.w * length( stands[ 0 ].xyz ) * ${real(1 / Math.sqrt(3))} * largerAt( share ) * grownAt( share * ends( away ), fract( cardOwn.w ) ) * uGrown;
leafSize *= smoothstep( ${real(TURNED.gone)}, ${real(TURNED.whole)}, facing );
float turned = cardOwn.z;
if ( cluster > ${NEEDLES}.0 - 0.5 ) {
  // Needles hang down along the tree, more or less.
  vec3 down = mat3( viewMatrix ) * vec3( 0.0, -1.0, 0.0 );
  down -= leafWay * dot( down, leafWay );
  turned = atan( down.y, down.x + 0.0001 ) + ${real(Math.PI / 2)} + ( fract( cardOwn.z * 3.7 ) - 0.5 ) * 0.6;
}
vec2 spread = mat2( cos( turned ), sin( turned ), - sin( turned ), cos( turned ) ) * position.xy * leafSize;
#ifdef SUN_SEES
  // Only the edge of a crown throws a shadow that the crown itself does not.
  vec3 leafCorner = vec3( spread * step( facing, 0.7 ), ${real(-PUSHED)} );
#else
  // It leans back with the crown, so that neither end of it is lost in there.
  vec3 leafCorner = vec3( spread, - dot( spread, leafWay.xy ) / max( leafWay.z, 0.75 ) );
#endif
leafCorner = leafAt + transpose( mat3( viewMatrix ) ) * leafCorner;
vLeaf = vec2( ( cluster + 0.5 + position.x * ${real(CARD_IN_CELL)} ) / ${CLUSTERS}.0, ${real(inCell(0, 0)[1])} + position.y * ${real(CARD_IN_CELL)} );`;

const cutOut = (picture: string) => /* glsl */ `texture2D( ${picture}, vLeaf )`;

/** What both the picture and the sun's read. */
const shared = {
  uCards: { value: null as THREE.Texture | null },
  uTrees: { value: null as THREE.Texture | null },
  uLeafCards: { value: null as THREE.Texture | null },
  uEye: { value: new THREE.Vector3() },
  /** From 0 to 1 while the leaves of an island come out. */
  uGrown: { value: 0 },
  uTime: sharedUniforms.uTime,
  uSway: sharedUniforms.uSway,
  uMilo: sharedUniforms.uMilo,
};
const inReach = ({ full, last, thin }: Reach) => ({ value: new THREE.Vector3(full, last, thin) });
export const leafUniforms = { ...shared, uReach: inReach(REACH[2]) };
export const shadeUniforms = { ...shared, uReach: inReach(SHADE) };

function placed(shader: Shader): void {
  shader.vertexShader = shader.vertexShader.replace("#include <common>", () => `#include <common>${DECLARED}`);
}

/** The leaves in the picture. */
export const leafMaterial = dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaTest: CUT, alphaToCoverage: true }), "scenery", "leaf-cards-1", (shader) => {
  addSeeThrough(shader);
  placed(shader);
  Object.assign(shader.uniforms, leafUniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", () => `#include <common>${SOFTENED}`)
    .replace("#include <color_vertex>", () => `${PLACED}\nvec3 paint = cardPaint.rgb * mix( vec3( 1.0 ), treePaint.rgb, cardOwn.x );\nvColor = vec4( paint * softened( cardPaint.w, paint ), 1.0 );`)
    // As if the crown were one round ball: a card is lit a little more to the side where it leans over.
    .replace("#include <beginnormal_vertex>", "vec3 objectNormal = normalize( leafSoft + ( leafCorner - leafAt ) * 0.5 );")
    .replace("#include <begin_vertex>", "vec3 transformed = leafCorner;");
  shader.fragmentShader = shader.fragmentShader
    .replace("float depth = vViewPosition.z;", `float depth = vViewPosition.z - ${real(SOONER)};`)
    .replace("#include <common>", () => `#include <common>\nvarying vec2 vLeaf;\nuniform sampler2D uLeafCards;${LEAF_LIGHT_PARTS}`)
    .replace(
      "#include <alphamap_fragment>",
      () => /* glsl */ `vec2 leaf = ${cutOut("uLeafCards")}.rg;
      float leafTone = softened( leaf.r * ${real(255 / TONE)}, diffuseColor.rgb );
      diffuseColor = vec4( deepened( diffuseColor.rgb, clamp( 1.0 - leafTone, 0.0, 1.0 ) ) * leafTone, leaf.g );`,
    )
    // A card has no back: both sides are lit as the crown is.
    .replace("#include <normal_fragment_begin>", () => THREE.ShaderChunk.normal_fragment_begin.replace("float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;", "float faceDirection = 1.0;"))
    .replace("#include <lights_fragment_maps>", () => `#include <lights_fragment_maps>\n${LEAF_LIGHT}`);
});
leafMaterial.name = "leaves";
// How much of a dot is covered goes into the picture's alpha as well, which has to stay whole.
leafMaterial.blending = THREE.CustomBlending;
leafMaterial.blendSrc = THREE.OneFactor;
leafMaterial.blendDst = THREE.ZeroFactor;
leafMaterial.blendSrcAlpha = THREE.OneFactor;
leafMaterial.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;

/** The leaves in the sun's picture. */
export const leafShadeMaterial = new THREE.MeshDepthMaterial();
leafShadeMaterial.name = "leaf shade";
leafShadeMaterial.onBeforeCompile = (shader) => {
  placed(shader);
  Object.assign(shader.uniforms, shadeUniforms);
  shader.vertexShader = `#define SUN_SEES\n${shader.vertexShader.replace("#include <begin_vertex>", () => `${PLACED}\nvec3 transformed = leafCorner;`)}`;
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vLeaf;\nuniform sampler2D uLeafCards;")
    .replace("#include <alphatest_fragment>", () => `if ( ${cutOut("uLeafCards")}.g < ${real(CUT)} ) discard;`);
};
leafShadeMaterial.customProgramCacheKey = () => "leaf-shade-1";

/** One card, drawn as often as the list says: `runs` holds two numbers for every run of cards. */
export function cardGeometry(runs: Float32Array): THREE.InstancedBufferGeometry {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(CARD.flatMap(([x, y]) => [x, y, 0]), 3));
  // Leaves by themselves, through which more light comes than through a whole crown.
  geometry.setAttribute("made", new THREE.Int16BufferAttribute(CARD.flatMap(() => [SURFACES.indexOf("leaf"), 0, 0, 0]), 4));
  geometry.setAttribute("run", new THREE.InstancedBufferAttribute(runs, 2, false, RUN).setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = 0;
  return geometry;
}

/** Numbers for the shader to look up, four to a dot. */
function lookedUp(numbers: Float32Array, wide: number): THREE.DataTexture {
  const rows = Math.max(1, Math.ceil(numbers.length / 4 / wide));
  const data = new Float32Array(rows * wide * 4);
  data.set(numbers);
  const texture = new THREE.DataTexture(data, wide, rows, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return texture;
}

export const cardsTexture = ({ cards }: Grove): THREE.DataTexture => lookedUp(cards, CARDS_WIDE);
export const treesTexture = ({ texels }: Grove): THREE.DataTexture => lookedUp(texels, TREES_WIDE);

/** A picture of leaves for the graphics card, in all the sizes it comes in. */
export function pictureTexture(levels: readonly Level[], format: THREE.PixelFormat, endless: boolean): THREE.DataTexture {
  const [{ data, width, height }] = levels;
  const texture = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, width, height, format, THREE.UnsignedByteType);
  texture.mipmaps = levels.map((level) => ({ ...level }));
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = endless ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.anisotropy = endless ? 2 : 1;
  // Rows of an odd number of bytes stand one right behind the other.
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

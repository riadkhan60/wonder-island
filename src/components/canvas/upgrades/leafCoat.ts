/**
 * The crowns of trees as "Leafy trees" paints them: leaves over leaves on
 * every ball and cone of them, near and far, in the crown's own colour. Close
 * by, cards stand out of that (see `leafCards.ts`), and it is what lies in the
 * depth between them. Both are lit alike, by the piece of shader made here.
 */
import * as THREE from "three";
import type { Patch, Shader } from "../lib/look";
import { FALL, LAST, REACH } from "./grove";
import { TONE } from "./leafPicture";
import { after, isMade, withMarks } from "./marks";

/** What the pictures of leaves are drawn with before they are painted: leaves all of one tone. */
const blank = new THREE.DataTexture(new Uint8Array([TONE, 255, 0, 255]), 1, 1);
blank.needsUpdate = true;

/** What the crowns read. */
export const coatUniforms = {
  /** The picture is put here once it is painted. */
  uLeafCoat: { value: blank as THREE.Texture },
  /** How far the cards reach that stand on the crowns (see `Reach` in `grove.ts`), and which share of them has come out: none while there are none. */
  uLeafReach: { value: new THREE.Vector3(REACH[2].full, REACH[2].last, 0) },
};

const real = (value: number) => value.toFixed(4);

/** The painted leaves go on again after so many metres of a crown. */
export const COAT_TILE = 1.1;
/** How deep a crown is under the cards that stand on it, as a share of its tone: it is seen as the depth among them. */
export const DEPTH = 0.8;

/** How light a colour is to the eye. */
const LIGHTNESS = "vec3( 0.2126, 0.7152, 0.0722 )";
/** How far a leaf in the shade goes deeper into its own hue. */
const DEEPER = 0.4;
/** How much of the light that comes from all round keeps its own colour: the green the grass throws up would turn a pink tree brown. The blue of the sky and of snow stays whole. */
const KEEPS = 0.45;
/** Leaves let some light through, so that their shade is never as dark as that of a wall. */
const THROUGH = 0.2;

/** How much less nearly white leaves differ from each other. */
const SOFTER = 0.45;

/** Makes the tones of leaves gentler on white. Goes before `main` in either half of a shader. */
export const SOFTENED = /* glsl */ `
// A tone nearer to none at all where the colour is all but white, on which every difference looks like a crease in paper.
float softened( float tone, vec3 color ) {
  float pale = smoothstep( 0.6, 0.95, min( color.r, min( color.g, color.b ) ) / max( max( color.r, color.g ), max( color.b, 0.004 ) ) );
  return mix( tone, 1.0, ${real(SOFTER)} * pale );
}`;

/** Declares what the light on leaves is worked out with. Goes before `main` in a fragment shader. */
export const LEAF_LIGHT_PARTS = /* glsl */ `${SOFTENED}
// The same colour deeper in its own hue, and as light to the eye as it was. One that is deep already changes little.
vec3 deepened( vec3 color, float deep ) {
  float most = max( max( color.r, color.g ), max( color.b, 0.004 ) );
  vec3 hue = color / most;
  float room = smoothstep( 0.0, 0.5, min( hue.r, min( hue.g, hue.b ) ) );
  vec3 own = color * mix( vec3( 1.0 ), hue, deep * room );
  return own * dot( color, ${LIGHTNESS} ) / max( dot( own, ${LIGHTNESS} ), 0.0001 );
}`;

/** The light on leaves. Goes after `#include <lights_fragment_maps>`, where the sun has been counted and the light from all round is about to be. */
export const LEAF_LIGHT = /* glsl */ `{
  float allRound = dot( irradiance, ${LIGHTNESS} ) * RECIPROCAL_PI;
  float sun = dot( reflectedLight.directDiffuse / max( material.diffuseColor, vec3( 0.004 ) ), ${LIGHTNESS} );
  float shaded = 1.0 - smoothstep( 0.05, 0.6, sun / max( sun + allRound, 0.0001 ) );
  float keeps = mix( ${real(KEEPS)}, 1.0, smoothstep( 0.0, 0.15, ( irradiance.b - irradiance.g ) / max( irradiance.b, 0.0001 ) ) );
  irradiance = mix( vec3( dot( irradiance, ${LIGHTNESS} ) ), irradiance, keeps ) * ( 1.0 + ${real(THROUGH)} * shaded );
  material.diffuseColor = deepened( material.diffuseColor, ${real(DEEPER)} * shaded );
}`;

/** The painted leaves and their light on whatever is made of leaves or needles, in one of the materials everything is drawn with. */
export function coatCrowns(shader: Shader): void {
  // The cards have leaves and their light already, and there are no crowns among the grass.
  if (shader.fragmentShader.includes("vec3 deepened(") || shader.uniforms.uMeadow) return;
  withMarks(shader);
  after(shader, "vertexShader", "#include <common>", "varying vec3 vCoatAt;\nflat varying float vCoatSide;\nvarying float vCovered;\nuniform vec3 uLeafReach;");
  after(
    shader,
    "vertexShader",
    "#include <fog_vertex>",
    /* glsl */ `vCoatAt = position;
    // The leaves lie on a crown from the one side that it looks to most, and that is the same for all of a triangle: among so many leaves nobody finds where one side ends and the next begins.
    vec3 looks = abs( normal );
    vCoatSide = looks.y >= max( looks.x, looks.z ) ? 1.0 : looks.x > looks.z ? 0.0 : 2.0;
    // How much of the crown the cards cover here. Few cards are larger ones: they cover more than their number says.
    float away = length( mvPosition.xyz );
    vCovered = sqrt( uLeafReach.z * min( 1.0, pow( uLeafReach.x / max( away, 0.1 ), ${real(FALL)} ) ) ) * ( 1.0 - smoothstep( uLeafReach.y - ${real(LAST)}, uLeafReach.y, away ) );
    #ifdef USE_INSTANCING
      // No two trees show the same leaves at the same place.
      vCoatAt = position * length( instanceMatrix[ 0 ].xyz ) + instanceMatrix[ 3 ].xyz * 0.37;
    #endif`,
  );
  after(shader, "fragmentShader", "#include <common>", `varying vec3 vCoatAt;\nflat varying float vCoatSide;\nvarying float vCovered;\nuniform sampler2D uLeafCoat;${LEAF_LIGHT_PARTS}`);
  after(
    shader,
    "fragmentShader",
    "#include <color_fragment>",
    /* glsl */ `bool needles = ${isMade("needle")};
    bool leafy = needles || ${isMade("crown")};
    if ( leafy ) {
      // Needles hang down long and narrow.
      vec3 spot = vCoatAt * ( needles ? vec3( 1.9, 0.75, 1.9 ) : vec3( 1.0 ) ) / ${real(COAT_TILE)};
      vec2 side = vCoatSide < 0.5 ? spot.zy + 0.37 : vCoatSide < 1.5 ? spot.xz : spot.xy + 0.71;
      float tone = texture2D( uLeafCoat, side ).r * ${real(255 / TONE)} * mix( 1.0, ${real(DEPTH)}, vCovered );
      tone = softened( tone, diffuseColor.rgb );
      diffuseColor.rgb = deepened( diffuseColor.rgb, ${real(DEEPER)} * clamp( 1.0 - tone, 0.0, 1.0 ) ) * tone;
    }`,
  );
  after(shader, "fragmentShader", "#include <lights_fragment_maps>", `if ( leafy ) ${LEAF_LIGHT}`);
}

export const leafCoat: Patch = {
  upgrade: "alphaFoliage",
  kinds: ["prop", "scenery"],
  uniforms: coatUniforms,
  apply: coatCrowns,
};

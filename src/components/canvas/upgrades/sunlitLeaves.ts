/**
 * Sunlit leaves. What is thin lets the sun through: a leaf, a petal or a
 * sail that has the sun behind it glows from inside, in a warmer and deeper
 * version of its own colour. The glow grows as one turns towards the sun and
 * is gone when one has it at one's back, where everything looks as it always
 * did.
 *
 * Three groups let it through in three ways. A crown is a lump of many
 * leaves: at its rim the way through is short and the light comes out bright,
 * in its middle it is long and what comes out is dark and deep. The leaves
 * that stand on a crown one by one glow with it, a little brighter. A leaf or
 * a petal of its own glows as a whole. A sheet of cloth glows on the side that
 * is turned away from the sun; what is stuffed, bound or wrapped in cloth or
 * paper is solid and does not.
 *
 * What stands in the shade of something else does not glow. The picture of
 * the shadows is asked for that a second time, because the first answer says
 * no wherever a thing is in its own shade, and that is just where it glows.
 */
import type { Patch, Shader } from "../lib/look";
import type { Surface } from "../lib/surfaces";
import { SHADOW_DEPTH } from "../world/sunShadow";
import { CLUSTERS, NEEDLES } from "./leafPicture";
import { after, cornerIsMade, isMade, withMarks } from "./marks";
import { asks, FEW, sunLook } from "./softEdges";

/** What is thin, by what it is made of. */
const LUMP: readonly Surface[] = ["crown", "needle"];
const LEAF: readonly Surface[] = ["leaf", "petal", "blade"];
const SHEET: readonly Surface[] = ["cloth"];

/**
 * How much of what comes through goes to the eye, by how far that looks
 * towards the sun: 1 straight to it, -1 straight away from it. With the sun at
 * one's side or back it is nothing at all, and then nothing more is worked out
 * (see `glows`).
 */
const TO_THE_EYE = /* glsl */ `float reachesEye( float towards ) { return saturate( towards ) * ( 0.25 + 0.96 * pow( saturate( towards ), 1.5 ) ); }`;

/** The sun as the corners of a thing have to know it, declared as three does it for the dots. */
const SUN_AT_CORNERS = /* glsl */ `#if NUM_DIR_LIGHTS > 0
struct DirectionalLight { vec3 direction; vec3 color; };
uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
#endif
varying float vSunward;
${TO_THE_EYE}`;

/** Asks it at every corner of what is thin. The sun stands high and one looks down on the land: for this it is taken to stand lower, or nobody would ever look towards it. */
const looksSunward = (thin: string) => /* glsl */ `vSunward = 0.0;
#if NUM_DIR_LIGHTS > 0
if ( ${thin} ) {
	vec3 sunny = directionalLights[ 0 ].direction, up = viewMatrix[ 1 ].xyz;
	vSunward = reachesEye( dot( normalize( mvPosition.xyz ), normalize( sunny - up * dot( sunny, up ) * 0.6 ) ) );
}
#endif`;

/**
 * The light that comes through, in pieces. `faces` says how straight a spot is
 * turned to the sun, from 1 to it to -1 away from it, and `far` how long the
 * way through is, from 0 to 1.
 */
const PIECES = /* glsl */ `
varying float vSunward;
// Of a lump of leaves all of it comes out at the rim, and little in the middle of the far side.
float throughLump( float faces ) { return ( 1.0 - smoothstep( -0.1, 0.45, faces ) ) * mix( 1.0, 0.38, sqrt( saturate( - faces * 1.1 ) ) ); }
// A leaf leans this way and that, so not much less comes out where it is turned to the sun.
float throughLeaf( float faces ) { return mix( 1.0, 0.55, smoothstep( -0.1, 0.4, faces ) ); }
// The leaves on a crown are half the one and half the other: all alike they would make a flat plate of it, and as single leaves they would lie on it like confetti.
float throughCard( float faces ) { return mix( throughLump( faces ), throughLeaf( faces ), 0.5 ); }
float throughSheet( float faces ) { return 0.7 * ( 1.0 - smoothstep( -0.15, 0.15, faces ) ); }
// Its colour is the deeper the farther its way was and a little warmer; green gets fresher, and has yellow in it where its way was short.
vec3 colorThrough( vec3 own, float far ) {
	float most = max( own.r, max( own.g, own.b ) ) + 0.0001;
	float green = saturate( ( own.g - max( own.r, own.b ) ) / most * 2.5 );
	vec3 hue = own / most;
	vec3 deep = own * hue * mix( vec3( 1.0 ), hue, far );
	return deep * mix( vec3( 1.1, 1.0, 0.95 ), vec3( 0.9, 1.15, 0.35 ), green ) + own.g * green * ( 1.0 - 0.6 * far ) * vec3( 0.3, 0.17, 0.0 );
}`;

/** How much of the sun reaches the far side of what is drawn. On Medium that is asked at one place, on High at a few round it, so that the edge of a shade is soft there too. */
const behind = (strength: 1 | 2) => /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
float sunBehind( sampler2DShadow shadowMap, vec3 at ) {
	vec2 off = abs( at.xy - 0.5 );
	float rim = max( off.x, off.y );
	if ( rim > 0.5 || at.z < 0.0 || at.z > 1.0 ) return 1.0;${
    strength === 1
      ? `
	return mix( 1.0, ${sunLook("at")}, 1.0 - smoothstep( 0.45, 0.5, rim ) );`
      : `
	vec2 dots = 6.0 / directionalLightShadows[ 0 ].shadowMapSize;
	vec3 right = vec3( dots.x, 0.0, 0.0 ), up = vec3( 0.0, dots.y, 0.0 );
	return mix( 1.0, ( ${asks(FEW, "at", "right", "up")} ) * 0.2, 1.0 - smoothstep( 0.45, 0.5, rim ) );`
  }
}
#endif`;

/** What a spot is part of, for a shader that has its marks. */
const MARKED = `bool needles = ${isMade("needle")}, lump = ${isMade(...LUMP)}, leafy = ${isMade(...LEAF)}, sheet = ${isMade(...SHEET)};`;
/** The flowers that stand on the wide field carry none, but are petals and stalks all over. */
const FLOWERS = "bool needles = false, lump = false, leafy = true, sheet = false;";
/** The leaves that stand on a crown belong to it, and the tufts of needles to a conifer: those are cut from the last part of the picture. */
const CARDS = `bool needles = vLeaf.x > ${(NEEDLES / CLUSTERS).toFixed(4)}, lump = true, leafy = false, sheet = false;`;

/**
 * `thick` is as much of its own, in metres, as may lie between the sun and a
 * spot: for a ball of leaves or a balloon the way from one side to the other,
 * which is the longer the more the spot looks away from the sun, and a little
 * more for the next ball. The tiers of a conifer stand farther apart than
 * that. What is farther off is something else, and shades it.
 */
const glows = (what: string, ball = "throughLump") => /* glsl */ `
#if NUM_DIR_LIGHTS > 0
if ( vSunward > 0.01 ) {
	${what}
	if ( lump || leafy || sheet ) {
		float faces = dot( normal, directionalLights[ 0 ].direction );
		float back = ( lump ? ${ball}( faces ) : leafy ? throughLeaf( faces ) : throughSheet( faces ) ) * vSunward;
		if ( back > 0.01 ) {
			float thick = leafy ? 1.2 : ( needles ? 4.0 : lump ? 1.5 : 0.5 ) + 8.0 * max( - faces, 0.0 );
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
			back *= sunBehind( directionalShadowMap[ 0 ], vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w - vec3( 0.0, 0.0, thick / ${SHADOW_DEPTH.toFixed(1)} ) );
#endif
			reflectedLight.directDiffuse += min( directionalLights[ 0 ].color * RECIPROCAL_PI, vec3( 1.2 ) ) * back * colorThrough( diffuseColor.rgb, lump ? saturate( - faces ) : leafy ? 0.15 : 0.35 );
		}
	}
}
#endif`;

export const sunlitLeaves: Patch = {
  upgrade: "subsurface",
  kinds: ["ground", "body", "prop", "scenery"],
  uniforms: {},
  apply(shader: Shader, strength, kind) {
    const flowers = kind === "ground";
    if (flowers && !shader.vertexShader.includes("attribute float tone;")) return;
    after(shader, "fragmentShader", "#include <shadowmap_pars_fragment>", PIECES + behind(strength));
    const cards = Boolean(shader.uniforms.uLeafCards);
    if (!flowers && !cards) withMarks(shader);
    after(shader, "vertexShader", "#include <common>", SUN_AT_CORNERS);
    after(shader, "vertexShader", "#include <fog_vertex>", looksSunward(flowers || cards ? "true" : cornerIsMade(...LUMP, ...LEAF, ...SHEET)));
    after(shader, "fragmentShader", "#include <lights_fragment_end>", cards ? glows(CARDS, "throughCard") : glows(flowers ? FLOWERS : MARKED));
  },
};

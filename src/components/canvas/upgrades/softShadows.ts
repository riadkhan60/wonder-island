/**
 * Soft shadows. The shade of a thing is sharp at its foot and softer the
 * higher up the thing is, as in the sun, whose disk is not a point: the edge
 * of a trunk's shade is fine, that of its crown is wide. And it begins where
 * the thing stands, so that nobody floats.
 *
 * On a phone every edge is equally soft and is asked for as often as it was
 * before. What is new there is that the places asked lie still (see
 * `softEdges.ts`), and where the shade begins.
 */
import * as THREE from "three";
import type { Kind, Patch, Shader } from "../lib/look";
import { SHADOW_DEPTH, shadowDot } from "../world/sunShadow";
import { after } from "./marks";
import { lightInShade, taken } from "./shadeLight";
import { topsUniforms } from "./shadeTops";
import { asks, CLOSE, FEW, WIDE } from "./softEdges";
import { withSunHere } from "./sunHere";

/** What the shades look like. */
export const SHADE = {
  /** The finest edge, in dots of the sun's picture. */
  finest: 2.2,
  /** For every metre that a thing is over the ground, in the direction of the sun, the edge of its shade is so many metres wider on either side. */
  widens: 0.035,
  /** The widest edge there is, in dots. */
  widest: 11,
  /** For an edge no wider than this, in dots, half of the places do. */
  half: 5,
  /** What is less than so many metres over a spot is low: its shade there has the finest edge. */
  low: 2.5,
  /** From here to the very rim of the patch that has shadows they fade, in shares of its width from the middle. */
  fades: 0.45,
  /** So many dots away from its own surface a spot asks for shade... */
  away: 2.7,
  /** ...but not where nothing is that could shade itself: there it is these few metres along its normal and towards the sun. */
  still: { away: 0.02, towards: 0.005 },
} as const;

/** The dots of the sun's picture on Medium and High. */
const PICTURE = { 1: 1024, 2: 2048 } as const;

const real = (value: number) => (Number.isInteger(value) ? value.toFixed(1) : String(Number(value.toFixed(6))));

/** The land and what is painted on it are lit and shaded, but throw no shadow themselves. */
const lies = (kind: Kind) => kind === "ground" || kind === "paint";

const depth = (metres: number) => real(metres / SHADOW_DEPTH);

const begins = (kind: Kind) => /* glsl */ `
float sunShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, vec4 shadowCoord ) {
	vec3 at = shadowCoord.xyz / shadowCoord.w;
	at.z += ${lies(kind) ? `-${depth(SHADE.still.towards)}` : "shadowBias"};
	// Far off a pixel takes in many dots, and the places asked lie as far apart as it is wide.
	vec2 aside = dFdx( at.xy ) * 0.35, down = dFdy( at.xy ) * 0.35;
	vec2 off = abs( at.xy - 0.5 );
	float rim = max( off.x, off.y );
	if ( rim > 0.5 || at.z > 1.0 ) return 1.0;
	float strong = shadowIntensity * ( 1.0 - smoothstep( ${real(SHADE.fades)}, 0.5, rim ) );
	vec2 one = 1.0 / shadowMapSize;`;

const FINEST = real(SHADE.finest);

const onMedium = (kind: Kind) => /* glsl */ `${begins(kind)}
	float lit = ( ${asks(FEW, "at.z", FINEST)} ) * ${real(1 / FEW.length)};
	return mix( 1.0, lit, strong );
}`;

const HIGHER = `at.z - ${depth(SHADE.low / 2)}`;

/**
 * Two rounds of questions, each of them only as long as there is something to
 * find out. The low things ask for a fine edge. How wide the edge of the high
 * ones is hangs on how high they are, which a small picture knows (see
 * `shadeTops.ts`). The high ones begin half way up the low ones, so that
 * nothing slips through between the two.
 */
const onHigh = (kind: Kind) => /* glsl */ `
uniform sampler2D uTops;
uniform vec4 uTopsAt;${begins(kind)}
	float lit = ( ${asks(CLOSE.slice(0, 4), "at.z", FINEST)} ) * 0.25;
	vec2 top = texture2D( uTops, at.xy * uTopsAt.z + uTopsAt.xy ).rg;
	// How far over this spot, towards the sun, the highest thing near by is.
	float above = at.z - uTopsAt.w - 1.0 + top.r / max( top.g, 0.001 );
	if ( top.g > 0.0 && above > ${depth(SHADE.low)} ) {
		float radius = min( max( above * ${real((SHADE.widens * SHADOW_DEPTH) / shadowDot(PICTURE[2]))}, ${FINEST} ), ${real(SHADE.widest)} );
		float far = ${asks(WIDE.slice(0, 8), HIGHER, "radius")};
		if ( far == 0.0 ) return 1.0 - strong;
		if ( far < 8.0 ) {
			far = ( far + ${asks(WIDE.slice(8, 16), HIGHER, "radius")} ) * 0.0625;
			if ( radius > ${real(SHADE.half)} && far > 0.0 && far < 1.0 ) far = far * 0.5 + ( ${asks(WIDE.slice(16), HIGHER, "radius")} ) * 0.03125;
			// What the low things alone take away is taken away from the soft light of the high ones as well.
			if ( lit < 1.0 ) far = min( far, 1.0 + ( ${asks(CLOSE.slice(4, 8), "at.z", FINEST)} - ( ${asks(CLOSE.slice(4, 8), `at.z - ${depth(SHADE.low)}`, FINEST)} ) ) * 0.25 );
			return mix( 1.0, far, strong );
		}
	}
	if ( lit > 0.0 && lit < 1.0 ) lit = ( lit * 4.0 + ${asks(CLOSE.slice(4), "at.z", FINEST)} ) / 12.0;
	return mix( 1.0, lit, strong );
}`;

const OWN = "sunShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, vDirectionalShadowCoord[ i ] )";

/** Moves the spot that asks for shade away from its surface, by so many metres. */
function moveAway(shader: Shader, metres: number): void {
  const words = THREE.ShaderChunk.shadowmap_vertex;
  const by = "directionalLightShadows[ i ].shadowNormalBias";
  if (words.split(by).length !== 2 || !shader.vertexShader.includes("#include <shadowmap_vertex>")) throw new Error("Three no longer moves a spot along its normal in the words that are looked for here.");
  shader.vertexShader = shader.vertexShader.replace("#include <shadowmap_vertex>", () => words.replace(by, real(metres)));
}

export const softShadows: Patch = {
  upgrade: "softShadows",
  kinds: ["ground", "paint", "body", "prop", "scenery"],
  uniforms: topsUniforms,
  apply(shader, strength, kind) {
    const body = kind === "body";
    withSunHere(shader, body ? `directLight.visible ? ${OWN} : 1.0` : `( directLight.visible && receiveShadow ) ? ${OWN} : 1.0`, body ? taken : undefined);
    if (body) lightInShade(shader);
    after(shader, "fragmentShader", "#include <shadowmap_pars_fragment>", `#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0${strength === 2 ? onHigh(kind) : onMedium(kind)}\n#endif`);
    moveAway(shader, lies(kind) ? SHADE.still.away : SHADE.away * shadowDot(PICTURE[strength]));
  },
};

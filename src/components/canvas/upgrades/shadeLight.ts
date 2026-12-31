/**
 * A little light for Milo, the animals and whatever is played with where the
 * sun does not reach them. Until now no shade fell on them at all, and they
 * looked pasted on under a tree. Now some of it does; to be as easy to see as
 * ever they are filled with a little light there, and have a thin rim of the
 * sky's around them. Both the shade and what fills it are warm, as fur and
 * skin look in the shade: a grey face would be a sad one.
 */
import type { Shader } from "../lib/look";
import { after } from "./marks";

/** So much of the shade that falls on the ground falls on them, of the red, the green and the blue in the light. */
const SHARE = [0.3, 0.38, 0.48] as const;
/** How bright the light is that fills them, in shares of the sun's... */
const FILL = [0.16, 0.14, 0.1] as const;
/** ...and that of the rim, in shares of the sky's. */
const RIM = 1.2;
/** So much of the rim shows on the blackest fur, as the fine hairs at the edge of it do. */
const HAIRS = 0.05;

const color = (parts: readonly number[]) => `vec3( ${parts.join(", ")} )`;
const mean = SHARE.reduce((sum, part) => sum + part / SHARE.length, 0).toFixed(3);

/** How much of the sun they get, when a shader knows how much of it reaches the spot (`sunHere`). Things that had the shade of others on them before, such as the floor of a stage, get what is there. */
export const taken = `receiveShadow ? vec3( sunHere ) : vec3( 1.0 ) - ( 1.0 - sunHere ) * ${color(SHARE)}`;

/** Adds it to a shader, once all the lights are told. */
export function lightInShade(shader: Shader): void {
  after(
    shader,
    "fragmentShader",
    "#include <lights_fragment_end>",
    /* glsl */ `#if NUM_DIR_LIGHTS > 0 && NUM_HEMI_LIGHTS > 0
	if ( ! receiveShadow ) {
		float facing = saturate( dot( normal, directionalLights[ 0 ].direction ) );
		float away = pow( 1.0 - ( 1.0 - ( 1.0 - sunHere ) * ${mean} ) * facing, 1.5 );
		float edge = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 ) * ( 0.5 + 0.5 * dot( normal, hemisphereLights[ 0 ].direction ) ) * ${RIM};
		reflectedLight.indirectDiffuse += ( directionalLights[ 0 ].color * ${color(FILL)} * diffuseColor.rgb + hemisphereLights[ 0 ].skyColor * edge * ( diffuseColor.rgb + ${HAIRS} ) ) * away * RECIPROCAL_PI;
	}
#endif`,
  );
}

/**
 * How light spills over. What shines is drawn in the colour it always had, and
 * says beside it how much it shines: in the alpha of the picture, which
 * nothing else has a use for once a thing is drawn. A wall leaves a 1 there,
 * and a lamp the less, the more it shines. So a lamp is told from a yellow
 * wall without a second picture; and whatever is see-through and lies in front
 * of a lamp, a pane or a puff of steam, covers its light by as much as it
 * covers the lamp.
 *
 * From this picture the light is taken, spread in a small one, and laid over
 * the picture as it goes to the screen (see `spilledLight.ts`).
 */
import type { Kind, Patch, Shader } from "../lib/look";
import { GRAIN } from "./hazeShader";
import { after, isMade, withMarks } from "./marks";

/**
 * How much of its colour each thing shines with: a lamp and a lit window with
 * most of it, a crystal with a little, from inside; a star and a gem with
 * half, so that they keep the colour by which a child knows them; and what
 * glows at the fair with most of it again. Nothing else shines, however
 * bright it is.
 */
export const SHINES = { lamp: 0.85, crystal: 0.3, prize: 0.5, light: 0.75 } as const;

/** Whether what shines says so: 1 while the picture itself is drawn, and 0 for all else that is drawn with the same shaders, such as a mirrored island or a photograph. */
export const glowUniforms = { uShines: { value: 0 } };

/** What a shader is to say of a thing of this kind, or nothing if it never shines. */
function shineOf(kind: Kind, shader: Shader): string | null {
  if (kind === "light") {
    if (!shader.vertexShader.includes("attribute float leaf;")) return `${SHINES.light}`;
    // The leaves that come down from a tree are drawn as one with the sparkles.
    after(shader, "vertexShader", "#include <common>", "varying float vLeaf;");
    after(shader, "vertexShader", "#include <begin_vertex>", "vLeaf = leaf;");
    after(shader, "fragmentShader", "#include <common>", "varying float vLeaf;");
    return `${SHINES.light} * ( 1.0 - vLeaf )`;
  }
  if (kind === "prize") {
    // A star and a gem give a light of their own. A sign has none: it is only never in the shade.
    if (!shader.fragmentShader.includes("uniform vec3 emissive;")) return null;
    return `min( 2.6 * max( emissive.r, max( emissive.g, emissive.b ) ), ${SHINES.prize} )`;
  }
  withMarks(shader);
  return `${isMade("lamp")} ? ${SHINES.lamp} : ${isMade("crystal")} ? ${SHINES.crystal} : 0.0`;
}

/** Writes down beside the colour how much a thing shines. What is see-through has another use for its alpha, and what the haze hides does not shine through it. */
const says = (shine: string) => /* glsl */ `#ifdef OPAQUE
	float shine = ${shine};
	#ifdef USE_FOG
		shine *= 1.0 - fogFactor;
	#endif
	gl_FragColor.a *= 1.0 - uShines * shine;
#endif`;

export const glowPatch: Patch = {
  upgrade: "emissiveBloom",
  kinds: ["prop", "scenery", "prize", "light"],
  uniforms: glowUniforms,
  apply(shader, strength, kind) {
    // The light version hangs a halo before what shines, and leaves the thing itself alone.
    if (strength < 2) return;
    const shine = shineOf(kind, shader);
    if (shine === null) return;
    after(shader, "fragmentShader", "#include <common>", "uniform float uShines;");
    after(shader, "fragmentShader", "#include <fog_fragment>", says(shine));
  },
};

/** All that is drawn over a whole picture is one large triangle, and `at` is the place in the picture. */
export const SHEET = /* glsl */ `
varying vec2 at;
void main() {
	at = 0.5 + 0.5 * position.xy;
	gl_Position = vec4( position.xy, 0.0, 1.0 );
}`;

/**
 * How deep the colour of any light is at the most, from 0 for white to 1 for
 * the deepest there is. That of a lamp's light is deeper than the lamp, which
 * is nearly white, and so it is warm. That of a star's is paler than the star,
 * whose outline stays as plain before its own light as it was without.
 */
export const DEEP = 0.62;

/** Takes the light out of the picture, sixteen looks for every dot of the small one, so that no lamp is missed however far off it is. */
export const BRIGHT = /* glsl */ `
uniform sampler2D tPicture;
uniform vec2 uQuarter;
varying vec2 at;
void main() {
	vec3 light = vec3( 0.0 );
	for ( int i = 0; i < 4; i ++ ) {
		for ( int j = 0; j < 4; j ++ ) {
			vec4 one = texture2D( tPicture, at + ( vec2( float( i ), float( j ) ) - 1.5 ) * uQuarter );
			// The colour of a lamp counts twice: its light is warmer than itself.
			float twice = step( one.a, 0.4 );
			vec3 shining = ( 1.0 - one.a ) * one.rgb * ( twice * one.rgb + 1.0 - twice );
			light += shining;
		}
	}
	light /= 16.0;
	float most = max( light.r, max( light.g, light.b ) );
	float deep = 1.0 - min( light.r, min( light.g, light.b ) ) / max( most, 0.00001 );
	float wanted = ${DEEP} * ( 1.0 - exp( - 6.0 * deep ) );
	gl_FragColor = vec4( most - ( most - light ) * wanted / max( deep, 0.001 ), 1.0 );
}`;

/**
 * How the light is spread: the small picture is there in ever smaller copies,
 * and so much is taken of each. The first are the bright rim round a lamp, and
 * the last its light in the air.
 */
export const REACH = [0.05, 0.12, 0.22, 0.3, 0.31] as const;

/**
 * How many times as strong a little light gets where it has been spread, and
 * how strong any can get at the most: a lamp far off is seen to shine, and a
 * lit window close by does not dazzle. `mist` is how little is left out of the
 * faintest where much shines all about: the light of two hundred lanterns
 * would lie over a whole fair like a mist, and none would be seen to shine.
 */
export const STRENGTH = { small: 10, most: 0.75, mist: 2 } as const;

/** Lays the copies over each other, each made smooth, `uBrighter` times as bright as by day, and keeps the root of it: so there are more steps for faint light. */
export const SPREAD = /* glsl */ `
uniform sampler2D tBright;
uniform float uBrighter;
varying vec2 at;
// One of the copies between its dots, as a soft hill of light and not as a row of squares.
vec3 soft( int copy ) {
	vec2 size = vec2( textureSize( tBright, copy ) );
	vec2 place = at * size - 0.5;
	vec2 f = fract( place );
	vec2 dot0 = place - f;
	vec2 g = 1.0 - f;
	vec2 w0 = g * g * g / 6.0;
	vec2 w1 = ( 4.0 - 6.0 * f * f + 3.0 * f * f * f ) / 6.0;
	vec2 w3 = f * f * f / 6.0;
	vec2 before = w0 + w1;
	vec2 behind = 1.0 - before;
	vec2 a = ( dot0 - 0.5 + w1 / before ) / size;
	vec2 b = ( dot0 + 1.5 + w3 / behind ) / size;
	float level = float( copy );
	return before.y * ( before.x * textureLod( tBright, a, level ).rgb + behind.x * textureLod( tBright, vec2( b.x, a.y ), level ).rgb )
		+ behind.y * ( before.x * textureLod( tBright, vec2( a.x, b.y ), level ).rgb + behind.x * textureLod( tBright, b, level ).rgb );
}
void main() {
	vec3 light = ${REACH.map((share, copy) => `${share} * soft( ${copy} )`).join(" + ")};
	float most = max( light.r, max( light.g, light.b ) );
	// The smallest copy has but a few dots for the whole picture, and says how much light is about.
	vec3 about = soft( 6 );
	float mist = ${STRENGTH.mist.toFixed(1)} * max( about.r, max( about.g, about.b ) );
	float clear = most * most / max( most + mist, 0.0001 );
	float strong = ${STRENGTH.most.toFixed(2)} * ( 1.0 - exp( - ${(STRENGTH.small / STRENGTH.most).toFixed(2)} * uBrighter * clear ) );
	gl_FragColor = vec4( sqrt( light * strong / max( most, 0.0001 ) ), 1.0 );
}`;

/**
 * The picture with the light over it, as it goes to the screen. It is half
 * added, which hardly shows where it is bright already, and half laid over: so
 * the snow by a lit window takes on its warm colour, and nothing turns white.
 * What shines itself gets next to none of it, and keeps the colour it has.
 */
export const LAST = /* glsl */ `
uniform sampler2D tPicture;
uniform sampler2D tSpread;
varying vec2 at;
void main() {
	vec4 seen = texelFetch( tPicture, ivec2( gl_FragCoord.xy ), 0 );
	vec3 glow = texture2D( tSpread, at ).rgb;
	glow *= glow;
	float strong = max( glow.r, max( glow.g, glow.b ) );
	float takes = seen.a * seen.a * seen.a;
	vec3 more = takes * ( glow - 0.5 * ( glow + strong ) * seen.rgb );
	// A grain as fine as the dots, so that faint light has no rings.
	more += ( ${GRAIN} - 0.5 ) / 255.0 * min( strong * takes * 100.0, 1.0 );
	gl_FragColor = vec4( seen.rgb + more, 1.0 );
}`;

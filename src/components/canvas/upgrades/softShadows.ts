/**
 * Soft shadows. The shade of a thing is sharp at its foot and softer the
 * higher up the thing is, as in the sun, whose disk is not a point: the edge
 * of a trunk's shade is fine, that of its crown is wide. And it begins where
 * the thing stands, so that nobody floats.
 *
 * On a phone every edge is equally soft and is asked for at four places, one
 * fewer than three asks at. What is new there is that an edge runs straight
 * and lies still (see `softEdges.ts`), and where the shade begins.
 */
import * as THREE from "three";
import type { Kind, Patch, Shader } from "../lib/look";
import { SHADOW_DEPTH, shadowDot } from "../world/sunShadow";
import { after } from "./marks";
import { lightInShade, taken } from "./shadeLight";
import { topsUniforms } from "./shadeTops";
import { asks, asksSquare, CLOSE, SQUARE, SQUARE_REACHES, WIDE } from "./softEdges";
import { withSunHere } from "./sunHere";

/** What the shades look like. */
export const SHADE = {
  /** The finest edge on High, in dots of the sun's picture. */
  finest: 2.2,
  /** For every metre that a thing is over the ground, in the direction of the sun, the edge of its shade is so many metres wider on either side. */
  widens: 0.035,
  /** The widest edge there is, in dots. */
  widest: 11,
  /** For an edge no wider than this, in dots, half of the places do. */
  half: 5,
  /** What is less than so many metres over a spot is low: its shade there has the finest edge. */
  low: 2.5,
  /** Things go into the ground. In the edge of a shade what stands in the sun's way counts from so many metres under the land on... */
  sunk: 0.7,
  /** ...and on everything else, which has a far side of its own close by, from so many metres over it on where the edge is a wide one. */
  over: 0.25,
  /** From here to the very rim of the patch that has shadows they fade, in shares of its width from the middle. */
  fades: 0.45,
  /** So many dots away from its own surface a spot asks for shade... */
  away: 2.7,
  /** ...but not where nothing is that could shade itself: there it asks from so many metres under the surface, and from as much deeper as that falls from one dot to the next. Whatever rests on the land is found then from every dot it covers. */
  rests: 0.01,
} as const;

/** The dots of the sun's picture on Medium and High. */
const PICTURE = { 1: 1024, 2: 2048 } as const;

const real = (value: number) => (Number.isInteger(value) ? value.toFixed(1) : String(Number(value.toFixed(6))));

/** The land and what is painted on it are lit and shaded, but throw no shadow themselves. */
const lies = (kind: Kind) => kind === "ground" || kind === "paint";

const depth = (metres: number) => real(metres / SHADOW_DEPTH);

/**
 * `at` is the spot that asks, as a place on the picture and a depth in it, and
 * `aside` and `down` lead from there towards the next pixels: far off a pixel
 * takes in many dots, and the places asked lie as far apart as it is wide.
 * `slope` says how much deeper the land lies from one end of the picture to the
 * other, so that each place is asked where the land is there. Asked as deep as
 * the spot itself, the places on one side of it would lie under the land and
 * those on the other over it, and low things would be found by some of them
 * and not by others, row by row of the dots.
 */
const begins = (kind: Kind) => /* glsl */ `
float sunShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, vec4 shadowCoord ) {
	vec3 at = shadowCoord.xyz / shadowCoord.w;
	vec3 aside = dFdx( at ) * 0.35, down = dFdy( at ) * 0.35;
	vec2 one = 1.0 / shadowMapSize;${
    lies(kind)
      ? `
	vec3 face = cross( aside, down );
	vec2 slope = clamp( - face.xy * sign( face.z ) / ( abs( face.z ) + 1e-20 ), -1.5, 1.5 );
	at.z += dot( abs( slope ), one ) + ${depth(SHADE.rests)};`
      : `
	vec2 slope = vec2( 0.0 );
	aside.z = down.z = 0.0;
	at.z += shadowBias;`
  }
	vec2 off = abs( at.xy - 0.5 );
	float rim = max( off.x, off.y );
	if ( rim > 0.5 || at.z > 1.0 ) return 1.0;
	float strong = shadowIntensity * ( 1.0 - smoothstep( ${real(SHADE.fades)}, 0.5, rim ) );`;

/** The ways from the spot to its places where these reach so many dots: one to the right on the picture, and one up. */
const ways = (radius: string, right: string, up: string) =>
  `vec3 ${right} = vec3( one.x, 0.0, slope.x * one.x ) * ${radius} + aside, ${up} = vec3( 0.0, one.y, slope.y * one.y ) * ${radius} + down;`;

/** The spot, so much nearer to the sun or farther from it. */
const moved = (name: string, by: string) => `vec3 ${name} = at + vec3( 0.0, 0.0, ${by} );`;

const FINEST = real(SHADE.finest);

/**
 * How far behind the spot that asks the thing itself lies at least, in dots of
 * the picture, where the places it is asked at are so far from it: a flat
 * sheet, however it leans, of which the spot is `away` and the places reach
 * half a dot farther than they lie, as neighbouring dots are mixed.
 */
const behind = (reaches: number) => Math.sqrt(SHADE.away ** 2 - (reaches + 0.5) ** 2);

/**
 * From how much deeper on something keeps the sun off a spot that is in the
 * edge of a shade. Right behind a wall some of the places asked lie under the
 * wall itself. The picture knows only the far side of things, and that is deep
 * in the ground there: asked from the height of the land they would say that
 * it is sunny, and a seam of light would run along the foot of the wall. On
 * everything else that has a surface of its own in the picture, it is as deep
 * as that allows.
 */
const under = (kind: Kind, reaches: number, dots: number) => (lies(kind) ? depth(SHADE.sunk) : `${depth(behind(reaches) * shadowDot(dots))} - shadowBias`);

/**
 * How far the second answer gives way to the full sun again, by how sunny the
 * first one was. The second takes away more, and sets in with the first place
 * that is in the shade: without this the light would fall by half from one
 * pixel to the next, and the edge would end in teeth as wide as the dots of
 * the picture. On a floor or a deck it has to be sunnier for that than on the
 * land: a spot there asks from a little over its surface, and sees some light
 * under what hangs a hand's breadth over it, such as a cabin.
 */
const open = (kind: Kind) => `smoothstep( ${lies(kind) ? "0.6" : "0.7"}, 1.0, lit )`;

/** In the full sun the weights of the four looks make up all of it but for what the graphics chip loses in the sum, and no spot there is to ask once more for that. */
const onMedium = (kind: Kind) => /* glsl */ `${begins(kind)}
	${SQUARE}
	${ways("1.0", "right", "up")}
	float lit = ${asksSquare("at", "right", "up")};
	if ( lit > 0.0 && lit < 0.999 ) {
		${moved("deep", under(kind, SQUARE_REACHES, PICTURE[1]))}
		lit = mix( ${asksSquare("deep", "right", "up")}, 1.0, ${open(kind)} );
	}
	return mix( 1.0, lit, strong );
}`;

/** So many dots the places of the finest edge on High lie from the spot at most. */
const CLOSE_REACHES = SHADE.finest * Math.max(...CLOSE.map(([x, y]) => Math.hypot(x, y)));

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
	${ways(FINEST, "right", "up")}
	${moved("deep", under(kind, CLOSE_REACHES, PICTURE[2]))}
	float lit = ( ${asks(CLOSE.slice(0, 4), "at", "right", "up")} ) * 0.25, open = ${open(kind)}, deeper = 0.0;
	if ( lit > 0.0 && lit < 1.0 ) {
		deeper = ${asks(CLOSE.slice(0, 4), "deep", "right", "up")};
		lit = mix( deeper * 0.25, 1.0, open );
	}
	vec2 top = textureLod( uTops, at.xy * uTopsAt.z + uTopsAt.xy, 0.0 ).rg;
	// How far over this spot, towards the sun, the highest thing near by is.
	float above = at.z - uTopsAt.w - 1.0 + top.r / max( top.g, 0.001 );
	if ( top.g > 0.0 && above > ${depth(SHADE.low)} ) {
		float radius = min( max( above * ${real((SHADE.widens * SHADOW_DEPTH) / shadowDot(PICTURE[2]))}, ${FINEST} ), ${real(SHADE.widest)} );
		${ways("radius", "farRight", "farUp")}
		${moved("over", `-${depth(SHADE.low / 2)}`)}
		float far = ${asks(WIDE.slice(0, 8), "over", "farRight", "farUp")};
		if ( far == 0.0 ) return 1.0 - strong;
		if ( far < 8.0 ) {
			far = ( far + ${asks(WIDE.slice(8, 16), "over", "farRight", "farUp")} ) * 0.0625;
			if ( radius > ${real(SHADE.half)} && far > 0.0 && far < 1.0 ) far = far * 0.5 + ( ${asks(WIDE.slice(16), "over", "farRight", "farUp")} ) * 0.03125;
			if ( lit < 1.0 ) {
				// A spot in the shade may see something low past the edge of something high: the lower half of a wall past its battlements. No light comes through there.
				${moved("low", lies(kind) ? depth(SHADE.sunk) : `-${depth(SHADE.over)}`)}
				far = mix( ( ${asks(WIDE.slice(0, 16), "low", "farRight", "farUp")} ) * 0.0625, far, lit );
				// And what the low things alone take away is taken away from the soft light of the high ones as well.
				${moved("heads", `-${depth(SHADE.low)}`)}
				far = min( far, 1.0 + ( ${asks(CLOSE.slice(4, 8), "deep", "right", "up")} - ( ${asks(CLOSE.slice(4, 8), "heads", "right", "up")} ) ) * 0.25 * ( 1.0 - open ) );
			}
			return mix( 1.0, far, strong );
		}
	}
	if ( lit > 0.0 && lit < 1.0 ) lit = mix( ( deeper + ${asks(CLOSE.slice(4), "deep", "right", "up")} ) / 12.0, 1.0, open );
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
    moveAway(shader, lies(kind) ? 0 : SHADE.away * shadowDot(PICTURE[strength]));
  },
};

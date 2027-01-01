/**
 * How the haze over the ground gets into the picture. three has two kinds of
 * fog and makes a program of its own for each, and the game only ever used the
 * one that is just called `Fog`. The haze takes the place of the other: while
 * a `FogExp2` hangs in the scene, whatever has fog at all is drawn with what
 * stands here, water and glass as well, and under a `Fog` nothing is changed.
 *
 * To go along the way of the eye in many small steps and ask at each how much
 * haze there is would be far too slow for a phone. But of a haze that gets
 * thinner by the same share with every metre up, the sum of all the steps can
 * be said in one line: see `mean`.
 */
import * as THREE from "three";
import { SUN } from "@/game/world/light";
import { sharedUniforms } from "../lib/sharedUniforms";
import type { Patch } from "../lib/look";
import type { AirNumbers } from "./airs";

/** Four plain numbers. three makes a copy for every material of whatever is its own, but hands a plain thing on as it is: so a change is told once, for all of them. */
interface Four {
  x: number;
  y: number;
  z: number;
  w: number;
}

const four = (x: number, y: number, z: number, w: number): Four => ({ x, y, z, w });

export const airUniforms = {
  /** Where the haze begins before the eye, how much of it there may be up to where one looks, how fast it thins out upwards, and from which height on. */
  uAir: { value: four(0, 0, 1, 0) },
  /** Where the old haze begins, which hides the end of the sea, and where it hides everything; the game's own clock; and how uneven the new one lies, 0 in the light version. */
  uAirFar: {
    value: {
      x: 1,
      y: 2,
      get z() {
        return sharedUniforms.uTime.value;
      },
      w: 0,
    } as Four,
  },
  /** The colour of the haze, as shares of that of the horizon; and how far behind its beginning that is which one looks for... */
  uAirCool: { value: four(1, 1, 1, 1) },
  /** ...and towards the sun, and how much of that there is: 0 in the light version. */
  uAirWarm: { value: four(1, 1, 1, 0) },
};

// Whatever three makes for itself takes its uniforms from the one list, and the game's own shaders from the other.
Object.assign(THREE.UniformsLib.fog, airUniforms);
for (const { uniforms } of Object.values(THREE.ShaderLib)) if ("fogColor" in uniforms) Object.assign(uniforms, airUniforms);

const along = Math.hypot(SUN.x, SUN.z);

/** The way to the sun along the ground: the haze is warm all the way down to the grass there, however high the sun is. */
const SUNWARD = `vec2( ${(SUN.x / along).toFixed(4)}, ${(SUN.z / along).toFixed(4)} )`;

/** How fast the wisps drift, in metres a second. */
const WIND = "vec2( 0.45, 0.28 )";

/** How clear the air is over a place, from 0 to 1: wide soft waves, bent by each other, so that no row of them is ever seen. */
export const WISPS = "0.5 + 0.25 * ( sin( at.x * 0.2 + 1.6 * sin( at.y * 0.09 ) ) + sin( at.y * 0.26 + 1.4 * sin( at.x * 0.08 ) ) )";

/** Another number from 0 to 1 for every dot of the screen, always the same. */
export const GRAIN = "fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) )";

const HAZE = /* glsl */ `float groundHaze = 0.0;
		{
			float far = length( vFromEye );
			// Nearer than where it begins there is none, and that is a good part of every picture.
			if ( far > uAir.x ) {
				// How high up the eye and the thing are: over where the haze starts to thin out, and in the measure in which it does.
				float over = ( cameraPosition.y - uAir.w ) * uAir.z;
				float high = over + vFromEye.y * uAir.z;
				// The light version goes all the way from the eye, and how thick the haze is there is the same for the whole picture.
				float low = over;
				float thick = exp( - over );
				// Towards the sun its light hangs in the air as well, over the mist and up to the tops of the trees.
				float lit = 0.0;
				float left = 1.0;
				if ( uAirWarm.w > 0.0 ) {
					// The full one starts where the haze begins on the way of the eye.
					low = over + vFromEye.y * uAir.z * uAir.x / far;
					thick = exp( - low );
					float sunward = max( dot( vFromEye.xz, ${SUNWARD} ) / far, 0.0 );
					lit = sunward * sunward * uAirWarm.w;
					vec2 at = cameraPosition.xz + vFromEye.xz + uAirFar.z * ${WIND};
					float clear = ${WISPS};
					// There is more haze than there are clearings; and far off, where one sees through many of both, it is even.
					left = 1.0 - uAirFar.w * smoothstep( 0.4, 0.8, clear ) * ( 1.0 - smoothstep( 50.0, 130.0, far ) );
				}
				// How thick it is between the two, taken all together.
				float apart = high - low;
				float mean = abs( apart ) < 0.001 ? thick : ( thick - exp( - high ) ) / apart;
				// It is there soon after it begins, and grows on behind what one looks for, as growth() in airs.ts says.
				float way = ( far - uAir.x ) / uAirCool.w;
				float grown = 1.0 - exp( - 3.0 * way ) + max( way - 1.0, 0.0 );
				float veil = left * ( 1.0 - exp( - uAir.y * grown * min( mean + 0.6 * lit, 1.0 ) ) );
				#ifdef IN_SIGHT
					veil *= IN_SIGHT;
				#endif
				gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * mix( uAirCool.xyz, uAirWarm.xyz, lit ), veil );
				groundHaze = veil;
			}
		}
		float fogFactor = smoothstep( uAirFar.x, uAirFar.y, vFogDepth );`;

/** Colours that change over half the screen by less than one step of 255 would show as bands: a grain as fine as the dots takes them away. The light version has none: there is little haze in it, and nearly all of it lies over the strokes of the grass. */
const FINE = /* glsl */ `if ( uAirWarm.w > 0.0 ) gl_FragColor.rgb += ( ${GRAIN} - 0.5 ) / 255.0 * min( ( groundHaze + fogFactor ) * 50.0, 1.0 );`;

type Piece = "fog_pars_vertex" | "fog_vertex" | "fog_pars_fragment" | "fog_fragment";

const PIECES: readonly Piece[] = ["fog_pars_vertex", "fog_vertex", "fog_pars_fragment", "fog_fragment"];

/** The pieces as three has them. */
const plain = Object.fromEntries(PIECES.map((piece) => [piece, THREE.ShaderChunk[piece]])) as Record<Piece, string>;

/** Puts something after a line of three's, or in its place. A line that is not there any more is a new version of three to look at. */
function changed(piece: Piece, line: string, into: string): string {
  if (plain[piece].split(line).length !== 2) throw new Error(`three's ${piece} is not what it was: "${line}" is gone.`);
  return plain[piece].replace(line, () => into);
}

const only = (text: string) => `#ifdef FOG_EXP2\n\n\t\t${text}\n\n\t#endif`;

const hazy: Record<Piece, string> = {
  fog_pars_vertex: changed("fog_pars_vertex", "varying float vFogDepth;", `varying float vFogDepth;\n\n\t${only("varying vec3 vFromEye;")}`),
  // The way from the eye to the thing, turned as the world is.
  fog_vertex: changed("fog_vertex", "vFogDepth = - mvPosition.z;", `vFogDepth = - mvPosition.z;\n\n\t${only("vFromEye = transpose( mat3( viewMatrix ) ) * mvPosition.xyz;")}`),
  fog_pars_fragment: changed("fog_pars_fragment", "uniform float fogDensity;", "uniform vec4 uAir;\n\t\tuniform vec4 uAirFar;\n\t\tuniform vec4 uAirCool;\n\t\tuniform vec4 uAirWarm;\n\t\tvarying vec3 vFromEye;"),
  fog_fragment: changed("fog_fragment", "float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );", HAZE).replace(
    "gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );",
    (line) => `${line}\n\n\t${only(FINE)}`,
  ),
};

/**
 * Milo, his friends and all that a child looks for lose less than half as much
 * to the haze as what is round them. The nearer something is to what one
 * wants, the plainer it stands out: before the haze, and not in it.
 */
export const hazePatch: Patch = {
  upgrade: "volumetricFog",
  kinds: ["body", "prize"],
  uniforms: {},
  apply(shader) {
    shader.fragmentShader = `#define IN_SIGHT 0.4\n${shader.fragmentShader}`;
  },
};

/** Puts the haze into three's shaders, or takes it out again. Shaders that are made already stay what they are. */
export function layHaze(on: boolean): void {
  Object.assign(THREE.ShaderChunk, on ? hazy : plain);
}

function put(into: Four, [x, y, z]: readonly [number, number, number], w: number): void {
  into.x = x;
  into.y = y;
  into.z = z;
  into.w = w;
}

/** Tells every shader what the air is like here. */
export function tellAir(air: AirNumbers, strength: 1 | 2): void {
  const { uAir, uAirFar, uAirCool, uAirWarm } = airUniforms;
  uAir.value.z = air.thins;
  uAir.value.w = air.up;
  [uAirFar.value.x, uAirFar.value.y] = air.range;
  uAirFar.value.w = strength === 2 ? air.wisps : 0;
  put(uAirCool.value, air.cool, air.foot.ahead);
  put(uAirWarm.value, air.warm, strength === 2 ? 1 : 0);
  reachBetween(air, 0);
}

/** How far the haze has drawn back: 0 as for somebody on foot, 1 as for a race. */
export function reachBetween({ foot, race }: AirNumbers, share: number): void {
  const { uAir, uAirCool } = airUniforms;
  uAir.value.x = foot.begins + (race.begins - foot.begins) * share;
  uAir.value.y = foot.most + (race.most - foot.most) * share;
  uAirCool.value.w = foot.ahead + (race.ahead - foot.ahead) * share;
}

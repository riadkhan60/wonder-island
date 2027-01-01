/**
 * Small waves that run across the light on the water, for whatever stands for
 * water: the words of the shader for them, and the measures they are made of.
 * They are read from one map (see rippleMap.ts) at different sizes that go
 * different ways, so that no eye finds the piece of it that comes again.
 * Nothing of it moves the water itself: it is all in the light.
 */
import { smoothstep } from "@/game/core/math";
import { SUN } from "@/game/world/light";

/** Between these distances from the eye, in metres, something goes down to so much of what it is near by. */
interface Fading {
  from: number;
  to: number;
  left: number;
}
const fadingAt = ({ from, to, left }: Fading, far: number): number => 1 - (1 - left) * smoothstep(from, to, far);

/** One reading of the map. */
interface Layer {
  /** So many metres of water are covered by it once. */
  size: number;
  /** How it lies, in radians against the way the world does. */
  turned: number;
  /** Which way it goes, in radians, and how fast, in metres a second. */
  way: number;
  pace: number;
  /** How it goes far off: small waves are finer than a dot of the screen there, and seen from high up they would turn the sea to crumpled paper. */
  fades?: Fading;
}

/** The big swells, the small waves on them, and a third kind in between for a big screen. */
export const LAYERS: readonly Layer[] = [
  // Seen from the height of the clouds these come again so often that they lie in rows, like the pattern of a wallpaper.
  { size: 17, turned: 0.35, way: 0.6, pace: 0.34, fades: { from: 70, to: 170, left: 0.3 } },
  { size: 5.3, turned: 2.2, way: 2.05, pace: 0.42, fades: { from: 12, to: 45, left: 0.15 } },
  { size: 9.1, turned: 4.1, way: 4.4, pace: 0.38, fades: { from: 20, to: 80, left: 0.4 } },
];
/** How much each of the first two adds to the way the water leans. */
export const SHARES = { big: 0.62, small: 0.38 } as const;
/** How steep the steepest place of the map is on the water. */
export const STEEP = 0.8;

/** How all the ripples together grow calmer far off, where they would only shimmer. */
export const CALM: Fading = { from: 15, to: 70, left: 0.3 };
export const calmAt = (far: number): number => fadingAt(CALM, far);

/**
 * Sparkles where the sun mirrors: in this share of all squares so many metres
 * wide lives one, which swells and fades again and is dark for as long. The
 * paces are in radians a second: a quarter of a turn, from dark to bright,
 * takes well over a second. Far off there are fewer of them, because so much
 * more of the water is seen there at once.
 */
export const SPARKLES = { apart: 2.6, share: 0.5, slowest: 1.05, quicker: 0.15, fewer: { from: 12, to: 40, left: 0.25 } } as const;
/** How bright one of them is. `luck` and `begins` are its own, each from 0 to 1. */
export const sparkleAt = (time: number, luck: number, begins: number): number =>
  Math.max(0, Math.sin(time * (SPARKLES.slowest + SPARKLES.quicker * luck) + begins * Math.PI * 2));

/** On water the sun mirrors as if it stood so much lower than it does: its path then lies where a child looks, and not at its feet. */
const LOWERED = 0.62;

const real = (value: number) => value.toFixed(4);
const towards = (way: number, long = 1) => `vec2( ${real(Math.cos(way) * long)}, ${real(Math.sin(way) * long)} )`;
const fading = ({ from, to, left }: Fading) => `( 1.0 - ${real(1 - left)} * smoothstep( ${real(from)}, ${real(to)}, far ) )`;
const unit = (x: number, y: number, z: number) => `vec3( ${[x, y, z].map((part) => real(part / Math.hypot(x, y, z))).join(", ")} )`;

/** What has to stand before the sums of any water that ripples. `uRippling` goes from 0 to 1 once the map is there. */
export const RIPPLE_SUMS = /* glsl */ `
  uniform sampler2D uRipples;
  uniform float uRippling;
  const vec3 TO_SUN = ${unit(SUN.x, SUN.y, SUN.z)};
  const vec3 LOW_SUN = ${unit(SUN.x, SUN.y * LOWERED, SUN.z)};

  // How the water leans along x and z, and how much light it gathers under it.
  vec3 rippleOf( vec2 at, vec2 turn, float size, vec2 goes ) {
    vec3 read = texture2D( uRipples, ( vec2( dot( at, turn ), dot( at, vec2( -turn.y, turn.x ) ) ) + goes ) / size ).rgb;
    vec2 lean = read.xy * 2.0 - 1.0;
    return vec3( lean.x * turn.x - lean.y * turn.y, lean.x * turn.y + lean.y * turn.x, read.z );
  }

  float calmAt( float far ) {
    return ${fading(CALM)};
  }

  // Few and slow, round in the middle with four soft points, and as large on the screen far off as near by.
  float sparkleAt( vec2 at, vec3 back, float far, float time ) {
    vec2 square = at / ${real(SPARKLES.apart)};
    vec2 cell = floor( square );
    vec3 luck = fract( sin( vec3( dot( cell, vec2( 27.1, 61.7 ) ), dot( cell, vec2( 49.5, 33.3 ) ), dot( cell, vec2( 12.9, 78.2 ) ) ) ) * 4375.85 );
    float lives = ${real(SPARKLES.share)} * ${fading(SPARKLES.fewer)} - luck.y;
    if ( lives <= 0.0 ) return 0.0;
    float light = max( 0.0, sin( time * ( ${real(SPARKLES.slowest)} + ${real(SPARKLES.quicker)} * luck.z ) + luck.x * 6.2832 ) );
    vec2 off = ( square - cell - 0.3 - 0.4 * luck.zx ) * ${real(SPARKLES.apart)};
    // Stood up from the water, on which it would lie flat.
    vec2 ahead = normalize( back.xz + 1e-5 );
    vec2 arm = vec2( dot( off, vec2( -ahead.y, ahead.x ) ), dot( off, ahead ) * max( 0.4, -back.y ) );
    arm = abs( arm ) / ( max( 0.2, far * 0.011 ) * ( 0.45 + 0.55 * light ) );
    float star = max( 0.0, 1.0 - sqrt( arm.x ) - sqrt( arm.y ) ) * 1.6 + max( 0.0, 1.0 - 2.6 * length( arm ) );
    return min( 1.0, star ) * light * smoothstep( 0.0, 0.06, lives ) * ( 1.0 - smoothstep( 45.0, 90.0, far ) );
  }
`;

const layer = (which: number, at: string) => {
  const { size, turned, way, pace } = LAYERS[which];
  return `rippleOf( ${at}, ${towards(turned)}, ${real(size)}, time * ${towards(way, pace)} )`;
};

/** How much of a layer is left where the water is `far` from the eye. */
const left = (which: number) => {
  const { fades } = LAYERS[which];
  return fades ? ` * ${fading(fades)}` : "";
};

/** The third layer, which only a big screen gets. */
const MORE = /* glsl */ `
    vec3 middle = ${layer(2, "place")};
    lean = lean * 0.8 + middle.xy * ${real(0.34)}${left(2)};`;

/** The net of light under the water, from the same two readings: nothing that a phone has to look up. */
const NET_FREE = /* glsl */ `
    float net = max( big.z * 0.7, small.z * 0.55 );`;
/** The same read once more for itself, where the ground is that is seen through the water, and bent as the ripples run over it. */
const NET_OWN = /* glsl */ `
    vec2 bed = place + back.xz / max( 0.35, -back.y ) * depth * 0.7 + lean * 0.9;
    float net = rippleOf( bed, vec2( 0.8, 0.6 ), 8.3, time * vec2( 0.16, -0.11 ) ).z;`;

/** Where the light came from that is seen in the water, for whatever is mirrored in it: `lean` is how it leans and `back` the way one looks at it. */
export const OVER = /* glsl */ `
    vec3 over = reflect( back, normalize( vec3( -lean.x * ${real(STEEP)}, 1.0, -lean.y * ${real(STEEP)} ) ) );
`;

/**
 * The ripples in the sums of the water. They stand where `color` is what the
 * water looks like without them, and `far`, `bent`, `patches`, `deep`,
 * `depth` and `time` are known. Strength 1 reads the map twice and 2 four
 * times.
 */
export const ripplesOn = (strength: 1 | 2): string => /* glsl */ `
    // Small waves run over it, less of them where the wind has not stroked the water.
    vec3 back = ( vWorld - cameraPosition ) / far;
    vec2 place = vWorld.xz + 0.15 * ( bent - vWorld.xz );
    vec3 big = ${layer(0, "place")};
    vec3 small = ${layer(1, "place")};
    vec2 lean = big.xy * ${real(SHARES.big)}${left(0)} + small.xy * ${real(SHARES.small)}${left(1)};${strength === 2 ? MORE : ""}
    float calm = uRippling * calmAt( far ) * ( 0.72 + 0.28 * clamp( patches, -1.0, 1.0 ) );
    lean *= calm;

    // The side they turn to the sun is nearly as bright as the shallows, and the side in their own shade a little deeper.
    float lit = -dot( lean, TO_SUN.xz ) * 1.6;
    vec3 light = mix( mix( color, uShallow, 0.6 ), uFoam, 0.3 - 0.21 * deep );
    color = mix( color, light, smoothstep( 0.02, 0.38, lit ) * mix( 0.58, 0.46, deep ) );
    color = mix( color, uDeep * mix( vec3( 1.0 ), uDeep, 0.3 ), smoothstep( 0.02, 0.38, -lit ) * 0.3 );

    // In the shallows they gather the light to a net that wanders over the ground.
    float shoal = smoothstep( 0.05, 0.25, depth ) * ( 1.0 - smoothstep( 0.45, 1.15, depth ) ) * ( 1.0 - smoothstep( 25.0, 70.0, far ) );${strength === 2 ? NET_OWN : NET_FREE}
    color = mix( color, uFoam, net * shoal * 0.4 * uRippling );
${OVER}`;

/** And then, over whatever else is mirrored: where the sun is lies a broad soft path of light, with a few slow sparkles on it. */
export const SUN_PATH = /* glsl */ `
    float sunny = max( dot( over, LOW_SUN ), 0.0 );
    // It glows in the bright colour of the shallows and is white only in its middle: white alone over blue looks lilac.
    color = mix( color, uShallow, pow( sunny, 7.0 ) * 0.34 * uRippling );
    color = mix( color, uFoam, pow( sunny, 40.0 ) * 0.36 * uRippling );
    float sunward = smoothstep( 0.68, 0.9, dot( vec3( back.x, -back.y, back.z ), LOW_SUN ) );
    if ( sunward > 0.0 ) color = mix( color, uFoam, sparkleAt( vWorld.xz, back, far, time ) * sunward * 0.95 * uRippling );
`;

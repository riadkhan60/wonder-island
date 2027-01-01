/**
 * What stands over the water is seen in it: the words of the shader for any
 * water that mirrors, and the measures they are made of. The sky needs no
 * second picture, for its colour is one sum of a direction.
 */
import * as THREE from "three";
import { SKY_SUM } from "../world/skySum";
import { OVER } from "./ripples";

/** So much of the picture in the water is seen looking straight down on it and looking along it, and how much sooner than evenly it gets less on the way. */
const MIRRORS = { down: 0.1, along: 0.52, sooner: 2.2 } as const;
/** How much is seen in the water, by how steeply one looks down on it: 1 is straight down, 0 along it. */
export const mirrorsAt = (down: number): number => MIRRORS.down + (MIRRORS.along - MIRRORS.down) * (1 - down) ** MIRRORS.sooner;

/** The sky is looked for a little higher than it would be mirrored, so that it brings its blue into the water and not the pale band at its foot. */
const HIGHER = { by: 0.22, of: 0.65 } as const;
/** How far what is mirrored takes on the colour of the water. A pale sky on blue water would make it grey, like metal. */
const TINTED = 0.9;

/** What water of a colour leaves of the light it mirrors: its own hue, and the brightest of the three colours whole. */
export function tintOf(shallow: string): THREE.Color {
  const { r, g, b } = new THREE.Color(shallow);
  const most = Math.max(r, g, b);
  return new THREE.Color(1, 1, 1).lerp(new THREE.Color(r / most, g / most, b / most), TINTED);
}

/** What is mirrored counts as standing no further behind the water than so many metres: a ripple would else throw the picture of a far hill about. */
const FURTHEST = 12;
/** Where a ripple leans, the island is looked for so large a part of the way to where it would really be mirrored. All of the way would tear it to shreds. */
const BEND = 0.14;
/** The island is softened over so large a part of the height of the screen, by a quarter of that where it stands in the water and by all of it so many metres behind. */
const SOFT = { wide: 0.0065, foot: 0.25, from: 6 } as const;
/**
 * What stands on the island is so much richer in the water than it is, and a
 * little deeper. It is so many times plainer in it than the sky: less where it
 * is of the same colour as the water, and more the further its colour is from
 * that, for half and half two opposite colours make grey.
 */
const ISLAND = { rich: 1.45, bright: 0.95, tinted: 0.08, plainer: { same: 1.6, opposite: 3.4 }, most: 0.76 } as const;
/**
 * Only what has a rich colour keeps it in the water: a golden star, a red pot,
 * an orange or a pink tree. A brown bank, sand, a pale wall and grey stone are
 * seen as light and dark alone, in the colour of the water itself. Brown water
 * is mud, and a child knows water by its blue. The colour goes by so much at
 * most; `dull` says from where on, as the least of the three parts of a colour
 * against the greatest (gold has up to a tenth, the castle's walls a fifth and
 * more), and `rosy` which pale ones keep theirs, by how far the green is the
 * least. And nothing makes the water so many times brighter than it is.
 */
const DYED = { most: 0.85, dull: [0.1, 0.2], rosy: [0.02, 0.16], brighter: 2.6 } as const;
/** How light a colour is, by its three parts. */
const LIGHT = "vec3( 0.3, 0.55, 0.15 )";

const real = (value: number) => value.toFixed(4);

/** What has to stand before the sums of any water that mirrors the sky. */
export const MIRROR_SUMS = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMiddle;
  uniform vec3 uHorizon;
  uniform vec3 uSun;
  uniform vec3 uSunDirection;
  uniform vec3 uTint;

  // Without the round sun itself, which would be one hard white spot.
  vec3 skyAt( vec3 direction ) {${SKY_SUM}
    return color + uSun * pow( towardsSun, 10.0 ) * 0.2;
  }

  float mirrorsAt( float down ) {
    return ${real(MIRRORS.down)} + ${real(MIRRORS.along - MIRRORS.down)} * pow( 1.0 - down, ${real(MIRRORS.sooner)} );
  }
`;

/**
 * The island in the water: a picture of it, taken upside down from where one
 * looks (see `mirrored/`), so that what is mirrored in a place of the water
 * lies in the same place of the picture, and a little beside it where a
 * ripple leans. How far beside depends on how far behind the water it stands,
 * which the depths of the picture tell: the foot of a post stays where the
 * post stands, and its top sways.
 */
export const ISLAND_SUMS = /* glsl */ `
  uniform sampler2D uIsland;
  uniform sampler2D uIslandDepth;
  uniform vec2 uIslandLens;
  uniform float uIslandShows;
  uniform mat4 projectionMatrix;

  // How far before the eye the picture shows something, in metres along the way it looks.
  float islandFar( vec2 at ) {
    return uIslandLens.x * uIslandLens.y / ( uIslandLens.y - texture2D( uIslandDepth, at ).r * ( uIslandLens.y - uIslandLens.x ) );
  }
  vec2 onScreen( vec3 seen ) {
    vec4 at = projectionMatrix * vec4( seen, 1.0 );
    return at.xy / at.w * 0.5 + 0.5;
  }
  // What stands behind the water in a direction, looking from here: colour, and how much there is of it.
  vec4 islandAt( vec3 here, vec3 into ) {
    float ahead = max( 0.2, -into.z );
    float behind = clamp( ( islandFar( onScreen( here ) ) + here.z ) / ahead, 0.0, ${real(FURTHEST)} );
    behind = min( behind, max( 0.0, ( islandFar( onScreen( here + into * behind ) ) + here.z ) / ahead ) );
    vec2 at = onScreen( here + into * behind );
    // From four places round it, further apart up and down: ripples draw a picture out like this.
    vec2 off = vec2( 0.45, 1.0 ) * ${real(SOFT.wide)} * ( ${real(SOFT.foot)} + ${real(1 - SOFT.foot)} * smoothstep( 0.0, ${real(SOFT.from)}, behind ) );
    // Each time from a copy of it that is so small that the four places meet: from the picture itself, which is finer, one would see the edge of everything four times.
    float copy = log2( max( 1.0, off.y * float( textureSize( uIsland, 0 ).y ) ) );
    return ( textureLod( uIsland, at + off * vec2( -1.0, -0.4 ), copy ) + textureLod( uIsland, at + off * vec2( 0.4, -1.0 ), copy )
      + textureLod( uIsland, at + off * vec2( 1.0, 0.4 ), copy ) + textureLod( uIsland, at + off * vec2( -0.4, 1.0 ), copy ) ) * 0.25;
  }
`;

/** Water without ripples leans a little all the same, slowly to and fro: quite still it would be glass. */
export const STIRRED = /* glsl */ `
    vec3 back = ( vWorld - cameraPosition ) / far;
    vec2 lean = vec2( sin( vWorld.x * 1.3 + vWorld.z * 0.7 + time * 0.8 ) + sin( vWorld.z * 2.1 - time * 0.6 ), sin( vWorld.z * 1.1 - vWorld.x * 0.9 + time * 0.7 ) + sin( vWorld.x * 1.9 + time * 0.5 ) ) * 0.02;
${OVER}`;

/** What is `seen` in the water, and how much of it (`mirrors`). It stands where `back` and `over` are known, and the two it finds out are there. */
export const mirroredOn = (): string => /* glsl */ `
    seen = skyAt( normalize( vec3( over.x, abs( over.y ) * ${real(HIGHER.of)} + ${real(HIGHER.by)}, over.z ) ) ) * uTint;
    mirrors = mirrorsAt( -back.y );
`;

/** And over the sky, the island, while there is a picture of it. */
const ISLAND_ON = /* glsl */ `
    if ( uIslandShows > 0.0 ) {
      vec3 into = mix( back, vec3( over.x, -over.y, over.z ), ${real(BEND)} );
      vec4 island = islandAt( ( viewMatrix * vec4( vWorld, 1.0 ) ).xyz, mat3( viewMatrix ) * into ) * uIslandShows;
      vec3 rich = max( vec3( 0.0 ), mix( vec3( dot( island.rgb, ${LIGHT} ) ), island.rgb, ${real(ISLAND.rich)} ) );
      seen = seen * ( 1.0 - island.a ) + rich * ${real(ISLAND.bright)} * mix( vec3( 1.0 ), uTint, ${real(ISLAND.tinted)} );
      vec3 own = rich - dot( rich, vec3( 1.0 / 3.0 ) );
      vec3 wet = color - dot( color, vec3( 1.0 / 3.0 ) );
      float against = 0.5 - 0.5 * dot( own, wet ) / ( length( own ) * length( wet ) + 0.01 );
      float most = max( 0.01, max( island.r, max( island.g, island.b ) ) );
      float dull = min( island.r, min( island.g, island.b ) ) / most;
      float rosy = ( min( island.r, island.b ) - island.g ) / most;
      float dyed = ${real(DYED.most)} * smoothstep( 0.3, 0.7, against + 0.5 * dull ) * smoothstep( ${DYED.dull.map(real).join(", ")}, dull ) * ( 1.0 - smoothstep( ${DYED.rosy.map(real).join(", ")}, rosy ) );
      float bright = min( ${real(DYED.brighter)}, dot( seen, ${LIGHT} ) / max( 0.05, dot( color, ${LIGHT} ) ) );
      seen = mix( seen, color * bright, island.a * dyed );
      mirrors = mix( mirrors, min( ${real(ISLAND.most)}, mirrors * mix( ${real(ISLAND.plainer.same)}, ${real(ISLAND.plainer.opposite)}, against * ( 1.0 - dyed ) ) ), island.a );
    }
`;

/**
 * The mirrored picture in the sums of the big water. They stand where `color`
 * is the water itself and `back`, `over`, `deep` and `end` are known, and
 * leave in `whole` how much is still seen through the two together.
 */
export const mirrorOn = (strength: 1 | 2): string => /* glsl */ `
    // What stands over the water lies on it like a film, the more of it the flatter one looks along it.
    vec3 seen;
    float mirrors;${mirroredOn()}${strength === 2 ? ISLAND_ON : ""}
    float body = mix( mix( 0.6, 0.93, deep ), 1.0, end * deep );
    float whole = mix( body, 1.0, mirrors );
    color = ( color * body * ( 1.0 - mirrors ) + seen * mirrors ) / whole;
`;

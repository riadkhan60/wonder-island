/**
 * The shaders of the water, put together from the words they always had and
 * from those of the upgrades that are switched on for it. With none of them
 * it is the old text.
 */
import { ISLAND_SUMS, MIRROR_SUMS, mirrorOn, STIRRED } from "../upgrades/mirror";
import { RIPPLE_SUMS, ripplesOn, SUN_PATH } from "../upgrades/ripples";
import { DEEPEST, SEA_SUMS } from "./seaSums";

/** How strong the upgrades of the water are. */
export interface WaterLook {
  ripples: 0 | 1 | 2;
  mirror: 0 | 1 | 2;
}

export const waterVertex = /* glsl */ `
  varying vec3 vWorld;
  #include <fog_pars_vertex>

  void main() {
    vec4 world = modelMatrix * vec4( position, 1.0 );
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

/** What the map of the land says of a place: how high it lies, and with any of the upgrades how much it comes up to a shore (see waterMaterial.ts). */
const HEIGHT = "float ground = texture2D( uDepthMap, uv ).r";
const HEIGHT_AND_RISE = `vec2 land = texture2D( uDepthMap, uv ).rg;
    float ground = land.r`;
/** Over level ground just as deep as the ring of foam lies the ring would fill the water in straight stripes. The new water leaves it out there. */
const SLOPING = "\n    ring *= land.g;";

const GLINTS = /* glsl */ `
    // Slow, soft glints drifting across the surface.
    float glint = sin( vWorld.x * 0.55 + time * 0.9 ) * sin( vWorld.z * 0.62 - time * 0.7 )
                + sin( ( vWorld.x + vWorld.z ) * 0.31 + time * 0.5 );
`;

export const waterFragment = ({ ripples, mirror }: WaterLook): string => /* glsl */ `
  uniform float uTime;
  uniform float uSway;
  uniform sampler2D uDepthMap;
  uniform vec2 uMapping;
  uniform vec2 uHeightRange;
  uniform float uHalf;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uFoam;
  varying vec3 vWorld;
  #include <fog_pars_fragment>
${SEA_SUMS}${ripples ? RIPPLE_SUMS : ""}${mirror ? MIRROR_SUMS : ""}${mirror === 2 ? ISLAND_SUMS : ""}
  void main() {
    vec2 uv = ( vWorld.xz + uMapping.x ) / uMapping.y;
    ${ripples || mirror ? HEIGHT_AND_RISE : HEIGHT} * ( uHeightRange.y - uHeightRange.x ) + uHeightRange.x;
    // The ground under the sea ends in a straight line. Before it gets there the water lets nothing of it through.
    float end = seaEnd( vWorld.xz );
    float depth = seaDepth( end, max( 0.0, -ground ) );
    float time = uTime * uSway;

    float deep = smoothstep( 0.0, ${DEEPEST.toFixed(1)}, depth );
    vec3 color = mix( uShallow, uDeep, deep );
${ripples ? "" : GLINTS}
    // From high up an even pattern would show as stripes, right out to the horizon. So the glints lie in patches,
    // as if the wind had stroked the water, and are left out where they would be too small to be seen.
    float far = distance( vWorld, cameraPosition );
    vec2 bent = vWorld.xz + 26.0 * sin( vWorld.zx * vec2( 0.019, 0.023 ) );
    float patches = sin( bent.x * 0.037 ) * sin( bent.y * 0.043 ) + 0.6 * sin( ( bent.x - bent.y ) * 0.017 );
    color += patches * 0.022${ripples ? "" : " + glint * 0.02 * clamp( 0.5 + patches, 0.0, 1.0 ) * glintsAt( far )"};
${ripples ? ripplesOn(ripples) : mirror ? STIRRED : ""}
    #ifdef WIDE_SEA
      // One small white crest here and there, which comes and goes: it also shows how fast she is flying.
      vec2 square = vWorld.xz / 13.0;
      vec2 id = floor( square );
      vec2 chance = fract( sin( vec2( dot( id, vec2( 27.1, 61.7 ) ), dot( id, vec2( 49.5, 33.3 ) ) ) ) * 4375.85 );
      vec2 off = ( square - id - 0.22 - 0.56 * chance ) * 13.0;
      // As thin as it is, it would flicker far away: there it is drawn wider, and fainter for it.
      float thick = max( 0.09, far * 0.0016 );
      float crest = ( 1.0 - smoothstep( thick, thick * 2.2, abs( off.y + 0.16 * off.x * off.x ) ) ) * ( 1.0 - smoothstep( 0.7, 1.5 + chance.x, abs( off.x ) ) );
      float comes = max( 0.0, sin( time * 0.7 + ( chance.x + chance.y ) * 6.2832 ) );
      color = mix( color, uFoam, crest * comes * deep * 0.6 * ( 0.09 / thick ) );
    #endif
${mirror ? mirrorOn(mirror) : ""}${ripples ? SUN_PATH : ""}
    // Foam that breathes in and out along every shore.
    float wobble = sin( time * 1.5 + vWorld.x * 1.3 + vWorld.z * 1.1 ) * 0.5 + 0.5;
    float edge = 0.09 + wobble * 0.07;
    float foam = 1.0 - smoothstep( edge, edge + 0.07, depth );
    float ring = ( 1.0 - smoothstep( 0.0, 0.035, abs( depth - ( 0.34 + wobble * 0.1 ) ) ) ) * 0.45;${ripples || mirror ? SLOPING : ""}
    float white = clamp( foam + ring, 0.0, 1.0 );
    color = mix( color, uFoam, white * 0.92 );

    float alpha = max( mix( 0.6, 0.93, deep ), white );
    alpha = mix( alpha, 1.0, end * deep );${mirror ? "\n    alpha = max( alpha, whole );" : ""}
    gl_FragColor = vec4( color, alpha );

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

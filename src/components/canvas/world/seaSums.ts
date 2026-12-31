/**
 * The sums of the sea that decide what is seen of it from high up. They stand
 * here once as numbers, to be tested, and once in the words of the graphics
 * card (see Water.tsx), made of the same measures.
 */
import { smoothstep } from "@/game/core/math";

/** At this depth in metres the water has its darkest colour, and hides what is under it. */
export const DEEPEST = 2.4;
/**
 * The ground under the sea ends in a straight line, on some islands before it
 * is as deep as that. Over so many metres before it, the water gets deeper
 * than its floor is.
 */
export const FLOOR_FADE = 40;
/** Water less deep than the first of these stays as it is, so that no shore changes, and from the second on all of it counts. */
const SPARED = { from: 0.5, to: 1.4 } as const;
/** The glints on the water are left out where they would be finer than a pixel: they go between these distances from the eye. */
export const GLINTS = { from: 30, to: 120 } as const;

/** How far out a place is on a floor with corners: as far as its nearest edge or further, and without a crease on the way to its corners. */
const outwards = (x: number, z: number) => Math.sqrt(Math.hypot(x * x, z * z));

/** How deep the water looks at a place, whose floor reaches `half` metres from the middle. */
export function seaDepth(x: number, z: number, depth: number, half: number): number {
  return depth + DEEPEST * smoothstep(half - FLOOR_FADE, half, outwards(x, z)) * smoothstep(SPARED.from, SPARED.to, depth);
}

/** How much is seen of the glints so many metres from the eye. */
export const glintsAt = (far: number): number => 1 - smoothstep(GLINTS.from, GLINTS.to, far);

const real = (value: number) => value.toFixed(3);

/** The same sums in the words of the graphics card. `uHalf` is how far the floor reaches. */
export const SEA_SUMS = /* glsl */ `
  float seaEnd( vec2 at ) {
    vec2 square = at * at;
    return smoothstep( uHalf - ${real(FLOOR_FADE)}, uHalf, sqrt( length( square ) ) );
  }
  float seaDepth( float end, float depth ) {
    return depth + ${real(DEEPEST)} * end * smoothstep( ${real(SPARED.from)}, ${real(SPARED.to)}, depth );
  }
  float glintsAt( float far ) {
    return 1.0 - smoothstep( ${real(GLINTS.from)}, ${real(GLINTS.to)}, far );
  }
`;

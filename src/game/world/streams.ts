/** The bed of a stream: one even slope from the top of its banks down to the middle. */
import { lerp, smoothstep } from "../core/math";

export interface StreamBed {
  /** How far from its middle the edge of the water is. */
  halfWidth: number;
  /** How far the banks reach on from there. */
  bank: number;
  /** How high the ground is in the middle, under the water. */
  bed: number;
}

/**
 * How far the slope goes on under the water, as a share of `bank`. With it the
 * ground passes the level of the sea right at `halfWidth`, and passes it at a
 * slope: if it lay level there, every ripple would come and go across it in
 * broad white wedges.
 */
const UNDER_WATER = 0.84;

/** The ground with a stream cut into it, so far from the middle of the stream. Cutting only ever lowers the ground. */
export function streamCut(ground: number, fromMiddle: number, { halfWidth, bank, bed }: StreamBed): number {
  const share = smoothstep(halfWidth + bank, halfWidth - bank * UNDER_WATER, fromMiddle);
  return share > 0 ? Math.min(ground, lerp(ground, bed, share)) : ground;
}

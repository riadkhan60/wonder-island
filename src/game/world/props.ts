/** Heights of the things Milo can stand on besides the ground: bridge decks and steps. */
import { lerp } from "@/game/core/math";
import type { BridgeSpec, JobSpotSpec, StepSpec, TreasureSpec } from "./types";

/** The deck sits a hair above the ground so it never z-fights with the grass. */
const DECK_LIFT = 0.06;

/** Height of the walking surface, `s` units along the deck from its centre. */
export function bridgeDeckHeight(bridge: BridgeSpec, s: number): number {
  const t = Math.min(1, Math.max(0, s / bridge.length + 0.5));
  return lerp(bridge.startHeight, bridge.endHeight, t) + bridge.arch * Math.sin(Math.PI * t) + DECK_LIFT;
}

/** Position along (s) and across (w) a bridge for a world point. */
export function bridgeLocal(bridge: BridgeSpec, x: number, z: number): { s: number; w: number } {
  const dx = x - bridge.x;
  const dz = z - bridge.z;
  return { s: dx * bridge.dirX + dz * bridge.dirZ, w: dx * bridge.dirZ - dz * bridge.dirX };
}

/** How far in from each edge of a deck its railing stands. */
export const BRIDGE_RAIL_INSET = 0.14;

/**
 * Height of a step top or bridge deck at a point, or -Infinity where there is
 * only bare ground.
 */
export function propHeightAt(
  steps: readonly StepSpec[],
  bridges: readonly BridgeSpec[],
  x: number,
  z: number,
): number {
  let height = -Infinity;
  for (const s of steps) {
    if (Math.hypot(x - s.x, z - s.z) <= s.radius) height = Math.max(height, s.y + s.height);
  }
  for (const bridge of bridges) {
    const local = bridgeLocal(bridge, x, z);
    if (Math.abs(local.s) <= bridge.length / 2 && Math.abs(local.w) <= bridge.width / 2) {
      height = Math.max(height, bridgeDeckHeight(bridge, local.s));
    }
  }
  return height;
}

/**
 * How high the flat top of a singing log stands out of the ground: low
 * enough for Milo to step up onto without a jump, high enough to look like a
 * log lying on the grass.
 */
export const LOG_TOP = 0.24;

/** How high a hidden gem floats above whatever Milo stands on there: low enough to pick up by walking into it. */
export const GEM_HOVER = 0.9;

/** A gem hidden at a spot, above the ground, step or deck that is there. No beam of light gives it away. */
export function hideGem(
  supportHeight: (x: number, z: number) => number,
  id: string,
  x: number,
  z: number,
  hint: string,
): TreasureSpec {
  return { id, x, z, y: supportHeight(x, z) + GEM_HOVER, hint };
}

/** A place for a world's helping job, on the bare ground: what waits there is small enough to stand beside, never on. */
export function jobSpot(
  terrainHeight: (x: number, z: number) => number,
  id: string,
  x: number,
  z: number,
  hint: string,
): JobSpotSpec {
  return { id, x, z, y: terrainHeight(x, z), hint };
}

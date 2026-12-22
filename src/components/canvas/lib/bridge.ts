/**
 * A little arched footbridge of planks, with posts and hand rails. Rainbow
 * Forest has two of them and Maple Meadow one; each paints it its own way.
 */
import * as THREE from "three";
import { BRIDGE_RAIL_INSET, bridgeDeckHeight } from "@/game/world/props";
import type { BridgeSpec } from "@/game/world/types";
import { ball, cylinder, merge, part, softBox } from "./geometry";
import { WOOD } from "./palette";

export const BRIDGE_PLANKS = 14;
/** Posts along each side. */
export const BRIDGE_POSTS = 6;
/** Height of the hand rail above the deck. */
export const BRIDGE_RAIL_HEIGHT = 0.85;

/** What makes one bridge look different from another. */
export interface BridgeColors {
  /** The colour of each plank, counted from the start of the deck. */
  plank(index: number): THREE.ColorRepresentation;
  /** The colour of the round knob on each post, counted the same way. */
  knob(index: number): THREE.ColorRepresentation;
}

function deckSlope(bridge: BridgeSpec, s: number): number {
  return (bridgeDeckHeight(bridge, s + 0.1) - bridgeDeckHeight(bridge, s - 0.1)) / 0.2;
}

/**
 * The bridge, modelled in its own space: z runs along the deck, x across it,
 * and y is the real world height.
 */
export function buildArchedBridge(bridge: BridgeSpec, colors: BridgeColors): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const step = bridge.length / BRIDGE_PLANKS;
  for (let i = 0; i < BRIDGE_PLANKS; i++) {
    const s = -bridge.length / 2 + (i + 0.5) * step;
    parts.push(
      part(softBox(bridge.width, 0.16, step * 0.9, 0.05, 1), colors.plank(i), {
        p: [0, bridgeDeckHeight(bridge, s) - 0.08, s],
        r: [-Math.atan(deckSlope(bridge, s)), 0, 0],
      }),
    );
  }

  for (const side of [-1, 1]) {
    const x = side * (bridge.width / 2 - BRIDGE_RAIL_INSET);
    const posts: { s: number; y: number }[] = [];
    for (let i = 0; i < BRIDGE_POSTS; i++) {
      const s = -bridge.length / 2 + 0.45 + (i / (BRIDGE_POSTS - 1)) * (bridge.length - 0.9);
      const y = bridgeDeckHeight(bridge, s);
      posts.push({ s, y });
      parts.push(part(cylinder(0.085, 0.1, BRIDGE_RAIL_HEIGHT + 0.15, 6), WOOD.trunk, { p: [x, y + (BRIDGE_RAIL_HEIGHT + 0.15) / 2 - 0.1, s] }));
      parts.push(part(ball(0.13, 1), colors.knob(i), { p: [x, y + BRIDGE_RAIL_HEIGHT + 0.1, s] }));
    }
    // Hand rails between the posts.
    for (let i = 0; i < posts.length - 1; i++) {
      const a = posts[i];
      const b = posts[i + 1];
      const ds = b.s - a.s;
      const dy = b.y - a.y;
      parts.push(
        part(cylinder(0.05, 0.05, Math.hypot(ds, dy), 5, true), WOOD.rope, {
          p: [x, (a.y + b.y) / 2 + BRIDGE_RAIL_HEIGHT - 0.12, (a.s + b.s) / 2],
          r: [Math.atan2(ds, dy), 0, 0],
        }),
      );
    }
  }
  return merge(parts);
}

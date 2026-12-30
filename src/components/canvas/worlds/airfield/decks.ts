/**
 * The two ways over the water: the pier in the south-west, with ropes along
 * its sides and a lamp at its end, and the long white footbridge out to the
 * lighthouse. Both are modelled as every bridge is: z runs along the deck, x
 * across it, and y is the real height in the world (see ArchedBridge). No
 * React in here: only shapes.
 */
import { SEA_WIND } from "@/game/logic/aloft";
import { terrainHeight } from "@/game/world/airfield/terrain";
import { BRIDGE_RAIL_INSET, bridgeDeckHeight } from "@/game/world/props";
import type { BridgeSpec } from "@/game/world/types";
import { ball, box, cylinder, merge, part, type Vec3 } from "../../lib/geometry";
import { bar, type Geo, rail } from "./kit";
import { PAINT, WOOD } from "./palette";

/** How high the unseen walls along the railings are: higher than he hops, and lower than the wind from the sea holds somebody under a parachute, whom it blows over them. */
export const KEEPS_IN_HERE = SEA_WIND.holds - 0.5;

/** How far the posts go down into the sand. */
const DEEP = 0.5;

/** How steep the deck is at a place along it, as an angle. */
const tiltAt = (bridge: BridgeSpec, s: number): number => Math.atan((bridgeDeckHeight(bridge, s + 0.1) - bridgeDeckHeight(bridge, s - 0.1)) / 0.2);

/** How high the sea bed or the ground is under a place on a deck. */
function bedUnder(bridge: BridgeSpec, x: number, z: number): number {
  const [sin, cos] = [Math.sin(bridge.yaw), Math.cos(bridge.yaw)];
  return terrainHeight(bridge.x + x * cos + z * sin, bridge.z - x * sin + z * cos);
}

/** The boards of a deck, laid across it, and the two beams they lie on, in so many straight pieces. */
function boards(bridge: BridgeSpec, wide: number, colours: readonly string[], beam: string, pieces: number): Geo[] {
  const many = Math.round(bridge.length / wide);
  const step = bridge.length / many;
  const parts: Geo[] = Array.from({ length: many }, (_, i) => {
    const s = -bridge.length / 2 + (i + 0.5) * step;
    // Every few boards one sticks out a little: they were sawn by hand.
    const across = bridge.width + (i % 3 === 1 ? 0.12 : i % 5 === 2 ? 0.06 : 0);
    return part(box(across, 0.1, step - 0.035), colours[i % colours.length], { p: [0, bridgeDeckHeight(bridge, s) - 0.05, s], r: [-tiltAt(bridge, s), 0, 0] });
  });
  for (const side of [-1, 1]) {
    for (let i = 0; i < pieces; i++) {
      const [a, b] = [i, i + 1].map((k) => -bridge.length / 2 + (k / pieces) * bridge.length);
      const [low, high] = [a, b].map((s) => bridgeDeckHeight(bridge, s) - 0.2);
      parts.push(part(box(0.16, 0.2, Math.hypot(b - a, high - low) + 0.02), beam, { p: [side * (bridge.width / 2 - 0.35), (low + high) / 2, (a + b) / 2], r: [-Math.atan2(high - low, b - a), 0, 0] }));
    }
  }
  return parts;
}

/** Where the posts stand along a deck: so many on each side, from one end to the other. */
const alongIt = (bridge: BridgeSpec, many: number): number[] => Array.from({ length: many }, (_, i) => -bridge.length / 2 + 0.3 + (i / (many - 1)) * (bridge.length - 0.6));

export function buildPier(bridge: BridgeSpec): Geo {
  const parts = boards(bridge, 0.42, [WOOD.light, WOOD.mid, WOOD.light, "#cf9b5c"], WOOD.dark, 3);
  const spots = alongIt(bridge, 9);
  for (const side of [-1, 1]) {
    const x = side * (bridge.width / 2 - BRIDGE_RAIL_INSET);
    spots.forEach((s, i) => {
      const deck = bridgeDeckHeight(bridge, s);
      const foot = bedUnder(bridge, x, s) - DEEP;
      parts.push(
        part(cylinder(0.11, 0.13, deck + 0.95 - foot, 6, true), WOOD.dark, { p: [x, (deck + 0.95 + foot) / 2, s] }),
        part(cylinder(0.128, 0.128, 0.16, 6, true), PAINT.white, { p: [x, deck + 0.78, s] }),
        part(cylinder(0.07, 0.17, 0.2, 6), i % 2 ? PAINT.white : PAINT.red, { p: [x, deck + 1.02, s] }),
      );
      if (i === 0) return;
      // Two ropes from post to post, each hanging down a little between them.
      const before = spots[i - 1];
      for (const [up, sag, pieces] of [[0.86, 0.14, 4], [0.5, 0.08, 2]]) {
        const hangs = Array.from({ length: pieces + 1 }, (_, k): Vec3 => {
          const z = before + (k / pieces) * (s - before);
          return [x, bridgeDeckHeight(bridge, z) + up - sag * (1 - (2 * (k / pieces) - 1) ** 2), z];
        });
        for (let k = 0; k < pieces; k++) parts.push(rail(hangs[k], hangs[k + 1], 0.05, PAINT.cream));
      }
    });
  }
  // The lamp at its end, for whoever comes home late.
  const end = bridge.length / 2 - 0.3;
  const deck = bridgeDeckHeight(bridge, end);
  const x = -(bridge.width / 2 - BRIDGE_RAIL_INSET);
  parts.push(
    bar([x, deck + 0.9, end], [x, deck + 2.5, end], 0.05, PAINT.navy, 6),
    bar([x, deck + 2.45, end], [x + 0.42, deck + 2.6, end], 0.035, PAINT.navy, 5),
    part(cylinder(0.05, 0.2, 0.14, 8), PAINT.red, { p: [x + 0.42, deck + 2.5, end] }),
    part(ball(0.13, 1), PAINT.lamp, { p: [x + 0.42, deck + 2.38, end] }),
  );
  return merge(parts);
}

export function buildFootbridge(bridge: BridgeSpec): Geo {
  const parts = boards(bridge, 0.5, [WOOD.light, "#e2b87f", WOOD.light, "#cf9b5c"], PAINT.white, 8);
  const spots = alongIt(bridge, 13);
  for (const side of [-1, 1]) {
    const x = side * (bridge.width / 2 - BRIDGE_RAIL_INSET);
    spots.forEach((s, i) => {
      const deck = bridgeDeckHeight(bridge, s);
      parts.push(
        part(cylinder(0.06, 0.07, 1.02, 6, true), PAINT.white, { p: [x, deck + 0.36, s] }),
        part(cylinder(0.05, 0.11, 0.15, 6), PAINT.red, { p: [x, deck + 0.94, s] }),
      );
      // Every third post is a leg that stands on the sea bed.
      if (i % 3 === 0) {
        const foot = bedUnder(bridge, x, s) - DEEP;
        parts.push(part(cylinder(0.12, 0.14, deck - 0.1 - foot, 7, true), WOOD.dark, { p: [x, (deck - 0.1 + foot) / 2, s] }));
      }
      if (i === 0) return;
      const before = spots[i - 1];
      const over = (up: number, z: number): Vec3 => [x, bridgeDeckHeight(bridge, z) + up, z];
      parts.push(rail(over(0.8, before), over(0.8, s), 0.055, PAINT.white), rail(over(0.47, before), over(0.47, s), 0.045, PAINT.white));
    });
  }
  return merge(parts);
}

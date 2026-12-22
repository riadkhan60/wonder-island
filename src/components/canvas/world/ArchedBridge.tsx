"use client";

import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { BRIDGE_RAIL_INSET, bridgeDeckHeight } from "@/game/world/props";
import type { BridgeSpec } from "@/game/world/types";
import { buildArchedBridge, type BridgeColors } from "../lib/bridge";
import { propMaterial } from "../lib/materials";

const COLLIDER_SEGMENTS = 8;
const DECK_HALF_THICKNESS = 0.15;

/** How a bridge looks: the arched wooden bridge in a world's own colours, or a model of the world's own. */
export type BridgeLook = { colors: BridgeColors; build?: undefined } | { build: (bridge: BridgeSpec) => THREE.BufferGeometry; colors?: undefined };

/**
 * A little arched footbridge Milo can walk over. Each world paints it its own
 * way, or builds a bridge of its own on the same deck and rails, such as the
 * rope bridges of Jungle Falls; keep `colors` or `build` the same from one
 * frame to the next.
 */
export function ArchedBridge({ bridge, colors, build }: { bridge: BridgeSpec } & BridgeLook) {
  const geometry = useMemo(() => (build ? build(bridge) : buildArchedBridge(bridge, colors!)), [bridge, colors, build]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  // The walkable deck: a chain of thin boxes that follows the arch.
  const segments = useMemo(() => {
    const list: { key: string; y: number; s: number; pitch: number; halfLength: number }[] = [];
    const step = bridge.length / COLLIDER_SEGMENTS;
    for (let i = 0; i < COLLIDER_SEGMENTS; i++) {
      const s0 = -bridge.length / 2 + i * step;
      const s1 = s0 + step;
      const y0 = bridgeDeckHeight(bridge, s0);
      const y1 = bridgeDeckHeight(bridge, s1);
      const angle = Math.atan2(y1 - y0, step);
      list.push({
        key: `deck-${i}`,
        s: (s0 + s1) / 2 + Math.sin(angle) * DECK_HALF_THICKNESS,
        y: (y0 + y1) / 2 - Math.cos(angle) * DECK_HALF_THICKNESS,
        pitch: -angle,
        halfLength: Math.hypot(step, y1 - y0) / 2 + 0.04,
      });
    }
    return list;
  }, [bridge]);

  return (
    <RigidBody type="fixed" colliders={false} position={[bridge.x, 0, bridge.z]} rotation={[0, bridge.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      {segments.map((segment) => (
        <group key={segment.key}>
          <CuboidCollider
            args={[bridge.width / 2, DECK_HALF_THICKNESS, segment.halfLength]}
            position={[0, segment.y, segment.s]}
            rotation={[segment.pitch, 0, 0]}
          />
          {/* Side rails keep little bunnies from tumbling off. */}
          {[-1, 1].map((side) => (
            <CuboidCollider
              key={side}
              args={[0.1, 0.55, segment.halfLength]}
              position={[side * (bridge.width / 2 - BRIDGE_RAIL_INSET), segment.y + 0.6, segment.s]}
              rotation={[segment.pitch, 0, 0]}
            />
          ))}
        </group>
      ))}
    </RigidBody>
  );
}

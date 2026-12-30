"use client";

import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import type { BridgeSpec } from "@/game/world/types";
import { buildArchedBridge, type BridgeColors } from "../lib/bridge";
import { propMaterial } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";
import { bridgeBoxes, type DeckBox } from "./deckBoxes";

/** How a bridge looks: the arched wooden bridge in a world's own colours, or a model of the world's own. */
export type BridgeLook = { colors: BridgeColors; build?: undefined } | { build: (bridge: BridgeSpec) => THREE.BufferGeometry; colors?: undefined };

/** What carries Milo on a deck, keeps him on it and keeps him out from under it. It belongs inside a body that stands where the deck is. */
export function DeckColliders({ boxes }: { boxes: readonly DeckBox[] }) {
  return boxes.map((box, i) => <CuboidCollider key={i} args={[...box.half]} position={[...box.middle]} rotation={[box.pitch, 0, 0]} />);
}

/**
 * A little arched footbridge Milo can walk over. Each world paints it its own
 * way, or builds a bridge of its own on the same deck and rails, such as the
 * rope bridges of Jungle Falls; keep `colors` or `build` the same from one
 * frame to the next. `rail` is for one with a rail he may hop over.
 */
export function ArchedBridge({ bridge, colors, build, rail }: { bridge: BridgeSpec; rail?: number } & BridgeLook) {
  const geometry = useMemo(() => (build ? build(bridge) : buildArchedBridge(bridge, colors!)), [bridge, colors, build]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const world = useSceneWorld();
  const boxes = useMemo(() => bridgeBoxes(bridge, world, { rail }), [bridge, world, rail]);

  return (
    <RigidBody type="fixed" colliders={false} position={[bridge.x, 0, bridge.z]} rotation={[0, bridge.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <DeckColliders boxes={boxes} />
    </RigidBody>
  );
}

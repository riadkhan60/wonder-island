"use client";

import { HeightfieldCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { toRapierHeights } from "@/game/world/heights";
import { useSceneWorld, useWorldLook } from "../lib/sceneWorld";
import { useQuality } from "../lib/useQuality";
import { newGround, readGrain } from "./groundMaterial";
import { buildTerrainGeometry } from "./terrainGeometry";

/** The island itself: one mesh to look at, one heightfield to walk on. */
export function Terrain() {
  const world = useSceneWorld();
  const look = useWorldLook();
  const geometry = useMemo(() => buildTerrainGeometry(world, look), [world, look]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  // An island whose floor does more than lie there brings a material of its own, and keeps it.
  const own = useMemo(() => (look.groundMaterial ? null : newGround(look.soil, look.pathBorder)), [look]);
  useEffect(() => () => own?.dispose(), [own]);
  const { grainReads } = useQuality();
  useLayoutEffect(() => readGrain(grainReads), [grainReads]);

  const heightfield = useMemo(() => {
    const grid = world.heightGrid();
    return [
      grid.segments,
      grid.segments,
      toRapierHeights(grid.heights, grid.segments) as unknown as number[],
      { x: grid.size, y: 1, z: grid.size },
    ] as [number, number, number[], { x: number; y: number; z: number }];
  }, [world]);

  return (
    <RigidBody type="fixed" colliders={false}>
      <mesh geometry={geometry} material={own ?? look.groundMaterial} receiveShadow />
      <HeightfieldCollider args={heightfield} friction={1} />
    </RigidBody>
  );
}

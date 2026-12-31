"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useSceneWorld, useWorldLook } from "../lib/sceneWorld";
import { useUpgrades } from "../lib/useUpgrades";
import { Ripples } from "../upgrades/Ripples";
import { depthMapOf, waterLookOf, waterMaterial } from "./waterMaterial";

/** One big sheet of water at sea level; rivers and ponds are simply land below it. */
export function Water() {
  const world = useSceneWorld();
  const look = useWorldLook();
  const { ripples } = waterLookOf(look, useUpgrades());
  const { geometry, depthMap } = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(1600, 1600);
    geometry.rotateX(-Math.PI / 2);
    return { geometry, depthMap: depthMapOf(world.heightGrid()) };
  }, [world]);
  const material = useMemo(() => waterMaterial(world, look, depthMap, { ripples }), [world, look, depthMap, ripples]);

  useEffect(
    () => () => {
      geometry.dispose();
      depthMap.dispose();
    },
    [geometry, depthMap],
  );
  useEffect(() => () => material.dispose(), [material]);

  return (
    <>
      <mesh geometry={geometry} material={material} position={[0, world.config.seaLevel, 0]} renderOrder={1} />
      {ripples > 0 && <Ripples strength={ripples as 1 | 2} />}
    </>
  );
}

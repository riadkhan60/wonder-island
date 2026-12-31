"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useSceneWorld, useWorldLook } from "../lib/sceneWorld";
import { useUpgrades } from "../lib/useUpgrades";
import { MirrorKeeper } from "../upgrades/MirrorKeeper";
import { RippleKeeper } from "../upgrades/RippleKeeper";
import { depthMapOf, waterLookOf, waterMaterial } from "./waterMaterial";

/** One big sheet of water at sea level; rivers and ponds are simply land below it. */
export function Water() {
  const world = useSceneWorld();
  const look = useWorldLook();
  const { ripples, mirror } = waterLookOf(look, useUpgrades());
  const geometry = useMemo(() => new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), []);
  const isNew = ripples > 0 || mirror > 0;
  const depthMap = useMemo(() => depthMapOf(world.heightGrid(), isNew), [world, isNew]);
  const material = useMemo(() => waterMaterial(world, look, depthMap, { ripples, mirror }), [world, look, depthMap, ripples, mirror]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => depthMap.dispose(), [depthMap]);
  useEffect(() => () => material.dispose(), [material]);

  return (
    <>
      <mesh geometry={geometry} material={material} position={[0, world.config.seaLevel, 0]} renderOrder={1} />
      {ripples > 0 && <RippleKeeper strength={ripples as 1 | 2} />}
      {mirror === 2 && <MirrorKeeper />}
    </>
  );
}

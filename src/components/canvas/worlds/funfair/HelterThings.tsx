"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { HELTER } from "@/game/world/funfair/layout";
import { BASKET, helterPoint } from "@/game/world/funfair/rides";
import { propMaterial } from "../../lib/materials";
import { fairView } from "./fairView";
import { buildBasket } from "./landmarks";
import { basketAt, buildMat, matAt } from "./riding";

/** From further away than this neither of them can be made out. */
const SEEN = 55;
const MIDDLE = helterPoint(0, BASKET.inside);

/** What moves at the helter-skelter: the basket that goes up inside the tower, and the mat that comes down the slide. */
export function HelterThings() {
  const shapes = useMemo(() => ({ basket: buildBasket(), mat: buildMat() }), []);
  useEffect(
    () => () => {
      shapes.basket.dispose();
      shapes.mat.dispose();
    },
    [shapes],
  );
  const both = useRef<THREE.Group>(null);
  const basket = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    if (!both.current || !basket.current || !mat.current) return;
    both.current.visible = Math.hypot(camera.position.x - HELTER.x, camera.position.z - HELTER.z) < SEEN;
    if (!both.current.visible) return;
    basket.current.position.y = HELTER.y + basketAt(fairView.helter, runtime.time);
    matAt(fairView.helter, runtime.time, mat.current.matrix);
    mat.current.matrixWorldNeedsUpdate = true;
  });
  return (
    <group ref={both}>
      <mesh ref={basket} geometry={shapes.basket} material={propMaterial} position={[MIDDLE.x, HELTER.y, MIDDLE.z]} rotation={[0, HELTER.yaw, 0]} castShadow receiveShadow />
      <mesh ref={mat} geometry={shapes.mat} material={propMaterial} matrixAutoUpdate={false} receiveShadow />
    </group>
  );
}

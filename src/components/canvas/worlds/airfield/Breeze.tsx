"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { BIG_FAN, WINDSOCK } from "@/game/world/airfield/layout";
import { propMaterial, signMaterial } from "../../lib/materials";
import { buildBlades, buildPerches, buildPetal, buildSock, buildStroke, FAN, GUST_BOUNDS, PETALS, SOCK_AT, sockAt, WIND, windAt } from "./wind";

/** For children who ask their device for less motion, the wind blows at a third of its pace. */
const lessMotion = typeof window !== "undefined" && "matchMedia" in window ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
const windTime = () => runtime.time * (lessMotion?.matches ? 0.33 : 1);

const spot = new THREE.Object3D();
const tint = new THREE.Color();

/** The wind over the fan: strokes and petals that go up and up in it, each kind drawn in one go. */
function Wind() {
  const [stroke, petal] = useMemo(() => [buildStroke(), buildPetal()], []);
  useEffect(
    () => () => {
      stroke.dispose();
      petal.dispose();
    },
    [stroke, petal],
  );
  const strokes = useRef<THREE.InstancedMesh>(null);
  const petals = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    for (const mesh of [strokes.current, petals.current]) if (mesh) mesh.boundingSphere = GUST_BOUNDS.clone();
    for (let i = 0; i < WIND.petals; i++) petals.current?.setColorAt(i, tint.set(PETALS[i % PETALS.length]));
  }, []);

  useFrame(() => {
    const time = windTime();
    for (let i = 0; i < WIND.strokes + WIND.petals; i++) {
      const isStroke = i < WIND.strokes;
      const mesh = isStroke ? strokes.current : petals.current;
      if (!mesh) continue;
      const gust = windAt(i, time);
      spot.position.set(BIG_FAN.x + gust.x, BIG_FAN.y + gust.y, BIG_FAN.z + gust.z);
      // The petals tumble as they go.
      if (isStroke) spot.rotation.set(0, gust.yaw, 0);
      else spot.rotation.set(gust.yaw * 5, gust.yaw * 2, i);
      // A stroke that begins or ends is short, not small.
      if (isStroke) spot.scale.set(1, Math.max(0.001, gust.size), 1);
      else spot.scale.setScalar(Math.max(0.001, gust.size));
      spot.updateMatrix();
      mesh.setMatrixAt(isStroke ? i : i - WIND.strokes, spot.matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <instancedMesh ref={strokes} args={[stroke, signMaterial, WIND.strokes]} />
      <instancedMesh ref={petals} args={[petal, signMaterial, WIND.petals]} />
    </>
  );
}

/**
 * What moves in the wind at Skylark Airfield: the blades of the Big Fan, the
 * strokes and petals that show how it blows, the three clouds beside it that
 * hold Milo, and the windsock by the runway. The frame of the fan and the pole
 * of the windsock are drawn with the buildings.
 */
export function Breeze() {
  const [blades, perches, sock] = useMemo(() => [buildBlades(), buildPerches(), buildSock()], []);
  useEffect(
    () => () => {
      for (const geometry of [blades, perches, sock]) geometry.dispose();
    },
    [blades, perches, sock],
  );
  const turning = useRef<THREE.Mesh>(null);
  const swinging = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const time = windTime();
    if (turning.current) turning.current.rotation.y = -time * FAN.turning;
    const { yaw, droop } = sockAt(time);
    // It turns about its pole first, and then hangs down the way it looks.
    swinging.current?.rotation.set(droop, yaw, 0, "YXZ");
  });

  return (
    <>
      <mesh ref={turning} geometry={blades} material={propMaterial} position={[BIG_FAN.x, BIG_FAN.y, BIG_FAN.z]} receiveShadow />
      <Wind />
      <mesh geometry={perches} material={propMaterial} />
      <mesh ref={swinging} geometry={sock} material={propMaterial} position={[WINDSOCK.x + SOCK_AT[0], WINDSOCK.y + SOCK_AT[1], WINDSOCK.z + SOCK_AT[2]]} castShadow />
    </>
  );
}

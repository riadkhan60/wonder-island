"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { useWorldLook } from "../lib/sceneWorld";
import { useQuality } from "../lib/useQuality";
import { SUN_DIRECTION } from "./Sky";

/** Half the width of the square patch of world that receives real shadows. */
const SHADOW_EXTENT = 38;
const SUN_DISTANCE = 80;

// The shadow camera's own sideways and upward axes, used to move it in whole texels.
const lightRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN_DIRECTION).normalize();
const lightUp = new THREE.Vector3().crossVectors(SUN_DIRECTION, lightRight).normalize();
const focus = new THREE.Vector3();
const forward = new THREE.Vector3();

/**
 * Sunshine and soft sky light. The shadow map is small and follows the
 * player, which keeps shadows crisp near Milo and cheap everywhere else.
 * Without `shadows` there is none, whatever the setting.
 */
export function Lights({ shadows = true }: { shadows?: boolean }) {
  const quality = useQuality();
  const { light } = useWorldLook();
  const sun = useRef<THREE.DirectionalLight>(null);
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    const light = sun.current;
    if (!light) return;
    const shadow = light.shadow;
    shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
    // A new size needs a fresh shadow map.
    shadow.map?.dispose();
    shadow.map = null;
    const frustum = shadow.camera;
    frustum.left = -SHADOW_EXTENT;
    frustum.right = SHADOW_EXTENT;
    frustum.top = SHADOW_EXTENT;
    frustum.bottom = -SHADOW_EXTENT;
    frustum.near = 1;
    frustum.far = SUN_DISTANCE * 2;
    frustum.updateProjectionMatrix();
    shadow.bias = -0.0005;
    // So far from its own surface a spot asks for shadow: any less, and walls the sun only grazes are covered in fine dots.
    shadow.normalBias = 0.2;
    shadow.radius = 3;
  }, [quality.shadowMapSize]);

  useFrame(() => {
    const light = sun.current;
    if (!light) return;
    // Centre the shadows a little ahead of the player, where the camera is looking.
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() > 1e-6) forward.normalize();
    focus.set(runtime.view.x, runtime.view.y, runtime.view.z).addScaledVector(forward, 12);

    // Move in whole shadow texels so shadow edges never shimmer as Milo walks.
    const texel = (SHADOW_EXTENT * 2) / quality.shadowMapSize;
    const alongRight = focus.dot(lightRight);
    const alongUp = focus.dot(lightUp);
    focus.addScaledVector(lightRight, Math.round(alongRight / texel) * texel - alongRight);
    focus.addScaledVector(lightUp, Math.round(alongUp / texel) * texel - alongUp);

    light.target.position.copy(focus);
    light.target.updateMatrixWorld();
    light.position.copy(focus).addScaledVector(SUN_DIRECTION, SUN_DISTANCE);
  });

  return (
    <>
      <hemisphereLight args={[light.skyBounce, light.groundBounce, light.bounceStrength]} />
      <directionalLight ref={sun} color={light.sun} intensity={light.sunStrength} castShadow={shadows && quality.shadows} />
    </>
  );
}

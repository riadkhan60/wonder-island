"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { useWorldLook } from "../lib/sceneWorld";
import { useQuality } from "../lib/useQuality";
import { useUpgrades } from "../lib/useUpgrades";
import { ShadeTops } from "../upgrades/shadeTops";
import { SUN_DIRECTION } from "./Sky";
import { sunPicture } from "./sunPicture";
import { shadowDot, SUN_SHADOW } from "./sunShadow";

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
  const { softShadows } = useUpgrades();
  const softer = softShadows > 0;
  const tops = useRef<ShadeTops | null>(null);
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    const light = sun.current;
    if (!light) return;
    const shadow = light.shadow;
    shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
    // Another size or another kind needs a fresh shadow map. Where there is none, three makes one.
    shadow.map?.dispose();
    shadow.map = softer ? sunPicture(quality.shadowMapSize) : null;
    const frustum = shadow.camera;
    const { extent, bias, normalBias, radius, distance, near } = SUN_SHADOW;
    frustum.left = -extent;
    frustum.right = extent;
    frustum.top = extent;
    frustum.bottom = -extent;
    frustum.near = near;
    frustum.far = distance * 2;
    frustum.updateProjectionMatrix();
    shadow.bias = bias;
    shadow.normalBias = normalBias;
    shadow.radius = radius;
  }, [quality.shadowMapSize, softer]);

  // On High the edge of a shade is softer the higher up the thing is that throws it.
  useEffect(() => {
    if (softShadows < 2) return;
    const made = new ShadeTops();
    tops.current = made;
    return () => {
      tops.current = null;
      made.dispose();
    };
  }, [softShadows]);

  useFrame(({ gl }) => {
    const light = sun.current;
    if (!light) return;
    // Centre the shadows a little ahead of the player, where the camera is looking.
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() > 1e-6) forward.normalize();
    focus.set(runtime.view.x, runtime.view.y, runtime.view.z).addScaledVector(forward, 12);

    // Move in whole dots of the shadows' picture, so that their edges never shimmer as Milo walks.
    const texel = shadowDot(quality.shadowMapSize);
    const alongRight = focus.dot(lightRight);
    const alongUp = focus.dot(lightUp);
    const right = Math.round(alongRight / texel);
    const up = Math.round(alongUp / texel);
    focus.addScaledVector(lightRight, right * texel - alongRight);
    focus.addScaledVector(lightUp, up * texel - alongUp);

    light.target.position.copy(focus);
    light.target.updateMatrixWorld();
    light.position.copy(focus).addScaledVector(SUN_DIRECTION, SUN_SHADOW.distance);
    tops.current?.follow(gl, light.shadow.map, right, up, focus.dot(SUN_DIRECTION));
  });

  return (
    <>
      <hemisphereLight args={[light.skyBounce, light.groundBounce, light.bounceStrength]} />
      <directionalLight ref={sun} color={light.sun} intensity={light.sunStrength} castShadow={shadows && quality.shadows} />
    </>
  );
}

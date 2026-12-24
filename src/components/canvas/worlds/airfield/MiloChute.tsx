"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import { clamp, dampAngle } from "@/game/core/math";
import { runtime } from "@/game/state/runtime";
import { lessMotion } from "../../camera/CameraRig";
import { solidMaterial } from "../../lib/materials";
import { buildParachute, newUmbrella, openUmbrella, parachuteAt } from "./parachute";

/** Faster than this, in metres a second, he does not drift: he has been put somewhere else. */
const DRIFTS = 20;
/** He turns to where he goes as quickly as this, and his parachute with him. */
const TURNS = 16;

/** Milo's parachute over him, from the moment it opens till it has folded up again after he is down. */
export function MiloChute() {
  const geometry = useMemo(() => buildParachute(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const mesh = useRef<THREE.Mesh>(null);
  /** How far open it is and how it leans, and where he was when the scenery's clock last moved: it hangs still while the game is paused. */
  const held = useRef({ umbrella: newUmbrella(), at: 0, x: 0, z: 0, yaw: runtime.player.yaw });

  useFrame(() => {
    const h = held.current;
    const { x, y, z } = runtime.view;
    const { yaw, chute } = runtime.player;
    const dt = clamp(runtime.time - h.at, 0, 0.1);
    h.at = runtime.time;
    if (dt > 0) {
      let [vx, vz] = [(x - h.x) / dt, (z - h.z) / dt];
      if (Math.hypot(vx, vz) > DRIFTS) vx = vz = 0;
      openUmbrella(h.umbrella, { vx, vz, chute }, dt);
      h.yaw = dampAngle(h.yaw, yaw, TURNS, dt);
      h.x = x;
      h.z = z;
    }
    if (!mesh.current) return;
    mesh.current.visible = h.umbrella.open > 0;
    if (mesh.current.visible) parachuteAt(h.umbrella, { x, y, z, yaw: h.yaw }, runtime.time, lessMotion?.matches ?? false, mesh.current.matrix);
  });

  return <mesh name="Milo's parachute" ref={mesh} geometry={geometry} material={solidMaterial} matrixAutoUpdate={false} frustumCulled={false} visible={false} castShadow />;
}

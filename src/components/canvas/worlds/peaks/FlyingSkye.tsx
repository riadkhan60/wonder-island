"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";
import { expDamp } from "@/game/core/math";
import { useGameStore } from "@/game/state/gameStore";
import { solidMaterial } from "../../lib/materials";
import { actionView } from "./actionView";
import { applyLegs, applyScarf, applyWing, flapAt, flapEffort, getSkyeAir, newWingPose, scarfWave, wingBeat, wingPose } from "./skye";

/** How quickly her wingbeat follows how she flies, a rate per second, so it eases from a glide to a hover and back. */
const EFFORT_SETTLE = 3;

/**
 * Skye flying Milo about: drawn where the flight has her this frame (the
 * action games put her there before Milo is carried, so he sits right on her
 * back), beating her wings as hard as she is working, her feet tucked up and
 * her scarf fluttering. Hidden the rest of the time, while she stands in her
 * nest as a friend.
 */
export function FlyingSkye() {
  const model = getSkyeAir();
  const root = useRef<THREE.Group>(null);
  /** Her wing on her +x side (her left) and its mirror image on her right. */
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const legs = useRef<THREE.Group>(null);
  const scarf = useRef<THREE.Group>(null);
  const held = useRef({
    pose: newWingPose(),
    /** Where she was drawn last frame, to see how fast she goes. */
    seen: false,
    x: 0,
    y: 0,
    z: 0,
    effort: 1,
    /** How far into a wingbeat she is, in radians, and her scarf's own clock. */
    beat: 0,
    flutter: 0,
    speed: 0,
  });

  useFrame((_, rawDelta) => {
    const group = root.current;
    if (!group || !left.current || !right.current || !legs.current || !scarf.current) return;
    const skye = actionView.skye;
    const h = held.current;
    group.visible = skye !== null;
    if (!skye) {
      h.seen = false;
      return;
    }
    const dt = useGameStore.getState().phase === "playing" ? Math.min(rawDelta, 0.1) : 0;

    // How hard she works: hardest rising from her nest or hovering while a child chooses, least gliding down.
    if (h.seen && dt > 0) {
      const along = Math.hypot(skye.x - h.x, skye.z - h.z) / dt;
      const up = (skye.y - h.y) / dt;
      h.effort = expDamp(h.effort, flapEffort(along, up), EFFORT_SETTLE, dt);
      h.speed = expDamp(h.speed, Math.hypot(along, up), EFFORT_SETTLE, dt);
    }
    h.seen = true;
    h.x = skye.x;
    h.y = skye.y;
    h.z = skye.z;
    h.beat = (h.beat + 2 * Math.PI * wingBeat(h.effort).rate * dt) % (2 * Math.PI);
    h.flutter += dt;

    group.position.set(skye.x, skye.y, skye.z);
    group.rotation.set(skye.pitch, skye.yaw, skye.roll, "YXZ");
    const pose = wingPose(skye.spread, flapAt(h.effort, h.beat), h.pose);
    applyWing(left.current, 1, pose);
    applyWing(right.current, -1, pose);
    applyLegs(legs.current, skye.spread);
    applyScarf(scarf.current, scarfWave(h.flutter, h.speed));
  });

  return (
    <group ref={root} visible={false}>
      <mesh geometry={model.body} material={solidMaterial} castShadow />
      <group ref={left}>
        <mesh geometry={model.wing} material={solidMaterial} castShadow />
      </group>
      <group ref={right}>
        <mesh geometry={model.wing} material={solidMaterial} castShadow />
      </group>
      <group ref={legs}>
        <mesh geometry={model.legs} material={solidMaterial} castShadow />
      </group>
      <group ref={scarf}>
        <mesh geometry={model.scarf} material={solidMaterial} castShadow />
      </group>
    </group>
  );
}

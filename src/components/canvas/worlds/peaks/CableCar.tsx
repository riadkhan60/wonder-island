"use client";

import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { cableStopNear, type CableRide } from "@/game/logic/cableRide";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { CABIN_HANGER, CABLE_CAR } from "@/game/world/peaks/courses";
import { CABLE_STATIONS, CABLE_TOWERS } from "@/game/world/peaks/layout";
import { propMaterial } from "../../lib/materials";
import { buildRopes, cableCar, cabinPoses, LINE_YAW, STATION_RISE, STATION_YAW, TOWER_HEIGHTS, type CabinPose } from "./cable";
import { buildCabin, buildCabinGrip, buildCableStation, buildCableTower } from "./models";

/** How far everything solid reaches down into the ground. */
const FOOT = 0.3;
/** A station is solid all through, out to its posts and up to its roof, so Milo never walks into a waiting cabin. */
const STATION_SOLID = { halfWidth: 2.3, halfDepth: 1.5, height: 4.2 } as const;
/** Each tower's mast, for Milo to walk round. */
const TOWER_SOLID = { radius: 0.6, height: 6 } as const;

const STATIONS = [
  { spec: CABLE_STATIONS[0], yaw: STATION_YAW.bottom, rise: STATION_RISE.bottom },
  { spec: CABLE_STATIONS[1], yaw: STATION_YAW.top, rise: STATION_RISE.top },
] as const;

/** The two stations, the two towers and the ropes between them: they never move. */
function Line() {
  const geometries = useMemo(
    () => ({
      stations: STATIONS.map((station) => buildCableStation(station.rise)),
      towers: TOWER_HEIGHTS.map((height) => buildCableTower(height)),
      ropes: buildRopes(),
    }),
    [],
  );
  useEffect(
    () => () => {
      geometries.stations.forEach((geometry) => geometry.dispose());
      geometries.towers.forEach((geometry) => geometry.dispose());
      geometries.ropes.dispose();
    },
    [geometries],
  );
  const { halfWidth, halfDepth, height } = STATION_SOLID;
  return (
    <>
      {STATIONS.map(({ spec, yaw }, i) => (
        <RigidBody key={`station-${i}`} type="fixed" colliders={false} position={[spec.x, spec.y, spec.z]} rotation={[0, yaw, 0]}>
          <mesh geometry={geometries.stations[i]} material={propMaterial} castShadow receiveShadow />
          <CuboidCollider args={[halfWidth, (height + FOOT) / 2, halfDepth]} position={[0, (height - FOOT) / 2, 0]} />
        </RigidBody>
      ))}
      {CABLE_TOWERS.map((spec, i) => (
        <RigidBody key={`tower-${i}`} type="fixed" colliders={false} position={[spec.x, spec.y, spec.z]} rotation={[0, LINE_YAW, 0]}>
          <mesh geometry={geometries.towers[i]} material={propMaterial} castShadow receiveShadow />
          <CylinderCollider args={[(TOWER_SOLID.height + FOOT) / 2, TOWER_SOLID.radius]} position={[0, (TOWER_SOLID.height - FOOT) / 2, 0]} />
        </RigidBody>
      ))}
      <mesh geometry={geometries.ropes} material={propMaterial} castShadow />
    </>
  );
}

/** Puts a cabin and its grip where a pose says. */
function pose(cabin: THREE.Group | null, grip: THREE.Object3D | null, where: CabinPose) {
  if (!cabin || !grip) return;
  cabin.position.set(where.x, where.y, where.z);
  cabin.rotation.y = where.yaw;
  // The grip turns with its cabin, then tips to lie along the rope.
  grip.rotation.x = where.pitch;
}

/**
 * The cable car: two red cabins, one on each rope. One waits in each station
 * until Milo rides; then his climbs or sinks along the line, the other going
 * the opposite way, and they pass halfway. When he gets out at the other end
 * the cabins have swapped stations. Here too the scene notices Milo standing
 * at a stop, so he can get in, and ends each ride when his cabin docks.
 */
export function CableCar() {
  const geometries = useMemo(() => ({ cabin: buildCabin(), grip: buildCabinGrip() }), []);
  useEffect(
    () => () => {
      geometries.cabin.dispose();
      geometries.grip.dispose();
    },
    [geometries],
  );
  const cabins = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const grips = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  /** The ride last seen, to notice the moment it ends. */
  const lastRide = useRef<CableRide | null>(null);

  // A fresh mountain starts with the first rope's cabin at the bottom.
  useEffect(() => {
    cableCar.bottomSide = 1;
    return () => useGameStore.getState().setNearCable(null);
  }, []);

  useFrame(() => {
    const game = useGameStore.getState();
    const t = runtime.time;
    game.tickRide(t);
    const { ride } = useGameStore.getState();
    // Each ride swaps the cabins over: the one that was at the bottom is now at the top.
    if (lastRide.current && !ride) cableCar.bottomSide = cableCar.bottomSide > 0 ? -1 : 1;
    lastRide.current = ride;

    game.setNearCable(game.phase === "playing" && !ride ? cableStopNear(runtime.player, CABLE_CAR) : null);

    const [plus, minus] = cabinPoses(ride, cableCar.bottomSide, t);
    pose(cabins[0].current, grips[0].current, plus);
    pose(cabins[1].current, grips[1].current, minus);
  });

  return (
    <>
      <Line />
      {[0, 1].map((i) => (
        <group key={i} ref={cabins[i]}>
          <mesh geometry={geometries.cabin} material={propMaterial} castShadow receiveShadow />
          <mesh ref={grips[i]} geometry={geometries.grip} material={propMaterial} position={[0, CABIN_HANGER, 0]} castShadow />
        </group>
      ))}
    </>
  );
}

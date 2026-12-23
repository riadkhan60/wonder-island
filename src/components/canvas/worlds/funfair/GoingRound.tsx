"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { CAROUSEL, WHEEL, WINDMILL } from "@/game/world/funfair/layout";
import { CAROUSEL_RING, seatAt } from "@/game/world/funfair/rides";
import { propMaterial, sceneryMaterial } from "../../lib/materials";
import { fairView } from "./fairView";
import { glowMaterial } from "./glow";
import { WHEELWORK, buildSails } from "./landmarks";
import { useBuilt } from "./Props";
import { buildCabin, buildCarouselTop, buildGoose, buildPony, buildRim, CABIN_TINTS, cabinAt, RIDER_TINTS } from "./turning";

const matrix = new THREE.Matrix4();
const tint = new THREE.Color();
/** Where the windmill's sails are pinned to it: how high, and how far to its front. How fast they go round, in radians a second. */
const SAILS = { up: 2.35, out: 0.95, speed: 0.32 } as const;

/** Gives each copy the colour that is its own. It is done once: the colours never change. */
function colour(mesh: THREE.InstancedMesh | null, tints: readonly string[]): void {
  if (!mesh) return;
  tints.forEach((hex, i) => mesh.setColorAt(i, tint.set(hex)));
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

/** All that the wheel's cabins ever fill. */
const HUNG = new THREE.Sphere(new THREE.Vector3(WHEEL.x, WHEEL.y + WHEELWORK.hub - 0.7, WHEEL.z), WHEELWORK.reach + 1.7);

/** The big wheel: its rim, and its four cabins, which hang from it and stay upright however far it has turned. */
function BigWheel() {
  const rim = useBuilt(buildRim);
  const cabin = useBuilt(buildCabin);
  const turning = useRef<THREE.Group>(null);
  const cabins = useRef<THREE.InstancedMesh>(null);
  const lights = useRef<THREE.InstancedMesh>(null);
  useEffect(() => colour(cabins.current, CABIN_TINTS), []);

  useFrame(() => {
    const [hung, lit] = [cabins.current, lights.current];
    if (!turning.current || !hung || !lit) return;
    const { turned } = fairView.wheel;
    turning.current.rotation.z = (-turned * Math.PI) / 2;
    for (let i = 0; i < CABIN_TINTS.length; i++) {
      const { x, y, z } = cabinAt(i, turned);
      matrix.makeTranslation(x, y, z);
      hung.setMatrixAt(i, matrix);
      lit.setMatrixAt(i, matrix);
    }
    hung.instanceMatrix.needsUpdate = true;
    lit.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <group ref={turning} position={[WHEEL.x, WHEEL.y + WHEELWORK.hub, WHEEL.z]}>
        <mesh geometry={rim.solid!} material={propMaterial} castShadow receiveShadow />
        <mesh geometry={rim.glow!} material={glowMaterial} />
      </group>
      <instancedMesh ref={cabins} args={[cabin.solid!, sceneryMaterial, CABIN_TINTS.length]} boundingSphere={HUNG} castShadow receiveShadow />
      <instancedMesh ref={lights} args={[cabin.glow!, glowMaterial, CABIN_TINTS.length]} boundingSphere={HUNG} />
    </>
  );
}

const KINDS = CAROUSEL_RING.seats / 2;
/** All that the carousel's animals ever fill, so that they are left out when it is out of sight. */
const RIDDEN = new THREE.Sphere(new THREE.Vector3(CAROUSEL.x, CAROUSEL.y + CAROUSEL_RING.back, CAROUSEL.z), CAROUSEL_RING.reach + 1.4);

/** The carousel: its floor, its middle and its roof go round together, and its ponies and geese go up and down on their poles, each in its own time. */
function Carousel() {
  const top = useBuilt(buildCarouselTop);
  const animals = useMemo(() => [buildPony(), buildGoose()], []);
  useEffect(() => () => animals.forEach((geometry) => geometry.dispose()), [animals]);
  const turning = useRef<THREE.Group>(null);
  const ponies = useRef<THREE.InstancedMesh>(null);
  const geese = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    colour(ponies.current, RIDER_TINTS.filter((_, i) => i % 2 === 0));
    colour(geese.current, RIDER_TINTS.filter((_, i) => i % 2 === 1));
  }, []);

  useFrame(() => {
    const meshes = [ponies.current, geese.current];
    if (!turning.current) return;
    turning.current.rotation.y = fairView.carousel;
    meshes.forEach((mesh, kind) => {
      if (!mesh) return;
      for (let i = 0; i < KINDS; i++) {
        const { x, y, z, yaw } = seatAt(i * 2 + kind, fairView.carousel, runtime.time);
        mesh.setMatrixAt(i, matrix.makeRotationY(yaw).setPosition(x, y, z));
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
  });

  return (
    <>
      <group ref={turning} position={[CAROUSEL.x, CAROUSEL.y, CAROUSEL.z]}>
        <mesh geometry={top.solid!} material={propMaterial} castShadow receiveShadow />
        <mesh geometry={top.glow!} material={glowMaterial} />
      </group>
      <instancedMesh ref={ponies} args={[animals[0], sceneryMaterial, KINDS]} boundingSphere={RIDDEN} castShadow receiveShadow />
      <instancedMesh ref={geese} args={[animals[1], sceneryMaterial, KINDS]} boundingSphere={RIDDEN} castShadow receiveShadow />
    </>
  );
}

/** The sails of the windmill on the golf green, going lazily round. */
function Sails() {
  const geometry = useMemo(() => buildSails(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const sails = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (sails.current) sails.current.rotation.z = -runtime.time * SAILS.speed;
  });
  return <mesh ref={sails} geometry={geometry} material={propMaterial} position={[WINDMILL.x, WINDMILL.y + SAILS.up, WINDMILL.z + SAILS.out]} castShadow />;
}

/** Everything big that goes round. How far the wheel and the carousel have turned is worked out before anything is drawn, by whatever runs the games and the rides. */
export function GoingRound() {
  return (
    <>
      <BigWheel />
      <Carousel />
      <Sails />
    </>
  );
}

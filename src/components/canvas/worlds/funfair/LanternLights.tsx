"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { getGlowTexture, propMaterial, sceneryMaterial, signMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { breath, buildFloat, buildPoles, buildStrings, fireflyAt, FIREFLIES, floatAt, FLOATS, HALOS } from "./lanterns";
import { FIREFLY, LAMP } from "./palette";
import { useBuilt } from "./Props";

/** How wide the soft light round a hanging lantern is, in metres, how strong it is, and how wide a firefly's is. */
const HALO = { wide: 1.7, bright: 0.42, firefly: 0.55 } as const;

const matrix = new THREE.Matrix4();
const tint = new THREE.Color();

/** Whether whoever plays has asked their device for less motion. */
const lessMotion = typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

/** A cloud of soft round lights, each always facing whoever looks. */
function newLights(size: number, opacity: number): THREE.PointsMaterial {
  const material = new THREE.PointsMaterial({
    map: getGlowTexture(),
    size,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  material.name = "lantern-halo";
  return material;
}

/** The strings with their paper lanterns, which breathe very slowly, and the soft light round each. */
function Strings() {
  const { solid, glow } = useBuilt(buildStrings);
  const paper = useMemo(() => {
    const material = signMaterial.clone();
    material.name = "paper-lantern";
    return material;
  }, []);
  const light = useMemo(() => newLights(HALO.wide, HALO.bright), []);
  const halos = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(HALOS.flatMap(({ x, y, z }) => [x, y, z]), 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(HALOS.flatMap(({ tone }) => tint.set(LAMP[tone][1]).toArray()), 3));
    return geometry;
  }, []);
  useEffect(
    () => () => {
      for (const thing of [paper, light, halos]) thing.dispose();
    },
    [paper, light, halos],
  );
  const lanterns = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>(null);
  const glows = useRef<THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>>(null);
  useFrame(() => {
    const now = breath(runtime.time, lessMotion?.matches ?? false);
    lanterns.current?.material.color.setScalar(now);
    if (glows.current) glows.current.material.opacity = HALO.bright * now;
  });
  return (
    <>
      <mesh geometry={solid!} material={propMaterial} castShadow />
      <mesh ref={lanterns} geometry={glow!} material={paper} />
      <points ref={glows} geometry={halos} material={light} />
    </>
  );
}

/** The paper lilies on the lake, each with its light. */
function Floats() {
  const { solid, glow } = useBuilt(buildFloat);
  const lilies = useRef<THREE.InstancedMesh>(null);
  const lights = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = lilies.current;
    if (!mesh) return;
    FLOATS.forEach((float, i) => mesh.setColorAt(i, tint.set(LAMP[float.tone][1])));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);
  useFrame(() => {
    const [flowers, lit] = [lilies.current, lights.current];
    if (!flowers || !lit) return;
    for (let i = 0; i < FLOATS.length; i++) {
      const { x, y, z, yaw } = floatAt(i, runtime.time);
      matrix.makeRotationY(yaw).setPosition(x, y, z);
      flowers.setMatrixAt(i, matrix);
      lit.setMatrixAt(i, matrix);
    }
    flowers.instanceMatrix.needsUpdate = true;
    lit.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={lilies} args={[solid!, sceneryMaterial, FLOATS.length]} frustumCulled={false} />
      <instancedMesh ref={lights} args={[glow!, signMaterial, FLOATS.length]} frustumCulled={false} />
    </>
  );
}

/** The fireflies: little lights that drift about by the lake and under the old tree. */
function Fireflies() {
  const light = useMemo(() => newLights(HALO.firefly, 0.9), []);
  const cloud = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(FIREFLIES * 3), 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: FIREFLIES }, () => tint.set(FIREFLY).toArray()).flat(), 3));
    return geometry;
  }, []);
  useEffect(
    () => () => {
      light.dispose();
      cloud.dispose();
    },
    [light, cloud],
  );
  const points = useRef<THREE.Points>(null);
  useFrame(() => {
    const places = points.current?.geometry.getAttribute("position");
    if (!places) return;
    for (let i = 0; i < FIREFLIES; i++) {
      const { x, y, z } = fireflyAt(i, runtime.time);
      places.setXYZ(i, x, y, z);
    }
    places.needsUpdate = true;
  });
  return <points ref={points} geometry={cloud} material={light} frustumCulled={false} />;
}

/**
 * All that glows at Lantern Fair without standing on the ground: the lanterns
 * on their strings and poles, those that float on the lake, and the fireflies.
 * None of them lights anything else; on low graphics the fireflies stay away.
 */
export function LanternLights() {
  const { animatedNature } = useQuality();
  const poles = useBuilt(buildPoles);
  return (
    <>
      <mesh geometry={poles.solid!} material={propMaterial} castShadow receiveShadow />
      <Strings />
      <Floats />
      {animatedNature && <Fireflies />}
    </>
  );
}

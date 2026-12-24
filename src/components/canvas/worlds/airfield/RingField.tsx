"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { ringGuide } from "@/game/logic/ringRace";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { RINGS } from "@/game/world/airfield/courses";
import { lessMotion } from "../../camera/CameraRig";
import { spawnBurst } from "../../effects/particleBus";
import { sceneryMaterial, shadeTexture, signMaterial } from "../../lib/materials";
import { frameStep, gameOn, GOLD, haloPulse } from "../canyon/inPlay";
import { airfieldView } from "./airfieldView";
import { RING } from "./palette";
import { arrowUp, buildArrow, buildRing, hoopLight, HOOP_LIGHT, newPointer, pointTo, ringArrow, ringLit, ringPlace, ringPop } from "./rings";

/** As many rings as hang on the longest course, but for the one over the line. */
const MOST = Math.max(...RINGS.map((rings) => rings.length)) - 1;

/** So many bursts of sparkles go up round a ring that Milo flies through, of so many sparkles each. */
const SPARKLES = { round: 8, each: 4 } as const;

/** As he comes up to a ring the light round it goes, from the second of these distances to the first: it would fill his whole picture. */
const NEAR = { gone: 5, whole: 24 } as const;

const matrix = new THREE.Matrix4();
const colour = new THREE.Color();
const white = new THREE.Color("#ffffff");
/** Brighter than the light that falls on it: it is as gold on the side where the sun is not. */
const gold = new THREE.Color(RING.gold).multiplyScalar(1.4);
const spot = new THREE.Vector3();

/**
 * The rings of the course while the Ring Race is on: the next one gold, with a
 * soft light round it, and the one after it a little. The ring that Milo flies
 * through springs open, and gold sparkles go up all round it. And the arrow
 * that shows a child the way who needs help or has flown off.
 */
export function RingField() {
  const made = useMemo(() => ({ ring: buildRing(false), line: buildRing(true), light: new THREE.PlaneGeometry(2 * HOOP_LIGHT, 2 * HOOP_LIGHT), arrow: buildArrow() }), []);
  const light = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({ map: shadeTexture(hoopLight, 128), color: RING.light, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    material.name = "light round a ring";
    return material;
  }, []);
  useEffect(() => () => Object.values(made).forEach((geometry) => geometry.dispose()), [made]);
  useEffect(
    () => () => {
      light.map?.dispose();
      light.dispose();
    },
    [light],
  );

  const root = useRef<THREE.Group>(null);
  const rings = useRef<THREE.InstancedMesh>(null);
  const line = useRef<THREE.InstancedMesh>(null);
  const glow = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>(null);
  const arrow = useRef<THREE.Mesh>(null);
  const held = useRef({ popped: -1, at: -Infinity, pointer: newPointer(), pointing: false });

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "zooming" || activity.event.type !== "ring") return;
        const race = gameOn("zooming");
        if (!race) return;
        const rings = RINGS[race.round - 1];
        // The rules have gone on to the next by now.
        const which = (race.next + rings.length - 1) % rings.length;
        Object.assign(held.current, { popped: which, at: runtime.time });
        ringPlace(rings[which], which, runtime.time, 0, matrix, true);
        for (let i = 0; i < SPARKLES.round; i++) {
          const angle = (i / SPARKLES.round) * Math.PI * 2;
          const { x, y, z } = spot.set(Math.cos(angle), Math.sin(angle), 0).multiplyScalar(-HOOP_LIGHT * 0.7).applyMatrix4(matrix);
          spawnBurst({ x, y, z, count: SPARKLES.each, colors: GOLD, speed: 2.4, lift: 0.6, gravity: 2.4, life: 0.8, size: 0.3 });
        }
      }),
    [],
  );

  useFrame(({ camera }, rawDelta) => {
    const race = gameOn("zooming");
    if (root.current) root.current.visible = race !== null;
    const h = held.current;
    if (!race) {
      h.popped = -1;
      h.pointing = false;
      return;
    }
    const now = runtime.time;
    const calm = lessMotion?.matches ?? false;
    const { bright, size } = haloPulse(calm ? 0 : now);
    if (glow.current) glow.current.visible = false;
    RINGS[race.round - 1].forEach((ring, which) => {
      const mesh = which === 0 ? line.current : rings.current;
      if (!mesh) return;
      const lit = ringLit(race, which);
      ringPlace(ring, which, now, which === h.popped ? ringPop(now - h.at) : 0, matrix, calm);
      mesh.setMatrixAt(Math.max(0, which - 1), matrix);
      mesh.setColorAt(Math.max(0, which - 1), colour.copy(white).lerp(gold, lit));
      if (lit === 1 && glow.current) {
        glow.current.visible = true;
        glow.current.position.setFromMatrixPosition(matrix);
        glow.current.quaternion.setFromRotationMatrix(matrix);
        glow.current.scale.setScalar(size);
        glow.current.material.opacity = bright * smoothstep(NEAR.gone, NEAR.whole, camera.position.distanceTo(glow.current.position));
      }
    });
    for (const [mesh, count] of [[line.current, 1], [rings.current, RINGS[race.round - 1].length - 1]] as const) {
      if (!mesh) continue;
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    const showing = arrowUp(race);
    if (arrow.current) {
      arrow.current.visible = showing;
      if (showing) {
        pointTo(h.pointer, race.plane, ringGuide(race), airfieldView.heading, frameStep(rawDelta), !h.pointing);
        ringArrow(h.pointer, race.plane, airfieldView.heading, now, calm, arrow.current.matrix);
      }
    }
    h.pointing = showing;
  });

  return (
    <group ref={root} name="ring race" visible={false}>
      <instancedMesh name="rings" ref={rings} args={[made.ring, sceneryMaterial, MOST]} frustumCulled={false} castShadow />
      <instancedMesh name="the ring over the line" ref={line} args={[made.line, sceneryMaterial, 1]} frustumCulled={false} castShadow />
      <mesh name="light round the next ring" ref={glow} geometry={made.light} material={light} visible={false} renderOrder={2} />
      <mesh name="the arrow to the next ring" ref={arrow} geometry={made.arrow} material={signMaterial} matrixAutoUpdate={false} visible={false} />
    </group>
  );
}

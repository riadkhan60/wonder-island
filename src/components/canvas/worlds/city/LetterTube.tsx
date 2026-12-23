"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CableRide } from "@/game/logic/cableRide";
import { tubeAt, tubeStopNear } from "@/game/logic/letterTube";
import { atTheWheel, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { propMaterial } from "../../lib/materials";
import { newCarry } from "../peaks/carry";
import { dampShot, newShot } from "../peaks/shots";
import { buildDomeGlass, buildTubeGlass, getCityGlass } from "./glass";
import { buildLetter, buildPod, carryInPod, letterAt, LETTERS, podHome, tubeShot } from "./letterRide";

/** Before the controller moves Milo, so that he is in the pod in the same picture as the pod is there. */
const BEFORE_THE_CONTROLLER = -60;

const spare = new THREE.Object3D();

/**
 * The letter tube: teal glass from the Letter House over the rooftops to the
 * balcony of the tower, with a round pod for Milo to ride in and letters going
 * up it when he does not; and the glass over the Glass Garden. The scene notices
 * him standing at either end, so that he can get in, carries him along with
 * the camera beside him, and ends the ride when the pod has come to rest.
 */
export function LetterTube() {
  const geometries = useMemo(() => ({ tube: buildTubeGlass(), dome: buildDomeGlass(), pod: buildPod(), letter: buildLetter() }), []);
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const pod = useRef<THREE.Mesh>(null);
  const letters = useRef<THREE.InstancedMesh>(null);
  const held = useRef({ carry: newCarry(), shot: newShot(), target: newShot(), ride: null as CableRide | null, stood: { x: 0, y: 0, z: 0, yaw: 0 } });

  useEffect(
    () => () => {
      useGameStore.getState().setNearCable(null);
      runtime.carry = null;
      runtime.shot = null;
    },
    [],
  );

  useFrame(({ size }, delta) => {
    const h = held.current;
    const now = runtime.time;
    useGameStore.getState().tickRide(now);
    const game = useGameStore.getState();
    const { ride } = game;
    const onFoot = game.phase === "playing" && !ride && !game.activity && !atTheWheel(game);
    game.setNearCable(onFoot ? tubeStopNear(runtime.player) : null);

    if (ride) {
      if (h.ride !== ride) {
        const { x, y, z, yaw } = runtime.player;
        h.stood = { x, y, z, yaw };
      }
      runtime.carry = carryInPod(ride, now, h.stood, h.carry);
      tubeShot(ride, now, size.width / Math.max(1, size.height), h.target);
      runtime.shot = dampShot(h.shot, h.target, game.phase === "playing" ? Math.min(delta, 0.1) : 0, h.ride !== ride);
    } else if (h.ride) {
      runtime.carry = null;
      runtime.shot = null;
    }
    h.ride = ride;

    const at = ride ? tubeAt(ride, now) : podHome(runtime.player);
    pod.current?.position.set(at.x, at.y, at.z);
    pod.current?.rotation.set(0, at.yaw, 0);
    // No letters go with him: he would run into them.
    if (letters.current) {
      letters.current.visible = !ride;
      for (let i = 0; !ride && i < LETTERS; i++) {
        letterAt(i, now, spare);
        spare.updateMatrix();
        letters.current.setMatrixAt(i, spare.matrix);
      }
      letters.current.instanceMatrix.needsUpdate = true;
    }
  }, BEFORE_THE_CONTROLLER);

  const glass = getCityGlass();
  return (
    <>
      <mesh ref={pod} geometry={geometries.pod} material={propMaterial} castShadow receiveShadow />
      <instancedMesh ref={letters} args={[geometries.letter, propMaterial, LETTERS]} frustumCulled={false} />
      <mesh geometry={geometries.tube} material={glass} renderOrder={2} />
      <mesh geometry={geometries.dome} material={glass} renderOrder={2} />
    </>
  );
}

"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { WORLD } from "@/game/world/airfield/config";
import { CONTINENT_IDS } from "@/game/world/airfield/continents";
import { HEDGE_ANIMALS } from "@/game/world/airfield/layout";
import { lessMotion } from "../../camera/CameraRig";
import { spawnBurst } from "../../effects/particleBus";
import { propMaterial, sceneryMaterial, signMaterial, solidMaterial } from "../../lib/materials";
import { useSceneWorld } from "../../lib/sceneWorld";
import { CONFETTI, frameStep, gameOn, haloPulse } from "../canyon/inPlay";
import { airfieldView } from "./airfieldView";
import { popped } from "./coming";
import { buildLight, buildName, buildPlate, nameCard } from "./gardenMap";
import { MARK_FRAME, PAINT, SPRAY } from "./palette";
import { buildParachute } from "./parachute";
import { buildMark, buildPostParcel, buildRipple, buildRope, parcelChute, RIBBONS } from "./postPieces";
import { type PostBurst, PostShown } from "./postShown";
import { buildArrow } from "./rings";
import { smokeMaterial } from "./trail";

/** As many parcels as there ever are to see at once: two on the rope, one on its way down, and those that have come down. */
const MOST = 6;
/** How much bigger the arrow is than that of the Ring Race, which is seen from right behind her. */
const ARROW = 2.4;
/** What goes up in the air: a cheer over a parcel that is opened, a white puff where one goes, and water. */
const BURSTS: Readonly<Record<PostBurst["kind"], readonly Omit<Parameters<typeof spawnBurst>[0], "x" | "y" | "z">[]>> = {
  gift: [{ count: 30, colors: CONFETTI, speed: 8, lift: 4, gravity: 5, life: 1.2, size: 1.05 }],
  puff: [{ count: 14, colors: ["#ffffff", "#e3f1ff"], speed: 5, lift: 1.4, gravity: 2, life: 0.7, size: 1.5 }],
  splash: [
    { count: 18, colors: SPRAY, speed: 5, lift: 5, gravity: 11, life: 0.8, size: 1.1 },
    { count: 10, colors: ["#ffffff"], speed: 7, lift: 1, gravity: 4, life: 0.6, size: 1.2 },
  ],
};

const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const turn = new THREE.Quaternion();
const size = new THREE.Vector3();
const way = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const TINTS = RIBBONS.map((ribbon) => new THREE.Color(ribbon));
const WHITE = new THREE.Color(PAINT.white);
const LIT = new THREE.Color(MARK_FRAME.lit);

/** What of World Post is there while it is played. */
function Post() {
  const world = useSceneWorld();
  const shown = useMemo(() => new PostShown((x, z) => Math.max(WORLD.seaLevel, world.supportHeight(x, z))), [world]);
  const models = useMemo(
    () => ({ parcel: buildPostParcel(), rope: buildRope(), cloth: buildParachute(), mark: buildMark(), ripple: buildRipple(), arrow: buildArrow(), plate: buildPlate(), foam: smokeMaterial("ripple") }),
    [],
  );
  const lands = useMemo(() => CONTINENT_IDS.map((id) => ({ id, card: nameCard(id), name: buildName(id), light: buildLight(id), glow: smokeMaterial("lawn-light") })), []);

  const parcels = useRef<THREE.InstancedMesh>(null);
  const rope = useRef<THREE.Mesh>(null);
  const cloth = useRef<THREE.Mesh>(null);
  const mark = useRef<THREE.Mesh>(null);
  const ripple = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>(null);
  const arrow = useRef<THREE.Mesh>(null);
  const plates = useRef<THREE.InstancedMesh>(null);
  const names = useRef<(THREE.Mesh | null)[]>([]);
  const lights = useRef<(THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null)[]>([]);

  useEffect(() => () => Object.values(models).forEach((model) => model.dispose()), [models]);
  useEffect(() => () => lands.forEach(({ name, light, glow }) => [name, light, glow].forEach((each) => each.dispose())), [lands]);
  // The animals stand up again when the game is over.
  useEffect(() => () => void airfieldView.lying.fill(0), []);

  useFrame((_, rawDelta) => {
    const state = gameOn("posting");
    if (!state) return;
    const calm = lessMotion?.matches ?? false;
    shown.show(state, frameStep(rawDelta), calm);
    for (const { kind, x, y, z } of shown.bursts) for (const burst of BURSTS[kind]) spawnBurst({ x, y, z, ...burst });

    // --- The parcels, their rope and their parachute, and the mark under them. ---
    if (parcels.current) {
      const mesh = parcels.current;
      mesh.count = Math.min(MOST, shown.parcels.length);
      for (let i = 0; i < mesh.count; i++) {
        const { x, y, z, yaw, size: big, ribbon } = shown.parcels[i];
        mesh.setMatrixAt(i, matrix.compose(place.set(x, y, z), turn.setFromAxisAngle(UP, yaw), size.setScalar(big)));
        mesh.setColorAt(i, TINTS[ribbon]);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    if (rope.current) {
      rope.current.visible = shown.rope !== null;
      if (shown.rope) {
        const { x, z, from, to, toX, toZ } = shown.rope;
        const long = way.set(x - toX, from - to, z - toZ).length();
        rope.current.matrix.compose(place.set(toX, to, toZ), turn.setFromUnitVectors(UP, way.normalize()), size.set(1, long, 1));
      }
    }
    if (cloth.current) {
      cloth.current.visible = shown.chute !== null;
      if (shown.chute) parcelChute(shown.chute, shown.chute.yaw, shown.chute.open, runtime.time, cloth.current.matrix, calm);
    }
    if (mark.current) {
      mark.current.visible = shown.mark !== null;
      if (shown.mark) {
        mark.current.position.set(shown.mark.x, shown.mark.y, shown.mark.z);
        mark.current.scale.set(shown.mark.size, 1, shown.mark.size);
      }
    }
    if (ripple.current) {
      ripple.current.visible = shown.ripple !== null;
      if (shown.ripple) {
        const { x, z, far, strong } = shown.ripple;
        ripple.current.position.set(x, WORLD.seaLevel + 0.06, z);
        ripple.current.scale.set(far, 1, far);
        ripple.current.material.opacity = strong;
      }
    }
    if (arrow.current) {
      const { x, y, z, yaw, size: big } = shown.way;
      arrow.current.visible = big > 0;
      arrow.current.position.set(x, y, z);
      arrow.current.rotation.set(0, yaw, 0);
      arrow.current.scale.setScalar(ARROW * popped(big, calm));
    }

    // --- The garden: the plates and the animals on them, the names, and the lawns that light up. ---
    let laid = 0;
    HEDGE_ANIMALS.forEach(({ x, z }, i) => {
      airfieldView.lying[i] = shown.lying[i];
      // The plate is there before the animal lies on it.
      const big = Math.min(1, shown.lying[i] * 1.8);
      if (big > 0) plates.current?.setMatrixAt(laid++, matrix.compose(place.set(x, WORLD.seaLevel, z), turn.identity(), size.setScalar(big)));
    });
    if (plates.current) {
      plates.current.count = laid;
      plates.current.instanceMatrix.needsUpdate = true;
    }
    const pulse = haloPulse(calm ? 0 : runtime.time).bright;
    lands.forEach((_, i) => {
      const [name, light] = [names.current[i], lights.current[i]];
      if (name) {
        name.visible = shown.names[i] > 0;
        name.scale.setScalar(shown.names[i]);
      }
      if (!light) return;
      const { white, gold } = shown.lights[i];
      light.visible = white > 0 || gold > 0;
      light.material.color.lerpColors(WHITE, LIT, gold);
      light.material.opacity = Math.max(white, gold * pulse);
    });
  });

  return (
    <>
      <instancedMesh name="the plates the animals lie on" ref={plates} args={[models.plate, propMaterial, HEDGE_ANIMALS.length]} frustumCulled={false} receiveShadow />
      {lands.map(({ id, card, name, light, glow }, i) => (
        <group key={id} name={id}>
          <mesh name={`the light on ${id}`} ref={(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null) => void (lights.current[i] = mesh)} geometry={light} material={glow} renderOrder={2} visible={false} />
          <mesh name={`the name of ${id}`} ref={(mesh) => void (names.current[i] = mesh)} position={[card.x, WORLD.seaLevel, card.z]} geometry={name} material={signMaterial} visible={false} />
        </group>
      ))}
      <instancedMesh name="the parcels" ref={parcels} args={[models.parcel, sceneryMaterial, MOST]} frustumCulled={false} castShadow />
      <mesh name="the rope" ref={rope} geometry={models.rope} material={signMaterial} matrixAutoUpdate={false} frustumCulled={false} visible={false} />
      <mesh name="the parachute of a parcel" ref={cloth} geometry={models.cloth} material={solidMaterial} matrixAutoUpdate={false} frustumCulled={false} visible={false} castShadow />
      <mesh name="the mark under a parcel" ref={mark} geometry={models.mark} material={signMaterial} visible={false} />
      <mesh name="a ring on the water" ref={ripple} geometry={models.ripple} material={models.foam} renderOrder={2} visible={false} />
      <mesh name="the arrow to a lawn" ref={arrow} geometry={models.arrow} material={signMaterial} visible={false} />
    </>
  );
}

/** World Post, over the World Garden: the parcels under Buttercup, and the garden that answers them. It is there only while the game is on. */
export function PostGame() {
  const on = useGameStore((s) => s.activity?.game.id === "posting");
  return on && <Post />;
}

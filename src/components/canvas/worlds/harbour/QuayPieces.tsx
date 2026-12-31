"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { expDamp } from "@/game/core/math";
import { WARES } from "@/game/logic/harbourShop";
import { CATCH } from "@/game/logic/tallyCatch";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { sceneryMaterial } from "../../lib/materials";
import { boatPress, sharingOut } from "../boards";
import { buildBoatLength } from "./boats";
import { buildCatch, buildCoin, buildCoinTray, buildEndPole, buildLine, buildMark, buildPointer, buildPriceBoard, buildUnit, buildWare, COIN_VALUES, standingText } from "./gamePieces";
import { buildBoardAtRest } from "./idleBoard";
import { PAINT } from "./palette";
import { isQuayGame, mostOf, quayThings, SHARE_WATER, type Thing, type ThingKind } from "./quayKit";

/** How to make each kind of thing. */
const MODELS: readonly (readonly [ThingKind, () => THREE.BufferGeometry])[] = [
  ...COIN_VALUES.map((value) => [`coin-${value}`, () => buildCoin(value)] as const),
  ...WARES.map((ware) => [`ware-${ware}`, () => buildWare(ware)] as const),
  ...Array.from({ length: 10 }, (_, digit) => [`digit-${digit}`, () => standingText(String(digit), 1, PAINT.navy)] as const),
  ["price", buildPriceBoard],
  ["tray", buildCoinTray],
  ["crate", () => buildUnit("crate")],
  ["box", () => buildUnit("box")],
  ...(["bow", "middle", "stern"] as const).map((which) => [which, () => buildBoatLength(which)] as const),
  ["pole", buildEndPole],
  ["line", buildLine],
  ["mark", buildMark],
  ...CATCH.map((item) => [item, () => buildCatch(item)] as const),
  ["pointer", buildPointer],
];

/** Whether there are crates to share out in the boats just now, at Fair Shares. */
function sharing(): boolean {
  const { activity, phase } = useGameStore.getState();
  return phase === "playing" && activity?.game.id === "sharing" && sharingOut(activity.game.state);
}

/** How quickly a thing glides to where it belongs, and grows to its size, as rates per second. */
const GLIDE = 11;

interface Shown {
  x: number;
  y: number;
  z: number;
  size: number;
  /** The last frame it was wanted in. */
  seen: number;
}

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, "YXZ");
const scale = new THREE.Vector3();
const tint = new THREE.Color();

/**
 * Everything the four games on the quay are played with. Where each thing
 * belongs is worked out from the game (see `quayThings`); here each one glides
 * there from where it was, and every kind is drawn in one go. Nothing is
 * drawn, and nothing costs anything, while no such game is on, but for a few
 * pictures and marks on Flora's board, which would be a bare wall without them.
 */
export function QuayPieces() {
  const kinds = useMemo(() => MODELS.map(([kind, build]) => ({ kind, geometry: build(), most: mostOf(kind) })), []);
  useEffect(() => () => kinds.forEach(({ geometry }) => geometry.dispose()), [kinds]);
  const atRest = useMemo(() => buildBoardAtRest(), []);
  useEffect(() => () => atRest.dispose(), [atRest]);
  const resting = useRef<THREE.Mesh>(null);
  const group = useRef<THREE.Group>(null);
  const meshes = useRef(new Map<ThingKind, THREE.InstancedMesh>());
  const held = useRef({ shown: new Map<string, Shown>(), things: [] as Thing[], of: null as unknown, frame: 0, id: "" });

  useFrame(({ camera }, rawDelta) => {
    const h = held.current;
    if (!group.current) return;
    const game = useGameStore.getState().activity?.game;
    const quay = game && isQuayGame(game) ? game : null;
    group.current.visible = quay !== null;
    if (resting.current) resting.current.visible = quay?.id !== "tallying";
    if (!quay) {
      h.shown.clear();
      h.of = null;
      return;
    }
    if (h.id !== quay.id) h.shown.clear();
    h.id = quay.id;
    if (h.of !== quay.state) {
      h.of = quay.state;
      h.things = quayThings(quay);
    }
    h.frame++;
    const dt = Math.min(rawDelta, 0.1);
    for (const mesh of meshes.current.values()) mesh.count = 0;
    for (const thing of h.things) {
      const mesh = meshes.current.get(thing.kind);
      if (!mesh || mesh.count >= mostOf(thing.kind)) continue;
      let on = h.shown.get(thing.key);
      if (!on) {
        const from = thing.from ?? thing;
        on = { x: from.x, y: from.y, z: from.z, size: 0, seen: 0 };
        h.shown.set(thing.key, on);
      }
      on.x = expDamp(on.x, thing.x, GLIDE, dt);
      on.y = expDamp(on.y, thing.y, GLIDE, dt);
      on.z = expDamp(on.z, thing.z, GLIDE, dt);
      on.size = expDamp(on.size, thing.size ?? 1, GLIDE, dt);
      on.seen = h.frame;
      const pointing = thing.kind === "pointer";
      const yaw = pointing ? Math.atan2(camera.position.x - on.x, camera.position.z - on.z) : (thing.yaw ?? 0);
      const bob = pointing ? Math.sin(runtime.time * 3.4) * 0.08 : 0;
      matrix.compose(position.set(on.x, on.y + bob, on.z), quaternion.setFromEuler(euler.set(thing.tip ?? 0, yaw, thing.lean ?? 0)), scale.set(on.size, on.size, on.size * (thing.long ?? 1)));
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.setColorAt(mesh.count, tint.set(thing.colour ?? "#ffffff"));
      mesh.count++;
    }
    for (const [key, on] of h.shown) if (on.seen !== h.frame) h.shown.delete(key);
    for (const mesh of meshes.current.values()) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <>
      <mesh ref={resting} name="Flora's board at rest" geometry={atRest} material={sceneryMaterial} />
      <group ref={group} visible={false}>
        {kinds.map(({ kind, geometry, most }) => (
          <instancedMesh
            key={kind}
            name={`the quay's ${kind}`}
            ref={(mesh) => {
              if (mesh) meshes.current.set(kind, mesh);
              else meshes.current.delete(kind);
            }}
            args={[geometry, sceneryMaterial, most]}
            frustumCulled={false}
            castShadow
            receiveShadow
          />
        ))}
        <mesh
          name="where the boats are tapped"
          position={[SHARE_WATER.x, SHARE_WATER.y, SHARE_WATER.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          {...boatPress}
          onPointerOver={() => {
            if (sharing()) document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            document.body.style.cursor = "";
          }}
        >
          <planeGeometry args={[SHARE_WATER.width, SHARE_WATER.depth]} />
        </mesh>
      </group>
    </>
  );
}

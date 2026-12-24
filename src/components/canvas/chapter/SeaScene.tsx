"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { GUEST_WORLDS, isGuestWorld } from "@/game/chapter/cast";
import type { SeaEvent, SeaState } from "@/game/chapter/rescue";
import { SEA, SEA_WORLD } from "@/game/chapter/sea";
import { viewAngle } from "@/game/config/player";
import { clamp, smoothstep } from "@/game/core/math";
import { input, jumpNow } from "@/game/input/input";
import { hoverFor } from "@/game/logic/actionInput";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import type { WorldId } from "@/game/world/types";
import { lessMotion } from "../camera/CameraRig";
import { Milo } from "../characters/Milo";
import { Particles } from "../effects/Particles";
import { spawnBurst } from "../effects/particleBus";
import { DETAIL_TOLERANCE, sightScale } from "../lib/detail";
import { sharedUniforms, softMaterial } from "../lib/materials";
import { SceneWorldProvider } from "../lib/sceneWorld";
import { useQuality } from "../lib/useQuality";
import { Lights } from "../world/Lights";
import { Sky } from "../world/Sky";
import { Water } from "../world/Water";
import { DISC } from "../worlds/airfield/palette";
import { discShade, planeShade } from "../worlds/airfield/planeRide";
import { smokeMaterial } from "../worlds/airfield/trail";
import { chapterView, clearView } from "./chapterView";
import type { ChapterStock } from "./chapterWork";
import { CloudMeshes } from "./cloudMeshes";
import { Crowd } from "./Crowd";
import { Drawn } from "./Drawn";
import { BED } from "./islets";
import { SEA_LOOK } from "./looks";
import { SeaPlane } from "./seaPlane";
import { SeaShadows } from "./seaShadows";
import { SeaShown } from "./seaShown";
import { seaSparkles } from "./seaSparkles";
import { SnoreMeshes } from "./snoreMeshes";

const SCENE = { world: SEA_WORLD, look: SEA_LOOK };
/** Before anything is drawn. */
const FIRST = -60;
/** What there is to see at first is worth waiting for, but no longer than this, in milliseconds. */
const LONGEST_WAIT = 6000;
/** The bed of the sea lies a little under the feet of the islands. */
const UNDER = 0.02;

/** The flight as it is just now. */
function seaNow(): SeaState | null {
  const { chapter } = useGameStore.getState();
  return chapter?.stage === "sea" ? chapter.sea : null;
}

/**
 * Runs the flight over the sea every frame: moves the rules on with what the
 * child does, works out what is to be seen, puts Milo in his seat, and the
 * camera where it belongs. She does not set out before the picture is there.
 */
function SeaFlight({ shown }: { shown: SeaShown }) {
  const milo = useRef<THREE.Group>(null);
  const happened = useRef<SeaEvent[]>([]);
  useEffect(() => gameEvents.on("sea-event", (event) => void happened.current.push(event)), []);
  useEffect(
    () => () => {
      runtime.carry = null;
      runtime.shot = null;
      clearView();
    },
    [],
  );

  useFrame((three, rawDelta) => {
    const game = useGameStore.getState();
    const flying = game.phase === "playing" && game.worldReady;
    if (flying) game.tickSea(runtime.time, hoverFor(input.keys, input.stick, jumpNow()));
    const sea = seaNow();
    if (!sea) return;
    const { width, height } = three.size;
    const aspect = width / Math.max(1, height);
    const { place, carry, camera: seen } = shown;
    shown.go(sea, aspect, flying ? clamp(rawDelta, 0, 0.1) : 0, lessMotion?.matches ?? false);
    for (const event of happened.current.splice(0)) for (const sparkles of seaSparkles(event, runtime.time, place)) spawnBurst(sparkles);

    runtime.carry = carry;
    const { player, view } = runtime;
    player.x = view.x = carry.x;
    player.y = view.y = carry.y;
    player.z = view.z = carry.z;
    player.yaw = carry.yaw;
    milo.current?.position.set(carry.x, carry.y, carry.z);

    const { shot } = seen;
    runtime.shot = shot;
    const camera = three.camera as THREE.PerspectiveCamera;
    const fov = viewAngle(aspect);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.position.set(shot.x, shot.y, shot.z);
    camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
    camera.updateMatrixWorld();
    // It looks where the flight is, not where a finger on the picture draws it, and nothing here is in Milo's way.
    input.cameraDragX = input.cameraDragY = input.cameraZoom = 0;
    sharedUniforms.uFocusRadius.value = 0;
  }, FIRST);

  return (
    <group ref={milo} name="Milo aboard">
      <Milo />
    </group>
  );
}

/** The ground under all of the sea, as far as the water lets anything through. */
function SeaBed() {
  const { size } = SEA_WORLD.config;
  return (
    <mesh name="the bed of the sea" position={[0, SEA.bed - UNDER, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[size, size]} />
      <meshLambertMaterial color={BED} />
    </mesh>
  );
}

/** The little islands, bluish under their clouds, and in their own colours once these are up. */
function Islands({ stock }: { stock: ChapterStock }) {
  const { tier } = useQuality();
  useFrame((three) => {
    const camera = three.camera as THREE.PerspectiveCamera;
    const awake = (world: WorldId): number => (isGuestWorld(world) ? chapterView.clouds[GUEST_WORLDS.indexOf(world)]?.awake : chapterView.great?.awake) ?? 0;
    stock.islets.draw({
      awake,
      now: runtime.time,
      eye: camera.position,
      sight: { scale: sightScale(three.gl.domElement.height, camera.fov), tolerance: DETAIL_TOLERANCE[tier] },
      far: SEA_LOOK.fogRange[1],
    });
  });
  return <primitive object={stock.islets.group} dispose={null} />;
}

/** Buttercup with Milo's helpers, and the soft shadows of her and of the clouds. */
function Buttercup({ shown }: { shown: SeaShown }) {
  const materials = useMemo(
    () => ({
      disc: softMaterial("propeller disc", discShade, { color: DISC, side: THREE.DoubleSide }),
      smoke: smokeMaterial(),
      plane: softMaterial("plane shadow", planeShade, { color: SEA_LOOK.blobShadow, opacity: 0.42 }),
      cloud: softMaterial("cloud shadow", (u, v) => 1 - smoothstep(0.3, 1, Math.hypot(u, v)), { color: SEA_LOOK.blobShadow, opacity: 0.3 }),
    }),
    [],
  );
  useEffect(
    () => () => {
      for (const material of Object.values(materials)) {
        material.map?.dispose();
        material.dispose();
      }
    },
    [materials],
  );
  return (
    <>
      <Drawn make={() => new SeaPlane(materials)} draw={(plane, { camera }) => plane.draw(shown.place, shown.spin, shown.loops, runtime.time, camera.position, lessMotion?.matches ?? false)} />
      <Drawn make={() => new SeaShadows(materials)} draw={(shadows) => shadows.draw(shown.place, chapterView.clouds, chapterView.great)} />
    </>
  );
}

/** Tells the rest of the game once there is enough of the sea to be seen, or after a while whatever is there. */
function SeaReady({ stock }: { stock: ChapterStock }) {
  const since = useRef<number | null>(null);
  useEffect(() => () => useGameStore.getState().setWorldReady(false), []);
  useFrame(() => {
    const { worldReady, chapter, setWorldReady } = useGameStore.getState();
    if (worldReady || !chapter) return;
    const now = performance.now();
    since.current ??= now;
    if (stock.isEnoughFor(chapter) || now - since.current > LONGEST_WAIT) setWorldReady(true);
  });
  return null;
}

/** The wide sea of the last chapter, with the islands made small, everybody asleep under their clouds, and Milo on his way to them. */
export function SeaScene({ stock }: { stock: ChapterStock }) {
  const [shown] = useState(() => new SeaShown(seaNow()!));
  const { sky, fogRange } = SEA_LOOK;
  return (
    <SceneWorldProvider value={SCENE}>
      <color attach="background" args={[sky.horizon]} />
      <fog attach="fog" args={[sky.fog, fogRange[0], fogRange[1]]} />
      <Lights shadows={false} />
      <Sky />
      <SeaBed />
      <Water />
      <SeaFlight shown={shown} />
      <Islands stock={stock} />
      <Drawn make={() => new CloudMeshes()} draw={(clouds, { camera }) => clouds.draw(chapterView, camera)} />
      <Drawn
        make={() => new SnoreMeshes()}
        draw={(snores, { camera }) => {
          const sea = seaNow();
          if (sea) snores.draw(sea, camera);
        }}
      />
      <Buttercup shown={shown} />
      <Crowd stock={stock} />
      <Particles />
      <SeaReady stock={stock} />
    </SceneWorldProvider>
  );
}

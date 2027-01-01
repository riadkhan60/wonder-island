"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Suspense, useEffect, useMemo } from "react";
import * as THREE from "three";
import { PLAYER } from "@/game/config/player";
import { registerDebugView } from "@/game/debug/debugBridge";
import { useGameStore } from "@/game/state/gameStore";
import { usePictureStore } from "@/game/state/pictureStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { useSettingsStore } from "@/game/state/settingsStore";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { CameraControls } from "./camera/CameraControls";
import { CameraRig } from "./camera/CameraRig";
import { ChapterScenes } from "./chapter/ChapterScenes";
import { FriendColliders, Friends } from "./characters/Friends";
import { ParkedVehicle } from "./characters/ParkedVehicle";
import { Touches } from "./characters/Touches";
import { LittleOnes } from "./characters/LittleOnes";
import { Player } from "./characters/Player";
import { Stars } from "./collectibles/Stars";
import { Treasures } from "./collectibles/Treasures";
import { BlobShadow } from "./effects/BlobShadow";
import { Bumps } from "./effects/Bumps";
import { Footfalls } from "./effects/Footfalls";
import { Greenery } from "./effects/Greenery";
import { Particles } from "./effects/Particles";
import { WheelSplash } from "./effects/WheelSplash";
import { hasWorked } from "./lib/background";
import { FRAME } from "./lib/frameOrder";
import { sharedUniforms } from "./lib/materials";
import { SceneWorldProvider } from "./lib/sceneWorld";
import { isWatched, rungsDown, slowFramesCount, tooFewFrames, useQuality, useRung } from "./lib/useQuality";
import { MinigameStage } from "./minigames/MinigameStage";
import { Glow } from "./upgrades/Glow";
import { Haze } from "./upgrades/Haze";
import { Grass } from "./upgrades/Grass";
import { Leaves } from "./upgrades/Leaves";
import { Picture } from "./upgrades/Picture";
import { Strokes } from "./upgrades/Strokes";
import { UnderEverybody } from "./upgrades/UnderEverybody";
import { Balloon } from "./world/Balloon";
import { Chimes } from "./world/Chimes";
import { JobColliders, Jobs } from "./world/Jobs";
import { Lights } from "./world/Lights";
import { LookKeeper } from "./world/LookKeeper";
import { MusicBox, MusicBoxCollider } from "./world/MusicBox";
import { PlayMats } from "./world/PlayMats";
import { Signpost } from "./world/Signpost";
import { Sky } from "./world/Sky";
import { Terrain } from "./world/Terrain";
import { Water } from "./world/Water";
import { WORLD_VIEWS } from "./worlds";
import type { WorldView } from "./worlds/types";

/** Physics runs at a fixed 60 steps per second, whatever the screen's refresh rate. */
const PHYSICS_STEP = 1 / 60;

/** Advances game time, and with it a reward card that is on its way. Runs before everything else each frame, and stops while paused. */
function GameClock() {
  const { animatedNature } = useQuality();

  useEffect(() => {
    sharedUniforms.uSway.value = animatedNature ? 1 : 0;
  }, [animatedNature]);

  useFrame((_, delta) => {
    if (useGameStore.getState().phase === "paused") return;
    runtime.time += Math.min(delta, 0.1);
    sharedUniforms.uTime.value = runtime.time;
    useGameStore.getState().tickCards(runtime.time);
  }, FRAME.clock);

  return null;
}

/** The frame rate is judged by the last so many milliseconds, and a little more where frames are slow. */
const WATCHED_MS = 3500;

/**
 * While picture quality is on "auto", watches the frame rate and steps down a
 * tier when the device cannot keep up. It never steps back up during a visit,
 * so the picture does not flicker between two looks; `pictureStore.ts` keeps
 * it for the next ones.
 */
function AutoQuality() {
  const setting = useSettingsStore((state) => state.quality);
  const { canGoDown } = useRung();
  const flight = useGameStore((state) => state.flight);
  if (!isWatched(setting, canGoDown, flight)) return null;
  return (
    <PerformanceMonitor
      bounds={() => [tooFewFrames(hasWorked(WATCHED_MS)), 60]}
      onDecline={({ averages }) => {
        const frames = averages.reduce((sum, each) => sum + each, 0) / averages.length;
        if (slowFramesCount(runtime.time, useGameStore.getState().activity?.game ?? null)) usePictureStore.getState().stepDown(rungsDown(frames, tooFewFrames(hasWorked(WATCHED_MS)), useSettingsStore.getState().graphics.newLook));
      }}
    />
  );
}

const projected = new THREE.Vector3();

/** How often a mesh is drawn at once, as it is set just now. */
function copiesOf(mesh: THREE.Mesh): number {
  const many = mesh.geometry as THREE.InstancedBufferGeometry;
  if (many.isInstancedBufferGeometry) return many.instanceCount;
  const copies = mesh as THREE.InstancedMesh;
  return copies.isInstancedMesh ? copies.count : 1;
}

/** How many triangles of a mesh are sent to be drawn as it is set just now. */
function trianglesSent(mesh: THREE.Mesh): number {
  const batch = mesh as unknown as { isBatchedMesh?: boolean; _multiDrawCounts: Int32Array; _multiDrawCount: number };
  if (batch.isBatchedMesh) return batch._multiDrawCounts.subarray(0, batch._multiDrawCount).reduce((sum, corners) => sum + corners, 0) / 3;
  const { index, attributes, drawRange } = mesh.geometry;
  const corners = Math.max(0, Math.min(index ? index.count : (attributes.position?.count ?? 0), drawRange.start + drawRange.count) - drawRange.start);
  return Math.round(corners / 3) * copiesOf(mesh);
}

/** Lets automated play-tests find things on screen. Does nothing on its own. */
function DebugView() {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    registerDebugView({
      project: (x, y, z) => {
        const rect = gl.domElement.getBoundingClientRect();
        projected.set(x, y, z).project(camera);
        return { x: rect.left + ((projected.x + 1) / 2) * rect.width, y: rect.top + ((1 - projected.y) / 2) * rect.height };
      },
      camera: () => {
        const { x, y, z } = camera.getWorldDirection(projected);
        return { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: Math.atan2(x, z), down: Math.asin(-y) };
      },
      stats: () => ({
        pixelRatio: gl.getPixelRatio(),
        shadows: gl.shadowMap.enabled,
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
      }),
      breakdown: () => {
        const list: { name: string; triangles: number; meshes: number; picture: number; shadow: number }[] = [];
        const lens = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        const sun = scene.getObjectByProperty("isDirectionalLight", true) as THREE.DirectionalLight | undefined;
        const lit = sun?.castShadow ? sun.shadow.getFrustum() : null;
        scene.traverseVisible((object) => {
          const mesh = object as THREE.Mesh;
          if (!mesh.isMesh) return;
          const within = (frustum: THREE.Frustum) => !mesh.frustumCulled || frustum.intersectsObject(mesh);
          const geometry = mesh.geometry;
          const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          // Of each mesh what is sent for the sun's shadows and for the picture, as the renderer does it: some draw only what is near, or in sight.
          const drawn = { picture: 0, shadow: 0 };
          if (lit && mesh.castShadow && within(lit)) {
            mesh.onBeforeShadow(gl, mesh as never, camera, sun!.shadow.camera, geometry, material, null as never);
            drawn.shadow = trianglesSent(mesh);
            mesh.onAfterShadow(gl, mesh as never, camera, sun!.shadow.camera, geometry, material, null as never);
          }
          if (within(lens)) {
            mesh.onBeforeRender(gl, scene, camera, geometry, material, null as never);
            drawn.picture = trianglesSent(mesh);
          }
          const name = `${mesh.name || geometry.name || geometry.type} (${material?.name || "?"})`;
          const batch = object as THREE.BatchedMesh;
          if (batch.isBatchedMesh) {
            // A batch holds many shapes, and draws just those of the copies shown, each its own.
            let triangles = 0;
            let copies = 0;
            for (let i = 0; i < batch.instanceCount; i++) {
              if (!batch.getVisibleAt(i)) continue;
              triangles += Math.round(batch.getGeometryRangeAt(batch.getGeometryIdAt(i)).count / 3);
              copies++;
            }
            list.push({ name, triangles, meshes: copies, ...drawn });
            return;
          }
          const corners = geometry.index ? geometry.index.count : (geometry.getAttribute("position")?.count ?? 0);
          const copies = copiesOf(mesh);
          const each = Math.round(corners / 3);
          // One line for each mesh: what it is made of, and how many copies of how many triangles.
          list.push({ name, triangles: each * copies, meshes: copies, ...drawn });
        });
        return list.sort((a, b) => b.triangles - a.triangles);
      },
      // One piece of work follows another: only when none has for three seconds is everything there.
      busy: () => hasWorked(3000),
    });
    return () => registerDebugView(null);
  }, [camera, gl, scene]);
  return null;
}

/** Tells the rest of the game once the island is solid enough to stand on. */
function WorldReady() {
  const setWorldReady = useGameStore((state) => state.setWorldReady);
  useEffect(() => {
    setWorldReady(true);
    return () => setWorldReady(false);
  }, [setWorldReady]);
  return null;
}

/** One world, from its sky down to the stars hidden in it. */
function WorldScene({ place, view }: { place: WorldId; view: WorldView }) {
  const paused = useGameStore((state) => state.phase === "paused");
  const { shadows } = useQuality();
  const { look, Scenery, Solids } = view;

  return (
    <>
      <color attach="background" args={[look.sky.horizon]} />
      <Haze place={place} look={look} />
      <Lights />
      <Sky />
      <Water />
      <Scenery />
      <Suspense fallback={null}>
        <Physics
          timeStep={PHYSICS_STEP}
          gravity={[0, -PLAYER.gravity, 0]}
          paused={paused}
          interpolate
          updatePriority={FRAME.physics}
        >
          <Terrain />
          <Solids />
          <PlayMats />
          <Signpost />
          <Balloon />
          <FriendColliders />
          <ParkedVehicle />
          <JobColliders />
          <MusicBoxCollider />
          <Player />
          <WorldReady />
        </Physics>
      </Suspense>
      <Friends />
      <LittleOnes />
      <Touches />
      <MinigameStage />
      <Stars />
      <Treasures />
      <Jobs />
      <MusicBox />
      <Chimes />
      <Particles />
      <Footfalls />
      <Greenery />
      <Bumps />
      <WheelSplash />
      {!shadows && <BlobShadow source={runtime.view} />}
      <UnderEverybody />
      <CameraRig />
      <Leaves />
      <Grass />
    </>
  );
}

/**
 * The 3D picture. Whichever world Milo is in is built from scratch when he
 * arrives and cleared away when he leaves, so only one world is ever in memory.
 * While the last chapter goes on, its own scenes take the island's place.
 */
export function Scene() {
  const worldId = useProgressStore((state) => state.world);
  const stage = useGameStore((state) => state.chapter?.stage ?? null);
  const view = WORLD_VIEWS[worldId];
  const scene = useMemo(() => ({ world: getWorld(worldId), look: view.look }), [worldId, view]);

  return (
    <>
      <LookKeeper />
      <GameClock />
      <AutoQuality />
      <DebugView />
      <Strokes place={stage === null ? worldId : `chapter ${stage}`} />
      <Glow place={stage === null ? worldId : null} />
      {stage === null ? (
        <SceneWorldProvider key={worldId} value={scene}>
          <WorldScene place={worldId} view={view} />
        </SceneWorldProvider>
      ) : (
        <ChapterScenes stage={stage} />
      )}
      <CameraControls />
      <Picture />
    </>
  );
}
